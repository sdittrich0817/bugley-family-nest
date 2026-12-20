import KNN from 'ml-knn';

/** Memory Meadow: a matching game with a tiny practice learner. Bugley compares bugs by the few
 * features he is looking at; checked pairs that prove him wrong teach him one more feature to look at. */
export const MEADOW_ROUND_MS = 240_000;
export type MeadowBand = 'sprouts' | 'explorers' | 'builders';
export const MEADOW_KINDS = ['butterfly', 'dragonfly', 'bee', 'ladybug'] as const;
export const MEADOW_COLORS = ['blue', 'pink', 'green', 'gold'] as const;
export type MeadowKind = typeof MEADOW_KINDS[number];
export type MeadowColor = typeof MEADOW_COLORS[number];
export type MeadowSize = 'big' | 'small';
export type MeadowFeature = 'color' | 'kind' | 'size';
export type MeadowItem = { id: string; name: string; kind: MeadowKind; color: MeadowColor; size: MeadowSize };
export type MeadowCard = { key: string; item: MeadowItem };
/** “For bugs whose <feature> is <value>, also look at <look>.” */
export type MeadowRule = { feature: MeadowFeature; value: string; look: MeadowFeature };
export type MeadowLearning = MeadowRule[];
export type MeadowRound = { cards: MeadowCard[]; glance: MeadowFeature; pairs: number };
export const FEATURE_WORD: Record<MeadowFeature, string> = { color: 'color', kind: 'kind of bug', size: 'size' };

/** One place to tune each age: how many pairs, which features can differ, and how Bugley talks. */
export function meadowRules(band?: string) {
  if (band === 'sprouts') return { band: 'sprouts' as const, pairs: 3, sizes: false, glances: ['color'] as MeadowFeature[], plain: true };
  if (band === 'builders') return { band: 'builders' as const, pairs: 6, sizes: true, glances: ['color', 'kind'] as MeadowFeature[], plain: false };
  return { band: 'explorers' as const, pairs: 4, sizes: true, glances: ['color'] as MeadowFeature[], plain: false };
}
const shuffled = <T,>(list: readonly T[], random: () => number) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const a = out[i] as T; out[i] = out[j] as T; out[j] = a; } return out; };
const bug = (color: MeadowColor, kind: MeadowKind, size: MeadowSize, sizes: boolean): MeadowItem => ({ id: `${size}-${color}-${kind}`, name: `${sizes ? (size === 'big' ? 'Big ' : 'Small ') : ''}${color} ${kind}`.replace(/^./, (c) => c.toUpperCase()), kind, color, size });
/**
 * A fresh meadow. Sprouts get two look-alikes that share a color; Explorers three that need two
 * different details; Builders two look-alike groups where color and kind compete.
 */
export function makeMeadow(band?: string, random: () => number = Math.random): MeadowRound {
  const rules = meadowRules(band);
  const [a = 'blue', b = 'pink', c = 'green'] = shuffled(MEADOW_COLORS, random), [k1 = 'butterfly', k2 = 'bee', k3 = 'ladybug'] = shuffled(MEADOW_KINDS, random);
  const glance = rules.glances[Math.floor(random() * rules.glances.length)] ?? 'color';
  const items = rules.band === 'sprouts' ? [bug(a, k1, 'big', false), bug(a, k2, 'big', false), bug(b, k3, 'big', false)]
    : rules.band === 'explorers' ? [bug(a, k1, 'big', true), bug(a, k1, 'small', true), bug(a, k2, 'big', true), bug(b, k3, 'big', true)]
    : [bug(a, k1, 'big', true), bug(a, k1, 'small', true), bug(a, k2, 'big', true), bug(b, k3, 'big', true), bug(b, k3, 'small', true), bug(c, k3, 'big', true)];
  return { cards: shuffled(items.flatMap((item) => [0, 1].map((n) => ({ key: `${item.id}-${n}`, item }))), random), glance, pairs: items.length };
}
const ORDER: MeadowFeature[] = ['color', 'kind', 'size'];
/** The features Bugley looks at for this bug: his first glance, plus anything his lessons add for bugs like it. */
export function meadowNoticed(item: MeadowItem, glance: MeadowFeature, learned: MeadowLearning): MeadowFeature[] {
  const set = new Set<MeadowFeature>([glance]);
  for (const r of learned) if (item[r.feature] === r.value) set.add(r.look);
  return ORDER.filter((f) => set.has(f));
}
const CODES: Record<MeadowFeature, readonly string[]> = { color: MEADOW_COLORS, kind: MEADOW_KINDS, size: ['big', 'small'] };
const vector = (item: MeadowItem, noticed: MeadowFeature[]) => ORDER.flatMap((f) => CODES[f].map((v) => (noticed.includes(f) && item[f] === v ? 1 : 0)));
export type MeadowGuess = { card: MeadowCard; noticed: MeadowFeature[]; tied: number };
/** A small real nearest-example model: Bugley picks the leaf whose noticed features are closest. `tied` counts the leaves that looked equally good to him. */
export function meadowGuess(first: MeadowCard, candidates: MeadowCard[], glance: MeadowFeature, learned: MeadowLearning): MeadowGuess | undefined {
  if (!candidates.length) return;
  const noticed = meadowNoticed(first.item, glance, learned), target = vector(first.item, noticed);
  const rows = candidates.map((c) => vector(c.item, noticed));
  const index = new KNN(rows, candidates.map((_, i) => i), { k: 1 }).predict([target])[0];
  const card = index === undefined ? undefined : candidates[index];
  if (!card) return;
  const distance = (row: number[]) => row.reduce((n, v, i) => n + Math.abs(v - (target[i] ?? 0)), 0);
  const best = Math.min(...rows.map(distance));
  return { card, noticed, tied: rows.filter((r) => distance(r) === best).length };
}
export function meadowMatch(a: MeadowCard, b: MeadowCard): boolean { return a.key !== b.key && a.item.id === b.item.id; }
/** The features in which two bugs differ, most obvious first. */
export const meadowDiffers = (a: MeadowItem, b: MeadowItem): MeadowFeature[] => (['kind', 'color', 'size'] as MeadowFeature[]).filter((f) => a[f] !== b[f]);
/**
 * Bugley learns only from a checked pair that proved his guess wrong: he compares the real twin with
 * the bug he picked and starts looking at one detail that tells them apart.
 */
export function teachMeadow(learned: MeadowLearning, first: MeadowCard, twin: MeadowCard, guess: MeadowGuess | undefined, glance: MeadowFeature): { learned: MeadowLearning; rule?: MeadowRule } {
  if (!meadowMatch(first, twin) || !guess || guess.card.item.id === twin.item.id) return { learned };
  const look = meadowDiffers(twin.item, guess.card.item).find((f) => !guess.noticed.includes(f));
  if (!look) return { learned };
  const rule: MeadowRule = { feature: glance, value: first.item[glance], look };
  if (learned.some((r) => r.feature === rule.feature && r.value === rule.value && r.look === rule.look)) return { learned };
  return { learned: [...learned, rule], rule };
}
export const ruleLine = (r: MeadowRule) => `${r.feature === 'kind' ? `${r.value === 'butterfly' ? 'Butterflies' : r.value === 'dragonfly' ? 'Dragonflies' : `${r.value[0]?.toUpperCase()}${r.value.slice(1)}s`}` : `${r.value[0]?.toUpperCase()}${r.value.slice(1)} bugs`}: also look at ${FEATURE_WORD[r.look]}`;
