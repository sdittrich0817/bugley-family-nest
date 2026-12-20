import { useEffect, useState } from 'react';
import { ArrowLeft, Brain, Repeat, RotateCcw, Search, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { THINGS, DETECTIVE_PAR, ROUND_MS, detectiveRules, detectiveVerdict, narrow, offerQuestions, splitGrade, type Question, type SplitGrade, type Thing } from '@/lib/guess-garden';
import { useScrollTopOn } from '@/lib/scroll';
import { GameFinish } from './kit';
import { Piece } from './pieces';
import { cn } from '@/lib/utils';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Clue = { text: string; yes: boolean; before: number; after: number; grade: SplitGrade };
const GRADE: Record<SplitGrade, string> = {
  great: 'Super clue! It split the pictures nearly in half.',
  ok: 'Good clue. It crossed out a fair few.',
  small: 'That clue only fits a few pictures. Try one that splits the group in two!',
};

/** Swap roles: Bugley keeps a secret picture and the child chooses the clue questions that narrow it down. */
export function GuessDetective({ stage, band, random = Math.random, best, onSolved, onSwap, onExit }: { stage: Stage; band?: string | undefined; random?: (() => number) | undefined; best: number | null; onSolved: (count: number) => void; onSwap: () => void; onExit: () => void }) {
  const rules = detectiveRules(band);
  const fresh = () => { const secret = THINGS[Math.floor(random() * THINGS.length)] ?? THINGS[0]!; return { secret, offer: offerQuestions(THINGS, [], rules.choices, random) }; };
  const [round, setRound] = useState(fresh);
  const [pool, setPool] = useState<Thing[]>(THINGS), [asked, setAsked] = useState<string[]>([]), [trail, setTrail] = useState<Clue[]>([]);
  const [count, setCount] = useState(0), [note, setNote] = useState(''), [phase, setPhase] = useState<'ask' | 'solved' | 'break'>('ask');
  const [started, setStarted] = useState(() => Date.now());
  const [offer, setOffer] = useState<Question[]>(round.offer);
  useScrollTopOn(`detective-${phase}`);
  useEffect(() => {
    if (phase !== 'ask') return;
    const timer = window.setTimeout(() => setPhase('break'), Math.max(0, ROUND_MS - (Date.now() - started)));
    return () => window.clearTimeout(timer);
  }, [phase, started]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); }, []);
  function again() { const next = fresh(); setRound(next); setOffer(next.offer); setPool(THINGS); setAsked([]); setTrail([]); setCount(0); setNote(''); setStarted(Date.now()); setPhase('ask'); }
  function ask(q: Question) {
    const yes = round.secret.clues.includes(q.id), next = narrow(pool, q.id, yes ? 'yes' : 'no'), ids = [...asked, q.id], grade = splitGrade(pool, q.id);
    setTrail(t => [...t, { text: q.text, yes, before: pool.length, after: next.length, grade }]);
    setPool(next); setAsked(ids); setCount(c => c + 1); setOffer(offerQuestions(next, ids, rules.choices, random));
    setNote(`${yes ? 'Yes!' : 'No!'} ${pool.length - next.length} crossed out, ${next.length} left. ${next.length === 1 ? 'Only one picture fits. Tap it!' : GRADE[grade]}`);
  }
  function guess(t: Thing) {
    if (t === round.secret) { onSolved(count); setPhase('solved'); return; }
    setPool(p => p.filter(x => x !== t)); setCount(c => c + 1);
    setOffer(offerQuestions(pool.filter(x => x !== t), asked, rules.choices, random));
    setNote(`Not the ${t.name}! That guess counted as a question. Clues can cross out lots of pictures at once.`);
  }
  const line = phase === 'solved' ? `You found my secret in ${count} ${count === 1 ? 'question' : 'questions'}! ${detectiveVerdict(count)}`
    : phase === 'break' ? 'Let’s take a little break! Every clue crossed some pictures out.'
    : note || `My turn to keep a secret! Pick a clue question. Can you find my picture in ${DETECTIVE_PAR + 1} questions or fewer?`;
  function speak() { if (!('speechSynthesis' in window)) return; window.speechSynthesis.cancel(); const s = new SpeechSynthesisUtterance(line); s.rate = 0.9; window.speechSynthesis.speak(s); }
  return <div className="space-y-5">
    <div className="flex items-center gap-3"><div className="shrink-0 arcade-bob"><Bugley size={96} stage={stage} expression={phase === 'solved' ? 'celebrating' : 'happy'} glow /></div><p aria-live="polite" className="min-w-0 flex-1 font-display text-xl leading-snug">{line}</p><Button size="icon" variant="outline" aria-label="Hear Bugley" onClick={speak}><Volume2 /></Button></div>
    {phase === 'ask' && <>
      <div className="flex flex-wrap items-center justify-between gap-2 font-bold"><span><Search className="mr-1 inline size-5" />You’re the detective</span><span>Questions: {count} · {pool.length} {pool.length === 1 ? 'picture' : 'pictures'} left</span></div>
      {offer.length > 0 && pool.length > 1 && <div className="guess-question space-y-3 px-3 py-5"><h3 className="text-center text-xl">Which clue will you ask?</h3>
        <div className={cn('grid gap-2', rules.choices > 3 ? 'sm:grid-cols-2' : 'sm:grid-cols-3')}>{offer.map(q => { const yes = pool.filter(t => t.clues.includes(q.id)).length; return <Button key={q.id} variant="outline" className="h-auto min-h-16 flex-col gap-1 whitespace-normal bg-card px-3 py-2 text-base" onClick={() => ask(q)}>
          <span><span aria-hidden="true" className="mr-1 text-2xl">{q.emoji}</span>{q.text}</span>
          {rules.hint && <span className="flex w-full items-center gap-1 text-xs font-normal" aria-label={`Yes fits ${yes} pictures, no fits ${pool.length - yes}`}><span>yes</span><span className="flex h-2 flex-1 overflow-hidden rounded-full bg-muted"><span className="bg-primary" style={{ width: `${(yes / pool.length) * 100}%` }} /></span><span>no</span></span>}
        </Button>; })}</div>
        {rules.hint && <p className="text-center text-xs text-muted-foreground">The bar shows how each clue splits the pictures that are left. Half and half is the strongest clue.</p>}
      </div>}
      <p className="text-sm font-bold">{pool.length > 1 ? 'Think you know? Tap a picture to guess. A wrong guess counts as a question!' : 'One picture left. Tap it!'}</p>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label="Pictures that still fit">{THINGS.map(t => pool.includes(t)
        ? <button type="button" key={t.name} aria-label={`Guess ${t.name}`} className={cn('game-tile guess-tile flex min-h-20 flex-col items-center gap-0.5 px-1 py-2', pool.length === 1 && 'game-tile-on game-glow')} onClick={() => guess(t)}><Piece name={t.name} fallback={t.emoji} size={44} /><span className="text-center text-xs font-bold">{t.name}</span></button>
        : <div key={t.name} className="game-tile game-tile-out guess-tile flex min-h-20 flex-col items-center justify-center gap-0.5 px-1 py-2"><Piece name={t.name} fallback={t.emoji} size={44} /><span className="text-center text-xs font-bold">{t.name}</span></div>)}</div>
    </>}
    {phase !== 'ask' && <GameFinish stage={stage} mood={phase === 'solved' ? 'celebrating' : 'happy'} title={phase === 'solved' ? `It was the ${round.secret.name}!` : 'Clue break!'} testId="detective-done"
      stats={phase === 'solved' ? [`${count} ${count === 1 ? 'question' : 'questions'}`, ...(best !== null ? [`Your best: ${best} ${best === 1 ? 'question' : 'questions'} · My splitter brain: about ${DETECTIVE_PAR}`] : [])] : []}
      note={{ title: 'AI discovery', body: 'A clue that splits the pictures in half always crosses out a lot, whatever the answer is. That’s how a decision tree, a simple kind of computer brain, finds answers fast.' }}
      kind="My garden brain is a small set of rules, not a big AI."
      actions={[{ label: 'New secret', icon: <RotateCcw />, onClick: again, primary: true }, { label: 'Bugley guesses', icon: <Repeat />, onClick: onSwap }, { label: 'All games', icon: <ArrowLeft />, onClick: onExit }]}>
      {phase === 'solved' && <Piece name={round.secret.name} fallback={round.secret.emoji} size={96} className="game-pop mx-auto" />}
      {trail.length > 0 && <ol className="mx-auto w-full max-w-lg space-y-1 text-left text-sm" aria-label="Your clue trail">{trail.map((c, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-border py-1"><span>{i + 1}. {c.text} <b>{c.yes ? 'Yes' : 'No'}</b></span><span className="flex items-center gap-2 font-bold tabular-nums"><span className="flex h-2 w-16 overflow-hidden rounded-full bg-muted" aria-hidden><span className="bg-primary" style={{ width: `${(c.after / c.before) * 100}%` }} /></span>{c.before} → {c.after} {c.grade === 'great' ? '⭐' : ''}</span></li>)}</ol>}
    </GameFinish>}
    {phase === 'ask' && <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={onSwap}><Repeat />Swap: Bugley guesses</Button><Button variant="ghost" onClick={onExit}><ArrowLeft />All games</Button></div>}
  </div>;
}
