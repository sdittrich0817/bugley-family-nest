// Stand-in for the two database operations in drizzle/migrations/0049_studio_atomic_books.sql, for offline tests and
// the offline Studio walkthrough. It mirrors their rules step for step over an in-memory list of rows. The real SQL is
// checked separately by tests/db/studio-atomic-books.sql (rollback-only). Nothing here reaches a database.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
export type AtomicOptions = {
  /** Called with the old row before an update, like the table's own update rules (history snapshot). */
  beforeUpdate?: (old: Row) => void;
  /** Called for each row added. */
  onInsert?: (row: Row) => void;
  /** Test switch: fail after the first write, to prove the first write is undone as well. */
  failAfterFirstWrite?: () => boolean;
};
const later = (prev: string) => new Date(Math.max(Date.now(), Date.parse(prev) + 1)).toISOString();
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Like the table's lock rule: an update can never drop the art or model lock. */
const keepLocks = (old: Row, next: Row) => ({ ...next, ...(old?.artLock != null ? { artLock: old.artLock } : {}), ...(old?.modelLock != null ? { modelLock: old.modelLock } : {}) });

export function atomicBooksRpc(rows: () => Row[], opt: AtomicOptions = {}) {
  return (name: string, a: Row): { data: Row; error: { message: string } | null } => {
    const table = rows();
    const before = structuredClone(table);
    const fail: (message: string) => never = (message) => { throw new Error(message); };
    try {
      if (name === "studio_book_from_creation") {
        if ([a._parent, a._child, a._creation, a._seen, a._book, a._details].some((x) => x == null)) fail("studio_book_from_creation: missing input");
        const c = table.find((r) => r.id === a._creation && r.parent_id === a._parent && r.child_id === a._child && ["story", "comic"].includes(r.kind) && r.deleted_at == null);
        if (!c) return fail("studio_book_from_creation: creation not found");
        if (c.details?.bookId != null) return { data: { status: "existing", bookId: c.details.bookId }, error: null };
        if (c.details?.paintState === "painting" || c.details?.upgradeState === "painting") return { data: { status: "busy" }, error: null };
        if (c.updated_at !== a._seen) return { data: { status: "stale" }, error: null };
        if (typeof a._details !== "object" || a._details.format !== c.kind || !same(a._details.chapterIds, [a._creation])) fail("studio_book_from_creation: invalid book");
        opt.beforeUpdate?.(structuredClone(c));
        Object.assign(c, { details: { ...(c.details ?? {}), bookId: a._book }, project: c.title, position: 1, updated_at: later(c.updated_at) });
        if (opt.failAfterFirstWrite?.() || table.some((r) => r.id === a._book)) fail("duplicate key value violates unique constraint");
        const stamp = new Date().toISOString();
        const book = { id: a._book, parent_id: a._parent, child_id: a._child, kind: "book", title: c.title, project: c.title, position: 0, body: null, style_key: a._details.styleKey ?? null, images: a._details.cover ? [a._details.cover] : [], details: structuredClone(a._details), favorite: false, deleted_at: null, created_at: stamp, updated_at: stamp };
        table.push(book); opt.onInsert?.(book);
        return { data: { status: "created", bookId: a._book }, error: null };
      }
      if (name === "studio_start_chapter") {
        if ([a._parent, a._child, a._book, a._seen, a._chapter, a._chapter_details, a._book_details].some((x) => x == null)) fail("studio_start_chapter: missing input");
        const b = table.find((r) => r.id === a._book && r.parent_id === a._parent && r.child_id === a._child && r.kind === "book" && r.deleted_at == null);
        if (!b) return fail("studio_start_chapter: book not found");
        const c = table.find((r) => r.id === a._chapter);
        const listed: string[] = b.details?.chapterIds ?? [];
        if (c) {
          if (c.parent_id === a._parent && c.child_id === a._child && c.deleted_at == null && c.kind === b.details?.format && c.details?.bookId === a._book && listed.includes(a._chapter)) return { data: { status: "existing", chapterId: a._chapter }, error: null };
          fail("studio_start_chapter: chapter id in use");
        }
        if (b.updated_at !== a._seen) return { data: { status: "stale" }, error: null };
        if (typeof a._book_details !== "object" || typeof a._chapter_details !== "object" || !["story", "comic"].includes(b.details?.format) || a._book_details.format !== b.details.format || a._book_details.styleKey !== b.details.styleKey || !same(a._book_details.chapterIds, [...listed, a._chapter]) || a._chapter_details.bookId !== a._book) fail("studio_start_chapter: invalid chapter");
        opt.beforeUpdate?.(structuredClone(b));
        Object.assign(b, { details: keepLocks(b.details, structuredClone(a._book_details)), updated_at: later(b.updated_at) });
        if (opt.failAfterFirstWrite?.() || a._title == null) fail("null value in column \"title\" violates not-null constraint");
        const stamp = new Date().toISOString();
        const chapter = { id: a._chapter, parent_id: a._parent, child_id: a._child, kind: b.details.format, title: a._title, body: "", project: b.title, position: a._book_details.chapterIds.length, style_key: b.details.styleKey ?? null, images: [], details: structuredClone(a._chapter_details), favorite: false, deleted_at: null, created_at: stamp, updated_at: stamp };
        table.push(chapter); opt.onInsert?.(chapter);
        return { data: { status: "created", chapterId: a._chapter, bookUpdatedAt: b.updated_at }, error: null };
      }
      return fail(`function ${name} does not exist`);
    } catch (e) {
      // One transaction: any failure undoes every write this call made.
      table.splice(0, table.length, ...before);
      return { data: null, error: { message: e instanceof Error ? e.message : String(e) } };
    }
  };
}
