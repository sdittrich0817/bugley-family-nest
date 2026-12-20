import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DOODLE_BANK } from './doodle-words';

/** Doodle Duel round safety, with stand-ins only: an in-memory rounds table, a pretend picture helper that
 * records what it was asked, and no network, real AI, drawing, Glow or family data anywhere. */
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
const world = vi.hoisted(() => ({ plan: true, band: 'explorers', rows: [] as any[], asked: [] as string[], verdict: null as any, safe: true, rpc: [] as any[], events: [] as any[], guarded: [] as string[], glow: 0, drawings: 0, n: 0, saveFail: false }));
vi.mock('./billing.functions', () => ({ familyHasAccess: async () => world.plan }));
vi.mock('./studio.server', () => ({
  loadChild: async (_s: unknown, _p: string, id: string) => ({ id, nickname: 'Made-up', age_band: world.band }),
  guardChildText: async (_s: unknown, _p: unknown, _k: unknown, text: string) => { world.guarded.push(text); return { decision: 'allowed' }; },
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
const line = [{ color: 0, points: [[0.1, 0.1], [0.6, 0.6]] }];
const api = async () => await import('./play.functions');
const start = async (extra: Record<string, unknown> = {}) => (await api()).startPlay({ data: { childId: CHILD, game: 'doodle_duel', environment: 'sandbox', ...extra }, context } as any);
const move = async (sessionId: string, extra: Record<string, unknown> = {}) => (await api()).playMove({ data: { childId: CHILD, sessionId, environment: 'sandbox', ...extra }, context } as any);
const guess = (name: string, matches = false) => { world.verdict = { guesses: [{ name, pct: 80 }, { name: 'blob', pct: 20 }], noticed: ['a round shape'], matches, tip: matches ? '' : 'Add a pointy part.' }; };
const row = (id: string) => world.rows.find((r) => r.id === id);
const targetAsked = () => world.asked.filter((p) => p.startsWith('Target: ')).at(-1)?.replace(/^Target: /, '').split('.')[0];

beforeEach(() => { Object.assign(world, { plan: true, band: 'explorers', rows: [], asked: [], verdict: null, safe: true, rpc: [], events: [], guarded: [], glow: 0, drawings: 0, n: 0, saveFail: false }); });

describe('Doodle Duel rounds: who picks the words', () => {
  it('the server saves three different words from the child’s own age bank with the round', async () => {
    for (const band of ['sprouts', 'explorers', 'builders'] as const) {
      world.band = band;
      const s = await start();
      const words = s.state.doodleWords ?? [];
      expect(new Set(words).size).toBe(3);
      for (const x of words) expect(DOODLE_BANK[band].some((d) => d.word === x)).toBe(true);
      expect(row(s.id).state.doodleWords).toEqual(words);
      expect(row(s.id).private_state).toEqual({});
    }
  });
  it('ignores words, targets, scores and state sent by the browser when starting', async () => {
    const s = await start({ doodleWords: ['dragon', 'castle', 'trophy'], words: ['dragon'], target: 'dragon', state: { doodleWords: ['dragon', 'castle', 'trophy'] }, score: 99 });
    expect(s.state.doodleWords).not.toEqual(['dragon', 'castle', 'trophy']);
    for (const x of s.state.doodleWords ?? []) expect(DOODLE_BANK.explorers.some((d) => d.word === x)).toBe(true);
    expect(row(s.id).score).toBe(0);
  });
  it('rounds differ, and a new round avoids the words of the child’s last rounds', async () => {
    const seen: string[][] = [];
    for (let i = 0; i < 8; i++) seen.push((await start()).state.doodleWords ?? []);
    for (let i = 1; i < seen.length; i++) for (const earlier of seen.slice(Math.max(0, i - 3), i)) expect(seen[i]!.some((x) => earlier.includes(x))).toBe(false);
    expect(new Set(seen.map((x) => x.join('|'))).size).toBe(8);
  });
  it('only looks at this child’s own earlier rounds', async () => {
    world.rows.push({ id: 'other', parent_id: OTHER, child_id: CHILD, game: 'doodle_duel', started_at: new Date().toISOString(), state: { doodleWords: DOODLE_BANK.explorers.slice(0, 3).map((d) => d.word) } });
    const s = await start();
    expect(s.state.doodleWords).toHaveLength(3);
  });
});

describe('Doodle Duel rounds: the words stay put', () => {
  it('keeps the same three words through every guess, every next turn and a fresh read of the round', async () => {
    const s = await start(), words = [...(s.state.doodleWords ?? [])];
    for (let turn = 0; turn < 3; turn++) {
      guess('blob'); let r = await move(s.id, { strokes: line });
      expect(targetAsked()).toBe(words[turn]);
      guess(words[turn]!, true); r = await move(s.id, { strokes: line });
      expect(r.state.drawingGuessed).toBe(true);
      expect(r.state.doodleWords).toEqual(words);
      expect(row(s.id).state.doodleWords).toEqual(words);
      if (turn < 2) { r = await move(s.id, { next: true }); expect(r.state.doodleWords).toEqual(words); expect(r.state.turn).toBe(turn + 1); }
    }
    expect(JSON.parse(JSON.stringify(row(s.id).state)).doodleWords).toEqual(words);
  });
  it('a move cannot swap the word, name its own target, or send a score', async () => {
    const s = await start(), words = [...(s.state.doodleWords ?? [])];
    guess('dragon', false);
    const r = await move(s.id, { strokes: line, text: 'dragon', second: 'dragon', target: 'dragon', doodleWords: ['dragon', 'castle', 'trophy'], state: { turn: 2, drawingGuessed: true }, score: 50, turn: 2 });
    expect(targetAsked()).toBe(words[0]);
    expect(r.state.doodleWords).toEqual(words);
    expect(r.state.turn).toBe(0);
    expect(r.state.drawingGuessed).toBe(false);
    expect(row(s.id).score).toBe(0);
  });
  it('older rounds without saved words, or with spoiled ones, still finish on the old list', async () => {
    const s = await start();
    delete row(s.id).state.doodleWords;
    guess('sun'); await move(s.id, { strokes: line });
    expect(targetAsked()).toBe('sun');
    expect(row(s.id).score).toBe(3);
    const t = await start();
    row(t.id).state.doodleWords = ['my street', 'owl', 'owl'];
    guess('blob'); await move(t.id, { strokes: line });
    expect(targetAsked()).toBe('sun');
  });
});

describe('Doodle Duel rounds: grading stays on the server', () => {
  it('two simultaneous guesses claim only one move and can never award it twice',async()=>{
    const s=await start();guess(s.state.doodleWords![0]!);
    const r=await Promise.allSettled([move(s.id,{strokes:line}),move(s.id,{strokes:line})]);
    expect(r.filter(x=>x.status==='fulfilled')).toHaveLength(1);
    expect(r.filter(x=>x.status==='rejected')).toHaveLength(1);
    expect(row(s.id).score).toBe(3);expect(row(s.id).state.drawGuesses).toBe(1);
    expect(world.asked.filter(p=>p.startsWith('Target:'))).toHaveLength(1);
  });
  it('a failed save releases the move; retry uses the same word and awards just once',async()=>{
    const s=await start(),words=s.state.doodleWords;guess(words![0]!);world.saveFail=true;
    await expect(move(s.id,{strokes:line})).rejects.toThrow('Your move couldn’t save.');
    expect(row(s.id).busy).toBe(false);expect(row(s.id).score).toBe(0);expect(row(s.id).state.drawGuesses).toBeUndefined();
    await move(s.id,{strokes:line});expect(row(s.id).score).toBe(3);expect(row(s.id).state.doodleWords).toEqual(words);
    await expect(move(s.id,{strokes:line})).rejects.toThrow('Try the next turn!');expect(row(s.id).score).toBe(3);
  });
  it('a provider failure releases the move without changing words or score',async()=>{
    const s=await start(),words=s.state.doodleWords;world.verdict=null;
    await expect(move(s.id,{strokes:line})).rejects.toThrow('I couldn’t see that doodle right now.');
    expect(row(s.id).busy).toBe(false);expect(row(s.id).score).toBe(0);expect(row(s.id).state.doodleWords).toEqual(words);
    guess(words![0]!);await move(s.id,{strokes:line});expect(row(s.id).score).toBe(3);
  });
  it('rejects invalid, oversized, external-image and client-only score inputs before any picture helper',async()=>{
    const s=await start();
    for(const x of [{strokes:[{color:0,points:[[-.1,.2],[.3,.4]]}]},{strokes:[{color:7,points:[[.1,.2],[.3,.4]]}]},{strokes:Array.from({length:81},()=>line[0])},{strokes:[{color:0,points:Array.from({length:1001},()=>[.2,.3])}]}])await expect(move(s.id,x)).rejects.toThrow();
    for(const x of [{image:'https://example.com/picture.png'},{score:99,target:'cat'}])await expect(move(s.id,x)).rejects.toThrow('Try the next turn!');
    expect(world.asked).toHaveLength(0);expect(row(s.id).score).toBe(0);
  });

  it('scores 3 for a first-try match, 2 for a later one and nothing for a miss', async () => {
    const s = await start(), words = s.state.doodleWords ?? [];
    guess(words[0]!); await move(s.id, { strokes: line });
    expect(row(s.id).score).toBe(3);
    await move(s.id, { next: true });
    guess('blob'); await move(s.id, { strokes: line });
    expect(row(s.id).score).toBe(3);
    guess(words[1]!); await move(s.id, { strokes: line });
    expect(row(s.id).score).toBe(5);
  });
  it('accepts a plural or capitalised guess as before, and still refuses a different word', async () => {
    const s = await start(), word = (s.state.doodleWords ?? [])[0]!;
    guess('something else'); let r = await move(s.id, { strokes: line });
    expect(r.state.drawingGuessed).toBe(false);
    // Words that already end in “s” are only capitalised: the existing rule strips one “s” from both sides.
    guess(`${word[0]!.toUpperCase()}${word.slice(1)}${word.endsWith('s') ? '' : 's'}`); r = await move(s.id, { strokes: line });
    expect(r.state.drawingGuessed).toBe(true);
    expect(row(s.id).score).toBe(2);
  });
  it('stops after a match, after six guesses, and without a real line', async () => {
    const s = await start(), words = s.state.doodleWords ?? [];
    await expect(move(s.id, { strokes: [{ color: 0, points: [[0.1, 0.1]] }] })).rejects.toThrow('Try the next turn!');
    await expect(move(s.id, {})).rejects.toThrow();
    for (let i = 0; i < 6; i++) { guess(`blob ${i}`); await move(s.id, { strokes: line }); }
    await expect(move(s.id, { strokes: line })).rejects.toThrow('Try the next turn!');
    await move(s.id, { next: true });
    guess(words[1]!); await move(s.id, { strokes: line });
    await expect(move(s.id, { strokes: line })).rejects.toThrow('Try the next turn!');
    expect(row(s.id).score).toBe(3);
  });
  it('blocks an unsafe drawing before any guess and records it without the picture', async () => {
    const s = await start(); world.safe = false; guess((s.state.doodleWords ?? [])[0]!);
    await expect(move(s.id, { strokes: line })).rejects.toThrow('Let’s draw a friendly object instead.');
    expect(world.asked.some((p) => p.startsWith('Target: '))).toBe(false);
    expect(world.events).toHaveLength(1);
    expect(row(s.id).score).toBe(0);
    expect(row(s.id).busy).toBe(false);
  });
  it('checks the helper’s own words before showing them', async () => {
    const s = await start(); guess('blob'); await move(s.id, { strokes: line });
    expect(world.guarded.join(' ')).toContain('blob');
  });
  it('an ended round gives no more guesses or points', async () => {
    const s = await start(); guess((s.state.doodleWords ?? [])[0]!);
    row(s.id).started_at = new Date(Date.now() - 241_000).toISOString();
    const r = await move(s.id, { strokes: line });
    expect(r.expired).toBe(true);
    expect(world.asked).toHaveLength(0);
    expect(row(s.id).score).toBe(0);
    row(s.id).finished_at = new Date().toISOString();
    await expect(move(s.id, { strokes: line })).rejects.toThrow('This round has ended.');
  });
  it('refuses another family’s round and a round that is mid-move', async () => {
    const s = await start(); guess('blob');
    row(s.id).parent_id = OTHER;
    await expect(move(s.id, { strokes: line })).rejects.toThrow('This round has ended.');
    row(s.id).parent_id = PARENT; row(s.id).busy = true;
    await expect(move(s.id, { strokes: line })).rejects.toThrow('Wait for Bugley’s current move.');
    expect(world.asked).toHaveLength(0);
  });
  it('without a plan nothing starts, moves or finishes', async () => {
    const s = await start(); world.plan = false; const before = world.rows.length;
    await expect(start()).rejects.toThrow('Ask a grown-up to wake Bugley up.');
    await expect(move(s.id, { strokes: line })).rejects.toThrow('Ask a grown-up to wake Bugley up.');
    await expect((await api()).finishPlay({ data: { childId: CHILD, sessionId: s.id, environment: 'sandbox' }, context } as any)).rejects.toThrow('Ask a grown-up to wake Bugley up.');
    expect(world.rows.length).toBe(before); expect(world.asked).toHaveLength(0); expect(world.rpc).toHaveLength(0);
  });
  it('finishing hands only the round and family to the existing reward step, and no Glow or drawing is touched in play', async () => {
    const s = await start(); guess((s.state.doodleWords ?? [])[0]!); await move(s.id, { strokes: line });
    const result = await (await api()).finishPlay({ data: { childId: CHILD, sessionId: s.id, environment: 'sandbox', score: 99, bonus: 5, stars: 99 }, context } as any);
    expect(world.rpc).toEqual([['finish_play_session', { _session: s.id, _parent: PARENT }]]);
    expect(result).toEqual({ score: 3, bonus: 0 });
    expect(world.glow).toBe(0); expect(world.drawings).toBe(0);
  });
});
