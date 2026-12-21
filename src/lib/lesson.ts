// Curriculum 2.0 lesson format ("format 2"). Client-safe: rules and shapes only, no content.
// A week keeps living in the existing curriculum tables:
//   sessions.script            -> the week plan as JSON (goals, parent guide, family mission)
//   activity_versions.choices  -> one lesson step as JSON (answers and reasons stay on the server)
//   quest_responses.answer     -> what the child did on that step, written only by server code
// Older weeks keep plain text in those columns, so `parsePlan`/`parseItem` return null for them.
import { z } from "zod";

export const LESSON_FORMAT = 2;
export const PILLARS = { understand: "Understand AI", safely: "Use AI Safely", learn: "Learn With AI", create: "Create With AI", think: "Think Independently" } as const;
export type Pillar = keyof typeof PILLARS;
export const PHASES = ["discover", "practice", "apply", "reflect", "show"] as const;
export type Phase = (typeof PHASES)[number];
export const PHASE_LABEL: Record<Phase, string> = { discover: "Discover", practice: "Practice", apply: "Make it", reflect: "Think back", show: "Show what you know" };
type Band = "sprouts" | "explorers" | "builders";

const t = (max = 600) => z.string().trim().min(1).max(max);
const pillar = z.enum(["understand", "safely", "learn", "create", "think"]);
const objective = z.object({ id: t(8), pillar, can: t(160), measure: t(400) });
const bandPlan = z.object({
  objectives: z.array(objective).min(1).max(4),
  minutes: z.object({ child: z.number().int().min(5).max(60), parent: z.number().int().min(1).max(20), mission: z.number().int().min(5).max(30) }),
  guide: z.object({ idea: t(500), say: z.array(t(240)).min(1).max(4), ask: z.array(t(240)).min(1).max(4), listen: z.array(t(240)).min(1).max(4), myth: t(400) }),
  mission: z.object({ title: t(80), need: z.array(t(80)).max(5), steps: z.array(t(240)).min(2).max(5), talk: t(240) }),
  next: z.record(z.string(), t(300)),
});
export const planSchema = z.object({
  format: z.literal(LESSON_FORMAT), version: t(40), key: t(20), topic: t(120), question: t(200),
  /** How many weeks the whole unit will have. The unit badge waits until that many weeks exist and are finished. */
  unitWeeks: z.number().int().min(1).max(12),
  quests: z.array(z.object({ title: t(40), blurb: t(120) })).length(3),
  bands: z.object({ sprouts: bandPlan, explorers: bandPlan, builders: bandPlan }),
});
export type Plan = z.infer<typeof planSchema>;
export type BandPlan = z.infer<typeof bandPlan>;

const base = { format: z.literal(LESSON_FORMAT), quest: z.union([z.literal(1), z.literal(2), z.literal(3)]), phase: z.enum(PHASES), objective: z.string().max(8).optional(), optional: z.boolean().optional() };
const option = z.object({ label: t(160), piece: z.string().max(40).optional(), correct: z.boolean(), why: t(300) });
export const itemSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("story"), pages: z.array(z.object({ art: t(30), text: t(420) })).min(2).max(6) }),
  z.object({ ...base, type: z.literal("sort"), bins: z.array(z.object({ key: t(20), label: t(40), piece: z.string().max(40).optional() })).min(2).max(3), cards: z.array(z.object({ key: t(20), label: t(90), piece: z.string().max(40).optional(), bin: t(20), why: t(260) })).min(3).max(9) }),
  z.object({ ...base, type: z.literal("choice"), say: z.string().trim().max(300).optional(), options: z.array(option).min(2).max(4) }),
  z.object({ ...base, type: z.literal("make"), steps: z.array(t(200)).min(1).max(4), keep: t(200) }),
  z.object({ ...base, type: z.literal("connect"), game: t(40), name: t(40), look: t(240) }),
  z.object({ ...base, type: z.literal("reflect"), starters: z.array(z.object({ label: t(120), piece: z.string().max(40).optional() })).min(2).max(4), own: z.literal(false) }),
]).superRefine((it, ctx) => {
  if (it.type === "sort") { const bins = new Set(it.bins.map((b) => b.key)); if (it.cards.some((c) => !bins.has(c.bin))) ctx.addIssue({ code: "custom", message: "A card points at a pile that isn't there." }); if (new Set(it.cards.map((c) => c.key)).size !== it.cards.length) ctx.addIssue({ code: "custom", message: "Card keys must be different." }); }
  if (it.type === "choice" && it.options.filter((o) => o.correct).length !== 1) ctx.addIssue({ code: "custom", message: "A question needs exactly one right answer." });
});
export type Item = z.infer<typeof itemSchema>;
export type ItemType = Item["type"];

function fromJson(v: unknown): unknown { if (typeof v !== "string") return v; const s = v.trim(); if (!s.startsWith("{")) return null; try { return JSON.parse(s); } catch { return null; } }
const isV2 = (v: unknown): v is { format: number } => !!v && typeof v === "object" && !Array.isArray(v) && (v as { format?: unknown }).format === LESSON_FORMAT;
/** The week plan, or null for an older week (plain script text) or a plan that doesn't pass the checks. */
export function parsePlan(script: unknown): Plan | null { const v = fromJson(script); if (!isV2(v)) return null; const r = planSchema.safeParse(v); return r.success ? r.data : null; }
/** One lesson step, or null for an older activity (a plain list of choices). */
export function parseItem(choices: unknown): Item | null { const v = fromJson(choices); if (!isV2(v)) return null; const r = itemSchema.safeParse(v); return r.success ? r.data : null; }
/** True when the saved step claims the new format, even if it is broken: such a step must never fall back to the old "tap to finish" path. */
export function claimsV2(choices: unknown) { return isV2(fromJson(choices)); }

// ---------- what the child's device may see ----------
export type PublicItem =
  | { type: "story"; pages: { art: string; text: string }[] }
  | { type: "sort"; bins: { key: string; label: string; piece?: string | undefined }[]; cards: { key: string; label: string; piece?: string | undefined }[] }
  | { type: "choice"; say?: string | undefined; options: { label: string; piece?: string | undefined }[] }
  | { type: "make"; steps: string[]; keep: string }
  | { type: "connect"; game: string; name: string; look: string }
  | { type: "reflect"; starters: { label: string; piece?: string | undefined }[]; own: boolean };
/** Strips every answer and reason before a step leaves the server. */
export function publicItem(it: Item): PublicItem {
  switch (it.type) {
    case "story": return { type: "story", pages: it.pages };
    case "sort": return { type: "sort", bins: it.bins, cards: it.cards.map((c) => ({ key: c.key, label: c.label, piece: c.piece })) };
    case "choice": return { type: "choice", say: it.say, options: it.options.map((o) => ({ label: o.label, piece: o.piece })) };
    case "make": return { type: "make", steps: it.steps, keep: it.keep };
    case "connect": return { type: "connect", game: it.game, name: it.name, look: it.look };
    case "reflect": return { type: "reflect", starters: it.starters, own: it.own };
  }
}

// ---------- the saved record of one step (server-written only) ----------
const cardRec = z.object({ tries: z.number().int().min(0), first: z.boolean(), ok: z.boolean(), bin: z.string().optional() });
export const recordSchema = z.object({
  f: z.literal(LESSON_FORMAT), v: z.string(), t: z.enum(["story", "sort", "choice", "make", "connect", "reflect"]), done: z.boolean(),
  tries: z.number().int().min(0), first: z.boolean().nullable(), pick: z.string().optional(), cards: z.record(z.string(), cardRec).optional(), own: z.string().optional(),
  at: z.string(), doneAt: z.string().optional(),
});
export type StepRecord = z.infer<typeof recordSchema>;
export function parseRecord(answer: unknown): StepRecord | null { const v = fromJson(answer); if (!v || typeof v !== "object" || (v as { f?: unknown }).f !== LESSON_FORMAT) return null; const r = recordSchema.safeParse(v); return r.success ? r.data : null; }
const fresh = (it: Item, version: string, now: string): StepRecord => ({ f: LESSON_FORMAT, v: version, t: it.type, done: false, tries: 0, first: null, at: now });
/** A record only counts for the step it was made on: a record from another kind of step starts over. */
const usable = (it: Item, rec: StepRecord | null, version: string, now: string) => (rec && rec.t === it.type ? rec : fresh(it, version, now));
const finish = (r: StepRecord, now: string): StepRecord => (r.done ? r : { ...r, done: true, doneAt: now });

export type Graded = { rec: StepRecord; correct: boolean; why: string; done: boolean; changed: boolean };
/** One card into one pile. Finished cards stay finished; the step is done when every card is in its right pile. */
export function gradeSort(it: Extract<Item, { type: "sort" }>, prev: StepRecord | null, version: string, cardKey: string, binKey: string, now: string): Graded {
  const card = it.cards.find((c) => c.key === cardKey); if (!card || !it.bins.some((b) => b.key === binKey)) throw new Error("Pick a card and a pile.");
  const r = usable(it, prev, version, now); const cards = { ...(r.cards ?? {}) }; const was = cards[cardKey];
  if (was?.ok) return { rec: r, correct: true, why: card.why, done: r.done, changed: false };
  const correct = card.bin === binKey;
  cards[cardKey] = { tries: (was?.tries ?? 0) + 1, first: was ? was.first : correct, ok: correct, bin: binKey };
  const all = it.cards.every((c) => cards[c.key]?.ok);
  let rec: StepRecord = { ...r, cards, tries: r.tries + 1 };
  if (all) rec = finish({ ...rec, first: it.cards.every((c) => cards[c.key]?.first) }, now);
  return { rec, correct, why: card.why, done: all, changed: true };
}
/** One answer to a question. A wrong answer gets its own reason and the child may try again; the first try is remembered. */
export function gradeChoice2(it: Extract<Item, { type: "choice" }>, prev: StepRecord | null, version: string, index: number, now: string): Graded {
  const o = it.options[index]; if (!o) throw new Error("Pick one of the answers.");
  const r = usable(it, prev, version, now);
  if (r.done) return { rec: r, correct: o.correct, why: o.why, done: true, changed: false };
  let rec: StepRecord = { ...r, tries: r.tries + 1, first: r.first ?? o.correct, pick: o.label };
  if (o.correct) rec = finish(rec, now);
  return { rec, correct: o.correct, why: o.why, done: o.correct, changed: true };
}
/** Steps with nothing to grade: a story heard to the end, something made by hand, a game visit, a thought picked or written. */
export function recordPlain(it: Item, prev: StepRecord | null, version: string, now: string, extra: { pick?: string; own?: string } = {}): StepRecord {
  const r = usable(it, prev, version, now);
  return finish({ ...r, tries: r.tries + 1, ...(extra.pick ? { pick: extra.pick } : {}), ...(extra.own ? { own: extra.own } : {}) }, now);
}

// ---------- order, locks and finishing ----------
export type LessonStep = { id: string; item: Item; title: string; text: string; minutes: number };
/** The steps a child of this age gets, in order. A step with no version for the child's age is left out; it never borrows another age's version. */
export function lessonSteps(activities: { id: string; step: string; title: string; activity_versions: { age_band: string; kid_title: string; instructions: string; minutes: number; choices: unknown }[] }[], band: string): LessonStep[] {
  const out: LessonStep[] = [];
  for (const a of activities) { if (a.step === "campfire") continue; const v = a.activity_versions.find((x) => x.age_band === band); const item = v && parseItem(v.choices); if (v && item) out.push({ id: a.id, item, title: v.kid_title, text: v.instructions, minutes: v.minutes }); }
  return out;
}
export const required = (s: LessonStep) => !s.item.optional;
/** A step opens only when every needed step before it is finished, so nothing can be skipped. */
export function stepOpen(steps: LessonStep[], done: Set<string>, id: string) {
  const i = steps.findIndex((s) => s.id === id); if (i < 0) return false;
  return steps.slice(0, i).every((s) => !required(s) || done.has(s.id));
}
export function lessonComplete(steps: LessonStep[], done: Set<string>) { const need = steps.filter(required); return need.length > 0 && need.every((s) => done.has(s.id)); }
/** Quest states for the week screen: done, open (the first unfinished one) or locked. */
export function questStatus(steps: LessonStep[], done: Set<string>) {
  let open = true;
  return ([1, 2, 3] as const).map((q) => { const mine = steps.filter((s) => s.item.quest === q && required(s)); const fin = mine.length > 0 && mine.every((s) => done.has(s.id)); const state = fin ? "done" : open ? "open" : "locked"; if (!fin) open = false; return { quest: q, state: state as "done" | "open" | "locked", done: mine.filter((s) => done.has(s.id)).length, total: mine.length, minutes: steps.filter((s) => s.item.quest === q).reduce((n, s) => n + s.minutes, 0) }; });
}

// ---------- what a parent sees: described, never scored ----------
export type GoalStatus = "shown" | "support" | "practising" | "notyet";
export const GOAL_WORDS: Record<GoalStatus, string> = {
  shown: "Showed this on the first try",
  support: "Showed this after another try",
  practising: "Still practising this",
  notyet: "Not checked yet",
};
export type Evidence = {
  goals: { id: string; pillar: Pillar; can: string; measure: string; status: GoalStatus; next: string | null }[];
  steps: { done: number; total: number }; finished: boolean;
  practice: string[]; reflection: { pick: string | null; own: string | null } | null; made: boolean; game: string | null;
  lastAt: string | null;
};
/**
 * Describes what the saved records show for one child. Finishing steps and showing understanding are kept apart:
 * a goal's wording comes only from the "Show what you know" questions, never from stories, games or taps.
 */
export function describeEvidence(plan: BandPlan, steps: LessonStep[], records: Map<string, StepRecord>): Evidence {
  const done = new Set(steps.filter((s) => records.get(s.id)?.done).map((s) => s.id));
  const goals = plan.objectives.map((o) => {
    const checks = steps.filter((s) => s.item.phase === "show" && s.item.objective === o.id);
    const recs = checks.map((s) => records.get(s.id));
    const status: GoalStatus = !checks.length || recs.every((r) => !r || r.tries === 0) ? "notyet" : recs.every((r) => r?.done) ? (recs.every((r) => r?.first) ? "shown" : "support") : "practising";
    return { id: o.id, pillar: o.pillar, can: o.can, measure: o.measure, status, next: status === "shown" ? null : plan.next[o.id] ?? null };
  });
  const practice: string[] = [];
  for (const s of steps) { const r = records.get(s.id); if (!r || s.item.phase !== "practice") continue;
    if (s.item.type === "sort" && r.cards) { const cards = Object.values(r.cards); const first = cards.filter((c) => c.first).length; practice.push(`${s.title}: placed ${cards.filter((c) => c.ok).length} of ${s.item.cards.length} cards, ${first} on the first try.`); }
    if (s.item.type === "choice" && r.tries) practice.push(`${s.title}: ${r.done ? (r.first ? "answered on the first try." : `answered after ${r.tries} tries.`) : "tried, not finished yet."}`);
  }
  const ref = steps.find((s) => s.item.type === "reflect"); const rr = ref && records.get(ref.id);
  const game = steps.find((s) => s.item.type === "connect"); const made = steps.find((s) => s.item.type === "make");
  const need = steps.filter(required);
  const stamps = [...records.values()].map((r) => r.doneAt ?? r.at).sort();
  return { goals, steps: { done: need.filter((s) => done.has(s.id)).length, total: need.length }, finished: lessonComplete(steps, done), practice,
    reflection: rr?.done ? { pick: rr.pick ?? null, own: rr.own ?? null } : null, made: !!(made && records.get(made.id)?.done),
    game: game && records.get(game.id)?.done && game.item.type === "connect" ? game.item.name : null, lastAt: stamps[stamps.length - 1] ?? null };
}

/** A plain-text week record a family can keep. Times are estimates of teaching time, not certified hours. */
export function weekRecord(a: { child: string; band: Band; unit: string; week: number; title: string; version: string; plan: BandPlan; ev: Evidence; missionAt: string | null; date: string }) {
  const L: string[] = [];
  L.push("BUGLEY LEARNING RECORD (DRAFT FORMAT)", `Learner: ${a.child} · Track: ${a.band[0]!.toUpperCase()}${a.band.slice(1)}`, `Course: Bugley AI Literacy · ${a.unit} · Week ${a.week}: ${a.title}`, `Lesson version: ${a.version} · Record made: ${a.date}`, "");
  L.push(`Lesson steps finished: ${a.ev.steps.done} of ${a.ev.steps.total}${a.ev.finished ? " (week finished)" : ""}`, `Estimated teaching time: about ${a.plan.minutes.child} min child lesson, ${a.plan.minutes.parent} min parent guide, ${a.plan.minutes.mission} min optional family mission. Estimates only, not certified hours.`, "");
  L.push("LEARNING GOALS AND WHAT WAS SHOWN");
  for (const g of a.ev.goals) { L.push(`- ${PILLARS[g.pillar]}: ${g.measure}`, `  ${GOAL_WORDS[g.status]}.${g.next ? ` Next practice: ${g.next}` : ""}`); }
  L.push("", "PRACTICE NOTES"); L.push(...(a.ev.practice.length ? a.ev.practice.map((p) => `- ${p}`) : ["- No practice recorded yet."]));
  L.push("", "CHILD'S OWN WORK AND THINKING", `- Made by hand, without AI: ${a.ev.made ? "the child said they finished it" : "not recorded"}`, `- Looking back: ${a.ev.reflection ? `${a.ev.reflection.pick ?? ""}${a.ev.reflection.own ? ` “${a.ev.reflection.own}”` : ""}` : "not recorded"}`);
  L.push("", "ADULT CHECK (OPTIONAL)", `- Family mission: ${a.missionAt ? `recorded by a parent on ${a.missionAt}` : "not recorded"}`, "- Parent note: ______________________________________________", "");
  L.push("This record describes what was saved in Bugley for this lesson. It is not a grade, a test score, a diagnosis or a statement about ability, and it is not an accredited or state-approved transcript.");
  return L.join("\n");
}
