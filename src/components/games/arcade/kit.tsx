import { Star, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { cn } from '@/lib/utils';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Mood = NonNullable<React.ComponentProps<typeof Bugley>['expression']>;
export type FinishAction = { label: string; icon?: React.ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean };

/** Reads a note aloud when the child taps for it, with the voice already built into the device. */
function hear(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[^\p{L}\p{N}\s.,!?'’%]/gu, '')); u.rate = 0.95; window.speechSynthesis.speak(u);
}

/** Three stars that land one after another. */
export function StarRow({ stars, size = 'size-10', className }: { stars: number; size?: string; className?: string }) {
  return <div className={cn('flex justify-center gap-1', className)} role="img" aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} aria-hidden className={cn(size, n <= stars ? 'game-star fill-primary text-primary drop-shadow' : 'opacity-40')} />)}</div>;
}

/** Says plainly whether a game's helper is pretend or real AI, the same way in every world. */
export function AiKind({ real = false, label, children }: { real?: boolean; label?: string | undefined; children: React.ReactNode }) {
  return <p className="text-sm leading-snug"><span className="game-kind mr-2 align-middle">{label ?? (real ? 'Real AI' : 'Pretend AI')}</span>{children}</p>;
}

/**
 * The one finish screen every arcade world shares: the world art behind the result, what happened in the round,
 * Bugley's short note taken from the round's evidence, the honest AI label, then the same three kinds of choices.
 */
export function GameFinish({ art, stage, mood = 'celebrating', title, stars, stats = [], note, kind, kindLabel, real, actions, children, testId, noteTestId, brief }: {
  art?: string | undefined; stage: Stage; mood?: Mood; title: string; stars?: number | undefined; stats?: React.ReactNode[]; note?: { title: string; body: string } | undefined;
  kind?: React.ReactNode; kindLabel?: string; real?: boolean; actions: FinishAction[]; children?: React.ReactNode; testId?: string; noteTestId?: string; /** For the youngest players: larger words, and a button that reads the note aloud. Nothing is left out. */ brief?: boolean | undefined;
}) {
  return <section className="game-finish step-enter" data-testid={testId ?? 'game-finish'}>
    <div className="game-finish-top">
      {art && <img src={art} alt="" className="game-finish-art" width={1536} height={1024} />}
      {mood === 'celebrating' && <span className="game-finish-rays" aria-hidden />}
      <Bugley stage={stage} expression={mood} glow size={104} className="game-pop" />
      <h2 className="text-3xl">{title}</h2>
      {stars !== undefined && <StarRow stars={stars} />}
      {stats.length > 0 && <div className="flex flex-wrap justify-center gap-2">{stats.map((s, i) => <span key={i} className="game-finish-stat">{s}</span>)}</div>}
    </div>
    <div className="game-finish-body">
      {children}
      {note && <div className="game-note" data-testid={noteTestId ?? 'game-note'}><h3 className="text-xl">{note.title}</h3><p className={cn('mt-1', brief && 'text-lg leading-snug')}>{note.body}</p>{brief && <Button size="sm" variant="outline" className="mt-2" onClick={() => hear(`${note.title} ${note.body}`)}><Volume2 />Hear it</Button>}</div>}
      {kind && <AiKind real={real ?? false} label={kindLabel}>{kind}</AiKind>}
      <div className="flex flex-wrap justify-center gap-2">{actions.map((a) => <Button key={a.label} size="lg" variant={a.primary ? 'primary' : 'outline'} className={cn(a.primary && 'min-h-14 text-lg')} disabled={a.disabled} onClick={a.onClick}>{a.icon}{a.label}</Button>)}</div>
    </div>
  </section>;
}
