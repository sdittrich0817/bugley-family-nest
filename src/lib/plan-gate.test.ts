import { beforeEach, describe, expect, it, vi } from "vitest";

/** "Paid features can be used without paying": the three AI helpers a signed-in parent session could reach without a
 * plan (character reading, scene/story coaching, idea reading) must refuse before any safety check or AI request, and
 * the plan decision must come from the server's own records, never from what the caller sends. */
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (i: unknown) => unknown = (i) => i;
    const chain: any = { middleware: () => chain, inputValidator: (fn: (i: unknown) => unknown) => { validate = fn; return chain; }, handler: (fn: any) => (args: any) => fn({ ...args, data: validate(args?.data) }) };
    return chain;
  },
  createMiddleware: () => { const m: any = { inputValidator: () => m, server: () => m }; return m; },
}));
vi.mock("./kid-device-auth", () => ({ requireKidOrParentAuth: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("./parent-device.functions", () => ({ requireParentDevice: {} }));
vi.mock("@/lib/stripe.server", () => ({ createStripeClient: vi.fn(), getStripeErrorMessage: vi.fn() }));

const PARENT = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
const CHILD = "33333333-3333-4333-8333-333333333333", WORK = "44444444-4444-4444-8444-444444444444";
const later = "2099-01-01T00:00:00Z", earlier = "2020-01-01T00:00:00Z";

const loadChild = vi.fn(async () => ({ id: CHILD, nickname: "Ada", age: 8, age_band: "explorers" }));
const guard = vi.fn(async () => ({ decision: "allowed", reply: undefined, eventId: undefined }));
vi.mock("./studio.server", () => ({ loadChild: (...a: unknown[]) => loadChild(...(a as [])), guardChildText: (...a: unknown[]) => guard(...(a as [])) }));
const ai = vi.fn(async () => ({ name: "Pip", kind: "fox", color: "", special: "", personality: "", question: "", ideas: [], praise: "", tips: [], genre: "", heroName: "", heroLooks: "", place: "", problem: "" }));
vi.mock("./studio-ai.server", () => ({ aiObject: (...a: unknown[]) => ai(...(a as [])) }));
vi.mock("./ai-attribution.server", () => ({ aiWorkflow: (_m: unknown, fn: () => unknown) => fn() }));
const persist = vi.fn(async () => undefined);
vi.mock("./workspace.server", () => ({
  loadWorkspace: vi.fn(async () => ({ id: WORK, kind: "comic", title: "T", details: { pages: [], map: {} }, workspace: { originalIdea: "A fox finds a map" } })),
  persistWorkspace: (...a: unknown[]) => persist(...(a as [])),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ update: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }) }) } }));

type Sub = { user_id: string; environment: string; status: string; current_period_end: string | null; created_at: string };
let subs: Sub[] = [];
/** Stand-in for the subscriptions table: only rows matching every filter come back, newest first. */
const sb = {
  from: (name: string) => {
    const filters: [string, unknown][] = [];
    const q: any = {
      select: () => q, eq: (c: string, v: unknown) => (filters.push([c, v]), q), order: () => q, limit: () => q,
      maybeSingle: async () => ({ data: name === "subscriptions" ? [...subs].sort((a, b) => b.created_at.localeCompare(a.created_at)).find((r) => filters.every(([c, v]) => (r as any)[c] === v)) ?? null : null, error: null }),
    };
    return q;
  },
};
const context = { supabase: sb, userId: PARENT };
const plan = (over: Partial<Sub> = {}): Sub => ({ user_id: PARENT, environment: "sandbox", status: "active", current_period_end: later, created_at: "2026-01-01T00:00:00Z", ...over });

const paths: [string, (extra?: Record<string, unknown>) => Promise<unknown>][] = [
  ["reading a character", async (extra = {}) => (await import("./v3.functions")).readV3Character({ data: { childId: CHILD, description: "Pip is a red fox", ...extra }, context } as never)],
  ["scene coaching", async (extra = {}) => (await import("./v3.functions")).helpV3Scene({ data: { childId: CHILD, id: WORK, text: "Pip runs to the river", ...extra }, context } as never)],
  ["reading an idea", async (extra = {}) => (await import("./workspace.functions")).interpretWorkspace({ data: { childId: CHILD, id: WORK, ...extra }, context } as never)],
];
const untouched = () => { expect(loadChild).not.toHaveBeenCalled(); expect(guard).not.toHaveBeenCalled(); expect(ai).not.toHaveBeenCalled(); expect(persist).not.toHaveBeenCalled(); };

beforeEach(() => { subs = []; vi.clearAllMocks(); vi.unstubAllEnvs(); });

describe.each(paths)("plan check before AI help: %s", (_name, call) => {
  it("works for a family with a current plan", async () => {
    subs = [plan()];
    await expect(call()).resolves.toBeTruthy();
    expect(guard).toHaveBeenCalledTimes(1); expect(ai).toHaveBeenCalledTimes(1);
  });
  it("works during the free trial", async () => {
    subs = [plan({ status: "trialing" })];
    await expect(call()).resolves.toBeTruthy();
    expect(ai).toHaveBeenCalledTimes(1);
  });
  it("refuses a signed-in parent with no plan before any check or AI request", async () => {
    await expect(call()).rejects.toThrow("Ask a grown-up to open your Studio plan.");
    untouched();
  });
  it("refuses when only another family has a plan", async () => {
    subs = [plan({ user_id: OTHER })];
    await expect(call()).rejects.toThrow("Studio plan");
    untouched();
  });
  it.each([
    ["a trial that ran out", { status: "trialing", current_period_end: earlier }],
    ["a cancelled plan past its paid period", { status: "canceled", current_period_end: earlier }],
    ["a cancelled plan with no paid period", { status: "canceled", current_period_end: null }],
    ["an unpaid plan", { status: "unpaid" }],
    ["a checkout that never completed", { status: "incomplete_expired" }],
  ])("refuses %s", async (_label, over) => {
    subs = [plan(over as Partial<Sub>)];
    await expect(call()).rejects.toThrow("Studio plan");
    untouched();
  });
  it("uses the newest plan record, so an older active one cannot outlive a cancellation", async () => {
    subs = [plan({ created_at: "2026-01-01T00:00:00Z" }), plan({ status: "canceled", current_period_end: earlier, created_at: "2026-06-01T00:00:00Z" })];
    await expect(call()).rejects.toThrow("Studio plan");
    untouched();
  });
  it("ignores anything the caller sends to claim access", async () => {
    await expect(call({ environment: "sandbox", hasPlan: true, plan: "family_plus", status: "active", userId: OTHER, parentId: OTHER })).rejects.toThrow("Studio plan");
    subs = [plan({ user_id: OTHER })];
    await expect(call({ userId: OTHER, parent_id: OTHER })).rejects.toThrow("Studio plan");
    untouched();
  });
  it("does not let a test-mode plan open a live build", async () => {
    vi.stubEnv("VITE_PAYMENTS_CLIENT_TOKEN", "pk_live_example");
    subs = [plan({ environment: "sandbox" })];
    await expect(call({ environment: "sandbox" })).rejects.toThrow("Studio plan");
    untouched();
  });
});

describe("the plan lookup never trusts a caller-chosen payments environment", () => {
  it("refuses a claimed environment that differs from the server's own", async () => {
    const { familyHasAccess } = await import("./billing.functions");
    subs = [plan({ environment: "live" }), plan({ environment: "sandbox" })];
    expect(await familyHasAccess(sb, PARENT, "live")).toBe(false);
    expect(await familyHasAccess(sb, PARENT, "sandbox")).toBe(true);
    expect(await familyHasAccess(sb, PARENT)).toBe(true);
  });
  it("on a live build, only a live plan counts whatever the caller claims", async () => {
    const { familyHasAccess } = await import("./billing.functions");
    vi.stubEnv("VITE_PAYMENTS_CLIENT_TOKEN", "pk_live_example");
    subs = [plan({ environment: "sandbox" })];
    expect(await familyHasAccess(sb, PARENT, "sandbox")).toBe(false);
    expect(await familyHasAccess(sb, PARENT, "live")).toBe(false);
    expect(await familyHasAccess(sb, PARENT)).toBe(false);
    subs = [plan({ environment: "live" })];
    expect(await familyHasAccess(sb, PARENT, "live")).toBe(true);
  });
  it("derives the environment from the build's payments key", async () => {
    const { serverPaymentsEnv } = await import("./billing");
    expect(serverPaymentsEnv("pk_live_x")).toBe("live");
    expect(serverPaymentsEnv("pk_test_x")).toBe("sandbox");
    expect(serverPaymentsEnv(undefined)).toBe("sandbox");
  });
});
