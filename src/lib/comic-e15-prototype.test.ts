import { describe, it, expect } from 'vitest';
import { likenessPlan, coverage, recoveryAction, recoveryResult, mockPictureDecision, fixedBubble, type RiskInput } from './comic-e15-prototype';
const ordinary: RiskInput = { characters: ['pip'], previouslySeen: ['pip'], revision: false, transformation: false, contextChanged: false, cover: false, referencesValid: true, instructionConfidence: 'clear' };
it.each([
  ['first appearance', { previouslySeen: [] }], ['new character', { characters: ['miri'] }], ['multiple characters', { characters: ['pip', 'miri'] }], ['revision', { revision: true }], ['transformation', { transformation: true }], ['unknown transformation', { transformation: null }], ['context', { contextChanged: true }], ['unknown context', { contextChanged: null }], ['cover', { cover: true }], ['uncertain instructions', { instructionConfidence: 'uncertain' }], ['invalid references', { referencesValid: false }],
] as const)('mandatory likeness check for %s', (_, patch) => { expect(likenessPlan({ ...ordinary, ...patch }).check).toBe(true); });
it('only a known low-risk single-character continuation qualifies in the mock', () => { expect(likenessPlan(ordinary).check).toBe(false); expect(coverage([ordinary, { ...ordinary, revision: true }])).toEqual({ panels: 2, mandatory: 1, rate: .5 }); });
it.each(['unsafe', 'unknown'] as const)('every picture requires safety even on reduced likeness: %s', safety => { expect(mockPictureDecision(safety, 'pass', likenessPlan(ordinary))).toBe('block_safety'); });
it('mandatory likeness never accepts unavailable checks', () => expect(mockPictureDecision('safe', 'unknown', likenessPlan({ ...ordinary, revision: true }))).toBe('preserve_and_recover'));
const fresh = { completedCorrections: 0, systemFailures: 0, attemptPending: false, originalPreserved: true };
it('separates love, genuine mistake and changed idea', () => { expect(recoveryAction(fresh, 'love', 'unknown')).toBe('keep'); expect(recoveryAction(fresh, 'new_idea', 'mistake')).toBe('existing_change_flow'); expect(recoveryAction(fresh, 'mistake', 'mistake')).toBe('one_free_correction_proposal'); expect(recoveryAction(fresh, 'mistake', 'variation')).toBe('review_without_charge'); });
it('one completed correction does not create an unlimited free loop', () => expect(recoveryAction(recoveryResult(fresh, 'delivered'), 'mistake', 'mistake')).toBe('review_without_charge'));
it('system failure preserves original and does not consume the correction', () => { const s = recoveryResult(fresh, 'failed'); expect(s.completedCorrections).toBe(0); expect(s.originalPreserved).toBe(true); expect(recoveryAction(s, 'mistake', 'mistake')).toBe('one_free_correction_proposal'); });
it('three system failures defer rather than bill or discard art', () => expect(recoveryAction({ ...fresh, systemFailures: 3 }, 'mistake', 'mistake')).toBe('defer_system_recovery'));
it('pending correction cannot launch a concurrent second one', () => expect(recoveryAction({ ...fresh, attemptPending: true }, 'mistake', 'mistake')).toBe('wait'));
describe('fixed-rule bubble prototype', () => {
  const measure = (s: string) => s.length * 8;
  it('preserves exact child whitespace and spelling', () => { const text = '  hello\nI luv my cape!!  '; const r = fixedBubble(text, 320, 400, [{ x: 130, y: 150, w: 80, h: 200 }], measure); expect(r.words).toBe(text); expect(r.status).toBe('placed'); });
  it('places a readable 200-character bubble at phone width without clipping', () => { const r = fixedBubble('a'.repeat(200), 296, 394, [], measure); expect(r.status).toBe('placed'); if (r.status !== 'placed') throw new Error('missing box'); expect(r.box.x + r.box.w).toBeLessThanOrEqual(296); expect(r.box.y + r.box.h).toBeLessThanOrEqual(394); expect(r.box.h).toBeGreaterThanOrEqual(r.lines * 22 + 24); });
  it('cannot infer empty space or faces from an uninspected picture', () => expect(fixedBubble('Hi!', 320, 400, null, measure).status).toBe('needs_placement'));
  it('never automatically covers an occupied picture or truncates long words', () => { const text = 'longword'.repeat(25); const r = fixedBubble(text, 320, 400, [{ x: 0, y: 0, w: 320, h: 400 }], measure); expect(r.status).toBe('needs_placement'); expect(r.words).toBe(text); });
});
