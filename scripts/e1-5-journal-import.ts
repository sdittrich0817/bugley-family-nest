// Non-paid migration of historical research metadata. No AI SDK, family data or transport calls.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Journal, fileStore } from '../src/lib/benchmark-journal';
import { importHistoricChecks } from '../src/lib/benchmark-check-runner';
const root = '/mnt/documents/e1';
const output = '/tmp/e15-journal-import';
mkdirSync(output, { recursive: true });
const hashes: Record<string, string> = {};
const summary: Record<string, unknown> = {};
for (const [kind, file] of [['likeness', 'E1.2-main-screen-results.json'], ['safety', 'E1.3-safety-pilot-results.json']] as const) {
  const source = `${root}/e1.2/${file}`, bytes = readFileSync(source);
  hashes[source] = createHash('sha256').update(bytes).digest('hex');
  const rows = JSON.parse(bytes.toString()).results as Record<string, unknown>[];
  const j = await Journal.open(await fileStore(`${output}/${kind}-attempts.jsonl`));
  await importHistoricChecks(j, rows.map(r => ({ key: kind === 'likeness' ? `likeness:${r.pictureId}:${r.resolution}` : `safety:${r.itemId}:${r.model}`, reservedCredits: Number(r.reservedCredits), startedAt: String(r.startedAt), status: String(r.status), ...(typeof r.estimatedCredits === 'number' ? { estimatedCredits: r.estimatedCredits } : {}) })));
  summary[kind] = { importedSlots: rows.length, heldHistoricalReservations: j.heldCredits(), attemptedSlots: j.all().filter(e => e.type === 'attempted').length, note: 'No historical reservation is released. Provider response ids and original evidence remain in the hashed source; no billing row was guessed onto a slot.' };
  if (createHash('sha256').update(readFileSync(source)).digest('hex') !== hashes[source]) throw new Error('Historical source changed');
}
const reconciliation = `${root}/e1.2/E1.3-safety-gateway-reconciliation-v2.json`;
hashes[reconciliation] = createHash('sha256').update(readFileSync(reconciliation)).digest('hex');
const unmatched = JSON.parse(readFileSync(reconciliation, 'utf8')).unmatched_window_requests;
writeFileSync(`${output}/E1.5-historical-journal-import.json`, JSON.stringify({ sourceHashes: hashes, summary, unmatchedHistoricalGatewayRequests: unmatched, note: 'The additional cancelled request remains unassigned; its content/item is not reconstructed. 123 saved slots blocked; 1 orphan Gateway request preserved separately. No execution approved.' }, null, 2));
console.log(JSON.stringify(summary));
