import { describe, expect, it } from 'vitest';
import { makeMeadow, meadowDiffers, meadowGuess, meadowMatch, meadowNoticed, meadowRules, MEADOW_ROUND_MS, ruleLine, teachMeadow, type MeadowCard, type MeadowItem, type MeadowLearning } from './memory-meadow';
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const card = (color: MeadowItem['color'], kind: MeadowItem['kind'], size: MeadowItem['size'] = 'big', n = 0): MeadowCard => ({ key: `${size}-${color}-${kind}-${n}`, item: { id: `${size}-${color}-${kind}`, name: `${color} ${kind}`, color, kind, size } });
describe('Memory Meadow ages', () => {
  it('gives Sprouts 3 pairs, Explorers 4 and Builders 6', () => { expect(meadowRules('sprouts').pairs).toBe(3); expect(meadowRules('explorers').pairs).toBe(4); expect(meadowRules('builders').pairs).toBe(6); expect(meadowRules(undefined).pairs).toBe(4); });
  it('deals every bug exactly twice, for every seed', () => {
    for (const band of ['sprouts', 'explorers', 'builders']) for (let seed = 1; seed <= 100; seed++) {
      const round = makeMeadow(band, seeded(seed));
      expect(round.cards).toHaveLength(meadowRules(band).pairs * 2);
      expect(new Set(round.cards.map((c) => c.key)).size).toBe(round.cards.length);
      const ids = [...new Set(round.cards.map((c) => c.item.id))];
      expect(ids).toHaveLength(round.pairs);
      for (const id of ids) expect(round.cards.filter((c) => c.item.id === id)).toHaveLength(2);
    }
  });
  it('Sprouts bugs differ only by color and kind, never by size', () => {
    for (let seed = 1; seed <= 50; seed++) { const r = makeMeadow('sprouts', seeded(seed)); expect(r.glance).toBe('color'); expect(r.cards.every((c) => c.item.size === 'big' && !/Big|Small/.test(c.item.name))).toBe(true); expect(new Set(r.cards.map((c) => c.item.kind)).size).toBe(3); }
  });
  it('Sprouts always have exactly two look-alikes of one color; Explorers three that need two details', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = makeMeadow('sprouts', seeded(seed)), counts = (r: typeof s) => Object.values(Object.groupBy([...new Set(r.cards.map((c) => c.item))], (i) => i.color)).map((g) => g?.length ?? 0).sort();
      expect(counts(s)).toEqual([1, 2]);
      const e = makeMeadow('explorers', seeded(seed));
      expect(counts(e)).toEqual([1, 3]);
      expect(e.cards.some((c) => c.item.size === 'small')).toBe(true);
    }
  });
  it('Builders get look-alikes with competing features, and Bugley’s first glance changes between rounds', () => {
    const glances = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const r = makeMeadow('builders', seeded(seed)); glances.add(r.glance);
      const items = [...new Set(r.cards.map((c) => c.item))];
      expect(Math.max(...Object.values(Object.groupBy(items, (i) => i.color)).map((g) => g?.length ?? 0))).toBe(3);
      expect(Math.max(...Object.values(Object.groupBy(items, (i) => i.kind)).map((g) => g?.length ?? 0))).toBe(3);
    }
    expect([...glances].sort()).toEqual(['color', 'kind']);
  });
  it('rounds are not the same bugs every time', () => {
    for (const band of ['sprouts', 'explorers', 'builders']) { const sets = new Set<string>(); for (let seed = 1; seed <= 60; seed++) sets.add([...new Set(makeMeadow(band, seeded(seed)).cards.map((c) => c.item.id))].sort().join('|')); expect(sets.size).toBeGreaterThan(15); }
  });
  it('bounds a round to four minutes, strictly under five', () => { expect(MEADOW_ROUND_MS).toBe(240_000); });
});
describe('Memory Meadow learning', () => {
  const butterfly = card('blue', 'butterfly'), dragon = card('blue', 'dragonfly'), twin = card('blue', 'dragonfly', 'big', 1), bee = card('gold', 'bee');
  it('at first only sees color, so two blue bugs look the same to Bugley', () => {
    const g = meadowGuess(dragon, [butterfly, twin, bee], 'color', []);
    expect(g?.noticed).toEqual(['color']); expect(g?.tied).toBe(2); expect(g?.card.item.color).toBe('blue');
  });
  it('a checked pair that proved him wrong teaches one detail, used straight away', () => {
    const wrong = { card: butterfly, noticed: ['color' as const], tied: 2 };
    const { learned, rule } = teachMeadow([], dragon, twin, wrong, 'color');
    expect(rule).toEqual({ feature: 'color', value: 'blue', look: 'kind' });
    const g = meadowGuess(dragon, [butterfly, twin, bee], 'color', learned);
    expect(g?.card.key).toBe(twin.key); expect(g?.tied).toBe(1); expect(g?.noticed).toEqual(['color', 'kind']);
    expect(ruleLine(rule!)).toBe('Blue bugs: also look at kind of bug');
  });
  it('the lesson is only about bugs like the one taught', () => {
    const learned: MeadowLearning = [{ feature: 'color', value: 'blue', look: 'kind' }];
    expect(meadowNoticed(bee.item, 'color', learned)).toEqual(['color']);
    expect(meadowNoticed(butterfly.item, 'color', learned)).toEqual(['color', 'kind']);
  });
  it('learns nothing from a wrong pair, a right guess or a lucky guess', () => {
    expect(teachMeadow([], dragon, butterfly, { card: butterfly, noticed: ['color'], tied: 2 }, 'color').learned).toEqual([]);
    expect(teachMeadow([], dragon, twin, { card: twin, noticed: ['color'], tied: 2 }, 'color').learned).toEqual([]);
    expect(teachMeadow([], dragon, twin, undefined, 'color').learned).toEqual([]);
    expect(meadowMatch(dragon, dragon)).toBe(false);
  });
  it('needs a second lesson for look-alikes that differ only by size', () => {
    const big = card('pink', 'bee'), small = card('pink', 'bee', 'small'), smallTwin = card('pink', 'bee', 'small', 1), lady = card('pink', 'ladybug');
    let learned = teachMeadow([], small, smallTwin, { card: lady, noticed: ['color'], tied: 3 }, 'color').learned;
    expect(learned).toEqual([{ feature: 'color', value: 'pink', look: 'kind' }]);
    const again = meadowGuess(small, [big, smallTwin, lady], 'color', learned);
    expect(again?.tied).toBe(2);
    learned = teachMeadow(learned, small, smallTwin, { card: big, noticed: again!.noticed, tied: 2 }, 'color').learned;
    expect(meadowGuess(small, [big, smallTwin, lady], 'color', learned)?.card.key).toBe(smallTwin.key);
  });
  it('when kind is the first glance, same-kind bugs of different colors fool him until taught', () => {
    const pink = card('pink', 'bee'), gold = card('gold', 'bee'), goldTwin = card('gold', 'bee', 'big', 1);
    expect(meadowGuess(gold, [pink, goldTwin], 'kind', [])?.tied).toBe(2);
    const { learned } = teachMeadow([], gold, goldTwin, { card: pink, noticed: ['kind'], tied: 2 }, 'kind');
    expect(learned).toEqual([{ feature: 'kind', value: 'bee', look: 'color' }]);
    expect(meadowGuess(gold, [pink, goldTwin], 'kind', learned)?.card.key).toBe(goldTwin.key);
    expect(ruleLine(learned[0]!)).toBe('Bees: also look at color');
  });
  it('names how two bugs differ', () => { expect(meadowDiffers(butterfly.item, dragon.item)).toEqual(['kind']); expect(meadowDiffers(card('pink', 'bee').item, card('gold', 'bee', 'small').item)).toEqual(['color', 'size']); });
  it('a whole round always ends with Bugley able to tell every pair apart only if he was taught', () => {
    for (const band of ['sprouts', 'explorers', 'builders']) for (let seed = 1; seed <= 40; seed++) {
      const round = makeMeadow(band, seeded(seed)); let learned: MeadowLearning = [], wrong = 0;
      for (let pass = 0; pass < 3; pass++) for (const first of round.cards) {
        const others = round.cards.filter((c) => c.key !== first.key), twin = others.find((c) => meadowMatch(first, c))!;
        const g = meadowGuess(first, others, round.glance, learned);
        if (g?.card.item.id !== twin.item.id) wrong++;
        learned = teachMeadow(learned, first, twin, g, round.glance).learned;
      }
      for (const first of round.cards) { const others = round.cards.filter((c) => c.key !== first.key); expect(meadowGuess(first, others, round.glance, learned)?.card.item.id).toBe(first.item.id); }
      expect(learned.length).toBeLessThanOrEqual(wrong);
    }
  });
});
