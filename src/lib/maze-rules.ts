// Cosmic Maze "Rocket Rules": the child programs the rocket with if-then rules.
// The rocket checks its rules top to bottom every step and does the first one that fits.
import { buildMaze, OPEN, STEP, type Dir } from './maze';

export type Cond = 'ahead' | 'right' | 'left' | 'always';
export type Act = 'forward' | 'right' | 'left' | 'back';
export type Rule = { if: Cond; then: Act };
export type Grid = { w: number; h: number; walls: boolean[]; start: number; portal: number; gems: number[] };
export type RulesLevel = { name: string; goal: string; tip: string; grid: Grid; maxRules: number; parRules: number; reference: Rule[]; fuel?: number };
export type MazeBand = 'sprouts' | 'explorers' | 'builders';
/** One sitting of Cosmic Maze stops after four minutes. */
export const MAZE_ROUND_MS = 240_000;

export const COND_LABEL: Record<Cond, string> = { ahead: 'path ahead', right: 'path on my right', left: 'path on my left', always: 'anything else' };
export const ACT_LABEL: Record<Act, string> = { forward: 'go forward', right: 'turn right & go', left: 'turn left & go', back: 'turn around' };

const DIRS: Dir[] = ['N', 'E', 'S', 'W'];
const turn = (d: Dir, by: number) => DIRS[(DIRS.indexOf(d) + by + 4) % 4]!;

export function parseGrid(rows: string[]): Grid {
  const h = rows.length, w = rows[0]!.length, walls: boolean[] = [], gems: number[] = [];
  let start = 0, portal = 0;
  rows.forEach((r, y) => [...r].forEach((ch, x) => { const i = y * w + x; walls[i] = ch === '#'; if (ch === 'S') start = i; if (ch === 'P') portal = i; if (ch === '*') gems.push(i); }));
  return { w, h, walls, start, portal, gems };
}

/** Turn a generated edge maze into a block grid (each cell + open sides become path squares). */
export function gridFromSeed(cw: number, ch: number, seed: number, gemCount: number): Grid {
  const m = buildMaze(cw, ch, seed, gemCount), w = cw * 2 + 1, h = ch * 2 + 1, walls = new Array(w * h).fill(true);
  const at = (c: number) => (Math.floor(c / cw) * 2 + 1) * w + (c % cw) * 2 + 1;
  m.cells.forEach((v, c) => { const i = at(c); walls[i] = false; if (v & OPEN.E) walls[i + 1] = false; if (v & OPEN.S) walls[i + w] = false; });
  return { w, h, walls, start: at(0), portal: at(m.exit), gems: m.gems.map(at) };
}

const RIGHT_HAND: Rule[] = [{ if: 'right', then: 'right' }, { if: 'ahead', then: 'forward' }, { if: 'left', then: 'left' }, { if: 'always', then: 'back' }];
/** Bugley's own racing rules: hug the left wall. */
export const BUGLEY_RULES: Rule[] = [{ if: 'left', then: 'left' }, { if: 'ahead', then: 'forward' }, { if: 'right', then: 'right' }, { if: 'always', then: 'back' }];

export const RULE_LEVELS: RulesLevel[] = [
  { name: 'Moon Meadow', goal: 'Teach the rocket to fly straight to the portal.', tip: 'One rule is enough: if there is a path ahead, go forward.', maxRules: 1, parRules: 1, reference: [{ if: 'ahead', then: 'forward' }],
    grid: parseGrid(['#######', '#S..*P#', '#######']) },
  { name: 'Ring Planet', goal: 'The path bends! Add a rule for turning.', tip: 'When the path ahead ends, the way on is to the rocket’s right.', maxRules: 2, parRules: 2, reference: [{ if: 'ahead', then: 'forward' }, { if: 'right', then: 'right' }],
    grid: parseGrid(['######', '#S..##', '###.##', '###*##', '###P##', '######']) },
  { name: 'Comet Caves', goal: 'Now it bends both ways. Can your rules handle it?', tip: 'You need a rule for each way the path can turn.', maxRules: 3, parRules: 3, reference: [{ if: 'ahead', then: 'forward' }, { if: 'right', then: 'right' }, { if: 'left', then: 'left' }],
    grid: parseGrid(['#######', '#S.####', '##.####', '##...##', '####*##', '####P##', '#######']) },
  { name: 'Nebula Garden', goal: 'Watch out for the dead end! Rule order matters.', tip: 'The rocket does the FIRST rule that fits. Try moving a turning rule to the top.', maxRules: 4, parRules: 4, reference: RIGHT_HAND,
    grid: parseGrid(['########', '#S....##', '####*###', '####P###', '########']) },
  { name: 'Star Factory', goal: 'A real maze! One clever set of rules can solve it.', tip: 'Space pilots hug one wall: always try turning right first, and turn around at dead ends.', maxRules: 4, parRules: 4, reference: RIGHT_HAND, grid: gridFromSeed(4, 4, 103, 1) },
  { name: 'Black-Hole Bend', goal: 'The biggest maze. Will your rules still work?', tip: 'Good rules work on mazes they have never seen. That is what makes them smart!', maxRules: 4, parRules: 4, reference: RIGHT_HAND, grid: gridFromSeed(5, 5, 104, 2) },
];

/** Race tracks: mazes where hugging the right wall beats Bugley's left-wall rules. */
export const RACE_TRACKS: Grid[] = (() => {
  const out: Grid[] = [];
  for (let seed = 1; out.length < 3 && seed < 500; seed++) {
    const g = gridFromSeed(5, 4, seed * 31, 1), mine = runRules(g, RIGHT_HAND), bug = runRules(g, BUGLEY_RULES);
    if (mine.result === 'portal' && bug.result === 'portal' && bug.steps.length - mine.steps.length >= 6) out.push(g);
  }
  return out;
})();
export const RACE_UNLOCK = 3; // race opens after the first three worlds

export type Pose = { at: number; dir: Dir };
export type Step = Pose & { rule: number; gem?: number | undefined };
export type Outcome = 'portal' | 'stuck' | 'bonk' | 'loop' | 'tired';
export type RunResult = { steps: Step[]; result: Outcome; gems: number[] };

function open(g: Grid, at: number, d: Dir) { const x = (at % g.w) + STEP[d][0], y = Math.floor(at / g.w) + STEP[d][1]; return x >= 0 && y >= 0 && x < g.w && y < g.h && !g.walls[y * g.w + x] ? y * g.w + x : -1; }

export function sees(g: Grid, p: Pose, c: Cond) { return c === 'always' || open(g, p.at, c === 'ahead' ? p.dir : turn(p.dir, c === 'right' ? 1 : -1)) >= 0; }

/** Runs rules exactly as written. Pure and deterministic so tests and the screen agree. */
export function runRules(g: Grid, rules: Rule[], limit = 300): RunResult {
  let p: Pose = { at: g.start, dir: 'E' };
  const steps: Step[] = [], got: number[] = [], seen = new Set<string>();
  while (steps.length < limit) {
    if (p.at === g.portal) return { steps, result: 'portal', gems: got };
    const key = `${p.at}-${p.dir}-${got.length}`;
    if (seen.has(key)) return { steps, result: 'loop', gems: got };
    seen.add(key);
    const rule = rules.findIndex((r) => sees(g, p, r.if));
    if (rule < 0) return { steps, result: 'stuck', gems: got };
    const a = rules[rule]!.then, dir = a === 'forward' ? p.dir : a === 'right' ? turn(p.dir, 1) : a === 'left' ? turn(p.dir, -1) : turn(p.dir, 2);
    if (a === 'back') { p = { at: p.at, dir }; steps.push({ ...p, rule }); continue; }
    const next = open(g, p.at, dir);
    if (next < 0) { steps.push({ at: p.at, dir, rule }); return { steps, result: 'bonk', gems: got }; }
    p = { at: next, dir };
    const gem = g.gems.includes(next) && !got.includes(next) ? next : undefined;
    if (gem !== undefined) got.push(gem);
    steps.push({ ...p, rule, gem });
  }
  return { steps, result: 'tired', gems: got };
}

/** 1 star for the portal, +1 for every gem, +1 for using no more rules than needed. */
export function rulesStars(level: RulesLevel, run: RunResult, ruleCount: number) {
  if (run.result !== 'portal') return 0;
  return 1 + (run.gems.length >= level.grid.gems.length ? 1 : 0) + (ruleCount <= level.parRules ? 1 : 0);
}

export const OUTCOME_LINE: Record<Exclude<Outcome, 'portal'>, string> = {
  stuck: 'None of my rules fit here, so I stopped. Add a rule for this spot!',
  bonk: 'Bonk! A rule told me to go that way, but there was a wall. I do exactly what the rules say.',
  loop: 'I’m going in circles! My rules keep sending me back to the same place.',
  tired: 'I flew a very long way and never found the portal. Try different rules!',
};


// ---------- age bands ----------
export type MazeRules = { conds: Cond[]; reorder: boolean; turnSwitch: boolean; race: boolean; stepMs: number; pictures: boolean; ways: boolean };
/** What each age band gets: Sprouts place picture rules on bending paths; older children order rules, hit dead ends and compare ways. */
export function mazeRules(band: MazeBand): MazeRules {
  if (band === 'sprouts') return { conds: ['ahead', 'right', 'left'], reorder: false, turnSwitch: false, race: false, stepMs: 520, pictures: true, ways: false };
  return { conds: ['ahead', 'right', 'left', 'always'], reorder: true, turnSwitch: true, race: true, stepMs: band === 'explorers' ? 380 : 300, pictures: false, ways: true };
}

const AHEAD: Rule = { if: 'ahead', then: 'forward' }, TURN_R: Rule = { if: 'right', then: 'right' }, TURN_L: Rule = { if: 'left', then: 'left' };
const NAMES = RULE_LEVELS.map((l) => l.name);
const g = (rows: string[]) => parseGrid(rows);
/** Sprouts: winding paths with no forks or dead ends, so rule order never matters and every stop is one missing picture. */
const SPROUT_LEVELS: RulesLevel[] = [
  { goal: 'Fly to the portal!', tip: 'Tap the “go” picture.', maxRules: 1, parRules: 1, reference: [AHEAD], grid: RULE_LEVELS[0]!.grid },
  { goal: 'The path bends.', tip: 'Look where the rocket stopped. Which way is the path?', maxRules: 2, parRules: 2, reference: [AHEAD, TURN_R], grid: RULE_LEVELS[1]!.grid },
  { goal: 'It bends two ways!', tip: 'One picture for each way the path turns.', maxRules: 3, parRules: 3, reference: [AHEAD, TURN_R, TURN_L], grid: RULE_LEVELS[2]!.grid },
  { goal: 'A zigzag path.', tip: 'Watch which picture lights up at each bend.', maxRules: 3, parRules: 3, reference: [AHEAD, TURN_R, TURN_L],
    grid: g(['#########', '#S.*#####', '###.#####', '###..*.##', '######.##', '######P##', '#########']) },
  { goal: 'Round and round!', tip: 'This path only bends one way. Do you need every picture?', maxRules: 3, parRules: 2, reference: [AHEAD, TURN_R],
    grid: g(['#########', '#S.....##', '######.##', '##.*P#.##', '##.###.##', '##..*..##', '#########']) },
  { goal: 'The long snake path.', tip: 'Same three pictures, a much longer trip.', maxRules: 3, parRules: 3, reference: [AHEAD, TURN_R, TURN_L],
    grid: g(['#########', '#S..*..##', '######.##', '##.....##', '##.######', '##..*.P##', '#########']) },
].map((l, i) => ({ ...l, name: NAMES[i]! }));

/** Fuel mazes: both wall-hugging plans reach the portal, but only the named one gets there before the fuel runs out. */
function fuelMaze(cw: number, ch: number, winner: 'left' | 'right', from: number): { grid: Grid; fuel: number } {
  for (let seed = from; seed < from + 4000; seed++) {
    const grid = gridFromSeed(cw, ch, seed * 13, 2), r = runRules(grid, RIGHT_HAND), l = runRules(grid, BUGLEY_RULES);
    if (r.result !== 'portal' || l.result !== 'portal') continue;
    const [win, lose] = winner === 'left' ? [l, r] : [r, l];
    if (lose.steps.length - win.steps.length >= 8 && win.gems.length === grid.gems.length) return { grid, fuel: win.steps.length + 3 };
  }
  throw new Error('No fuel maze found');
}
const BUILDER_LEVELS: RulesLevel[] = (() => {
  const a = fuelMaze(5, 5, 'left', 1), b = fuelMaze(6, 5, 'right', 1);
  return [
    { ...RULE_LEVELS[2]!, goal: 'The path bends both ways. Give the rocket a rule for each case.' },
    { ...RULE_LEVELS[3]! },
    { ...RULE_LEVELS[4]! },
    { ...RULE_LEVELS[5]!, goal: 'A bigger maze. Do the same rules still work here?', tip: 'Rules that hug one wall work in mazes they have never seen. Step through to watch why.' },
    { name: '', goal: `Only ${a.fuel} steps of fuel. Rules that worked before may be too slow here.`, tip: 'Hugging the right wall wanders into long dead ends in this maze. What if a different turn is checked first?', maxRules: 4, parRules: 4, reference: BUGLEY_RULES, ...a },
    { name: '', goal: `Only ${b.fuel} steps of fuel, and a new maze. Test your rules before you trust them.`, tip: 'The plan that saved fuel last time wastes it here. Compare the ways you have tried.', maxRules: 4, parRules: 4, reference: RIGHT_HAND, ...b },
  ].map((l, i) => ({ ...l, name: NAMES[i]! }));
})();
export function mazeLevels(band: MazeBand): RulesLevel[] { return band === 'sprouts' ? SPROUT_LEVELS : band === 'builders' ? BUILDER_LEVELS : RULE_LEVELS; }
/** Runs a level's rules with its fuel limit, if it has one. */
export const runLevel = (level: Pick<RulesLevel, 'grid' | 'fuel'>, rules: Rule[]) => runRules(level.grid, rules, level.fuel ?? 300);

// ---------- visible debugging ----------
export type Sight = { ahead: boolean; right: boolean; left: boolean };
export const sight = (grid: Grid, p: Pose): Sight => ({ ahead: sees(grid, p, 'ahead'), right: sees(grid, p, 'right'), left: sees(grid, p, 'left') });
/** Where the rocket is after `tick` steps (0 = the start square). */
export function poseAt(grid: Grid, run: RunResult, tick: number): Pose {
  const s = run.steps[Math.min(tick, run.steps.length) - 1];
  return s ? { at: s.at, dir: s.dir } : { at: grid.start, dir: 'E' };
}
/** How the rocket reads its list at one spot: rules above the first fit are skipped, the first fit fires, the rest are never read. */
export function ruleChecks(grid: Grid, rules: Rule[], p: Pose): ('skip' | 'fire' | 'unread')[] {
  const hit = rules.findIndex((r) => sees(grid, p, r.if));
  return rules.map((_, i) => (hit < 0 || i < hit ? 'skip' : i === hit ? 'fire' : 'unread'));
}
/** The square next to the rocket in a direction it can sense, or -1 off the board. Used to mark what it saw. */
export function neighbour(grid: Grid, p: Pose, c: 'ahead' | 'right' | 'left'): number {
  const d = c === 'ahead' ? p.dir : turn(p.dir, c === 'right' ? 1 : -1), x = (p.at % grid.w) + STEP[d][0], y = Math.floor(p.at / grid.w) + STEP[d][1];
  return x >= 0 && y >= 0 && x < grid.w && y < grid.h ? y * grid.w + x : -1;
}
export type Stop = { kind: Exclude<Outcome, 'portal'>; pose: Pose; sight: Sight; rule?: number; missing?: Cond; line: string; short: string };
const SEES: Record<Cond, string> = { ahead: 'a path ahead', right: 'a path on my right', left: 'a path on my left', always: 'walls ahead, left and right' };
/** Why a run did not reach the portal, taken only from the run itself: the spot, what the rocket could see there, and the rule involved. */
export function explainStop(level: Pick<RulesLevel, 'grid' | 'fuel'>, rules: Rule[], run: RunResult): Stop | null {
  if (run.result === 'portal') return null;
  const grid = level.grid, n = run.steps.length;
  if (run.result === 'bonk') {
    const pose = poseAt(grid, run, n - 1), rule = run.steps[n - 1]!.rule, r = rules[rule]!;
    return { kind: 'bonk', pose, sight: sight(grid, pose), rule, line: `Rule ${rule + 1} fit because I saw ${SEES[r.if]}. It told me to ${ACT_LABEL[r.then]}, and that way is a wall.`, short: 'Bonk! That way is a wall.' };
  }
  const pose = poseAt(grid, run, n), s = sight(grid, pose);
  if (run.result === 'stuck') {
    const missing: Cond = s.ahead ? 'ahead' : s.right ? 'right' : s.left ? 'left' : 'always';
    return { kind: 'stuck', pose, sight: s, missing, line: `I stopped here. I can see ${SEES[missing]}, but none of my rules says what to do then.`, short: 'No picture fits here!' };
  }
  if (run.result === 'loop') return { kind: 'loop', pose, sight: s, line: 'I came back to a spot I had already visited, facing the same way. My rules would repeat forever.', short: 'Round and round!' };
  return { kind: 'tired', pose, sight: s, line: level.fuel ? `Out of fuel after ${n} steps, before the portal. These rules take a longer way round.` : OUTCOME_LINE.tired, short: 'Out of fuel!' };
}

// ---------- ways and the finish note ----------
export const wayKey = (rules: Rule[]) => rules.map((r) => `${r.if}>${r.then}`).join('|');
export type Way = { key: string; rules: number; steps: number; gems: number };
/** Adds a winning rule set to the list of ways found for a world; the same rules again are not a new way. */
export function addWay(ways: Way[], rules: Rule[], run: RunResult): Way[] {
  const key = wayKey(rules);
  return run.result !== 'portal' || ways.some((w) => w.key === key) ? ways : [...ways, { key, rules: rules.length, steps: run.steps.length, gems: run.gems.length }];
}
export type MazeVisit = { runs: number; solved: number; fixes: number; ways: number };
/** The finish note only says what this visit recorded. The rocket is a rule-follower, not AI. */
export function mazeTakeaway({ runs, solved, fixes, ways }: MazeVisit): { title: string; body: string } {
  if (!runs) return { title: 'The rocket is waiting!', body: 'Next time, give it a rule and press Go. It will do exactly what the rule says.' };
  if (!solved) return { title: 'Not at the portal yet.', body: 'The rocket did exactly what your rules said each time. Next time, look at where it stopped and what it could see there.' };
  const fixed = fixes ? ` ${fixes === 1 ? 'Once' : `${fixes} times`} your rules stopped short, you changed them, and then they worked. That is debugging.` : '';
  const other = ways > solved ? ' You also found more than one set of rules for the same world.' : '';
  return { title: solved === 1 ? 'Portal reached!' : `${solved} portals reached!`, body: `The rocket only follows rules. It never guesses.${fixed}${other}` };
}
