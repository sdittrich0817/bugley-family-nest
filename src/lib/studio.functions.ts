import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireKidOrParentAuth } from "./kid-device-auth";
import { familyHasAccess } from "@/lib/billing.functions";
import { requireParentDevice } from './parent-device.functions';

export const CREATION_KINDS = ["picture", "story", "comic", "book", "character", "game"] as const;
export type CreationKind = (typeof CREATION_KINDS)[number];
export type Creation = { id: string; child_id: string; kind: CreationKind; title: string; project: string | null; position: number; body: string | null; images: string[]; favorite: boolean; deleted_at: string | null; created_at: string; updated_at: string };
const COLS = "id,child_id,kind,title,project,position,body,images,favorite,deleted_at,created_at,updated_at";
const DAY = 86400000;

/** All of Bugley's replies come from here; child text passes the safety guard first. */
export const askBugley = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth])
  .inputValidator((i: unknown) => z.object({
    childId: z.string().uuid(), text: z.string().trim().min(1).max(600),
    source: z.enum(["prompt_bar", "sidekick", "chip"]), context: z.string().max(80), environment: z.enum(["sandbox", "live"]),
    storyId: z.string().uuid().optional(), pageId: z.string().uuid().optional(), purpose: z.enum(["coach", "picture", "spelling", "step", "titles"]).optional(), panelId: z.string().uuid().optional(), comicId: z.string().uuid().optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/studio.server");
    const child = await s.loadChild(context.supabase, context.userId, data.childId);
    if (!(await familyHasAccess(context.supabase, context.userId, data.environment))) return { reply: "I’m taking a little nap right now. Ask a grown-up!", chips: [] as string[], blocked: true };
    const guard = await s.guardChildText(context.supabase, context.userId, child, data.text, data.source);
    if (guard.decision !== "allowed") return { reply: guard.reply ?? "Let’s try a safe idea.", chips: guard.chips ?? [], blocked: true };
    if (data.purpose === "spelling") {
      const { data: controls } = await context.supabase.from("child_controls").select("spelling_help").eq("parent_id", context.userId).eq("child_id", child.id).maybeSingle();
      if (!controls?.spelling_help) return { reply: "Your words are yours. Spelling help is turned off by your grown-up.", chips: [] as string[], blocked: true };
    }
    const out = data.comicId
      ? await (await import("./comic.server")).assistComic(context.supabase, context.userId, child, data.comicId, data.text, data.pageId, data.purpose ?? "coach", data.panelId)
      : data.storyId
      ? await (await import("./story.server")).assistStory(context.supabase, context.userId, child, data.storyId, data.text, data.purpose ?? "coach", data.pageId)
      : await s.bugleyReply(child, data.text, ['Studio home','Choosing what to create','My Album','Picture Maker','Character Creator','Story Maker','Comic Maker','Book Builder','Game Builder'].includes(data.context) ? data.context : 'Studio home');
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!guard.eventId) throw new Error('Safety record missing.');
    const { error } = await supabaseAdmin.from("studio_events").update({ reply: out.reply }).eq('id',guard.eventId).eq('parent_id',context.userId);
    if (error) throw new Error('Couldn’t record Bugley’s reply.');
    return { ...out, blocked: false };
  });

export const listAlbum = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth])
  .inputValidator((i: unknown) => z.object({ childId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("studio_creations").select(COLS).eq("child_id", data.childId).eq("parent_id", context.userId).is("deleted_at", null).order("created_at", { ascending: false });
    if (error) throw new Error("We couldn’t open the album.");
    const list = (rows ?? []) as Creation[];
    const paths = list.flatMap((c) => c.images).filter((p) => !p.startsWith("http"));
    const { signPaths } = await import("@/lib/images.server");
    const urls = await signPaths(paths);
    const map = new Map(paths.map((p, i) => [p, urls[i] ?? ""]));
    return list.map((c) => ({ ...c, images: c.images.map((p) => map.get(p) ?? p) }));
  });

export const updateCreation = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth])
  .inputValidator((i: unknown) => z.object({ childId: z.string().uuid(), id: z.string().uuid(), title: z.string().trim().min(1).max(80).optional(), favorite: z.boolean().optional(), remove: z.boolean().optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const patch: { updated_at: string; title?: string; favorite?: boolean; deleted_at?: string } = { updated_at: new Date().toISOString() };
    if (data.title !== undefined) {
      // Renaming runs the AI text check, so it needs a current plan; favourites and deleting stay open.
      if (!(await familyHasAccess(context.supabase, context.userId))) return { ok: false, reply: "I’m taking a little nap right now. Ask a grown-up!", chips: [] as string[] };
      const s = await import("@/lib/studio.server");
      const child = await s.loadChild(context.supabase, context.userId, data.childId);
      const guard = await s.guardChildText(context.supabase, context.userId, child, data.title, "rename");
      if (guard.decision !== "allowed") return { ok: false, reply: guard.reply!, chips: guard.chips ?? [] };
      patch.title = data.title;
    }
    if (data.favorite !== undefined) patch.favorite = data.favorite;
    if (data.remove) patch.deleted_at = new Date().toISOString();
    const { data: owned } = await context.supabase.from('studio_creations').select('id').eq('id',data.id).eq('child_id',data.childId).eq('parent_id',context.userId).is('deleted_at',null).maybeSingle();
    if (!owned) throw new Error('Creation not found.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from("studio_creations").update(patch).eq("id", owned.id).eq("parent_id", context.userId);
    if (error) throw new Error("We couldn’t save that.");
    return { ok: true };
  });

// ---------- Parent Hub ----------
export const getStudioActivity = createServerFn({ method: "GET" }).middleware([requireParentDevice]).handler(async ({ context }) => {
  const since = new Date(Date.now() - 30 * DAY).toISOString();
  const all = async (query: any) => { const rows: any[] = []; for (let offset=0;;offset+=500) { const result=await query.range(offset,offset+499);if(result.error)return {data:rows,error:result.error}; rows.push(...(result.data??[]));if((result.data??[]).length<500)return {data:rows,error:null}; } };
  const [ev, cr, del, no] = await Promise.all([
    all(context.supabase.from("studio_events").select("id,child_id,source,input,decision,reply,created_at").eq("parent_id", context.userId).order("created_at", { ascending: false }).order('id')),
    all(context.supabase.from("studio_creations").select(COLS).eq("parent_id", context.userId).is("deleted_at", null).order("created_at", { ascending: false }).order('id')),
    context.supabase.from("studio_creations").select(COLS).eq("parent_id", context.userId).gte("deleted_at", since).order("deleted_at", { ascending: false }),
    all(context.supabase.from("parent_notifications").select("id,child_id,typed,starter,read,created_at").eq("parent_id", context.userId).order("created_at", { ascending: false }).order('id')),
  ]);
  if (ev.error || cr.error || del.error || no.error) throw new Error("We couldn’t load activity.");
  return { events: ev.data ?? [], creations: (cr.data ?? []) as Creation[], deleted: (del.data ?? []) as Creation[], notifications: no.data ?? [] };
});
export const studioActivityOptions = queryOptions({ queryKey: ["studio-activity"], queryFn: () => getStudioActivity() });

export const restoreCreation = createServerFn({ method: "POST" }).middleware([requireParentDevice])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from("studio_creations").update({ deleted_at: null, updated_at: new Date().toISOString() }).eq("id", data.id).eq("parent_id", context.userId);
    if (error) throw new Error("We couldn’t restore that.");
    return { ok: true };
  });

export const purgeCreation = createServerFn({ method: "POST" }).middleware([requireParentDevice])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: own } = await context.supabase.from("studio_creations").select("id").eq("id", data.id).eq("parent_id", context.userId).not("deleted_at", "is", null).maybeSingle();
    if (!own) throw new Error("We couldn’t find that.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {error}=await supabaseAdmin.from("studio_creations").delete().eq("id", data.id).eq('parent_id',context.userId);
    if(error)throw new Error('We couldn’t delete that. Please try again.');
    return { ok: true };
  });

export const markNotificationRead = createServerFn({ method: "POST" }).middleware([requireParentDevice])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await context.supabase.from("parent_notifications").update({ read: true }).eq("id", data.id).eq("parent_id", context.userId);
    return { ok: true };
  });

/** Unfinished pictures, comics and stories (newest first) so a child can pick up where they left off. */
export const listInProgress = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth])
  .inputValidator((i: unknown) => z.object({ childId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("studio_creations").select("id,kind,title,updated_at,images,details").eq("child_id", data.childId).eq("parent_id", context.userId).is("deleted_at", null).in("kind", ["picture", "comic", "story"]).order("updated_at", { ascending: false }).limit(40);
    if (error) throw new Error("We couldn’t open your saved work.");
    const { ideaDraftLabel } = await import("./comic-idea");
    const open = (rows ?? []).filter((r: any) => r.details?.workspace?.v3 && !r.details?.finished).slice(0, 12).map((r: any) => {
      const art: string[] = r.kind === "comic" ? (r.details.pages ?? []).flatMap((p: any) => (p.panels ?? []).map((x: any) => x.image)).filter(Boolean) : r.kind === "story" ? (r.details.pages ?? []).map((p: any) => p.image).filter(Boolean) : r.images ?? [];
      return { id: r.id as string, kind: r.kind as "picture" | "comic" | "story", title: (r.kind === "comic" && r.details.workspace?.ideaStart ? ideaDraftLabel(r.title, r.details.workspace.originalIdea) : r.title) as string, updatedAt: r.updated_at as string, characterIds: (r.details.characterIds ?? r.details.characters ?? []) as string[], art: art[art.length - 1] as string | undefined, ideaStage: (r.details.workspace?.ideaStage === "idea" || r.details.workspace?.ideaStage === "cast" ? r.details.workspace.ideaStage : undefined) as "idea" | "cast" | undefined };
    });
    // A3.1: an unfinished character idea (saved when the child tapped "Meet my character") can be picked up too,
    // and remembers whether it was for a picture, comic or story.
    const { data: drafts } = await context.supabase.from("studio_creations").select("id,updated_at,details").eq("child_id", data.childId).eq("parent_id", context.userId).eq("kind", "character").is("deleted_at", null).contains("details", { characterDraftV3: true }).order("updated_at", { ascending: false }).limit(6);
    // A3.4.1: a character being made inside an idea-first comic is reopened from that comic's card, not listed twice.
    const ideas = (drafts ?? []).filter((r: any) => !r.details?.closed && !r.details?.forComic).slice(0, 3).map((r: any) => ({ id: r.id as string, kind: "character" as const, intendedKind: (["picture", "comic", "story"].includes(r.details?.intendedKind) ? r.details.intendedKind : undefined) as "picture" | "comic" | "story" | undefined, title: "My character idea", updatedAt: r.updated_at as string, characterIds: [] as string[], art: undefined as string | undefined, ideaStage: undefined as "idea" | "cast" | undefined }));
    const { signPaths } = await import("@/lib/images.server");
    const paths = open.map(o => o.art).filter((p): p is string => !!p && !p.startsWith("http"));
    const urls = await signPaths(paths); const map = new Map(paths.map((p, i) => [p, urls[i] ?? ""]));
    const work = open.map(o => ({ ...o, intendedKind: undefined as "picture" | "comic" | "story" | undefined, art: o.art ? map.get(o.art) ?? o.art : undefined }));
    return [...work, ...ideas].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
  });
