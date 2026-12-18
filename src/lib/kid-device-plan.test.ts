import { beforeEach, describe, expect, it, vi } from "vitest";

/** The shared entry check for kid-facing actions: a trusted child device needs the family's current plan for
 * everything; a signed-in parent passes through (each paid action checks the plan itself, so reading stays open). */
let server: (a: { data: unknown; next: (x: unknown) => unknown }) => Promise<unknown>;
vi.mock("@tanstack/react-start", () => ({
  createMiddleware: () => { const m: any = { middleware: () => m, inputValidator: () => m, server: (fn: any) => { server = fn; return m; } }; return m; },
  createServerFn: () => { const c: any = { middleware: () => c, inputValidator: () => c, handler: () => c }; return c; },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("./parent-device.functions", () => ({ requireParentDevice: {} }));
vi.mock("@/lib/stripe.server", () => ({ createStripeClient: vi.fn(), getStripeErrorMessage: vi.fn() }));
vi.mock("./spend.server", () => ({ spendScope: (_w: unknown, fn: () => unknown) => fn() }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => ({ headers: new Headers({ authorization: "Bearer token" }) }) }));

const PARENT = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222", CHILD = "33333333-3333-4333-8333-333333333333";
type Sub = { user_id: string; environment: string; status: string; current_period_end: string | null; created_at: string };
let subs: Sub[] = []; let device: any = null;
const from = (name: string) => {
  const filters: [string, unknown][] = [];
  const q: any = { select: () => q, eq: (c: string, v: unknown) => (filters.push([c, v]), q), order: () => q, limit: () => q,
    maybeSingle: async () => ({ data: name === "children" ? { id: CHILD } : subs.find((r) => filters.every(([c, v]) => (r as any)[c] === v)) ?? null, error: null }) };
  return q;
};
const db = { from, rpc: async (fn: string) => ({ data: fn === "tick_kid_time" || fn === "is_active_parent", error: null }), auth: { getClaims: async () => ({ data: { claims: { sub: PARENT } }, error: null }) } };
vi.mock("./kid-device.server", () => ({ resolveDevice: async () => device, admin: async () => db, cookie: () => null }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => db }));
const plan = (over: Partial<Sub> = {}): Sub => ({ user_id: PARENT, environment: "sandbox", status: "active", current_period_end: "2099-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z", ...over });
const enter = async (data: unknown = { childId: CHILD }) => { await import("./kid-device-auth"); const next = vi.fn((x: any) => x); return { out: await server({ data, next }).catch((e: Error) => e), next }; };

beforeEach(() => { subs = []; device = { id: "dev", parent_id: PARENT, child_id: CHILD, child_verified_at: "2026-01-01" }; vi.unstubAllEnvs(); vi.stubEnv("SUPABASE_URL", "http://x"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "k"); });

describe("child device entry", () => {
  it("lets a trusted child device in when the family has a current plan", async () => {
    subs = [plan()];
    const { out, next } = await enter();
    expect(next).toHaveBeenCalledTimes(1); expect((out as any).context.kidDeviceId).toBe("dev"); expect((out as any).context.userId).toBe(PARENT);
  });
  it.each([
    ["no plan", [] as Sub[]],
    ["an expired plan", [plan({ status: "canceled", current_period_end: "2020-01-01T00:00:00Z" })]],
    ["only another family's plan", [plan({ user_id: OTHER })]],
  ])("stops a child device with %s before the action runs", async (_l, rows) => {
    subs = rows;
    const { out, next } = await enter();
    expect(out).toBeInstanceOf(Error); expect((out as Error).message).toMatch(/nap/); expect(next).not.toHaveBeenCalled();
  });
  it("ignores an environment or plan claim sent from the device", async () => {
    vi.stubEnv("VITE_PAYMENTS_CLIENT_TOKEN", "pk_live_example"); subs = [plan({ environment: "sandbox" })];
    const { out, next } = await enter({ childId: CHILD, environment: "sandbox", hasPlan: true });
    expect(out).toBeInstanceOf(Error); expect(next).not.toHaveBeenCalled();
  });
  it("keeps a device from acting for a different child", async () => {
    subs = [plan()];
    const { out, next } = await enter({ childId: OTHER });
    expect(out).toBeInstanceOf(Error); expect(next).not.toHaveBeenCalled();
  });
  it("lets a signed-in parent through to free actions even without a plan", async () => {
    device = null;
    const { out, next } = await enter();
    expect(next).toHaveBeenCalledTimes(1); expect((out as any).context.kidDeviceId).toBeNull();
  });
});
