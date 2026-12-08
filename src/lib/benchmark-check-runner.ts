// Isolated research execution adapter. No network or live model is selected by this module.
import { Journal, type Transport, type Outcome } from './benchmark-journal';
export type HistoricCheck = { key: string; reservedCredits: number; startedAt: string; status: string; estimatedCredits?: number };
export async function importHistoricChecks(journal: Journal, rows: HistoricCheck[]) {
  for (const r of rows) {
    const outcome: Outcome = r.status === 'completed' ? 'succeeded' : r.status.startsWith('incomplete') ? 'incomplete' : r.status.includes('cancel') ? 'cancelled' : r.status.includes('request_rejected') ? 'rejected' : 'unknown';
    await journal.importAttempt({ key: r.key, credits: r.reservedCredits, clientRequestId: `historical:${r.key}`, outcome, at: r.startedAt, ...(r.estimatedCredits !== undefined ? { estimatedCredits: r.estimatedCredits } : {}) });
  }
}
export async function runJournalledCheck<T>(journal: Journal, key: string, credits: number, transport: Transport<T>) {
  if (journal.state(key) === 'new') await journal.reserve(key, credits);
  return journal.dispatch(key, transport);
}
