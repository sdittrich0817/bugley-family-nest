import { describe, expect, it } from 'vitest';
import { cameraGuess, cameraWhy, checkPhoto, dragonRules, flightSummary, lookInfo, LOOKS, makeFlight, ROUND_MS, startWeights, sureWord, teachCamera, weightChanges, type Look, type Sighting } from './dragon-catch';
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const BANDS = ['sprouts', 'explorers', 'builders'];
const sight = (look: Look): Sighting => ({ ...lookInfo(look), id: look, lane: 0 });
describe('Dragon Catch ages', () => {
  it('sizes each flight for the age and keeps it well inside four minutes', () => {
    expect(dragonRules('sprouts')).toMatchObject({ nDragons: 3, nDecoys: 3, goal: 3, numbers: false, blur: false });
    expect(dragonRules('explorers')).toMatchObject({ nDragons: 5, nDecoys: 4, goal: 4 });
    expect(dragonRules('builders')).toMatchObject({ nDragons: 6, nDecoys: 6, goal: 5, numbers: true, blur: true });
    for (const band of BANDS) { const r = dragonRules(band); expect(r.goal).toBeLessThanOrEqual(r.nDragons); expect(r.film).toBeGreaterThanOrEqual(r.goal); expect((r.nDragons + r.nDecoys) * r.speedMs).toBeLessThan(ROUND_MS); }
    expect(dragonRules('sprouts').speedMs).toBeGreaterThan(dragonRules('explorers').speedMs);
    expect(dragonRules('explorers').speedMs).toBeGreaterThan(dragonRules('builders').speedMs);
  });
  it('Sprouts meet only plain decoys; older children meet near-matches that share dragon clues', () => {
    const shares = (l: Look) => lookInfo(l).clues.filter((c) => ['wings', 'tail', 'scales'].includes(c)).length;
    expect(dragonRules('sprouts').decoys.filter((l) => shares(l) >= 2)).toEqual([]);
    expect(dragonRules('explorers').decoys.filter((l) => shares(l) >= 2).length).toBeGreaterThanOrEqual(2);
    expect(dragonRules('builders').decoys.filter((l) => shares(l) >= 2).length).toBeGreaterThanOrEqual(5);
  });
  it('every flight has the right number of dragons and decoys from that age’s pool, for every seed', () => {
    for (const band of BANDS) for (let seed = 1; seed <= 100; seed++) {
      const r = dragonRules(band), deck = makeFlight(band, [], seeded(seed));
      expect(deck.filter((s) => s.dragon)).toHaveLength(r.nDragons); expect(deck.filter((s) => !s.dragon)).toHaveLength(r.nDecoys);
      expect(new Set(deck.map((s) => s.id)).size).toBe(deck.length);
      for (const s of deck) { expect([...r.dragons, ...r.decoys]).toContain(s.look); expect([0, 1, 2]).toContain(s.lane); }
    }
  });
  it('the first flight always holds camera mistakes of both kinds to catch (one kind for Sprouts)', () => {
    for (const band of BANDS) for (let seed = 1; seed <= 100; seed++) {
      const deck = makeFlight(band, [], seeded(seed)), w = startWeights();
      const wrong = deck.filter((s) => cameraGuess(s.look, w).dragon !== s.dragon);
      expect(wrong.length).toBeGreaterThanOrEqual(band === 'sprouts' ? 1 : 2);
      expect(wrong.length).toBeLessThan(deck.length);
    }
  });
  it('the next flight brings sightings that were not in the last one', () => {
    for (const band of BANDS) for (let seed = 1; seed <= 50; seed++) {
      const first = makeFlight(band, [], seeded(seed)).map((s) => s.look), second = makeFlight(band, first, seeded(seed + 7)).map((s) => s.look);
      expect(second.filter((l) => !first.includes(l)).length).toBeGreaterThanOrEqual(band === 'builders' ? 1 : 2);
    }
  });
  it('ends automatically in four minutes', () => { expect(ROUND_MS).toBe(240_000); expect(ROUND_MS).toBeLessThan(300_000); });
});
describe('Dragon Eye practice camera', () => {
  it('every look has a name, clues and a reason a child can see', () => { for (const l of LOOKS) { expect(l.name.length).toBeGreaterThan(2); expect(l.clues.length).toBeGreaterThan(0); expect(l.tell.length).toBeGreaterThan(10); } });
  it('starts by trusting wings: false alarms on winged animals, and misses dragons among leaves or stone', () => {
    const w = startWeights();
    for (const l of ['butterfly', 'bat', 'eagle', 'dragonfly'] as Look[]) expect(cameraGuess(l, w).dragon).toBe(true);
    for (const l of ['leaf-dragon', 'stone-dragon'] as Look[]) expect(cameraGuess(l, w).dragon).toBe(false);
    for (const l of ['sky-dragon', 'baby-dragon'] as Look[]) expect(cameraGuess(l, w).dragon).toBe(true);
    for (const l of ['cloud', 'rock', 'lizard', 'crocodile', 'kite'] as Look[]) expect(cameraGuess(l, w).dragon).toBe(false);
  });
  it('says why in plain words, from the clues it really counted', () => {
    expect(cameraWhy('bat', startWeights())).toBe('I spotted wings. To me, that means dragon.');
    expect(cameraWhy('leaf-dragon', startWeights())).toBe('I spotted leaves. To me, that means not a dragon, even with wings.');
    expect(cameraWhy('lizard', startWeights())).toBe('I spotted nothing that means dragon to me.');
  });
  it('a correct disagreement moves only the clues in that picture, and helps on a new look that shares them', () => {
    const w = teachCamera(startWeights(), 'leaf-dragon', true);
    expect(w).toMatchObject({ wings: 4, tail: 1, scales: 1, horns: 1, leaves: -3, fur: 0, stone: -4 });
    expect(cameraGuess('leaf-dragon', w).dragon).toBe(true);
    expect(cameraGuess('stone-dragon', w).dragon).toBe(true);
    expect(weightChanges(startWeights(), w)).toContain('scales count more');
  });
  it('does not become perfect: one fix can leave, or even cause, another mistake', () => {
    let w = teachCamera(startWeights(), 'bat', false);
    expect(cameraGuess('bat', w).dragon).toBe(false);
    expect(cameraGuess('eagle', w).dragon).toBe(true);
    expect(cameraGuess('baby-dragon', w).dragon).toBe(false);
    w = teachCamera(w, 'baby-dragon', true);
    expect(cameraGuess('baby-dragon', w).dragon).toBe(true);
    expect(cameraGuess('lizard', w).dragon).toBe(true);
    expect(weightChanges(startWeights(), teachCamera(startWeights(), 'bat', false))).toEqual(expect.arrayContaining(['wings count less', 'fur counts less']));
  });
  it('learns nothing from a wrong answer or from a picture it already had right', () => {
    const w = startWeights();
    expect(teachCamera(w, 'bat', true)).toBe(w);
    expect(teachCamera(w, 'sky-dragon', true)).toBe(w);
    expect(teachCamera(w, 'cloud', false)).toBe(w);
  });
  it('with patient checking it can sort every look, but only after many corrections', () => {
    for (const band of BANDS) {
      const r = dragonRules(band), all = [...r.dragons, ...r.decoys]; let w = startWeights(), fixes = 0, clean = false;
      for (let pass = 0; pass < 40 && !clean; pass++) { clean = true; for (const l of all) if (cameraGuess(l, w).dragon !== lookInfo(l).dragon) { clean = false; fixes++; w = teachCamera(w, l, lookInfo(l).dragon); } }
      expect(clean).toBe(true); expect(fixes).toBeGreaterThanOrEqual(band === 'sprouts' ? 2 : 4);
    }
  });
  it('checks the picture rather than accepting an incorrect answer', () => { expect(checkPhoto(sight('sky-dragon'), false)).toBe(false); expect(checkPhoto(sight('eagle'), false)).toBe(true); });
  it('sureness is words for younger children and never claims certainty', () => {
    expect(sureWord(95)).toBe('Very sure'); expect(sureWord(70)).toBe('Pretty sure'); expect(sureWord(55)).toBe('Not very sure');
    for (const l of LOOKS) { const s = cameraGuess(l.look, startWeights()).sure; expect(s).toBeGreaterThanOrEqual(55); expect(s).toBeLessThanOrEqual(95); }
  });
  it('sums up a flight only from what happened', () => {
    const photos = [
      { sighting: sight('bat'), answer: false, correct: true, camera: true },
      { sighting: sight('eagle'), answer: true, correct: false, camera: true },
      { sighting: sight('sky-dragon'), answer: true, correct: true, camera: true },
    ];
    const passed = [{ sighting: sight('leaf-dragon'), camera: false }, { sighting: sight('rock'), camera: false }];
    expect(flightSummary(photos, passed)).toEqual({ checked: 3, right: 2, cameraRight: 1, corrections: 1, fooled: 1, passedDragons: 1, passedOnNo: 1 });
    expect(flightSummary([], [])).toEqual({ checked: 0, right: 0, cameraRight: 0, corrections: 0, fooled: 0, passedDragons: 0, passedOnNo: 0 });
  });
});
