import { Bugley, type BugleyExpression, type BugleyStage } from "@/components/brand/Bugley";
import { Piece } from "@/components/games/arcade/pieces";
import { cn } from "@/lib/utils";

// Locally drawn lesson pictures for "Bugley and the Guess Box". The Guess Box is a wooden box with a glass eye and a
// paper slot: a pretend AI that is plainly a made thing. Colours come from the shared piece and lesson tokens.
const ink = "var(--piece-ink)";
const line = { stroke: ink, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** The Guess Box, drawn around (0,0) on a 100-wide board. */
function GuessBox({ x, y, s = 1, ticket, lit = true }: { x: number; y: number; s?: number; ticket?: string | undefined; lit?: boolean | undefined }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    {lit && <circle cx="0" cy="-6" r="58" fill="var(--glow)" opacity="0.16" />}
    <rect x="-40" y="-40" width="80" height="72" rx="10" fill="var(--piece-tan)" {...line} />
    <path d="M-40-22h80" {...line} fill="none" />
    <rect x="-46" y="-48" width="92" height="14" rx="6" fill="var(--piece-brown)" {...line} />
    <circle cx="0" cy="-2" r="19" fill="var(--piece-navy)" {...line} />
    <circle cx="0" cy="-2" r="11" fill={lit ? "var(--piece-aqua)" : "var(--piece-stone)"} {...line} strokeWidth={2} />
    {lit && <ellipse cx="-4" cy="-7" rx="3.5" ry="5" fill="var(--piece-white)" opacity="0.8" />}
    <rect x="-22" y="21" width="44" height="6" rx="3" fill={ink} />
    <path d="M40-8h10v-12" {...line} fill="none" /><circle cx="50" cy="-22" r="5" fill="var(--piece-red)" {...line} strokeWidth={2} />
    {ticket && <g><rect x="-34" y="24" width="68" height="26" rx="3" fill="var(--piece-white)" {...line} strokeWidth={2} /><text x="0" y="42" textAnchor="middle" fontSize="13" fontWeight="800" fill={ink} fontFamily="var(--font-display, inherit)">{ticket}</text></g>}
  </g>;
}
function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><rect x="-5" y="0" width="10" height="34" fill="var(--piece-bark)" /><circle cx="0" cy="-8" r="24" fill="var(--learn-leaf)" /><circle cx="-16" cy="4" r="15" fill="var(--learn-leaf)" /><circle cx="16" cy="4" r="15" fill="var(--learn-leaf-2)" /></g>;
}
function Backdrop() {
  return <>
    <rect width="320" height="200" fill="var(--learn-sky)" />
    <circle cx="268" cy="38" r="20" fill="var(--piece-cream)" opacity="0.9" />
    {[[30, 30], [84, 18], [150, 42], [206, 22], [300, 84], [18, 96], [120, 80]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 1.6 : 2.4} fill="var(--glow)" className="learn-twinkle" style={{ animationDelay: `${i * 0.4}s` }} />)}
    <path d="M0 150c50-34 100-30 160-8s110 12 160-14v72H0z" fill="var(--learn-hill-far)" />
    <path d="M0 172c60-22 120-16 180-2s100 4 140-8v38H0z" fill="var(--learn-hill)" />
  </>;
}
function Person({ x, y, skin, shirt, hair, s = 1 }: { x: number; y: number; skin: string; shirt: string; hair: string; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-17 52c0-22 7-32 17-32s17 10 17 32z" fill={shirt} {...line} />
    <circle cx="0" cy="4" r="15" fill={skin} {...line} />
    <path d="M-15 2c0-12 7-19 15-19s15 7 15 19c-6-7-11-9-15-9s-9 2-15 9z" fill={hair} {...line} strokeWidth={2} />
    <circle cx="-5" cy="5" r="1.8" fill={ink} /><circle cx="5" cy="5" r="1.8" fill={ink} /><path d="M-5 11c3 3 7 3 10 0" {...line} strokeWidth={2} fill="none" />
  </g>;
}
const Heart = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 10C-14-2-10-14 0-6c10-8 14 4 0 16z" fill="var(--piece-red)" {...line} strokeWidth={2} />;
function Card({ x, y, r, children }: { x: number; y: number; r: number; children: React.ReactNode }) {
  return <g transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-17" y="-21" width="34" height="42" rx="5" fill="var(--piece-white)" {...line} strokeWidth={2.5} />{children}</g>;
}

const SCENES: Record<string, { alt: string; mood: BugleyExpression; bug: [number, number]; draw: React.ReactNode }> = {
  meet: { alt: "Bugley finds a wooden Guess Box with a glass eye, glowing on a tree stump in the night forest.", mood: "curious", bug: [14, 34], draw: <>
    <Tree x={46} y={104} s={1.3} /><Tree x={286} y={112} />
    <path d="M168 150h84l-8 30h-68z" fill="var(--piece-bark)" {...line} /><ellipse cx="210" cy="150" rx="42" ry="8" fill="var(--piece-tan)" {...line} />
    <GuessBox x={210} y={104} />
    <g transform="translate(246 62) rotate(12)"><rect x="-22" y="-10" width="44" height="20" rx="4" fill="var(--piece-cream)" {...line} strokeWidth={2} /><text x="0" y="5" textAnchor="middle" fontSize="9" fontWeight="800" fill={ink}>GUESS BOX</text></g>
  </> },
  examples: { alt: "Picture cards of leaves, bugs and apples fly into the Guess Box. It learns from lots of examples.", mood: "happy", bug: [6, 44], draw: <>
    <Tree x={300} y={112} s={0.9} />
    <GuessBox x={236} y={112} />
    <path d="M86 70c40-30 80-20 118 20" stroke="var(--glow)" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
    <Card x={92} y={62} r={-14}><path d="M-8 8C-10-6 0-14 10-12c0 12-6 20-18 20z" fill="var(--piece-green)" {...line} strokeWidth={2} /></Card>
    <Card x={132} y={44} r={6}><circle cx="0" cy="2" r="9" fill="var(--piece-red)" {...line} strokeWidth={2} /><circle cx="-3" cy="0" r="1.6" fill={ink} /><circle cx="4" cy="5" r="1.6" fill={ink} /><circle cx="0" cy="-10" r="4" fill={ink} /></Card>
    <Card x={172} y={52} r={18}><path d="M0-4c-8-6-14 0-12 8s8 10 12 8c4 2 10 0 12-8s-4-14-12-8z" fill="var(--piece-red)" {...line} strokeWidth={2} /><path d="M0-4c0-4 2-6 4-8" {...line} strokeWidth={2} fill="none" /></Card>
    <Card x={118} y={104} r={-6}><path d="M-9 6C-11-6 0-12 9-10c0 10-6 16-18 16z" fill="var(--piece-forest)" {...line} strokeWidth={2} /></Card>
    <Card x={160} y={108} r={10}><circle cx="0" cy="2" r="9" fill="var(--piece-orange)" {...line} strokeWidth={2} /><circle cx="-3" cy="2" r="1.6" fill={ink} /><circle cx="3" cy="-2" r="1.6" fill={ink} /><circle cx="0" cy="-10" r="4" fill={ink} /></Card>
  </> },
  oops: { alt: "Bugley holds up a red apple dotted with rain. The Guess Box prints a ticket that says Ladybug. It guessed wrong.", mood: "oops", bug: [8, 36], draw: <>
    <Tree x={298} y={108} />
    <g transform="translate(128 96)"><path d="M0-12c-16-12-34 0-30 20s18 26 30 20c12 6 26 0 30-20s-14-32-30-20z" fill="var(--piece-red)" {...line} /><path d="M0-12c0-9 4-14 9-18" {...line} fill="none" /><path d="M8-28c8-6 16-4 18 0-5 6-13 6-18 0z" fill="var(--piece-green)" {...line} strokeWidth={2} />
      {[[-14, 2], [8, -2], [-4, 14], [16, 12]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="3" ry="4" fill="var(--piece-aqua)" stroke={ink} strokeWidth="1.5" />)}</g>
    <GuessBox x={232} y={96} ticket="LADYBUG!" />
    <g transform="translate(276 44)"><circle r="15" fill="var(--piece-yellow)" {...line} /><text x="0" y="7" textAnchor="middle" fontSize="20" fontWeight="900" fill={ink}>?</text></g>
  </> },
  decide: { alt: "Two children and Bugley stand together with a glowing lantern and a heart. The Guess Box sits quietly behind them.", mood: "celebrating", bug: [2, 30], draw: <>
    <Tree x={34} y={108} s={0.9} /><Tree x={296} y={104} s={1.1} />
    <GuessBox x={266} y={132} s={0.55} lit={false} />
    <Person x={138} y={108} skin="var(--learn-skin-1)" shirt="var(--piece-aqua)" hair="var(--piece-bark)" s={1.15} />
    <Person x={196} y={114} skin="var(--learn-skin-2)" shirt="var(--piece-yellow)" hair="var(--piece-ink)" />
    <Heart x={168} y={52} s={1.5} />
    <g transform="translate(232 150)"><circle r="26" fill="var(--glow)" opacity="0.25" /><rect x="-9" y="-12" width="18" height="24" rx="5" fill="var(--glow)" {...line} strokeWidth={2.5} /><path d="M-6-12c0-8 12-8 12 0" {...line} strokeWidth={2.5} fill="none" /></g>
  </> },
};

/** One story picture, with Bugley standing in it. */
export function LessonArt({ name, stage, className }: { name: string; stage: BugleyStage; className?: string }) {
  const sc = SCENES[name] ?? SCENES["meet"]!;
  return <div className={cn("learn-art", className)} role="img" aria-label={sc.alt} data-art={name}>
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden>{<Backdrop />}{sc.draw}</svg>
    <span className="learn-art-bug" style={{ left: `${sc.bug[0]}%`, top: `${sc.bug[1]}%` }} aria-hidden><Bugley stage={stage} expression={sc.mood} glow size="100%" /></span>
  </div>;
}

const ICONS: Record<string, React.ReactNode> = {
  guessbox: <GuessBox x={50} y={54} s={0.92} lit={false} />,
  heart: <Heart x={50} y={44} s={3.2} />,
  people: <><Person x={34} y={38} skin="var(--learn-skin-1)" shirt="var(--piece-aqua)" hair="var(--piece-bark)" s={0.9} /><Person x={68} y={42} skin="var(--learn-skin-2)" shirt="var(--piece-yellow)" hair="var(--piece-ink)" s={0.8} /></>,
};
/** A lesson picture for a card or an answer: the three lesson drawings here, otherwise a shared game piece. */
export function LearnPiece({ name, size = 56, className }: { name: string; size?: number; className?: string }) {
  const icon = ICONS[name];
  if (!icon) return <Piece name={name} size={size} className={className} />;
  return <svg viewBox="0 0 100 100" width={size} height={size} className={cn("shrink-0", className)} aria-hidden data-piece={name}>{icon}</svg>;
}
