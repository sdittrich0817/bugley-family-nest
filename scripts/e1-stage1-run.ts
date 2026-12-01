// One-off founder-approved (Dec 1 2026) Stage 1 synthetic benchmark. Adult-synthetic references only; no family data, no retries.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { runStageOne, STAGE_ONE_MODELS, type StageOneAdapter } from "../src/lib/benchmark-runner.server";
import { DRAWING_VERSIONS } from "../src/lib/price-review";
import { AI_RATES, drawUsd } from "../src/lib/spend";
import { replicateOnce } from "../src/lib/images.server";
import { astraRequest } from "../src/lib/studio-ai.server";
import { supabaseAdmin } from "../src/integrations/supabase/client.server";

const OUT = "/mnt/documents/e1/stage1", Q = "/mnt/documents/.lovable/e1-stage1-quarantine";
mkdirSync(Q, { recursive: true }); mkdirSync(`${OUT}/originals`, { recursive: true });
const SESSION = "e1-stage1-20261201";
const timings: Record<string, unknown>[] = [];
const log = (row: Record<string, unknown>) => { timings.push({ at: new Date().toISOString(), ...row }); writeFileSync(`${Q}/run-log.json`, JSON.stringify(timings, null, 2)); };

// Free preflight: pinned versions must still be each model's current version.
const GW = "https://connector-gateway.lovable.dev/replicate/v1";
const headers = { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`, "X-Connection-Api-Key": process.env["REPLICATE_API_KEY"] ?? "" };
const evidenceModels = [];
for (const m of STAGE_ONE_MODELS) {
  const r = await fetch(`${GW}/models/${m.model}`, { headers });
  if (!r.ok) throw new Error(`preflight ${m.model} [${r.status}]`);
  const j = await r.json() as { latest_version?: { id?: string } };
  log({ step: "preflight", model: m.model, latest: j.latest_version?.id, pinned: DRAWING_VERSIONS[m.model] });
  evidenceModels.push({ model: m.model, version: j.latest_version?.id ?? "", usd: drawUsd(m.model, m.settings) });
}
if (process.env["DRY"]) { console.log("DRY", JSON.stringify(evidenceModels.map(m => [m.model, m.version === DRAWING_VERSIONS[m.model], m.usd]))); process.exit(0); }
const refs = ["pip", "miri"].map(n => {
  const b = readFileSync(`${OUT}/references/${n}-reference.png`);
  return { dataUrl: `data:image/png;base64,${b.toString("base64")}`, sha256: createHash("sha256").update(b).digest("hex"), provenance: "adult-synthetic" as const };
});
const { error: se } = await supabaseAdmin.from("ai_spend_test_sessions").upsert({ key: SESSION, cap_usd: 15, credit_usd_rate: 1, closed: false });
if (se) throw new Error(`test session: ${se.message}`);

const toDataUrl = async (src: string) => {
  const r = await fetch(src); if (!r.ok) throw new Error(`download [${r.status}]`);
  const type = r.headers.get("content-type") ?? "image/png";
  return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
};
const parse = (res: Awaited<ReturnType<typeof astraRequest>>) => {
  let value = null; if (!res.value.refused) { try { value = JSON.parse(res.value.text); } catch { value = null; } }
  return { value, ...(res.inputTokens !== undefined ? { inputTokens: res.inputTokens } : {}), ...(res.outputTokens !== undefined ? { outputTokens: res.outputTokens } : {}) };
};
let n = 0;
const adapter: StageOneAdapter = {
  draw: async job => {
    const t = Date.now();
    try { const src = await replicateOnce({ model: job.model, version: job.version, settings: job.settings }, job.prompt, job.refs); const url = await toDataUrl(src); log({ step: "draw", model: job.model, ms: Date.now() - t, ok: true }); return url; }
    catch (e) { log({ step: "draw", model: job.model, ms: Date.now() - t, ok: false, error: e instanceof Error ? e.message : String(e) }); throw e; }
  },
  safety: async (image, instructions, input) => { const t = Date.now(); const { imageSafetySchema } = await import("../src/lib/image-check-contract"); const r = parse(await astraRequest(imageSafetySchema, instructions, input, image)); log({ step: "safety", ms: Date.now() - t, ...r }); return r; },
  likeness: async (images, instructions, input) => { const t = Date.now(); const { imageDriftSchema } = await import("../src/lib/image-check-contract"); const r = parse(await astraRequest(imageDriftSchema, instructions, input, images)); log({ step: "likeness", ms: Date.now() - t, ...r }); return r; },
  record: async a => {
    const [meta, b64] = a.image.split(","); const ext = meta?.includes("jpeg") ? "jpg" : meta?.includes("webp") ? "webp" : "png";
    const name = `${a.scenario}__${a.model.replace("/", "_")}.${ext}`;
    writeFileSync(`${Q}/${name}`, Buffer.from(b64 ?? "", "base64"));
    if (a.status === "checked-safe") copyFileSync(`${Q}/${name}`, `${OUT}/originals/${name}`);
    log({ step: "record", n: ++n, model: a.model, scenario: a.scenario, status: a.status, passed: a.passed, file: name });
  },
};
try {
  const out = await runStageOne({ approval: { founderApprovalId: "founder-approval-2026-12-01-stage1", sessionKey: SESSION }, evidence: { reviewedAt: new Date().toISOString(), models: evidenceModels, inputCreditsPerToken: AI_RATES.input, outputCreditsPerToken: AI_RATES.output }, references: refs }, adapter);
  writeFileSync(`${Q}/results.json`, JSON.stringify(out, null, 2)); console.log("DONE", JSON.stringify(out.results.map(r => ({ m: r.model, s: r.scenario, safe: r.safe, passed: r.passed, score: r.likeness?.score }))));
} catch (e) { log({ step: "stopped", error: e instanceof Error ? e.message : String(e) }); console.log("STOPPED", e instanceof Error ? e.message : e); }
finally { await supabaseAdmin.from("ai_spend_test_sessions").update({ closed: true }).eq("key", SESSION); }
