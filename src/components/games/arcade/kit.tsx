import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bugley } from '@/components/brand/Bugley';
import { cn } from '@/lib/utils';

type Stage = NonNullable<React.ComponentProps<typeof Bugley>['stage']>;
type Mood = NonNullable<React.ComponentProps<typeof Bugley>['expression']>;
export type FinishAction = { label: string; icon?: React.ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean };

/** Three stars that land one after another. */
export function StarRow({ stars, size = 'size-10', className }: { stars: number; size?: string; className?: string }) {
  return <div className={cn('flex justify-center gap-1', className)} role="img" aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} aria-hidden className={cn(size, n <= stars ? 'game-star fill-primary text-primary drop-shadow' : 'opacity-40')} />)}</div>;
}

/** Says plainly whether a game's helper is pretend or real AI, the same way in every world. */
export function AiKind({ real = false, children }: { real?: boolean; children: React.ReactNode }) {
  return <p className="text-sm leading-snug"><span className="game-kind mr-2 align-middle">{real ? 'Real AI' : 'Pretend AI'}</span>{children}</p>;
}

/** A quiet ring that empties over the four-minute visit. No numbers, so it never rushes the youngest players. */
export function VisitClock({ left, total, label }: { left: number; total: number; label?: string }) {
  const part = Math.max(0, Math.min(1, left / total)), t = Math.max(0, Math.ceil(left / 1000));
  return <span className="game-clock" style={{ ['--left' as string]: part }} role="timer" aria-label={label ?? `Time left ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`} />;
}

/**
 * The one finish screen every arcade world shares: the world art behind the result, what happened in the round,
 * Bugley's short note taken from the round's evidence, the honest AI label, then the same three kinds of choices.
 */
export function GameFinish({ art, stage, mood = 'celebrating', title, stars, stats = [], note, kind, real, actions, children, testId, noteTestId }: {
  art?: string | undefined; stage: Stage; mood?: Mood; title: string; stars?: number | undefined; stats?: React.ReactNode[]; note?: { title: string; body: string } | undefined;
  kind?: React.ReactNode; real?: boolean; actions: FinishAction[]; children?: React.ReactNode; testId?: string; noteTestId?: string;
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
      {note && <div className="game-note" data-testid={noteTestId ?? 'game-note'}><h3 className="text-xl">{note.title}</h3><p className="mt-1">{note.body}</p></div>}
      {kind && <AiKind real={real ?? false}>{kind}</AiKind>}
      <div className="flex flex-wrap justify-center gap-2">{actions.map((a) => <Button key={a.label} size="lg" variant={a.primary ? 'primary' : 'outline'} className={cn(a.primary && 'min-h-14 text-lg')} disabled={a.disabled} onClick={a.onClick}>{a.icon}{a.label}</Button>)}</div>
    </div>
  </section>;
}
