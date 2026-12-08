// Research-only, attempt-before-send journal for paid benchmark runners. Not imported by any app route.
// Every slot is written as "attempted" (with reservation and request ids) BEFORE dispatch. Any slot that has an
// attempt entry without a released terminal outcome can never be dispatched again by this journal.
import { createHash } from "node:crypto";

export type Outcome = "succeeded" | "failed" | "cancelled" | "rejected" | "incomplete" | "unknown";
export type Entry =
  | { type: "reserved"; key: string; reservationId: string; credits: number; at: string }
  | { type: "attempted"; key: string; reservationId: string; clientRequestId: string; at: string }
  | { type: "outcome"; key: string; clientRequestId: string; outcome: Outcome; gatewayRequestId?: string | undefined; estimatedCredits?: number | undefined; at: string }
  | { type: "released"; key: string; reservationId: string; evidence: { source: "gateway_log"; gatewayRequestId: string; status: string; credits: number }; at: string };

/** Durable storage: append must be persisted (e.g. fsync) before it resolves. */
export interface JournalStore { read(): Promise<string[]>; append(line: string): Promise<void> }
export interface Transport<T> { send(input: { key: string; clientRequestId: string }): Promise<{ value: T; gatewayRequestId?: string; estimatedCredits?: number }> }

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const line = (e: Entry, prev: string) => JSON.stringify({ ...e, prev, h: hash(prev + JSON.stringify(e)) });

export class Journal {
  private entries: Entry[] = []; private last = "genesis";
  private dispatching = new Set<string>();
  private constructor(private store: JournalStore, private now: () => Date, private id: () => string) {}
  static async open(store: JournalStore, opts: { now?: () => Date; id?: () => string } = {}) {
    const j = new Journal(store, opts.now ?? (() => new Date()), opts.id ?? (() => crypto.randomUUID()));
    for (const raw of await store.read()) {
      if (!raw.trim()) continue;
      const { prev, h, ...e } = JSON.parse(raw);
      // Tamper/truncation check: each line chains to the previous one.
      if (prev !== j.last || h !== hash(prev + JSON.stringify(e))) throw new Error("Journal chain is broken; stop and reconcile manually.");
      j.entries.push(e as Entry); j.last = h;
    }
    return j;
  }
  private async write(e: Entry) { const l = line(e, this.last); await this.store.append(l); this.entries.push(e); this.last = JSON.parse(l).h; }
  private of(key: string) { return this.entries.filter(e => e.key === key); }
  /** Slot state as recorded; "open" = attempted with unresolved or non-success outcome. */
  state(key: string): "new" | "reserved" | "open" | "succeeded" | "released" {
    const es = this.of(key);
    if (!es.length) return "new";
    if (es.some(e => e.type === "released")) return "released";
    const out = es.filter(e => e.type === "outcome").at(-1) as Extract<Entry, { type: "outcome" }> | undefined;
    if (out?.outcome === "succeeded") return "succeeded";
    if (es.some(e => e.type === "attempted")) return "open";
    return "reserved";
  }
  async reserve(key: string, credits: number) {
    if (!Number.isFinite(credits) || credits < 0) throw new Error("Invalid reservation");
    if (this.state(key) !== "new") throw new Error(`Slot ${key} already exists in the journal.`);
    const reservationId = this.id();
    await this.write({ type: "reserved", key, reservationId, credits, at: this.now().toISOString() });
    return reservationId;
  }
  /** Persists the attempt before calling transport; never retries; records unknown when the outcome cannot be established. */
  async dispatch<T>(key: string, transport: Transport<T>): Promise<{ ok: true; value: T } | { ok: false; outcome: Outcome }> {
    if (this.dispatching.has(key)) throw new Error(`Slot ${key} is already dispatching; it will not be repeated.`);
    const st = this.state(key);
    if (st !== "reserved") throw new Error(st === "new" ? `Slot ${key} has no reservation.` : `Slot ${key} was already attempted (${st}); it will not be repeated.`);
    const res = this.of(key).find((e): e is Extract<Entry, { type: "reserved" }> => e.type === "reserved");
    if (!res) throw new Error("Missing reservation");
    this.dispatching.add(key);
    const clientRequestId = this.id();
    await this.write({ type: "attempted", key, reservationId: res.reservationId, clientRequestId, at: this.now().toISOString() });
    let result: Awaited<ReturnType<Transport<T>["send"]>>;
    try { result = await transport.send({ key, clientRequestId }); }
    catch (e) {
      const outcome = classify(e);
      const err = e as { gatewayRequestId?: string; ids?: { logId?: string } } | null;
      const gatewayRequestId = err?.gatewayRequestId ?? err?.ids?.logId;
      await this.write({ type: "outcome", key, clientRequestId, outcome, ...(gatewayRequestId ? { gatewayRequestId } : {}), at: this.now().toISOString() });
      this.dispatching.delete(key);
      return { ok: false, outcome };
    }
    await this.write({ type: "outcome", key, clientRequestId, outcome: "succeeded", gatewayRequestId: result.gatewayRequestId, estimatedCredits: result.estimatedCredits, at: this.now().toISOString() });
    this.dispatching.delete(key);
    return { ok: true, value: result.value };
  }
  /** Import a previously attempted historical slot without transport. Source files remain immutable. */
  async importAttempt(input: { key: string; credits: number; clientRequestId: string; outcome: Outcome; at: string; estimatedCredits?: number }) {
    const state = this.state(input.key);
    if (state !== 'new' && state !== 'reserved') return;
    const existing = this.of(input.key).find((e): e is Extract<Entry, { type: 'reserved' }> => e.type === 'reserved');
    if (existing && (existing.credits !== input.credits || existing.at !== input.at)) throw new Error('Historical reservation mismatch');
    const reservationId = existing?.reservationId ?? this.id();
    if (!existing) await this.write({ type: 'reserved', key: input.key, reservationId, credits: input.credits, at: input.at });
    await this.write({ type: 'attempted', key: input.key, reservationId, clientRequestId: input.clientRequestId, at: input.at });
    await this.write({ type: 'outcome', key: input.key, clientRequestId: input.clientRequestId, outcome: input.outcome, ...(input.estimatedCredits !== undefined ? { estimatedCredits: input.estimatedCredits } : {}), at: input.at });
  }
  /** Releases a reservation only with an authoritative Gateway record for this slot's request. Never re-opens the slot. */
  async release(key: string, evidence: { gatewayRequestId: string; runId?: string; status: string; credits: number }) {
    if (this.state(key) === 'released') throw new Error('Reservation already released');
    if (!Number.isFinite(evidence.credits) || evidence.credits < 0 || !evidence.status || /^(started|pending|unknown)$/.test(evidence.status)) throw new Error('Incomplete Gateway evidence');
    const res = this.of(key).find(e => e.type === "reserved") as Extract<Entry, { type: "reserved" }> | undefined;
    if (!res) throw new Error(`Slot ${key} has no reservation.`);
    const ids = this.of(key).flatMap(e => e.type === "outcome" && e.gatewayRequestId ? [e.gatewayRequestId] : []);
    const runMatches = !!evidence.runId && this.of(key).some(e => e.type === "attempted" && e.clientRequestId === evidence.runId);
    if (!ids.includes(evidence.gatewayRequestId) && !runMatches) throw new Error("Evidence does not match a request recorded for this slot.");
    await this.write({ type: "released", key, reservationId: res.reservationId, evidence: { source: "gateway_log", ...evidence }, at: this.now().toISOString() });
  }
  /** All reservations stay held until authoritative release; success alone is not billing evidence. */
  heldCredits() { return [...new Set(this.entries.map(e => e.key))].filter(k => ["reserved", "open", "succeeded"].includes(this.state(k))).reduce((n, k) => n + (this.of(k).find(e => e.type === "reserved") as any).credits, 0); }
  entriesFor(key: string) { return this.of(key); }
  all() { return [...this.entries]; }
}

export function classify(e: unknown): Outcome {
  const x = e as { name?: string; httpStatus?: number; outcome?: string } | null;
  if (x?.name === "AbortError" || x?.httpStatus === 499 || x?.outcome === "cancelled") return "cancelled";
  if (x?.outcome === "incomplete") return "incomplete";
  if (typeof x?.httpStatus === "number" && x.httpStatus >= 400 && x.httpStatus < 500) return "rejected";
  if (typeof x?.httpStatus === "number") return "failed";
  return "unknown";
}

export type GatewayRow = { id: string; ts: string; status: string; cost: number | null; model?: string };
/** Independent reconciliation: Gateway charges are the authority; runner estimates are compared, never substituted. */
export function reconcile(journal: Journal, rows: GatewayRow[], window: { from: string; to: string }) {
  const inWindow = rows.filter(r => r.ts >= window.from && r.ts <= window.to);
  const outcomes = journal.all().filter((e): e is Extract<Entry, { type: "outcome" }> => e.type === "outcome");
  const known = new Map(outcomes.flatMap(o => o.gatewayRequestId ? [[o.gatewayRequestId, o] as const] : []));
  const matched = inWindow.filter(r => known.has(r.id));
  const unmatchedGateway = inWindow.filter(r => !known.has(r.id));
  const missingGateway = outcomes.filter(o => o.gatewayRequestId && !inWindow.some(r => r.id === o.gatewayRequestId));
  const attemptsWithoutId = journal.all().filter(e => e.type === "attempted").filter(a => !outcomes.some(o => o.clientRequestId === (a as any).clientRequestId && o.gatewayRequestId));
  const sum = (xs: (number | null | undefined)[]) => Math.round(xs.reduce<number>((n, x) => n + (x ?? 0), 0) * 1e7) / 1e7;
  return {
    gatewayCredits: sum(inWindow.map(r => r.cost)),
    matchedGatewayCredits: sum(matched.map(r => r.cost)),
    unmatchedGatewayCredits: sum(unmatchedGateway.map(r => r.cost)),
    runnerEstimatedCredits: sum(outcomes.map(o => o.estimatedCredits)),
    unmatchedGateway: unmatchedGateway.map(r => r.id),
    missingGateway: missingGateway.flatMap(o => o.gatewayRequestId ? [o.gatewayRequestId] : []),
    attemptsWithoutGatewayId: attemptsWithoutId.map(a => a.key),
    unknownCostRequests: inWindow.filter(r => r.cost == null).map(r => r.id),
  };
}

/** Node file store with fsync per append (research scripts only). */
export async function fileStore(path: string): Promise<JournalStore> {
  const fs = await import("node:fs");
  return {
    async read() { return fs.existsSync(path) ? fs.readFileSync(path, "utf8").split("\n") : []; },
    async append(l: string) { const fd = fs.openSync(path, "a"); try { fs.writeSync(fd, l + "\n"); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } },
  };
}

/** Single-process owner for research execution. A crash-held lock requires manual reconciliation. */
export async function exclusiveJournalStore(path: string): Promise<JournalStore> {
  const fs = await import('node:fs');
  const lock = `${path}.lock`; const fd = fs.openSync(lock, 'wx');
  fs.writeSync(fd, String(process.pid)); fs.fsyncSync(fd);
  process.once('exit', () => { fs.closeSync(fd); fs.unlinkSync(lock); });
  return fileStore(path);
}
