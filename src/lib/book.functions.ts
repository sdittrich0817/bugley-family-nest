import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireKidOrParentAuth } from "./kid-device-auth";
import { familyHasAccess } from "./billing.functions";
import { GENRES, EMPTY_MAP, guidedPages, type StoryData } from "./story";
import { guidedComicPages, type ComicData } from "./comic";
import { BOOK_FORMATS, EMPTY_BIBLE, authorStatusFor, bibleSchema, bookSchema, type BookData } from "./book";
import { requireParentDevice } from './parent-device.functions';

const env = z.enum(["sandbox", "live"]);
const NAP = "Ask a grown-up to open the Studio plan first.";
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

async function ctx(supabase: any, userId: string, childId: string, environment?: "sandbox" | "live") {
  // The plan is checked on every call: leaving the environment out never skips it.
  if (!(await familyHasAccess(supabase, userId, environment))) throw new Error(NAP);
  const s = await import("./studio.server");
  const child = await s.loadChild(supabase, userId, childId);
  const check = async (text: string, source = "book") => {
    if (!text.trim()) return;
    const g = await s.guardChildText(supabase, userId, child, text, source);
    if (g.decision !== "allowed") throw new Error(g.reply ?? "Let’s try a safe, made-up idea.");
  };
  return { s, child, check };
}
async function assertCast(supabase: any, userId: string, childId: string, ids: string[]) {
  if (!ids.length) return;
  const { data } = await supabase.from("studio_creations").select("id").eq("parent_id", userId).eq("child_id", childId).eq("kind", "character").is("deleted_at", null).in("id", ids);
  if ((data ?? []).length !== new Set(ids).size) throw new Error("Choose characters from your own My Cast.");
}

export const getBook = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: z.string().uuid(), id: z.string().uuid() }).parse(i)).handler(async ({ data, context }) => {
  const { loadBook } = await import("./book.server");
  return loadBook(context.supabase, context.userId, data.childId, data.id);
});

export const createBook = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: z.string().uuid(), title: z.string().trim().min(1).max(80), format: z.enum(BOOK_FORMATS), genre: z.enum(GENRES), styleKey: z.string().max(40), characterIds: z.array(z.string().uuid()).max(3), environment: env }).parse(i)).handler(async ({ data, context }) => {
  const { s, child, check } = await ctx(context.supabase, context.userId, data.childId, data.environment);
  await check(data.title, "book_title");
  const a = await admin();
  const { data: style } = await a.from("art_styles").select("key").eq("key", data.styleKey).eq("active", true).maybeSingle();
  if (!style) throw new Error("Pick an available art style.");
  await assertCast(context.supabase, context.userId, child.id, data.characterIds);
  const ids = [...new Set(data.characterIds)];
  const details: BookData = { format: data.format, genre: data.genre, styleKey: data.styleKey, characterIds: ids, bible: { ...EMPTY_BIBLE, cast: ids.map((id) => ({ id, note: "" })) }, absorbed: [], chapterIds: [], author: child.nickname, authorStatus: "approved", dedication: "", cover: null };
  const id = await s.saveCreation(context.userId, { child_id: child.id, kind: "book", title: data.title, project: data.title, position: 0 });
  await a.from("studio_creations").update({ details: details as never, style_key: data.styleKey }).eq("id", id);
  const { loadBook } = await import("./book.server");
  return loadBook(context.supabase, context.userId, child.id, id);
});

/** Turns a finished or in-progress one-shot into Chapter 1 of a new Book. Asking again (a retry, a second tap, another
 * window) returns the same book: the creation is claimed with a conditional write, so two books are never made for it. */
export const bookFromOneShot = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: z.string().uuid(), creationId: z.string().uuid(), environment: env }).parse(i)).handler(async ({ data, context }) => {
  const { child } = await ctx(context.supabase, context.userId, data.childId, data.environment);
  const { loadBook, absorbAndRecap, persistBook } = await import("./book.server");
  const read = async () => (await context.supabase.from("studio_creations").select("id,kind,title,details,updated_at").eq("id", data.creationId).eq("parent_id", context.userId).eq("child_id", child.id).in("kind", ["story", "comic"]).is("deleted_at", null).maybeSingle()).data;
  const existing = async (bookId: string) => {
    const book = await loadBook(context.supabase, context.userId, child.id, bookId);
    if (!book.data.chapterIds.includes(data.creationId)) throw new Error("This is already part of a book.");
    return book;
  };
  const row = await read();
  if (!row) throw new Error("We couldn’t find that creation.");
  const d = row.details as (StoryData | ComicData) & { bookId?: string };
  if (d.bookId) return existing(d.bookId);
  (await import("./workspace")).assertWorkspaceIdle(d);
  const format = row.kind === "comic" ? "comic" : "story";
  const details: BookData = { format, genre: d.genre, styleKey: d.styleKey, characterIds: d.characterIds, bible: { ...EMPTY_BIBLE, cast: d.characterIds.map((id) => ({ id, note: "" })) }, modelLock: d.modelLock, absorbed: [], chapterIds: [row.id], author: child.nickname, authorStatus: "approved", dedication: "", cover: d.cover };
  if (!bookSchema.safeParse(details).success) throw new Error("This creation isn’t ready to become a book yet.");
  const a = await admin();
  const id = crypto.randomUUID();
  // The whole book is written in one step, so a half-made book can never be left behind.
  const { error } = await a.from("studio_creations").insert({ id, parent_id: context.userId, child_id: child.id, kind: "book", title: row.title, project: row.title, position: 0, style_key: d.styleKey, images: d.cover ? [d.cover] : [], details: details as never });
  if (error) throw new Error("We couldn’t save that creation.");
  // Claim the creation for this book only if nothing changed it since it was read.
  const { data: claimed } = await a.from("studio_creations").update({ details: { ...d, bookId: id } as never, project: row.title, position: 1, updated_at: new Date().toISOString() }).eq("id", row.id).eq("parent_id", context.userId).eq("child_id", child.id).is("deleted_at", null).eq("updated_at", row.updated_at).select("id").maybeSingle();
  if (!claimed) {
    await a.from("studio_creations").delete().eq("id", id).eq("parent_id", context.userId).eq("child_id", child.id).eq("kind", "book");
    const now = (await read())?.details as { bookId?: string } | undefined;
    if (now?.bookId) return existing(now.bookId);
    throw new Error("Your creation changed in another window. Reopen it, then try again.");
  }
  // Reading the chapter into the book's memory is a helper step: if it can't finish now, the next chapter start does it.
  try {
    const book = await loadBook(context.supabase, context.userId, child.id, id);
    const r = await absorbAndRecap(book);
    book.data.bible = r.bible; book.data.absorbed = r.absorbed;
    await persistBook(context.userId, book);
  } catch (e) { console.error("book memory read skipped", e); }
  return loadBook(context.supabase, context.userId, child.id, id);
});

/** Starts the next chapter or issue. Books whose characters are all approved in the book's look open it in Create with
 * the earlier frozen character copies and story details; other books keep the older editor. `chapterId` is chosen by
 * the device, so a retry or second tap returns the same chapter; the chapter is written in one step and removed again
 * if it can't be added to the book, so no half-made or duplicate chapter is left. */
export const startChapter = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: z.string().uuid(), bookId: z.string().uuid(), title: z.string().trim().min(1).max(80), newCharacterIds: z.array(z.string().uuid()).max(3), chapterId: z.string().uuid().optional(), count: z.number().int().min(1).max(12).optional(), environment: env }).parse(i)).handler(async ({ data, context }) => {
  const { child, check } = await ctx(context.supabase, context.userId, data.childId, data.environment);
  const { loadBook, persistBook, absorbAndRecap } = await import("./book.server");
  const ch = await import("./chapter");
  let book = await loadBook(context.supabase, context.userId, child.id, data.bookId);
  const kind = book.data.format;
  const a = await admin();
  const FALLBACK = "A brand-new book! How does your story begin? Your call!";
  const answer = (id: string, details: any, recap?: string) => ({ chapterId: id, kind, recap: recap || details?.workspace?.recap || FALLBACK, create: details?.workspace?.v3 === true });
  /** Adds the chapter (and any new characters) to the newest copy of the book; a book that changed meanwhile is re-read. */
  const link = async (cid: string, added: string[], memory?: { bible: BookData["bible"]; absorbed: string[] }) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt) book = await loadBook(context.supabase, context.userId, child.id, data.bookId);
      if (book.data.chapterIds.includes(cid)) return;
      const fresh = added.filter((id) => !book.data.characterIds.includes(id));
      if (new Set([...book.data.characterIds, ...fresh]).size > 3) throw new Error("This book keeps up to three heroes.");
      const bible = !attempt && memory ? memory.bible : book.data.bible;
      book.data.characterIds = [...book.data.characterIds, ...fresh];
      book.data.bible = { ...bible, cast: [...bible.cast, ...fresh.filter((id) => !bible.cast.some((c) => c.id === id)).map((id) => ({ id, note: "" }))] };
      if (!attempt && memory) book.data.absorbed = memory.absorbed;
      book.data.chapterIds = [...book.data.chapterIds, cid];
      try {
        await persistBook(context.userId, book);
        await a.from("studio_creations").update({ position: book.data.chapterIds.length }).eq("id", cid).eq("parent_id", context.userId).eq("child_id", child.id);
        return;
      } catch { /* the book changed in another window: read it again */ }
    }
    throw new Error("Your book changed in another window. Reopen it before saving again.");
  };
  // The same request again (a retry or a second tap): return the chapter it already made; finish adding it if needed.
  if (data.chapterId) {
    const { data: made } = await a.from("studio_creations").select("id,parent_id,child_id,kind,title,details,deleted_at").eq("id", data.chapterId).maybeSingle();
    if (made) {
      if (made.parent_id !== context.userId || made.child_id !== child.id || made.kind !== kind || made.deleted_at || (made.details as any)?.bookId !== book.id) throw new Error("Choose your own book.");
      if (!book.data.chapterIds.includes(made.id)) {
        if (made.title !== data.title) { await check(data.title, "chapter_title"); await a.from("studio_creations").update({ title: data.title }).eq("id", made.id).eq("parent_id", context.userId).eq("child_id", child.id); }
        await link(made.id, ((made.details as any)?.characterIds ?? []) as string[]);
      }
      return answer(made.id, made.details);
    }
  }
  // A lost reply followed by a fresh tap: the untouched chapter with this name at the end of the book is the one meant.
  const last = book.chapters.at(-1);
  if (last && last.title === data.title && last.id === book.data.chapterIds.at(-1)) {
    const lastDetails = last.kind === "comic" ? last.comic.data : last.story.data;
    if (ch.chapterUntouched(lastDetails)) return answer(last.id, lastDetails);
  }
  await check(data.title, "chapter_title");
  await assertCast(context.supabase, context.userId, child.id, data.newCharacterIds);
  const added = [...new Set(data.newCharacterIds)].filter((id) => !book.data.characterIds.includes(id));
  const ids = [...book.data.characterIds, ...added];
  if (new Set(ids).size > 3) throw new Error("This book keeps up to three heroes.");
  const { data: castRows } = ids.length ? await context.supabase.from("studio_creations").select("id,title,style_key,details,updated_at").eq("parent_id", context.userId).eq("child_id", child.id).eq("kind", "character").is("deleted_at", null).in("id", ids) : { data: [] };
  const rows = (castRows ?? []) as import("./chapter").CastRow[];
  const inCreate = ch.createEligible(ids, rows, book.data.styleKey);
  // Create keeps one look per book: a book already in Create never drops to the older editor because of a new character.
  if (!inCreate && added.length && ch.createEligible(book.data.characterIds, rows, book.data.styleKey)) throw new Error("Characters in this book share one look. Choose a character drawn in the same look.");
  const count = inCreate ? ch.chapterCount(kind, child.age_band, data.count) : 0;
  const r = await absorbAndRecap(book);
  const recap = r.recap || FALLBACK;
  let details: any;
  if (inCreate) {
    const earlier = book.chapters.map((c) => ({ id: c.id, details: c.kind === "comic" ? c.comic.data : c.story.data }));
    details = ch.createChapterDetails({ kind, count, ids, rows, book: { id: book.id, genre: book.data.genre, styleKey: book.data.styleKey }, earlier, recap });
  } else {
    // Older books (no characters, or characters made before character approval): the older editor, exactly as before.
    const band = z.enum(["sprouts", "explorers", "builders"]).parse(child.age_band);
    const base = { genre: book.data.genre, styleKey: book.data.styleKey, characterIds: ids, map: { ...EMPTY_MAP, hero: rows.find((x) => x.id === ids[0])?.title ?? book.castNames[ids[0] ?? ""] ?? "" }, finished: false, cover: null, bookId: book.id };
    details = kind === "comic" ? { ...base, pages: guidedComicPages(child.age_band), guidedBand: band, followups: [] } satisfies ComicData : { ...base, pages: guidedPages(child.age_band), guidedBand: band, followups: [] } satisfies StoryData;
  }
  const cid = data.chapterId ?? crypto.randomUUID();
  const { error } = await a.from("studio_creations").insert({ id: cid, parent_id: context.userId, child_id: child.id, kind, title: data.title, body: "", project: book.title, position: book.data.chapterIds.length + 1, style_key: book.data.styleKey, details: details as never });
  if (error) {
    // The very same request arrived twice at once: the other one made this chapter, so join it instead of failing.
    const { data: twin } = await a.from("studio_creations").select("id,details").eq("id", cid).eq("parent_id", context.userId).eq("child_id", child.id).eq("kind", kind).is("deleted_at", null).maybeSingle();
    if (!twin || (twin.details as any)?.bookId !== book.id) throw new Error("Your chapter couldn’t start. Your book is safe.");
    await link(cid, added);
    return answer(cid, twin.details, recap);
  }
  try { await link(cid, added, { bible: r.bible, absorbed: r.absorbed }); }
  catch (e) {
    // Never leave a chapter that isn't in its book.
    await a.from("studio_creations").delete().eq("id", cid).eq("parent_id", context.userId).eq("child_id", child.id).eq("kind", kind);
    throw e;
  }
  return answer(cid, details, recap);
});

export const editBook = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: z.string().uuid(), id: z.string().uuid(), environment: env, action: z.enum(["bible", "author", "dedication", "cover", "absorb", "order"]), bible: bibleSchema.optional(), text: z.string().trim().max(300).optional(), chapterIds: z.array(z.string().uuid()).optional() }).parse(i)).handler(async ({ data, context }) => {
  const { child, check } = await ctx(context.supabase, context.userId, data.childId, data.environment);
  const { loadBook, persistBook, absorbAndRecap } = await import("./book.server");
  const book = await loadBook(context.supabase, context.userId, child.id, data.id);
  if (data.action === "bible") {
    if (!data.bible) throw new Error("Nothing to save.");
    const old = new Set([...book.data.bible.places, ...book.data.bible.events, ...book.data.bible.mysteries, ...book.data.bible.cast.map((c) => c.note)]);
    for (const t of [...data.bible.places, ...data.bible.events, ...data.bible.mysteries, ...data.bible.cast.map((c) => c.note)]) if (!old.has(t)) await check(t, "story_bible");
    const castOk = new Set(book.data.characterIds);
    book.data.bible = { ...data.bible, cast: data.bible.cast.filter((c) => castOk.has(c.id)) };
  } else if (data.action === "author") {
    const name = (data.text ?? "").slice(0, 40);
    if (!name) throw new Error("Write an author name first.");
    await check(name, "pen_name");
    book.data.author = name; book.data.authorStatus = authorStatusFor(name, child.nickname);
    if (book.data.authorStatus === "pending") await (await admin()).from("parent_notifications").insert({ parent_id: context.userId, child_id: child.id, typed: `Pen name for “${book.title}”: ${name}`, starter: "Your child picked a pen name. Approve it in the Parent Hub under Books.", read: false } as never);
  } else if (data.action === "dedication") {
    await check(data.text ?? "", "dedication");
    book.data.dedication = data.text ?? "";
  } else if (data.action === "cover") {
    if (!data.text || data.text.length < 3) throw new Error("Describe your cover first.");
    const { generateImage } = await import("./images.server");
    const r = await generateImage(context.supabase, context.userId, { childId: child.id, description: data.text, styleKey: book.data.styleKey, characterIds: book.data.characterIds, mode: "final", requireReferences: true, lockId: book.id });
    if (!r.ok) throw new Error(r.reply);
    if (r.lock && !("bookId" in book.data && book.data.bookId)) book.data.modelLock ??= r.lock;
    book.data.cover = r.path;
  } else if (data.action === "absorb") {
    const r = await absorbAndRecap({ ...book, data: { ...book.data, absorbed: [] } });
    book.data.bible = r.bible; book.data.absorbed = r.absorbed;
  } else if (data.action === "order") {
    const next = data.chapterIds ?? [];
    if (next.length !== book.data.chapterIds.length || next.some((x) => !book.data.chapterIds.includes(x))) throw new Error("We couldn’t reorder those chapters.");
    book.data.chapterIds = next;
    const a = await admin();
    await Promise.all(next.map((cid, i) => a.from("studio_creations").update({ position: i + 1 }).eq("id", cid).eq("parent_id", context.userId)));
  }
  await persistBook(context.userId, book);
  return loadBook(context.supabase, context.userId, child.id, book.id);
});

/** Parent Hub: every family book with all chapters. */
export const listFamilyBooks = createServerFn({ method: "POST" }).middleware([requireParentDevice]).handler(async ({ context }) => {
  const { data: rows } = await context.supabase.from("studio_creations").select("id,child_id").eq("parent_id", context.userId).eq("kind", "book").is("deleted_at", null).order("updated_at", { ascending: false });
  const { loadBook } = await import("./book.server");
  const books = [];
  for (const r of rows ?? []) { try { books.push(await loadBook(context.supabase, context.userId, r.child_id, r.id)); } catch { /* skip */ } }
  return books;
});

export const decidePenName = createServerFn({ method: "POST" }).middleware([requireParentDevice]).inputValidator((i: unknown) => z.object({ childId: z.string().uuid(), id: z.string().uuid(), approve: z.boolean() }).parse(i)).handler(async ({ data, context }) => {
  const { loadBook, persistBook } = await import("./book.server");
  const book = await loadBook(context.supabase, context.userId, data.childId, data.id);
  book.data.authorStatus = data.approve ? "approved" : "declined";
  await persistBook(context.userId, book);
  return { ok: true };
});
