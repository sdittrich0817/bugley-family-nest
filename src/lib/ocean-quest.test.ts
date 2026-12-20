import { describe, expect, it } from 'vitest';
import { DIVES, DIVE_ITEMS, makeDive, oceanStars, seeded, sonarRead, SURE, THINGS } from './ocean-quest';

describe('ocean quest', () => {
  it('clear water sonar is always right and sure', () => {
    const r = seeded(1);
    for (const t of THINGS) for (let i = 0; i < 20; i++) { const s = sonarRead(t, 0, r); expect(s.right).toBe(true); expect(s.pct).toBeGreaterThanOrEqual(SURE); }
  });
  it('wrong sonar guesses always show a low sure-meter', () => {
    const r = seeded(2);
    for (let i = 0; i < 200; i++) { const s = sonarRead(THINGS[i % THINGS.length]!, 0.4, r); if (!s.right) expect(s.pct).toBeLessThan(SURE); }
  });
  it('murky dives always include a mistake to catch', () => {
    for (let seed = 0; seed < 30; seed++) for (const d of DIVES.slice(1)) {
      const w = makeDive(d, seeded(seed)); expect(w).toHaveLength(DIVE_ITEMS); expect(w.some((x) => !x.sonar.right)).toBe(true);
    }
  });
  it('stars', () => { expect(oceanStars(5, 5, 0)).toBe(0); expect(oceanStars(4, 5, 3)).toBe(3); expect(oceanStars(3, 5, 1)).toBe(2); expect(oceanStars(1, 5, 2)).toBe(1); });
});

import { diveLesson, oceanRules, type Choice } from './ocean-quest';
describe('ocean quest decisions', () => {
  const pearl = THINGS[0]!, jelly = THINGS[5]!;
  const c = (pct: number, right: boolean, lit: boolean, good: boolean): Choice => ({ thing: right ? pearl : jelly, sonar: { label: 'treasure', pct, right }, lit, good });
  it('an unsure guess is sometimes right, so unsure never just means the opposite', () => {
    for (let seed = 0; seed < 30; seed++) for (const d of DIVES.slice(1)) for (const n of [8, 12])
      expect(makeDive(d, seeded(seed), n).some((w) => w.sonar.right && w.sonar.pct < SURE)).toBe(true);
  });
  it('lower sure-meters are wrong more often than higher ones', () => {
    const r = seeded(7); let low = [0, 0], high = [0, 0];
    for (let i = 0; i < 4000; i++) { const s = sonarRead(THINGS[i % THINGS.length]!, 0.4, r); if (s.pct >= SURE) continue; const b = s.pct < 52 ? low : high; b[0]! += 1; if (!s.right) b[1]! += 1; }
    expect(low[1]! / low[0]!).toBeGreaterThan(high[1]! / high[0]!);
  });
  it('younger players get slower water, shorter dives and more light', () => {
    const deep = DIVES[2]!, s = oceanRules('sprouts', deep), e = oceanRules('explorers', deep), b = oceanRules('builders', deep);
    expect(s.ms).toBeGreaterThan(e.ms); expect(e.ms).toBeGreaterThan(b.ms);
    expect(s.lamps).toBeGreaterThan(e.lamps); expect(e.lamps).toBeGreaterThan(b.lamps);
    expect(s.items).toBeLessThan(e.items); expect([s.meter, e.meter, b.meter]).toEqual(['words', 'hint', 'number']);
    expect(oceanRules('explorers', DIVES[0]!).lamps).toBe(0);
    for (const band of ['sprouts', 'explorers', 'builders']) for (const d of DIVES) { const x = oceanRules(band, d); expect(x.ms * x.items).toBeLessThan(240_000); }
  });
  it('feedback only claims what the dive recorded', () => {
    expect(diveLesson([c(95, true, false, true)], 0).title).toBe('Clear water, sure sonar.');
    expect(diveLesson([c(45, false, false, false), c(90, true, false, true)], 2).title).toBe('Not sure? Look first!');
    expect(diveLesson([c(45, false, true, true), c(90, true, true, true)], 0).title).toBe('Save your light.');
    expect(diveLesson([c(45, false, false, false), c(60, true, true, true)], 0).title).toBe('Check the lowest ones first.');
    expect(diveLesson([c(45, false, true, true), c(62, true, false, true), c(90, true, false, true)], 1).title).toBe('Great teamwork!');
  });
});
