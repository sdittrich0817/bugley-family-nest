import { z } from 'zod';
export const AI_STAGES = ['input_safety', 'output_safety', 'planning', 'memory', 'bubble', 'image_safety', 'likeness', 'revision_diagnostic', 'drawing', 'support'] as const;
export type AiStage = typeof AI_STAGES[number];
export const attributionSchema = z.object({
  operationId: z.string().uuid(), requestId: z.string().uuid(), runId: z.string().uuid(),
  workflow: z.enum(['comic', 'studio', 'benchmark']), activityId: z.string().uuid().nullable(), panelId: z.string().uuid().nullable(),
  stage: z.enum(AI_STAGES), model: z.string().max(160), resolvedModel: z.string().max(160).nullable(), modelVersion: z.string().max(160).nullable(),
  providerRequestId: z.string().max(180).nullable(), gatewayLogId: z.string().max(180).nullable(),
  inputTokens: z.number().int().nonnegative().nullable(), outputTokens: z.number().int().nonnegative().nullable(), reasoningTokens: z.number().int().nonnegative().nullable(),
  recordedCredits: z.number().nonnegative().nullable(), estimatedCredits: z.number().nonnegative().nullable(),
  recordedUsd: z.number().nonnegative().nullable(), estimatedUsd: z.number().nonnegative().nullable(),
  outcome: z.enum(['started', 'completed', 'refused', 'rejected', 'incomplete', 'unknown', 'failed', 'invalid', 'delivered', 'not_delivered']),
  retry: z.boolean().nullable(), escalation: z.boolean(), recovery: z.enum(['none', 'system_retry', 'user_revision', 'refunded', 'preserved']),
}).strip();
export type AiAttribution = z.infer<typeof attributionSchema>;
/** Append-only start/final events collapse by request id; billing and estimates never substitute for one another. */
export function workflowCosts(raw: AiAttribution[]) {
  const latest = new Map<string, AiAttribution>();
  for (const row of raw) { const e = attributionSchema.parse(row); latest.set(e.requestId, e); }
  const groups = new Map<string, AiAttribution[]>();
  for (const e of latest.values()) { const key = e.activityId ?? e.runId; groups.set(key, [...(groups.get(key) ?? []), e]); }
  return [...groups].map(([activityId, rows]) => {
    const calls = rows.filter(r => r.stage !== 'support' || !['delivered', 'not_delivered'].includes(r.outcome));
    const delivered = new Set(rows.filter(r => r.outcome === 'delivered' && r.panelId).map(r => r.panelId));
    const total = (key: 'recordedCredits' | 'estimatedCredits' | 'recordedUsd' | 'estimatedUsd') => calls.reduce((n, r) => n + (r[key] ?? 0), 0);
    const unresolved = calls.filter(r => r.recordedCredits === null && r.recordedUsd === null).length;
    return { activityId, calls: calls.length, deliveredPanels: delivered.size, recordedCredits: total('recordedCredits'), estimatedCredits: total('estimatedCredits'), recordedUsd: total('recordedUsd'), estimatedUsd: total('estimatedUsd'), unreconciledCalls: unresolved,
      actualCreditsPerDeliveredPanel: delivered.size && unresolved === 0 ? total('recordedCredits') / delivered.size : null,
      estimatedCreditsPerDeliveredPanel: delivered.size ? total('estimatedCredits') / delivered.size : null };
  });
}
/** Existing authoritative billing evidence must match a correlation id; missing costs remain null. */
export function reconcileAttribution(event: AiAttribution, log: { runId: string; requestId: string; logId: string; credits: number | null }) {
  if (event.runId !== log.runId || event.requestId !== log.requestId) throw new Error('Attribution evidence mismatch');
  return attributionSchema.parse({ ...event, gatewayLogId: log.logId, recordedCredits: log.credits });
}
