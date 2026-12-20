import { z } from "zod";
import { getWorkspace } from "@/lib/workspace.functions";
import { CreativeWorkspace } from "@/components/studio/CreativeWorkspace";
import { DeleteCreationButton } from "@/components/studio/DeleteCreationButton";
import { useScrollTopOn } from "@/lib/scroll";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Paintbrush, Gamepad2, Heart, Image as ImageIcon, LayoutGrid, Library, Pencil, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { kidFamilyOptions as familyOptions, useStudioPlayer } from "@/lib/kid-family";
import { getChildGlow } from "@/lib/glow.functions";
import { type Band } from "@/lib/kid-zone";
import { listAlbum, listInProgress, updateCreation, CREATION_KINDS, type Creation, type CreationKind } from "@/lib/studio.functions";
import { kidPlanOptions as billingOptions } from '@/lib/kid-family';
import { getStripeEnvironment } from "@/lib/stripe";
import { StudioDashboard } from "@/components/studio/StudioDashboard";
import { GlowMeter } from "@/components/studio/GlowMeter";
import { DrawingRestNotice } from "@/components/studio/DrawingRestNotice";
import { Sidekick, useBugleyChat, type SidekickChild } from "@/components/studio/Sidekick";
import { BugleyGuide } from "@/components/studio/Guided";
import { BugleyStep, type StepChoice } from "@/components/studio/BugleyStep";
import { Bugley } from "@/components/brand/Bugley";
import { PictureMaker } from "@/components/studio/Makers";
import { StoryMaker } from "@/components/studio/StoryMaker";
import { ComicMaker } from "@/components/studio/ComicMaker";
import { BookBuilder } from "@/components/studio/BookBuilder";
import { HeroBuilder } from "@/components/studio/HeroBuilder";
import { listCast, stylesOptions } from "@/lib/images.functions";
import { STYLE_THUMBS } from "@/lib/style-thumbs";
import { bookFromOneShot } from "@/lib/book.functions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import pictureArt from "@/assets/illustrations/studio-picture.jpg";
import comicArt from "@/assets/illustrations/studio-comic-adventure.jpg";
import storyArt from "@/assets/illustrations/studio-story.jpg";

export const Route = createFileRoute("/_kid/kids_/studio")({
  head: () => ({ meta: [
    { title: "Bugley’s Studio · Kid Zone" }, { name: "description", content: "Make pictures, stories, comics and games with Bugley, your AI helper." },
    { property: "og:title", content: "Bugley’s Studio · Kid Zone" }, { property: "og:description", content: "Make pictures, stories, comics and games with Bugley." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  validateSearch: z.object({ project: z.string().uuid().optional(), kind: z.enum(["comic", "story", "picture"]).optional(), book: z.string().uuid().optional(), album: z.boolean().optional() }),
  loader: ({ context }) => context.queryClient.ensureQueryData(familyOptions),
  component: StudioPage,
});

function StudioPage() {
  const { data } = useSuspenseQuery(familyOptions);
  const navigate = useNavigate();
  const onMissing = useCallback(() => { void navigate({ to: "/kids", replace: true }); }, [navigate]);
  const { childId, error } = useStudioPlayer(data.children, onMissing);
  const { data: billing } = useQuery(billingOptions(getStripeEnvironment()));
  useEffect(() => { if (billing && !billing.active) void navigate({ to: "/kids", replace: true }); }, [billing, navigate]);
  const child = data.children.find((c) => c.id === childId);
  if (error) return <p role="alert" className="p-6">{error}</p>;
  if (!child) return null;
  return <Studio child={child as SidekickChild & { age_band: Band }} />;
}

const CREATE_CHOICES: StepChoice[] = [
  { key: "picture", label: "Make a Picture", image: pictureArt },
  { key: "comic", label: "Build a Comic", image: comicArt },
  { key: "story", label: "Tell a Story", image: storyArt },
];

function Studio({ child }: { child: SidekickChild & { age_band: Band } }) {
  const navigate = useNavigate();
  const band = child.age_band;
  const sprouts = band === "sprouts";
  const search = Route.useSearch();
  const [view, setView] = useState<View>(search.album ? "album" : search.book ? "book" : search.project ? search.kind ?? "comic" : "home"); useScrollTopOn(view);
  const [pictureId, setPictureId] = useState<string | null>(search.kind === "picture" ? search.project ?? null : null);
  const [storyId, setStoryId] = useState<string | null>(search.kind === "story" ? search.project ?? null : null);
  const [storyDirty, setStoryDirty] = useState(false);
  const [comicId, setComicId] = useState<string | null>(search.kind === "comic" || !search.kind ? search.project ?? null : null);
  const [bookId, setBookId] = useState<string | null>(search.book ?? null);
  const [inBook, setInBook] = useState(false);
  const openSaved = async (kind: "comic" | "story" | "picture", id: string) => {
    try {
      const p = await getWorkspace({ data: { childId: child.id, id } });
      if (p.workspace.v3) { void navigate({ to: "/kids/studio/v3", search: { project: id } }); return; }
      if (kind === "comic") setComicId(id); else if (kind === "story") setStoryId(id); else setPictureId(id);
      setView(kind);
    } catch(e) { toast.error(e instanceof Error ? e.message : "That creation couldn’t open."); }
  };
  // A chapter opens in the same screen the album would use: Create for work made there, the older editor otherwise.
  const [chapterRecap, setChapterRecap] = useState("");
  const openChapter = (kind: "story" | "comic", id: string, recap = "") => { setInBook(true); setChapterRecap(recap); void openSaved(kind, id); };
  useEffect(() => {
    const id = view === "comic" ? comicId : view === "story" ? storyId : view === "picture" ? pictureId : null;
    if (id && (view === "comic" || view === "story" || view === "picture") && (search.project !== id || search.kind !== view)) void navigate({ to: "/kids/studio", search: { project: id, kind: view }, replace: true });
  }, [view, comicId, storyId, pictureId, search.project, search.kind, navigate]);
  const greeting = `Hi ${child.nickname}! Want to create something or play a game?`;
  const chat = useBugleyChat(child, VIEW_CONTEXT[view], greeting, [], view === "story" ? storyId ?? undefined : undefined, view === "comic" ? comicId ?? undefined : undefined, (a) => {
    const v = a.action === "open:album" ? "album" : a.action === "open:picture" ? "picture" : a.action === "open:story" ? "story" : a.action === "open:comic" ? "comic" : "character";
    if (["story", "comic", "picture"].includes(view)) { if (a.action === "open:characters" || a.action === "open:character_new") document.querySelector<HTMLButtonElement>("[data-workspace-characters]")?.click(); return; }
    // A3.4.0: new comics start character-first in Create, never in the older idea-start workspace.
    if (v === "comic") { void navigate({ to: "/kids/studio/v3", search: { kind: "comic" } }); return; }
    if (v === "story") setStoryId(null);
    setInBook(false); setView(v as View);
  });
  const { data: glow } = useQuery({ queryKey: ["glow", child.id], queryFn: () => getChildGlow({ data: { childId: child.id } }) });
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  useEffect(() => { if (view === "home") chat.say(greeting, []); if (view === "album") chat.say("Here’s everything you’ve made!", []); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className={cn("min-h-screen bg-background text-foreground", `skin-${band}`)}>
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
        {view !== "home"
          ? <Button variant="ghost" onClick={() => { if (storyDirty && !window.confirm("Leave without saving your latest words?")) return; setStoryDirty(false); if (inBook && (view === "story" || view === "comic")) { setView("book"); } else { setInBook(false); setView("home"); void navigate({ to: "/kids/studio", search: {}, replace: true }); } }}><ArrowLeft className="size-5" />{inBook && (view === "story" || view === "comic") ? "My book" : "Studio"}</Button>
          : <Link to="/kids" className="flex items-center gap-2 rounded-full px-3 py-2 font-semibold hover:bg-muted"><ArrowLeft className="size-5" />{sprouts ? "Home" : "Kid Zone"}</Link>}
        {glow ? <GlowMeter compact total={glow.total} allowance={glow.allowance} stage={child.bugley_stage} /> : <span className="h-10 w-32" />}
      </div>
    </header>
    <div className="mx-auto max-w-4xl space-y-6 px-4 pb-32 pt-5">
      {!["home", "create", "comic", "story", "picture"].includes(view) && <BugleyGuide child={child} chat={chat} />}
      <main className="min-w-0">
        {view !== "album" && <DrawingRestNotice />}
        {view === "create" ? <BugleyStep child={child} question="What do you want to make?" choices={CREATE_CHOICES} allowOwnIdea={false} onBack={() => setView("home")} onChoose={(c) => { const v = c.key as View; if (v === "comic") { void navigate({ to: "/kids/studio/v3", search: { kind: "comic" } }); return; } if (v === "story") setStoryId(null); setInBook(false); setView(v); }} />
          : view === "home" ? <StudioDashboard child={child} glow={glow} onAlbum={() => setView("album")} />
          : view === "picture" || view === "story" || view === "comic" ? <CreativeWorkspace key={`${view}-${child.id}`} child={child} kind={view} projectId={view === "comic" ? comicId : view === "story" ? storyId : pictureId} chat={chat} intro={inBook ? chapterRecap : ""} onDirty={setStoryDirty} onProject={(id) => { if (view === "comic") setComicId(id); else if (view === "story") setStoryId(id); else setPictureId(id); void navigate({ to: "/kids/studio", search: { project: id, kind: view }, replace: true }); }} onBook={(id) => { setBookId(id); setView("book"); }} />
          : view === "character" ? <CharacterFlow child={child} chat={chat} onDone={() => setView("home")} onBack={() => setView("home")} />
          : view === "book" ? <BookBuilder key={bookId ?? "new"} child={child} chat={chat} bookId={bookId} onBook={setBookId} onOpenChapter={openChapter} />
          : <Album onPicture={(id) => void openSaved("picture", id)} child={child} onStory={(id) => void openSaved("story", id)} onComic={(id) => void openSaved("comic", id)} onBook={(id) => { setBookId(id); setView("book"); }} />}
      </main>
      <Sidekick child={child} chat={chat} />
    </div>
  </div>;
}

type View = "home" | "create" | "album" | "picture" | "character" | "story" | "comic" | "book";
const VIEW_CONTEXT: Record<View, string> = { home: "Studio home", create: "Choosing what to create", album: "My Album", picture: "Picture Maker", character: "Character Creator", story: "Story Maker", comic: "Comic Maker", book: "Book Builder" };

/** Vault character building: pick a look, then the three-step builder. */
function CharacterFlow({ child, chat, onDone, onBack }: { child: SidekickChild; chat: ReturnType<typeof useBugleyChat>; onDone: () => void; onBack: () => void }) {
  const [style, setStyle] = useState<string | null>(null);
  const { data: styles = [] } = useQuery(stylesOptions);
  useEffect(() => { if (!style) chat.say("Let’s invent a character! First, pick a look.", []); }, [style]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!style) return <BugleyStep child={child} bare question="Pick a look for your character!" allowOwnIdea={false} onBack={onBack}
    choices={styles.map((s) => ({ key: s.key, label: s.name, image: STYLE_THUMBS[s.key] }))}
    onChoose={(c) => setStyle(c.key)} />;
  return <HeroBuilder child={child} chat={chat} styleKey={style} role="hero" onBack={() => setStyle(null)} onDone={onDone} />;
}

const KIND_LABEL: Record<CreationKind, string> = { picture: "Pictures", story: "Stories", comic: "Comics", book: "Books", character: "Characters", game: "Games" };
const KIND_ONE: Record<CreationKind, string> = { picture: "Picture", story: "Story", comic: "Comic", book: "Book", character: "Character", game: "Game" };

function Album({ child, onStory, onComic, onBook, onPicture }: { onPicture: (id: string) => void; child: SidekickChild; onStory: (id: string) => void; onComic: (id: string) => void; onBook: (id: string) => void }) {
  const qc = useQueryClient();
  const key = ["album", child.id];
  const { data: items = [], isLoading } = useQuery({ queryKey: key, queryFn: () => listAlbum({ data: { childId: child.id } }) });
  const [filter, setFilter] = useState<CreationKind | "all" | "favorites">("all");
  const [mode, setMode] = useState<"grid" | "projects">("grid");
  const kinds = useMemo(() => CREATION_KINDS.filter((k) => items.some((c) => c.kind === k)), [items]);
  const shown = useMemo(() => items.filter((c) => filter === "all" ? (c.kind !== "character" || c.images.length > 0) : filter === "favorites" ? c.favorite : c.kind === filter), [items, filter]);
  const projects = useMemo(() => {
    const m = new Map<string, Creation[]>();
    for (const c of shown) { const p = c.project ?? c.title; m.set(p, [...(m.get(p) ?? []), c]); }
    return [...m.entries()].map(([name, list]) => [name, list.sort((a, b) => a.position - b.position)] as const);
  }, [shown]);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  async function update(id: string, patch: { title?: string; favorite?: boolean; remove?: boolean }) {
    try {
      const r = await updateCreation({ data: { childId: child.id, id, ...patch } });
      if (!r.ok && "reply" in r) toast(r.reply);
      else if (patch.remove) toast("Moved away. A grown-up can bring it back.");
      await refresh();
    } catch { toast("Oops! Try again."); }
  }
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-3xl sm:text-4xl">My Album</h1>
      <div className="flex rounded-full bg-muted p-1">{(["grid", "projects"] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition", mode === m && "bg-card shadow-soft")}>{m === "grid" ? "Everything" : "Projects"}</button>)}</div>
    </div>
    <div className="flex flex-wrap gap-2">{(["all", ...kinds, "favorites"] as const).map((k) => <button key={k} onClick={() => setFilter(k)} className={cn("rounded-full border-2 px-3 py-1.5 text-sm font-semibold transition", filter === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary")}>{k === "all" ? "All" : k === "favorites" ? "♥ Favorites" : KIND_LABEL[k]}</button>)}</div>
    {isLoading ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-muted" />)}</div>
      : !shown.length ? <div className="flex flex-col items-center gap-3 rounded-3xl bg-card p-10 text-center shadow-soft">
          <Bugley stage={child.bugley_stage} expression="sleepy" size={96} />
          <p className="font-display text-xl">{items.length ? "Nothing here yet!" : "Your album is waiting for its first creation."}</p>
          <p className="text-muted-foreground">Everything you make in the Studio saves here by itself.</p>
        </div>
      : mode === "grid" ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">{shown.map((c) => <CreationCard key={c.id} c={c} onUpdate={update} onStory={onStory} onComic={onComic} onBook={onBook} onPicture={onPicture} childId={child.id} />)}</ul>
      : <div className="space-y-6">{projects.map(([name, list]) => <section key={name} className="rounded-3xl bg-card p-5 shadow-soft">
          <h2 className="text-xl">{name} <span className="text-sm font-normal text-muted-foreground">· {list.length} {list.length === 1 ? "piece" : "pieces"}</span></h2>
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">{list.map((c) => <CreationCard key={c.id} c={c} onUpdate={update} onStory={onStory} onComic={onComic} onBook={onBook} onPicture={onPicture} childId={child.id} />)}</ul>
        </section>)}</div>}
  </div>;
}

function CreationCard({ c, onUpdate, onStory, onComic, onBook, onPicture, childId }: { onPicture: (id: string) => void; childId: string; c: Creation; onUpdate: (id: string, p: { title?: string; favorite?: boolean; remove?: boolean }) => void; onStory: (id: string) => void; onComic: (id: string) => void; onBook: (id: string) => void }) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(c.title);
  const draft = c.kind === "character" && !c.images.length;
  const open = () => c.kind === "picture" ? onPicture(c.id) : c.kind === "story" ? onStory(c.id) : c.kind === "comic" ? onComic(c.id) : c.kind === "book" ? onBook(c.id)
    : c.kind === "character" ? void navigate({ to: "/kids/studio/v3", search: draft ? { draft: c.id } : { character: c.id } }) : void navigate({ to: "/kids/studio/games", search: { game: c.id } });
  return <li className="group overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
    <div className="relative">
      <button onClick={open} aria-label={`Open ${c.title}`} className="block aspect-square w-full overflow-hidden bg-muted">
        {c.images[0] ? <img src={c.images[0]} alt="" loading="lazy" className={cn("size-full transition-transform duration-500 group-hover:scale-105", c.kind === "character" ? "object-contain p-3" : "object-cover")} />
          : <span className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground"><span className="text-5xl" aria-hidden>{draft ? "✏️" : "📄"}</span><span className="text-sm font-semibold">{draft ? "Keep building" : "Tap to open"}</span></span>}
      </button>
      <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-semibold">{KIND_ONE[c.kind]}</span>
      <button onClick={() => onUpdate(c.id, { favorite: !c.favorite })} aria-label={c.favorite ? "Unfavorite" : "Favorite"} className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full bg-background/90"><Heart className={cn("size-5", c.favorite && "fill-current text-destructive")} /></button>
    </div>
    <div className="space-y-1 p-3">
      {editing ? <form className="min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); setEditing(false); if (title.trim() && title !== c.title) onUpdate(c.id, { title }); }}>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} onBlur={() => setEditing(false)} aria-label="New name" className="w-full rounded-lg border-2 border-primary bg-background px-2 py-1" />
      </form> : <p className="line-clamp-2 font-display leading-tight">{c.title}</p>}
      <div className="flex flex-wrap items-center justify-end gap-1">
      {(c.kind === "story" || c.kind === "comic") && !c.project && <button aria-label="Make it Chapter 1 of a book" title="Make it a book" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted" onClick={async () => { try { const b = await bookFromOneShot({ data: { childId, creationId: c.id, environment: getStripeEnvironment() } }); toast.success("Your book is ready! This is Chapter 1."); onBook(b.id); } catch (e) { toast.error(e instanceof Error ? e.message : "Oops! Try again."); } }}><Library className="size-4" /></button>}
      <button onClick={() => setEditing(true)} aria-label="Rename" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button>
      <DeleteCreationButton childId={childId} id={c.id} title={c.title} />
      </div>
    </div>
  </li>;
}
