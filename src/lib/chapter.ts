// Later chapters and issues of a book open in Create. Pure rules: what the new chapter starts with is built only from
// the book's own locked choices and the earlier chapters' saved work. Nothing here draws, asks an AI or touches Glow.
import { v3Details } from "./v3";
import { defaultCount } from "./comic-setup";
import { carryMemory, type PriorMemory } from "./comic-memory";
import type { CastSnapshot } from "./comic-continuity";

export type ChapterKind = "comic" | "story";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Details = any;
export type CastRow = { id: string; title: string; style_key: string | null; details: Details; updated_at: string };
export type EarlierChapter = { id: string; details: Details };

/** Create needs at least one character, and every one approved (portrait, references, fixed description) in the
 * book's look. Books that don't meet this keep opening new chapters in the older editor, exactly as before. */
export function createEligible(ids: string[], rows: CastRow[], styleKey: string) {
  return ids.length > 0 && ids.every((id) => {
    const r = rows.find((x) => x.id === id);
    return !!r && r.style_key === styleKey && !r.details?.characterDraftV3 && !!r.details?.dna && Array.isArray(r.details?.refs) && r.details.refs.length > 0;
  });
}

/** The child's chosen length, or the usual starting length for their age. */
export function chapterCount(kind: ChapterKind, ageBand: string, wanted?: number) {
  const n = wanted ?? defaultCount(kind, ageBand);
  if (!Number.isInteger(n) || n < (kind === "story" ? 5 : 1) || n > 12) throw new Error(kind === "story" ? "Choose 5 to 12 pages." : "Choose 1 to 12 panels.");
  return n;
}

/** Frozen character copies from earlier issues (newest issue wins per character). The same private copies are
 * referenced, never re-made from the live character, so a character edited since still looks as it did. */
export function inheritedSnapshots(earlier: EarlierChapter[], ids: string[], styleKey: string): CastSnapshot[] {
  const out: CastSnapshot[] = [];
  for (const id of new Set(ids)) {
    for (let i = earlier.length - 1; i >= 0; i--) {
      const list = earlier[i]?.details?.castSnapshot;
      const hit = Array.isArray(list) ? list.find((s: CastSnapshot) => s?.id === id && s.styleKey === styleKey && !!s.dna && Array.isArray(s.refs) && s.refs.length > 0) : undefined;
      if (hit) { out.push(structuredClone(hit)); break; }
    }
  }
  return out;
}

/** Story details from the nearest earlier issue that has any (which already includes what it carried itself). */
export function inheritedMemory(earlier: EarlierChapter[]): PriorMemory | undefined {
  for (let i = earlier.length - 1; i >= 0; i--) {
    const c = earlier[i];
    const m = c ? carryMemory(c) : undefined;
    if (m) return m;
  }
  return undefined;
}

/** A chapter nobody has written or drawn in yet. */
export function chapterUntouched(details: Details) {
  const pages: Details[] = details?.pages ?? [];
  if (details?.finished || details?.cover) return false;
  return pages.every((p) => (p.panels ? p.panels.every((x: Details) => !x.description?.trim() && !x.image && !x.sketch && !(x.layers ?? []).length) : !p.text?.trim() && !p.image));
}

/** A new Create chapter: the book's look, kind and whole cast, earlier frozen copies and story details, and the recap. */
export function createChapterDetails(input: { kind: ChapterKind; count: number; ids: string[]; rows: CastRow[]; book: { id: string; genre: string; styleKey: string }; earlier: EarlierChapter[]; recap: string }) {
  const first = input.rows.find((r) => r.id === input.ids[0]);
  if (!first) throw new Error("Choose characters from your own My Cast.");
  const details: Details = v3Details(input.kind, input.count, { id: first.id, title: first.title, styleKey: input.book.styleKey }, input.book.genre, false);
  details.characterIds = [...new Set(input.ids)];
  details.bookId = input.book.id;
  details.workspace.castVersions = Object.fromEntries(input.rows.filter((r) => input.ids.includes(r.id)).map((r) => [r.id, r.updated_at]));
  if (input.recap.trim()) details.workspace.recap = input.recap.trim().slice(0, 400);
  if (input.kind === "comic") {
    const frozen = inheritedSnapshots(input.earlier, input.ids, input.book.styleKey);
    if (frozen.length) details.castSnapshot = frozen;
    const memory = inheritedMemory(input.earlier);
    if (memory) details.priorMemory = memory;
  }
  return details;
}
