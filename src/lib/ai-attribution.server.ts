import { AsyncLocalStorage } from 'node:async_hooks';
import { attributionSchema, type AiAttribution, type AiStage } from './ai-attribution';
type Scope = { runId: string; operationId: string; workflow: 'comic' | 'studio' | 'benchmark'; activityId: string | null; panelId: string | null; recovery: AiAttribution['recovery']; sink: (event: AiAttribution) => Promise<void> };
const scopes = new AsyncLocalStorage<Scope>();
const stages = new AsyncLocalStorage<AiStage>();
async function persist(event: AiAttribution) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await supabaseAdmin.from('ai_operation_events').insert({ run_id: event.runId, event });
  if (error) throw new Error('AI attribution unavailable');
}
export function aiWorkflow<T>(meta: { workflow: Scope['workflow']; activityId?: string; panelId?: string; operationId?: string; recovery?: Scope['recovery'] }, fn: () => Promise<T>, sink = persist) {
  if (scopes.getStore()) return fn();
  return scopes.run({ runId: crypto.randomUUID(), operationId: meta.operationId ?? crypto.randomUUID(), workflow: meta.workflow, activityId: meta.activityId ?? null, panelId: meta.panelId ?? null, recovery: meta.recovery ?? 'none', sink }, fn);
}
export const aiStage = <T>(stage: AiStage, fn: () => Promise<T>) => stages.run(stage, fn);
export function aiRequestRecord(model: string, modelVersion: string | null = null): AiAttribution | null {
  const scope = scopes.getStore(); if (!scope) return null;
  return attributionSchema.parse({ operationId: scope.operationId, requestId: crypto.randomUUID(), runId: scope.runId, workflow: scope.workflow, activityId: scope.activityId, panelId: scope.panelId, stage: stages.getStore() ?? 'support', model, resolvedModel: null, modelVersion, providerRequestId: null, gatewayLogId: null, inputTokens: null, outputTokens: null, reasoningTokens: null, recordedCredits: null, estimatedCredits: null, recordedUsd: null, estimatedUsd: null, outcome: 'started', retry: null, escalation: false, recovery: scope.recovery });
}
export async function recordAi(event: AiAttribution | null, patch: Partial<AiAttribution> = {}, beforeSend = false) {
  if (!event) return;
  const scope = scopes.getStore(); if (!scope) throw new Error('Missing attribution scope');
  const clean = attributionSchema.parse({ ...event, ...patch });
  try { await scope.sink(clean); }
  catch (error) { if (beforeSend) throw error; console.error('AI attribution persistence unavailable; request outcome needs reconciliation'); }
}
export async function markDelivery(delivered: boolean, refunded = false) {
  const event = aiRequestRecord('none');
  await recordAi(event, { outcome: delivered ? 'delivered' : 'not_delivered', ...(!delivered ? { recovery: refunded ? 'refunded' : 'preserved' } : {}) });
}
