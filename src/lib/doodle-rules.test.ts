import { describe, it, expect } from 'vitest';
import { doodlePoints, doodleTarget, DOODLE_TURNS, DOODLES } from './play';
import { DOODLE_BANK, doodleEmoji, drawDoodleWords, isDoodleWord, savedDoodleWords } from './doodle-words';
const BANDS = ['sprouts', 'explorers', 'builders'] as const;
/** Small repeatable number source so every seed gives the same draw. */
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
describe('Doodle Duel rules', () => {
  it('first-try guess scores 3, later guesses 2', () => { expect(doodlePoints(1)).toBe(3); expect(doodlePoints(2)).toBe(2); });
  it('keeps three drawing turns', () => { expect(DOODLE_TURNS).toBe(3); });
  it('uses the round’s saved words, turn by turn', () => {
    const state = { turn: 0, doodleWords: ['owl', 'pizza', 'tent'] };
    expect([0, 1, 2].map((turn) => doodleTarget({ ...state, turn }))).toEqual(['owl', 'pizza', 'tent']);
  });
  it('falls back to the old list for older rounds and for anything that is not three different bank words', () => {
    const legacy = [0, 1, 2].map((turn) => doodleTarget({ turn }));
    expect(legacy).toEqual(DOODLES.slice(0, 3));
    for (const bad of [['owl', 'pizza'], ['owl', 'owl', 'tent'], ['owl', 'pizza', 'my address'], 'owl', null, [1, 2, 3]]) expect(doodleTarget({ turn: 0, doodleWords: bad })).toBe('sun');
  });
});
describe('Doodle Duel word bank', () => {
  it('has a varied bank for every age, with a picture for every word and no word in two ages', () => {
    const all = BANDS.flatMap((b) => DOODLE_BANK[b].map((d) => d.word));
    expect(new Set(all).size).toBe(all.length);
    for (const band of BANDS) {
      expect(DOODLE_BANK[band].length).toBeGreaterThanOrEqual(24);
      expect(new Set(DOODLE_BANK[band].map((d) => d.kind)).size).toBeGreaterThanOrEqual(5);
      for (const d of DOODLE_BANK[band]) { expect(d.word).toMatch(/^[a-z]+( [a-z]+){0,2}$/); expect(d.emoji).not.toBe('✏️'); expect(doodleEmoji(d.word)).toBe(d.emoji); }
    }
  });
  it('keeps the youngest words short and simple', () => { for (const d of DOODLE_BANK.sprouts) expect(d.word.length).toBeLessThanOrEqual(7); });
  it('draws three different words of different kinds, from the child’s own age bank, for every seed', () => {
    for (const band of BANDS) for (let seed = 1; seed <= 200; seed++) {
      const words = drawDoodleWords(band, [], seeded(seed));
      expect(new Set(words).size).toBe(3);
      const kinds = words.map((x) => DOODLE_BANK[band].find((d) => d.word === x)?.kind);
      expect(kinds.every(Boolean)).toBe(true);
      expect(new Set(kinds).size).toBe(3);
      expect(savedDoodleWords(words, 3)).toEqual(words);
    }
  });
  it('gives many different rounds instead of one fixed set', () => {
    for (const band of BANDS) {
      const rounds = new Set<string>(), words = new Set<string>();
      for (let seed = 1; seed <= 200; seed++) { const r = drawDoodleWords(band, [], seeded(seed)); rounds.add(r.join('|')); r.forEach((x) => words.add(x)); }
      expect(rounds.size).toBeGreaterThan(100);
      expect(words.size).toBe(DOODLE_BANK[band].length);
    }
  });
  it('skips the child’s recent words while fresh ones are left', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const first = drawDoodleWords('explorers', [], seeded(seed));
      const second = drawDoodleWords('explorers', first, seeded(seed));
      expect(second.some((x) => first.includes(x))).toBe(false);
    }
    const everything = DOODLE_BANK.sprouts.map((d) => d.word);
    expect(drawDoodleWords('sprouts', everything, seeded(3))).toHaveLength(3);
  });
  it('recognises only bank words', () => { expect(isDoodleWord('telescope')).toBe(true); expect(isDoodleWord('Telescope')).toBe(false); expect(isDoodleWord('my name')).toBe(false); expect(isDoodleWord(7)).toBe(false); });
});
