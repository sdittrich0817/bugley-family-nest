import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, Leaf, Play, RotateCcw, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { useScrollTopOn } from '@/lib/scroll';
import { cn } from '@/lib/utils';
import { meadowTakeaway } from '@/lib/takeaways';
import { FEATURE_WORD, makeMeadow, meadowDiffers, meadowGuess, meadowMatch, meadowRules, ruleLine, teachMeadow, MEADOW_ROUND_MS, type MeadowCard, type MeadowFeature, type MeadowGuess, type MeadowItem, type MeadowLearning } from '@/lib/memory-meadow';
import meadow from '@/assets/games/world-meadow.jpg';
import butterfly from '@/assets/games/specimen-butterfly.png';
import dragonfly from '@/assets/games/specimen-dragonfly.png';
import ladybird from '@/assets/games/specimen-ladybird.png';
import bee from '@/assets/games/specimen-bee.png';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Try = { right: boolean; lucky: boolean };
const ART = { butterfly, dragonfly, bee, ladybug: ladybird };
const INTRO: MeadowItem = { id: 'intro', name: 'Blue butterfly', kind: 'butterfly', color: 'blue', size: 'big' };
const list = (words: string[]) => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '';
const looking = (f: MeadowFeature[]) => list(f.map((x) => FEATURE_WORD[x]));

/** One existing bug picture per kind, tinted and scaled in CSS so every round can deal different look-alikes. */
function MeadowBug({ item }: { item: MeadowItem }) {
  return <img src={ART[item.kind]} width={816} height={816} className={cn('meadow-bug', `meadow-kind-${item.kind}`, `meadow-tint-${item.color}`, item.size === 'small' && 'meadow-small')} alt={item.name} draggable={false} />;
}

export function MemoryMeadow({ stage, band, onExit, random }: { stage: Stage; band?: string | undefined; onExit: () => void; random?: (() => number) | undefined }) {
  const rules = meadowRules(band);
  const [phase, setPhase] = useState<'menu' | 'peek' | 'play' | 'done'>('menu');
  const [deck, setDeck] = useState<MeadowCard[]>([]), [glance, setGlance] = useState<MeadowFeature>('color'), [selected, setSelected] = useState<number[]>([]), [matched, setMatched] = useState<string[]>([]);
  const [learned, setLearned] = useState<MeadowLearning>([]), [guess, setGuess] = useState<MeadowGuess | null>(null), [tries, setTries] = useState<Try[]>([]), [taught, setTaught] = useState<string[]>([]);
  const [meadows, setMeadows] = useState(0), [started, setStarted] = useState<number | null>(null), [timedOut, setTimedOut] = useState(false);
  const [message, setMessage] = useState('Look at the bugs. Where are their twins?');
  useScrollTopOn(phase === 'done' ? 'meadow-done' : phase === 'menu' ? 'meadow-menu' : 'meadow-board');
  useEffect(() => {
    if (started === null || phase === 'menu' || phase === 'done') return;
    const timer = window.setTimeout(() => { setTimedOut(true); setPhase('done'); }, Math.max(0, MEADOW_ROUND_MS - (Date.now() - started)));
    return () => clearTimeout(timer);
  }, [started, phase]);
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  function say() { if ('speechSynthesis' in window) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(message)); } }
  function start(forget = false) {
    const round = makeMeadow(band, random);
    if (forget) setLearned([]);
    setDeck(round.cards); setGlance(round.glance); setMatched([]); setSelected([]); setGuess(null); setTries([]); setTaught([]); setTimedOut(false); setStarted(Date.now()); setMeadows(n => n + 1);
    setMessage(rules.plain ? 'Look at the bugs. Where are their twins?' : `Look closely: some bugs are look-alikes. At first I only look at ${FEATURE_WORD[round.glance]}.`); setPhase('peek');
  }
  function hide() { setSelected([]); setGuess(null); setMessage('Flip one leaf. Then find the very same bug!'); setPhase('play'); }
  function flip(index: number) {
    const card = deck[index];
    if (!card || phase !== 'play' || selected.length >= 2 || selected.includes(index) || matched.includes(card.item.id)) return;
    if (!selected.length) {
      const g = meadowGuess(card, deck.filter(c => c.key !== card.key && !matched.includes(c.item.id)), glance, learned) ?? null;
      setGuess(g); setSelected([index]);
      setMessage(`A ${card.item.name.toLowerCase()}! I’m looking at ${looking(g?.noticed ?? [glance])}. I picked a leaf in secret. Which leaf hides its twin?`);
      return;
    }
    const firstIndex = selected[0], first = firstIndex === undefined ? undefined : deck[firstIndex];
    if (!first) return;
    setSelected([...selected, index]);
    if (!meadowMatch(first, card)) {
      const differs = meadowDiffers(first.item, card.item);
      setMessage(`Not twins! A ${first.item.name.toLowerCase()} and a ${card.item.name.toLowerCase()}. Check the ${list(differs.map(f => FEATURE_WORD[f]))}. My guess stays secret. Look again!`);
      return;
    }
    const right = guess?.card.item.id === card.item.id, lucky = right && (guess?.tied ?? 1) > 1;
    const lesson = teachMeadow(learned, first, card, guess ?? undefined, glance);
    setTries(t => [...t, { right, lucky }]); setLearned(lesson.learned); setMatched(m => [...m, card.item.id]);
    if (lesson.rule) setTaught(t => [...t, ruleLine(lesson.rule!)]);
    const mine = guess ? `the ${guess.card.item.name.toLowerCase()}` : 'nothing';
    setMessage(right
      ? lucky ? `Twins! I picked that leaf too, but I was lucky: ${guess?.tied} leaves looked the same to me.` : `Twins! I picked that leaf too. Looking at ${looking(guess?.noticed ?? [glance])} was enough.`
      : lesson.rule ? `Twins! My guess was wrong: I picked ${mine}. I only looked at ${looking(guess?.noticed ?? [glance])}. Your pair taught me to check ${FEATURE_WORD[lesson.rule.look]} too.` : `Twins! My guess was wrong: I picked ${mine}.`);
  }
  function next() { if (matched.length === deck.length / 2) setPhase('done'); else { setSelected([]); setGuess(null); setMessage('Flip another leaf. Can we find its twin?'); } }
  const first = selected[0] === undefined ? undefined : deck[selected[0]];
  const feedback = selected.length === 2, pairs = deck.length / 2 || rules.pairs, all = matched.length === pairs;
  const caught = tries.filter(t => !t.right).length, lucky = tries.filter(t => t.lucky).length;
  const foundNow = feedback && first !== undefined && matched.includes(first.item.id);
  return <div className="space-y-4">
    {phase === 'menu' ? <>
      <div className="meadow-intro"><img src={meadow} width={1536} height={1024} alt="A sunlit wildflower meadow with a stream and little wooden bridge" className="meadow-world" />
        <div className="meadow-intro-copy"><p className="font-bold">A LITTLE MEMORY ADVENTURE</p><h2 className="mt-2 text-4xl">Memory Meadow</h2><p className="my-3 text-lg">{rules.plain ? 'Find the bug twins. Can you spot a detail that Bugley missed?' : rules.band === 'builders' ? 'Six pairs of look-alikes. Find the twins and teach Bugley which details really matter.' : 'Find the bug twins. Some are look-alikes! Teach Bugley the details he misses.'}</p><Button size="lg" onClick={() => start()}><Play />Let’s find twins!</Button></div>
        <div className="meadow-intro-bugs"><MeadowBug item={INTRO} /><Bugley stage={stage} size={130} expression="curious" glow className="studio-guide-fly" /></div>
      </div>
      <div className="flex items-center gap-3"><Bugley stage={stage} size={100} expression="curious" className="shrink-0" /><p className="text-lg font-bold">“I only look at a few details… so look-alike bugs can trick me. Prove me wrong and I’ll learn!”</p></div>
    </> : phase === 'done' ? <div className="space-y-5 py-6 text-center">
      <Bugley stage={stage} size={145} expression="celebrating" glow className="mx-auto studio-guide-fly" /><h2 className="text-3xl">{timedOut ? 'A little meadow break!' : 'The meadow is glowing!'}</h2>
      <p className="text-xl font-bold">{matched.length} {matched.length === 1 ? 'pair' : 'pairs'} found · {caught} Bugley {caught === 1 ? 'mistake' : 'mistakes'} caught</p>
      <div className="flex flex-wrap justify-center gap-3">{deck.filter(c => c.key.endsWith('-0') && matched.includes(c.item.id)).map(c => <div className="meadow-keepsake" key={c.key}><MeadowBug item={c.item} /></div>)}</div>
      {tries.length > 0 && <p className="font-bold" aria-label={`Bugley’s guesses in order: ${tries.map(t => t.right ? (t.lucky ? 'lucky' : 'right') : 'wrong').join(', ')}`}>Bugley’s guesses, in order: {tries.map((t, i) => <span key={i} className="mx-0.5" aria-hidden>{t.right ? (t.lucky ? '🍀' : '✅') : '❌'}</span>)}{lucky > 0 && <span className="block text-sm font-normal">🍀 means a lucky guess: more than one leaf looked the same to him.</span>}</p>}
      {(() => { const t = meadowTakeaway({ pairs: matched.length, caught, lucky, lessons: taught }); return <div className="border-y-2 border-primary py-4"><h3 className="text-xl">{t.title}</h3><p className="mx-auto mt-2 max-w-lg">{t.body}</p></div>; })()}
      <p className="mx-auto max-w-lg rounded-md bg-card p-3 text-sm"><strong>💡 AI secret:</strong> Bugley’s meadow brain is a tiny practice learner that runs inside this game. It compares only the details it looks at. Real AI learns from millions of examples, and it can also miss details nobody showed it.</p>
      <div className="flex flex-wrap justify-center gap-3"><Button size="lg" onClick={() => start()}><RotateCcw />{learned.length ? 'New meadow: test Bugley again' : 'New meadow'}</Button>{learned.length > 0 && <Button size="lg" variant="outline" onClick={() => start(true)}>New meadow, Bugley forgets</Button>}<Button size="lg" variant="outline" onClick={onExit}><ArrowLeft />All games</Button></div>
    </div> : <>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">{phase === 'peek' ? 'Take a good look…' : feedback ? all ? 'You found every twin!' : foundNow ? 'Twins!' : 'Look at those little details!' : selected.length ? 'Find its twin!' : 'Pick a leaf!'}</h2><span className="font-bold">🌼 {matched.length}/{pairs} pairs{meadows > 1 && ` · meadow ${meadows}`}</span></div>
      <div className="meadow-board"><img src={meadow} width={1536} height={1024} alt="" className="meadow-world" />
        <div className={cn('meadow-grid', `meadow-grid-${pairs}`)}>{deck.map((card, index) => {
          const found = matched.includes(card.item.id), picked = foundNow && guess?.card.key === card.key, faceUp = phase === 'peek' || found || selected.includes(index) || picked;
          return <Button key={card.key} variant="ghost" className={cn('meadow-tile', faceUp && 'meadow-face', found && 'meadow-found', picked && 'meadow-suggested')} aria-label={faceUp ? `${card.item.name}, leaf ${index + 1}${found ? ', matched' : ''}${picked ? ', Bugley’s guess' : ''}` : `Flip leaf ${index + 1}`} aria-pressed={selected.includes(index)} disabled={phase === 'peek' || found || selected.includes(index) || feedback} onClick={() => flip(index)}>
            {faceUp ? <><MeadowBug item={card.item} /><span className="meadow-tile-name">{card.item.name}</span>{picked && <span className="meadow-guess-label">Bugley’s guess</span>}</> : <><Leaf className="meadow-leaf" /><span className="meadow-leaf-number">{index + 1}</span></>}
          </Button>;
        })}</div>
        <div className="meadow-lights" aria-hidden>{Array.from({ length: pairs }, (_, n) => <span key={n} className={cn(matched.length > n && 'meadow-light-on')}>✦</span>)}</div>
      </div>
      <div className="meadow-coach" aria-live="polite"><Bugley stage={stage} size={100} expression={feedback ? foundNow ? (tries.at(-1)?.right ? 'celebrating' : 'oops') : 'curious' : 'thinking'} className="shrink-0 studio-guide-fly" /><div className="min-w-0 flex-1"><p className="font-bold">{message}</p>
        {learned.length > 0 && <ul className="mt-1 text-sm text-muted-foreground" aria-label="What Bugley learned from you">{learned.map(r => <li key={ruleLine(r)}>📒 {ruleLine(r)}</li>)}</ul>}</div><Button variant="ghost" size="icon" aria-label="Hear Bugley" onClick={say}><Volume2 /></Button></div>
      <div className="flex flex-wrap justify-center gap-3">{phase === 'peek' ? <Button size="lg" onClick={hide}><Leaf />Hide the bugs — I’m ready!</Button> : feedback ? <Button size="lg" onClick={next}>{all ? 'See my meadow' : foundNow ? 'Keep finding twins' : 'Look again'}<ArrowRight /></Button> : <Button variant="outline" onClick={() => { setPhase('peek'); setSelected([]); setGuess(null); setMessage('Take another look. Even good detectives need a peek!'); }}><Eye />Have a peek</Button>}</div>
    </>}
    {phase !== 'done' && <Button variant="ghost" onClick={onExit}><ArrowLeft />All games</Button>}
  </div>;
}
