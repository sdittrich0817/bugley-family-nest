import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Flashlight, Heart, RotateCcw, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { DIVES, LANES, diveLesson, makeDive, oceanRules, oceanStars, SURE, type Choice, type Dive, type OceanRules, type Wave } from '@/lib/ocean-quest';
import { cn } from '@/lib/utils';
import ocean from '@/assets/games/world-ocean.jpg';
import submarine from '@/assets/games/explorer-sub.png';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Result = { treasure: number; total: number; hearts: number; wrong: number; caught: number; choices: Choice[]; lamps: number; lampsLeft: number };
const WORD = { treasure: '💎 Treasure', danger: '⚠️ Danger' } as const;

export function OceanQuest({ stage, band, onExit, onWin, random }: { stage: Stage; band: string; onExit: () => void; onWin?: (stars: number) => void; random?: () => number }) {
  const [dive, setDive] = useState<Dive | null>(null), [result, setResult] = useState<Result | null>(null), [run, setRun] = useState(0);
  if (dive && !result) return <DiveRun key={run} dive={dive} stage={stage} rules={oceanRules(band, dive)} random={random} onDone={(r) => { setResult(r); onWin?.(oceanStars(r.treasure, r.total, r.hearts)); }} />;
  if (dive && result) {
    const stars = oceanStars(result.treasure, result.total, result.hearts);
    const next = DIVES[DIVES.indexOf(dive) + 1], lesson = diveLesson(result.choices, result.lampsLeft);
    const slips = result.choices.filter((c) => !c.sonar.right).slice(0, 4);
    return <div className="ocean-world space-y-4 rounded-lg p-5 text-center">
      <Bugley stage={stage} expression={stars ? 'celebrating' : 'oops'} glow size={110} className="mx-auto" />
      <h2 className="text-3xl">{stars ? 'Dive complete!' : 'Out of hearts!'}</h2>
      <p className="flex justify-center gap-1" aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} className={cn('size-8', n <= stars ? 'fill-primary text-primary' : 'text-muted-foreground')} />)}</p>
      <p className="text-lg font-bold">💎 {result.treasure} of {result.total} treasures{result.lamps > 0 && <> · 🔦 {result.lamps - result.lampsLeft} of {result.lamps} lights used</>}</p>
      {result.wrong > 0 && <div className="rounded-lg bg-card p-3 text-left"><p className="text-center">My sonar was wrong <b>{result.wrong}</b> {result.wrong === 1 ? 'time' : 'times'}. You caught <b>{result.caught}</b>!</p>
        <ul className="mx-auto mt-2 max-w-md space-y-1 text-sm">{slips.map((c, k) => <li key={k}><span aria-hidden>{c.good ? '✅' : '❌'}</span> Sonar said {c.sonar.label} ({c.sonar.pct}% sure). It was a {c.thing.name} {c.thing.emoji}. <span className="font-bold">{c.lit ? 'You checked with your light.' : c.good ? 'You didn’t fall for it.' : 'It tricked you.'}</span></li>)}</ul></div>}
      <div className="border-y-2 border-primary py-4"><h3 className="text-xl">{lesson.title}</h3><p className="mx-auto mt-2 max-w-lg">{lesson.body}</p></div>
      <p className="rounded-lg bg-card p-3 text-sm"><b>AI secret:</b> My sonar is a pretend guessing machine made of a few simple rules, not a real AI. Real AI makes guesses too. My sonar always tells you when it isn’t sure. Not every AI does!</p>
      <div className="flex flex-wrap justify-center gap-2">
        {next && stars > 0 && <Button size="lg" onClick={() => { setDive(next); setResult(null); setRun((n) => n + 1); }}>{next.emoji} Next: {next.name}</Button>}
        <Button size="lg" variant="outline" onClick={() => { setResult(null); setRun((n) => n + 1); }}><RotateCcw />Dive again</Button>
        <Button size="lg" variant="outline" onClick={() => { setDive(null); setResult(null); }}>Dives</Button>
        <Button size="lg" variant="ghost" onClick={onExit}><ArrowLeft />All games</Button>
      </div>
    </div>;
  }
  return <div className="ocean-world space-y-4 rounded-lg p-5">
    <div className="adventure-panorama"><img src={ocean} width={1536} height={1024} alt="Sunken ruins and a shipwreck beyond a colorful coral reef" /><img src={submarine} width={816} height={816} alt="Your exploration submarine" className="adventure-panorama-sprite" /></div>
    <div className="flex items-center gap-3"><Bugley stage={stage} expression="curious" glow size={96} className="arcade-bob shrink-0" />
      <div className="min-w-0"><h2 className="text-3xl">Ocean Quest</h2><p>Grab treasure 💎 and dodge danger 🪼. In dark water you can’t see what’s coming, so my sonar guesses for you. Is it sure?</p></div></div>
    <ol className="grid gap-2 text-sm font-bold sm:grid-cols-3" aria-label="How to play">{['↕️ Steer into treasure, away from danger', '📡 Read my sonar: sure or not sure?', '🔦 Not sure? Shine your light. You only get a few!'].map((t) => <li key={t} className="rounded-lg border-2 border-border bg-card p-3 text-center">{t}</li>)}</ol>
    <div className="grid gap-3 sm:grid-cols-3">{DIVES.map((d) => { const lamps = oceanRules(band, d).lamps; return <button key={d.key} type="button" onClick={() => { setDive(d); setRun((n) => n + 1); }} className="rounded-lg border-2 border-border bg-card p-4 text-left shadow-soft transition hover:border-primary">
      <span className="text-4xl">{d.emoji}</span><h3 className="mt-1 text-xl">{d.name}</h3><p className="text-sm text-muted-foreground">{d.blurb}</p><p className="mt-1 text-sm font-bold">{lamps ? `🔦 ${lamps} lights` : '👀 You can see everything'}</p>
    </button>; })}</div>
    <Button variant="ghost" onClick={onExit}><ArrowLeft />All games</Button>
  </div>;
}

function DiveRun({ dive, stage, rules, random, onDone }: { dive: Dive; stage: Stage; rules: OceanRules; random?: (() => number) | undefined; onDone: (r: Result) => void }) {
  const [waves] = useState<Wave[]>(() => makeDive(dive, random ?? Math.random, rules.items));
  const [i, setI] = useState(0), [t, setT] = useState(0), [lane, setLane] = useState(1), [flash, setFlash] = useState<string | null>(null);
  const [lit, setLit] = useState(false), [lamps, setLamps] = useState(rules.lamps);
  const laneRef = useRef(1), litRef = useRef(false), lampsRef = useRef(rules.lamps);
  const stats = useRef({ treasure: 0, hearts: 3, wrong: 0, caught: 0, choices: [] as Choice[] });
  laneRef.current = lane;
  const murky = dive.murk > 0;
  const total = waves.filter((w) => w.thing.kind === 'treasure').length;
  const move = (d: number) => setLane((l) => Math.max(0, Math.min(LANES - 1, l + d)));
  const shine = () => { if (!murky || litRef.current || lampsRef.current <= 0) return; litRef.current = true; lampsRef.current -= 1; setLit(true); setLamps(lampsRef.current); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      // Space is always the light. On the light button itself the button's own press does it, so it is not used twice.
      if (e.key === 'l' || e.key === 'L' || (e.key === ' ' && !(e.target as HTMLElement | null)?.closest?.('[data-shine]'))) { e.preventDefault(); shine(); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const w = waves[i]; if (!w) return;
    let raf = 0; const start = performance.now();
    const tick = (now: number) => {
      const p = (now - start) / rules.ms;
      if (p < 1) { setT(p); raf = requestAnimationFrame(tick); return; }
      const s = stats.current, hit = laneRef.current === w.lane, treasure = w.thing.kind === 'treasure', good = hit === treasure;
      s.choices.push({ thing: w.thing, sonar: w.sonar, lit: litRef.current, good });
      if (!w.sonar.right) { s.wrong++; if (good) s.caught++; }
      if (hit && treasure) s.treasure++; else if (hit) s.hearts--;
      const what = `${w.thing.name} ${w.thing.emoji}`;
      setFlash(`${hit ? (treasure ? `+1 ${what}!` : `Ouch! A ${what}!`) : treasure ? `That was a ${what}. Missed it!` : `Phew! You dodged a ${what}.`}${w.sonar.right ? '' : ' My sonar was wrong!'}`);
      litRef.current = false; setLit(false);
      if (s.hearts <= 0 || i + 1 >= waves.length) onDone({ ...s, total, lamps: rules.lamps, lampsLeft: lampsRef.current });
      else { setT(0); setI(i + 1); }
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = waves[i]; if (!w) return null;
  const sure = w.sonar.pct >= SURE, showSonar = t > 0.1, hidden = murky && !lit;
  const laneTop = (l: number) => `${(l + 0.5) * (100 / LANES)}%`;
  const label = w.sonar.label;
  const line = !showSonar ? 'Pinging my sonar…'
    : lit ? `Your light shows a ${w.thing.name}!${w.sonar.right ? '' : ' My sonar got that one wrong.'}`
    : sure ? (rules.meter === 'words' ? `I’m sure it’s ${label}!` : `I’m ${w.sonar.pct}% sure it’s ${label}!`)
    : rules.meter === 'words' ? (lamps > 0 ? 'Hmm, I’m not sure. Shine your light!' : 'Hmm, I’m not sure. You choose!')
    : rules.meter === 'hint' ? (lamps > 0 ? `Only ${w.sonar.pct}% sure it’s ${label}. Shine your light to check!` : `Only ${w.sonar.pct}% sure it’s ${label}. No light left. You choose!`)
    : `${w.sonar.pct}% sure it’s ${label}. Trust it, or check?`;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2 text-lg font-bold">
      <span>{dive.emoji} {dive.name} · {i + 1}/{waves.length}</span>
      <span className="flex items-center gap-3"><span>💎 {stats.current.treasure}</span>{murky && <span aria-label={`${lamps} lights left`}>🔦 {lamps}</span>}<span className="flex" aria-label={`${stats.current.hearts} hearts left`}>{[0, 1, 2].map((n) => <Heart key={n} className={cn('size-6', n < stats.current.hearts ? 'fill-destructive text-destructive' : 'text-muted-foreground')} />)}</span></span>
    </div>
    <div className="ocean-sea relative aspect-[16/9] w-full overflow-hidden rounded-lg border-4 border-border" style={{ ['--murk' as string]: dive.murk }} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); setLane(Math.min(LANES - 1, Math.floor(((e.clientY - r.top) / r.height) * LANES))); }}>
      <img src={ocean} width={1536} height={1024} alt="" className="adventure-world" />
      <div className="ocean-murk absolute inset-0" />
      {[12, 30, 55, 72, 88].map((x, n) => <span key={x} className="ocean-bubble absolute bottom-0 size-3 rounded-full" style={{ left: `${x}%`, animationDelay: `${n * 0.7}s` }} />)}
      <div className="ocean-sub absolute left-[3%] -translate-y-1/2 transition-[top] duration-150" style={{ top: laneTop(lane) }} aria-label="Your submarine"><img src={submarine} width={816} height={816} alt="" /><span className={cn('ocean-beam absolute left-full top-1/2 h-8 w-24 -translate-y-1/2', lit && 'ocean-beam-lit')} /></div>
      <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: `clamp(4.6rem, ${100 - t * 84}%, calc(100% - 4.6rem))`, top: laneTop(w.lane) }}>
        {showSonar && <div className={cn('mb-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold shadow-soft sm:text-sm', label === 'treasure' ? 'bg-play-mint' : 'bg-play-coral', !sure && rules.meter !== 'number' && 'ocean-unsure')}>
          {WORD[label]} · {rules.meter === 'words' ? (sure ? 'Sure!' : 'Not sure 🤔') : `${w.sonar.pct}%${!sure && rules.meter === 'hint' ? ' 🤔' : ''}`}</div>}
        {hidden ? <span className="ocean-mystery mx-auto" role="img" aria-label="Something hidden in the dark water">?</span> : <span className={cn('block text-5xl sm:text-6xl', lit && 'ocean-lit')} role="img" aria-label={w.thing.name}>{w.thing.emoji}</span>}
      </div>
      {flash && <div key={i} role="status" className="story-word absolute left-1/2 top-3 w-max max-w-[94%] -translate-x-1/2 rounded-full bg-card px-3 py-1 text-center text-sm font-bold sm:text-base">{flash}</div>}
    </div>
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <div className="flex flex-col gap-2"><Button size="lg" variant="outline" aria-label="Up" onClick={() => move(-1)}><ArrowUp /></Button><Button size="lg" variant="outline" aria-label="Down" onClick={() => move(1)}><ArrowDown /></Button></div>
      <div className="flex min-w-0 items-center gap-2 rounded-lg bg-card p-3"><Bugley stage={stage} expression={showSonar && !sure ? 'thinking' : 'curious'} size={56} className="shrink-0" />
        <p className="min-w-0 text-sm sm:text-base" aria-live="polite">{line}</p></div>
      {murky && <Button size="lg" data-shine className="col-span-2 min-h-14 sm:col-span-1" disabled={lit || lamps <= 0} onClick={shine}><Flashlight />{lamps > 0 ? `Shine my light · ${lamps} left` : 'No light left'}</Button>}
    </div>
  </div>;
}
