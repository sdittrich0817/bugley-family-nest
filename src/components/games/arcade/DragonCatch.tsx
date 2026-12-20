import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Camera, Check, FastForward, RotateCcw, Volume2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { useScrollTopOn } from '@/lib/scroll';
import { dragonTakeaway } from '@/lib/takeaways';
import { cameraGuess, cameraWhy, checkPhoto, dragonRules, flightSummary, makeFlight, ROUND_MS, startWeights, sureWord, teachCamera, weightChanges, type FlightPhoto, type Look, type Sighting, type Weights } from '@/lib/dragon-catch';
import { cn } from '@/lib/utils';
import valley from '@/assets/games/world-dragon.jpg';
import dragon from '@/assets/games/adventure-dragon.png';
import butterfly from '@/assets/games/specimen-butterfly.png';
import dragonfly from '@/assets/games/specimen-dragonfly.png';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Passed = { sighting: Sighting; camera: boolean };
const EMOJI: Partial<Record<Look, string>> = { cloud: '☁️', rock: '🪨', bush: '🌳', kite: '🪁', bat: '🦇', eagle: '🦅', lizard: '🦎', crocodile: '🐊', dinosaur: '🦕' };

/** Existing art only: one dragon picture restyled in CSS, two bug pictures, and emoji for the other look-alikes. */
function Subject({ sighting }: { sighting: Pick<Sighting, 'look' | 'name' | 'dragon'> }) {
  if (sighting.look === 'butterfly' || sighting.look === 'dragonfly') return <div className="dragon-subject dragon-bug"><img src={sighting.look === 'butterfly' ? butterfly : dragonfly} width={816} height={816} alt={sighting.name} draggable={false} /></div>;
  if (!sighting.dragon) return <span className="dragon-decoy" role="img" aria-label={sighting.name}>{EMOJI[sighting.look] ?? '❓'}</span>;
  return <div className={cn('dragon-subject', `dragon-${sighting.look}`)}>
    <img src={dragon} width={1024} height={1024} alt={sighting.name} draggable={false} />
    {sighting.look === 'leaf-dragon' && <><span className="dragon-disguise" aria-hidden>🌿</span><span className="dragon-disguise dragon-disguise-b" aria-hidden>🌿</span></>}
  </div>;
}

export function DragonCatch({ stage, band, onExit, random }: { stage: Stage; band: string; onExit: () => void; random?: (() => number) | undefined }) {
  const rules = dragonRules(band);
  const [phase, setPhase] = useState<'menu' | 'fly' | 'photo' | 'done'>('menu');
  const [deck, setDeck] = useState<Sighting[]>([]), [index, setIndex] = useState(0), [lane, setLane] = useState(1);
  const [weights, setWeights] = useState<Weights>(startWeights), [flightStart, setFlightStart] = useState<Weights>(startWeights), [flights, setFlights] = useState(0);
  const [photos, setPhotos] = useState<FlightPhoto[]>([]), [passed, setPassed] = useState<Passed[]>([]), [shown, setShown] = useState<{ answer: boolean; why: string; guess: ReturnType<typeof cameraGuess>; change: string[] } | null>(null);
  const [started, setStarted] = useState<number | null>(null), [expired, setExpired] = useState(false);
  const lastLooks = useRef<Look[]>([]);
  const sighting = deck[index], active = phase === 'fly' || phase === 'photo';
  const guess = sighting ? cameraGuess(sighting.look, weights) : null;
  const good = photos.filter(p => p.correct && p.sighting.dragon).length, film = rules.film - photos.length;
  const sum = flightSummary(photos, passed);
  useScrollTopOn(phase === 'done' ? 'dragon-done' : 'dragon-play');
  function start(reset = false) {
    const w = reset ? startWeights() : weights, flight = makeFlight(band, lastLooks.current, random);
    lastLooks.current = flight.map(s => s.look);
    setWeights(w); setFlightStart(w); setDeck(flight); setIndex(0); setLane(1); setPhotos([]); setPassed([]); setShown(null); setExpired(false); setStarted(Date.now()); setFlights(n => n + 1); setPhase('fly');
  }
  function advance(photoCount: number, goodCount: number) { setShown(null); if (index + 1 >= deck.length || goodCount >= rules.goal || photoCount >= rules.film) setPhase('done'); else { setIndex(n => n + 1); setPhase('fly'); } }
  function next() { advance(photos.length, good); }
  function pass() { if (phase !== 'fly' || !sighting || !guess) return; setPassed(p => [...p, { sighting, camera: guess.dragon }]); advance(photos.length, good); }
  function snap() { if (phase === 'fly' && sighting && sighting.lane === lane && film > 0) setPhase('photo'); }
  function label(value: boolean) {
    if (!sighting || !guess || shown) return;
    const correct = checkPhoto(sighting, value), after = correct ? teachCamera(weights, sighting.look, value) : weights;
    setShown({ answer: value, why: cameraWhy(sighting.look, weights), guess, change: weightChanges(weights, after) });
    setPhotos(p => [...p, { sighting, answer: value, correct, camera: guess.dragon }]); setWeights(after);
  }
  useEffect(() => {
    if (!active || started === null) return;
    const timer = window.setTimeout(() => { setExpired(true); setPhase('done'); }, Math.max(0, ROUND_MS - (Date.now() - started)));
    return () => clearTimeout(timer);
  }, [active, started]);
  useEffect(() => {
    if (phase !== 'fly') return;
    const timer = window.setTimeout(pass, rules.speedMs);
    return () => clearTimeout(timer);
  }, [phase, index, deck.length, rules.speedMs]);
  useEffect(() => {
    if (phase !== 'fly') return;
    const key = (e: KeyboardEvent) => {
      // Space always snaps. On the Snap button itself the button's own press does it, so it is not used twice.
      const onSnap = e.target instanceof HTMLElement && e.target.closest('[data-snap]') !== null;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || (e.key === ' ' && !onSnap)) e.preventDefault();
      if (e.key === 'ArrowUp') setLane(l => Math.max(0, l - 1));
      if (e.key === 'ArrowDown') setLane(l => Math.min(2, l + 1));
      if (e.key === ' ' && !onSnap) snap();
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [phase, sighting, lane, film]);
  const say = (text: string) => { if ('speechSynthesis' in window) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(text)); } };
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  const sureLine = (g: { sure: number }) => rules.numbers ? `${g.sure}% sure` : sureWord(g.sure);

  if (phase === 'menu') return <div className="space-y-4">
    <div className="dragon-scene dragon-intro">
      <img src={valley} width={1536} height={1024} alt="A magical valley of waterfalls, flowering trees and mountain islands" className="dragon-world" />
      <img src={dragon} width={1024} height={1024} alt="Your friendly dragon flyer" className="dragon-intro-flyer arcade-bob" />
      <div className="dragon-intro-copy"><span className="text-sm font-bold">DRAGON VALLEY · PHOTO ADVENTURE</span><h2 className="mt-2 text-4xl">Dragon Catch</h2><p className="my-4 max-w-sm text-lg">Find {rules.goal} dragons. {rules.band === 'sprouts' ? 'Snap their pictures. Is my camera right?' : 'Some things only look like dragons. Is my camera right, or will you catch its mistake?'}</p><Button size="lg" onClick={() => start()}><Camera />Let’s fly!</Button></div>
    </div>
    <div className="flex items-center gap-2"><Bugley stage={stage} size={100} expression="curious" className="studio-guide-fly shrink-0" /><p className="font-bold">“My practice camera counts clues, like wings. It guesses first. You look closely and tell me what it REALLY is!”</p><Button variant="ghost" size="icon" aria-label="Hear Bugley" onClick={() => say(`Find ${rules.goal} dragons. Fly up or down to match the picture, then tap Snap photo. My camera guesses first. Then you tell me whether it really is a dragon.`)}><Volume2 /></Button></div>
    <Button variant="ghost" onClick={onExit}><ArrowLeft />All games</Button>
  </div>;

  if (phase === 'done') {
    const changes = weightChanges(flightStart, weights), t = dragonTakeaway({ checked: sum.right, corrections: sum.corrections, changes });
    return <div className="space-y-5 text-center">
      <Bugley stage={stage} expression="celebrating" glow size={140} className="mx-auto studio-guide-fly" />
      <h2 className="text-3xl">{expired ? 'Time to land!' : good >= rules.goal ? 'Dragon album complete!' : 'What a dragon adventure!'}</h2>
      <p className="text-xl font-bold">📸 {good} of {rules.goal} dragon photos · {sum.corrections} camera {sum.corrections === 1 ? 'mistake' : 'mistakes'} caught</p>
      <div className="flex flex-wrap justify-center gap-3">{photos.filter(p => p.correct && p.sighting.dragon).map(p => <div key={p.sighting.id} className="dragon-print"><Subject sighting={p.sighting} /><span>{p.sighting.name}</span></div>)}</div>
      {sum.checked > 0 && <p>You were right on {sum.right} of {sum.checked} photos. Dragon Eye’s first guess was right on {sum.cameraRight} of {sum.checked}.</p>}
      {sum.fooled > 0 && <p>{sum.fooled === 1 ? 'Once' : `${sum.fooled} times`} the camera’s guess was wrong and you agreed with it. Look for the clue it missed next flight!</p>}
      {sum.passedDragons > 0 && <p>{sum.passedDragons} {sum.passedDragons === 1 ? 'dragon' : 'dragons'} flew past{sum.passedOnNo > 0 ? `, ${sum.passedOnNo === sum.passedDragons ? '' : `${sum.passedOnNo} of them `}while the camera said “not a dragon”` : ''}.</p>}
      <div className="border-y-2 border-primary py-4"><h3 className="text-xl">{t.title}</h3><p className="mx-auto mt-2 max-w-xl">{t.body}</p></div>
      <p className="mx-auto max-w-xl rounded-md bg-card p-3 text-sm"><strong>💡 AI secret:</strong> Dragon Eye is a pretend practice camera inside this game. It adds up points for clues, and your corrections change the points. A few examples never make it perfect. Real AI works with far more clues and examples, and it can be fooled by look-alikes too.</p>
      <div className="flex flex-wrap justify-center gap-2"><Button size="lg" onClick={() => start()}><RotateCcw />{changes.length || flights > 1 ? 'Next flight: test Dragon Eye' : 'Fly again'}</Button>{(changes.length > 0 || flights > 1) && <Button size="lg" variant="outline" onClick={() => start(true)}>Start over with a fresh camera</Button>}<Button size="lg" variant="outline" onClick={onExit}><ArrowLeft />All games</Button></div>
    </div>;
  }
  if (!sighting || !guess) return null;
  const aligned = lane === sighting.lane;
  const right = shown !== null && checkPhoto(sighting, shown.answer), cameraWasRight = shown !== null && shown.guess.dragon === sighting.dragon;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2 font-bold"><span>📸 Dragon photos {good}/{rules.goal}</span><span>🎞️ Film left {film}</span><span>Sighting {index + 1}/{deck.length}{flights > 1 && ` · flight ${flights}`}</span></div>
    <div className={cn('dragon-scene', phase === 'photo' && 'dragon-photo-scene')}>
      <img src={valley} width={1536} height={1024} alt="Dragon Valley" className="dragon-world" />
      {phase === 'fly' ? <>
        {[0, 1, 2].map(l => <div key={l} className={cn('dragon-lane', lane === l && 'dragon-lane-active')} style={{ top: `${(l + .5) * 100 / 3}%` }} />)}
        <div className="dragon-rider" style={{ top: `${(lane + .5) * 100 / 3}%` }}><img src={dragon} width={1024} height={1024} alt="Your dragon flyer" /><span>YOU</span></div>
        <div key={sighting.id} className={cn('dragon-target', rules.blur && 'dragon-far')} style={{ top: `${(sighting.lane + .5) * 100 / 3}%`, animationDuration: `${rules.speedMs}ms` }}><div className="dragon-viewfinder"><Subject sighting={{ ...sighting, name: 'Something in the valley' }} /><span className="dragon-tag">{guess.dragon ? 'Dragon?' : 'Not a dragon?'}</span></div></div>
        <div className="dragon-scene-note">{aligned ? '📸 In view! Snap to look closely' : sighting.lane < lane ? '↑ Fly up to the picture' : '↓ Fly down to the picture'}</div>
      </> : <div className="dragon-photo-focus"><Subject sighting={shown ? sighting : { ...sighting, name: 'Your photo' }} /><span className="dragon-photo-label">{shown ? sighting.name : 'Look closely…'}</span></div>}
    </div>
    {phase === 'fly' ? <>
      <p className="text-center text-sm font-bold" aria-live="polite">Dragon Eye says: {guess.dragon ? '“dragon!”' : '“not a dragon.”'} ({sureLine(guess)}){rules.blur && ' It is far away. Snap it to see clearly.'}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="lg" variant="outline" aria-label="Fly up" disabled={lane === 0} onClick={() => setLane(l => Math.max(0, l - 1))}><ArrowUp /></Button>
        <Button size="lg" data-snap className="min-h-14" disabled={!aligned || film <= 0} onClick={snap}><Camera />Snap photo</Button>
        <Button size="lg" variant="outline" aria-label="Fly down" disabled={lane === 2} onClick={() => setLane(l => Math.min(2, l + 1))}><ArrowDown /></Button>
        <Button size="lg" variant="ghost" onClick={pass}><FastForward />Let it pass</Button>
      </div>
    </> : <div className="space-y-3">
      <div className="flex items-center gap-3"><Bugley stage={stage} size={90} expression={!shown ? 'thinking' : right ? cameraWasRight ? 'happy' : 'oops' : 'curious'} className="shrink-0 studio-guide-fly" /><div className="min-w-0 flex-1"><p className="text-xs font-bold text-muted-foreground">DRAGON EYE · PRACTICE CAMERA</p><p className="text-lg font-bold">{(shown?.guess ?? guess).dragon ? '“I think it’s a dragon!”' : '“I don’t think it’s a dragon.”'}</p><meter className="story-meter" min={0} max={100} value={(shown?.guess ?? guess).sure} aria-label="Camera confidence" /><span className="text-sm">{sureLine(shown?.guess ?? guess)}</span><p className="text-sm">{shown?.why ?? cameraWhy(sighting.look, weights)}</p></div></div>
      {!shown ? <div className="text-center"><h3 className="mb-3 text-xl">Look closely. What is it REALLY?</h3><div className="flex flex-wrap justify-center gap-2"><Button size="lg" onClick={() => label(true)}><Check />A dragon!</Button><Button size="lg" variant="outline" onClick={() => label(false)}><X />Not a dragon</Button></div></div> : <div className="space-y-3 text-center" aria-live="polite">
        <p className="font-bold">{right ? cameraWasRight ? `Yes, a ${sighting.name.toLowerCase()}! You checked, and the camera had it right this time.` : `You caught my camera’s mistake! It is a ${sighting.name.toLowerCase()}. ${sighting.tell}.` : `Take another look: it is a ${sighting.name.toLowerCase()}. ${sighting.tell}.${cameraWasRight ? '' : ' My camera was fooled too!'}`}</p>
        {shown.change.length > 0 && <p className="rounded-md bg-card p-2 text-sm"><strong>Dragon Eye changed:</strong> {shown.change.join(', ')}. That helps with pictures like this one. Something new can still fool it.</p>}
        {right && !cameraWasRight && shown.change.length === 0 && <p className="text-sm">Dragon Eye will remember this.</p>}
        <Button size="lg" onClick={next}>{index + 1 >= deck.length || good >= rules.goal || photos.length >= rules.film ? 'See my dragon album' : 'Keep flying'}<ArrowLeft className="rotate-180" /></Button>
      </div>}
    </div>}
    <Button variant="ghost" onClick={onExit}><ArrowLeft />All games</Button>
  </div>;
}
