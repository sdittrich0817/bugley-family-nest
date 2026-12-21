import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock, Download, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChildProfile } from "@/lib/family";
import { completeFamilySession, getFamilyCurriculum } from "@/lib/curriculum.functions";
import { GOAL_WORDS, PILLARS } from "@/lib/lesson";
import { LessonArt } from "./art";
import { Hear } from "./LessonPlayer";
import { cn } from "@/lib/utils";

type Week = NonNullable<Awaited<ReturnType<typeof getFamilyCurriculum>>["week"]>;
const LABEL: Record<string, string> = { sprouts: "Sprouts · ages 5–6", explorers: "Explorers · ages 7–9", builders: "Builders · ages 10–12" };

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
/** Parent discovery/teaching guide and descriptive evidence on the existing Hub and Family Table. */
export function ParentWeek({ week, kids, table = false }: { week: Week; kids: ChildProfile[]; table?: boolean }) {
  const bands = Object.keys(week.bands); const [band, setBand] = useState(bands[0] ?? "explorers");
  const [picked, setPicked] = useState<string[]>([]); const [error, setError] = useState("");
  const qc = useQueryClient(), save = useServerFn(completeFamilySession);
  const finish = useMutation({ mutationFn: save });
  const bp = week.bands[band];
  const relevant = kids.filter((k) => week.children[k.id]);
  async function recordMission() { setError(""); try { await finish.mutateAsync({ data: { sessionId: week.sessionId, childIds: picked } }); await qc.invalidateQueries({ queryKey: ["curriculum"] }); setPicked([]); } catch (e) { setError(e instanceof Error ? e.message : "That didn’t save. Try again."); } }
  return <section className={cn("learn-parent", table && "learn-table")} data-testid="parent-week">
    <div className="learn-parent-head"><LessonArt name="decide" stage="navigator" /><div><p className="learn-kicker">This week · Unit {week.unitNumber}: {week.unit} · Week {week.weekNumber}</p><h2 className="learn-title">{week.title}</h2><p className="learn-prompt">{week.question}</p><p className="learn-label">Draft for educator review · {week.version}</p></div></div>
    <div className="learn-parent-lead"><Clock className="shrink-0" /><p><strong>About 3 minutes for you.</strong> The child does three little quests: Discover, Practice, Make &amp; Show. You help with a question, not a lecture. The family mission is optional.</p></div>
    <div className="learn-parent-tracks" role="group" aria-label="Learning tracks">{bands.map((b) => <Button key={b} aria-pressed={band === b} variant={band === b ? "default" : "secondary"} onClick={() => setBand(b)}>{LABEL[b]}</Button>)}</div>
    {bp && <div className="learn-guide" key={band}>
      <div className="learn-guide-main"><p className="learn-kicker">Parent discovery</p><h3 className="font-display text-2xl">The idea in a nutshell</h3><p className="mt-3 leading-relaxed">{bp.guide.idea}</p><Hear text={bp.guide.idea} label="Read the parent guide" />
        <div className="learn-say"><p className="font-semibold">Try saying</p>{bp.guide.say.map((s) => <p key={s}>{s}</p>)}</div>
        <div className="learn-guide-two"><div><h4 className="font-display text-lg">Ask one of these</h4><ul>{bp.guide.ask.map((s) => <li key={s}>{s}</li>)}</ul></div><div><h4 className="font-display text-lg">Listen for</h4><ul>{bp.guide.listen.map((s) => <li key={s}>{s}</li>)}</ul></div></div>
        <details className="mt-4"><summary className="cursor-pointer font-semibold">A common mix-up</summary><p className="mt-2 leading-relaxed">{bp.guide.myth}</p></details>
        <details className="mt-4"><summary className="cursor-pointer font-semibold">Learning goals &amp; how we check them</summary><ul className="mt-3 space-y-4">{bp.objectives.map((o) => <li key={o.id}><p className="learn-small">{PILLARS[o.pillar]}</p><p className="font-semibold">{o.can}</p><p className="mt-1 text-sm text-muted-foreground">{o.measure}</p></li>)}</ul><p className="mt-4 text-sm text-muted-foreground">The final questions check understanding in new situations. Tapping through stories, making something or playing a game is participation, not proof of understanding. No grades, diagnoses or ability labels.</p></details>
      </div>
      <div className="learn-parent-mission"><p className="learn-kicker"><Leaf className="inline size-4" /> Together, off screen · about {bp.minutes.mission} min</p><h3 className="font-display text-2xl">{bp.mission.title}</h3><p className="mt-2 text-sm">You need: {bp.mission.need.length ? bp.mission.need.join(", ") : "just yourselves"}.</p><ol className="mt-4">{bp.mission.steps.map((s, i) => <li key={s}><span>{i + 1}</span><p>{s}</p></li>)}</ol><div className="learn-say"><p className="font-semibold">Talk together</p><p>{bp.mission.talk}</p></div><p className="mt-3 text-sm text-muted-foreground">The child can point, draw or explain aloud to you. No need to type, upload a photo or share personal details. Keep the handmade piece for their portfolio.</p>
        <div className="mt-4"><p className="font-semibold text-sm">If you tried it, who joined in?</p><div className="mt-2 flex flex-wrap gap-2">{relevant.map((k) => <Button key={k.id} variant={picked.includes(k.id) ? "default" : "outline"} aria-pressed={picked.includes(k.id)} onClick={() => setPicked(picked.includes(k.id) ? picked.filter((x) => x !== k.id) : [...picked, k.id])}>{k.nickname}</Button>)}</div><Button className="mt-3" variant="secondary" disabled={!picked.length || finish.isPending} onClick={() => void recordMission()}><Check />Record family mission</Button>{error && <p role="alert" className="mt-2">{error}</p>}<p className="mt-2 text-xs text-muted-foreground">A parent-recorded activity, separate from the child’s learning checks. It does not finish their lesson.</p></div>
      </div>
    </div>}
    <div className="learn-evidence"><h3 className="font-display text-2xl">What your child showed</h3><p className="mt-2 text-sm text-muted-foreground">Descriptive notes from this lesson, not a score or a claim about ability. Another try counts as learning.</p>
      <div className="learn-evidence-cards">{relevant.map((k) => { const r = week.children[k.id]!; const ev = r.evidence; return <div className="learn-evidence-card" key={k.id} data-testid={`evidence-${k.id}`}><div className="flex flex-wrap justify-between gap-2"><h4 className="font-display text-xl">{k.nickname}</h4><span className="learn-small">{LABEL[k.age_band]}</span></div><p className="mt-2 text-sm"><strong>{ev.steps.done} of {ev.steps.total} lesson steps</strong>{ev.finished ? " · week finished" : " · not finished yet"}</p>
        <ul className="learn-goal-evidence">{ev.goals.map((g) => <li key={g.id}><span className={cn("learn-evidence-dot", g.status === "shown" || g.status === "support" ? "shown" : "")} aria-hidden /><div><p>{g.can}</p><p className="font-semibold text-sm">{GOAL_WORDS[g.status]}</p>{g.next && <p className="mt-1 text-sm text-muted-foreground"><strong>Next practice:</strong> {g.next}</p>}</div></li>)}</ul>
        <details><summary className="cursor-pointer text-sm font-semibold">Practice, own work &amp; adult check</summary><ul className="mt-3 space-y-2 text-sm">{ev.practice.map((p) => <li key={p}>{p}</li>)}<li>Handmade piece: {ev.made ? "the child said they finished it. You can look at it together." : "not recorded yet."}</li><li>{ev.reflection ? <>Looking back: “{ev.reflection.pick}”{ev.reflection.own && <> · “{ev.reflection.own}”</>}</> : "No reflection recorded yet."}</li>{ev.game && <li>{ev.game}: child said they tried it. Extra practice, not a learning check.</li>}<li>Family mission: {r.missionAt ? `a parent recorded participation on ${r.missionAt}.` : "not recorded; optional."}</li></ul><p className="mt-3 text-sm">Optional adult check: ask your child to explain one choice without seeing the screen. Keep a short note beside their handmade piece. Bugley does not infer whether that happened.</p></details>
        <Button className="mt-4" variant="outline" onClick={() => download(r.record, `bugley-week-${week.weekNumber}-${k.nickname.replace(/[^\p{L}\p{N}-]/gu, "-")}.txt`)}><Download />Save {k.nickname}’s week record</Button>
      </div>; })}</div>
      <p className="learn-save-note">Estimated teaching time, not certified hours. This draft is not an accredited course or a claim of funding eligibility.</p>
    </div>
  </section>;
}
