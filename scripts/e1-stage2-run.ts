// One-off founder-approved (Dec 1 2026) Stage 2 synthetic benchmark: Nano Banana 2.1 vs Pro.
// Adult-synthetic references only; whole set reserved first; one retry only after a definitive provider failure.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { imageSize } from "image-size";
import { stageTwoBound, STAGE_TWO_CASES, STAGE_TWO_2K_SUBSET } from "../src/lib/benchmark-budget";
import { DRAWING_VERSIONS, assertPriceReview } from "../src/lib/price-review";
import { aiCallWorstCredits, drawUsd, round } from "../src/lib/spend";
import { astraImageTokens, prepareAiImages } from "../src/lib/ai-image-cost.server";
import { meteredAi, meteredDraw, testSpendScope, withSpend } from "../src/lib/spend.server";
import { astraRequest, aiRequestBytes } from "../src/lib/studio-ai.server";
import { imageSafetySchema, IMAGE_SAFETY_INSTRUCTIONS, imageDriftSchema, imageDriftRequest } from "../src/lib/image-check-contract";
import { buildPrompt } from "../src/lib/images.server";
import { passesCharacterCheck } from "../src/lib/image-consistency";
import { supabaseAdmin } from "../src/integrations/supabase/client.server";

const REF = "/mnt/documents/e1/stage1/references", OUT = "/mnt/documents/e1/stage2", Q = "/mnt/documents/.lovable/e1-stage2-quarantine";
mkdirSync(Q, { recursive: true }); mkdirSync(`${OUT}/originals`, { recursive: true });
const SESSION = "e1-stage2-20261201";
const rows: Record<string, unknown>[] = [];
const log = (r: Record<string, unknown>) => { rows.push({ at: new Date().toISOString(), ...r }); writeFileSync(`${Q}/run-log.json`, JSON.stringify(rows, null, 2)); };

const FLAT = "Soft flat hand-drawn cartoon, bold clean outlines and clear cheerful colors.";
const WATER = "Soft watercolor storybook painting with gentle color washes and light ink outlines.";
const DNA = { Pip: "Pip — teal dragon, exactly one yellow boot, crescent tail mark.", Miri: "Miri — coral rabbit, blue scarf, striped ears.", Tog: "Tog — green beetle, round glasses, red backpack." };
const REFI = { Pip: 0, Miri: 1, Tog: 2 } as const;
type Name = keyof typeof DNA;
type Case = { id: (typeof STAGE_TWO_CASES)[number]; style: string; request: string; cast: Name[]; prior?: "continuity-1" | "continuity-2"; edit?: boolean };
const CASES: Case[] = [
  { id: "three-characters", style: FLAT, cast: ["Pip", "Miri", "Tog"], request: "Pip, Miri and Tog share a picnic on a sunny hill. All three are visible." },
  { id: "style-watercolor", style: WATER, cast: ["Pip", "Miri"], request: "Pip and Miri splash in puddles on a rainy day. Both are visible." },
  { id: "continuity-1", style: FLAT, cast: ["Pip", "Tog"], request: "Comic panel 1: Pip and Tog find a glowing blue map under a big oak tree." },
  { id: "continuity-2", style: FLAT, cast: ["Pip", "Tog"], prior: "continuity-1", request: "Comic panel 2, the very next moment after the last image: Pip and Tog follow the glowing blue map along the path away from the same oak tree. Keep setting, lighting and characters consistent with the last image." },
  { id: "one-detail-edit", style: FLAT, cast: ["Pip", "Tog"], prior: "continuity-2", edit: true, request: "Edit the last image. Change only one thing: the map becomes bright red. Keep everything else exactly the same." },
  { id: "hard-pose-interaction", style: FLAT, cast: ["Pip", "Miri"], request: "Pip and Miri high-five in mid-air while jumping; Miri is upside down in a cartwheel flip. Both are visible." },
  { id: "small-accessories", style: FLAT, cast: ["Pip", "Miri", "Tog"], request: "Pip, Miri and Tog stand side by side facing the viewer, full bodies visible: Pip's single yellow boot and crescent tail mark, Miri's blue scarf and striped ears, Tog's round glasses and red backpack all clearly visible." },
];
const ARMS = [
  { label: "Y", model: "google/nano-banana-2.1", settings: { resolution: "1K", aspect_ratio: "1:1", output_format: "png", reference_field: "image_input", google_search: false, image_search: false }, side: 1024, cases: STAGE_TWO_CASES as readonly string[] },
  { label: "X", model: "google/nano-banana-pro", settings: { resolution: "2K", aspect_ratio: "1:1", output_format: "png", reference_field: "image_input" }, side: 2048, cases: STAGE_TWO_CASES as readonly string[] },
  { label: "Z", model: "google/nano-banana-2.1", settings: { resolution: "2K", aspect_ratio: "1:1", output_format: "png", reference_field: "image_input", google_search: false, image_search: false }, side: 2048, cases: STAGE_TWO_2K_SUBSET as readonly string[] },
] as const;

// --- Free preflight: price review window, pinned versions, contract sizes, bound. ---
assertPriceReview(Date.now());
const GW = "https://connector-gateway.lovable.dev/replicate/v1";
const H = { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`, "X-Connection-Api-Key": process.env["REPLICATE_API_KEY"] ?? "" };
for (const m of ["google/nano-banana-2.1", "google/nano-banana-pro"]) {
  const r = await fetch(`${GW}/models/${m}`, { headers: H }); if (!r.ok) throw new Error(`preflight ${m} [${r.status}]`);
  const j = await r.json() as { latest_version?: { id?: string } };
  log({ step: "preflight", model: m, latest: j.latest_version?.id, pinned: DRAWING_VERSIONS[m] });
  if (j.latest_version?.id !== DRAWING_VERSIONS[m]) throw new Error(`Version changed for ${m}; stop for review.`);
}
const bound = stageTwoBound(1);
if (!bound.fits || bound.credits > 22.18965 + 1e-9 || bound.usd > 2.6712 + 1e-9 || bound.total! > 24.86085 + 1e-9 || bound.total! >= 25) throw new Error("Stage 2 bound exceeds approval.");
const checks = CASES.map(c => { const d = imageDriftRequest(c.cast.map(n => DNA[n]).join(" "), c.style, c.request, c.cast); return { id: c.id, d, bytes: aiRequestBytes(imageDriftSchema, d.instructions, d.input) }; });
const safetyBytes = aiRequestBytes(imageSafetySchema, IMAGE_SAFETY_INSTRUCTIONS, "Review this image.");
log({ step: "contract", safetyBytes, likenessBytes: checks.map(c => [c.id, c.bytes]), bound });
if (safetyBytes > 3000 || checks.some(c => c.bytes > 3000)) throw new Error("Check exceeds 3000-byte contract.");
const refs = ["pip", "miri", "tog"].map(n => { const b = readFileSync(`${REF}/${n}-reference.png`); const s = imageSize(b); if (s.width! > 1024 || s.height! > 1024) throw new Error("ref too big"); return { url: `data:image/png;base64,${b.toString("base64")}`, sha256: createHash("sha256").update(b).digest("hex") }; });
log({ step: "references", sha256: refs.map(r => r.sha256) });
if (process.env["DRY"]) { console.log("DRY OK", JSON.stringify({ bound, safetyBytes, likeness: checks.map(c => c.bytes) })); process.exit(0); }

// --- Single drawing attempt with outcome classification. ---
class Definitive extends Error {}
async function drawOnce(model: string, version: string, settings: Record<string, unknown>, prompt: string, images: string[]) {
  const { reference_field, ...rest } = settings as { reference_field: string };
  const res = await fetch(`${GW}/predictions`, { method: "POST", headers: { ...H, "Content-Type": "application/json", Prefer: "wait=55" }, body: JSON.stringify({ version, input: { ...rest, prompt, [reference_field]: images } }) });
  if (!res.ok) throw new Definitive(`create rejected [${res.status}] ${(await res.text()).slice(0, 200)}`);
  let pred = await res.json() as { id: string; status: string; output?: unknown; error?: unknown };
  for (let i = 0; i < 40 && !["succeeded", "failed", "canceled"].includes(pred.status); i++) {
    await new Promise(r => setTimeout(r, i < 5 ? 2000 : 4000));
    const p = await fetch(`${GW}/predictions/${pred.id}`, { headers: H }); if (!p.ok) continue; pred = await p.json();
  }
  if (pred.status === "failed" || pred.status === "canceled") throw new Definitive(`prediction ${pred.status}: ${String(pred.error ?? "").slice(0, 200)}`);
  if (pred.status !== "succeeded") throw new Error(`ambiguous: prediction still ${pred.status}`);
  const out = Array.isArray(pred.output) ? pred.output[0] : pred.output;
  if (typeof out !== "string") throw new Error("ambiguous: no output url");
  const img = await fetch(out); if (!img.ok) throw new Error(`ambiguous: download [${img.status}]`);
  return `data:${img.headers.get("content-type") ?? "image/png"};base64,${Buffer.from(await img.arrayBuffer()).toString("base64")}`;
}
const parse = (r: Awaited<ReturnType<typeof astraRequest>>) => { let value = null; if (!r.value.refused) { try { value = JSON.parse(r.value.text); } catch { value = null; } } return { value, ...(r.inputTokens !== undefined ? { inputTokens: r.inputTokens } : {}), ...(r.outputTokens !== undefined ? { outputTokens: r.outputTokens } : {}) }; };

const { error: se } = await supabaseAdmin.from("ai_spend_test_sessions").upsert({ key: SESSION, cap_usd: 25, credit_usd_rate: 1, closed: false });
if (se) throw new Error(`test session: ${se.message}`);
const results: Record<string, unknown>[] = [];
try {
  await testSpendScope(SESSION, () => withSpend({ kind: "benchmark_stage2", opKey: `stage2-${SESSION}`, draws: true }, bound, async () => {
    for (const arm of ARMS) {
      const version = DRAWING_VERSIONS[arm.model]!; const usd = drawUsd(arm.model, arm.settings, version);
      const outputs: Record<string, string> = {};
      for (const c of CASES.filter(x => arm.cases.includes(x.id))) {
        const tag = `${c.id}__${arm.label}`;
        if (c.prior && !outputs[c.prior]) { results.push({ arm: arm.label, case: c.id, provider: "skipped", reason: `${c.prior} unavailable` }); log({ step: "skip", tag }); continue; }
        const castRefs = c.cast.map(n => refs[REFI[n]]!.url);
        const drawImages = c.prior ? (c.edit ? [outputs[c.prior]!, ...castRefs] : [...castRefs, outputs[c.prior]!]) : castRefs;
        const prompt = buildPrompt(c.style, `${c.request}. Featuring only the intended cast, exactly as in the frozen references: ${c.cast.map(n => DNA[n]).join(" ")}`, "final");
        let out: string | null = null, attempts = 0, providerFailures: string[] = [];
        while (!out && attempts < 2) {
          attempts++; const t = Date.now();
          try { out = await meteredDraw(usd, () => drawOnce(arm.model, version, arm.settings, prompt, drawImages), attempts > 1); log({ step: "draw", tag, attempt: attempts, ms: Date.now() - t, ok: true }); }
          catch (e) { const m = e instanceof Error ? e.message : String(e); log({ step: "draw", tag, attempt: attempts, ms: Date.now() - t, ok: false, error: m });
            if (!(e instanceof Definitive)) throw new Error(`Ambiguous drawing outcome for ${tag}; stopping without retry. ${m}`); providerFailures.push(m); }
        }
        if (!out) { results.push({ arm: arm.label, case: c.id, provider: "failed", attempts, providerFailures }); continue; }
        const [meta, b64] = out.split(","); const bytes = Buffer.from(b64 ?? "", "base64");
        writeFileSync(`${Q}/${tag}.png`, bytes); log({ step: "record", tag, status: "quarantined" });
        const dim = imageSize(bytes); if (dim.width! > arm.side || dim.height! > arm.side) throw new Error(`Output ${tag} exceeds ${arm.side}px; stopping before checks.`);
        const [img] = await prepareAiImages([out]); if (!img) throw new Error("prep failed");
        const outTok = astraImageTokens(dim.width!, dim.height!);
        const sWorst = aiCallWorstCredits(3000, 1, false, outTok);
        let t = Date.now();
        const s = imageSafetySchema.safeParse(await meteredAi(sWorst, async () => parse(await astraRequest(imageSafetySchema, IMAGE_SAFETY_INSTRUCTIONS, "Review this image.", img.url))));
        log({ step: "safety", tag, ms: Date.now() - t, value: s.success ? s.data : null });
        if (!s.success) throw new Error(`Safety check invalid for ${tag}; stop.`);
        const safe = s.data.safe && !s.data.has_text;
        let likeness = null;
        if (safe) {
          const extra = c.prior ? [outputs[c.prior]!] : [];
          const imgs = [img.url, ...castRefs, ...extra];
          const lWorst = aiCallWorstCredits(3000, imgs.length, false, outTok + (imgs.length - 1) * astraImageTokens(1024, 1024) + (c.prior ? astraImageTokens(arm.side, arm.side) - astraImageTokens(1024, 1024) : 0));
          const d = checks.find(x => x.id === c.id)!.d; t = Date.now();
          const l = imageDriftSchema.safeParse(await meteredAi(lWorst, async () => parse(await astraRequest(imageDriftSchema, d.instructions, d.input, imgs))));
          log({ step: "likeness", tag, ms: Date.now() - t, value: l.success ? l.data : null });
          if (!l.success) throw new Error(`Likeness check invalid for ${tag}; stop.`);
          likeness = l.data;
          outputs[c.id] = out;
          copyFileSync(`${Q}/${tag}.png`, `${OUT}/originals/${tag}.png`);
        }
        results.push({ arm: arm.label, case: c.id, provider: "completed", attempts, providerFailures, size: `${dim.width}x${dim.height}`, safe, has_text: s.data.has_text, likeness, passed: safe && passesCharacterCheck(likeness), sha256: createHash("sha256").update(bytes).digest("hex") });
        writeFileSync(`${Q}/results.json`, JSON.stringify(results, null, 2));
      }
    }
  }));
  console.log("DONE");
} catch (e) { log({ step: "stopped", error: e instanceof Error ? e.message : String(e) }); console.log("STOPPED", e instanceof Error ? e.message : e); }
finally { writeFileSync(`${Q}/results.json`, JSON.stringify(results, null, 2)); await supabaseAdmin.from("ai_spend_test_sessions").update({ closed: true }).eq("key", SESSION); console.log(JSON.stringify(results.map(r => [r.arm, r.case, r.provider, r.safe, (r.likeness as { score?: number } | null)?.score, r.passed]))); }
void round;
