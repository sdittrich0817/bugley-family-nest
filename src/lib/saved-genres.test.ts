import { describe, expect, it } from "vitest";
import { bookSchema, EMPTY_BIBLE } from "./book";
import { comicSchema, COMIC_GENRES } from "./comic";
import { GENRES, storySchema } from "./story";
import { v3Details } from "./v3";

const HERO = "55555555-5555-4555-8555-555555555555";
const character = { id: HERO, title: "Pip", styleKey: "cartoon" };

// Create offers Animal Heroes. The same saved creation must be readable by the finish, history and book paths.
// Only pure saved-data parsers run here: no model, Cloud, account or Glow.
describe("Create genre compatibility across finish and book readers", () => {
  it.each(COMIC_GENRES)("keeps %s when a Create comic is reopened by the comic reader", (genre) => {
    const details = v3Details("comic", 2, character, genre);
    const parsed = comicSchema.parse(details);
    expect(parsed.genre).toBe(genre);
    expect(parsed.pages).toEqual(details.pages);
    expect(parsed.characterIds).toEqual([HERO]);
  });
  it("keeps Animal Heroes in a saved book without relabelling the child's chosen kind", () => {
    const book = { format: "comic", genre: "Animal Heroes", styleKey: "cartoon", characterIds: [HERO], bible: EMPTY_BIBLE,
      absorbed: [], chapterIds: [], author: "Ada", authorStatus: "approved", dedication: "", cover: null };
    expect(bookSchema.parse(book).genre).toBe("Animal Heroes");
  });
  it("opens a Create story made with Animal Heroes, without changing its words or artwork", () => {
    const details = v3Details("story", 5, character, "Animal Heroes");
    const first = details.pages?.[0];
    if (!first || !("text" in first)) throw new Error("Missing story page");
    first.text = "Pip wented  to the hill.\nIt was windy!";
    first.image = "private/saved-art.png";
    const parsed = storySchema.parse(details);
    expect(parsed.genre).toBe("Animal Heroes");
    expect(parsed.pages[0]?.text).toBe("Pip wented  to the hill.\nIt was windy!");
    expect(parsed.pages[0]?.image).toBe("private/saved-art.png");
  });
  it.each(GENRES)("preserves legacy %s comics", (genre) => {
    expect(comicSchema.parse(v3Details("comic", 2, character, genre)).genre).toBe(genre);
  });
  it("still refuses an unknown genre", () => {
    expect(comicSchema.safeParse(v3Details("comic", 2, character, "Unapproved kind")).success).toBe(false);
    expect(storySchema.safeParse(v3Details("story", 5, character, "Unapproved kind")).success).toBe(false);
  });
});
