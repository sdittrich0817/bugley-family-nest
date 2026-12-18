import { describe, expect, it } from "vitest";
import { comicTitleIdeas, nounPhrases } from "./comic-title";
import { intendedCoverCast } from "./cover-cast";

const cast = [{ id: "p", name: "Pip" }, { id: "l", name: "Luna" }];

describe("comic name ideas (A3.1)", () => {
  it("offers at most three ideas built from the child's own words", () => {
    const ideas = comicTitleIdeas({ names: ["Pip"], genre: "Adventure", panels: ["Pip finds a big purple crystal in a cave.", "Pip climbs the old red lighthouse."] });
    expect(ideas).toEqual(["Pip and the Big Purple Crystal", "Pip and the Cave", "Pip’s Adventure"]);
  });
  it("prefers exact Story Memory things and places", () => {
    const ideas = comicTitleIdeas({ names: ["Pip"], genre: "Mystery", panels: ["Pip runs."], memory: [{ kind: "event", excerpt: "a race" }, { kind: "object", excerpt: "the golden key" }] });
    expect(ideas[0]).toBe("Pip and the Golden Key");
    expect(ideas).toContain("Pip’s Mystery");
  });
  it("names both characters when there are two", () => {
    expect(comicTitleIdeas({ names: ["Pip", "Luna"], genre: "Funny", panels: [""] })).toEqual(["Pip and Luna", "Pip’s Funny Comic"]);
  });
  it("never uses words that are not in the child's text, names or chosen kind", () => {
    const panels = ["Zip zooms over a snowy forest and spots a tiny fox."];
    const allowed = new Set(`${panels.join(" ")} zip and the adventure`.toLowerCase().match(/[a-z]+/g));
    for (const idea of comicTitleIdeas({ names: ["Zip"], genre: "Adventure", panels }))
      for (const w of idea.toLowerCase().replace(/’s/g, "").match(/[a-z]+/g) ?? []) expect(allowed.has(w)).toBe(true);
  });
  it("skips filler phrases and the characters' own names", () => {
    expect(nounPhrases("Pip had a lot of fun with the Luna", ["Pip", "Luna"])).toEqual([]);
    expect(nounPhrases("They reach the end of the day")).toEqual([]);
  });
  it("returns nothing without a character name", () => {
    expect(comicTitleIdeas({ names: [], panels: ["a big crystal"] })).toEqual([]);
  });
  it("never turns into an instruction about who is on the cover", () => {
    for (const idea of comicTitleIdeas({ names: ["Pip", "Luna"], genre: "Adventure", panels: ["Pip finds the glowing map.", "Luna stays home asleep."] }))
      expect(intendedCoverCast(idea, cast).mode).toBe("default");
  });
});

describe("comic name ideas from the idea (A3.4.2)", () => {
  const base = { names: ["Spark"], genre: "Adventure" };
  it("uses the child's own idea words when no panel has anything to offer", () => {
    expect(comicTitleIdeas({ ...base, panels: [], idea: "A dragon is scared to fly over the big purple mountain." })).toEqual(["Spark and the Dragon", "Spark and the Big Purple Mountain", "Spark’s Adventure"]);
  });
  it("keeps a panel idea first and gives the idea one place", () => {
    expect(comicTitleIdeas({ ...base, panels: ["Spark finds a shiny map.", "Spark climbs the tall tower."], idea: "Spark looks for the lost crown" })).toEqual(["Spark and the Shiny Map", "Spark and the Lost Crown", "Spark’s Adventure"]);
  });
  it("never invents words: every word comes from the idea, the panels, the names or the chosen kind", () => {
    const idea = "A tiny robot wants the golden key";
    const allowed = new Set(`${idea} spark and the adventure spark’s`.toLowerCase().split(/\s+/));
    for (const t of comicTitleIdeas({ ...base, panels: [], idea })) for (const w of t.toLowerCase().split(/\s+/)) expect(allowed.has(w)).toBe(true);
  });
  it("is unchanged for comics without an idea (character-first and older comics)", () => {
    const input = { ...base, panels: ["Spark finds a shiny map.", "Spark climbs the tall tower."] };
    const before = comicTitleIdeas(input);
    expect(before).toEqual(["Spark and the Shiny Map", "Spark and the Tall Tower", "Spark’s Adventure"]);
    expect(comicTitleIdeas({ ...input, idea: null })).toEqual(before);
    expect(comicTitleIdeas({ ...input, idea: "" })).toEqual(before);
    expect(comicTitleIdeas({ ...input, idea: "flying fast" })).toEqual(before);
  });
  it("still offers nothing without an approved character name, and at most three", () => {
    expect(comicTitleIdeas({ names: [], panels: [], idea: "A dragon finds the moon" })).toEqual([]);
    expect(comicTitleIdeas({ names: ["Spark", "Moss"], genre: "Space", panels: ["They see a comet and a moon."], idea: "a rocket, a planet and the stars" }).length).toBeLessThanOrEqual(3);
  });
});
