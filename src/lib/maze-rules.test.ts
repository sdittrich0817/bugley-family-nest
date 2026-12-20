import { describe, expect, it } from 'vitest';
import { BUGLEY_RULES, MAZE_ROUND_MS, RACE_TRACKS, RULE_LEVELS, addWay, explainStop, mazeLevels, mazeRules, mazeTakeaway, poseAt, ruleChecks, runLevel, runRules, rulesStars, sees, type Rule } from './maze-rules';

describe('rocket rules', () => {
  it('every world is solvable with its reference rules for 3 stars', () => {
    for (const l of RULE_LEVELS) { const r = runRules(l.grid, l.reference); expect(r.result, l.name).toBe('portal'); expect(rulesStars(l, r, l.reference.length), l.name).toBe(3); }
  });
  it('a dead end with no matching rule stops the rocket', () => {
    expect(runRules(RULE_LEVELS[3]!.grid, [{ if: 'ahead', then: 'forward' }]).result).toBe('stuck');
  });
  it('rules that bounce back and forth are caught as a loop', () => {
    expect(runRules(RULE_LEVELS[3]!.grid, [{ if: 'ahead', then: 'forward' }, { if: 'always', then: 'back' }]).result).toBe('loop');
  });
  it('going forward into a wall is a bonk', () => {
    expect(runRules(RULE_LEVELS[1]!.grid, [{ if: 'always', then: 'forward' }]).result).toBe('bonk');
  });
  it('world 1 needs only one rule; extra worlds cap rules at 4', () => {
    expect(RULE_LEVELS[0]!.maxRules).toBe(1);
    expect(Math.max(...RULE_LEVELS.map((l) => l.maxRules))).toBe(4);
  });
  it('three race tracks exist and Bugley can be beaten on each', () => {
    expect(RACE_TRACKS).toHaveLength(3);
    for (const t of RACE_TRACKS) expect(runRules(t, BUGLEY_RULES).result).toBe('portal');
  });
});

const GO: Rule = { if: 'ahead', then: 'forward' }, R: Rule = { if: 'right', then: 'right' }, L: Rule = { if: 'left', then: 'left' }, BACK: Rule = { if: 'always', then: 'back' };
describe('Cosmic Maze by age', () => {
  it('every band has the same six worlds, each solvable for 3 stars with its reference rules', () => {
    for (const band of ['sprouts', 'explorers', 'builders'] as const) {
      const levels = mazeLevels(band);
      expect(levels.map((l) => l.name)).toEqual(RULE_LEVELS.map((l) => l.name));
      for (const l of levels) { const r = runLevel(l, l.reference); expect(r.result, `${band} ${l.name}`).toBe('portal'); expect(rulesStars(l, r, l.reference.length), `${band} ${l.name}`).toBe(3); expect(l.reference.length).toBeLessThanOrEqual(l.maxRules); }
    }
  });
  it('Sprouts get picture rules only: no “otherwise” rule, no reordering, no turn switch, no race', () => {
    const r = mazeRules('sprouts');
    expect(r).toMatchObject({ conds: ['ahead', 'right', 'left'], reorder: false, turnSwitch: false, race: false, pictures: true, ways: false });
    expect(mazeRules('sprouts').stepMs).toBeGreaterThan(mazeRules('explorers').stepMs);
    expect(mazeRules('explorers').stepMs).toBeGreaterThan(mazeRules('builders').stepMs);
  });
  it('Sprout paths never fork, so rule order cannot matter and no dead-end rule is needed', () => {
    for (const l of mazeLevels('sprouts')) {
      const run = runLevel(l, l.reference);
      for (let t = 0; t < run.steps.length; t++) { const p = poseAt(l.grid, run, t); expect((['ahead', 'right', 'left'] as const).filter((c) => sees(l.grid, p, c)), `${l.name} step ${t}`).toHaveLength(1); }
      expect(runLevel(l, [...l.reference].reverse()).result).toBe('portal');
      expect(l.reference.some((r) => r.if === 'always')).toBe(false);
    }
  });
  it('Builders meet fuel limits where one wall-hugging plan works and the other runs dry, and the winner swaps', () => {
    const [, , , , five, six] = mazeLevels('builders');
    expect(five!.fuel).toBeGreaterThan(0); expect(six!.fuel).toBeGreaterThan(0);
    const RIGHT = [R, GO, L, BACK];
    expect(runLevel(five!, BUGLEY_RULES).result).toBe('portal'); expect(runLevel(five!, RIGHT).result).toBe('tired');
    expect(runLevel(six!, RIGHT).result).toBe('portal'); expect(runLevel(six!, BUGLEY_RULES).result).toBe('tired');
    expect(mazeLevels('explorers').some((l) => l.fuel)).toBe(false);
  });
  it('one visit is four minutes', () => { expect(MAZE_ROUND_MS).toBe(240_000); });
});
describe('Cosmic Maze debugging', () => {
  const bend = mazeLevels('sprouts')[1]!;
  it('a stuck rocket reports where it stopped, what it could see and which rule is missing', () => {
    const run = runLevel(bend, [GO]), stop = explainStop(bend, [GO], run)!;
    expect(stop.kind).toBe('stuck'); expect(stop.pose).toEqual(poseAt(bend.grid, run, run.steps.length));
    expect(stop.sight).toEqual({ ahead: false, right: true, left: false }); expect(stop.missing).toBe('right');
    expect(ruleChecks(bend.grid, [GO], stop.pose)).toEqual(['skip']);
  });
  it('a dead end with no fitting rule asks for the “otherwise” rule', () => {
    const l = RULE_LEVELS[3]!, rules = [GO, R, L], stop = explainStop(l, rules, runLevel(l, rules))!;
    expect(stop.kind).toBe('stuck'); expect(stop.missing).toBe('always'); expect(stop.sight).toEqual({ ahead: false, right: false, left: false });
  });
  it('a bonk names the rule that sent the rocket into a wall and the spot it was standing on', () => {
    const rules: Rule[] = [GO, { if: 'right', then: 'left' }], run = runLevel(bend, rules), stop = explainStop(bend, rules, run)!;
    expect(stop.kind).toBe('bonk'); expect(stop.rule).toBe(1); expect(stop.line).toContain('Rule 2'); expect(stop.pose.at).toBe(run.steps.at(-1)!.at);
  });
  it('loops and empty fuel tanks are explained, and a finished run needs no explanation', () => {
    const l = RULE_LEVELS[3]!;
    expect(explainStop(l, [GO, BACK], runLevel(l, [GO, BACK]))!.kind).toBe('loop');
    const fuel = mazeLevels('builders')[4]!, slow = [R, GO, L, BACK], stop = explainStop(fuel, slow, runLevel(fuel, slow))!;
    expect(stop.kind).toBe('tired'); expect(stop.line).toContain(`${fuel.fuel} steps`);
    expect(explainStop(bend, bend.reference, runLevel(bend, bend.reference))).toBeNull();
  });
  it('the rocket reads its list from the top: skipped, fired, never read', () => {
    const l = RULE_LEVELS[2]!, rules = [L, GO, R];
    expect(ruleChecks(l.grid, rules, { at: l.grid.start, dir: 'E' })).toEqual(['skip', 'fire', 'unread']);
  });
});
describe('Cosmic Maze ways and finish note', () => {
  const l = RULE_LEVELS[4]!, RIGHT = [R, GO, L, BACK];
  it('two different winning rule sets are two ways; the same rules again are not', () => {
    let ways = addWay([], RIGHT, runLevel(l, RIGHT));
    ways = addWay(ways, RIGHT, runLevel(l, RIGHT)); expect(ways).toHaveLength(1);
    ways = addWay(ways, BUGLEY_RULES, runLevel(l, BUGLEY_RULES)); expect(ways).toHaveLength(2);
    expect(ways[0]!.steps).not.toBe(ways[1]!.steps);
    expect(addWay(ways, [GO], runLevel(l, [GO]))).toHaveLength(2);
  });
  it('the finish note claims a fix or a portal only when the visit recorded one', () => {
    expect(mazeTakeaway({ runs: 0, solved: 0, fixes: 0, ways: 0 }).body).not.toMatch(/debugging|portal reached/i);
    expect(mazeTakeaway({ runs: 3, solved: 0, fixes: 0, ways: 0 }).title).toBe('Not at the portal yet.');
    expect(mazeTakeaway({ runs: 1, solved: 1, fixes: 0, ways: 1 }).body).not.toContain('debugging');
    const fixed = mazeTakeaway({ runs: 4, solved: 2, fixes: 1, ways: 3 });
    expect(fixed.title).toBe('2 portals reached!'); expect(fixed.body).toContain('Once your rules stopped short'); expect(fixed.body).toContain('more than one set of rules');
    expect(fixed.body).toContain('never guesses');
  });
});
