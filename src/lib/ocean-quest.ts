// Ocean Quest: steer a submarine while Bugley's sonar (a tiny practice "AI" made of
// simple rules, not a real AI model) labels what's ahead. In murky water the thing is
// hidden, the sonar is sometimes unsure, and unsure guesses are sometimes wrong.
// Decision: trust a sure guess, shine one of a few lights on an unsure one.
import { seeded } from './manor-cases';
type Rng = () => number;

export type Kind = 'treasure' | 'danger';
export type Thing = { id: string; emoji: string; name: string; kind: Kind };
export const THINGS: Thing[] = [
  { id: 'pearl', emoji: '🦪', name: 'pearl', kind: 'treasure' },
  { id: 'shell', emoji: '🐚', name: 'shell', kind: 'treasure' },
  { id: 'coin', emoji: '🪙', name: 'gold coin', kind: 'treasure' },
  { id: 'gem', emoji: '💎', name: 'gem', kind: 'treasure' },
  { id: 'star', emoji: '⭐', name: 'sea star', kind: 'treasure' },
  { id: 'jelly', emoji: '🪼', name: 'jellyfish', kind: 'danger' },
  { id: 'puffer', emoji: '🐡', name: 'pufferfish', kind: 'danger' },
  { id: 'squid', emoji: '🦑', name: 'inky squid', kind: 'danger' },
];

export type Dive = { key: string; name: string; emoji: string; murk: number; blurb: string };
export const DIVES: Dive[] = [
  { key: 'shallows', name: 'Sunny Shallows', emoji: '☀️', murk: 0, blurb: 'Clear water. The sonar sees well.' },
  { key: 'kelp', name: 'Kelp Forest', emoji: '🌿', murk: 0.2, blurb: 'Wavy kelp. The sonar gets a little confused.' },
  { key: 'deep', name: 'Midnight Deep', emoji: '🌙', murk: 0.4, blurb: 'So dark! Watch the sonar’s sure-meter.' },
];

export const LANES = 3;
export const DIVE_ITEMS = 12;
export type Sonar = { label: Kind; pct: number; right: boolean };
export type Wave = { thing: Thing; lane: number; sonar: Sonar };

const other = (k: Kind): Kind => (k === 'treasure' ? 'danger' : 'treasure');
/**
 * Sonar guess. Clear pings are sure and always right. Murky water makes some pings
 * fuzzy (40–65% sure); a fuzzy ping is right about as often as its sure-meter says,
 * so every wrong guess comes with a low sure-meter, and lower numbers are wrong more often.
 */
export function sonarRead(thing: Thing, murk: number, r: Rng): Sonar {
  if (murk > 0 && r() < 0.1 + murk * 1.5) {
    const pct = 40 + Math.floor(r() * 26), right = r() < pct / 100;
    return { label: right ? thing.kind : other(thing.kind), pct, right };
  }
  return { label: thing.kind, pct: (murk > 0 ? 76 : 90) + Math.floor(r() * (murk > 0 ? 19 : 9)), right: true };
}

export function makeDive(dive: Dive, r: Rng = Math.random, count = DIVE_ITEMS): Wave[] {
  const waves: Wave[] = Array.from({ length: count }, () => {
    const thing = THINGS[Math.floor(r() * THINGS.length)]!;
    return { thing, lane: Math.floor(r() * LANES), sonar: sonarRead(thing, dive.murk, r) };
  });
  if (dive.murk > 0) {
    // Every murky dive has at least one wrong guess to catch and one unsure guess that is right,
    // so "unsure" never simply means "do the opposite".
    const fix = (at: number, right: boolean, pct: number) => { const w = waves[at % count]!; w.sonar = { label: right ? w.thing.kind : other(w.thing.kind), pct, right }; };
    if (!waves.some((w) => !w.sonar.right)) fix(Math.floor(count / 2), false, 46);
    if (!waves.some((w) => w.sonar.right && w.sonar.pct < SURE)) { const at = waves.findIndex((w) => w.sonar.right && w !== waves[Math.floor(count / 2) % count]); fix(at < 0 ? 0 : at, true, 62); }
  }
  return waves;
}

export const SURE = 70;
export function oceanStars(treasure: number, totalTreasure: number, hearts: number): 0 | 1 | 2 | 3 {
  if (hearts <= 0) return 0;
  const share = totalTreasure ? treasure / totalTreasure : 1;
  return share >= 0.75 && hearts >= 3 ? 3 : share >= 0.5 ? 2 : 1;
}

// ---------- age-band play rules ----------
export type Meter = 'words' | 'hint' | 'number';
export type OceanRules = { ms: number; items: number; lamps: number; meter: Meter };
/** Sprouts: slower, shorter, plenty of light, "Sure / Not sure" words. Explorers: numbers with a 🤔 hint.
 *  Builders: numbers only and fewer lights than unsure guesses, so they must choose which to check. */
export function oceanRules(band: string, dive: Dive): OceanRules {
  const murky = dive.murk > 0;
  if (band === 'sprouts') return { ms: murky ? 5200 : 3800, items: 8, lamps: murky ? 5 : 0, meter: 'words' };
  if (band === 'builders') return { ms: murky ? 3400 : 2500, items: 12, lamps: murky ? 2 : 0, meter: 'number' };
  return { ms: murky ? 4200 : 3000, items: 12, lamps: murky ? 3 : 0, meter: 'hint' };
}

// ---------- what the child decided, and what to try next ----------
/** One finished wave. good = grabbed a treasure or dodged a danger. */
export type Choice = { thing: Thing; sonar: Sonar; lit: boolean; good: boolean };
export type Lesson = { title: string; body: string };
/** Feedback built only from what happened in this dive. */
export function diveLesson(choices: Choice[], lampsLeft: number): Lesson {
  const unsure = choices.filter((c) => c.sonar.pct < SURE);
  if (!unsure.length) return { title: 'Clear water, sure sonar.', body: 'My sonar could see well, so it was sure and it was right. Dive deeper to find out what happens when it can’t see well!' };
  const fooled = unsure.filter((c) => !c.lit && !c.good).length, wasted = choices.filter((c) => c.lit && c.sonar.pct >= SURE).length;
  const times = (n: number) => (n === 1 ? 'once' : `${n} times`);
  if (fooled && lampsLeft > 0) return { title: 'Not sure? Look first!', body: `My sonar wasn’t sure and it tricked you ${times(fooled)}, and you still had light left. Next dive, shine your light when my sure-meter is low.` };
  if (wasted) return { title: 'Save your light.', body: `You used your light ${times(wasted)} when my sonar was already sure. Keep it for the guesses I’m not sure about!` };
  if (fooled) return { title: 'Check the lowest ones first.', body: `You ran out of light and an unsure guess tricked you ${times(fooled)}. With only a few lights, check the guesses with the lowest sure-meter first.` };
  return { title: 'Great teamwork!', body: 'You trusted my sonar when it was sure and looked for yourself when it wasn’t. That’s a smart way to use a guessing machine!' };
}
export { seeded };
