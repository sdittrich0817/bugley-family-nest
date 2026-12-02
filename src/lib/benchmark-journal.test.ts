import { describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Journal, reconcile, fileStore, type JournalStore } from "./benchmark-journal";

const mem = (lines: string[] = []): JournalStore & { lines: string[] } => ({ lines, async read() { return [...lines]; }, async append(l) { lines.push(l); } });
let n = 0; const ids = () => `id-${++n}`;
const ok = (gatewayRequestId = "gw-1") => ({ send: vi.fn().mockResolvedValue({ value: "v", gatewayRequestId, estimatedCredits: 0.03 }) });
const fail = (err: unknown) => ({ send: vi.fn().mockRejectedValue(err) });

describe("attempt-before-send benchmark journal (mocked transport, no paid calls)", () => {
  it("persists the attempt with reservation and request ids before the transport is called", async () => {
    const store = mem(); const j = await Journal.open(store, { id: ids });
    await j.reserve("P01", 0.1);
    const t = { send: vi.fn(async (_input: { key: string; clientRequestId: string }) => { expect(store.lines.some(l => JSON.parse(l).type === "attempted")).toBe(true); return { value: 1, gatewayRequestId: "gw" }; }) };
    await j.dispatch("P01", t);
    const attempted = store.lines.map(l => JSON.parse(l)).find(e => e.type === "attempted");
    expect(attempted.reservationId).toBeTruthy(); expect(attempted.clientRequestId).toBe(t.send.mock.calls[0]?.[0]?.clientRequestId);
  });
  it.each([
    ["cancelled", { name: "AbortError" }], ["rejected", { httpStatus: 400 }], ["incomplete", { outcome: "incomplete" }], ["failed", { httpStatus: 502 }], ["unknown", new Error("socket closed")],
  ])("a %s request can never be silently repeated, even after reopening the journal", async (outcome, err) => {
    const store = mem(); const j = await Journal.open(store, { id: ids });
    await j.reserve("K", 0.2);
    expect(await j.dispatch("K", fail(err))).toEqual({ ok: false, outcome });
    const again = ok();
    await expect(j.dispatch("K", again)).rejects.toThrow("will not be repeated");
    const reopened = await Journal.open(store, { id: ids });
    await expect(reopened.dispatch("K", again)).rejects.toThrow("will not be repeated");
    await expect(reopened.reserve("K", 0.2)).rejects.toThrow("already exists");
    expect(again.send).not.toHaveBeenCalled();
  });
  it("a crash after the attempt is written (no outcome) leaves the slot blocked on restart", async () => {
    const store = mem(); const j = await Journal.open(store, { id: ids });
    await j.reserve("K", 0.2);
    await expect(j.dispatch("K", { send: () => { throw new Error("process died"); } })).resolves.toEqual({ ok: false, outcome: "unknown" });
    store.lines.pop(); // simulate the outcome line never reaching disk
    const reopened = await Journal.open(store, { id: ids });
    expect(reopened.state("K")).toBe("open");
    await expect(reopened.dispatch("K", ok())).rejects.toThrow();
  });
  it("refuses dispatch without a reservation and refuses a second success", async () => {
    const j = await Journal.open(mem(), { id: ids });
    await expect(j.dispatch("X", ok())).rejects.toThrow("no reservation");
    await j.reserve("Y", 0.1); await j.dispatch("Y", ok());
    await expect(j.dispatch("Y", ok())).rejects.toThrow("already attempted");
  });
  it("holds unresolved reservations and releases only with matching Gateway evidence, without reopening the slot", async () => {
    const j = await Journal.open(mem(), { id: ids });
    await j.reserve("P11", 0.167008);
    await j.dispatch("P11", fail({ httpStatus: 400, gatewayRequestId: "gw-p11" }));
    expect(j.heldCredits()).toBeCloseTo(0.167008);
    await expect(j.release("P11", { gatewayRequestId: "other", status: "client_error", credits: 0 })).rejects.toThrow("does not match");
    expect(j.heldCredits()).toBeCloseTo(0.167008);
    await j.release("P11", { gatewayRequestId: "gw-p11", status: "client_error", credits: 0 });
    expect(j.heldCredits()).toBe(0);
    await expect(j.dispatch("P11", ok())).rejects.toThrow("will not be repeated");
  });
  it("detects a tampered or truncated-in-the-middle journal", async () => {
    const store = mem(); const j = await Journal.open(store, { id: ids });
    await j.reserve("A", 1); await j.reserve("B", 1);
    store.lines.splice(0, 1);
    await expect(Journal.open(store)).rejects.toThrow("chain is broken");
  });
  it("reconciles Gateway charges independently of runner estimates and surfaces extra or missing requests", async () => {
    const j = await Journal.open(mem(), { id: ids });
    await j.reserve("A", 1); await j.dispatch("A", ok("gw-a"));
    await j.reserve("B", 1); await j.dispatch("B", fail({ name: "AbortError" }));
    const r = reconcile(j, [
      { id: "gw-a", ts: "2026-12-01T10:00:01Z", status: "success", cost: 0.05 },
      { id: "gw-extra", ts: "2026-12-01T10:00:02Z", status: "cancelled", cost: 0.0008072 },
      { id: "gw-out", ts: "2026-12-02T00:00:00Z", status: "success", cost: 9 },
    ], { from: "2026-12-01T10:00:00Z", to: "2026-12-01T11:00:00Z" });
    expect(r.gatewayCredits).toBe(0.0508072); expect(r.runnerEstimatedCredits).toBe(0.03);
    expect(r.unmatchedGateway).toEqual(["gw-extra"]); expect(r.attemptsWithoutGatewayId).toEqual(["B"]);
  });
  it("file store survives reopen", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "jr-")), "j.jsonl");
    const j = await Journal.open(await fileStore(path), { id: ids }); await j.reserve("F", 1); await j.dispatch("F", fail({ httpStatus: 400 }));
    const again = await Journal.open(await fileStore(path)); expect(again.state("F")).toBe("open");
  });
});
