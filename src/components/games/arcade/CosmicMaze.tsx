import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, CornerUpLeft, CornerUpRight, Flag, Play, RotateCcw, Shuffle, Star, StepForward, Timer, Trash2, Trophy, Undo2, Volume2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { speak } from '@/components/studio/Sidekick';
import { BUGLEY_RULES, MAZE_ROUND_MS, RACE_TRACKS, RACE_UNLOCK, addWay, explainStop, mazeLevels, mazeRules, mazeTakeaway, neighbour, poseAt, ruleChecks, runRules, rulesStars, type Act, type Cond, type Grid, type MazeBand, type MazeRules, type Pose, type Rule, type RulesLevel, type RunResult, type Stop, type Way } from '@/lib/maze-rules';
import { readProgress, recordBest, unlockLevel, updateProgress } from '@/lib/arcade';
import { useScrollTopOn } from '@/lib/scroll';
import { cn } from '@/lib/utils';
import space from '@/assets/games/world-maze.jpg';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Props = { childId: string; band: MazeBand; stage: Stage; onExit?: (() => void) | undefined };
type Pick = { kind: 'world'; index: number } | { kind: 'race'; index: number };
type Visit = { runs: number; solved: number[]; fixes: number; ways: Record<number, Way[]> };
const freshVisit = (): Visit => ({ runs: 0, solved: [], fixes: 0, ways: {} });
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function CosmicMaze({ childId, band, stage, onExit }: Props) {
  const R = mazeRules(band), levels = mazeLevels(band);
  const [unlocked, setUnlocked] = useState(0);
  const [pick, setPick] = useState<Pick | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [started, setStarted] = useState<number | null>(null), [now, setNow] = useState(() => Date.now()), [over, setOver] = useState(false);
  const [visit, setVisit] = useState<Visit>(freshVisit);
  useEffect(() => { setUnlocked(readProgress(childId).level.cosmic_maze ?? 0); }, [childId]);
  // One visit lasts four minutes from the first world chosen, however many worlds are tried.
  useEffect(() => {
    if (started === null || over) return;
    const tick = () => { const t = Date.now(); setNow(t); if (t - started >= MAZE_ROUND_MS) setOver(true); };
    const timer = window.setInterval(tick, 500); document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [started, over]);
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  useScrollTopOn(over ? 'maze-over' : pick ? `maze-${pick.kind}-${pick.index}` : 'maze-menu');
  const left = started === null ? MAZE_ROUND_MS : MAZE_ROUND_MS - (now - started);
  const raceOpen = R.race && unlocked >= RACE_UNLOCK;
  const open = (p: Pick) => { if (started === null) { const t = Date.now(); setStarted(t); setNow(t); } setPick(p); };
  const again = () => { setOver(false); setStarted(null); setPick(null); setVisit(freshVisit()); };

  if (over) {
    const note = mazeTakeaway({ runs: visit.runs, solved: visit.solved.length, fixes: visit.fixes, ways: Object.values(visit.ways).reduce((n, w) => n + w.length, 0) });
    return <div className="step-enter mx-auto max-w-xl space-y-4 py-6 text-center" data-testid="maze-over">
      <Bugley stage={stage} expression={visit.solved.length ? 'celebrating' : 'happy'} glow size={120} className="mx-auto" />
      <h2 className="text-3xl">Time to land the rocket!</h2>
      <div className="rounded-lg border-2 border-primary bg-card p-4"><p className="font-display text-xl">{note.title}</p><p className="mt-1">{note.body}</p></div>
      <div className="flex flex-wrap justify-center gap-2"><Button size="lg" onClick={again}><RotateCcw />Fly again</Button>{onExit && <Button size="lg" variant="outline" onClick={onExit}>All games</Button>}</div>
    </div>;
  }

  if (!pick) return <div className="space-y-5">
    <div className="adventure-panorama"><img src={space} width={1536} height={1024} alt="Crystal asteroid ruins and distant planets" /><div className="adventure-panorama-title"><h2 className="text-3xl">Cosmic Maze</h2></div></div>
    <div className="flex items-center gap-3 rounded-lg border-2 border-border bg-card p-4">
      <Bugley stage={stage} expression="curious" glow size={72} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl">{R.pictures ? 'Tell the rocket what to do!' : 'You’re the rocket’s programmer!'}</p>
        <p className="text-sm text-muted-foreground">{R.pictures ? 'Pick pictures. Press Go. Watch!' : band === 'builders' ? 'Write if-then rules, step through them, and fix the one that fails. The rocket is not AI: it follows your rules exactly.' : 'Give the rocket if-then rules, press Go, and watch it follow them exactly. The rocket is not AI. It never guesses.'}</p>
      </div>
      {started !== null && <p className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums"><Timer className="size-4" aria-hidden />{clock(left)}</p>}
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{levels.map((l, i) => <Button key={l.name} variant={i <= unlocked ? 'primary' : 'outline'} disabled={i > unlocked} className="h-24 flex-col text-lg" onClick={() => open({ kind: 'world', index: i })}>
      <span className="flex items-center gap-1">{i + 1}{i < unlocked && <Check className="size-5" aria-label="solved" />}</span><span className="text-sm">{i > unlocked ? '🔒 ' : ''}{l.name}</span></Button>)}</div>
    {R.race && <div className="rounded-lg border-2 border-dashed border-border p-4">
      <p className="font-display text-lg"><Trophy className="mr-1 inline size-5" />Race Bugley</p>
      <p className="mb-3 text-sm text-muted-foreground">{raceOpen ? 'Your rules against Bugley’s rules on the same maze. Fewest steps wins!' : `Finish ${RACE_UNLOCK} worlds to unlock racing Bugley.`}</p>
      <div className="flex flex-wrap gap-2">{RACE_TRACKS.map((_, i) => <Button key={i} variant="outline" disabled={!raceOpen} onClick={() => open({ kind: 'race', index: i })}>{raceOpen ? '' : '🔒 '}Track {i + 1}</Button>)}</div>
    </div>}
  </div>;

  const menu = () => setPick(null);
  const count = (run: RunResult, failedBefore: boolean, world?: number) => setVisit((v) => {
    const won = run.result === 'portal' && world !== undefined;
    return { runs: v.runs + 1, solved: won && !v.solved.includes(world) ? [...v.solved, world] : v.solved, fixes: v.fixes + (won && failedBefore ? 1 : 0), ways: won ? { ...v.ways, [world]: addWay(v.ways[world] ?? [], rules.slice(0, levels[world]!.maxRules), run) } : v.ways };
  });
  if (pick.kind === 'race') return <RulesRun key={`r${pick.index}`} mode="race" level={{ name: `Race track ${pick.index + 1}`, grid: RACE_TRACKS[pick.index]!, goal: 'Beat Bugley to the portal! He checks for a left turn first. Can your rules find a quicker way?', tip: 'Try a different rule order. The same maze can be quick for one set of rules and slow for another.', maxRules: 4, parRules: 4, reference: [] }}
    title={`Race track ${pick.index + 1}`} R={R} stage={stage} left={left} rules={rules} setRules={setRules} ways={[]} onMenu={menu} onExit={onExit} onRun={(run, failed) => { count(run, failed); return 0; }} />;
  const level = levels[pick.index]!;
  return <RulesRun key={`w${pick.index}`} mode="world" level={level} title={`World ${pick.index + 1}: ${level.name}`} R={R} stage={stage} left={left} rules={rules} setRules={setRules} ways={visit.ways[pick.index] ?? []} onMenu={menu} onExit={onExit}
    onRun={(run, failed, used) => {
      count(run, failed, pick.index);
      if (run.result !== 'portal') return 0;
      const stars = rulesStars(level, run, used); setUnlocked((u) => Math.max(u, pick.index + 1));
      updateProgress(childId, (p) => unlockLevel(recordBest(p, 'cosmic_maze', pick.index * 3 + stars), 'cosmic_maze', pick.index + 1)); return stars;
    }}
    onNext={pick.index + 1 < levels.length ? () => setPick({ kind: 'world', index: pick.index + 1 }) : undefined} />;
}

type RunProps = { mode: 'world' | 'race'; level: RulesLevel; title: string; R: MazeRules; stage: Stage; left: number; rules: Rule[]; setRules: (r: Rule[]) => void; ways: Way[]; onMenu: () => void; onExit?: (() => void) | undefined; onRun: (run: RunResult, failedBefore: boolean, used: number) => number; onNext?: (() => void) | undefined };

function RulesRun({ mode, level, title, R, stage, left, rules: allRules, setRules, ways, onMenu, onExit, onRun, onNext }: RunProps) {
  const { grid, maxRules } = level;
  const rules = allRules.slice(0, maxRules).filter((r) => R.conds.includes(r.if));
  const [run, setRun] = useState<{ me: RunResult; bug?: RunResult | undefined } | null>(null);
  const [tick, setTick] = useState(0), [auto, setAuto] = useState(true);
  const [stars, setStars] = useState<number | null>(null);
  const [showTip, setShowTip] = useState(false);
  const failed = useRef(false), reported = useRef<RunResult | null>(null);
  const total = run ? Math.max(run.me.steps.length, run.bug?.steps.length ?? 0) : 0;
  const done = run !== null && tick >= total;

  useEffect(() => { if (!run || !auto || tick >= total) return; const t = setTimeout(() => setTick((n) => n + 1), R.stepMs); return () => clearTimeout(t); }, [run, auto, tick, total, R.stepMs]);
  useEffect(() => {
    if (!done || !run || reported.current === run.me) return;
    reported.current = run.me;
    const got = onRun(run.me, failed.current, rules.length);
    if (run.me.result === 'portal') { if (mode === 'world') setStars(got); failed.current = false; } else failed.current = true;
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const launch = () => ({ me: runRules(grid, rules, level.fuel ?? 300), bug: mode === 'race' ? runRules(grid, BUGLEY_RULES) : undefined });
  const go = () => { if (!rules.length) return; if (run && !done) { setAuto(true); return; } setStars(null); setTick(0); setAuto(true); setRun(launch()); };
  const step = () => { if (!rules.length) return; if (!run || done) { setStars(null); setAuto(false); setRun(launch()); setTick(1); return; } setAuto(false); setTick((n) => n + 1); };
  const edit = () => { setRun(null); setTick(0); setStars(null); };
  const change = (next: Rule[]) => { edit(); setRules(next); };
  const moveRule = (i: number, by: number) => { const j = i + by; if (j < 0 || j >= rules.length) return; const next = [...rules]; [next[i], next[j]] = [next[j]!, next[i]!]; change(next); };

  const shown = run ? Math.min(tick, run.me.steps.length) : 0;
  const me = run && shown > 0 ? poseAt(grid, run.me, shown) : undefined;
  const bug = run?.bug && tick > 0 ? poseAt(grid, run.bug, tick) : undefined;
  const gotGems = run ? run.me.steps.slice(0, tick).flatMap((s) => (s.gem !== undefined ? [s.gem] : [])) : [];
  const stop = done && run ? explainStop(level, rules, run.me) : null;
  // What the rocket's list looked like at the spot where it made its latest choice.
  const checks = !run || tick === 0 ? [] : stop?.kind === 'stuck' ? ruleChecks(grid, rules, stop.pose) : ruleChecks(grid, rules, poseAt(grid, run.me, shown - 1));
  const firing = run && shown > 0 ? run.me.steps[shown - 1]?.rule : undefined;
  const won = done && run?.me.result === 'portal';
  const suggest = stop?.kind === 'stuck' && (R.pictures || showTip) ? stop.missing : undefined;

  const thought = !run ? (rules.length ? (R.pictures ? 'Ready! Press Go.' : 'Ready when you are. Press Go, or Step to go one move at a time.') : R.pictures ? 'Tap a picture to give me a rule!' : 'I don’t have any rules yet. Add one so I know what to do!')
    : !done ? (firing !== undefined && rules[firing] ? (R.pictures ? `Picture ${firing + 1} fits!` : `Rule ${firing + 1} fits: ${ruleShort(rules[firing]!)}`) : 'Checking my rules from the top…')
    : won ? (mode === 'race' ? raceLine(run) : R.pictures ? 'I did it! I followed your pictures.' : 'Portal reached! I only did what your rules told me.')
    : R.pictures ? stop!.short : stop!.line;
  const unused = R.pictures ? RULE_CHOICES.filter((c) => R.conds.includes(c.if) && !rules.some((r) => r.if === c.if)) : RULE_CHOICES.filter((c) => R.conds.includes(c.if));

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0"><p className="font-display text-lg">{title}</p><p className={cn('text-muted-foreground', R.pictures ? 'font-display text-lg' : 'text-sm')}>{level.goal}</p></div>
      <div className="flex items-center gap-2"><p className="flex items-center gap-1 text-sm font-bold tabular-nums" aria-label={`Time left ${clock(left)}`}><Timer className="size-4" aria-hidden />{clock(left)}</p><Button size="sm" variant="ghost" onClick={onMenu}>Worlds</Button>{onExit && <Button size="sm" variant="ghost" onClick={onExit}>All games</Button>}</div>
    </div>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="maze-playfield relative min-w-0 overflow-hidden rounded-lg border-2 border-border">
        <img src={space} width={1280} height={960} alt="" className="absolute inset-0 size-full object-cover" />
        <Board grid={grid} me={me} bug={mode === 'race' ? bug ?? null : undefined} got={gotGems} stop={stop}
          trail={run ? [grid.start, ...run.me.steps.slice(0, tick).map((s) => s.at)] : []} arrived={won} />
        <p className="absolute left-2 top-2 flex gap-2 rounded-full bg-card/90 px-2 py-0.5 text-sm font-bold">{mode === 'world' && <span>💎 {gotGems.length}/{grid.gems.length}</span>}{level.fuel && <span data-testid="maze-fuel">⛽ {Math.max(0, level.fuel - shown)}</span>}</p>
      </div>
      <div className="min-w-0 space-y-3">
        <div className="flex items-start gap-2 rounded-lg bg-card p-3 shadow-sm">
          <Bugley stage={stage} expression={!run ? 'curious' : !done ? 'thinking' : won ? 'celebrating' : 'oops'} glow size={56} />
          <div className="min-w-0 flex-1" aria-live="polite"><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Rocket brain</p><p className="font-display" data-testid="maze-thought">{thought}</p></div>
          <Button size="icon" variant="ghost" aria-label="Hear the rocket" onClick={() => speak(thought)}><Volume2 /></Button>
        </div>
        {stop && <SawPanel stop={stop} pictures={R.pictures} />}
        <div className="space-y-2">
          <p className="text-sm font-bold">{R.pictures ? 'My pictures' : <>My rules <span className="font-normal text-muted-foreground">(checked from the top, every step)</span></>}</p>
          {rules.map((r, i) => <RuleCard key={i} rule={r} index={i} R={R} mark={checks[i]} failing={stop?.kind === 'bonk' && stop.rule === i} isFirst={i === 0} isLast={i === rules.length - 1}
            onChange={(patch) => change(rules.map((x, j) => (j === i ? { ...x, ...patch } : x)))} onMove={(by) => moveRule(i, by)} onRemove={() => change(rules.filter((_, j) => j !== i))} />)}
          {rules.length < maxRules && unused.length > 0 ? <div className="space-y-1.5">
            <p className="text-xs font-bold text-muted-foreground">{R.pictures ? 'Tap to add' : `Tap to add a rule (${rules.length}/${maxRules})`}</p>
            <div className={cn('grid gap-1.5', R.pictures ? 'grid-cols-3' : 'grid-cols-1 min-[380px]:grid-cols-2')}>{unused.map((c) => <button key={c.if} type="button" aria-label={`Add rule: ${c.title}`} onClick={() => change([...rules, { if: c.if, then: c.then }])}
              className={cn('flex items-center gap-2 rounded-lg border-2 border-dashed border-border bg-card text-left text-sm font-bold transition-colors hover:border-primary hover:bg-primary/10', R.pictures ? 'min-h-20 flex-col justify-center p-2 text-center' : 'px-2.5 py-2', suggest === c.if && 'maze-suggest border-solid border-primary')}>
              <span className="flex items-center gap-1"><SeeIcon cond={c.if} size={R.pictures ? 44 : 30} /><ActIcon act={c.then} className={R.pictures ? 'size-8' : 'size-5'} /></span><span className="min-w-0">{R.pictures ? ACT_SHORT[c.then] : c.title}</span>
            </button>)}</div>
          </div> : rules.length >= maxRules && !R.pictures ? <p className="text-xs text-muted-foreground">This world allows {maxRules} rule{maxRules > 1 ? 's' : ''}.</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" disabled={!rules.length || (run !== null && !done && auto)} onClick={go}><Play />{run && done ? 'Go again' : 'Go!'}</Button>
          {!R.pictures && <Button size="lg" variant="outline" disabled={!rules.length} onClick={step}><StepForward />Step</Button>}
          {run && <Button size="lg" variant="outline" onClick={edit}><RotateCcw />Reset</Button>}
          <Button size="lg" variant="ghost" aria-pressed={showTip} onClick={() => setShowTip((s) => !s)}>{R.pictures ? 'Help' : 'Help me think'}</Button>
        </div>
        {showTip && <p className="rounded-lg bg-muted p-3 text-sm">💡 {level.tip}</p>}
        {R.ways && mode === 'world' && ways.length > 0 && <div className="rounded-lg border-2 border-border bg-card p-3 text-sm" data-testid="maze-ways">
          <p className="font-bold">Ways that worked here</p>
          <ol className="mt-1 space-y-0.5">{ways.map((w, i) => <li key={w.key} className="tabular-nums">Way {i + 1}: {w.rules} rule{w.rules === 1 ? '' : 's'} · {w.steps} steps · 💎 {w.gems}/{grid.gems.length}</li>)}</ol>
        </div>}
      </div>
    </div>
    {done && run && <div className="step-enter rounded-lg border-2 border-primary bg-card p-4 text-center" data-testid="maze-result">
      {mode === 'world' && won ? <>
        <p className="font-display text-2xl">Portal reached!</p>
        <p className="my-1 flex justify-center gap-1" aria-label={`${stars ?? 0} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} className={`size-8 ${stars !== null && n <= stars ? 'fill-primary text-primary' : 'text-muted-foreground'}`} />)}</p>
        <p className="text-sm text-muted-foreground">{run.me.gems.length < grid.gems.length ? 'Some gems were missed. Can different rules grab them?' : rules.length > level.parRules ? 'Every gem! Could fewer rules do the same trip?' : 'Every gem collected!'}</p>
        {R.ways && <p className="mt-1 text-sm">{ways.length > 1 ? `You have found ${ways.length} different ways for this world.` : 'There may be another set of rules that works too.'}</p>}
      </> : mode === 'race' ? <p className="font-display text-2xl">{raceTitle(run)}</p> : <p className="font-display text-xl">{stop?.short}</p>}
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {!won && <Button onClick={edit}>{R.pictures ? 'Fix it' : 'Fix my rules'}</Button>}
        {mode === 'world' && won && onNext && <Button onClick={onNext}><Flag />Next world</Button>}
        {mode === 'world' && won && R.ways && <Button variant="outline" onClick={edit}><Shuffle />Try another way</Button>}
        <Button variant="outline" onClick={go}><RotateCcw />{mode === 'race' ? 'Race again' : 'Watch again'}</Button>
        <Button variant="outline" onClick={onMenu}>Worlds</Button>
        {onExit && <Button variant="ghost" onClick={onExit}>All games</Button>}
      </div>
    </div>}
  </div>;
}

const RULE_CHOICES: { if: Cond; then: Act; title: string }[] = [
  { if: 'ahead', then: 'forward', title: 'Path ahead? Go' },
  { if: 'right', then: 'right', title: 'Path right? Turn' },
  { if: 'left', then: 'left', title: 'Path left? Turn' },
  { if: 'always', then: 'back', title: 'Otherwise…' },
];
const COND_WHEN: Record<Cond, string> = { ahead: 'IF the path ahead is clear', right: 'IF the path turns right', left: 'IF the path turns left', always: 'IF nothing else fits' };
const ACT_TITLE: Record<Act, string> = { forward: 'Go forward', right: 'Turn right & go', left: 'Turn left & go', back: 'Turn around' };
const ACT_SHORT: Record<Act, string> = { forward: 'Go', right: 'Turn', left: 'Turn', back: 'Turn around' };
const ruleShort = (r: Rule) => `${ACT_TITLE[r.then]} (${COND_WHEN[r.if].toLowerCase()})`;

/** What the rocket senses, as a picture: the rocket with the square ahead, on its right and on its left. */
function SeeIcon({ cond, size = 30, sight }: { cond?: Cond; size?: number; sight?: { ahead: boolean; right: boolean; left: boolean } }) {
  const cell = (key: 'ahead' | 'right' | 'left', x: number, y: number) => {
    const on = sight ? sight[key] : cond === key, wall = sight ? !sight[key] : cond === 'always';
    return <g key={key}><rect x={x} y={y} width={10} height={10} rx={2.5} fill={on ? 'var(--primary)' : 'var(--muted)'} stroke="var(--lab-ink)" strokeWidth={on ? 1.2 : 0.6} opacity={on ? 1 : 0.75} />
      {wall && <path d={`M${x + 2.5},${y + 2.5} L${x + 7.5},${y + 7.5} M${x + 7.5},${y + 2.5} L${x + 2.5},${y + 7.5}`} stroke="var(--play-coral)" strokeWidth={1.6} strokeLinecap="round" />}</g>;
  };
  return <svg viewBox="0 0 32 26" width={size} height={size * 26 / 32} aria-hidden className="shrink-0">
    {cell('ahead', 11, 0.6)}{cell('left', 0.6, 13)}{cell('right', 21.4, 13)}
    <path d="M16,12.5 C18.6,14.4 18.6,18 18,20.4 L14,20.4 C13.4,18 13.4,14.4 16,12.5Z" fill="var(--card)" stroke="var(--lab-ink)" strokeWidth={0.9} /><path d="M14.4,20.6 L16,24 L17.6,20.6Z" fill="var(--play-coral)" />
  </svg>;
}
function ActIcon({ act, className }: { act: Act; className?: string }) {
  const I = act === 'forward' ? ArrowUp : act === 'right' ? CornerUpRight : act === 'left' ? CornerUpLeft : Undo2;
  return <I className={cn('shrink-0', className)} aria-hidden />;
}

/** After a stop: what the rocket could sense at that spot, as a picture (and in words for readers). */
function SawPanel({ stop, pictures }: { stop: Stop; pictures: boolean }) {
  const words = [stop.sight.ahead ? 'path ahead' : 'wall ahead', stop.sight.right ? 'path on the right' : 'wall on the right', stop.sight.left ? 'path on the left' : 'wall on the left'].join(', ');
  return <div className="flex items-center gap-3 rounded-lg border-2 border-play-coral bg-card p-3" data-testid="maze-saw" role="img" aria-label={`At the stop the rocket saw: ${words}.`}>
    <SeeIcon sight={stop.sight} size={pictures ? 64 : 52} />
    <p className={cn('min-w-0', pictures ? 'font-display text-lg' : 'text-sm')}>{pictures ? 'I saw this. Which picture fits?' : <><b>What I saw here:</b> {words}.</>}</p>
  </div>;
}

function RuleCard({ rule, index, R, mark, failing, isFirst, isLast, onChange, onMove, onRemove }: { rule: Rule; index: number; R: MazeRules; mark?: 'skip' | 'fire' | 'unread' | undefined; failing: boolean; isFirst: boolean; isLast: boolean; onChange: (p: Partial<Rule>) => void; onMove: (by: number) => void; onRemove: () => void }) {
  const isTurn = rule.then === 'left' || rule.then === 'right';
  return <div data-mark={mark ?? 'idle'} className={cn('flex flex-wrap items-center gap-2 rounded-lg border-2 p-2 transition-colors', failing ? 'border-play-coral bg-card' : mark === 'fire' ? 'border-primary bg-card ring-3 ring-primary/40' : 'border-border bg-card', mark === 'unread' && 'opacity-60')}>
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold">{mark === 'fire' ? <Check className="size-4" aria-label="fits" /> : mark === 'skip' ? <X className="size-4" aria-label="does not fit" /> : index + 1}</span>
    <span className="flex shrink-0 items-center gap-1"><SeeIcon cond={rule.if} size={R.pictures ? 44 : 34} /><ActIcon act={rule.then} className={R.pictures ? 'size-8' : 'size-5'} /></span>
    <div className={cn('flex-1', R.pictures ? 'min-w-12' : 'min-w-24')}>
      <p className={cn('font-display leading-tight', R.pictures ? 'text-lg' : 'text-sm')}>{R.pictures ? ACT_SHORT[rule.then] : ACT_TITLE[rule.then]}</p>
      {!R.pictures && <p className="text-xs text-muted-foreground">{COND_WHEN[rule.if]}</p>}
      {R.turnSwitch && isTurn && <div className="mt-1 flex gap-1" role="group" aria-label="Turn which way">
        {(['left', 'right'] as const).map((d) => <button key={d} type="button" onClick={() => onChange({ then: d })} aria-pressed={rule.then === d}
          className={`rounded-full border-2 px-3 py-1 text-xs font-bold transition-colors ${rule.then === d ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary'}`}>{d === 'left' ? '⤺ Left' : '⤵ Right'}</button>)}
      </div>}
    </div>
    <span className="ml-auto flex shrink-0">
      {R.reorder && <><Button size="icon" variant="ghost" aria-label={`Move rule ${index + 1} up`} disabled={isFirst} onClick={() => onMove(-1)}><ArrowUp /></Button>
      <Button size="icon" variant="ghost" aria-label={`Move rule ${index + 1} down`} disabled={isLast} onClick={() => onMove(1)}><ArrowDown /></Button></>}
      <Button size="icon" variant="ghost" aria-label={`Remove rule ${index + 1}`} onClick={onRemove}><Trash2 /></Button>
    </span>
  </div>;
}

function raceTitle(run: { me: RunResult; bug?: RunResult | undefined }) {
  const mine = run.me.result === 'portal' ? run.me.steps.length : Infinity, his = run.bug?.result === 'portal' ? run.bug.steps.length : Infinity;
  return mine < his ? '🏆 You beat Bugley!' : mine === his && mine !== Infinity ? 'It’s a tie!' : 'Bugley wins this time!';
}
function raceLine(run: { me: RunResult; bug?: RunResult | undefined }) {
  const his = run.bug?.steps.length ?? 0;
  return `Your rules took ${run.me.steps.length} steps. Mine took ${his}. Same maze, different rules, different results!`;
}

const ROT = { N: 0, E: 90, S: 180, W: 270 } as const;

function Board({ grid, me, bug, got, trail, arrived, stop }: { grid: Grid; me?: Pose | undefined; bug?: Pose | null | undefined; got: number[]; trail: number[]; arrived: boolean; stop?: Stop | null | undefined }) {
  const S = 10, x = (c: number) => (c % grid.w) * S, y = (c: number) => Math.floor(c / grid.w) * S;
  const open = (c: number) => c >= 0 && c < grid.walls.length && !grid.walls[c];
  const dots = trail.map((c) => `${x(c) + 5},${y(c) + 5}`);
  const ship = (p: { at: number; dir: keyof typeof ROT }, fill: string, key: string) => <g key={key} style={{ transform: `translate(${x(p.at) + 5}px, ${y(p.at) + 5}px)`, transition: 'transform 220ms ease-out' }}>
    <g style={{ transform: `rotate(${ROT[p.dir]}deg)`, transition: 'transform 220ms ease-out' }}><g className="arcade-bob">
      <path d="M-1.5,2.6 L0,5 L1.5,2.6Z" fill="var(--play-coral)" className="animate-pulse" />
      <path d="M0,-4 C2.4,-2 2.4,1 1.8,2.8 L-1.8,2.8 C-2.4,1 -2.4,-2 0,-4Z" fill={fill} stroke="var(--lab-ink)" strokeWidth={0.45} />
      <circle cy={-0.6} r={1} fill="var(--accent)" stroke="var(--lab-ink)" strokeWidth={0.35} />
      <path d="M-1.8,1.2 L-3,3 L-1.6,2.8Z M1.8,1.2 L3,3 L1.6,2.8Z" fill="var(--primary)" stroke="var(--lab-ink)" strokeWidth={0.3} />
    </g></g>
  </g>;
  const startPose = { at: grid.start, dir: 'E' as const };
  const px = x(grid.portal) + 5, py = y(grid.portal) + 5;
  return <svg viewBox={`0 0 ${grid.w * S} ${grid.h * S}`} role="img" aria-label={stop ? `Space maze. ${stop.short}` : "Space maze with your rocket and the glowing portal"} className="relative mx-auto block max-h-[55vh] w-full">
    <defs>
      <linearGradient id="maze-rock" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--maze-rock-light)" /><stop offset="1" stopColor="var(--maze-rock-dark)" /></linearGradient>
      <radialGradient id="maze-hole"><stop offset="0" stopColor="var(--card)" /><stop offset="0.35" stopColor="var(--maze-portal)" /><stop offset="0.75" stopColor="var(--maze-portal-deep)" /><stop offset="1" stopColor="var(--maze-portal-deep)" stopOpacity="0" /></radialGradient>
      <filter id="maze-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </defs>
    {/* Glowing space path, joined between open neighbours so it reads as a track */}
    {grid.walls.map((w, c) => !w && <g key={`f${c}`}>
      <rect x={x(c) + 1.5} y={y(c) + 1.5} width={7} height={7} rx={3.5} fill="var(--maze-floor)" />
      {open(c + 1) && c % grid.w < grid.w - 1 && <rect x={x(c) + 5} y={y(c) + 1.5} width={10} height={7} fill="var(--maze-floor)" />}
      {open(c + grid.w) && <rect x={x(c) + 1.5} y={y(c) + 5} width={7} height={10} fill="var(--maze-floor)" />}
    </g>)}
    {grid.walls.map((w, c) => !w && <circle key={`d${c}`} cx={x(c) + 5} cy={y(c) + 5} r={0.45} fill="var(--maze-stardust)" className="maze-twinkle" style={{ animationDelay: `${(c * 0.37) % 2}s` }} />)}
    {/* Asteroid-crystal walls */}
    {grid.walls.map((w, c) => w && <g key={`w${c}`} transform={`translate(${x(c)} ${y(c)})`}>
      <path d={c % 2 ? 'M1.2,3 L3.5,0.8 L7.5,1.2 L9,4.5 L8,8.6 L4,9.2 L1,7Z' : 'M0.8,4.5 L2.8,1 L6.8,0.9 L9.2,3.4 L8.6,7.8 L5,9.2 L1.6,8Z'} fill="url(#maze-rock)" stroke="var(--maze-rock-edge)" strokeWidth={0.4} />
      <circle cx={c % 3 ? 3.4 : 6.2} cy={c % 3 ? 4 : 6} r={1} fill="var(--maze-rock-dark)" opacity={0.6} />
      {c % 4 === 0 && <path d="M6,3 L6.8,1.6 L7.4,3.2Z" fill="var(--maze-portal)" opacity={0.85} />}
    </g>)}
    {/* Sparkle trail behind the rocket */}
    {dots.length > 1 && <polyline points={dots.join(' ')} fill="none" stroke="var(--primary)" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 2.4" filter="url(#maze-glow)" />}
    {/* Swirling portal */}
    <g transform={`translate(${px} ${py})`} filter="url(#maze-glow)">
      <circle r={5.4} fill="url(#maze-hole)" className="maze-portal-pulse" />
      <g className="maze-spin"><circle r={3.8} fill="none" stroke="var(--maze-portal)" strokeWidth={0.8} strokeDasharray="3 1.6" /></g>
      <g className="maze-spin-back"><circle r={2.5} fill="none" stroke="var(--maze-gem)" strokeWidth={0.6} strokeDasharray="2 1.2" /></g>
      {[0, 1, 2, 3].map((i) => <path key={i} d="M0,-1 L0.3,-0.3 L1,0 L0.3,0.3 L0,1 L-0.3,0.3 L-1,0 L-0.3,-0.3Z" fill="var(--card)" transform={`rotate(${i * 90}) translate(0 -5.2)`} className="maze-twinkle" style={{ animationDelay: `${i * 0.4}s` }} />)}
      {arrived && <g>{[0, 1, 2].map((i) => <circle key={i} r={3} fill="none" stroke={i === 1 ? 'var(--maze-gem)' : 'var(--primary)'} strokeWidth={0.6} className="arcade-burst" style={{ animationDelay: `${i * 0.18}s` }} />)}</g>}
    </g>
    {grid.gems.filter((g) => !got.includes(g)).map((g) => <g key={g} transform={`translate(${x(g) + 5} ${y(g) + 5})`}><g className="arcade-bob">
      <path d="M0,-3.2 L2.6,-0.6 L0,3.2 L-2.6,-0.6Z" fill="var(--maze-gem)" stroke="var(--card)" strokeWidth={0.4} filter="url(#maze-glow)" />
      <path d="M-2.6,-0.6 L2.6,-0.6 M0,-3.2 L-0.9,-0.6 L0,3.2 M0,-3.2 L0.9,-0.6" fill="none" stroke="var(--card)" strokeWidth={0.25} opacity={0.8} />
    </g></g>)}
    {/* Where the run stopped, and what the rocket could sense from there */}
    {stop && <g data-testid="maze-stop">
      {(['ahead', 'right', 'left'] as const).map((c) => { const n = neighbour(grid, stop.pose, c); if (n < 0) return null; const cx = x(n) + 5, cy = y(n) + 5;
        return stop.sight[c] ? <circle key={c} cx={cx} cy={cy} r={2.2} fill="none" stroke="var(--maze-portal)" strokeWidth={0.9} />
          : <path key={c} d={`M${cx - 1.8},${cy - 1.8} L${cx + 1.8},${cy + 1.8} M${cx + 1.8},${cy - 1.8} L${cx - 1.8},${cy + 1.8}`} stroke="var(--play-coral)" strokeWidth={1} strokeLinecap="round" />; })}
      <circle cx={x(stop.pose.at) + 5} cy={y(stop.pose.at) + 5} r={5.2} fill="none" stroke="var(--play-coral)" strokeWidth={0.8} strokeDasharray="2 1.4" className="maze-stop-ring" />
    </g>}
    {bug !== undefined && ship(bug ?? startPose, 'var(--muted)', 'bug')}
    {ship(me ?? startPose, 'var(--card)', 'me')}
  </svg>;
}
