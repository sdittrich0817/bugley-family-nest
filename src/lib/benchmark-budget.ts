// Planning/rehearsal only. This module never calls providers or creates test sessions.
import { aiCallWorstCredits, drawUsd, round } from "./spend";
import { astraImageTokens } from "./ai-image-cost.server";

export function stageOneBound(creditUsdRate: number | null) {
  const outputTokens = astraImageTokens(2048, 2048);
  const referenceTokens = astraImageTokens(1024, 1024);
  // Founder scope: two cases × three Google models; two references conservatively in both cases.
  const outputs = 6;
  const safety = aiCallWorstCredits(3000, 1, false, outputTokens);
  const likeness = aiCallWorstCredits(3000, 3, false, outputTokens + 2 * referenceTokens);
  const credits = round(outputs * (safety + likeness));
  const oneRound = drawUsd("google/nano-banana-pro", { resolution: "2K" }) + drawUsd("google/nano-banana") + drawUsd("google/nano-banana-2.1", { resolution: "1K" });
  const usd = round(2 * 2 * oneRound); // Two cases, at most one transient drawing retry each.
  if (creditUsdRate !== null && (!Number.isFinite(creditUsdRate) || creditUsdRate <= 0)) throw new Error("Invalid approved credit rate.");
  const total = creditUsdRate === null ? null : round(credits * creditUsdRate + usd);
  return { outputs, safetyChecks: outputs, likenessChecks: outputs, maxDrawingStarts: outputs * 2, safety, likeness, credits, usd, total, fits: total !== null && total <= 15 };
}
// Stage 2 planning bound (founder: Nano Banana 2.1 vs Pro, $25 max). Planning only; no runner wired.
// Images sent to the likeness check besides the output: frozen references plus prior panel / edit source.
export const STAGE_TWO_CASE_IMAGES = {
  "three-characters": 3, "style-watercolor": 2, "continuity-1": 2, "continuity-2": 3,
  "one-detail-edit": 3, "hard-pose-interaction": 2, "small-accessories": 3,
} as const;
export const STAGE_TWO_CASES = Object.keys(STAGE_TWO_CASE_IMAGES) as (keyof typeof STAGE_TWO_CASE_IMAGES)[];
export const STAGE_TWO_2K_SUBSET = ["small-accessories"] as const;

export function stageTwoBound(creditUsdRate: number | null) {
  const referenceTokens = astraImageTokens(1024, 1024);
  // Output side is the arm's resolution ceiling; the runner must refuse larger bytes before checks.
  const arms = [
    { model: "google/nano-banana-2.1", settings: { resolution: "1K" }, side: 1024, cases: STAGE_TWO_CASES as readonly (keyof typeof STAGE_TWO_CASE_IMAGES)[] },
    { model: "google/nano-banana-pro", settings: { resolution: "2K" }, side: 2048, cases: STAGE_TWO_CASES as readonly (keyof typeof STAGE_TWO_CASE_IMAGES)[] },
    { model: "google/nano-banana-2.1", settings: { resolution: "2K" }, side: 2048, cases: STAGE_TWO_2K_SUBSET as readonly (keyof typeof STAGE_TWO_CASE_IMAGES)[] },
  ].map((a) => ({ ...a, outputs: a.cases.length }));
  const outputs = arms.reduce((n, a) => n + a.outputs, 0);
  const checks = arms.flatMap((a) => a.cases.map((c) => {
    const out = astraImageTokens(a.side, a.side);
    const n = STAGE_TWO_CASE_IMAGES[c];
    return { safety: aiCallWorstCredits(3000, 1, false, out), likeness: aiCallWorstCredits(3000, n + 1, false, out + n * referenceTokens) };
  }));
  const safety = Math.max(...checks.map((p) => p.safety));
  const likeness = Math.max(...checks.map((p) => p.likeness));
  const credits = round(checks.reduce((s, p) => s + p.safety + p.likeness, 0));
  const usd = round(arms.reduce((s, a) => s + 2 * a.outputs * drawUsd(a.model, a.settings), 0)); // ≤1 transient retry each
  if (creditUsdRate !== null && (!Number.isFinite(creditUsdRate) || creditUsdRate <= 0)) throw new Error("Invalid approved credit rate.");
  const total = creditUsdRate === null ? null : round(credits * creditUsdRate + usd);
  return { outputs, maxDrawingStarts: outputs * 2, safetyChecks: outputs, likenessChecks: outputs, safety, likeness, credits, usd, total, fits: total !== null && total <= 25 };
}
