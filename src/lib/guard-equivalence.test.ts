import { it, expect, vi, beforeEach } from 'vitest';
const { ai, insert, sb, admin } = vi.hoisted(() => {
  const ai = vi.fn(async () => ({ category: 'ok' }));
  const insert = vi.fn((_: unknown) => ({ select: () => ({ single: async () => ({ data: { id: 'event' }, error: null }) }) }));
  const sb = { from: (table: string) => ({ select: () => ({ eq: () => table === 'children' ? Promise.resolve({ data: [{ nickname: 'familyname' }], error: null }) : { maybeSingle: async () => ({ data: { first_name: 'parent', last_name: 'name' }, error: null }) } }) }) };
  return { ai, insert, sb, admin: { from: () => ({ insert }) } };
});
vi.mock('./studio-ai.server', () => ({ aiObject: ai }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: admin }));
import { guardChildText } from './studio.server';
import { allowedVerdictWorkflow } from './allowed-verdict.server';
const child = { id: 'c1', nickname: 'child', age: 8 };
beforeEach(() => { vi.clearAllMocks(); ai.mockResolvedValue({ category: 'ok' }); });
it('guard logs both decisions but checks identical input once inside a request', async () => { await allowedVerdictWorkflow(async () => { expect((await guardChildText(sb as never, 'f1', child, 'Pip flies across the moon', 'story')).decision).toBe('allowed'); expect((await guardChildText(sb as never, 'f1', child, 'Pip flies across the moon', 'picture')).decision).toBe('allowed'); }); expect(ai).toHaveBeenCalledTimes(1); expect(insert).toHaveBeenCalledTimes(2); });
it('the combined drawing prompt is genuinely distinct and must be checked', async () => { await allowedVerdictWorkflow(async () => { await guardChildText(sb as never, 'f1', child, 'Pip flies across the moon', 'story'); await guardChildText(sb as never, 'f1', child, 'Pip flies across the moon. Prior scene: a blue castle.', 'picture'); }); expect(ai).toHaveBeenCalledTimes(2); });
it('family-name checks still run on every hit and blocked input is never reusable', async () => { await allowedVerdictWorkflow(async () => { await guardChildText(sb as never, 'f1', child, 'Pip flies', 'story'); const r = await guardChildText(sb as never, 'f1', child, 'My email is person@example.com', 'story'); expect(r.decision).toBe('personal_info'); }); expect(ai).toHaveBeenCalledTimes(1); expect(insert).toHaveBeenCalledTimes(3); });
