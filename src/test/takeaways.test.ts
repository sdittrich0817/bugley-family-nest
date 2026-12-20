import { describe, expect, it } from "vitest";
import { dragonTakeaway, meadowTakeaway } from "@/lib/takeaways";

const claimsLearning = (t: { title: string; body: string }) => /taught|caught|fixed/i.test(t.title + t.body);

describe("Memory Meadow takeaway", () => {
  it("claims no teaching when no pairs were found", () => {
    expect(claimsLearning(meadowTakeaway({ pairs: 0, caught: 0, lucky: 0, lessons: [] }))).toBe(false);
  });
  it("claims no teaching when pairs were found but Bugley was never proved wrong", () => {
    const t = meadowTakeaway({ pairs: 3, caught: 0, lucky: 2, lessons: [] });
    expect(claimsLearning(t)).toBe(false);
    expect(t.body).toContain("2 times two leaves looked the same to me");
    expect(meadowTakeaway({ pairs: 3, caught: 0, lucky: 0, lessons: [] }).body).not.toMatch(/lucky/);
  });
  it("names only the lessons the child's pairs taught", () => {
    const t = meadowTakeaway({ pairs: 2, caught: 1, lucky: 0, lessons: ["Blue bugs: also look at size"] });
    expect(t.body).toContain("Blue bugs: also look at size");
    expect(t.body).toContain("one of my wrong guesses");
    expect(t.body).not.toContain("kind of bug");
  });
  it("counts the caught mistakes", () => {
    expect(meadowTakeaway({ pairs: 4, caught: 2, lucky: 0, lessons: ["a", "b"] }).body).toContain("2 of my wrong guesses");
  });
});

describe("Dragon Catch takeaway", () => {
  it("claims no teaching when no photo was checked correctly", () => {
    expect(claimsLearning(dragonTakeaway({ checked: 0, corrections: 0 }))).toBe(false);
  });
  it("claims no teaching after correct checks the camera already agreed with", () => {
    const t = dragonTakeaway({ checked: 3, corrections: 0 });
    expect(t.title).toBe("You checked Dragon Eye!");
    expect(claimsLearning(t)).toBe(false);
    expect(t.body).not.toContain("needed no fixing");
    expect(t.body).toContain("did not teach my practice camera any corrections");
  });
  it("credits caught camera mistakes only when the camera would have been wrong, and never promises a perfect camera", () => {
    const t = dragonTakeaway({ checked: 3, corrections: 2, changes: ["wings count less", "fur counts less"] });
    expect(t.body).toContain("2 times");
    expect(t.body).toContain("wings count less");
    expect(t.body).toMatch(/can still be fooled/);
  });
});
