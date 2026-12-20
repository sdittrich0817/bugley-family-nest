/**
 * Finish-screen takeaways for the first-session games. Each line only claims
 * what the round actually recorded (checked pairs, checked photos, caught
 * mistakes); with no evidence it encourages instead of claiming learning.
 */
export type Takeaway = { title: string; body: string };

export type MeadowRound = { pairs: number; caught: number; lucky: number; lessons: string[] };

export function meadowTakeaway({ pairs, caught, lucky, lessons }: MeadowRound): Takeaway {
  if (!pairs) return { title: "Twins can be tricky!", body: "Next time, flip two leaves and look at the tiny details. When your pair proves my guess wrong, I learn from you." };
  if (!lessons.length) return { title: "You found the twins!", body: `This time my guesses needed no fixing${lucky ? `, though ${lucky === 1 ? "once" : `${lucky} times`} two leaves looked the same to me and I was just lucky` : ""}. A new meadow can still trick me.` };
  const caughtLine = caught === 1 ? "You caught one of my wrong guesses." : `You caught ${caught} of my wrong guesses.`;
  return { title: "Small details make a big difference.", body: `My practice brain only compares the few details it looks at. ${caughtLine} Your pairs taught me this: ${lessons.join("; ")}. New bugs may still need new lessons!` };
}

export type DragonRound = { checked: number; corrections: number; changes?: string[] };

export function dragonTakeaway({ checked, corrections, changes = [] }: DragonRound): Takeaway {
  if (corrections > 0) return { title: "You caught the camera’s mistakes!", body: `My practice camera guessed wrong ${corrections === 1 ? "once" : `${corrections} times`}, and your checks fixed it.${changes.length ? ` Now ${changes.slice(0, 3).join(", ")}.` : ""} Even a very sure guess can be wrong, and it can still be fooled by something new!` };
  if (checked > 0) return { title: "You checked Dragon Eye!", body: "You checked some pictures correctly. You did not teach my practice camera any corrections this flight. It can still be fooled, so keep looking for yourself!" };
  return { title: "Dragon Eye is still learning.", body: "Next flight, snap a picture and tell me what you see. When you prove my practice camera wrong, it changes how it counts its clues." };
}
