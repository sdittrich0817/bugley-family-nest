import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { kidFamilyOptions as familyOptions, useStudioPlayer } from "@/lib/kid-family";
import { setKidZoneLocked } from "@/lib/kid-zone";
import { useScrollTopOn } from "@/lib/scroll";
import type { ChildProfile } from "@/lib/family";
import { Bugley } from "@/components/brand/Bugley";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Chapter, QuestMap } from "@/components/learn/Quest";

export const Route = createFileRoute("/_kid/kids_/quest")({
  head: () => ({ meta: [
    { title: "Bugley’s Quest · Kid Zone" }, { name: "description", content: "Help Bugley light up the Glimmerwood and learn how AI works, one chapter at a time." },
    { property: "og:title", content: "Bugley’s Quest · Kid Zone" }, { property: "og:description", content: "Light up the Glimmerwood with Bugley." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(familyOptions),
  component: QuestPage,
});

function QuestPage() {
  const { data } = useSuspenseQuery(familyOptions);
  const navigate = useNavigate();
  const missing = useCallback(() => { void navigate({ to: "/kids", replace: true }); }, [navigate]);
  useEffect(() => { setKidZoneLocked(true); }, []);
  const { childId, error } = useStudioPlayer(data.children, missing);
  const child = data.children.find((c) => c.id === childId);
  const [open, setOpen] = useState<string | null>(null); useScrollTopOn(open ?? "map");
  if (!child) return <p className="p-6" role={error ? "alert" : "status"}>{error || "Opening the quest…"}</p>;
  return <div className={cn("min-h-screen bg-background text-foreground", `skin-${child.age_band}`)}>
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur"><div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
      {open ? <Button variant="ghost" onClick={() => setOpen(null)}><ArrowLeft />Map</Button> : <Button asChild variant="ghost"><Link to="/kids"><ArrowLeft />Home</Link></Button>}
      <p className="font-display text-xl">Bugley’s Quest</p>
    </div></header>
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-4">{open ? <Chapter child={child} sessionId={open} onExit={() => setOpen(null)} /> : <QuestMap child={child} onOpen={setOpen} />}</main>
  </div>;
}

