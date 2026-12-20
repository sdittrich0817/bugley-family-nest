/**
 * Dragon Catch: Dragon Eye is a small practice camera that adds up points for the clues it spots.
 * It is a pretend classifier that runs in the game: no image recognition and no live AI call.
 */
export const ROUND_MS = 240_000;
export type DragonBand = 'sprouts' | 'explorers' | 'builders';
export const CLUES = ['wings', 'tail', 'scales', 'horns', 'fur', 'feathers', 'tiny', 'leaves', 'stone', 'puffy'] as const;
export type Clue = typeof CLUES[number];
export type Look = 'sky-dragon' | 'red-dragon' | 'leaf-dragon' | 'stone-dragon' | 'baby-dragon' | 'far-dragon'
  | 'cloud' | 'rock' | 'bush' | 'butterfly' | 'kite' | 'bat' | 'eagle' | 'lizard' | 'dragonfly' | 'crocodile' | 'dinosaur';
export type LookInfo = { look: Look; dragon: boolean; name: string; clues: Clue[]; tell: string };
export const LOOKS: LookInfo[] = [
  { look: 'sky-dragon', dragon: true, name: 'Sky dragon', clues: ['wings', 'tail', 'scales', 'horns'], tell: 'Wings, scales, horns and a long tail' },
  { look: 'red-dragon', dragon: true, name: 'Ember dragon', clues: ['wings', 'tail', 'scales', 'horns'], tell: 'A different color, but the same wings, scales and horns' },
  { look: 'leaf-dragon', dragon: true, name: 'Leafy dragon', clues: ['wings', 'tail', 'scales', 'horns', 'leaves'], tell: 'Look past the leaves: wings, scales and horns' },
  { look: 'stone-dragon', dragon: true, name: 'Stone-grey dragon', clues: ['wings', 'tail', 'scales', 'horns', 'stone'], tell: 'Grey like stone, but it has wings, scales and horns' },
  { look: 'baby-dragon', dragon: true, name: 'Baby dragon', clues: ['wings', 'tail', 'scales', 'tiny'], tell: 'Tiny, but it has wings and scales' },
  { look: 'far-dragon', dragon: true, name: 'Faraway dragon', clues: ['wings', 'tail', 'scales', 'tiny'], tell: 'It looks tiny from far away, but it has wings and scales' },
  { look: 'cloud', dragon: false, name: 'Puffy cloud', clues: ['puffy'], tell: 'Soft and puffy, with no wings or scales' },
  { look: 'rock', dragon: false, name: 'Pointy rock', clues: ['stone'], tell: 'Just stone: no wings, no tail' },
  { look: 'bush', dragon: false, name: 'Leafy tree', clues: ['leaves'], tell: 'Only leaves: no wings or scales' },
  { look: 'butterfly', dragon: false, name: 'Butterfly', clues: ['wings', 'tiny'], tell: 'It has wings, but it is a tiny bug with no scales' },
  { look: 'kite', dragon: false, name: 'Kite', clues: ['tail'], tell: 'It has a tail, but it is a toy on a string' },
  { look: 'bat', dragon: false, name: 'Bat', clues: ['wings', 'fur', 'tiny'], tell: 'It has wings, but fur instead of scales' },
  { look: 'eagle', dragon: false, name: 'Eagle', clues: ['wings', 'tail', 'feathers'], tell: 'It has wings, but feathers and a beak' },
  { look: 'lizard', dragon: false, name: 'Lizard', clues: ['tail', 'scales', 'tiny'], tell: 'It has scales and a tail, but no wings' },
  { look: 'dragonfly', dragon: false, name: 'Dragonfly', clues: ['wings', 'tail', 'tiny'], tell: 'Dragon is in its name, but it is a bug with no scales' },
  { look: 'crocodile', dragon: false, name: 'Crocodile', clues: ['tail', 'scales'], tell: 'It has scales and a tail, but no wings' },
  { look: 'dinosaur', dragon: false, name: 'Long-neck dinosaur', clues: ['tail', 'scales'], tell: 'It has scales and a tail, but no wings' },
];
export const lookInfo = (look: Look) => LOOKS.find((l) => l.look === look) as LookInfo;
export type Sighting = LookInfo & { id: string; lane: number };
export type Weights = Record<Clue, number>;
/** Dragon Eye practiced on a few sky dragons, trees and rocks: wings mean dragon, leaves and stone mean scenery. */
export const startWeights = (): Weights => ({ wings: 3, tail: 0, scales: 0, horns: 0, fur: 0, feathers: 0, tiny: 0, leaves: -4, stone: -4, puffy: 0 });
const BIAS = -1;

/** One place to tune each age: which sightings can appear, how many, how fast, and how the camera talks. */
export function dragonRules(band?: string) {
  if (band === 'sprouts') return { band: 'sprouts' as const, dragons: ['sky-dragon', 'red-dragon', 'leaf-dragon', 'baby-dragon'] as Look[], decoys: ['cloud', 'rock', 'bush', 'butterfly', 'kite'] as Look[], nDragons: 3, nDecoys: 3, goal: 3, speedMs: 7000, film: 6, blur: false, numbers: false };
  if (band === 'builders') return { band: 'builders' as const, dragons: ['sky-dragon', 'red-dragon', 'leaf-dragon', 'stone-dragon', 'baby-dragon', 'far-dragon'] as Look[], decoys: ['bat', 'eagle', 'lizard', 'dragonfly', 'crocodile', 'dinosaur', 'butterfly', 'kite'] as Look[], nDragons: 6, nDecoys: 6, goal: 5, speedMs: 4200, film: 9, blur: true, numbers: true };
  return { band: 'explorers' as const, dragons: ['sky-dragon', 'red-dragon', 'leaf-dragon', 'stone-dragon', 'baby-dragon'] as Look[], decoys: ['butterfly', 'bat', 'eagle', 'lizard', 'bush', 'rock', 'kite'] as Look[], nDragons: 5, nDecoys: 4, goal: 4, speedMs: 5200, film: 7, blur: false, numbers: false };
}
const shuffled = <T,>(list: readonly T[], random: () => number) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const a = out[i] as T; out[i] = out[j] as T; out[j] = a; } return out; };
/** Picks `n` looks, putting looks the child did not meet last flight first, and repeating only when the age pool is smaller than `n`. */
function pick(pool: Look[], n: number, last: readonly Look[], random: () => number): Look[] {
  const mixed = shuffled(pool, random), fresh = mixed.filter((l) => !last.includes(l)), seen = mixed.filter((l) => last.includes(l));
  const order = [...fresh, ...seen], out: Look[] = [];
  for (let i = 0; out.length < n; i++) out.push(order[i % order.length] as Look);
  return out;
}
/** A fresh flight for this age; `last` is the previous flight's looks so new kinds of sighting come first. */
export function makeFlight(band?: string, last: readonly Look[] = [], random: () => number = Math.random): Sighting[] {
  const r = dragonRules(band);
  const looks = shuffled([...pick(r.dragons, r.nDragons, last, random), ...pick(r.decoys, r.nDecoys, last, random)], random);
  return looks.map((look, i) => ({ ...lookInfo(look), id: `${i}-${look}`, lane: Math.floor(random() * 3) }));
}
export type CameraGuess = { dragon: boolean; sure: number; score: number; reasons: { clue: Clue; weight: number }[] };
/** The camera adds up its points for every clue it spots. Above zero means “dragon”. */
export function cameraGuess(look: Look, weights: Weights): CameraGuess {
  const clues = lookInfo(look).clues;
  const score = clues.reduce((n, c) => n + weights[c], BIAS);
  const reasons = clues.map((clue) => ({ clue, weight: weights[clue] })).filter((x) => x.weight !== 0).sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  return { dragon: score > 0, score, sure: Math.max(55, Math.min(95, 50 + Math.abs(score) * 12 + (score === 0 ? 5 : 0))), reasons };
}
/**
 * A checked answer that proves the camera wrong moves every clue it spotted one step: up for a missed
 * dragon, down for a false alarm. A checked answer the camera already agreed with changes nothing.
 */
export function teachCamera(weights: Weights, look: Look, dragon: boolean): Weights {
  if (lookInfo(look).dragon !== dragon || cameraGuess(look, weights).dragon === dragon) return weights;
  const next = { ...weights };
  for (const clue of lookInfo(look).clues) next[clue] += dragon ? 1 : -1;
  return next;
}
export function checkPhoto(sighting: Pick<Sighting, 'dragon'>, answer: boolean) { return sighting.dragon === answer; }
export const sureWord = (sure: number) => sure >= 80 ? 'Very sure' : sure >= 65 ? 'Pretty sure' : 'Not very sure';
/** Why the camera said what it said, in the child's words. */
export function cameraWhy(look: Look, weights: Weights): string {
  const g = cameraGuess(look, weights), pro = g.reasons.filter((r) => r.weight > 0).map((r) => r.clue), con = g.reasons.filter((r) => r.weight < 0).map((r) => r.clue);
  const list = (x: string[]) => x.length > 1 ? `${x.slice(0, -1).join(', ')} and ${x.at(-1)}` : x[0] ?? '';
  if (g.dragon) return `I spotted ${list(pro)}. To me, ${pro.length === 1 ? 'that means' : 'those mean'} dragon${con.length ? `, even with ${list(con)}` : ''}.`;
  if (con.length) return `I spotted ${list(con)}. To me, ${con.length === 1 ? 'that means' : 'those mean'} not a dragon${pro.length ? `, even with ${list(pro)}` : ''}.`;
  return pro.length ? `I spotted ${list(pro)}, but that is not enough for me to say dragon.` : 'I spotted nothing that means dragon to me.';
}
/** Which clues a correction moved, e.g. “wings count less” — taken from the real change in points. */
export function weightChanges(before: Weights, after: Weights): string[] {
  return CLUES.filter((c) => after[c] !== before[c]).sort((a, b) => Math.abs(after[b] - before[b]) - Math.abs(after[a] - before[a])).map((c) => `${c} ${after[c] > before[c] ? 'count more' : 'count less'}`.replace(/^(fur|stone) count/, '$1 counts'));
}
export type FlightPhoto = { sighting: Sighting; answer: boolean; correct: boolean; camera: boolean };
export type FlightSummary = { checked: number; right: number; cameraRight: number; corrections: number; fooled: number; passedDragons: number; passedOnNo: number };
/** Counts built only from what happened: checked photos, who was right, and dragons that flew past. */
export function flightSummary(photos: FlightPhoto[], passed: { sighting: Sighting; camera: boolean }[]): FlightSummary {
  const right = photos.filter((p) => p.correct);
  return {
    checked: photos.length, right: right.length, cameraRight: photos.filter((p) => p.camera === p.sighting.dragon).length,
    corrections: right.filter((p) => p.camera !== p.sighting.dragon).length, fooled: photos.filter((p) => !p.correct && p.camera === p.answer).length,
    passedDragons: passed.filter((p) => p.sighting.dragon).length, passedOnNo: passed.filter((p) => p.sighting.dragon && !p.camera).length,
  };
}
