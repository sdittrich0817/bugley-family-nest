import { useEffect, useState } from 'react';
import { ArrowRight, RotateCcw, Star, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { SCENES, TEACH_ROUND_MS, bestLesson, deal, mark, packStars, rightCount, teachRules, whyLine, type Example, type Item, type Marked, type Scene } from '@/lib/pack-teach';
import { useScrollTopOn } from '@/lib/scroll';
import { cn } from '@/lib/utils';
import clubhouse from '@/assets/games/world-teach.jpg';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Phase = 'pick' | 'teach' | 'test' | 'fix' | 'retest' | 'done';

function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[^\p{L}\p{N}\s.,!?'’]/gu, ''));
  u.rate = 0.95; u.pitch = 1.2; window.speechSynthesis.speak(u);
}

function Steps({ at }: { at: number }) {
  return <ol className="flex flex-wrap justify-center gap-2 text-xs font-bold">{['Pick a day', 'Show Bugley', 'Bugley tries', 'Teach again'].map((t, i) => <li key={t} className={cn('rounded-full border-2 px-3 py-1', i === at ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground')}>{i + 1} {t}</li>)}</ol>;
}

/**
 * Teach Bugley your choices for an everyday job, then test what he learned. Bugley guesses in secret,
 * the child answers first, and his mistakes become the next lesson: one more good example, then he tries again.
 */
export function TeachLab({ stage, band, onExit, onWin, random }: { stage: Stage; band?: string | undefined; onExit?: (() => void) | undefined; onWin: (stars: number) => void; random?: (() => number) | undefined }) {
  const rules = teachRules(band);
  const [phase, setPhase] = useState<Phase>('pick');
  const [scene, setScene] = useState<Scene>(SCENES[0]!);
  const [deck, setDeck] = useState<{ teach: Item[]; test: Item[] }>({ teach: [], test: [] });
  const [shelf, setShelf] = useState<Item[]>([]), [chosen, setChosen] = useState<Item | null>(null);
  const [n, setN] = useState(0), [examples, setExamples] = useState<Example[]>([]), [answers, setAnswers] = useState<Example[]>([]);
  const [shown, setShown] = useState<Marked | null>(null), [lessons, setLessons] = useState<Example[]>([]);
  const [started, setStarted] = useState<number | null>(null), [timedOut, setTimedOut] = useState(false);
  useScrollTopOn(`teach-${phase}`);
  const active = phase !== 'pick' && phase !== 'done';
  useEffect(() => {
    if (!active || started === null) return;
    const timer = window.setTimeout(() => { setTimedOut(true); setPhase('done'); }, Math.max(0, TEACH_ROUND_MS - (Date.now() - started)));
    return () => clearTimeout(timer);
  }, [active, started]);
  useEffect(() => () => { if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);

  const card = phase === 'teach' ? (rules.choose ? chosen ?? undefined : deck.teach[n]) : phase === 'test' ? deck.test[n] : undefined;
  const first = mark(examples, answers), missed = first.filter((m) => !m.right);
  const after = mark([...examples, ...lessons], answers);
  const firstRight = first.filter((m) => m.right).length, finalRight = after.filter((m) => m.right).length;
  const allowed = Math.min(rules.lessons, missed.length);
  const packed = [...examples, ...lessons].filter((e) => e.yes);
  const word = (yes: boolean) => (yes ? scene.yes : scene.no);
  const plain = (yes: boolean) => word(yes).replace(/[!.]+$/, '');

  function pick(s: Scene) {
    const d = deal(s, random, rules.teach, rules.test);
    setScene(s); setDeck(d); setShelf([...d.teach, ...d.test, ...s.items.filter((x) => !d.teach.includes(x) && !d.test.includes(x))]);
    setChosen(null); setN(0); setExamples([]); setAnswers([]); setShown(null); setLessons([]); setTimedOut(false); setStarted(Date.now()); setPhase('teach');
  }
  function show(yes: boolean) {
    if (!card) return;
    const next = [...examples, { item: card, yes }];
    setExamples(next); setChosen(null);
    if (next.length < rules.teach) { setN(n + 1); return; }
    // When the child chose the lessons, Bugley is quizzed on things he was not shown.
    if (rules.choose) setDeck({ teach: next.map((e) => e.item), test: shelf.filter((x) => !next.some((e) => e.item === x)).slice(0, rules.test) });
    setN(0); setPhase('test');
  }
  function answer(yes: boolean) {
    if (!card || shown) return;
    const [m] = mark(examples, [{ item: card, yes }]);
    if (m) { setShown(m); setAnswers((a) => [...a, { item: card, yes }]); }
  }
  function next() {
    setShown(null);
    if (n + 1 < deck.test.length) { setN(n + 1); return; }
    if (missed.length && rules.lessons > 0) setPhase('fix'); else finish(firstRight);
  }
  function teachAgain(m: Marked) {
    const more = [...lessons, { item: m.item, yes: m.yes }];
    setLessons(more); if (more.length >= allowed) setPhase('retest');
  }
  function finish(right: number) { setPhase('done'); onWin(packStars(right, deck.test.length)); }

  const lessonNames = lessons.map((l) => l.item.name).join(' and ');
  const bonus = missed.filter((m) => !lessons.some((l) => l.item === m.item) && after.find((x) => x.item === m.item)?.right);
  const couldBeBetter = phase === 'retest' && lessons.length === 1 && bestLesson(examples, answers) > finalRight;
  const mood = phase === 'done' ? 'celebrating' : shown ? (shown.right ? 'celebrating' : 'oops') : phase === 'retest' ? (finalRight > firstRight ? 'celebrating' : 'curious') : phase === 'test' ? 'thinking' : 'curious';
  const say = phase === 'pick' ? 'Where are we going today? Pick one!'
    : phase === 'teach' ? (rules.choose
      ? (chosen ? `The ${chosen.name}! What do you say?` : examples.length === 0 ? `${scene.story} Choose ${rules.teach} things to show me. Pick different kinds, so I learn more!` : `Show me another! ${rules.teach - examples.length} to go.`)
      : (n === 0 ? scene.story : 'And this one?'))
    : phase === 'test' ? (shown ? `${shown.right ? `Yay! I guessed ${plain(shown.guess)} too.` : `Oops! I guessed ${plain(shown.guess)}.`} ${whyLine(shown)}` : 'I made my guess. Shh, it’s a secret! What do YOU say?')
    : phase === 'fix' ? `I got ${firstRight} of ${answers.length} right. Help me fix my mistakes! Pick ${allowed === 1 ? 'ONE thing' : `${allowed} things`} to teach me. Which will help the most?`
    : phase === 'retest' ? (finalRight > firstRight ? `You showed me the ${lessonNames}. Now I get ${finalRight} of ${answers.length} right!` : `You showed me the ${lessonNames}. I still get ${finalRight} of ${answers.length} right.`)
    : timedOut ? 'Time for a clubhouse break! I only know the things you showed me.'
    : `I got ${finalRight} of ${answers.length} right, just from your examples!`;

  return <div className="teach-adventure space-y-4">
    {phase === 'pick' && <div className="adventure-panorama"><img src={clubhouse} width={1536} height={1024} alt="An explorer clubhouse ready for lunch, sports and beach adventures" /><div className="adventure-panorama-title"><h2 className="text-3xl">Teach Bugley</h2></div></div>}
    <Steps at={phase === 'pick' ? 0 : phase === 'teach' ? 1 : phase === 'test' ? 2 : 3} />
    <div className="flex flex-wrap items-center gap-3">
      <div className={cn('shrink-0', phase === 'done' ? 'animate-bounce' : 'arcade-bob')}><Bugley stage={stage} expression={mood} glow size={96} /></div>
      <p key={say} aria-live="polite" className="step-enter order-last min-w-0 basis-full rounded-3xl sm:order-none sm:flex-1 sm:basis-0 rounded-tl-none border-2 border-border bg-card p-3 font-display text-lg leading-snug">{say}</p>
      <Button size="icon" variant="outline" className="ml-auto sm:ml-0" aria-label="Hear Bugley" onClick={() => speak(say)}><Volume2 /></Button>
    </div>

    {phase === 'pick' && <><p className="text-center text-sm font-bold">Show Bugley what you like. Then test him. Can you teach him to copy you?</p><div className="grid grid-cols-2 gap-3">{SCENES.map((s) => <Button key={s.id} variant="outline" onClick={() => pick(s)} className="teach-day h-auto flex-col whitespace-normal border-2 p-5 text-center transition hover:-translate-y-1 hover:border-primary active:scale-95">
      <span className="block text-6xl">{s.emoji}</span><span className="mt-2 block font-display text-xl">{s.title}</span>
    </Button>)}</div></>}

    {(phase === 'teach' || phase === 'test') && <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-card px-3 py-2 text-sm font-bold">
      <span>{scene.emoji} {scene.title}</span>
      <span>{phase === 'teach' ? `Show me ${Math.min(examples.length + 1, rules.teach)} of ${rules.teach}` : `Bugley's try ${n + 1} of ${deck.test.length} · ⭐ ${first.filter((m) => m.right).length}`}</span>
    </div>}

    {phase === 'teach' && rules.choose && !chosen && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Things you can show Bugley">{shelf.map((x) => { const used = examples.find((e) => e.item === x); return <Button key={x.name} variant="outline" disabled={!!used} aria-label={used ? `${x.name}, shown` : `Show Bugley the ${x.name}`} onClick={() => setChosen(x)} className={cn('h-auto min-h-20 flex-col gap-1 whitespace-normal rounded-lg px-1 py-2', used && 'opacity-50')}><span className="text-3xl">{x.emoji}</span><span className="text-xs capitalize">{x.name}</span>{used && <span className="text-xs">{used.yes ? scene.yesEmoji : scene.noEmoji}</span>}</Button>; })}</div>}

    {card && <>
      <div className="teach-bench"><img src={clubhouse} width={1536} height={1024} alt="" className="adventure-world" />
      <div key={`${phase}-${n}-${card.name}`} className={cn('teach-item relative mx-auto flex w-fit flex-col items-center rounded-lg bg-card px-10 py-5 step-enter', shown?.right === true && 'ring-4 ring-primary', shown?.right === false && 'ring-4 ring-destructive')}>
        <span className="text-8xl leading-none">{card.emoji}</span>
        <span className="mt-2 font-display text-2xl capitalize">{card.name}</span>
        {phase === 'test' && <span className="absolute -top-3 -right-4 rounded-full border-2 border-border bg-card px-3 py-1 font-display text-lg shadow-soft" aria-label={shown ? `Bugley guessed ${word(shown.guess)}` : 'Bugley’s guess is hidden'}>{shown ? `${shown.guess ? scene.yesEmoji : scene.noEmoji} ${shown.right ? '✓' : '✗'}` : '🤫 ?'}</span>}
      </div>
      </div>
      {phase === 'test' && !shown && <p className="text-center text-sm font-bold">Tell Bugley the real answer. Then see his guess!</p>}
      {(phase === 'teach' || !shown) && <div className="grid grid-cols-2 gap-3">
        <Button size="lg" className="h-20 whitespace-normal text-xl" onClick={() => phase === 'teach' ? show(true) : answer(true)}><span className="text-3xl">{scene.yesEmoji}</span>{scene.yes}</Button>
        <Button size="lg" variant="outline" className="h-20 whitespace-normal text-xl" onClick={() => phase === 'teach' ? show(false) : answer(false)}><span className="text-3xl">{scene.noEmoji}</span>{scene.no}</Button>
      </div>}
      {phase === 'teach' && rules.choose && <Button variant="ghost" onClick={() => setChosen(null)}>Pick a different thing</Button>}
      {phase === 'test' && shown && <Button size="lg" className="h-16 w-full text-xl" onClick={next}>Next <ArrowRight /></Button>}
    </>}

    {phase === 'fix' && <div className="space-y-3">
      <p className="text-center text-sm font-bold">Bugley’s mistakes ({lessons.length} of {allowed} picked)</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{missed.map((m) => { const picked = lessons.some((l) => l.item === m.item); return <Button key={m.item.name} variant="outline" disabled={picked} aria-label={`Teach Bugley the ${m.item.name}`} onClick={() => teachAgain(m)} className={cn('h-auto min-h-24 flex-col gap-1 whitespace-normal rounded-lg border-2 px-2 py-3', picked && 'border-primary')}>
        <span className="text-4xl">{m.item.emoji}</span><span className="capitalize">{m.item.name}</span><span className="text-xs text-muted-foreground">You: {word(m.yes)} · Bugley: {word(m.guess)}</span>
      </Button>; })}</div>
      <p className="text-center text-xs text-muted-foreground">Tip: one good example can fix more than one mistake.</p>
    </div>}

    {phase === 'retest' && <div className="space-y-3 rounded-lg bg-card p-4 text-center step-enter">
      <p className="font-display text-2xl">First try {firstRight} of {answers.length} <ArrowRight className="inline size-6" /> Now {finalRight} of {answers.length}</p>
      <ul className="flex flex-wrap justify-center gap-2">{missed.map((m) => { const ok = after.find((x) => x.item === m.item)?.right; return <li key={m.item.name} className={cn('rounded-lg border-2 px-3 py-2 text-sm font-bold', ok ? 'border-primary' : 'border-border')}><span className="text-2xl">{m.item.emoji}</span> {ok ? '✅ fixed' : '❌ still wrong'}</li>; })}</ul>
      {bonus.length > 0 && <p className="font-bold">Your example also fixed the {bonus.map((m) => m.item.name).join(' and ')}! Bugley used what he learned on something new.</p>}
      {couldBeBetter && <p className="text-sm">A different example could have fixed even more. Play again and hunt for it!</p>}
      {finalRight < answers.length && !couldBeBetter && <p className="text-sm">Bugley still misses some. He only knows what you show him.</p>}
      <Button size="lg" className="h-16 w-full text-xl" onClick={() => finish(finalRight)}>See my stars <ArrowRight /></Button>
    </div>}

    {(phase === 'teach' || phase === 'test') && packed.length > 0 && <div className="rounded-2xl border-2 border-dashed border-border p-2 text-center" aria-label={`Bugley's ${scene.bag}`}>
      <span className="mr-2 text-2xl">{scene.bag}</span>{packed.map((e, i) => <span key={i} className="text-2xl">{e.item.emoji}</span>)}
    </div>}

    {phase === 'done' && <div className="lab-win space-y-3 rounded-3xl bg-card p-5 text-center step-enter">
      <p className="text-5xl">{scene.bag}{timedOut ? '🌙' : '🎉'}</p>
      {timedOut ? <p className="font-display text-2xl">Clubhouse break!</p> : <>
        <p className="font-display text-2xl">All packed! {packed.map((e) => e.item.emoji).join('')}</p>
        <div className="flex justify-center gap-1" aria-label={`${packStars(finalRight, answers.length || 1)} of 3 stars`}>{[1, 2, 3].map((k) => <Star key={k} className={cn('size-9', k <= packStars(finalRight, answers.length || 1) ? 'fill-primary text-primary' : 'text-muted')} />)}</div>
        {lessons.length > 0 && <p className="font-bold">First try {firstRight} of {answers.length}. After your extra lesson: {finalRight} of {answers.length}.</p>}
      </>}
      <p className="rounded-xl bg-accent p-3 text-sm"><strong>💡 AI secret:</strong> Bugley only knows what you showed him. He copies things that look alike, like the same kind or the same color. Here he is a tiny pretend learner with two simple rules. Real AI learns from millions of examples, but it also only knows what it was shown.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" onClick={() => pick(scene)}><RotateCcw />Play again</Button>
        <Button size="lg" variant="outline" onClick={() => setPhase('pick')}>Pick another day</Button>
        {onExit && <Button size="lg" variant="outline" onClick={onExit}>All games</Button>}
      </div>
    </div>}
  </div>;
}
