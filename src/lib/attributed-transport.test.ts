import { it, expect, vi, afterEach } from 'vitest';
import { z } from 'zod';
import { aiObject } from './studio-ai.server';
import { aiWorkflow } from './ai-attribution.server';
import { setSpendRpcs } from './spend.server';
import type { AiAttribution } from './ai-attribution';
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); setSpendRpcs(null); });
it('mocked SDK transport records exact usage, resolved model and private correlation metadata', async () => {
 vi.stubEnv('LOVABLE_API_KEY', 'synthetic-key'); vi.stubGlobal('window', undefined); vi.stubGlobal('document', undefined);
 const events = [{ type: 'response.completed', response: { id: 'response1', model: 'astra-resolved', status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '{"safe":true}' }] }], usage: { input_tokens: 100, output_tokens: 10, output_tokens_details: { reasoning_tokens: 3 } } } }];
 const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(events.map(e => `data: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'Content-Type': 'text/event-stream' } })); vi.stubGlobal('fetch', fetchMock);
 setSpendRpcs({ reserve: async () => ({ ok: true, id: 'fake' }), settle: async () => {} }); const rows: AiAttribution[] = [];
 await aiWorkflow({ workflow: 'comic', activityId: '00000000-0000-4000-8000-000000000001' }, async () => { expect(await aiObject(z.object({ safe: z.boolean() }), 'Check', 'Adult synthetic exact words', undefined, true, 'input_safety')).toEqual({ safe: true }); }, async e => { rows.push(e); });
 expect(rows[1]).toMatchObject({ outcome: 'completed', inputTokens: 100, outputTokens: 10, reasoningTokens: 3, resolvedModel: 'astra-resolved', modelVersion: null, estimatedCredits: .007, recordedCredits: null, providerRequestId: 'response1', stage: 'input_safety' });
 expect(JSON.stringify(rows)).not.toContain('Adult synthetic exact words'); expect(fetchMock).toHaveBeenCalledTimes(1);
});
