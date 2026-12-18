import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "./game-builder";
import { starterBug } from "./bug-avatar";
import { STORY_LAYOUTS } from "./story-presentation";

/** Remaining paid-feature entry points for signed-in parent sessions (books, arcade rounds, game builder, character
 * and story idea reading, avatar pictures, renames): each must refuse a family without a current plan before any
 * child lookup, safety check, AI request, drawing or Glow charge, whatever the caller sends or leaves out. Reading
 * and tidying up stay open. Everything here is a stand-in: no database, AI or payment is reached. */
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
vi.mock("./stripe.server", () => ({ createStripeClient: vi.fn(), getStripeErrorMessage: vi.fn() }));

const PARENT = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
const CHILD = "33333333-3333-4333-8333-333333333333", ITEM = "44444444-4444-4444-8444-444444444444";
const later = "2099-01-01T00:00:00Z", earlier = "2020-01-01T00:00:00Z";

/** Counts every step that lies behind the plan check. Zero means the request was stopped at the door. */
let reached: string[] = [];
const hit = <T,>(name: string, value: T) => (..._a: unknown[]) => { reached.push(name); return Promise.resolve(value); };
const child = { id: CHILD, nickname: "Ada", age: 8, age_band: "explorers" };
const studio = { loadChild: hit("child", child), guardChildText: hit("text-check", { decision: "allowed" }), saveCreation: hit("save", ITEM) };
vi.mock("./studio.server", () => studio);
vi.mock("@/lib/studio.server", () => studio);
vi.mock("./studio-ai.server", () => ({ aiObject: hit("ai", null) }));
const images = { generateImage: hit("drawing", { ok: false, reply: "x" }), paintBugAvatar: hit("drawing", { ok: false, reply: "x" }), lockCharacter: hit("drawing", null), signPaths: hit("sign", []) };
vi.mock("./images.server", () => images);
vi.mock("@/lib/images.server", () => images);
vi.mock("./ai-attribution.server", () => ({ aiWorkflow: (_m: unknown, fn: () => unknown) => fn() }));
vi.mock("./book.server", () => ({ loadBook: hit("book", null), persistBook: hit("save", null), absorbAndRecap: hit("ai", null) }));
vi.mock("./workspace.server", () => ({ loadWorkspace: hit("work", null), persistWorkspace: hit("save", null) }));
vi.mock("./glow.server", () => ({ chargeGlow: hit("glow", null), giftGlowServer: hit("glow", null) }));

type Sub = { user_id: string; environment: string; status: string; current_period_end: string | null; created_at: string };
let subs: Sub[] = [];
/** Stand-in database. Only the subscriptions lookup is part of the plan check; any other table counts as "reached". */
const table = (name: string) => {
  if (name !== "subscriptions") reached.push(`table:${name}`);
  const filters: [string, unknown][] = [];
  const done = async () => ({ data: name === "subscriptions" ? [...subs].sort((a, b) => b.created_at.localeCompare(a.created_at)).find((r) => filters.every(([c, v]) => (r as any)[c] === v)) ?? null : null, error: null });
  const q: any = new Proxy({}, { get: (_t, k) => k === "then" ? undefined : k === "maybeSingle" || k === "single" ? done : k === "eq" ? (c: string, v: unknown) => (filters.push([c, v]), q) : () => q });
  return q;
};
const sb = { from: table, rpc: hit("rpc", { data: null, error: null }) };
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: table, rpc: hit("rpc", { data: null, error: null }) } }));
const context = { supabase: sb, userId: PARENT };
const plan = (over: Partial<Sub> = {}): Sub => ({ user_id: PARENT, environment: "sandbox", status: "active", current_period_end: later, created_at: "2026-01-01T00:00:00Z", ...over });

const run = (mod: string, fn: string, data: Record<string, unknown>) => async (extra: Record<string, unknown> = {}, omit: string[] = []) => {
  const m = await import(/* @vite-ignore */ `./${mod}.functions.ts`);
  const payload: Record<string, unknown> = { childId: CHILD, ...data, ...extra };
  for (const k of omit) delete payload[k];
  return m[fn]({ data: payload, context });
};
const ENV = { environment: "sandbox" };
const file = { template: "maze", settings: defaultSettings("maze"), published: false, playtests: 0 };
const myPath = `${PARENT}/${CHILD}/hero.png`;
/** name, call, whether its input carries a payments environment. */
const gated: [string, ReturnType<typeof run>, boolean][] = [
  ["starting a book", run("book", "createBook", { title: "My book", format: "story", genre: "Adventure", styleKey: "cartoon", characterIds: [], ...ENV }), true],
  ["turning a story into a book", run("book", "bookFromOneShot", { creationId: ITEM, ...ENV }), true],
  ["starting a chapter", run("book", "startChapter", { bookId: ITEM, title: "Two", newCharacterIds: [], ...ENV }), true],
  ["painting a book cover", run("book", "editBook", { id: ITEM, action: "cover", text: "A fox on a hill", ...ENV }), true],
  ["editing a book", run("book", "editBook", { id: ITEM, action: "dedication", text: "For Gran", ...ENV }), true],
  ["starting an arcade round", run("games", "startRound", { game: "real_robot", level: 1, ...ENV }), true],
  ["answering in an arcade round", run("games", "answerItem", { roundId: ITEM, itemId: ITEM, choice: "a" }), false],
  ["finishing an arcade round for rewards", run("games", "finishRound", { roundId: ITEM }), false],
  ["saving a built game", run("game-builder", "saveGame", { title: "Maze", file, ...ENV }), true],
  ["AI game design help", run("game-builder", "designInterview", { template: "maze", answers: { hero: "fox", goal: "cheese", obstacle: "", win: "" }, ...ENV }), true],
  ["character idea check", run("images", "heroIdeaCheck", { idea: "a red fox" }), false],
  ["saving a hero", run("images", "saveHero", { path: myPath, styleKey: "cartoon", kind: "fox", name: "Pip" }), false],
  ["saving a character", run("images", "saveCharacter", { path: myPath, name: "Pip", styleKey: "cartoon", type: "fox", personality: "kind", summary: "red" }), false],
  ["reading a story idea", run("story", "readStoryIdea", { idea: "A fox finds a map", kind: "story" }), false],
  ["drawing an avatar picture", run("bug-avatar", "generateBugPicture", { words: "a spotty bug", bug: starterBug("seed"), op: ITEM }), false],
  ["avatar design from words", run("bug-avatar", "designBugFromWords", { words: "a spotty bug" }), false],
  ["renaming a creation", run("studio", "updateCreation", { id: ITEM, title: "New name" }), false],
  ["editing a comic idea", run("v3", "editV3Idea", { id: ITEM, idea: "A fox finds a map", ...ENV }), true],
  ["formatting a story page", run("v3", "formatV3Story", { id: ITEM, updatedAt: "x", itemId: ITEM, layout: STORY_LAYOUTS[0], chapter: "One" }), false],
];
const NAP = /nap|Studio plan|plan first|wake Bugley/i;
/** A refusal is either a thrown message or a polite { ok:false, reply } and never touches anything behind the check. */
async function refused(call: () => Promise<unknown>) {
  let out: any; let err: any;
  try { out = await call(); } catch (e) { err = e; }
  expect(reached).toEqual([]);
  if (err) { expect(err?.name).not.toBe("ZodError"); expect(String(err.message)).toMatch(NAP); return; }
  expect(out?.ok).toBe(false); expect(String(out?.reply)).toMatch(NAP);
}
/** Entitled callers get past the check: something behind it runs, and any later stop is not the plan message. */
async function admitted(call: () => Promise<unknown>) {
  let out: any; let err: any;
  try { out = await call(); } catch (e) { err = e; }
  expect(reached.length).toBeGreaterThan(0);
  if (err) expect(String(err.message)).not.toMatch(NAP); else if (out && out.ok === false) expect(String(out.reply)).not.toMatch(NAP);
}

beforeEach(() => { subs = []; reached = []; vi.unstubAllEnvs(); });

describe.each(gated)("plan check: %s", (_name, call, hasEnv) => {
  it("lets in a family with a current plan", async () => { subs = [plan()]; await admitted(() => call()); });
  it("lets in a family on its free trial", async () => { subs = [plan({ status: "trialing" })]; await admitted(() => call()); });
  it("refuses a signed-in parent with no plan before anything else happens", async () => { await refused(() => call()); });
  it.each([
    ["an expired trial", { status: "trialing", current_period_end: earlier }],
    ["a cancelled plan past its paid period", { status: "canceled", current_period_end: earlier }],
    ["an unpaid plan", { status: "unpaid" }],
  ])("refuses %s", async (_l, over) => { subs = [plan(over as Partial<Sub>)]; await refused(() => call()); });
  it("refuses when only another family has a plan", async () => { subs = [plan({ user_id: OTHER })]; await refused(() => call()); });
  it("ignores made-up claims of a plan or of being another family", async () => {
    subs = [plan({ user_id: OTHER })];
    await refused(() => call({ hasPlan: true, subscription: "family_plus", status: "active", userId: OTHER, parentId: OTHER, parent_id: OTHER }));
  });
  it("refuses when the payments environment is left out", async () => {
    // Where the input requires an environment, leaving it out is rejected as bad input; either way nothing runs.
    await call({}, ["environment"]).then((o: any) => { expect(o?.ok).toBe(false); }, () => undefined);
    expect(reached).toEqual([]);
  });
  it("does not let a test-mode plan open a live build, with a forged or missing environment", async () => {
    vi.stubEnv("VITE_PAYMENTS_CLIENT_TOKEN", "pk_live_example");
    subs = [plan({ environment: "sandbox" })];
    await refused(() => call({ environment: "sandbox" }));
    if (hasEnv) await refused(() => call({ environment: "live" }));
    await call({}, ["environment"]).then((o: any) => { expect(o?.ok).toBe(false); }, () => undefined);
    expect(reached).toEqual([]);
  });
  it("does not let a live plan open a test build by claiming the live environment", async () => {
    subs = [plan({ environment: "live" })];
    await refused(() => call({ environment: "live" }));
  });
});

describe("free flows stay open without a plan", () => {
  const open: [string, ReturnType<typeof run>][] = [
    ["seeing the arcade", run("games", "getArcade", {})],
    ["opening a built game", run("game-builder", "getGame", { id: ITEM })],
    ["opening a book", run("book", "getBook", { id: ITEM })],
    ["marking a favourite", run("studio", "updateCreation", { id: ITEM, favorite: true })],
    ["deleting a creation", run("studio", "updateCreation", { id: ITEM, remove: true })],
    ["saving the avatar parts", run("bug-avatar", "saveBug", { bug: starterBug("seed") })],
  ];
  it.each(open)("%s is not stopped by the plan check and starts no AI, drawing or Glow", async (_n, call) => {
    await admitted(() => call());
    expect(reached.filter((r) => ["ai", "drawing", "glow", "text-check"].includes(r))).toEqual([]);
  });
});

describe("print orders use the server's own payments account", () => {
  it("accepts only the environment the build itself runs in", async () => {
    const { isServerPaymentsEnv } = await import("./billing.functions");
    expect(isServerPaymentsEnv("sandbox")).toBe(true); expect(isServerPaymentsEnv("live")).toBe(false);
    vi.stubEnv("VITE_PAYMENTS_CLIENT_TOKEN", "pk_live_example");
    expect(isServerPaymentsEnv("sandbox")).toBe(false); expect(isServerPaymentsEnv("live")).toBe(true);
  });
});
