import { beforeEach, describe, expect, it, vi } from "vitest";
import { atomicBooksRpc } from "@/test/atomic-books-standin";
import { v3Details } from "./v3";

/** Finish and continue: a finished comic, story or picture must reopen, finish again and join a book without
 * losing or rewriting the child's words, art, frozen characters, Story Memory, cover or page layouts, and without
 * any drawing, AI help or Glow. Everything here is a stand-in: an in-memory table, no database, AI or payment. */
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (i: unknown) => unknown = (i) => i;
    const chain: any = { middleware: () => chain, inputValidator: (fn: (i: unknown) => unknown) => { validate = fn; return chain; }, handler: (fn: any) => (args: any) => fn({ ...args, data: validate(args?.data) }) };
    return chain;
  },
  createMiddleware: () => { const m: any = { middleware: () => m, inputValidator: () => m, server: () => m }; return m; },
}));
vi.mock("./kid-device-auth", () => ({ requireKidOrParentAuth: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("./parent-device.functions", () => ({ requireParentDevice: {} }));
vi.mock("@/lib/stripe.server", () => ({ createStripeClient: vi.fn(), getStripeErrorMessage: vi.fn() }));

const PARENT = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
const CHILD = "33333333-3333-4333-8333-333333333333", SIBLING = "33333333-3333-4333-8333-333333333334";
const HERO = "55555555-5555-4555-8555-555555555555", FRIEND = "55555555-5555-4555-8555-555555555556";
const COMIC = "66666666-6666-4666-8666-666666666661", STORY = "66666666-6666-4666-8666-666666666662", PICTURE = "66666666-6666-4666-8666-666666666663";
const art = (name: string) => `${PARENT}/${CHILD}/${name}.png`;

/** What ran behind the plan check. Drawings, AI and Glow must stay at zero in every test below. */
let reached: string[] = [];
const count = (name: string) => reached.filter((x) => x === name).length;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
let db: Record<string, Row[]> = {};
let tick = 0;
/** Every row ever added, including ones withdrawn again. */
let everInserted: Row[] = [];
/** Test switch: every table request takes a moment, so two requests really overlap (both read before either saves). */
let slow = false;
const latency = () => (slow ? new Promise<void>((r) => setTimeout(r, 0)) : Promise.resolve());
/** Runs two requests at the same moment. */
async function together(a: () => Promise<Row>, b: () => Promise<Row>) {
  slow = true;
  try { const first = a(); await new Promise((r) => setTimeout(r, 0)); const second = b(); return await Promise.all([first, second]); }
  finally { slow = false; }
}
/** Test switch: saves to book rows are refused, as if the book kept changing in another window. */
let bookSavesFail = false;
const blockWrites = (table: string, found: Row[]) => bookSavesFail && table === "studio_creations" && found.some((r) => r["kind"] === "book");
/** A small in-memory table with the filters the server code uses (eq, in, is, conditional update, insert). */
function from(table: string) {
  const rows = (db[table] ??= []);
  const filters: ((r: Row) => boolean)[] = [];
  let patch: Row | null = null, inserted: Row[] | null = null, remove = false;
  const hit = () => rows.filter((r) => filters.every((f) => f(r)));
  const exec = () => {
    if (inserted) {
      // Like the real table: a second row with the same id is refused.
      if (inserted.some((x) => x["id"] && rows.some((r) => r["id"] === x["id"]))) return { data: [], error: { message: "duplicate key" } };
      rows.push(...inserted); everInserted.push(...inserted); return { data: inserted, error: null };
    }
    const found = hit();
    if (remove) { for (const r of found) rows.splice(rows.indexOf(r), 1); return { data: structuredClone(found), error: null }; }
    if (patch && blockWrites(table, found)) return { data: [], error: null };
    if (patch) for (const r of found) {
      const next = structuredClone(patch);
      // Save times always move forward, so two saves in the same millisecond still count as different versions.
      if (typeof next["updated_at"] === "string" && next["updated_at"] <= r["updated_at"]) next["updated_at"] = new Date(Date.parse(r["updated_at"]) + 1).toISOString();
      Object.assign(r, next);
    }
    return { data: structuredClone(found), error: null };
  };
  const q: any = {
    select: () => q, order: () => q, limit: () => q, lt: () => q, contains: () => q,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
    in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
    is: (c: string, v: unknown) => (filters.push((r) => (r[c] ?? null) === v), q),
    update: (p: Row) => (patch = p, q),
    delete: () => (remove = true, q),
    insert: (r: Row | Row[]) => (inserted = (Array.isArray(r) ? r : [r]).map((x) => ({ deleted_at: null, favorite: false, images: [], created_at: `2026-12-18T11:00:${String(++tick).padStart(2, "0")}.000Z`, updated_at: `2026-12-18T11:00:${String(tick).padStart(2, "0")}.000Z`, ...structuredClone(x) })), q),
    maybeSingle: async () => { await latency(); const r = exec(); return { data: r.data[0] ?? null, error: r.error }; },
    single: async () => { await latency(); const r = exec(); return { data: r.data[0] ?? null, error: r.error }; },
    then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => latency().then(exec).then(ok, bad),
  };
  return q;
}
/** Test switch: the database operation fails after its first write, as if the server or database stopped mid-way. */
let failMidway = false;
/** The two all-or-nothing book operations, mirrored offline (the real SQL is checked by tests/db/studio-atomic-books.sql). */
const rpcNow = atomicBooksRpc(() => (db["studio_creations"] ??= []), { failAfterFirstWrite: () => failMidway, onInsert: (r) => everInserted.push(r) });
/** Test hook: runs just before each book operation, to make its read out of date. */
let stale: (() => void) | null = null;
const rpc = async (name: string, args: Row) => { await latency(); reached.push(`rpc:${name}`); stale?.(); return rpcNow(name, args); };
const sb = { from };
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (t: string) => from(t), rpc: (n: string, a: Row) => rpc(n, a) } }));
const kids: Row[] = [{ id: CHILD, parent: PARENT, nickname: "Ada", age: 8, age_band: "explorers" }, { id: SIBLING, parent: PARENT, nickname: "Bo", age: 6, age_band: "sprouts" }];
const studio = {
  loadChild: async (_sb: unknown, userId: string, childId: string) => { const k = kids.find((x) => x.id === childId && x.parent === userId); if (!k) throw new Error("Choose your own player."); return k; },
  guardChildText: async (_sb: unknown, _u: string, _c: unknown, text: string) => { reached.push("text-check"); return /elm street/i.test(text) ? { decision: "redirected", reply: "Try a made-up place." } : { decision: "allowed" }; },
  saveCreation: async (userId: string, row: Row) => { const id = crypto.randomUUID(); db["studio_creations"]!.push({ id, parent_id: userId, body: null, images: [], details: null, style_key: null, favorite: false, deleted_at: null, project: null, position: 0, created_at: `2026-12-18T10:00:0${++tick}.000Z`, updated_at: `2026-12-18T10:00:0${tick}.000Z`, ...row }); return id; },
};
vi.mock("./studio.server", () => studio);
vi.mock("@/lib/studio.server", () => studio);
vi.mock("./studio-ai.server", () => ({ aiObject: async () => { reached.push("ai"); return null; } }));
/** What the drawing stand-in was asked for. It never draws. */
let drawn: Row[] = [];
const images = { generateImage: async (_sb: unknown, _u: string, input: Row) => { reached.push("drawing"); drawn.push(input); return { ok: false, reply: "Stand-in: drawing is off." }; }, signPaths: async (p: string[]) => p.map((x) => `signed:${x}`) };
vi.mock("./images.server", () => images);
vi.mock("@/lib/images.server", () => images);
vi.mock("./ai-attribution.server", () => ({ aiWorkflow: (_m: unknown, fn: () => unknown) => fn(), aiStage: (_m: unknown, fn: () => unknown) => fn(), markDelivery: async () => {} }));
vi.mock("./allowed-verdict.server", () => ({ allowedVerdictWorkflow: (fn: () => unknown) => fn() }));
const glow = () => { reached.push("glow"); return Promise.resolve(null); };
vi.mock("./glow.server", () => ({ chargeGlow: glow, giftGlowServer: glow, refundGlowOnce: glow }));

const ENV = { environment: "sandbox" as const };
const ctx = (userId = PARENT) => ({ supabase: sb, userId });
const call = async (mod: string, fn: string, data: Row, userId = PARENT) => (await import(/* @vite-ignore */ `./${mod}.functions.ts`))[fn]({ data: { childId: CHILD, ...data }, context: ctx(userId) });
const row = (id: string) => db["studio_creations"]!.find((r) => r.id === id)!;
const creation = (id: string, kind: string, title: string, details: Row, extra: Row = {}): Row => ({ id, parent_id: PARENT, child_id: CHILD, kind, title, body: "", images: [], style_key: "cartoon", details, favorite: false, deleted_at: null, project: null, position: 0, created_at: "2026-12-18T09:00:00.000Z", updated_at: "2026-12-18T09:00:00.000Z", ...extra });

/** A finished Create comic the way production saves it: exact child words, art, speech, frozen cast, memory, idea. */
function comicDetails(): Row {
  const d: Row = v3Details("comic", 2, { id: HERO, title: "Pip", styleKey: "cartoon" }, "Adventure", false);
  const [a, b] = d["pages"][0].panels;
  a.description = "Pip unrols a crinkly map  by the river."; a.image = art("panel1"); a.dialogueDone = true;
  a.layers = [{ id: "77777777-7777-4777-8777-777777777771", type: "speech", text: "Pip: Wow, a map!", x: 10, y: 10, w: 40, h: 20, tx: 30, ty: 40 }];
  b.description = "Pip tiptoes into the dark cave."; b.image = art("panel2"); b.dialogueDone = true;
  d["characterIds"] = [HERO, FRIEND];
  d["castSnapshot"] = [{ id: HERO, title: "Pip", dna: "small orange fox", styleKey: "cartoon", refs: [art("snapshots/pip-0")], version: "v1" }, { id: FRIEND, title: "Luna", dna: "grey owl", styleKey: "cartoon", refs: [art("snapshots/luna-0")], version: "v1" }];
  d["storyMemory"] = { version: 1, items: [{ panelId: a.id, stamp: "s1", text: "crinkly map" }] };
  d["workspace"] = { ...d["workspace"], ideaStart: true, originalIdea: "Pip finds a map but the cave is scary", ideaVersion: 2 };
  d["modelLock"] = { model: "stand-in-model", recipe: "r1" }; d["artLock"] = { style: "cartoon" };
  d["cover"] = art("cover"); d["finished"] = true;
  return d;
}
function storyDetails(): Row {
  const d: Row = v3Details("story", 5, { id: HERO, title: "Pip", styleKey: "cartoon" });
  d["pages"].forEach((p: Row, i: number) => { p["text"] = `Page ${i + 1}: Pip wented  to the hill.\nIt was windy!`; p["description"] = `hill ${i + 1}`; p["image"] = art(`page${i + 1}`); });
  d["pages"][0].chapter = "The Windy Hill"; d["pages"][1].layout = "picture-side";
  d["modelLock"] = { model: "stand-in-model" }; d["cover"] = art("page1"); d["finished"] = true;
  return d;
}
function seed() {
  db = { subscriptions: [{ user_id: PARENT, environment: "sandbox", status: "active", current_period_end: "2099-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }, { user_id: OTHER, environment: "sandbox", status: "active", current_period_end: "2099-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }],
    studio_creations: [
      creation(COMIC, "comic", "Pip and the Map", comicDetails(), { images: [art("cover"), art("panel1"), art("panel2")], body: "Pip: Wow, a map!" }),
      creation(STORY, "story", "Pip’s Windy Day", storyDetails()),
      creation(PICTURE, "picture", "Pip flying", { ...v3Details("picture", 1, { id: HERO, title: "Pip", styleKey: "cartoon" }), mode: "sketch", paintState: "done", upgradeState: "ready" }, { images: [art("picture")], body: "Pip flying over the sea" }),
      creation(HERO, "character", "Pip", { dna: "small orange fox", refs: [art("pip-ref")] }, { images: [art("pip")] }),
      creation(FRIEND, "character", "Luna", { dna: "grey owl", refs: [art("luna-ref")] }, { images: [art("luna")] }),
    ], studio_versions: [] };
  reached = []; tick = 0; bookSavesFail = false; failMidway = false; drawn = []; everInserted = [];
}
beforeEach(seed);
const noSpend = () => { expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0); expect(count("ai")).toBe(0); };
/** No drawing and no Glow. (Starting a chapter asks the text helper for a recap; the stand-in gives none.) */
const noSpendDrawings = () => { expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0); };
/** Everything a child made, as saved, without the open/finished flag and the save time. */
const made = (id: string) => { const r = structuredClone(row(id)); delete r["details"].finished; delete r["updated_at"]; return r; };

describe("a finished comic reopens and finishes again untouched", () => {
  it("keeps exact words, art, speech, frozen characters, Story Memory, idea and cover", async () => {
    const before = made(COMIC);
    const opened = await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    expect(opened.data.finished).toBe(false);
    expect(made(COMIC)).toEqual(before);
    const again = await call("comic", "editComic", { id: COMIC, action: "finish", ...ENV });
    expect(again.data.finished).toBe(true);
    expect(made(COMIC)).toEqual(before);
    expect(row(COMIC).details.pages[0].panels[0].description).toBe("Pip unrols a crinkly map  by the river.");
    expect(count("text-check")).toBe(0); noSpend();
  });
  it("stays closed to changes until the child reopens it", async () => {
    const panel = row(COMIC).details.pages[0].panels[0], pageId = row(COMIC).details.pages[0].id;
    const before = structuredClone(row(COMIC));
    await expect(call("comic", "editComic", { id: COMIC, action: "panel", pageId, panelId: panel.id, description: "New words", ...ENV })).rejects.toThrow(/finished/);
    await expect(call("comic", "editComic", { id: COMIC, action: "extend", more: 2, ...ENV })).rejects.toThrow(/finished/);
    await expect(call("comic", "editComic", { id: COMIC, action: "cover", description: "A new cover", op: "x", ...ENV })).rejects.toThrow(/finished/);
    await expect(call("v3", "chooseV3Cover", { id: COMIC, itemId: panel.id })).rejects.toThrow(/keep working/);
    await expect(call("v3", "paintV3Scene", { id: COMIC, updatedAt: before["updated_at"], itemId: panel.id, text: "x", op: crypto.randomUUID(), ...ENV })).rejects.toThrow(/keep working/);
    expect(row(COMIC)).toEqual(before); noSpend();
  });
  it("cannot be finished with a missing picture or no cover, and says why", async () => {
    await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    row(COMIC).details.cover = null;
    await expect(call("comic", "editComic", { id: COMIC, action: "finish", ...ENV })).rejects.toThrow(/cover first/);
    row(COMIC).details.cover = art("cover"); row(COMIC).details.pages[0].panels[1].image = null;
    await expect(call("comic", "editComic", { id: COMIC, action: "finish", ...ENV })).rejects.toThrow(/every panel/);
    expect(row(COMIC).details.finished).toBe(false); noSpend();
  });
  it("a reopened comic can pick one of its own pictures as the cover for free", async () => {
    await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    const before = made(COMIC), panel = row(COMIC).details.pages[0].panels[1];
    const out = await call("v3", "chooseV3Cover", { id: COMIC, itemId: panel.id });
    expect(out.details.cover).toBe(art("panel2"));
    const after = made(COMIC); after["details"].cover = before["details"].cover;
    expect(after).toEqual(before); noSpend(); expect(count("text-check")).toBe(0);
  });
  it("more panels are added after the existing ones, which stay exactly as they were", async () => {
    await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    const before = made(COMIC);
    await call("comic", "editComic", { id: COMIC, action: "extend", more: 2, ...ENV });
    const after = made(COMIC);
    expect(after["details"].pages).toHaveLength(2);
    expect(after["details"].pages[1].panels.map((p: Row) => [p["description"], p["image"]])).toEqual([["", null], ["", null]]);
    after["details"].pages.pop();
    expect(after).toEqual(before); noSpend();
  });
  it("another family or a sibling cannot reopen it", async () => {
    await expect(call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV }, OTHER)).rejects.toThrow();
    await expect(call("comic", "editComic", { childId: SIBLING, id: COMIC, action: "reopen", ...ENV })).rejects.toThrow(/couldn’t open/);
    expect(row(COMIC).details.finished).toBe(true);
  });
});

describe("a finished story reopens and finishes again untouched", () => {
  it("keeps every page's exact words, picture, layout and chapter heading", async () => {
    const before = made(STORY);
    await call("story", "editStory", { id: STORY, action: "reopen", ...ENV });
    expect(row(STORY).details.finished).toBe(false);
    const open = made(STORY); delete open["images"]; delete open["body"];
    const was = structuredClone(before); delete was["images"]; delete was["body"];
    expect(open).toEqual(was);
    await call("story", "editStory", { id: STORY, action: "finish", ...ENV });
    expect(row(STORY).details.finished).toBe(true);
    expect(row(STORY).details.pages[0].text).toBe("Page 1: Pip wented  to the hill.\nIt was windy!");
    expect(row(STORY).details.pages[0].chapter).toBe("The Windy Hill");
    expect(row(STORY).details.pages[1].layout).toBe("picture-side");
    expect(count("text-check")).toBe(0); noSpend();
  });
  it("cannot be finished while a page has no picture", async () => {
    await call("story", "editStory", { id: STORY, action: "reopen", ...ENV });
    row(STORY).details.pages[2].image = null;
    await expect(call("story", "editStory", { id: STORY, action: "finish", ...ENV })).rejects.toThrow(/every page a picture/);
    noSpend();
  });
  it("a finished story refuses page changes until it is reopened", async () => {
    const p = row(STORY).details.pages[0];
    await expect(call("story", "editStory", { id: STORY, action: "page", page: { id: p.id, step: p.step, text: "Changed", description: "", chapter: "" }, ...ENV })).rejects.toThrow(/finished/);
    await expect(call("v3", "formatV3Story", { id: STORY, updatedAt: row(STORY).updated_at, itemId: p.id, layout: "picture-top", chapter: "" })).rejects.toThrow(/Reopen/);
  });
});

describe("a picture finishes and reopens for free", () => {
  it("keeps the picture and the child's idea both ways", async () => {
    const done = await call("workspace", "completePicture", { id: PICTURE, updatedAt: row(PICTURE).updated_at, finished: true });
    expect(done.details.finished).toBe(true); expect(row(PICTURE).images).toEqual([art("picture")]); expect(row(PICTURE).body).toBe("Pip flying over the sea");
    const open = await call("workspace", "completePicture", { id: PICTURE, updatedAt: row(PICTURE).updated_at, finished: false });
    expect(open.details.finished).toBe(false); expect(row(PICTURE).images).toEqual([art("picture")]); expect(row(PICTURE).details.mode).toBe("sketch");
    noSpend(); expect(count("text-check")).toBe(0);
  });
  it("needs a drawn picture and the newest saved version", async () => {
    await expect(call("workspace", "completePicture", { id: PICTURE, updatedAt: "2020-01-01T00:00:00.000Z", finished: true })).rejects.toThrow(/another window/);
    row(PICTURE).images = [];
    await expect(call("workspace", "completePicture", { id: PICTURE, updatedAt: row(PICTURE).updated_at, finished: true })).rejects.toThrow(/Draw your picture/);
  });
});

describe("books link chapters without changing them", () => {
  it("a finished comic becomes Chapter 1 with nothing rewritten, and only once", async () => {
    const before = made(COMIC);
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const saved = row(book.id);
    expect(saved.kind).toBe("book"); expect(saved.title).toBe("Pip and the Map");
    expect(saved.details.chapterIds).toEqual([COMIC]); expect(saved.details.format).toBe("comic");
    expect(saved.details.characterIds).toEqual([HERO, FRIEND]); expect(saved.details.styleKey).toBe("cartoon");
    expect(saved.details.modelLock).toEqual({ model: "stand-in-model", recipe: "r1" }); expect(saved.details.cover).toBe(art("cover"));
    const after = made(COMIC);
    expect(after["details"].bookId).toBe(book.id); expect(after["project"]).toBe("Pip and the Map"); expect(after["position"]).toBe(1);
    delete after["details"].bookId; after["project"] = before["project"]; after["position"] = before["position"];
    expect(after).toEqual(before);
    expect(row(COMIC).details.finished).toBe(true);
    // Asking again gives the same book back; a second book is never made.
    expect((await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV })).id).toBe(book.id);
    expect(db["studio_creations"]!.filter((r) => r["kind"] === "book")).toHaveLength(1);
    expect(row(book.id).details.chapterIds).toEqual([COMIC]);
    expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0);
  });
  it("the next issue is a new linked creation; the first issue and its art stay as they were", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const first = structuredClone(row(COMIC));
    const next = await call("book", "startChapter", { bookId: book.id, title: "The Glowing Cave", newCharacterIds: [], ...ENV });
    expect(next.kind).toBe("comic"); expect(next.recap).toMatch(/Last time/);
    const issue = row(next.chapterId);
    expect(issue.id).not.toBe(COMIC); expect(issue.title).toBe("The Glowing Cave"); expect(issue.position).toBe(2); expect(issue.project).toBe("Pip and the Map");
    expect(issue.details.bookId).toBe(book.id); expect(issue.details.characterIds).toEqual([HERO, FRIEND]); expect(issue.details.styleKey).toBe("cartoon");
    expect(issue.details.finished).toBe(false); expect(issue.details.cover).toBeNull(); expect(issue.details.map.hero).toBe("Pip");
    expect(issue.details.pages.flatMap((p: Row) => p["panels"]).every((p: Row) => p["description"] === "" && p["image"] === null)).toBe(true);
    expect(next.create).toBe(true); expect(issue.details.workspace.v3).toBe(true);
    expect(row(book.id).details.chapterIds).toEqual([COMIC, next.chapterId]);
    expect(row(COMIC)).toEqual(first);
    expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0);
  });
  it("the next story chapter links the same way and the chapter name is safety-checked", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: STORY, ...ENV });
    const first = structuredClone(row(STORY));
    await expect(call("book", "startChapter", { bookId: book.id, title: "Elm Street", newCharacterIds: [], ...ENV })).rejects.toThrow(/made-up/);
    expect(row(book.id).details.chapterIds).toEqual([STORY]);
    const next = await call("book", "startChapter", { bookId: book.id, title: "The Storm", newCharacterIds: [], ...ENV });
    expect(row(next.chapterId).kind).toBe("story"); expect(row(next.chapterId).details.bookId).toBe(book.id);
    expect(row(book.id).details.chapterIds).toEqual([STORY, next.chapterId]);
    expect(row(STORY)).toEqual(first);
  });
  it("a chapter in a book can still be reopened and finished without leaving the book", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    await call("comic", "editComic", { id: COMIC, action: "finish", ...ENV });
    expect(row(COMIC).details.bookId).toBe(book.id); expect(row(COMIC).details.castSnapshot).toHaveLength(2); expect(row(COMIC).details.storyMemory.items).toHaveLength(1);
  });
  it("another family or sibling cannot turn it into a book or add to the book", async () => {
    await expect(call("book", "bookFromOneShot", { creationId: COMIC, ...ENV }, OTHER)).rejects.toThrow();
    await expect(call("book", "bookFromOneShot", { childId: SIBLING, creationId: COMIC, ...ENV })).rejects.toThrow(/couldn’t find/);
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await expect(call("book", "startChapter", { childId: SIBLING, bookId: book.id, title: "Two", newCharacterIds: [], ...ENV })).rejects.toThrow(/couldn’t open/);
    expect(row(book.id).details.chapterIds).toEqual([COMIC]);
  });
  it("no plan: nothing is linked or created", async () => {
    db["subscriptions"] = [];
    await expect(call("book", "bookFromOneShot", { creationId: COMIC, ...ENV })).rejects.toThrow(/plan/i);
    await expect(call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV })).rejects.toThrow(/plan/i);
    expect(db["studio_creations"]).toHaveLength(5); expect(row(COMIC).details.finished).toBe(true); expect(reached).toEqual([]);
  });
});

describe("a Create comic's idea is not changed through the older save", () => {
  it("refuses an idea change and leaves the comic as it was; naming still works", async () => {
    await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    const before = structuredClone(row(COMIC));
    await expect(call("workspace", "updateWorkspace", { id: COMIC, updatedAt: before["updated_at"], idea: "A different idea", ...ENV })).rejects.toThrow(/Edit my idea/);
    expect(row(COMIC)).toEqual(before);
    const named = await call("workspace", "updateWorkspace", { id: COMIC, updatedAt: before["updated_at"], title: "Pip’s Big Map", ...ENV });
    expect(named.title).toBe("Pip’s Big Map");
    expect(row(COMIC).details.pages).toEqual(before["details"].pages); expect(row(COMIC).details.workspace.originalIdea).toBe("Pip finds a map but the cave is scary");
    expect(row(COMIC).details.castSnapshot).toEqual(before["details"].castSnapshot); noSpend();
  });
});

describe("restoring earlier work keeps book and character locks", () => {
  const VERSION = "88888888-8888-4888-8888-888888888888";
  function version(id: string) {
    const r = row(id);
    const snapshot = { title: r.title, body: r.body, images: structuredClone(r.images), style_key: r.style_key, details: structuredClone(r.details) };
    db["studio_project_history"] = [{ id: VERSION, creation_id: id, parent_id: PARENT, child_id: CHILD, created_at: "2026-12-18T08:00:00.000Z", snapshot }];
    return snapshot;
  }
  it("restores the exact earlier comic and never removes its current book link or frozen copies", async () => {
    const snap = version(COMIC);
    const bookId = "99999999-9999-4999-8999-999999999999";
    row(COMIC).details.bookId = bookId;
    const frozen = structuredClone(row(COMIC).details.castSnapshot), lock = structuredClone(row(COMIC).details.modelLock);
    row(COMIC).details.pages[0].panels[0].description = "Pip tried a different way.";
    row(COMIC).details.pages[0].panels[0].image = art("later-panel");
    row(COMIC).title = "A Later Name";
    const restored = await call("workspace", "restoreWorkspace", { id: COMIC, versionId: VERSION, updatedAt: row(COMIC).updated_at, ...ENV });
    expect(restored.title).toBe(snap.title); expect(restored.details.pages).toEqual(snap.details.pages);
    expect(restored.details.storyMemory).toEqual(snap.details.storyMemory);
    expect(restored.details.workspace.originalIdea).toBe(snap.details.workspace.originalIdea);
    expect(restored.details.bookId).toBe(bookId); expect(restored.details.castSnapshot).toEqual(frozen); expect(restored.details.modelLock).toEqual(lock);
    expect(restored.details.cover).toBe(snap.details.cover); noSpend();
  });
  it("restores story text, page headings, layouts and pictures for free", async () => {
    const snap = version(STORY);
    row(STORY).details.pages[0].text = "Later words";
    row(STORY).details.pages[0].image = art("later-page");
    row(STORY).details.pages[0].chapter = "Later heading";
    const restored = await call("workspace", "restoreWorkspace", { id: STORY, versionId: VERSION, updatedAt: row(STORY).updated_at, ...ENV });
    expect(restored.details.pages).toEqual(snap.details.pages); expect(restored.details.cover).toBe(snap.details.cover);
    expect(restored.details.pages[0].text).toBe("Page 1: Pip wented  to the hill.\nIt was windy!"); noSpend();
  });
  it("refuses another creation's history, a stale version and foreign artwork without replacing anything", async () => {
    const snap = version(COMIC), before = structuredClone(row(COMIC));
    db["studio_project_history"]![0].creation_id = STORY;
    await expect(call("workspace", "restoreWorkspace", { id: COMIC, versionId: VERSION, updatedAt: before.updated_at, ...ENV })).rejects.toThrow(/couldn’t open/);
    db["studio_project_history"]![0].creation_id = COMIC;
    await expect(call("workspace", "restoreWorkspace", { id: COMIC, versionId: VERSION, updatedAt: "old", ...ENV })).rejects.toThrow(/changed in another window/);
    snap.details.pages[0].panels[0].image = `${OTHER}/${CHILD}/foreign.png`;
    await expect(call("workspace", "restoreWorkspace", { id: COMIC, versionId: VERSION, updatedAt: before.updated_at, ...ENV })).rejects.toThrow(/drawings couldn’t be verified/);
    expect(row(COMIC)).toEqual(before); noSpend();
  });
  it("will not restore during a current drawing, keeping the claimed work safe", async () => {
    version(COMIC); row(COMIC).updated_at = new Date().toISOString();
    row(COMIC).details.paintState = "painting"; row(COMIC).details.paintStartedAt = row(COMIC).updated_at;
    const before = structuredClone(row(COMIC));
    await expect(call("workspace", "restoreWorkspace", { id: COMIC, versionId: VERSION, updatedAt: before.updated_at, ...ENV })).rejects.toThrow(/still being painted/);
    expect(row(COMIC)).toEqual(before); noSpend();
  });
});

/** Continuation phase: later issues and chapters open in Create and start from the earlier work's frozen characters and
 * story details. Still stand-ins only: no drawing is made, no AI answers and no Glow moves. */
describe("later issues and chapters open in Create", () => {
  const NEWBIE = "55555555-5555-4555-8555-555555555557";
  const ISSUE2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", ISSUE3 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
  const books = () => db["studio_creations"]!.filter((r) => r["kind"] === "book");
  const chapters = (kind = "comic") => db["studio_creations"]!.filter((r) => r["kind"] === kind && r["details"]?.bookId);
  /** Gives the first comic real Story Memory: exact excerpts of the child's own panel words. */
  async function remember() {
    const { panelStamp } = await import("./comic-memory");
    const [a, b] = row(COMIC).details.pages[0].panels;
    row(COMIC).details.storyMemory = { v: 1, noted: { [a.id]: panelStamp(a.description), [b.id]: panelStamp(b.description) }, items: [
      { id: "m1", kind: "object", excerpt: "crinkly map", panelId: a.id, stamp: panelStamp(a.description), order: 0, supersedes: [] },
      { id: "m2", kind: "place", excerpt: "dark cave", panelId: b.id, stamp: panelStamp(b.description), order: 0, supersedes: [] }] };
  }

  it("Issue 2 starts from the first issue's frozen characters, look, kind and story details, and saves the recap", async () => {
    await remember();
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const first = structuredClone(row(COMIC));
    // The live character is changed after Issue 1 was drawn: Issue 2 must still use the copy frozen for Issue 1.
    row(HERO).details.dna = "a completely different purple dragon"; row(HERO).updated_at = "2026-12-19T09:00:00.000Z";
    const next = await call("book", "startChapter", { bookId: book.id, title: "The Glowing Cave", newCharacterIds: [], chapterId: ISSUE2, count: 6, ...ENV });
    expect(next).toMatchObject({ chapterId: ISSUE2, kind: "comic", create: true });
    const d = row(ISSUE2).details;
    expect(d.workspace).toMatchObject({ v3: true, recap: next.recap }); expect(next.recap).toMatch(/Last time/);
    expect(d.workspace.titlePending).toBeUndefined(); expect(d.workspace.ideaStage).toBeUndefined();
    expect(d.bookId).toBe(book.id); expect(d.styleKey).toBe("cartoon"); expect(row(ISSUE2).style_key).toBe("cartoon"); expect(d.genre).toBe("Adventure");
    expect(d.characterIds).toEqual([HERO, FRIEND]);
    expect(d.castSnapshot).toEqual(first.details.castSnapshot);
    expect(d.castSnapshot[0].dna).toBe("small orange fox");
    expect(d.priorMemory.items.map((i: Row) => [i["kind"], i["excerpt"]])).toEqual([["object", "crinkly map"], ["place", "dark cave"]]);
    expect(d.priorMemory.from).toEqual([COMIC]);
    expect(d.pages.flatMap((p: Row) => p["panels"])).toHaveLength(6);
    expect(d.cover).toBeNull(); expect(d.finished).toBe(false); expect(d.storyMemory).toBeUndefined();
    // Nothing about the first issue or the book's locks changed.
    expect(row(COMIC)).toEqual(first);
    expect(row(book.id).details.modelLock).toEqual({ model: "stand-in-model", recipe: "r1" }); expect(row(book.id).details.styleKey).toBe("cartoon");
    expect(row(book.id).details.chapterIds).toEqual([COMIC, ISSUE2]);
    expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0);
    // The older comic reader still opens it (this is how the book preview reads every chapter).
    const read = await call("book", "getBook", { id: book.id });
    expect(read.chapters.map((c: Row) => c["id"])).toEqual([COMIC, ISSUE2]);
  });

  it("without a chosen length the usual starting length for the child's age is used, and bad lengths are refused", async () => {
    const { chapterCount } = await import("./chapter");
    expect([chapterCount("comic", "sprouts"), chapterCount("comic", "explorers"), chapterCount("comic", "builders")]).toEqual([2, 4, 4]);
    expect([chapterCount("story", "sprouts"), chapterCount("story", "explorers"), chapterCount("story", "builders")]).toEqual([5, 5, 5]);
    expect(chapterCount("comic", "sprouts", 12)).toBe(12);
    expect(() => chapterCount("story", "builders", 4)).toThrow(/5 to 12 pages/);
    const book = await call("book", "bookFromOneShot", { creationId: STORY, ...ENV });
    await expect(call("book", "startChapter", { bookId: book.id, title: "Too short", newCharacterIds: [], count: 3, ...ENV })).rejects.toThrow(/5 to 12 pages/);
    expect(row(book.id).details.chapterIds).toEqual([STORY]); expect(chapters("story")).toHaveLength(1);
  });

  it("the next story chapter opens in Create with the book's character, look and recap; earlier pages are untouched", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: STORY, ...ENV });
    const first = structuredClone(row(STORY));
    const next = await call("book", "startChapter", { bookId: book.id, title: "The Storm", newCharacterIds: [], count: 8, ...ENV });
    const d = row(next.chapterId).details;
    expect(next.create).toBe(true); expect(row(next.chapterId).kind).toBe("story");
    expect(d.workspace).toMatchObject({ v3: true, recap: next.recap }); expect(d.bookId).toBe(book.id);
    expect(d.characterIds).toEqual([HERO]); expect(d.map.hero).toBe("Pip"); expect(d.styleKey).toBe("cartoon");
    expect(d.pages).toHaveLength(8); expect(d.pages.every((p: Row) => p["text"] === "" && p["image"] === null)).toBe(true);
    expect(row(STORY)).toEqual(first); noSpendDrawings();
  });

  it("a new character can join on purpose; earlier copies stay and the newcomer is frozen only when first drawn", async () => {
    db["studio_creations"]!.push(creation(NEWBIE, "character", "Moss", { dna: "green frog", refs: [art("moss-ref")] }, { images: [art("moss")] }));
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const next = await call("book", "startChapter", { bookId: book.id, title: "Moss Arrives", newCharacterIds: [NEWBIE], chapterId: ISSUE2, ...ENV });
    const d = row(next.chapterId).details;
    expect(d.characterIds).toEqual([HERO, FRIEND, NEWBIE]);
    expect(d.castSnapshot.map((c: Row) => c["id"])).toEqual([HERO, FRIEND]);
    const { missingSnapshotIds } = await import("./comic-memory");
    expect(missingSnapshotIds(d.castSnapshot, d.characterIds)).toEqual([NEWBIE]);
    expect(row(book.id).details.characterIds).toEqual([HERO, FRIEND, NEWBIE]);
    expect(row(book.id).details.bible.cast.map((c: Row) => c["id"])).toEqual([HERO, FRIEND, NEWBIE]);
    expect(row(COMIC).details.characterIds).toEqual([HERO, FRIEND]);
    // A fourth hero, or a character in a different look, is refused and nothing is made.
    const FOURTH = "55555555-5555-4555-8555-555555555558";
    db["studio_creations"]!.push(creation(FOURTH, "character", "Zed", { dna: "robot", refs: [art("zed-ref")] }, { images: [art("zed")] }));
    await expect(call("book", "startChapter", { bookId: book.id, title: "Too many", newCharacterIds: [FOURTH], ...ENV })).rejects.toThrow(/up to three heroes/);
    expect(row(book.id).details.chapterIds).toEqual([COMIC, ISSUE2]); expect(chapters()).toHaveLength(2);
  });

  it("a character drawn in a different look cannot join a Create book", async () => {
    db["studio_creations"]!.push(creation(NEWBIE, "character", "Moss", { dna: "green frog", refs: [art("moss-ref")] }, { images: [art("moss")], style_key: "crayon" }));
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await expect(call("book", "startChapter", { bookId: book.id, title: "Mixed", newCharacterIds: [NEWBIE], ...ENV })).rejects.toThrow(/share one look/);
    expect(row(book.id).details.chapterIds).toEqual([COMIC]); expect(row(book.id).details.characterIds).toEqual([HERO, FRIEND]); expect(chapters()).toHaveLength(1);
  });

  it("Issue 3 carries Issue 1 and Issue 2 details forward and keeps the same frozen copies", async () => {
    await remember();
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await call("book", "startChapter", { bookId: book.id, title: "Issue Two", newCharacterIds: [], chapterId: ISSUE2, count: 1, ...ENV });
    const { panelStamp } = await import("./comic-memory");
    const p = row(ISSUE2).details.pages[0].panels[0];
    p.description = "Luna finds a silver key under the bridge."; p.image = art("issue2-panel1");
    row(ISSUE2).details.storyMemory = { v: 1, noted: {}, items: [{ id: "k1", kind: "object", excerpt: "silver key", panelId: p.id, stamp: panelStamp(p.description), order: 0, supersedes: [] }] };
    const second = structuredClone(row(ISSUE2));
    await call("book", "startChapter", { bookId: book.id, title: "Issue Three", newCharacterIds: [], chapterId: ISSUE3, ...ENV });
    const d = row(ISSUE3).details;
    expect(d.priorMemory.items.map((i: Row) => i["excerpt"])).toEqual(["crinkly map", "dark cave", "silver key"]);
    expect(d.priorMemory.from).toEqual([COMIC, ISSUE2]);
    expect(d.castSnapshot).toEqual(row(COMIC).details.castSnapshot);
    expect(row(ISSUE2)).toEqual(second);
    expect(row(book.id).details.chapterIds).toEqual([COMIC, ISSUE2, ISSUE3]);
    expect(row(ISSUE3).position).toBe(3); expect(row(ISSUE3).project).toBe("Pip and the Map");
  });

  it("a story detail whose panel words changed, or that was never drawn, is not carried forward", async () => {
    await remember();
    row(COMIC).details.pages[0].panels[1].description = "Pip tiptoes into the bright meadow.";
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await call("book", "startChapter", { bookId: book.id, title: "Next", newCharacterIds: [], chapterId: ISSUE2, ...ENV });
    expect(row(ISSUE2).details.priorMemory.items.map((i: Row) => i["excerpt"])).toEqual(["crinkly map"]);
  });

  it("a new issue shows under “Pick up where you left off” and opens as a Create project", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await call("book", "startChapter", { bookId: book.id, title: "The Glowing Cave", newCharacterIds: [], chapterId: ISSUE2, ...ENV });
    const open = await call("studio", "listInProgress", {});
    expect(open.find((x: Row) => x["id"] === ISSUE2)).toMatchObject({ kind: "comic", title: "The Glowing Cave", characterIds: [HERO, FRIEND] });
    const p = await call("workspace", "getWorkspace", { id: ISSUE2 });
    expect(p.workspace.v3).toBe(true); expect(p.workspace.recap).toMatch(/Last time/); expect(p.details.bookId).toBe(book.id);
  });

  it("drawing in Issue 2 asks for the frozen copies and the child's exact words; a failed drawing changes nothing", async () => {
    await remember();
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    row(HERO).details.dna = "a completely different purple dragon";
    await call("book", "startChapter", { bookId: book.id, title: "The Glowing Cave", newCharacterIds: [], chapterId: ISSUE2, count: 2, ...ENV });
    const panel = row(ISSUE2).details.pages[0].panels[0];
    const words = "Pip holds the crinkly map up to the moonlite.";
    await expect(call("v3", "paintV3Scene", { id: ISSUE2, updatedAt: row(ISSUE2).updated_at, itemId: panel.id, text: words, op: crypto.randomUUID(), ...ENV })).rejects.toThrow(/Stand-in/);
    expect(drawn).toHaveLength(1);
    expect(drawn[0].frozenCast).toBe(true); expect(drawn[0].lockId).toBe(ISSUE2); expect(drawn[0].styleKey).toBe("cartoon");
    expect(drawn[0].castSnapshot).toEqual(row(COMIC).details.castSnapshot);
    expect(drawn[0].description).toContain(words);
    expect(drawn[0].description).toContain('Important object (an earlier issue): "crinkly map".');
    const after = row(ISSUE2).details;
    expect(after.paintState).toBe("failed"); expect(after.pages[0].panels[0].image).toBeNull(); expect(after.pages[0].panels[0].description).toBe(words);
    expect(after.castSnapshot).toEqual(row(COMIC).details.castSnapshot); expect(after.priorMemory.items).toHaveLength(2); expect(after.bookId).toBe(book.id);
    expect(count("glow")).toBe(0);
  });

  it("an interrupted drawing in Issue 2 is reset without touching its art, frozen copies or carried details", async () => {
    await remember();
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await call("book", "startChapter", { bookId: book.id, title: "The Glowing Cave", newCharacterIds: [], chapterId: ISSUE2, count: 2, ...ENV });
    const d = row(ISSUE2).details, panel = d.pages[0].panels[0];
    panel.description = "Pip waves."; panel.image = art("issue2-panel1");
    d.paintState = "painting"; d.paintOp = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"; d.paintStartedAt = "2026-12-19T00:00:00.000Z";
    await expect(call("v3", "paintV3Scene", { id: ISSUE2, updatedAt: row(ISSUE2).updated_at, itemId: panel.id, text: "Pip waves.", op: crypto.randomUUID(), ...ENV })).rejects.toThrow(/interrupted/);
    const after = row(ISSUE2).details;
    expect(after.paintState).toBe("failed"); expect(after.pages[0].panels[0].image).toBe(art("issue2-panel1"));
    expect(after.castSnapshot).toEqual(row(COMIC).details.castSnapshot); expect(after.priorMemory.items).toHaveLength(2); expect(after.workspace.recap).toMatch(/Last time/);
    expect(count("drawing")).toBe(0); expect(count("glow")).toBe(1); // the one refund request for the interrupted drawing
  });

  it("restoring earlier work in Issue 2 keeps its book, frozen copies, carried details and recap", async () => {
    await remember();
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await call("book", "startChapter", { bookId: book.id, title: "The Glowing Cave", newCharacterIds: [], chapterId: ISSUE2, count: 2, ...ENV });
    const r = row(ISSUE2), VERSION = "88888888-8888-4888-8888-888888888889";
    const snapshot = { title: r.title, body: r.body, images: [], style_key: r.style_key, details: structuredClone(r.details) };
    delete snapshot.details.priorMemory; delete snapshot.details.castSnapshot; delete snapshot.details.bookId; delete snapshot.details.workspace.recap;
    db["studio_project_history"] = [{ id: VERSION, creation_id: ISSUE2, parent_id: PARENT, child_id: CHILD, created_at: "2026-12-18T08:00:00.000Z", snapshot }];
    r.details.pages[0].panels[0].description = "Later words.";
    const restored = await call("workspace", "restoreWorkspace", { id: ISSUE2, versionId: VERSION, updatedAt: r.updated_at, ...ENV });
    expect(restored.details.pages[0].panels[0].description).toBe("");
    expect(restored.details.bookId).toBe(book.id); expect(restored.details.castSnapshot).toEqual(row(COMIC).details.castSnapshot);
    expect(restored.details.priorMemory.items).toHaveLength(2); expect(restored.workspace.recap).toMatch(/Last time/);
    noSpendDrawings();
  });

  it("older books whose characters were never approved keep the older editor, as before", async () => {
    delete row(HERO).details.dna;
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const next = await call("book", "startChapter", { bookId: book.id, title: "Old way", newCharacterIds: [], count: 6, ...ENV });
    const d = row(next.chapterId).details;
    expect(next.create).toBe(false); expect(d.workspace).toBeUndefined(); expect(d.guidedBand).toBe("explorers");
    expect(d.characterIds).toEqual([HERO, FRIEND]); expect(d.map.hero).toBe("Pip"); expect(d.bookId).toBe(book.id);
    expect(d.castSnapshot).toBeUndefined(); expect(row(book.id).details.chapterIds).toEqual([COMIC, next.chapterId]);
  });
});

describe("books and chapters are never duplicated or half-made", () => {
  const ISSUE2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", OTHER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
  const books = () => db["studio_creations"]!.filter((r) => r["kind"] === "book");
  const issues = () => db["studio_creations"]!.filter((r) => r["kind"] === "comic" && r["id"] !== COMIC);
  const startTwo = { title: "The Glowing Cave", newCharacterIds: [] as string[], ...ENV };

  it("two “Make a book” requests at the same moment make one book, and both get it", async () => {
    const [a, b] = await together(() => call("book", "bookFromOneShot", { creationId: COMIC, ...ENV }), () => call("book", "bookFromOneShot", { creationId: COMIC, ...ENV }));
    expect(a.id).toBe(b.id); expect(books()).toHaveLength(1); expect(everInserted.filter((r) => r["kind"] === "book")).toHaveLength(1); // the second request found the first one's book; no second book ever existed
    expect(count("rpc:studio_book_from_creation")).toBe(2);
    expect(row(COMIC).details.bookId).toBe(a.id); expect(row(a.id).details.chapterIds).toEqual([COMIC]);
    expect(row(COMIC).details.castSnapshot).toHaveLength(2); expect(row(COMIC).details.pages[0].panels[0].description).toBe("Pip unrols a crinkly map  by the river.");
  });
  it("a comic that is being drawn right now is not turned into a book", async () => {
    await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    row(COMIC).details.paintState = "painting";
    const before = structuredClone(row(COMIC));
    await expect(call("book", "bookFromOneShot", { creationId: COMIC, ...ENV })).rejects.toThrow(/still being painted/);
    expect(books()).toHaveLength(0); expect(row(COMIC)).toEqual(before);
  });
  it("a comic that changed while the book was being made is read again: its newer words are kept and one book is made", async () => {
    // The comic is saved by something else between the read and the book operation.
    const real = sb.from;
    let reads = 0;
    sb.from = ((t: string) => { const q = real(t); const single = q.maybeSingle; q.maybeSingle = async () => { const r = await single(); if (t === "studio_creations" && r.data?.id === COMIC && ++reads === 1) { row(COMIC).updated_at = "2026-12-18T09:30:00.000Z"; row(COMIC).details.pages[0].panels[0].description = "Pip unrols a HUGE crinkly map."; } return r; }; return q; }) as typeof real;
    let book: Row;
    try { book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV }); }
    finally { sb.from = real; }
    expect(count("rpc:studio_book_from_creation")).toBe(2); // the first try was refused as out of date and wrote nothing
    expect(books()).toHaveLength(1); expect(everInserted.filter((r) => r["kind"] === "book")).toHaveLength(1);
    expect(row(COMIC).details.bookId).toBe(book.id); expect(row(COMIC).details.pages[0].panels[0].description).toBe("Pip unrols a HUGE crinkly map.");
  });
  it("a book operation that stops mid-way leaves no book and no link, and trying again works", async () => {
    const before = structuredClone(row(COMIC));
    failMidway = true;
    await expect(call("book", "bookFromOneShot", { creationId: COMIC, ...ENV })).rejects.toThrow(/couldn’t make your book/);
    failMidway = false;
    expect(books()).toHaveLength(0); expect(everInserted.filter((r) => r["kind"] === "book")).toHaveLength(0); expect(row(COMIC)).toEqual(before);
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    expect(books()).toHaveLength(1); expect(row(COMIC).details.bookId).toBe(book.id);
    expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0);
  });
  it("the same “Start chapter” request sent twice, together or one after the other, makes one chapter", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const [a, b] = await together(() => call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, ...startTwo }), () => call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, ...startTwo }));
    expect(a.chapterId).toBe(ISSUE2); expect(b.chapterId).toBe(ISSUE2);
    const again = await call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, ...startTwo });
    expect(again).toMatchObject({ chapterId: ISSUE2, create: true }); expect(again.recap).toBe(a.recap);
    expect(issues()).toHaveLength(1); expect(row(book.id).details.chapterIds).toEqual([COMIC, ISSUE2]);
  });
  it("a fresh tap after a lost reply returns the untouched chapter instead of making another", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const a = await call("book", "startChapter", { bookId: book.id, ...startTwo });
    const b = await call("book", "startChapter", { bookId: book.id, ...startTwo });
    expect(b.chapterId).toBe(a.chapterId); expect(issues()).toHaveLength(1);
    // Once the child has written in it, the same name starts a real new chapter.
    row(a.chapterId).details.pages[0].panels[0].description = "Pip steps inside.";
    const c = await call("book", "startChapter", { bookId: book.id, ...startTwo });
    expect(c.chapterId).not.toBe(a.chapterId); expect(row(book.id).details.chapterIds).toEqual([COMIC, a.chapterId, c.chapterId]);
    expect(row(a.chapterId).details.pages[0].panels[0].description).toBe("Pip steps inside.");
  });
  it("two different chapters started at the same moment are both kept, in order, with nothing lost", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await together(() => call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, title: "Two", newCharacterIds: [], ...ENV }), () => call("book", "startChapter", { bookId: book.id, chapterId: OTHER_ID, title: "Three", newCharacterIds: [], ...ENV }));
    const ids = row(book.id).details.chapterIds;
    expect(ids).toHaveLength(3); expect(ids[0]).toBe(COMIC); expect(new Set(ids)).toEqual(new Set([COMIC, ISSUE2, OTHER_ID]));
    expect(issues()).toHaveLength(2);
    expect([row(ids[1]).position, row(ids[2]).position]).toEqual([2, 3]);
  });
  it("a chapter operation that stops mid-way leaves no chapter and an unchanged book, and trying again works", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    const before = structuredClone(row(book.id)), first = structuredClone(row(COMIC));
    failMidway = true;
    await expect(call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, ...startTwo })).rejects.toThrow(/couldn’t start/);
    failMidway = false;
    expect(issues()).toHaveLength(0); expect(everInserted.filter((r) => r["id"] === ISSUE2)).toHaveLength(0);
    expect(row(book.id)).toEqual(before); expect(row(COMIC)).toEqual(first);
    // Trying again with the same request works normally.
    const ok = await call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, ...startTwo });
    expect(ok.chapterId).toBe(ISSUE2); expect(row(book.id).details.chapterIds).toEqual([COMIC, ISSUE2]); expect(issues()).toHaveLength(1);
  });
  it("a book that keeps changing in another window never gets a half-made chapter", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    // Every read of the book is followed by another save elsewhere, so each try is out of date.
    let tries = 0;
    stale = () => { tries++; row(book.id).updated_at = new Date(Date.parse(row(book.id).updated_at) + 5).toISOString(); };
    try { await expect(call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, ...startTwo })).rejects.toThrow(/changed in another window/); }
    finally { stale = null; }
    expect(tries).toBe(4);
    expect(issues()).toHaveLength(0); expect(row(book.id).details.chapterIds).toEqual([COMIC]);
  });
  it("a stray chapter id that is not listed in the book is never adopted or changed", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    db["studio_creations"]!.push(creation(ISSUE2, "comic", "Stray", { bookId: book.id, genre: "Adventure", styleKey: "cartoon", characterIds: [HERO], pages: [], finished: false, cover: null }));
    const stray = structuredClone(row(ISSUE2)), before = structuredClone(row(book.id));
    await expect(call("book", "startChapter", { bookId: book.id, chapterId: ISSUE2, ...startTwo })).rejects.toThrow(/your own book/);
    expect(row(ISSUE2)).toEqual(stray); expect(row(book.id)).toEqual(before);
  });
  it("a chapter id that belongs to other work, another book or another family is refused", async () => {
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    await expect(call("book", "startChapter", { bookId: book.id, chapterId: STORY, ...startTwo })).rejects.toThrow(/your own book/);
    await expect(call("book", "startChapter", { bookId: book.id, chapterId: COMIC, ...startTwo, title: "Again" })).resolves.toMatchObject({ chapterId: COMIC });
    db["studio_creations"]!.push({ ...creation(OTHER_ID, "comic", "Theirs", { bookId: book.id }), parent_id: OTHER });
    await expect(call("book", "startChapter", { bookId: book.id, chapterId: OTHER_ID, ...startTwo })).rejects.toThrow(/your own book/);
    expect(row(book.id).details.chapterIds).toEqual([COMIC]); expect(row(OTHER_ID).parent_id).toBe(OTHER);
  });
});

describe("a Create comic of the “Animal Heroes” kind can be finished and made into a book", () => {
  it("reopens, finishes, joins a book and continues", async () => {
    row(COMIC).details.genre = "Animal Heroes";
    const before = made(COMIC);
    await call("comic", "editComic", { id: COMIC, action: "reopen", ...ENV });
    await call("comic", "editComic", { id: COMIC, action: "finish", ...ENV });
    expect(made(COMIC)).toEqual(before);
    const book = await call("book", "bookFromOneShot", { creationId: COMIC, ...ENV });
    expect(row(book.id).details.genre).toBe("Animal Heroes");
    const next = await call("book", "startChapter", { bookId: book.id, title: "More heroes", newCharacterIds: [], ...ENV });
    expect(row(next.chapterId).details.genre).toBe("Animal Heroes"); expect(next.create).toBe(true);
    expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0);
  });
});
