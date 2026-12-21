import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Leaf, Lock, Map, Pause, Play, Volume2, X } from "lucide-react";
import { answerLesson, type LessonView } from "@/lib/curriculum.functions";
import type { LessonInput } from "@/lib/curriculum.server";
import { GOAL_WORDS, PHASE_LABEL, type Phase } from "@/lib/lesson";
import type { ChildProfile } from "@/lib/family";
import { useScrollTopOn } from "@/lib/scroll";
import { cn } from "@/lib/utils";
import { Bugley } from "@/components/brand/Bugley";
import { Button } from "@/components/ui/button";
import { ArcadeHome } from "@/components/games/arcade/ArcadeHome";
import { ARCADE_GAMES } from "@/lib/arcade";
import { LessonArt, LearnPiece } from "./art";

type Step = LessonView["steps"][number];

/** Device read-aloud, only when the child asks; no microphone or runtime AI. */
export function Hear({ text, label = "Read it to me" }: { text: string; label?: string }) {
  const [speaking, setSpeaking] = useState(false);
  const active = useRef(false);
  useEffect(() => () => { if (active.current && "speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);
  const speak = () => {
    if (!("speechSynthesis" in window)) return;
    if (speaking) { window.speechSynthesis.cancel(); active.current = false; setSpeaking(false); return; }
    window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.9;
    u.onend = u.onerror = () => { active.current = false; setSpeaking(false); }; active.current = true; setSpeaking(true); window.speechSynthesis.speak(u);
  };
  return <Button variant="ghost" size="sm" onClick={speak} aria-label={speaking ? "Stop reading" : label}>{speaking ? <Pause /> : <Volume2 />}{speaking ? "Stop" : label}</Button>;
}

/** The weekly lesson screen, within the existing Quest. Its saved state comes only from server-written records. */
export function LessonPlayer({ child, sessionId, lesson, onExit }: { child: ChildProfile; sessionId: string; lesson: LessonView; onExit: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(answerLesson);
  const [stepId, setStepId] = useState<string | null>(null);
  const [game, setGame] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; done: boolean } | null>(null);
  const [error, setError] = useState("");
  const [pendingAdvance, setPendingAdvance] = useState(false);
  const mutation = useMutation({ mutationFn: save });
  const busy = mutation.isPending;
  const step = lesson.steps.find((s) => s.id === stepId);
  useScrollTopOn(`${stepId ?? "week"}:${game ?? ""}:${paused}`);
  const focus = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (stepId) focus.current?.focus({ preventScroll: true }); }, [stepId]);
  const enter = (id: string | null) => { setError(""); setFeedback(null); setStepId(id); setPendingAdvance(false); };
  const chooseQuest = (q: 1 | 2 | 3) => { const mine = lesson.steps.filter((s) => s.quest === q && !s.optional); const st = mine.find((s) => !s.done) ?? mine[0]; if (st?.open) enter(st.id); };
  async function send(input: LessonInput) {
    if (!step || busy) return; setError("");
    try {
      const r = await mutation.mutateAsync({ data: { childId: child.id, sessionId, activityId: step.id, input } });
      setFeedback({ ok: r.correct, text: r.message, done: r.done });
      await qc.invalidateQueries({ queryKey: ["quest", "chapter", child.id, sessionId] });
      void qc.invalidateQueries({ queryKey: ["quest", "map", child.id] }); void qc.invalidateQueries({ queryKey: ["curriculum"] });
      if (input.kind === "story" || input.kind === "make" || input.kind === "reflect" || input.kind === "connect") setPendingAdvance(true);
    } catch (e) { setError(e instanceof Error ? e.message : "That didn’t save. Try again."); }
  }
  function next() {
    if (!step) return; const i = lesson.steps.findIndex((s) => s.id === step.id); const nxt = lesson.steps[i + 1];
    if (nxt && nxt.quest === step.quest && nxt.open) enter(nxt.id); else enter(null);
  }
  useEffect(() => { if (pendingAdvance && step?.done) { setPendingAdvance(false); const i = lesson.steps.findIndex((s) => s.id === step.id); const nxt = lesson.steps[i + 1]; if (nxt && nxt.quest === step.quest && nxt.open) enter(nxt.id); else enter(null); } }, [pendingAdvance, lesson]);

  if (game) {
    const id = ARCADE_GAMES.find((g) => g.id === game)?.id;
    return <div className="learn-player"><div className="mb-4 flex items-center justify-between gap-2"><Button variant="secondary" onClick={() => setGame(null)}><ArrowLeft />Back to lesson</Button><span className="text-sm text-muted-foreground">Extra practice · no lesson credit</span></div>
      {id && <ArcadeHome child={child} family={[child]} initial={id} myGames={null} onCreate={() => {}} />}</div>;
  }
  if (paused) return <section className="learn-pause learn-panel text-center"><Bugley stage={child.bugley_stage} expression="sleepy" size={144} /><h1 className="text-3xl">Take your time</h1><p className="mt-3 text-lg">Your finished steps are saved. Come back when you’re ready.</p><div className="mt-6 flex flex-wrap justify-center gap-3"><Button size="lg" onClick={() => setPaused(false)}><Play />Keep learning</Button><Button variant="secondary" size="lg" onClick={onExit}><Map />Back to map</Button></div></section>;
  if (!step) return <WeekHome child={child} lesson={lesson} onQuest={chooseQuest} onExit={onExit} />;
  const quest = lesson.quests.find((q) => q.quest === step.quest)!;
  const at = lesson.steps.filter((s) => s.quest === step.quest).findIndex((s) => s.id === step.id);
  const qsSteps = lesson.steps.filter((s) => s.quest === step.quest);
  const okNext = step.done || feedback?.done || step.optional;
  return <article className="learn-player" data-testid="lesson-player">
    <div className="learn-toolbar"><Button variant="ghost" size="sm" disabled={busy} onClick={() => enter(null)}><ArrowLeft />Week</Button><span className="learn-small">Quest {step.quest} · {quest.title}</span><Button variant="ghost" size="sm" disabled={busy} onClick={() => setPaused(true)}><Pause />Pause</Button></div>
    <ol className="learn-step-dots" aria-label="Quest steps">{qsSteps.map((s, i) => <li key={s.id}><span aria-label={`${i + 1}: ${s.title}${s.done ? " (done)" : s.id === step.id ? " (now)" : ""}`} className={cn(s.done && "done", s.id === step.id && "now")} />{i < qsSteps.length - 1 && <i />}</li>)}</ol>
    <section className="learn-panel step-enter" key={step.id}>
      <div className="learn-phase"><Leaf className="size-4" /><span>{PHASE_LABEL[step.phase as Phase]}</span>{step.optional && <span className="ml-auto">Extra</span>}</div>
      <h1 ref={focus} tabIndex={-1} className="learn-title">{step.title}</h1>
      <p className="learn-prompt">{step.text}</p>
      {step.item.type !== "story" && <Hear text={`${step.title}. ${step.text}${step.item.type === "choice" && step.item.say ? ` The Guess Box says: ${step.item.say}.` : ""}`} />}
      <StepBody key={step.id} step={step} child={child} busy={busy} onSend={send} onGame={setGame} />
      {error && <div role="alert" className="learn-feedback learn-error"><p>{error}</p><p className="mt-1 text-sm">Your earlier steps are saved. If it’s time for a break, ask your grown-up; otherwise try this step again.</p></div>}
      {feedback?.text && <div role="status" className={cn("learn-feedback", feedback.ok ? "learn-ok" : "learn-retry")} data-testid="lesson-feedback"><span className="font-display">{feedback.ok ? "Good thinking." : "Try it another way."}</span><p>{feedback.text}</p><Hear text={feedback.text} label="Read the feedback" /></div>}
    </section>
    <div className="learn-bottom"><Button variant="secondary" disabled={busy} onClick={() => at > 0 ? enter(qsSteps[at - 1]!.id) : enter(null)}><ArrowLeft />Back</Button>
      {step.item.type === "connect" ? <Button disabled={busy} onClick={next}>Skip game<ArrowRight /></Button> : (step.item.type === "choice" || step.item.type === "sort" || step.done) && <Button disabled={busy || !okNext} onClick={next}>{at < qsSteps.length - 1 ? "Next" : "Back to week"}<ArrowRight /></Button>}
    </div>
    <p className="learn-save-note">Finished steps save as you go. No rush, no points.</p>
  </article>;
}

function WeekHome({ child, lesson, onQuest, onExit }: { child: ChildProfile; lesson: LessonView; onQuest: (q: 1 | 2 | 3) => void; onExit: () => void }) {
  return <section className="learn-week" data-testid="lesson-week">
    <div className="learn-week-head"><LessonArt name={lesson.finished ? "decide" : "meet"} stage={child.bugley_stage} /><div><p className="learn-kicker">Unit {lesson.unitNumber}: {lesson.unit} · Week {lesson.week}</p><h1 className="learn-title">{lesson.title}</h1><p className="learn-prompt">{lesson.question}</p><span className="learn-label">Draft lesson · {lesson.version}</span></div></div>
    <div className="learn-week-goals"><p className="font-display">This week I can…</p><ul>{lesson.goals.map((g) => <li key={g.id}>{lesson.finished ? <Check className="size-5 shrink-0" /> : <Leaf className="size-5 shrink-0" />}<span>{g.can}</span></li>)}</ul></div>
    {lesson.finished && <div className="learn-finished" role="status"><Bugley stage={child.bugley_stage} expression="celebrating" size={82} /><div><h2 className="font-display text-2xl">You finished Week {lesson.week}!</h2><p>You met AI, made something of your own, and showed what you know.</p><p className="mt-2 text-sm">A second try counts as learning, too. Your grown-up can see what you tried.</p></div></div>}
    <div className="learn-quests">{lesson.quests.map((q) => <button key={q.quest} disabled={q.state === "locked"} onClick={() => onQuest(q.quest)} className={cn("learn-quest", `quest-${q.quest}`, q.state === "done" && "is-done")} aria-label={`${q.state === "done" ? "Open again" : "Open"} Quest ${q.quest}: ${q.title}`}>
      <span className="learn-quest-icon">{q.state === "locked" ? <Lock /> : q.state === "done" ? <Check /> : q.quest === 1 ? <BookOpen /> : q.quest === 2 ? <Leaf /> : <LearnPiece name="kite" size={38} />}</span>
      <span className="min-w-0 flex-1"><span className="learn-small">Quest {q.quest} · about {q.minutes} min{q.quest === 2 && " with game"}</span><span className="block font-display text-xl">{q.title}</span><span className="block text-sm">{q.blurb}</span><span className="learn-quest-state">{q.state === "locked" ? "Finish the quest before this one" : q.state === "done" ? "Finished · open again" : q.done ? `${q.done} of ${q.total} steps finished · keep going` : "Ready when you are"}</span></span><ChevronRight className="shrink-0" />
    </button>)}</div>
    <p className="learn-save-note">{child.age_band === "sprouts" ? "Your grown-up can read with you. Take one little quest at a time." : "Try one quest at a time, or take a break between them. Finished steps are saved."}</p>
    {lesson.finished && <div className="learn-panel mt-5"><h2 className="font-display text-xl">What you showed</h2><ul className="mt-3 space-y-3">{lesson.goals.map((g) => <li key={g.id}><p className="font-semibold">{g.can}</p><p className="text-sm text-muted-foreground">{GOAL_WORDS[g.status]}</p></li>)}</ul></div>}
    <div className="learn-mission"><Leaf /><div><h2 className="font-display text-lg">Together, away from the screen</h2><p>{lesson.mission?.title ?? "Try a family mission"}</p><p className="mt-1 text-sm">Ask your grown-up to open the guide in Parent Hub. It’s extra — no need to do it to finish the week.</p></div></div>
    <Button variant="secondary" onClick={onExit} className="mt-6"><Map />Back to map</Button>
  </section>;
}

function StepBody({ step, child, busy, onSend, onGame }: { step: Step; child: ChildProfile; busy: boolean; onSend: (input: LessonInput) => Promise<void>; onGame: (game: string) => void }) {
  const it = step.item;
  if (it.type === "story") return <Story pages={it.pages} stage={child.bugley_stage} done={step.done} busy={busy} onDone={() => onSend({ kind: "story" })} />;
  if (it.type === "choice") return <div className="learn-choices-wrap">
    {it.say && <div className="learn-guess"><LearnPiece name="guessbox" size={70} /><div><span className="learn-small">The Guess Box says</span><p className="font-display text-xl">“{it.say}”</p></div></div>}
    <div className="learn-choices">{it.options.map((o, i) => <button className={cn("learn-answer", step.done && step.saved.pick === o.label && "is-chosen")} key={i} disabled={busy || step.done} onClick={() => void onSend({ kind: "choice", choice: i })}>{o.piece && <LearnPiece name={o.piece} size={52} />}<span>{o.label}</span>{step.done && step.saved.pick === o.label && <Check className="size-5 shrink-0" />}</button>)}</div>
    {step.done && <p className="learn-saved"><Check />Answer saved.</p>}
  </div>;
  if (it.type === "sort") return <Sort step={step} item={it} busy={busy} onSend={onSend} />;
  if (it.type === "make") return <div className="learn-make"><LearnPiece name={child.age_band === "sprouts" ? "kite" : "storybook"} size={110} /><ol>{it.steps.map((t, i) => <li key={i}><span>{i + 1}</span><p>{t}</p></li>)}</ol><div className="learn-keep"><Leaf /><p>{it.keep}</p></div><p className="mt-4 text-sm text-muted-foreground">Keep the drawing or writing with you. You don’t need to upload it here.</p>{step.done ? <p className="learn-saved"><Check />You said you finished making it.</p> : <Button size="lg" disabled={busy} onClick={() => void onSend({ kind: "make" })}>I made it<ArrowRight /></Button>}</div>;
  if (it.type === "connect") return <div className="learn-connect"><LearnPiece name={it.game === "memory_meadow" ? "butterfly" : it.game === "dragon_catch" ? "dinosaur" : "flashlight"} size={100} /><h2 className="font-display text-2xl">{it.name}</h2><p className="mt-2 text-lg">{it.look}</p><p className="mt-4 text-sm text-muted-foreground">Extra practice, not a learning check. This game uses a pretend or locally trained helper. No paid drawing needed.</p><div className="mt-5 flex flex-wrap gap-3"><Button onClick={() => onGame(it.game)}><Play />Play {it.name}</Button>{!step.done && <Button variant="secondary" disabled={busy} onClick={() => void onSend({ kind: "connect" })}>I tried the game<Check /></Button>}</div></div>;
  return <Reflection step={step} item={it} busy={busy} onSend={onSend} />;
}

function Story({ pages, stage, done, busy, onDone }: { pages: { art: string; text: string }[]; stage: ChildProfile["bugley_stage"]; done: boolean; busy: boolean; onDone: () => Promise<void> }) {
  const [page, setPage] = useState(0); const p = pages[page]!;
  return <div className="learn-story"><LessonArt name={p.art} stage={stage} /><p className="learn-story-text" aria-live="polite">{p.text}</p><div className="learn-story-tools"><Hear key={page} text={p.text} /><span className="learn-small">{page + 1} / {pages.length}</span></div><div className="learn-story-turn"><Button variant="secondary" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ArrowLeft /></Button>{page < pages.length - 1 ? <Button onClick={() => setPage(page + 1)} aria-label="Next page"><ArrowRight /></Button> : !done && <Button disabled={busy} onClick={() => void onDone()}>I heard the story<Check /></Button>}</div></div>;
}
function Sort({ step, item: it, busy, onSend }: { step: Step; item: Extract<Step["item"], { type: "sort" }>; busy: boolean; onSend: (input: LessonInput) => Promise<void> }) {
  const [card, setCard] = useState<string | null>(null); const saved = step.saved.cards ?? {};
  const chosen = it.cards.find((c) => c.key === card); const left = it.cards.filter((c) => !saved[c.key]);
  useEffect(() => { if (card && saved[card]) setCard(null); }, [saved, card]);
  const pickFocus = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!card && left.length) pickFocus.current?.focus({ preventScroll: true }); }, [Object.keys(saved).length]);
  return <div className="learn-sort"><div className="learn-sort-top"><p className="font-semibold" aria-live="polite">{step.done ? "All the cards are placed!" : chosen ? `Where does “${chosen.label}” go?` : "Pick a card below"}</p><span className="learn-small">{Object.keys(saved).length} / {it.cards.length}</span></div>
    <div className={cn("learn-baskets", it.bins.length === 3 && "three")}>{it.bins.map((bin) => <div className="learn-basket" key={bin.key}><button disabled={busy || !chosen || step.done} aria-label={`Place in ${bin.label}`} onClick={() => chosen && void onSend({ kind: "sort", card: chosen.key, bin: bin.key })}>{bin.piece && <LearnPiece name={bin.piece} size={58} />}<span>{bin.label}</span><span className="learn-bin-tip">{chosen ? "Put it here" : "Choose a card first"}</span></button><div className="learn-placed" aria-label={`Cards in ${bin.label}`}>{it.cards.filter((c) => saved[c.key] === bin.key).map((c) => <span key={c.key} className="learn-placed-card">{c.piece && <LearnPiece name={c.piece} size={24} />}<span>{c.label}</span><Check className="size-3 shrink-0" /></span>)}</div></div>)}</div>
    <div className="learn-sort-cards">{left.map((c, i) => <button key={c.key} ref={i === 0 ? pickFocus : undefined} disabled={busy || step.done} aria-pressed={card === c.key} className={cn("learn-sort-card", card === c.key && "is-chosen")} onClick={() => setCard(card === c.key ? null : c.key)}>{c.piece && <LearnPiece name={c.piece} size={48} />}<span>{c.label}</span></button>)}</div>
    {step.done && <p className="learn-saved"><Check />Card sort saved. You can look at your choices above.</p>}
  </div>;
}
function Reflection({ step, item: it, busy, onSend }: { step: Step; item: Extract<Step["item"], { type: "reflect" }>; busy: boolean; onSend: (input: LessonInput) => Promise<void> }) {
  const [picked, setPicked] = useState<number | null>(null);
  if (step.done) return <div className="learn-reflection-saved"><Bugley expression="happy" size={82} /><blockquote>“{step.saved.pick}”</blockquote><p className="learn-saved"><Check />Your thought is saved.</p></div>;
  return <div><div className="learn-choices mt-4">{it.starters.map((s, i) => <button key={i} aria-pressed={picked === i} disabled={busy} className={cn("learn-answer", picked === i && "is-chosen")} onClick={() => setPicked(i)}>{s.piece && <LearnPiece name={s.piece} size={52} />}<span>{s.label}</span></button>)}</div><Button className="mt-5" size="lg" disabled={busy || picked === null} onClick={() => picked !== null && void onSend({ kind: "reflect", starter: picked })}>Save my thought<ArrowRight /></Button><p className="mt-2 text-sm text-muted-foreground">There is no right or wrong answer here. Your own words can go on your paper.</p></div>;
}
