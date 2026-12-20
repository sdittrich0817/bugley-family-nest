import { beforeEach, describe, expect, it, vi } from "vitest";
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
/** A small in-memory table with the filters the server code uses (eq, in, is, conditional update, insert). */
function from(table: string) {
  const rows = (db[table] ??= []);
  const filters: ((r: Row) => boolean)[] = [];
  let patch: Row | null = null, inserted: Row[] | null = null;
  const hit = () => rows.filter((r) => filters.every((f) => f(r)));
  const exec = () => {
    if (inserted) { rows.push(...inserted); return { data: inserted, error: null }; }
    const found = hit();
    if (patch) for (const r of found) Object.assign(r, structuredClone(patch));
    return { data: structuredClone(found), error: null };
  };
  const q: any = {
    select: () => q, order: () => q, limit: () => q, lt: () => q, contains: () => q,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
    in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
    is: (c: string, v: unknown) => (filters.push((r) => (r[c] ?? null) === v), q),
    update: (p: Row) => (patch = p, q),
    insert: (r: Row | Row[]) => (inserted = (Array.isArray(r) ? r : [r]).map((x) => ({ deleted_at: null, ...structuredClone(x) })), q),
    maybeSingle: async () => { const r = exec(); return { data: r.data[0] ?? null, error: null }; },
    single: async () => { const r = exec(); return { data: r.data[0] ?? null, error: null }; },
    then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(exec()).then(ok, bad),
  };
  return q;
}
const sb = { from };
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (t: string) => from(t) } }));
const kids: Row[] = [{ id: CHILD, parent: PARENT, nickname: "Ada", age: 8, age_band: "explorers" }, { id: SIBLING, parent: PARENT, nickname: "Bo", age: 6, age_band: "sprouts" }];
const studio = {
  loadChild: async (_sb: unknown, userId: string, childId: string) => { const k = kids.find((x) => x.id === childId && x.parent === userId); if (!k) throw new Error("Choose your own player."); return k; },
  guardChildText: async (_sb: unknown, _u: string, _c: unknown, text: string) => { reached.push("text-check"); return /elm street/i.test(text) ? { decision: "redirected", reply: "Try a made-up place." } : { decision: "allowed" }; },
  saveCreation: async (userId: string, row: Row) => { const id = crypto.randomUUID(); db["studio_creations"]!.push({ id, parent_id: userId, body: null, images: [], details: null, style_key: null, favorite: false, deleted_at: null, project: null, position: 0, created_at: `2026-12-18T10:00:0${++tick}.000Z`, updated_at: `2026-12-18T10:00:0${tick}.000Z`, ...row }); return id; },
};
vi.mock("./studio.server", () => studio);
vi.mock("@/lib/studio.server", () => studio);
vi.mock("./studio-ai.server", () => ({ aiObject: async () => { reached.push("ai"); return null; } }));
const images = { generateImage: async () => { reached.push("drawing"); return { ok: false, reply: "Stand-in: drawing is off." }; }, signPaths: async (p: string[]) => p.map((x) => `signed:${x}`) };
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
  reached = []; tick = 0;
}
beforeEach(seed);
const noSpend = () => { expect(count("drawing")).toBe(0); expect(count("glow")).toBe(0); expect(count("ai")).toBe(0); };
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
    await expect(call("book", "bookFromOneShot", { creationId: COMIC, ...ENV })).rejects.toThrow(/already part of a book/);
    expect(db["studio_creations"]!.filter((r) => r["kind"] === "book")).toHaveLength(1);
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
