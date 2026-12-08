// Server-only image pipeline: guard -> glow -> server-built prompt -> Replicate -> image safety check -> drift check -> storage.
// Character Lock: heroes carry a reference set + fixed "Character DNA"; books lock their style and model.
import type { SupabaseClient } from "@supabase/supabase-js";
import { aiCallWorstCredits, drawUsd, drawingWorstCase, spendBlockedReply } from "./spend";
import { SpendBlockedError, inReservation, meteredDraw, withSpend } from "./spend.server";
import { z } from "zod";
import { aiRequestRecord, recordAi } from "./ai-attribution.server";
import { aiObject } from "@/lib/studio-ai.server";
import { chargeGlow, refundGlow, refundGlowOnce } from "@/lib/glow.server";
import { NO_CAST, resolveCast, type CastSnapshot } from "./comic-continuity";
import { guardChildText, loadChild } from "@/lib/studio.server";
import { enrichPictureIdea } from "./picture";
import { passesCharacterCheck } from './image-consistency';
import { imageSafetySchema, IMAGE_SAFETY_INSTRUCTIONS, imageDriftSchema, imageDriftRequest } from './image-check-contract';
import { imageFileType, MAX_IMAGE_BYTES, allowedImageContentType } from './image-file';
import { avatarCost, type BugConfig } from './bug-avatar';
import { ImageServiceError, imageServiceFailure } from './image-failure';

type Sb = SupabaseClient<any>;
export type ImageMode = "sketch" | "final" | "character";
type ModelMode = "sketch" | "final" | "character" | "hero" | "sheet" | "scene_chars" | "scene";
export type ModelRow = { model: string; version: string; settings: Record<string, unknown>; supports_reference?: boolean };
const GW = "https://connector-gateway.lovable.dev/replicate/v1";
export const BUCKET = "studio-images";
const SAFETY_SUFFIX = "Kid-friendly, wholesome, gentle and joyful, suitable for a children's picture book. Absolutely no text, no words, no letters, no numbers, no captions, no signs, no logos, no speech bubbles anywhere in the image.";
export const SLEEPY = "I’m all out of glow for today! Let’s write the next page and I’ll draw it tomorrow.";
const FAMILY_LIMIT = "My glow needs a rest for now. Let’s write the next page and draw it later!";
const NOT_READY = "My paintbrush isn’t ready yet! A grown-up at Bugley is still setting it up.";
export const MAX_LOCKED = 3;

async function admin() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }

export function buildPrompt(recipe: string, description: string, mode: ImageMode | "sheet") {
  const framing = mode === "sheet"
    ? "A clean character reference sheet of the exact same character from the reference image: one full-body front view, one full-body side view, and one happy face close-up, side by side on a plain white background, identical colors, outfit and markings in every view."
    : mode === "character"
      ? "The character stands facing the viewer with their whole body visible from head to toe, alone against a completely solid flat white background that covers the entire image with no variations, no shapes and no decorations of any kind."
      : "";
  // Character mode proved cleanest with the plain-background sentence AFTER the child's description.
  const parts = mode === "character" ? [recipe, description, framing, SAFETY_SUFFIX] : [recipe, framing, description, SAFETY_SUFFIX];
  return parts.filter(Boolean).join(". ").replace(/\.\s*\./g, ".");
}

async function loadModel(mode: ModelMode): Promise<ModelRow | null> {
  const { data } = await (await admin()).from("image_models").select("model,version,settings,supports_reference").eq("mode", mode).maybeSingle();
  return data?.model ? { model: data.model, version: data.version, settings: (data.settings ?? {}) as Record<string, unknown>, supports_reference: data.supports_reference } : null;
}
const takesRefs = (m: ModelRow, n: number) => {
  const s = m.settings as { reference_field?: string; reference_single?: boolean };
  return !!s.reference_field && (m.supports_reference ?? true) && !(s.reference_single && n > 1);
};

export async function replicateRun(model: ModelRow, prompt: string, refs: string[], redraw = false): Promise<string> {
  // Spending gate: a drawing outside an operation reservation reserves itself (both attempts) first.
  if (!inReservation()) return withSpend({ kind: "draw", draws: true }, { credits: 0, usd: 2 * drawUsd(model.model, model.settings, model.version) }, () => replicateRun(model, prompt, refs));
  for (let attempt = 0; ; attempt++) {
    try { return await meteredDraw(drawUsd(model.model, model.settings, model.version), () => replicateOnce(model, prompt, refs, attempt > 0 || redraw), attempt > 0 || redraw); }
    catch (error) {
      if (!(error instanceof ImageServiceError) || !error.retryable || attempt >= 1) throw error;
      console.warn('replicate transient failure: one delayed recovery attempt', model.model);
      await new Promise(resolve => setTimeout(resolve, error.retryAfterMs + Math.floor(Math.random() * 500)));
    }
  }
}

export async function replicateOnce(model: ModelRow, prompt: string, refs: string[], retry = false) {
  const attribution = aiRequestRecord(model.model, model.version || null);
  await recordAi(attribution, { stage: 'drawing', retry, estimatedUsd: drawUsd(model.model, model.settings, model.version) }, true);
  let providerRequestId: string | null = null;
  let outcome: 'failed' | 'unknown' | 'rejected' = 'unknown';
  try {
  const lovable = process.env["LOVABLE_API_KEY"], key = process.env["REPLICATE_API_KEY"];
  if (!lovable || !key) throw new Error("Image making isn’t set up yet.");
  const headers = { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": key, "Content-Type": "application/json", Prefer: "wait=55" };
  const { reference_field, reference_single, ...settings } = model.settings as { reference_field?: string; reference_single?: boolean };
  const input: Record<string, unknown> = { ...settings, prompt };
  if (refs.length && !takesRefs(model, refs.length)) throw new Error('Bugley needs a paintbrush that can use every reference.');
  if (refs.length && reference_field) input[reference_field] = reference_single ? refs[0] : refs;
  const url = model.version ? `${GW}/predictions` : `${GW}/models/${model.model}/predictions`;
  const body = model.version ? { version: model.version, input } : { input };
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  if (!res.ok) { outcome = res.status < 500 ? 'rejected' : 'unknown'; const detail = (await res.text()).slice(0, 500); console.error(`replicate create [${res.status}]`); throw imageServiceFailure(res.status, detail, res.headers.get('retry-after')); }
  let pred = (await res.json()) as { id: string; status: string; output?: unknown; error?: unknown };
  providerRequestId = pred.id;
  await recordAi(attribution, { stage: "drawing", providerRequestId, retry, estimatedUsd: drawUsd(model.model, model.settings, model.version) });
  for (let i = 0; i < 40 && !["succeeded", "failed", "canceled"].includes(pred.status); i++) {
    await new Promise((r) => setTimeout(r, i < 5 ? 2000 : 4000));
    const p = await fetch(`${GW}/predictions/${pred.id}`, { headers });
    if (!p.ok) { const detail = (await p.text()).slice(0, 300); console.error(`replicate poll [${p.status}]`); if (p.status === 429 || p.status >= 500) continue; throw imageServiceFailure(p.status, detail); }
    pred = await p.json();
  }
  if (pred.status !== "succeeded") { outcome = pred.status === "failed" || pred.status === "canceled" ? "failed" : "unknown"; console.error("replicate result", pred.status); throw imageServiceFailure(0, typeof pred.error === 'string' ? pred.error : ''); }
  const out = Array.isArray(pred.output) ? pred.output[0] : pred.output;
  if (typeof out !== "string") throw imageServiceFailure(0);
  await recordAi(attribution, { stage: 'drawing', providerRequestId: pred.id, outcome: 'completed', retry, estimatedUsd: drawUsd(model.model, model.settings, model.version) });
  return out;
  } catch (error) {
    await recordAi(attribution, { stage: 'drawing', providerRequestId, outcome, retry, recovery: retry ? 'system_retry' : 'none', estimatedUsd: drawUsd(model.model, model.settings, model.version) });
    throw error;
  }
}

async function imageIsSafe(url: string) {
  const v = await aiObject(imageSafetySchema, IMAGE_SAFETY_INSTRUCTIONS, "Review this image.", url, false, "image_safety");
  return v ? v.safe && !v.has_text : false; // fail closed; words never belong inside images
}

async function driftCheck(image: string, refs: string[], dna: string, style: string, request: string, mustShow: string[] = []) {
  // Covers require exactly the characters their instructions named; a missing one fails the check so the existing free retries redraw it.
  const requestText = imageDriftRequest(dna, style, request, mustShow);
  const v = await aiObject(imageDriftSchema, requestText.instructions, requestText.input, [image, ...refs.slice(0, 6)], false, "likeness");
  return v ?? { pass: false, score: 0, issues: "check unavailable" };
}

async function store(src: string, userId: string, childId: string, printSize = false) {
  if(new URL(src).protocol!=='https:')throw new Error('Invalid image output');
  const img = await fetch(src,{signal:AbortSignal.timeout(30000)});
  if (!img.ok) throw new Error("fetch output failed");
  const declared=img.headers.get('content-type')?.split(';')[0];
  if(!allowedImageContentType(declared)||Number(img.headers.get('content-length')??0)>MAX_IMAGE_BYTES||!img.body)throw new Error('Invalid image output');
  const reader=img.body.getReader(),chunks:Uint8Array[]=[];let length=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>MAX_IMAGE_BYTES)throw new Error('Image output too large');chunks.push(value);}}finally{await reader.cancel();}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const type=imageFileType(bytes);if(!type||(declared?.startsWith('image/')&&type!==declared))throw new Error('Invalid image output');
  if (printSize) {
    const png = bytes.length >= 24 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (!png || view.getUint32(16) < 2550 || view.getUint32(20) < 2550) throw new Error("Bugley couldn’t make that picture big enough to print. Your glow is back.");
  }
  const ext = type.includes("jpeg") ? "jpg" : type.includes("webp") ? "webp" : "png";
  const path = `${userId}/${childId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await (await admin()).storage.from(BUCKET).upload(path, bytes, { contentType: type });
  if (error) throw error;
  return path;
}

export async function signPaths(paths: string[]) {
  if (!paths.length) return [] as string[];
  const { data } = await (await admin()).storage.from(BUCKET).createSignedUrls(paths, 3600);
  return (data ?? []).map((d) => d.signedUrl ?? "");
}

/** Fixed, child-owned avatar path; quota, payment and completion are serialized in the database. */
export async function paintBugAvatar(sb: Sb, userId: string, childId: string, words: string, bug: BugConfig, op: string) {
  const child = await loadChild(sb, userId, childId);
  const guard = await guardChildText(sb, userId, child, words, 'avatar');
  if (guard.decision !== 'allowed') return { ok: false as const, reply: guard.reply ?? 'Let’s try a different bug idea.' };
  const a = await admin();
  const { data: style } = await a.from('art_styles').select('recipe').eq('key', 'cartoon').eq('active', true).maybeSingle();
  const model = await loadModel('hero') ?? await loadModel('character');
  if (!style || !model) return { ok: false as const, reply: NOT_READY };
  const worst = drawingWorstCase({ model: model.model, version: model.version, settings: model.settings, draws: 1, refs: 0, similarity: false });
  try { return await withSpend({ kind: "bug_avatar", opKey: op, parentId: userId, childId, draws: true }, worst, async () => {
  const { data: claim, error } = await a.rpc('claim_bug_avatar', { _child: childId, _parent: userId, _op: op });
  if (error) throw new Error('Couldn’t check your free tries. Please try again.');
  const claimed = claim as { ok: boolean; reason?: string };
  if (!claimed.ok) return { ok: false as const, reply: claimed.reason === 'not_enough' ? 'You need 1 Glow for another bug picture.' : claimed.reason === 'family_limit' ? FAMILY_LIMIT : 'Your bug picture is already being made. Please wait.' };
  try {
    const parts = Object.entries(bug).filter(([key]) => key !== 'imagePath' && key !== 'imageUrl').map(([k,v]) => `${k}: ${v}`).join(', ');
    const prompt = buildPrompt(style.recipe, `An original friendly cartoon BUG or spider, never a human or famous character. Bold expressive cartoon, not babyish. Square profile portrait with the entire bug centered, large readable eyes and face, plain bright background. Child's idea: ${words}. Base bug parts: ${parts}. Only insect/spider subjects; any other subject is interpreted as bug costume or gear.`, 'character');
    const src = await replicateRun(model, prompt, []);
    if (!await imageIsSafe(src)) throw new Error('Bugley couldn’t safely use that picture. Your try is back.');
    const path = await store(src, userId, childId);
    const [url] = await signPaths([path]);
    if (!url) throw new Error('Couldn’t open the picture.');
    const clean = Object.fromEntries(Object.entries(bug).filter(([k]) => k !== 'imagePath' && k !== 'imageUrl'));
    const { data: saved, error: saveError } = await a.rpc('finish_bug_avatar', { _child: childId, _parent: userId, _op: op, _path: path, _bug: clean });
    if (saveError || !saved) throw new Error('Couldn’t save your bug picture.');
    const { count } = await a.from('bug_avatar_attempts').select('op', { count: 'exact', head: true }).eq('child_id', childId).eq('status', 'complete');
    return { ok: true as const, bug: { ...bug, imagePath: path, imageUrl: url }, completed: count ?? 0, nextCost: avatarCost(count ?? 0) };
  } catch (e) {
    const { error: refundError } = await a.rpc('finish_bug_avatar', { _child: childId, _parent: userId, _op: op, _path: '', _bug: {} });
    if (refundError) throw new Error('Couldn’t restore your try. Ask your grown-up.');
    return { ok: false as const, reply: e instanceof Error ? e.message : 'Couldn’t draw your bug. Your try is back.' };
  }
  }); } catch (e) { if (e instanceof SpendBlockedError) return { ok: false as const, reply: spendBlockedReply(e.reason) }; throw e; }
}

type Locked = { title: string; dna: string; refs: string[] };
async function loadLocked(sb: Sb, userId: string, childId: string, ids: string[], styleKey: string): Promise<Locked[] | null> {
  if (!ids.length) return [];
  const { data: cast } = await sb.from("studio_creations").select("title,images,details,style_key").eq("parent_id", userId).eq("child_id", childId).eq("kind", "character").is("deleted_at", null).in("id", ids);
  if ((cast ?? []).length !== ids.length || (cast ?? []).some((c: any) => !c.images?.[0] || c.style_key !== styleKey || !c.details?.dna || !c.details?.refs?.length)) return null;
  return Promise.all((cast ?? []).map(async (c: any) => {
    const d = c.details ?? {};
    const refs = await signPaths([...(c.images ?? []).slice(0, 1), ...((d.refs ?? []) as string[])].filter(Boolean));
    if (refs.some(r => !r)) throw new Error('Bugley couldn’t open every character reference.');
    return { title: c.title, dna: d.dna, refs };
  }));
}

/** The book's model lock: snapshot the scene model the first time a locked character is drawn; reuse it forever after. */
async function lockedModel(lockId: string | undefined, fallback: ModelRow | null): Promise<ModelRow | null> {
  if (!lockId) return fallback;
  const a = await admin();
  const { data: row } = await a.from("studio_creations").select("id,details").eq("id", lockId).maybeSingle();
  if (!row) return fallback;
  const d = (row.details ?? {}) as { bookId?: string; modelLock?: ModelRow };
  const target = d.bookId ? (await a.from("studio_creations").select("id,details").eq("id", d.bookId).maybeSingle()).data ?? row : row;
  const td = (target.details ?? {}) as { modelLock?: ModelRow };
  if (td.modelLock?.model) return td.modelLock;
  if (!fallback) return null;
  await a.from("studio_creations").update({ details: { ...td, modelLock: fallback } as never }).eq("id", target.id);
  return fallback;
}

export type GenResult = { ok: true; path: string; url: string; prompt: string; lock?: ModelRow | undefined } | { ok: false; reply: string; chips?: string[] };

export async function generateImage(sb: Sb, userId: string, input: { childId: string; description: string; styleKey: string; mode: ImageMode; characterIds: string[]; requireReferences?: boolean; lockId?: string; pictureFlow?: boolean; previewPath?: string; editPath?: string; op?: string | undefined; castSnapshot?: CastSnapshot[] | undefined; mustShow?: string[] | undefined; frozenCast?: boolean; allowEmptyCast?: boolean }): Promise<GenResult> {
  const child = await loadChild(sb, userId, input.childId);
  // 1) safety guard
  const guard = await guardChildText(sb, userId, child, input.description, input.mode === "character" ? "character" : "picture");
  if (guard.decision !== "allowed") return { ok: false, reply: guard.reply ?? "Let’s try a new idea!", chips: guard.chips ?? [] };
  const a = await admin();
  const ids = [...new Set(input.characterIds)];
  if (ids.length > MAX_LOCKED) return { ok: false, reply: 'Choose up to three heroes.' };
  // A3.4.0: comic pictures never draw without a character (a cover may leave everyone out only when the child's words say so).
  if (input.frozenCast && !ids.length && !input.allowEmptyCast) return { ok: false, reply: NO_CAST };
  const withChars = ids.length > 0 && input.mode !== "character";
  const modeKey: ModelMode = input.pictureFlow ? input.mode : input.mode === "character" ? "hero" : withChars ? "scene_chars" : input.mode === "final" && input.requireReferences ? "scene" : input.mode;
  const [{ data: currentStyle }, base] = await Promise.all([
    a.from("art_styles").select("name,recipe").eq("key", input.styleKey).eq("active", true).maybeSingle(),
    loadModel(modeKey).then(async (m) => m ?? (modeKey === "hero" ? loadModel("character") : modeKey === "scene" || modeKey === "scene_chars" ? loadModel("final") : null)),
  ]);
  let style = currentStyle;
  let model = base;
  if (input.lockId) {
    const { data: row } = await a.from('studio_creations').select('details').eq('id', input.lockId).eq('parent_id', userId).eq('child_id', child.id).maybeSingle();
    if (!row) return { ok: false, reply: 'Your saved book couldn’t be opened.' };
    const details = row.details as any;
    const { data: book } = details?.bookId ? await a.from('studio_creations').select('details').eq('id',details.bookId).eq('parent_id',userId).eq('child_id',child.id).maybeSingle() : { data: row };
    const existing = (book?.details as any)?.artLock;
    const fallbackModel = (book?.details as any)?.modelLock ?? base;
    if (!existing && (!currentStyle || !fallbackModel)) return { ok: false, reply: NOT_READY };
    const snapshot = existing ?? { styleKey: input.styleKey, style: currentStyle, model: fallbackModel };
    const { data: saved, error } = await a.rpc('lock_studio_art', { _id: input.lockId, _snapshot: snapshot });
    if (error || !saved) return { ok: false, reply: 'Your book’s look couldn’t be safely locked. Please try again.' };
    const lock = saved as any;
    if (lock.styleKey !== input.styleKey) return { ok: false, reply: 'This book keeps its original look.' };
    style = lock.style; model = lock.model;
  }
  if (!style) return { ok: false, reply: "Pick a style first!" };
  if (!model) return { ok: false, reply: NOT_READY };
  const upgrade = input.pictureFlow === true && input.mode === "final" && !!input.previewPath;
  if (input.editPath) {
    if (!input.lockId || !input.editPath.startsWith(`${userId}/${child.id}/`) || input.editPath.includes("..")) return { ok: false, reply: "Choose your own saved scene." };
    const { data: source } = await sb.from("studio_creations").select("images,details").eq("id", input.lockId).eq("parent_id", userId).eq("child_id", child.id).is("deleted_at", null).maybeSingle();
    const paths = [...(source?.images ?? []), ...((source?.details as any)?.pages ?? []).flatMap((p: any) => p.panels ? p.panels.map((x: any) => x.image) : [p.image])];
    if (!paths.includes(input.editPath) || !takesRefs(model, 1)) return { ok: false, reply: "Your saved scene couldn’t be used as a reference. Your picture is safe." };
  }
  if (upgrade) {
    if (!input.previewPath?.startsWith(`${userId}/${child.id}/`) || !takesRefs(model, 1)) return { ok: false, reply: "My paintbrush needs matching-picture settings first. Your preview is safe!" };
    if (model.model === "google/nano-banana-pro") model = { ...model, settings: { ...model.settings, resolution: "4K", output_format: "png" } };
  }
  let locked: Locked[] = [];
  if (withChars) {
    if (!takesRefs(model, ids.length)) return { ok: false, reply: "My paintbrush needs a grown-up to set up matching character pictures first. Your words are safe!" };
    // A comic with frozen characters never silently falls back to live ones (checked before any charge).
    const cast = resolveCast(input.castSnapshot, ids, `${userId}/${child.id}/`, input.styleKey);
    // A3.4.0: comic pictures use only the comic's frozen copies, never live characters.
    if (cast.mode === "refuse" || (input.frozenCast && cast.mode !== "snapshot")) return { ok: false, reply: "Bugley couldn’t open this comic’s saved characters. Your glow is safe. Please try again." };
    const snap = cast.mode === "snapshot" ? cast.cast : null;
    const l = snap ? await Promise.all(snap.map(async c => { const refs = await signPaths(c.refs); if (refs.some(r => !r)) throw new Error('Bugley couldn’t open every character reference.'); return { title: c.title, dna: c.dna, refs }; })) : await loadLocked(sb, userId, child.id, ids, input.styleKey);
    if (!l) return { ok: false, reply: "Choose a hero with matching reference pictures in this look. Your words are safe." };
    locked = l;
    if (!takesRefs(model, locked.flatMap(c => c.refs).length + (upgrade || input.editPath ? 1 : 0))) return { ok: false, reply: 'My paintbrush needs to use every hero reference first.' };
  }
  // Spending gate before any Glow charge: every possible redraw plus its safety and character checks.
  const checkBytes = new TextEncoder().encode(locked.map(c => `${c.title} — ${c.dna}`).join(" | ") + input.description + style.name + (input.mustShow ?? []).join(", ")).length;
  const worst = drawingWorstCase({ model: model.model, version: model.version, settings: model.settings, draws: locked.length ? 3 : 1, refs: locked.flatMap((c) => c.refs).length, similarity: locked.length > 0, textChars: checkBytes + 1000 });
  try { return await withSpend({ kind: `picture_${input.mode}`, opKey: input.op ?? null, parentId: userId, childId: child.id, draws: true }, worst, async (): Promise<GenResult> => {
  // 2) glow
  const kind = upgrade ? "picture_upgrade" : input.mode === "final" ? "picture" : "sketch";
  const charge = await chargeGlow(sb, userId, child.id, kind, input.mode === "character" ? "Hero picture" : input.mode === "final" ? "Final picture" : "Sketch", input.op);
  if (!charge.ok) return { ok: false, reply: charge.reason === "family_limit" ? FAMILY_LIMIT : SLEEPY };
  // Refunds are keyed by the op when present (never twice); failures are reported, not swallowed.
  let refundOk = true;
  const refund = async () => {
    try { if (input.op) await refundGlowOnce(sb, userId, child.id, input.op, "Refund: picture didn’t work"); else await refundGlow(sb, userId, child.id, charge.cost ?? (upgrade ? 2 : kind === "picture" ? 3 : 1), "Refund: picture didn’t work"); }
    catch (e) { refundOk = false; console.error("image refund failed", e); }
  };
  const back = (msg: string) => refundOk ? msg : msg.replace(/Your glow is back[.!]?/g, "A grown-up at Bugley will return your glow.");
  try {
    // 3) server-built prompt; Character DNA inserted word for word
    const dna = locked.map((c) => `${c.title} — ${c.dna}`).join(" | ");
    const idea = input.pictureFlow ? enrichPictureIdea(input.description) : input.description;
    const description = locked.length ? `${idea}. Featuring these characters looking EXACTLY as in the reference images and exactly as described (do not change their look unless the scene asks): ${dna}` : idea;
    const prompt = buildPrompt(style.recipe, description, input.mode);
    const previewRefs = input.editPath ? await signPaths([input.editPath]) : upgrade && input.previewPath ? await signPaths([input.previewPath]) : [];
    const refs = [...previewRefs, ...locked.flatMap((c) => c.refs)];
    const paintPrompt = input.editPath ? `${prompt}. The first reference is the existing scene. Change ONLY what the scene instructions request; keep its layout, background, colors, objects, poses, character placement and camera angle the same wherever not changed. Other references lock the characters.` : upgrade ? `${prompt}. The first reference is the child's chosen preview: preserve its exact composition, subjects, poses, setting and colors; refine details and clarity at full print resolution.` : prompt;
    // 4–6) model, safety, drift (up to 2 free retries; keep the best match)
    let best: { src: string; score: number } | null = null;
    const requestId = crypto.randomUUID();
    for (let attempt = 1; attempt <= (locked.length ? 3 : 1); attempt++) {
      const src = await replicateRun(model, paintPrompt, refs, attempt > 1);
      if (!(await imageIsSafe(src))) {
        if (attempt < 3 && locked.length) continue;
        await refund();
        await a.from("studio_events").insert({ parent_id: userId, child_id: child.id, source: input.mode, input: input.description.slice(0, 2000), decision: "unsafe", reply: "Image blocked by safety check" });
        return { ok: false, reply: back("Hmm, that picture didn’t come out right, so I tossed it. Your glow is back! Let’s try a new idea."), chips: ["Try it a little differently", "Pick a new style"] };
      }
      if (!locked.length) { best = { src, score: 100 }; break; }
      const d = await driftCheck(src, locked.flatMap((c) => c.refs), dna, style.name, input.description, (input.mustShow ?? []).filter((n) => locked.some((c) => c.title === n)));
      const passed = passesCharacterCheck(d);
      const { error: logError } = await a.from("drift_checks").insert({ parent_id: userId, child_id: child.id, model: model.model, model_version: model.version, request_id: requestId, creation_id: input.lockId ?? null, style_key: input.styleKey, attempt, passed, score: Math.round(d.score), notes: d.issues, checker_available: d.issues !== 'check unavailable', delivered: passed });
      if (logError) throw new Error('Character check couldn’t be recorded.');
      if (passed) { best = { src, score: d.score }; break; }
    }
    if (!best) throw new Error("Bugley couldn’t match your hero safely. Your glow is back. Let’s try again.");
    // 7) storage
    const path = await store(best.src, userId, child.id, upgrade);
    const [url] = await signPaths([path]);
    if (!url) throw new Error("image signing failed");
    if(input.mode==='character'){
      const {error}=await a.from('hero_portrait_provenance').insert({path,parent_id:userId,child_id:child.id,style_key:input.styleKey,model:JSON.parse(JSON.stringify(model))});
      if(error)throw new Error('Hero provenance couldn’t save.');
    }
    return { ok: true, path, url, prompt: paintPrompt, lock: input.lockId ? model : undefined };
  } catch (e) {
    await refund();
    console.error("image pipeline failed");
    return { ok: false, reply: back(e instanceof Error && e.message.startsWith("Bugley") ? e.message : "Oops, my paintbrush slipped! Your glow is back. Try again?") };
  }
  }); } catch (e) { if (e instanceof SpendBlockedError) return { ok: false, reply: spendBlockedReply(e.reason) }; throw e; }
}

/** Hero Builder step 6: three hero options in one go for one glow. Nothing is saved to the album until the child picks one. */
export async function generateHeroOptions(sb: Sb, userId: string, input: { childId: string; styleKey: string; description: string; op?: string | undefined }) {
  const child = await loadChild(sb, userId, input.childId);
  const guard = await guardChildText(sb, userId, child, input.description, "character");
  if (guard.decision !== "allowed") return { ok: false as const, reply: guard.reply ?? "Let’s try a different idea.", chips: guard.chips ?? [] };
  const a = await admin();
  const [{ data: style }, model] = await Promise.all([
    a.from("art_styles").select("recipe").eq("key", input.styleKey).eq("active", true).maybeSingle(),
    loadModel("hero").then((m) => m ?? loadModel("character")),
  ]);
  if (!style) return { ok: false as const, reply: "Pick a style first!" };
  if (!model) return { ok: false as const, reply: NOT_READY };
  const worst = drawingWorstCase({ model: model.model, version: model.version, settings: model.settings, draws: 3, refs: 0, similarity: false });
  try { return await withSpend({ kind: "hero_options", opKey: input.op ?? null, parentId: userId, childId: child.id, draws: true }, worst, async () => {
  const charge = await chargeGlow(sb, userId, child.id, "sketch", "Hero options", input.op);
  if (!charge.ok) return { ok: false as const, reply: charge.reason === "family_limit" ? FAMILY_LIMIT : SLEEPY };
  const prompt = buildPrompt(style.recipe, input.description, "character");
  const results = await Promise.allSettled([0, 1, 2].map(async () => {
    const src = await replicateRun(model, prompt, []);
    if (!(await imageIsSafe(src))) throw new Error("unsafe");
    const path = await store(src, userId, child.id);
    const { error } = await a.from('hero_portrait_provenance').insert({path,parent_id:userId,child_id:child.id,style_key:input.styleKey,model:JSON.parse(JSON.stringify(model))});
    if (error) throw new Error('Hero provenance couldn’t save.');
    return path;
  }));
  const paths = results.flatMap((r) => r.status === "fulfilled" ? [r.value] : []);
  if (!paths.length) {
    try { if (input.op) await refundGlowOnce(sb, userId, child.id, input.op, "Refund: hero didn’t work"); else await refundGlow(sb, userId, child.id, charge.cost ?? 1, "Refund: hero didn’t work"); }
    catch (e) { console.error("hero refund failed", e); return { ok: false as const, reply: "Oops, my paintbrush slipped! A grown-up at Bugley will return your glow." }; }
    return { ok: false as const, reply: "Oops, my paintbrush slipped! Your glow is back. Try again?" };
  }
  const urls = await signPaths(paths);
  return { ok: true as const, options: paths.map((path, i) => ({ path, url: urls[i] ?? "" })), model: { model: model.model, version: model.version } };
  }); } catch (e) { if (e instanceof SpendBlockedError) return { ok: false as const, reply: spendBlockedReply(e.reason) }; throw e; }
}

const dnaSchema = z.object({ dna: z.string().min(20).max(700) });
/** Character Lock: from the chosen picture, build the reference sheet and the fixed Character DNA. Runs behind the scenes, no glow. */
export async function lockCharacter(userId: string, childId: string, input: { path: string; styleKey: string; hint: string }) {
  const a = await admin();
  const [chosen] = await signPaths([input.path]);
  const { data: style } = await a.from("art_styles").select("recipe").eq("key", input.styleKey).maybeSingle();
  const sheetModel = (await loadModel("sheet")) ?? (await loadModel("character"));
  if (!sheetModel) throw new Error('Your hero’s matching pictures aren’t ready. Please try again; your chosen portrait is safe.');
  const sheetWorst = drawingWorstCase({ model: sheetModel.model, version: sheetModel.version, settings: sheetModel.settings, draws: 1, refs: 0, similarity: false, extraAi: aiCallWorstCredits(1500 + new TextEncoder().encode(input.hint).length, 1, true) });
  try { return await withSpend({ kind: "character_lock", parentId: userId, childId, draws: true }, sheetWorst, async () => {
  const refs: string[] = [];
  const sheetJob = (async () => {
    if (!sheetModel || !chosen || !takesRefs(sheetModel, 1)) return;
    try {
      const src = await replicateRun(sheetModel, buildPrompt(style?.recipe ?? "", input.hint, "sheet"), [chosen]);
      if (await imageIsSafe(src)) refs.push(await store(src, userId, childId));
    } catch (e) { console.error("character sheet", e); }
  })();
  const dnaJob = chosen ? aiObject(dnaSchema,
    "Write a precise, fixed visual description (Character DNA) of the single character in this children's-book image, for an illustrator to reproduce exactly. Include: species/type, body shape and size, exact colors of every part (e.g. 'bright orange fur, cream belly'), outfit, their special item, eye color, and any markings. One paragraph, plain words, no names of real people or brands, no story.",
    `The child described them as: ${input.hint}`, chosen) : Promise.resolve(null);
  const [, dna] = await Promise.all([sheetJob, dnaJob]);
  if (!refs.length || !dna?.dna || !sheetModel) throw new Error('Your hero’s matching pictures aren’t ready. Please try again; your chosen portrait is safe.');
  return { refs, dna: dna.dna, model: { model: sheetModel.model, version: sheetModel.version } };
  }); } catch (e) { if (e instanceof SpendBlockedError) throw new Error('Your hero’s matching pictures aren’t ready. Please try again; your chosen portrait is safe.'); throw e; }
}
