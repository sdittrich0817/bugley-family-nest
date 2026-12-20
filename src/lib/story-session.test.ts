import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORY_WORLDS, savedStoryPicks, storyWorld } from './story-blanks';

/** Silly Story Blanks round safety, with stand-ins only: an in-memory rounds table, a pretend text check that
 * records what it was shown, and no network, real AI, drawing, Glow or family data anywhere. */
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    let validate: (i: unknown) => unknown = (i) => i;
    const chain: any = { middleware: () => chain, inputValidator: (fn: (i: unknown) => unknown) => { validate = fn; return chain; }, handler: (fn: any) => (args: any) => fn({ ...args, data: validate(args?.data) }) };
    return chain;
  },
  createMiddleware: () => { const m: any = { middleware: () => m, inputValidator: () => m, server: () => m }; return m; },
}));
vi.mock('./kid-device-auth', () => ({ requireKidOrParentAuth: {} }));
vi.mock('./parent-device.functions', () => ({ requireParentDevice: {} }));
const PARENT = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222', CHILD = '33333333-3333-4333-8333-333333333333';
const world = vi.hoisted(() => ({ plan: true, band: 'explorers', rows: [] as any[], asked: [] as string[], verdict: null as any, safe: true, rpc: [] as any[], events: [] as any[], guarded: [] as string[], glow: 0, drawings: 0, n: 0, saveFail: false, blocked: [] as string[] }));
vi.mock('./billing.functions', () => ({ familyHasAccess: async () => world.plan }));
vi.mock('./studio.server', () => ({
  loadChild: async (_s: unknown, _p: string, id: string) => ({ id, nickname: 'Made-up', age_band: world.band }),
  guardChildText: async (_s: unknown, _p: unknown, _k: unknown, text: string) => { world.guarded.push(text); return world.blocked.some((b: string) => text.includes(b)) ? { decision: 'blocked', reply: 'Let’s pick a friendlier word.' } : { decision: 'allowed' }; },
}));
vi.mock('./studio-ai.server', () => ({ aiObject: async (_schema: unknown, _system: string, prompt: string) => { world.asked.push(prompt); return prompt.startsWith('Check') ? { safe: world.safe, personal: false } : world.verdict; } }));
vi.mock('./doodle.server', () => ({ renderDoodle: () => 'data:image/png;base64,stand-in' }));
vi.mock('./images.server', () => ({ generateImage: async () => { world.drawings++; return { ok: false, reply: 'x' }; }, signPaths: async () => [] }));
vi.mock('./glow.server', () => ({ chargeGlow: async () => { world.glow++; }, giftGlowServer: async () => { world.glow++; } }));
/** Just enough of the database client for the rounds table. */
function from(name: string) {
  const filters: [string, unknown][] = []; let patch: any = null, inserted: any = null, limit = Infinity, desc = false;
  const match = () => world.rows.filter((r) => name === 'play_sessions' && filters.every(([c, v]) => r[c] === v));
  const run = () => {
    if (name === 'studio_events') { if (inserted) world.events.push(inserted); return { data: null, error: null }; }
    if (inserted) { const row = { id: `00000000-0000-4000-8000-${String(++world.n).padStart(12, '0')}`, version: 0, busy: false, score: 0, bonus: 0, finished_at: null, started_at: new Date(Date.now() + world.n).toISOString(), ...inserted }; world.rows.push(row); return { data: [row], error: null }; }
    const found = match();
    if (patch?.state && world.saveFail) { world.saveFail=false; return {data:null,error:{message:'injected save failure'}}; }
    if (patch) { found.forEach((r) => Object.assign(r, patch)); return { data: found, error: null }; }
    const sorted = desc ? [...found].sort((a, b) => b.started_at.localeCompare(a.started_at)) : found;
    return { data: sorted.slice(0, limit), error: null };
  };
  const q: any = {
    select: () => q, insert: (v: any) => (inserted = v, q), update: (v: any) => (patch = v, q), eq: (c: string, v: unknown) => (filters.push([c, v]), q), not: () => q,
    order: (_c: string, o?: { ascending?: boolean }) => (desc = o?.ascending === false, q), limit: (n: number) => (limit = n, q),
    single: async () => { const r = run(); return { data: r.data?.[0] ? structuredClone(r.data[0]) : null, error: r.error }; }, maybeSingle: async () => { const r = run(); return { data: r.data?.[0] ? structuredClone(r.data[0]) : null, error: r.error }; },
    then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
  };
  return q;
}
const db = { from, rpc: async (fn: string, args: any) => { world.rpc.push([fn, args]); return { data: { score: world.rows.find((r) => r.id === args._session)?.score ?? 0, bonus: 0 }, error: null }; } };
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: db }));
const context = { supabase: db, userId: PARENT };
const api = async () => await import('./play.functions');
const start = async (extra: Record<string, unknown> = {}) => (await api()).startPlay({ data: { childId: CHILD, game: 'story_blanks', environment: 'sandbox', ...extra }, context } as any);
const move = async (sessionId: string, extra: Record<string, unknown> = {}) => (await api()).playMove({ data: { childId: CHILD, sessionId, environment: 'sandbox', ...extra }, context } as any);
const finish = async (sessionId: string) => (await api()).finishPlay({ data: { childId: CHILD, sessionId, environment: 'sandbox' }, context } as any);
const row = (id: string) => world.rows.find((r) => r.id === id);

beforeEach(() => { Object.assign(world, { plan: true, band: 'explorers', rows: [], asked: [], verdict: null, safe: true, rpc: [], events: [], guarded: [], glow: 0, drawings: 0, n: 0, saveFail: false, blocked: [] }); });

describe('Silly Story Blanks rounds: who picks the sentences', () => {
  it('the server saves one sentence choice per place with the round, before the child picks a world', async () => {
    const s = await start();
    expect(savedStoryPicks(s.state.storyPicks)).toEqual(s.state.storyPicks);
    expect(row(s.id).state.storyPicks).toEqual(s.state.storyPicks);
    expect(s.state.storyWorld).toBeUndefined(); expect(row(s.id).private_state).toEqual({}); expect(row(s.id).score).toBe(0);
  });
  it('ignores sentence choices, words, scores and state sent by the browser', async () => {
    const s = await start({ storyPicks: [9, 9, 9], words: ['x', 'y', 'z'], story: 'done', score: 99, state: { storyPicks: [2, 2, 2], story: 'done' } });
    expect(savedStoryPicks(s.state.storyPicks)).toBeDefined(); expect(s.state.words).toEqual([]); expect(s.state.story).toBeUndefined(); expect(row(s.id).score).toBe(0);
    const picks = [...s.state.storyPicks!];
    const r = await move(s.id, { storyWorld: 'space', storyPicks: [0, 0, 0], score: 50, words: ['a', 'b', 'c'], story: 'x', turn: 2 });
    expect(r.state.storyPicks).toEqual(picks); expect(r.state.words).toEqual([]); expect(r.state.turn).toBe(0); expect(row(s.id).score).toBe(0);
  });
  it('a new round avoids each place’s sentences from the child’s last rounds, and only reads that child’s rounds', async () => {
    const seen: number[][] = [];
    for (let i = 0; i < 8; i++) seen.push((await start()).state.storyPicks ?? []);
    for (let i = 1; i < seen.length; i++) for (let slot = 0; slot < 3; slot++) expect(seen[i]![slot]).not.toBe(seen[i - 1]![slot]);
    world.rows.length = 0;
    world.rows.push({ id: 'other', parent_id: OTHER, child_id: CHILD, game: 'story_blanks', started_at: new Date().toISOString(), state: { storyPicks: [0, 0, 0] } });
    const firsts = new Set<number>();
    for (let i = 0; i < 30; i++) { firsts.add((await start()).state.storyPicks![0]!); world.rows.splice(1); }
    expect(firsts.has(0)).toBe(true);
  });
  it('only ages 5–9 can start, and only with a plan', async () => {
    world.band = 'builders'; await expect(start()).rejects.toThrow('Pick another game for your age.');
    world.band = 'sprouts'; expect((await start()).state.storyPicks).toHaveLength(3);
    world.plan = false; await expect(start()).rejects.toThrow('Ask a grown-up');
    expect(world.rows).toHaveLength(1);
  });
});

describe('Silly Story Blanks rounds: the story stays the child’s and the server’s', () => {
  it('keeps the same sentences from the first word to the finished story, and uses the child’s exact words', async () => {
    const s = await start(), picks = [...s.state.storyPicks!];
    await move(s.id, { storyWorld: 'dragon' });
    const w = storyWorld('dragon', picks), words = ['a Giggling  cloud', w.blanks[1]!.examples[0]!.word, 'ZOOM!'];
    let r = await move(s.id, { text: words[0] }); expect(r.state.words).toEqual([words[0]]); expect(r.state.storyPicks).toEqual(picks);
    r = await move(s.id, { next: true }); r = await move(s.id, { text: words[1] }); r = await move(s.id, { next: true }); r = await move(s.id, { text: words[2] });
    expect(r.state.story).toBe(`${w.blanks[0]!.before} ${words[0]}${w.blanks[0]!.after} ${w.blanks[1]!.before} ${words[1]}${w.blanks[1]!.after} ${w.blanks[2]!.before} ${words[2]}${w.blanks[2]!.after} ${w.ending}`);
    expect(row(s.id).state.storyPicks).toEqual(picks);
    expect(world.guarded).toEqual(words);
  });
  it('grading is unchanged: one star per accepted word, whatever the word, and never from the browser', async () => {
    for (const words of [['cake', 'a toy', 'dance'], ['qq', 'zz', 'a very odd idea']]) {
      const s = await start(); await move(s.id, { storyWorld: 'dragon' });
      for (let i = 0; i < 3; i++) { await move(s.id, { text: words[i], score: 40 }); expect(row(s.id).score).toBe(i + 1); if (i < 2) await move(s.id, { next: true }); }
      const result = await finish(s.id); expect(result.score).toBe(3);
    }
    expect(world.rpc.map((c) => c[0])).toEqual(['finish_play_session', 'finish_play_session']);
    expect(world.glow).toBe(0); expect(world.drawings).toBe(0); expect(world.asked).toEqual([]);
  });
  it('a blocked word is refused before it enters the story or earns a star, and the round carries on', async () => {
    const s = await start(); await move(s.id, { storyWorld: 'school' });
    world.blocked = ['my address'];
    await expect(move(s.id, { text: 'my address' })).rejects.toThrow('friendlier');
    expect(row(s.id).state.words).toEqual([]); expect(row(s.id).score).toBe(0); expect(row(s.id).busy).toBe(false);
    const r = await move(s.id, { text: 'a kite' }); expect(r.state.words).toEqual(['a kite']);
  });
  it('refuses a fourth word, a second world, another family’s round, and moves after time is up', async () => {
    const s = await start(); await move(s.id, { storyWorld: 'space' });
    await expect(move(s.id, { storyWorld: 'dragon' })).rejects.toThrow();
    for (let i = 0; i < 3; i++) { await move(s.id, { text: `w${i}` }); if (i < 2) await move(s.id, { next: true }); }
    await expect(move(s.id, { text: 'again' })).rejects.toThrow(); expect(row(s.id).score).toBe(3);
    const t = await start(); row(t.id).parent_id = OTHER;
    await expect(move(t.id, { storyWorld: 'space' })).rejects.toThrow('This round has ended.');
    const u = await start(); row(u.id).started_at = new Date(Date.now() - 241_000).toISOString();
    const late = await move(u.id, { storyWorld: 'space' }); expect(late.expired).toBe(true); expect(row(u.id).state.storyWorld).toBeUndefined();
  });
  it('two simultaneous words claim one move; a failed save releases it and the retry counts once', async () => {
    const s = await start(); await move(s.id, { storyWorld: 'dragon' });
    const both = await Promise.allSettled([move(s.id, { text: 'one' }), move(s.id, { text: 'two' })]);
    expect(both.filter((x) => x.status === 'fulfilled')).toHaveLength(1); expect(row(s.id).state.words).toHaveLength(1); expect(row(s.id).score).toBe(1);
    await move(s.id, { next: true }); world.saveFail = true;
    await expect(move(s.id, { text: 'three' })).rejects.toThrow('Your move couldn’t save.');
    expect(row(s.id).busy).toBe(false); expect(row(s.id).state.words).toHaveLength(1);
    await move(s.id, { text: 'three' }); expect(row(s.id).state.words).toHaveLength(2); expect(row(s.id).score).toBe(2);
  });
  it('older rounds with no saved sentence choices still finish on the original sentences', async () => {
    const s = await start(); delete row(s.id).state.storyPicks;
    await move(s.id, { storyWorld: 'school' });
    for (let i = 0; i < 3; i++) { await move(s.id, { text: `w${i}` }); if (i < 2) await move(s.id, { next: true }); }
    const first = STORY_WORLDS.find((w) => w.id === 'school')!.slots.map((x) => x[0]!);
    expect(row(s.id).state.story.startsWith(`${first[0]!.before} w0`)).toBe(true); expect(row(s.id).state.story).toContain(`${first[2]!.before} w2`);
  });
});
