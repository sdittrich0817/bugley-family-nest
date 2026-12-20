import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Sparkles, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Bugley } from '@/components/brand/Bugley';
import { speak } from '@/components/studio/Sidekick';
import { STORY_WORLDS, compareStory, compareWord, finishSillyStory, storyPredictions, storyTakeaway, storyWorld, wordLine, type StoryWorldId, type WordCompare } from '@/lib/story-blanks';
import type { PlayState } from '@/lib/play';
import { useScrollTopOn } from '@/lib/scroll';
import { cn } from '@/lib/utils';
import dragon from '@/assets/games/adventure-story-dragon.jpg';
import space from '@/assets/games/adventure-story-space.jpg';
import school from '@/assets/games/adventure-story-school.jpg';

const ART = { dragon, space, school };
type Band = 'sprouts' | 'explorers';
type Props = { state: PlayState; band?: Band | undefined; stage: React.ComponentProps<typeof Bugley>['stage']; busy: boolean; error: string; left: number; onMove: (o: { word?: string; next?: boolean; storyWorld?: StoryWorldId }) => void; onFinish: () => void; onExit: () => void };
const KIND_LABEL: Record<WordCompare['kind'], string> = { top: 'My top guess', seen: 'Counted, but rare', new: 'New to me!' };
/** How often a word turned up, without numbers for the youngest. */
const often = (count: number) => (count >= 6 ? 'lots' : count >= 2 ? 'a few' : count === 1 ? 'once' : 'never');

export function StoryBlanksRound({ state, band = 'explorers', stage, busy, error, left, onMove, onFinish, onExit }: Props) {
  const [text, setText] = useState(''), [version, setVersion] = useState<'mine' | 'bugley'>('mine'), [vote, setVote] = useState<string | null>(null);
  const young = band === 'sprouts';
  const world = storyWorld(state.storyWorld, state.storyPicks), blank = world.blanks[state.words.length], complete = !!state.story;
  useScrollTopOn(`${state.storyWorld}|${state.turn}|${complete}`);
  useEffect(() => { setText(''); }, [state.turn]);
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  const last = state.words.at(-1), previous = world.blanks[state.words.length - 1];
  const lastCompare = last && previous ? compareWord(previous, last) : null;
  const rows = compareStory(world, state.words), note = storyTakeaway(rows);
  const say = !state.storyWorld ? 'Pick a story! I’ll guess a word. Keep it… or surprise me!'
    : complete ? `${note.title} Which story makes you giggle?`
    : state.feedback && lastCompare ? wordLine(lastCompare)
    : young ? 'I guessed a word. Keep it, or surprise me!' : 'I counted which words usually come next. What would YOU put here?';
  // The youngest players hear each new line; the finished story is read by the round itself.
  useEffect(() => { if (young && !complete) speak(say); }, [young, complete, say]);
  const words = version === 'mine' ? state.words : world.blanks.map((b) => storyPredictions(b)[0]?.word ?? '…');

  return <div className={cn('story-workshop space-y-5', young && 'story-young')}>
    <div className="flex items-center justify-between gap-2"><Button variant="ghost" onClick={onExit}><ArrowLeft />All games</Button><span className="text-sm font-bold tabular-nums" aria-label="Time left">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
    <div className="flex items-center gap-2 sm:gap-4">
      <div className="shrink-0 arcade-bob"><Bugley stage={stage ?? 'scout'} expression={complete || lastCompare?.kind === 'new' ? 'celebrating' : busy ? 'thinking' : 'curious'} glow size={young ? 96 : 112} /></div>
      <p aria-live="polite" className="min-w-0 flex-1 font-display text-lg sm:text-xl">{say}</p>
      <Button variant="outline" size="icon" aria-label="Hear Bugley" onClick={() => speak(say)}><Volume2 /></Button>
    </div>
    {!state.storyWorld ? <>
      <h1 className="text-3xl">Silly Story Blanks</h1>
      <div className="grid gap-4 sm:grid-cols-3">{STORY_WORLDS.map((w) => <Button key={w.id} variant="outline" disabled={busy} onClick={() => onMove({ storyWorld: w.id })} className="group h-auto min-w-0 flex-col gap-0 overflow-hidden whitespace-normal rounded-lg p-0 text-left">
        <img src={ART[w.id]} width={1536} height={1024} alt="" className="aspect-[3/2] w-full object-cover transition-transform group-hover:scale-105" />
        <span className="flex w-full items-center justify-between gap-2 p-4 text-lg">{w.title}<ArrowRight /></span>
      </Button>)}</div>
    </> : <>
      <div className="relative overflow-hidden rounded-lg">
        <img src={ART[world.id]} width={1536} height={1024} alt={world.title} className="aspect-[5/2] w-full object-cover" />
        <span className="absolute left-3 top-3 rounded-md bg-card px-3 py-2 font-display shadow-soft">{world.emoji} {world.title}</span>
        <div className="absolute bottom-3 right-3 flex gap-1" aria-label={`${state.words.length} of 3 words chosen`}>{[0, 1, 2].map((i) => <span key={i} className={cn('flex size-9 items-center justify-center rounded-full border-2 font-display', i < state.words.length ? 'border-primary bg-primary text-primary-foreground' : 'border-card bg-card text-muted-foreground')}>{i < state.words.length ? '✓' : i + 1}</span>)}</div>
      </div>
      {complete ? <div className="space-y-4">
        <h2 className="text-3xl">The grand story reveal! 🎉</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant={version === 'mine' ? 'primary' : 'outline'} aria-pressed={version === 'mine'} onClick={() => setVersion('mine')}><Sparkles />{young ? 'My story' : 'Your surprises'}</Button>
          <Button variant={version === 'bugley' ? 'primary' : 'outline'} aria-pressed={version === 'bugley'} onClick={() => setVersion('bugley')}><BookOpen />Bugley’s guesses</Button>
        </div>
        <div className="story-paper p-5 sm:p-7"><p className="font-display text-xl leading-loose sm:text-2xl">{world.blanks.map((b, i) => <span key={i}>{b.before} <mark className={cn('rounded px-1 text-foreground', version === 'mine' ? 'bg-primary' : 'bg-accent')}>{words[i]}</mark>{b.after} </span>)}{world.ending}</p></div>
        <Button variant="outline" onClick={() => speak(finishSillyStory(world, words))}><Volume2 />Read this story</Button>
        <section className="space-y-2" aria-label="Your words next to Bugley’s top guesses" data-testid="story-compare">
          <h3 className="text-xl">{young ? 'My words and Bugley’s guesses' : 'Expected, or a surprise?'}</h3>
          <ul className="grid gap-2 sm:grid-cols-3">{rows.map((r, i) => <li key={i} data-kind={r.kind} className={cn('story-compare-card rounded-lg border-2 bg-card p-3', r.kind === 'new' ? 'border-primary' : 'border-border')}>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Word {i + 1} · {KIND_LABEL[r.kind]}</p>
            <p className="mt-1 font-display text-lg leading-tight"><mark className="rounded bg-primary px-1 text-primary-foreground">{r.mine}</mark></p>
            <meter className="story-meter mt-2" value={r.count} min={0} max={r.total} aria-label={`Your word: counted ${r.count} of ${r.total} times`} />
            <p className="text-xs">{young ? `I counted it: ${often(r.count)}` : `Counted ${r.count} of ${r.total} times`}</p>
            {r.kind !== 'top' && <><p className="mt-2 text-sm">{r.expected.emoji} Bugley guessed <strong>{r.expected.word}</strong></p>
              <meter className="story-meter mt-1" value={r.expected.count} min={0} max={r.total} aria-label={`Bugley’s guess: counted ${r.expected.count} of ${r.total} times`} />
              <p className="text-xs">{young ? `I counted it: ${often(r.expected.count)}` : `Counted ${r.expected.count} of ${r.total} times`}</p></>}
          </li>)}</ul>
        </section>
        <p className="font-display text-lg">Which one is funnier?</p>
        <div className="flex flex-wrap gap-2">
          <Button variant={vote === 'mine' ? 'primary' : 'outline'} aria-pressed={vote === 'mine'} onClick={() => setVote('mine')}>😂 My story</Button>
          <Button variant={vote === 'bugley' ? 'primary' : 'outline'} aria-pressed={vote === 'bugley'} onClick={() => setVote('bugley')}>😄 Bugley’s story</Button>
        </div>
        <div className="rounded-lg bg-play-mint p-4 text-sm leading-relaxed" data-testid="story-note"><p className="font-display text-lg">{note.title}</p><p>{note.body}</p><p className="mt-2 text-xs text-muted-foreground">My word counter is a tiny practice model, not a real story AI. Real ones also guess likely next words, from far more examples.</p></div>
        <Button size="lg" disabled={busy} className="w-full" onClick={onFinish}><Sparkles />See my stars<ArrowRight /></Button>
      </div> : state.feedback ? <div className="space-y-4">
        <div className="story-paper p-6 font-display text-2xl leading-relaxed">{previous?.before} <mark className="story-word rounded bg-primary px-2 text-primary-foreground">{last}</mark>{previous?.after}</div>
        {lastCompare && <p className="rounded-lg border-2 border-border bg-card p-3 text-sm" data-testid="story-word-note" data-kind={lastCompare.kind}><strong>{KIND_LABEL[lastCompare.kind]}</strong>{lastCompare.kind !== 'top' && <> · Bugley guessed {lastCompare.expected.emoji} <strong>{lastCompare.expected.word}</strong></>}</p>}
        <Button size="lg" className="w-full" disabled={busy} onClick={() => onMove({ next: true })}>Next sentence<ArrowRight /></Button>
      </div> : blank && <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <p className="text-sm font-bold text-muted-foreground">YOUR TURN · WORD {state.words.length + 1} OF 3</p>
          <div className="story-paper p-5 font-display text-2xl leading-relaxed">{blank.before} <span className="inline-block min-w-20 border-b-4 border-primary text-center text-muted-foreground">?</span>{blank.after}</div>
          <p className="font-display text-lg">Keep my guess or surprise me!</p>
          <div className="grid grid-cols-3 gap-2">{[blank.examples[0], ...blank.surprises].filter((w) => w !== undefined).map((w, i) => <Button key={w.word} variant="outline" disabled={busy} className={cn('game-tile h-auto min-w-0 flex-col whitespace-normal px-2 py-3 leading-snug', i === 0 && 'story-guess-tile', young ? 'min-h-28 text-base' : 'min-h-24')} onClick={() => onMove({ word: w.word })}>
            <span className={young ? 'text-4xl' : 'text-3xl'} aria-hidden>{w.emoji}</span>{w.word}<span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{i === 0 ? 'Bugley’s guess' : 'Surprise'}</span>
          </Button>)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onMove({ word: text }); }}>
            <Input aria-label="Your own story word" value={text} maxLength={60} placeholder="Or my own silly idea…" disabled={busy} onChange={(e) => setText(e.target.value)} className="h-12 min-w-0 flex-1 bg-card" />
            <Button type="submit" size="icon" disabled={busy || !text.trim()} className="size-12" aria-label="Use my word"><ArrowRight /></Button>
          </form>
        </div>
        <aside className="self-start border-l-4 border-sky bg-accent/50 p-4">
          <h2 className="flex items-center gap-2 text-xl"><Sparkles />Bugley’s word guesses</h2>
          {!young && <p className="mt-2 text-sm">The clue: <strong>{blank.clue}</strong></p>}
          <div className="mt-4 space-y-3">{storyPredictions(blank).map((p) => <div key={p.word}>
            <div className="mb-1 flex justify-between gap-2 font-display"><span>{p.emoji} {p.word}</span><span>{young ? often(p.count) : `${p.pct}%`}</span></div>
            <meter className="story-meter" value={p.count} min={0} max={12} aria-label={`${p.word} pattern frequency`} />
          </div>)}</div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{young ? 'I only count words I have seen. I haven’t seen your idea yet!' : 'Practice examples, not certainty. I haven’t seen your idea yet!'}</p>
        </aside>
      </div>}
    </>}
    {busy && <p role="status" className="font-display">Checking your choice… ✨</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}
