// Curriculum rules that run on the server. Every function takes a Store, so the same rules run against the
// database (curriculum-store.server.ts) and against the offline stand-in used in tests.
import { familyActivityDone, gradeChoice, pickCurrentSession, questStates, soloDone } from "./curriculum";
import { claimsV2, describeEvidence, gradeChoice2, gradeSort, lessonComplete, lessonSteps, parsePlan, parseRecord, publicItem, questStatus, recordPlain, stepOpen, weekRecord, type Evidence, type LessonStep, type Plan, type PublicItem, type StepRecord } from "./lesson";

export type Kid = { id: string; nickname: string; age: number; age_band: string; bugley_stage: string };
export type Store = {
  userId: string;
  /** Published seasons of one kind with their units, sessions, activities and age versions. */
  tree(kind: "series" | "news"): Promise<any[]>;
  /** The child, only when it belongs to this family; otherwise it throws. */
  child(childId: string): Promise<Kid>;
  children(): Promise<Kid[]>;
  sessionRows(childId?: string): Promise<{ child_id: string; session_id: string }[]>;
  activityRows(childId?: string): Promise<{ child_id: string; activity_id: string; completed_at?: string | null }[]>;
  badgeRows(childId?: string): Promise<{ child_id: string; unit_id: string; badge_name: string | null }[]>;
  responses(childId: string | null, activityIds: string[] | null): Promise<{ child_id: string; activity_id: string; answer: string; correct: boolean | null; created_at: string }[]>;
  // Server-owned writes. The browser never calls these and never sends what they store.
  saveResponse(childId: string, activityId: string, answer: string, correct: boolean | null): Promise<void>;
  markActivities(rows: { child_id: string; activity_id: string }[]): Promise<void>;
  markSession(childId: string, sessionId: string): Promise<void>;
  markBadge(childId: string, unitId: string): Promise<void>;
  sign(path: string): Promise<string | null>;
  guard(child: Kid, text: string): Promise<{ decision: string; reply?: string | null | undefined }>;
  now(): string;
};

/** Published sessions in Season → Unit → Week order. `kind` picks the main series or the news side quests. */
export async function loadOrdered(store: Store, kind: "series" | "news" = "series") {
  const data = await store.tree(kind);
  const out: any[] = [];
  for (const se of [...data].sort((a, b) => a.number - b.number)) for (const u of [...se.units].filter((u: any) => u.published).sort((a: any, b: any) => a.number - b.number)) for (const s of [...u.sessions].sort((a: any, b: any) => a.week_number - b.week_number))
    out.push({ ...s, activities: [...s.activities].sort((a: any, b: any) => a.position - b.position), season: { number: se.number, title: se.title }, unit: { id: u.id, number: u.number, title: u.title, lead_strand: u.lead_strand, family_question: u.family_question, dinner_question: u.dinner_question, story_prompt: u.story_prompt, mission_project: u.mission_project, badge_name: u.badge_name, badge_description: u.badge_description, journal_prompt: u.journal_prompt, sessionIds: u.sessions.map((x: any) => x.id as string) } });
  return out;
}
const isLesson = (s: any) => parsePlan(s.script) !== null;
function readySteps(s:any,band:string){
  const acts=(s.activities as any[]).filter(a=>a.step!=="campfire");const steps=lessonSteps(acts,band);
  if(!steps.length || steps.length!==acts.length)throw new Error("This lesson isn’t ready for your age yet.");
  return steps;
}
const anyV2 = (a: any) => (a.activity_versions as any[]).some((v) => claimsV2(v.choices));
/** Existing session marks remain compatibility progress. For format-2 weeks a mark is trusted only when every
 * required step has its own server-written response; a direct progress insert can never light a new lesson. */
async function childSessions(store: Store, childId: string) {
  const done = new Set((await store.sessionRows(childId)).map((r) => r.session_id));
  const series = await loadOrdered(store); const child = await store.child(childId);
  for (const s of series) {
    const plan = parsePlan(s.script); if (!plan || !done.has(s.id)) continue;
    const steps = lessonSteps(s.activities, child.age_band);
    const recs = await records(store, childId, steps.map(st=>st.id));
    if (!lessonComplete(steps, doneOf(steps, recs, plan.version))) done.delete(s.id);
  }
  return done;
}
async function records(store: Store, childId: string, ids: string[]) {
  const map = new Map<string, StepRecord>();
  for (const r of await store.responses(childId, ids)) { const rec = parseRecord(r.answer); if (rec) map.set(r.activity_id, rec); }
  return map;
}
const doneOf = (steps: LessonStep[], recs: Map<string, StepRecord>, version: string) => new Set(steps.filter((s) => {const r=recs.get(s.id); return r?.done && r.v===version && r.t===s.item.type;}).map((s) => s.id));

/** A child may open finished chapters, the current one, and any published news side quest — never a locked chapter. */
async function openSession(store: Store, childId: string, sessionId: string) {
  const [series, news, done] = await Promise.all([loadOrdered(store), loadOrdered(store, "news"), childSessions(store, childId)]);
  const states = questStates(series, done);
  const i = series.findIndex((s) => s.id === sessionId);
  if (i >= 0) { if (states[i] === "locked") throw new Error("Finish the glowing chapter first!"); return series[i]; }
  const b = news.find((s) => s.id === sessionId); if (b) return b;
  throw new Error("We couldn’t find that chapter.");
}

// ---------- family (parent) view ----------
export type WeekChild = { band: string; evidence: Evidence; missionAt: string | null; record: string };
export async function familyCurriculum(store: Store) {
  const [ordered, kids, sessions, activities, badgeRows, recent] = await Promise.all([loadOrdered(store), store.children(), store.sessionRows(), store.activityRows(), store.badgeRows(), store.responses(null, null)]);
  const childIds = kids.map((k) => k.id);
  // A lesson week is finished for the family when every child finished it; older weeks keep their rule (every activity, Campfire included).
  const lessonIds = new Set(ordered.filter(isLesson).map((s) => s.id as string));
  const sessSet = new Set(sessions.map((r) => `${r.child_id}:${r.session_id}`));
  const done = familyActivityDone(ordered.filter((s) => !lessonIds.has(s.id)), childIds, activities);
  for (const s of ordered.filter(isLesson)) {
    if (!childIds.length || !childIds.every(c=>sessSet.has(`${c}:${s.id}`))) continue;
    const plan = parsePlan(s.script)!; const rows=await store.responses(null,(s.activities as any[]).map(a=>a.id as string));
    const finished=kids.every(k=>{const st=lessonSteps(s.activities,k.age_band);const recs=new Map<string,StepRecord>();for(const r of rows){const rec=parseRecord(r.answer);if(r.child_id===k.id&&rec)recs.set(r.activity_id,rec);}return lessonComplete(st,doneOf(st,recs,plan.version));});
    if(finished)done.add(s.id);
  }
  const current = pickCurrentSession(ordered, done);
  let printables: { id: string; title: string; url: string | null }[] = [];
  if (current) printables = await Promise.all((current.printables ?? []).map(async (pr: any) => ({ id: pr.id as string, title: pr.title as string, url: await store.sign(pr.file_path) })));
  const badges: Record<string, string[]> = {};
  for (const b of badgeRows) (badges[b.child_id] ??= []).push(b.badge_name ?? "Badge");
  const activityCounts: Record<string, Record<string, number>> = {};
  const strandOf = new Map<string, string>(); const totals: Record<string, number> = {};
  for (const s of ordered) for (const a of s.activities) { strandOf.set(a.id, a.strand); totals[a.strand] = (totals[a.strand] ?? 0) + 1; }
  for (const a of activities) { const st = strandOf.get(a.activity_id); if (st) { const mine = (activityCounts[a.child_id] ??= {}); mine[st] = (mine[st] ?? 0) + 1; } }
  const quest: Record<string, { done: number; total: number; next: string | null }> = {};
  for (const c of childIds) {
    const mine = await childSessions(store, c);
    const states = questStates(ordered, mine); const nextIdx = states.indexOf("current");
    const next = nextIdx >= 0 ? ordered[nextIdx] : null;
    quest[c] = { done: states.filter((s) => s === "done").length, total: ordered.length, next: next ? (isLesson(next) ? next.title : next.unit.title) : null };
  }
  const activityInfo = new Map<string, { step: string; chapter: string }>();
  for (const s of ordered) for (const a of s.activities) activityInfo.set(a.id, { step: a.step, chapter: s.title });
  const ideas = recent.filter((r) => activityInfo.get(r.activity_id)?.step === "idea" && !parseRecord(r.answer)).slice(0, 40).map((r) => ({ childId: r.child_id, answer: r.answer, chapter: activityInfo.get(r.activity_id)?.chapter ?? "", at: r.created_at }));

  // The newest lesson week: the family's current one when it is a lesson, otherwise none.
  const plan: Plan | null = current ? parsePlan(current.script) : null;
  let week: null | { sessionId: string; version: string; unit: string; unitNumber: number; weekNumber: number; title: string; topic: string; question: string; bands: Record<string, Plan["bands"]["sprouts"]>; children: Record<string, WeekChild> } = null;
  if (current && plan) {
    const campfire = (current.activities as any[]).filter((a) => a.step === "campfire").map((a) => a.id as string);
    const answers = await store.responses(null, (current.activities as any[]).map((a) => a.id as string));
    const children: Record<string, WeekChild> = {}; const bands: Record<string, Plan["bands"]["sprouts"]> = {};
    for (const k of kids) {
      const bp = plan.bands[k.age_band as keyof Plan["bands"]]; if (!bp) continue; bands[k.age_band] = bp;
      const steps = lessonSteps(current.activities, k.age_band);
      const recs = new Map<string, StepRecord>();
      for (const r of answers) { if (r.child_id !== k.id) continue; const rec = parseRecord(r.answer); if (rec && rec.v===plan.version) recs.set(r.activity_id, rec); }
      const evidence = describeEvidence(bp, steps, recs);
      const missionAt = activities.find((a) => a.child_id === k.id && campfire.includes(a.activity_id))?.completed_at ?? null;
      const day = (iso: string | null) => (iso ? iso.slice(0, 10) : null);
      children[k.id] = { band: k.age_band, evidence, missionAt: day(missionAt), record: weekRecord({ child: k.nickname, band: k.age_band as "sprouts", unit: `Unit ${current.unit.number}: ${current.unit.title}`, week: current.week_number, title: current.title, version: plan.version, plan: bp, ev: evidence, missionAt: day(missionAt), date: day(store.now())! }) };
    }
    week = { sessionId: current.id, version: plan.version, unit: current.unit.title, unitNumber: current.unit.number, weekNumber: current.week_number, title: current.title, topic: plan.topic, question: plan.question, bands, children };
  }
  return { current: current ? { ...current, printables } : null, badges, skills: activityCounts, strandTotals: totals, quest, ideas, week };
}

// ---------- child view ----------
export async function childMission(store: Store, childId: string) {
  const child = await store.child(childId);
  const [ordered, done, bd] = await Promise.all([loadOrdered(store), childSessions(store, child.id), store.badgeRows(child.id)]);
  const current = pickCurrentSession(ordered, done);
  const mission = current && { sessionId: current.id as string, title: current.title as string, unitTitle: current.unit.title as string, storyPrompt: current.unit.story_prompt as string, badgeName: current.unit.badge_name as string, done: ordered.filter((s) => done.has(s.id)).length, total: ordered.length };
  return { mission, badges: bd.map((b) => b.badge_name).filter((b): b is string => !!b) };
}
export async function questMap(store: Store, childId: string) {
  const child = await store.child(childId);
  const [series, news, done] = await Promise.all([loadOrdered(store), loadOrdered(store, "news"), childSessions(store, child.id)]);
  const states = questStates(series, done);
  return {
    chapters: series.map((s, i) => ({ sessionId: s.id as string, title: (isLesson(s) ? s.title : s.unit.title) as string, season: s.season.title as string, badge: s.unit.badge_name as string, state: states[i]!, lesson: isLesson(s) })),
    bonus: news.map((s) => ({ sessionId: s.id as string, title: s.unit.title as string, done: done.has(s.id) })),
  };
}

export type QuestStep = { id: string; step: string; kind: string; title: string; text: string; choices: string[]; done: boolean; answer: string | null; correct: boolean | null };
export type LessonView = {
  version: string; unit: string; unitNumber: number; week: number; title: string; topic: string; question: string; finished: boolean;
  quests: { quest: 1 | 2 | 3; title: string; blurb: string; state: "done" | "open" | "locked"; done: number; total: number; minutes: number }[];
  goals: { id: string; can: string; status: Evidence["goals"][number]["status"] }[];
  steps: { id: string; quest: 1 | 2 | 3; phase: string; title: string; text: string; minutes: number; optional: boolean; open: boolean; done: boolean; item: PublicItem; saved: { pick?: string | undefined; own?: string | undefined; cards?: Record<string, string> | undefined } }[];
  mission: { title: string } | null;
};
function lessonView(s: any, plan: Plan, band: string, recs: Map<string, StepRecord>): LessonView | null {
  const bp = plan.bands[band as keyof Plan["bands"]]; if (!bp) return null;
  const steps = readySteps(s, band); recs = new Map([...recs].filter(([id,r])=>r.v===plan.version && steps.some(st=>st.id===id&&st.item.type===r.t))); const done = doneOf(steps, recs, plan.version);
  const ev = describeEvidence(bp, steps, recs); const qs = questStatus(steps, done);
  return {
    version: plan.version, unit: s.unit.title, unitNumber: s.unit.number, week: s.week_number, title: s.title, topic: plan.topic, question: plan.question, finished: ev.finished,
    quests: qs.map((q, i) => ({ ...q, title: plan.quests[i]!.title, blurb: plan.quests[i]!.blurb })),
    goals: ev.goals.map((g) => ({ id: g.id, can: g.can, status: g.status })),
    steps: steps.map((st) => { const r = recs.get(st.id); const cards = r?.cards ? Object.fromEntries(Object.entries(r.cards).filter(([, c]) => c.ok && c.bin).map(([k, c]) => [k, c.bin!])) : undefined;
      return { id: st.id, quest: st.item.quest, phase: st.item.phase, title: st.title, text: st.text, minutes: st.minutes, optional: !!st.item.optional, open: stepOpen(steps, done, st.id), done: done.has(st.id), item: publicItem(st.item), saved: { pick: r?.done ? r.pick : undefined, own: r?.done ? r.own : undefined, cards } }; }),
    mission: (s.activities as any[]).some((a) => a.step === "campfire") ? { title: bp.mission.title } : null,
  };
}
export async function questChapter(store: Store, data: { childId: string; sessionId: string }) {
  const child = await store.child(data.childId);
  const s = await openSession(store, child.id, data.sessionId);
  const ids = (s.activities as any[]).map((a) => a.id as string);
  const plan = parsePlan(s.script);
  if (!plan && claimsV2(s.script)) throw new Error("This lesson needs a repair. Try another chapter for now.");
  if (plan) { const lesson = lessonView(s, plan, child.age_band, await records(store, child.id, ids)); if (!lesson) throw new Error("This lesson isn’t ready for your age yet."); return { sessionId: s.id as string, title: s.title as string, badge: s.unit.badge_name as string, steps: [] as QuestStep[], lesson }; }
  const [ap, ans] = await Promise.all([store.activityRows(child.id), store.responses(child.id, ids)]);
  const doneSet = new Set(ap.map((r) => r.activity_id)); const answers = new Map(ans.map((r) => [r.activity_id, r]));
  return {
    sessionId: s.id as string, title: s.unit.title as string, badge: s.unit.badge_name as string, lesson: null,
    steps: (s.activities as any[]).map((a: any): QuestStep => { const v = a.activity_versions.find((x: any) => x.age_band === child.age_band) ?? a.activity_versions[0]; const r = answers.get(a.id);
      return { id: a.id, step: a.step as string, kind: a.kind as string, title: v?.kid_title ?? a.title, text: v?.instructions ?? "", choices: (Array.isArray(v?.choices) ? v.choices : []).map((c: any) => c.label as string), done: doneSet.has(a.id), answer: r?.answer ?? null, correct: r?.correct ?? null }; }),
  };
}

/** After a child's own steps are all done: the chapter, and the unit badge once every week of the unit is done. */
async function finishSession(store: Store, childId: string, s: any) {
  await store.markSession(childId, s.id);
  // A unit badge is for the whole unit: while a lesson unit is still missing weeks, finishing the ones that exist earns none.
  const plan = parsePlan(s.script);
  if (plan && (s.unit.sessionIds as string[]).length < plan.unitWeeks) return { finished: true, badge: null as string | null };
  const mine = await childSessions(store, childId);
  if (!(s.unit.sessionIds as string[]).every((id) => mine.has(id))) return { finished: true, badge: null as string | null };
  await store.markBadge(childId, s.unit.id);
  return { finished: true, badge: (s.unit.badge_name as string) || null };
}
/** Older chapters: records an activity and, once the solo steps are done, the chapter and unit badge. */
async function markDone(store: Store, childId: string, s: any, activityId: string) {
  await store.markActivities([{ child_id: childId, activity_id: activityId }]);
  const mine = new Set((await store.activityRows(childId)).map((m) => m.activity_id));
  if (!soloDone(s.activities, mine)) return { finished: false, badge: null as string | null };
  return finishSession(store, childId, s);
}

export async function answerQuest(store: Store, data: { childId: string; sessionId: string; activityId: string; choice?: number | undefined; text?: string | undefined }) {
  const child = await store.child(data.childId);
  const s = await openSession(store, child.id, data.sessionId);
  const a = (s.activities as any[]).find((x) => x.id === data.activityId);
  if (!a || a.step === "campfire") throw new Error("That step isn’t part of this chapter.");
  // A lesson step is only ever finished through its own checked path, never through the older "Got it" button.
  if (isLesson(s) || claimsV2(s.script) || anyV2(a)) throw new Error("Open this step in the lesson.");
  const v = a.activity_versions.find((x: any) => x.age_band === child.age_band) ?? a.activity_versions[0];
  if (a.kind === "choice") {
    if (data.choice === undefined) throw new Error("Pick one of the answers.");
    const g = gradeChoice((v?.choices ?? []) as any, data.choice);
    await store.saveResponse(child.id, a.id, g.label, g.correct);
    if (!g.correct) return { correct: false, message: g.why, finished: false, badge: null };
    return { correct: true, message: g.why, ...(await markDone(store, child.id, s, a.id)) };
  }
  if (a.kind === "free") {
    if (!data.text) throw new Error("Tell Bugley your idea first!");
    const g = await store.guard(child, data.text);
    if (g.decision !== "allowed") return { correct: false, blocked: true, message: g.reply ?? "Let’s try a different idea.", finished: false, badge: null };
    await store.saveResponse(child.id, a.id, data.text, null);
    return { correct: true, message: "Bugley loves that idea!", ...(await markDone(store, child.id, s, a.id)) };
  }
  return { correct: true, message: "", ...(await markDone(store, child.id, s, a.id)) };
}

/** Older checklist activities only: a "done" step in a chapter this child may open. Questions, ideas and lesson steps are refused. */
export async function completeActivity(store: Store, data: { childId: string; activityId: string }) {
  const child = await store.child(data.childId);
  const all = [...(await loadOrdered(store)), ...(await loadOrdered(store, "news"))];
  const found = all.find((s) => (s.activities as any[]).some((a) => a.id === data.activityId));
  if (!found) throw new Error("We couldn’t find that step.");
  const s = await openSession(store, child.id, found.id);
  const a = (s.activities as any[]).find((x) => x.id === data.activityId);
  if (a.step === "campfire" || a.kind !== "done" || isLesson(s) || anyV2(a)) throw new Error("That step needs an answer first.");
  const r = await markDone(store, child.id, s, a.id);
  return { badge: r.badge };
}

export type LessonInput = { kind: "story" } | { kind: "make" } | { kind: "connect" } | { kind: "sort"; card: string; bin: string } | { kind: "choice"; choice: number } | { kind: "reflect"; starter: number; text?: string | undefined };
/**
 * One move in a lesson step. The server picks the child's age version, checks the step is open (nothing skipped),
 * grades against answers the browser never had, and writes the record itself. No Glow, stars or prizes are involved.
 */
export async function answerLesson(store: Store, data: { childId: string; sessionId: string; activityId: string; input: LessonInput }) {
  const child = await store.child(data.childId);
  const s = await openSession(store, child.id, data.sessionId);
  const plan = parsePlan(s.script); if (!plan) throw new Error("That chapter isn’t a lesson.");
  const steps = readySteps(s, child.age_band);
  const step = steps.find((x) => x.id === data.activityId); if (!step) throw new Error("That step isn’t part of this lesson.");
  const recs = await records(store, child.id, steps.map((x) => x.id));
  const done = doneOf(steps, recs, plan.version);
  if (!stepOpen(steps, done, step.id)) throw new Error("Finish the step before this one first.");
  const it = step.item, input = data.input, saved = recs.get(step.id), prev = saved?.v===plan.version?saved:null, now = store.now();
  if (input.kind !== it.type) throw new Error("That answer doesn’t fit this step.");
  let rec: StepRecord, correct = true, message = "", changed = true, graded: boolean | null = null;
  if (it.type === "sort" && input.kind === "sort") { const g = gradeSort(it, prev, plan.version, input.card, input.bin, now); rec = g.rec; correct = g.correct; message = g.why; changed = g.changed; graded = g.done ? true : null; }
  else if (it.type === "choice" && input.kind === "choice") { const g = gradeChoice2(it, prev, plan.version, input.choice, now); rec = g.rec; correct = g.correct; message = g.why; changed = g.changed; graded = g.done ? true : false; }
  else if (it.type === "reflect" && input.kind === "reflect") {
    const st = it.starters[input.starter]; if (!st) throw new Error("Pick one to finish your thought.");
    // C1 uses prepared reflection choices. Own words go on the child's paper, not to a paid text-check service.
    if (input.text?.trim()) throw new Error("Keep your own words on your paper. Pick a thought here.");
    rec = recordPlain(it, prev, plan.version, now, { pick: st.label }); changed = !prev?.done;
  } else { rec = recordPlain(it, prev, plan.version, now); changed = !prev?.done; }
  if (changed) await store.saveResponse(child.id, step.id, JSON.stringify(rec), graded);
  if (!rec.done) return { correct, message, done: false, finished: false, badge: null as string | null };
  await store.markActivities([{ child_id: child.id, activity_id: step.id }]);
  recs.set(step.id, rec);
  if (!lessonComplete(steps, doneOf(steps, recs, plan.version))) return { correct, message, done: true, finished: false, badge: null as string | null };
  return { correct, message, done: true, ...(await finishSession(store, child.id, s)) };
}

/** Family Table finish, recorded by a signed-in parent. For chapters and lessons with a Campfire it records only that shared moment. */
export async function completeFamilySession(store: Store, data: { sessionId: string; childIds: string[] }) {
  const kids = await Promise.all(data.childIds.map((id) => store.child(id).catch(() => null)));
  if (kids.some((k) => !k)) throw new Error("We couldn’t find one of those players.");
  const ids = data.childIds;
  const all = [...(await loadOrdered(store)), ...(await loadOrdered(store, "news"))];
  const session = all.find((s) => s.id === data.sessionId);
  if (!session) throw new Error("We couldn’t find this session.");
  const allActs = session.activities as any[];
  const campfire = allActs.filter((a) => a.step === "campfire");
  if (!campfire.length && isLesson(session)) return { awarded: [] as string[], badge: null as string | null };
  // Quest chapters and lessons: the Campfire only records the shared moment; map lights come from each child's own steps.
  const acts = campfire.length ? campfire : allActs;
  await store.markActivities(ids.flatMap((c) => acts.map((a) => ({ child_id: c, activity_id: a.id as string }))));
  if (campfire.length) return { awarded: [] as string[], badge: null as string | null };
  const awarded: string[] = [];
  for (const c of ids) { const r = await finishSession(store, c, session); if (r.badge) awarded.push(c); }
  return { awarded, badge: (session.unit.badge_name as string) ?? null };
}
