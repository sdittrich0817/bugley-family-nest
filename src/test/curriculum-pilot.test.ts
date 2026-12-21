import { describe, expect, it } from "vitest";
import * as api from "@/lib/curriculum.server";
import { describeEvidence, itemSchema, lessonSteps, parseItem, parsePlan, parseRecord, planSchema, publicItem, type Item } from "@/lib/lesson";
import { emptyState, memoryStore, type StandinKid } from "./learn-standin";
import { IDS, plan, steps as SOURCE, weekTree } from "../../curriculum/c2/u1w1";

const P = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
const kid = (id: string, age: number, parent = P): StandinKid => ({ id, parent_id: parent, nickname: `Tester ${age}`, age, age_band: age <= 6 ? "sprouts" : age <= 9 ? "explorers" : "builders", bugley_stage: "scout" });
const SPROUT = kid("a0000000-0000-4000-8000-000000000006", 6), EXPLORER = kid("a0000000-0000-4000-8000-000000000008", 8), BUILDER = kid("a0000000-0000-4000-8000-000000000011", 11), STRANGER = kid("a0000000-0000-4000-8000-000000000099", 8, OTHER);
const LEGACY = { id: "5e000000-0000-4000-8000-000000000001", number: 1, title: "Season One", kind: "series", published: true, units: [{ id: "u-old", number: 1, title: "Meet Bugley", published: true, lead_strand: "understand", badge_name: "Golden Rules", sessions: [{ id: "s-old", week_number: 1, title: "Old week", parent_primer: "", script: "Step one\nStep two", printables: [], activities: [
  { id: "old-story", position: 1, title: "Story", strand: "understand", step: "story", kind: "done", activity_versions: [{ age_band: "explorers", kid_title: "Story", instructions: "Read.", minutes: 2, choices: [] }] },
  { id: "old-try", position: 2, title: "Try", strand: "understand", step: "try", kind: "choice", activity_versions: [{ age_band: "explorers", kid_title: "Try", instructions: "Pick.", minutes: 2, choices: [{ label: "A", correct: false, why: "No" }, { label: "B", correct: true, why: "Yes" }] }] },
  { id: "old-fire", position: 3, title: "Campfire", strand: "decide", step: "campfire", kind: "done", activity_versions: [{ age_band: "explorers", kid_title: "Campfire", instructions: "Talk.", minutes: 5, choices: [] }] },
] }] }] };
function world(seasons: any[] = [weekTree()], kids = [SPROUT, EXPLORER, BUILDER, STRANGER], userId = P) { const state = emptyState(); let n = 0; return { state, store: memoryStore({ userId, kids, seasons, state, now: () => new Date(Date.UTC(2026, 11, 20, 10, 0, n++)).toISOString() }) }; }
const S = IDS.session, act = (key: string) => IDS.act(SOURCE.findIndex((s) => s.key === key) + 1);
const item = (key: string, band: "sprouts" | "explorers" | "builders") => SOURCE.find((s) => s.key === key)!.bands[band].item!;
const right = (it: Item) => (it.type === "choice" ? it.options.findIndex((o) => o.correct) : -1);
const wrong = (it: Item) => (it.type === "choice" ? it.options.findIndex((o) => !o.correct) : -1);
const go = (store: api.Store, k: StandinKid, key: string, input: api.LessonInput) => api.answerLesson(store, { childId: k.id, sessionId: S, activityId: act(key), input });
/** Plays the whole week the way the screen does; `miss` lists steps where the first answer is wrong. */
async function play(store: api.Store, k: StandinKid, o: { miss?: string[]; until?: string; game?: boolean } = {}) {
  const band = k.age_band as "sprouts";
  for (const s of SOURCE) { if (s.key === o.until || s.key === "mission") break; const it = s.bands[band].item!;
    if (it.type === "story" || it.type === "make") await go(store, k, s.key, { kind: it.type });
    if (it.type === "connect" && o.game) await go(store, k, s.key, { kind: "connect" });
    if (it.type === "reflect") await go(store, k, s.key, { kind: "reflect", starter: 0 });
    if (it.type === "choice") { if (o.miss?.includes(s.key)) await go(store, k, s.key, { kind: "choice", choice: wrong(it) }); await go(store, k, s.key, { kind: "choice", choice: right(it) }); }
    if (it.type === "sort") for (const c of it.cards) { if (o.miss?.includes(s.key) && c === it.cards[0]) await go(store, k, s.key, { kind: "sort", card: c.key, bin: it.bins.find((x) => x.key !== c.bin)!.key }); await go(store, k, s.key, { kind: "sort", card: c.key, bin: c.bin }); }
  }
}

describe("Week 1 draft content", () => {
  it("passes the lesson checks for every age track", () => {
    expect(planSchema.safeParse(plan).success).toBe(true);
    for (const s of SOURCE) for (const band of ["sprouts", "explorers", "builders"] as const) { const it = s.bands[band].item; if (it) expect(itemSchema.safeParse(it).success, `${s.key} ${band}`).toBe(true); }
  });
  it("gives each track three goals and one fresh check question for each goal", () => {
    const tree = weekTree().units[0]!.sessions[0]!;
    for (const band of ["sprouts", "explorers", "builders"] as const) {
      const st = lessonSteps(tree.activities, band); const goals = plan.bands[band].objectives.map((o) => o.id);
      expect(goals).toHaveLength(3);
      for (const g of goals) expect(st.filter((x) => x.item.phase === "show" && x.item.objective === g)).toHaveLength(1);
      expect(Object.keys(plan.bands[band].next).sort()).toEqual([...goals].sort());
    }
  });
  it("follows Discover, Practice, Make, Think back, Show in that order", () => {
    const st = lessonSteps(weekTree().units[0]!.sessions[0]!.activities, "explorers");
    expect([...new Set(st.map((x) => x.item.phase))]).toEqual(["discover", "practice", "apply", "reflect", "show"]);
  });
  it("keeps the youngest track short, pictured and free of typing", () => {
    const st = lessonSteps(weekTree().units[0]!.sessions[0]!.activities, "sprouts");
    for (const x of st) { if (x.item.type === "story") for (const p of x.item.pages) for (const sentence of p.text.split(/[.!?]\s/)) expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(12);
      if (x.item.type === "choice") { expect(x.item.options.length).toBeLessThanOrEqual(3); expect(x.item.options.every((o) => o.piece)).toBe(true); }
      if (x.item.type === "sort") { expect(x.item.bins).toHaveLength(2); expect(x.item.cards.every((c) => c.piece)).toBe(true); }
      if (x.item.type === "reflect") expect(x.item.own).toBe(false); }
    expect(lessonSteps(weekTree().units[0]!.sessions[0]!.activities, "builders").find((x) => x.item.type === "sort")!.item).toMatchObject({ bins: [{}, {}, {}] });
  });
  it("makes the game an extra that no goal depends on", () => {
    for (const band of ["sprouts", "explorers", "builders"] as const) { const g = item("game", band); expect(g.type).toBe("connect"); expect(g.optional).toBe(true); expect(g.objective).toBeUndefined(); }
  });
  it("never sends answers or reasons to the child's device", async () => {
    const { store } = world(); const view = await api.questChapter(store, { childId: EXPLORER.id, sessionId: S });
    const sent = JSON.stringify(view);
    expect(sent).not.toMatch(/"correct":(true|false)|"why"|"bin"/);
    const sort = item("sort", "explorers"); if (sort.type === "sort") expect(sent).not.toContain(sort.cards[0]!.why);
    expect(JSON.stringify(publicItem(item("what", "explorers")))).not.toContain("why");
  });
  it("reads older weeks as older weeks", () => {
    expect(parsePlan("Bugley's Hello (5 min)\nWarm-up")).toBeNull(); expect(parseItem([])).toBeNull(); expect(parseItem([{ label: "A", correct: true, why: "" }])).toBeNull(); expect(parseRecord("my idea")).toBeNull();
  });
});

describe("Lesson answers are checked and recorded by the server", () => {
  it("finishes the week only after every needed step, in order", async () => {
    const { store, state } = world();
    await play(store, EXPLORER, { until: "show3" });
    expect(state.sessions).toHaveLength(0);
    const last = await go(store, EXPLORER, "show3", { kind: "choice", choice: right(item("show3", "explorers")) });
    expect(last).toMatchObject({ correct: true, done: true, finished: true, badge: null });
    expect(state.sessions).toEqual([{ parent_id: P, child_id: EXPLORER.id, session_id: S }]);
    expect(state.badges).toHaveLength(0);
  });
  it("refuses a step while an earlier one is unfinished", async () => {
    const { store, state } = world();
    await expect(go(store, EXPLORER, "show1", { kind: "choice", choice: right(item("show1", "explorers")) })).rejects.toThrow("Finish the step before this one first.");
    await expect(go(store, EXPLORER, "sort", { kind: "sort", card: "photos", bin: "help" })).rejects.toThrow("Finish the step before this one first.");
    expect(state.writes).toBe(0);
  });
  it("holds the unit badge until all six weeks of the unit exist and are finished", async () => {
    const { store, state } = world(); await play(store, SPROUT); await play(store, BUILDER);
    expect(state.sessions).toHaveLength(2); expect(state.badges).toHaveLength(0);
  });
  it("lets the optional game be skipped without blocking anything", async () => {
    const { store, state } = world(); await play(store, BUILDER);
    expect(state.sessions).toHaveLength(1);
    expect(state.responses.some((r) => r.activity_id === act("game"))).toBe(false);
  });
  it("gives a wrong answer its own reason, keeps the step open and remembers the first try", async () => {
    const { store, state } = world(); await play(store, EXPLORER, { until: "what" });
    const it = item("what", "explorers"); if (it.type !== "choice") throw new Error("choice");
    const miss = await go(store, EXPLORER, "what", { kind: "choice", choice: wrong(it) });
    expect(miss).toMatchObject({ correct: false, done: false, finished: false }); expect(miss.message).toBe(it.options[wrong(it)]!.why);
    expect(state.activities.some((a) => a.activity_id === act("what"))).toBe(false);
    const hit = await go(store, EXPLORER, "what", { kind: "choice", choice: right(it) });
    expect(hit).toMatchObject({ correct: true, done: true });
    const rec = parseRecord(state.responses.find((r) => r.activity_id === act("what"))!.answer)!;
    expect(rec).toMatchObject({ tries: 2, first: false, done: true });
  });
  it("does not change a finished answer when it is sent again", async () => {
    const { store, state } = world(); await play(store, EXPLORER, { until: "sort" });
    const before = JSON.stringify(state.responses); const writes = state.writes;
    await go(store, EXPLORER, "what", { kind: "choice", choice: wrong(item("what", "explorers")) });
    await go(store, EXPLORER, "story", { kind: "story" });
    expect(JSON.stringify(state.responses)).toBe(before); expect(state.writes).toBe(writes + 2);
  });
  it("sorts one card at a time and finishes the step when every card is in its pile", async () => {
    const { store, state } = world(); await play(store, SPROUT, { until: "sort" });
    const it = item("sort", "sprouts"); if (it.type !== "sort") throw new Error("sort");
    const miss = await go(store, SPROUT, "sort", { kind: "sort", card: "hug", bin: "ai" });
    expect(miss).toMatchObject({ correct: false, done: false });
    for (const c of it.cards) { const r = await go(store, SPROUT, "sort", { kind: "sort", card: c.key, bin: c.bin }); expect(r.correct).toBe(true); }
    const rec = parseRecord(state.responses.find((r) => r.activity_id === act("sort"))!.answer)!;
    expect(rec.done).toBe(true); expect(rec.first).toBe(false); expect(rec.cards!["hug"]).toMatchObject({ tries: 2, first: false, ok: true });
    await expect(go(store, SPROUT, "sort", { kind: "sort", card: "nope", bin: "ai" })).rejects.toThrow();
  });
  it("grades with the child's own age version, whatever the device sends", async () => {
    const { store } = world(); await play(store, SPROUT, { until: "what" });
    // The Explorer card keys and a fourth answer do not exist for a Sprout.
    await expect(go(store, SPROUT, "what", { kind: "choice", choice: 3 })).rejects.toThrow("Pick one of the answers.");
    await go(store, SPROUT, "what", { kind: "choice", choice: right(item("what", "sprouts")) });
    await expect(go(store, SPROUT, "sort", { kind: "sort", card: "photos", bin: "help" })).rejects.toThrow("Pick a card and a pile.");
    await expect(go(store, SPROUT, "sort", { kind: "choice", choice: 0 })).rejects.toThrow("That answer doesn’t fit this step.");
  });
  it("refuses another family's child, and a child of this family from another account", async () => {
    const { store, state } = world();
    await expect(go(store, STRANGER, "story", { kind: "story" })).rejects.toThrow("We couldn’t find that player.");
    await expect(api.questChapter(store, { childId: STRANGER.id, sessionId: S })).rejects.toThrow("We couldn’t find that player.");
    await expect(api.completeFamilySession(store, { sessionId: S, childIds: [EXPLORER.id, STRANGER.id] })).rejects.toThrow("We couldn’t find one of those players.");
    const theirs = memoryStore({ userId: OTHER, kids: [SPROUT, EXPLORER, BUILDER, STRANGER], seasons: [weekTree()], state });
    await expect(api.answerLesson(theirs, { childId: EXPLORER.id, sessionId: S, activityId: act("story"), input: { kind: "story" } })).rejects.toThrow("We couldn’t find that player.");
    expect(state.writes).toBe(0);
  });
  it("refuses a week that is not published or does not exist", async () => {
    const { store } = world([weekTree(false)]);
    await expect(api.questChapter(store, { childId: EXPLORER.id, sessionId: S })).rejects.toThrow("We couldn’t find that chapter.");
    await expect(go(store, EXPLORER, "story", { kind: "story" })).rejects.toThrow("We couldn’t find that chapter.");
  });
  it("blocks the older shortcuts on lesson steps", async () => {
    const { store, state } = world();
    await expect(api.answerQuest(store, { childId: EXPLORER.id, sessionId: S, activityId: act("show1") })).rejects.toThrow("Open this step in the lesson.");
    await expect(api.answerQuest(store, { childId: EXPLORER.id, sessionId: S, activityId: act("story") })).rejects.toThrow("Open this step in the lesson.");
    await expect(api.completeActivity(store, { childId: EXPLORER.id, activityId: act("show1") })).rejects.toThrow("That step needs an answer first.");
    await expect(api.completeActivity(store, { childId: EXPLORER.id, activityId: act("make") })).rejects.toThrow("That step needs an answer first.");
    expect(state.writes).toBe(0);
  });
  it("keeps reflection as prepared choices and rejects typing before any paid safety check", async () => {
    const {store,state}=world(); await play(store, EXPLORER, {until:"reflect"});
    await expect(go(store,EXPLORER,"reflect",{kind:"reflect",starter:1,text:"I live on Oak street"})).rejects.toThrow("Keep your own words on your paper.");
    expect(state.guardCalls).toBe(0); expect(state.responses.some(r=>r.activity_id===act("reflect"))).toBe(false);
    await go(store,EXPLORER,"reflect",{kind:"reflect",starter:1});
    expect(parseRecord(state.responses.find(r=>r.activity_id===act("reflect"))!.answer)).toMatchObject({done:true,pick:item("reflect","explorers").type==='reflect'?'I’ll check answers with another source.':""});
    expect(state.guardCalls).toBe(0);
  });
  it.each(["markActivities","markSession"] as const)("repairs a partial final save after %s fails without rewriting the answer", async method => {
    const {store,state}=world(); await play(store,EXPLORER,{until:"show3"});
    const original=store[method]; let fails=true;
    Object.assign(store,{[method]:async(...args:any[])=>{if(fails){fails=false;throw Error("Temporary save failure");}return (original as any)(...args);}});
    await expect(go(store,EXPLORER,"show3",{kind:"choice",choice:right(item("show3","explorers"))})).rejects.toThrow("Temporary save failure");
    const answer=state.responses.find(r=>r.activity_id===act("show3"))!.answer;
    const r=await go(store,EXPLORER,"show3",{kind:"choice",choice:right(item("show3","explorers"))});
    expect(r.finished).toBe(true);expect(state.sessions).toHaveLength(1);expect(state.activities.some(a=>a.activity_id===act("show3"))).toBe(true);
    expect(state.responses.find(r=>r.activity_id===act("show3"))!.answer).toBe(answer);
  });
});

describe("Finishing is not the same as understanding", () => {
  const evidenceFor = async (store: api.Store, k: StandinKid) => (await api.familyCurriculum(store)).week!.children[k.id]!.evidence;
  it("describes a goal from its check question: first try, another try, or still practising", async () => {
    const { store } = world(); await play(store, EXPLORER, { miss: ["show2"], until: "show3" });
    const ev = await evidenceFor(store, EXPLORER);
    expect(ev.goals.map((g) => g.status)).toEqual(["shown", "support", "notyet"]);
    expect(ev.finished).toBe(false); expect(ev.goals[0]!.next).toBeNull(); expect(ev.goals[1]!.next).toBe(plan.bands.explorers.next["o2"]);
    await go(store, EXPLORER, "show3", { kind: "choice", choice: wrong(item("show3", "explorers")) });
    expect((await evidenceFor(store, EXPLORER)).goals[2]!.status).toBe("practising");
  });
  it("shows no understanding for stories, making, the game or progress marks alone", async () => {
    const { store, state } = world(); await play(store, BUILDER, { until: "what" });
    // Marks written straight into the progress tables (the path a browser can still reach today) add nothing.
    for (const s of SOURCE) state.activities.push({ parent_id: P, child_id: BUILDER.id, activity_id: act(s.key), completed_at: "2026-12-20T00:00:00Z" });
    state.sessions.push({ parent_id: P, child_id: BUILDER.id, session_id: S });
    const ev = await evidenceFor(store, BUILDER);
    expect(ev.goals.every((g) => g.status === "notyet")).toBe(true); expect(ev.finished).toBe(false); expect(ev.steps.done).toBe(1);
    const view = await api.questChapter(store, { childId: BUILDER.id, sessionId: S });
    expect(view.lesson!.finished).toBe(false); expect(view.lesson!.steps.filter((x) => x.done)).toHaveLength(1);
    await expect(go(store, BUILDER, "show1", { kind: "choice", choice: right(item("show1", "builders")) })).rejects.toThrow("Finish the step before this one first.");
  });
  it("ignores a forged format-2 session mark on both the map and family strip", async () => {
    const {store,state}=world();state.sessions.push({parent_id:P,child_id:EXPLORER.id,session_id:S});
    expect((await api.questMap(store,EXPLORER.id)).chapters[0]!.state).toBe("current");
    expect((await api.familyCurriculum(store)).quest[EXPLORER.id]!.done).toBe(0);
  });
  it("doesn't borrow another age's content when a track is missing", async()=>{
    const tree=weekTree();tree.units[0]!.sessions[0]!.activities[1]!.activity_versions=tree.units[0]!.sessions[0]!.activities[1]!.activity_versions.filter(v=>v.age_band!=="sprouts");
    const {store}=world([tree]);await expect(api.questChapter(store,{childId:SPROUT.id,sessionId:S})).rejects.toThrow("This lesson isn’t ready for your age yet.");
  });
  it("keeps a record from an older lesson version out of new evidence",async()=>{
    const {store,state}=world();await play(store,EXPLORER,{until:"what"});const r=state.responses[0]!;r.answer=JSON.stringify({...JSON.parse(r.answer),v:"older-draft"});
    const v=await api.questChapter(store,{childId:EXPLORER.id,sessionId:S});expect(v.lesson!.steps[0]!.done).toBe(false);
    await expect(go(store,EXPLORER,"what",{kind:"choice",choice:0})).rejects.toThrow("Finish the step before this one first.");
  });
  it("ignores a made-up record that is not in the lesson format", () => {
    const st = lessonSteps(weekTree().units[0]!.sessions[0]!.activities, "explorers");
    const ev = describeEvidence(plan.bands.explorers, st, new Map());
    expect(ev.goals.every((g) => g.status === "notyet")).toBe(true);
    expect(parseRecord(JSON.stringify({ f: 2, done: true }))).toBeNull();
  });
  it("gives each child their own track, record and next practice", async () => {
    const { store } = world(); await play(store, SPROUT); await play(store, EXPLORER, { miss: ["show1"] });
    const fam = await api.familyCurriculum(store);
    expect(Object.keys(fam.week!.bands).sort()).toEqual(["builders", "explorers", "sprouts"]);
    expect(fam.week!.children[SPROUT.id]!.evidence.finished).toBe(true);
    expect(fam.week!.children[EXPLORER.id]!.evidence.goals[0]!.status).toBe("support");
    expect(fam.week!.children[BUILDER.id]!.evidence.steps.done).toBe(0);
    expect(fam.week!.children[STRANGER.id]).toBeUndefined();
    const rec = fam.week!.children[SPROUT.id]!.record;
    expect(rec).toContain("Estimates only, not certified hours"); expect(rec).toContain("not a grade"); expect(rec).not.toMatch(/\d+\s?%|score:/i);
  });
  it("records the family mission as a parent's note, not as the child's lesson", async () => {
    const { store, state } = world();
    await api.completeFamilySession(store, { sessionId: S, childIds: [EXPLORER.id] });
    expect(state.activities.map((a) => a.activity_id)).toEqual([act("mission")]); expect(state.sessions).toHaveLength(0);
    const fam = await api.familyCurriculum(store);
    expect(fam.week!.children[EXPLORER.id]!.missionAt).toBe("2026-12-20"); expect(fam.week!.children[EXPLORER.id]!.evidence.steps.done).toBe(0);
  });
  it("never touches Glow, stars or prizes", async () => {
    const { store, state } = world(); await play(store, EXPLORER, { game: true });
    expect(Object.keys(state).sort()).toEqual(["activities", "badges", "guardCalls", "responses", "sessions", "writes"]); expect(state.badges).toHaveLength(0); expect(state.guardCalls).toBe(0);
  });
});

describe("Older learning keeps working", () => {
  it("opens, answers and finishes an older chapter as before", async () => {
    const { store, state } = world([LEGACY, weekTree()]);
    const view = await api.questChapter(store, { childId: EXPLORER.id, sessionId: "s-old" });
    expect(view.lesson).toBeNull(); expect(view.steps.map((s) => s.kind)).toEqual(["done", "choice", "done"]); expect(view.steps[1]!.choices).toEqual(["A", "B"]);
    await api.answerQuest(store, { childId: EXPLORER.id, sessionId: "s-old", activityId: "old-story" });
    expect(await api.answerQuest(store, { childId: EXPLORER.id, sessionId: "s-old", activityId: "old-try", choice: 0 })).toMatchObject({ correct: false, finished: false });
    expect(await api.answerQuest(store, { childId: EXPLORER.id, sessionId: "s-old", activityId: "old-try", choice: 1 })).toMatchObject({ correct: true, finished: true, badge: "Golden Rules" });
    expect(state.sessions.map((s) => s.session_id)).toEqual(["s-old"]);
  });
  it("keeps the new week locked until the earlier chapter is finished, then opens it", async () => {
    const { store } = world([LEGACY, weekTree()]);
    expect((await api.questMap(store, EXPLORER.id)).chapters.map((c) => [c.state, c.lesson])).toEqual([["current", false], ["locked", true]]);
    await expect(go(store, EXPLORER, "story", { kind: "story" })).rejects.toThrow("Finish the glowing chapter first!");
    await api.answerQuest(store, { childId: EXPLORER.id, sessionId: "s-old", activityId: "old-story" });
    await api.answerQuest(store, { childId: EXPLORER.id, sessionId: "s-old", activityId: "old-try", choice: 1 });
    expect((await api.questMap(store, EXPLORER.id)).chapters.map((c) => c.state)).toEqual(["done", "current"]);
    await go(store, EXPLORER, "story", { kind: "story" });
  });
  it("only lets the older checklist button finish a plain step in an open chapter", async () => {
    const { store, state } = world([LEGACY, weekTree()]);
    await expect(api.completeActivity(store, { childId: EXPLORER.id, activityId: "old-try" })).rejects.toThrow("That step needs an answer first.");
    await expect(api.completeActivity(store, { childId: EXPLORER.id, activityId: "old-fire" })).rejects.toThrow("That step needs an answer first.");
    await expect(api.completeActivity(store, { childId: EXPLORER.id, activityId: "missing" })).rejects.toThrow("We couldn’t find that step.");
    await api.completeActivity(store, { childId: EXPLORER.id, activityId: "old-story" });
    expect(state.activities.map((a) => a.activity_id)).toEqual(["old-story"]);
  });
  it("keeps earlier progress and badges when the new week arrives", async () => {
    const { store, state } = world([LEGACY, weekTree()]);
    state.sessions.push({ parent_id: P, child_id: EXPLORER.id, session_id: "s-old" }); state.badges.push({ parent_id: P, child_id: EXPLORER.id, unit_id: "u-old" });
    const fam = await api.familyCurriculum(store);
    expect(fam.badges[EXPLORER.id]).toEqual(["Golden Rules"]); expect(fam.quest[EXPLORER.id]).toMatchObject({ done: 1, total: 2, next: plan.topic });
    expect((await api.childMission(store, EXPLORER.id)).badges).toEqual(["Golden Rules"]);
  });
});
