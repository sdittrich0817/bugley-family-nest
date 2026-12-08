import { AsyncLocalStorage } from 'node:async_hooks';
/** Request-local only: no storage keys, child words or hashes leave this bounded scope. */
export type GuardEquivalence = { family: string; child: string; session: string; words: string; policy: string; model: string; context: string; purpose: 'child_input' | 'model_output'; checks: string };
const scope = new AsyncLocalStorage<{ expires: number; entries: Map<string, number> }>();
export const ALLOWED_VERDICT_TTL_MS = 120_000;
export function allowedVerdictWorkflow<T>(fn: () => Promise<T>, now = Date.now()) { return scope.run({ expires: now + ALLOWED_VERDICT_TTL_MS, entries: new Map() }, fn); }
const keyOf = (e: GuardEquivalence) => JSON.stringify([e.family, e.child, e.session, e.words, e.policy, e.model, e.context, e.purpose, e.checks]);
export function allowedVerdictHit(e: GuardEquivalence, now = Date.now()) {
  const s = scope.getStore(); return !!s && now < s.expires && (s.entries.get(keyOf(e)) ?? 0) > now;
}
/** Only terminal allowed input verdicts qualify. No uncertain, errors, outputs, or in-flight sharing. */
export function rememberAllowedVerdict(e: GuardEquivalence, decision: string, now = Date.now()) {
  const s = scope.getStore(); if (!s || now >= s.expires || decision !== 'allowed' || e.purpose !== 'child_input') return;
  s.entries.set(keyOf(e), s.expires);
}
