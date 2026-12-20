import { useEffect, useState } from 'react';
import { ArrowRight, Check, RotateCcw, Volume2, X } from 'lucide-react';
import { GameFinish } from './kit';
import { Piece } from './pieces';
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

const SCENE_ART: Record<string, { icon: string; bag: string }> = { lunch: { icon: 'lunch box', bag: 'lunch box' }, baseball: { icon: 'baseball', bag: 'backpack' }, beach: { icon: 'beach ball', bag: 'bag' }, bedtime: { icon: 'moon', bag: 'bed' } };
const plainText = (t: string) => t.replace(/\s?\p{Extended_Pictographic}\uFE0F?/gu, '');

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

  const art = SCENE_ART[scene.id] ?? { icon: 'lunch box', bag: 'backpack' };
  const shownSay = plainText(say);
  const learnt = [...examples, ...lessons];
  const because = phase === 'test' && shown?.because ? shown.because.item.name : undefined;
  const tap = (yes: boolean) => (phase === 'teach' ? show(yes) : answer(yes));
  /** A sorting bin is both the answer button and Bugley's memory: everything the child showed him sits inside it. */
  const Bin = ({ yes }: { yes: boolean }) => { const inside = learnt.filter((e) => e.yes === yes); return <button type="button" disabled={!card || (phase === 'test' && !!shown)} onClick={() => tap(yes)} aria-label={`${word(yes)} ${inside.length ? `Bugley was shown ${inside.length} here.` : ''}`.trim()}
    className={cn('game-tile teach-bin flex min-h-28 flex-col items-center gap-1 p-2 disabled:opacity-100', yes ? 'teach-bin-yes' : 'teach-bin-no')}>
    <span className="flex items-center gap-2 font-display text-xl"><span className="text-3xl" aria-hidden>{yes ? scene.yesEmoji : scene.noEmoji}</span>{word(yes)}</span>
    <span className="flex min-h-10 flex-wrap justify-center gap-1" aria-hidden>{inside.map((e, k) => <span key={e.item.name} className={cn('teach-chip', k === inside.length - 1 && phase === 'teach' && 'game-drop', because === e.item.name && 'teach-chip-why game-glow')}><Piece name={e.item.name} fallback={e.item.emoji} size={34} /></span>)}</span>
    <span className="text-xs font-bold opacity-70">{inside.length ? 'Bugley remembers these' : phase === 'teach' ? 'Tap to put it here' : 'Nothing shown yet'}</span>
  </button>; };

  if (phase === 'done') { const stars = packStars(finalRight, answers.length || 1); return <div className="teach-adventure">
    <GameFinish art={clubhouse} stage={stage} mood={timedOut ? 'happy' : 'celebrating'} brief={band === 'sprouts'} title={timedOut ? 'Clubhouse break!' : 'All packed!'} stars={timedOut ? undefined : stars} testId="teach-done"
      stats={timedOut ? [] : lessons.length > 0 ? [`First try ${firstRight} of ${answers.length}`, `After your lesson ${finalRight} of ${answers.length}`] : [`Bugley got ${finalRight} of ${answers.length}`]}
      note={{ title: timedOut ? 'Time for a clubhouse break!' : 'Bugley only knows what you showed him.', body: timedOut ? 'I only know the things you showed me.' : 'He copies things that look alike: the same kind, or the same color.' }}
      kind="Here he is a tiny pretend learner with two simple rules. Real AI learns from millions of examples, but it also only knows what it was shown."
      actions={[{ label: 'Play again', icon: <RotateCcw />, onClick: () => pick(scene), primary: true }, { label: 'Pick another day', onClick: () => setPhase('pick') }, ...(onExit ? [{ label: 'All games', onClick: onExit }] : [])]}>
      {packed.length > 0 && <div className="flex flex-wrap items-center justify-center gap-1" aria-label={`Packed: ${packed.map((e) => e.item.name).join(', ')}`}><Piece name={art.bag} size={56} />{packed.map((e) => <Piece key={e.item.name} name={e.item.name} fallback={e.item.emoji} size={40} className="game-pop" />)}</div>}
    </GameFinish>
  </div>; }

  return <div className="teach-adventure space-y-3">
    {phase === 'pick' && <div className="adventure-panorama"><img src={clubhouse} width={1536} height={1024} alt="An explorer clubhouse ready for lunch, sports and beach adventures" /><div className="adventure-panorama-title"><h2 className="text-3xl">Teach Bugley</h2></div></div>}
    {phase !== 'pick' && <div className="game-hud">
      <span className="game-chip"><Piece name={art.icon} size={22} />{scene.title}</span>
      <span className="game-chip">{phase === 'teach' ? `Show me ${Math.min(examples.length + 1, rules.teach)} of ${rules.teach}` : phase === 'test' ? `Bugley's try ${n + 1} of ${deck.test.length} · ⭐ ${first.filter((m) => m.right).length}` : phase === 'fix' ? `Teach again ${lessons.length} of ${allowed}` : 'Bugley tries again'}</span>
    </div>}
    <div className="flex flex-wrap items-center gap-3">
      <div className={cn('shrink-0', 'arcade-bob')}><Bugley stage={stage} expression={mood} glow size={88} /></div>
      <p key={say} aria-live="polite" className="step-enter order-last min-w-0 basis-full rounded-2xl rounded-tl-none border-2 border-border bg-card p-3 font-display text-lg leading-snug sm:order-none sm:flex-1 sm:basis-0">{shownSay}</p>
      <Button size="icon" variant="outline" className="ml-auto sm:ml-0" aria-label="Hear Bugley" onClick={() => speak(say)}><Volume2 /></Button>
    </div>

    {phase === 'pick' && <><p className="text-center font-bold">Show Bugley what you like. Then test him!</p><div className="grid grid-cols-2 gap-3">{SCENES.map((s) => <button type="button" key={s.id} onClick={() => pick(s)} className="game-tile teach-day flex flex-col items-center gap-1 p-4 text-center">
      <Piece name={SCENE_ART[s.id]?.icon ?? 'lunch box'} fallback={s.emoji} size={72} /><span className="font-display text-xl">{s.title}</span>
    </button>)}</div></>}

    {phase === 'teach' && rules.choose && !chosen && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Things you can show Bugley">{shelf.map((x) => { const used = examples.find((e) => e.item === x); return <button type="button" key={x.name} disabled={!!used} aria-label={used ? `${x.name}, shown` : `Show Bugley the ${x.name}`} onClick={() => setChosen(x)} className={cn('game-tile flex min-h-20 flex-col items-center gap-0.5 px-1 py-2', used && 'game-tile-out')}><Piece name={x.name} fallback={x.emoji} size={44} /><span className="text-xs font-bold capitalize">{x.name}</span></button>; })}</div>}

    {(phase === 'teach' || phase === 'test') && <div className="teach-bench"><img src={clubhouse} width={1536} height={1024} alt="" className="adventure-world" />
      <div className="relative grid grid-cols-2 items-stretch gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4">
        <Bin yes />
        <div className="order-first col-span-2 flex min-h-40 items-center justify-center md:order-none md:col-span-1">{card ? <div key={`${phase}-${n}-${card.name}`} className={cn('teach-item game-tile relative flex flex-col items-center px-8 py-3', shown ? (shown.right ? 'game-pop teach-right' : 'game-shake teach-wrong') : 'game-drop')}>
          <Piece name={card.name} fallback={card.emoji} size={112} />
          <span className="font-display text-2xl capitalize">{card.name}</span>
          {phase === 'test' && <span key={shown ? 'open' : 'shut'} className={cn('teach-secret absolute -right-5 -top-4 flex items-center gap-1 rounded-xl border-2 px-3 py-1 font-display text-lg', shown && 'game-flip', shown ? (shown.right ? 'teach-secret-right' : 'teach-secret-wrong') : '')} aria-label={shown ? `Bugley guessed ${word(shown.guess)}` : 'Bugley’s guess is hidden'}>{shown ? <><span aria-hidden>{shown.guess ? scene.yesEmoji : scene.noEmoji}</span>{shown.right ? <Check className="size-5" aria-hidden /> : <X className="size-5" aria-hidden />}</> : <><span aria-hidden>🤫</span>?</>}</span>}
        </div> : <p className="rounded-xl bg-card px-4 py-3 text-center font-bold">Pick something to show Bugley.</p>}</div>
        <Bin yes={false} />
      </div>
    </div>}
    {phase === 'test' && !shown && <p className="text-center text-sm font-bold">Tell Bugley the real answer. Then see his guess!</p>}
    {phase === 'teach' && rules.choose && chosen && <Button variant="ghost" onClick={() => setChosen(null)}>Pick a different thing</Button>}
    {phase === 'test' && shown && <Button size="lg" className="h-16 w-full text-xl" onClick={next}>Next <ArrowRight /></Button>}

    {phase === 'fix' && <div className="space-y-3">
      <p className="text-center text-sm font-bold">Bugley’s mistakes ({lessons.length} of {allowed} picked)</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{missed.map((m) => { const picked = lessons.some((l) => l.item === m.item); return <button type="button" key={m.item.name} disabled={picked} aria-label={`Teach Bugley the ${m.item.name}`} onClick={() => teachAgain(m)} className={cn('game-tile flex min-h-28 flex-col items-center gap-1 px-2 py-3 disabled:opacity-100', picked && 'game-tile-on')}>
        <Piece name={m.item.name} fallback={m.item.emoji} size={56} /><span className="font-bold capitalize">{m.item.name}</span>
        <span className="flex items-center gap-2 text-xs font-bold"><span>You {m.yes ? scene.yesEmoji : scene.noEmoji}</span><span className="teach-miss">Bugley {m.guess ? scene.yesEmoji : scene.noEmoji}</span></span>
        {picked && <span className="game-pop absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-4" aria-hidden /></span>}
      </button>; })}</div>
      <p className="text-center text-sm">Tip: one good example can fix more than one mistake.</p>
    </div>}

    {phase === 'retest' && <div className="space-y-3 rounded-xl bg-card p-4 text-center step-enter">
      <p className="font-display text-2xl">First try {firstRight} of {answers.length} <ArrowRight className="inline size-6" /> Now {finalRight} of {answers.length}</p>
      <ul className="flex flex-wrap justify-center gap-2" aria-label="Bugley’s quiz again">{after.map((m, k) => { const was = first[k]?.right ?? false; return <li key={m.item.name} className={cn('teach-again flex flex-col items-center rounded-xl border-2 px-2 py-1', m.right ? (was ? 'border-border' : 'teach-fixed game-pop') : 'teach-still')} aria-label={`${m.item.name}: ${m.right ? (was ? 'right both times' : 'fixed') : 'still wrong'}`}>
        <Piece name={m.item.name} fallback={m.item.emoji} size={44} /><span className="flex items-center gap-1 text-xs font-bold">{m.right ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}{m.right ? (was ? 'right' : 'fixed') : 'still wrong'}</span></li>; })}</ul>
      {bonus.length > 0 && <p className="font-bold">Your example also fixed the {bonus.map((m) => m.item.name).join(' and ')}! Bugley used what he learned on something new.</p>}
      {couldBeBetter && <p className="text-sm">A different example could have fixed even more. Play again and hunt for it!</p>}
      {finalRight < answers.length && !couldBeBetter && <p className="text-sm">Bugley still misses some. He only knows what you show him.</p>}
      <Button size="lg" className="h-16 w-full text-xl" onClick={() => finish(finalRight)}>See my stars <ArrowRight /></Button>
    </div>}
  </div>;
}
