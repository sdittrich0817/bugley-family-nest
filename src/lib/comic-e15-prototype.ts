/** Research-only pure prototypes. No production acceptance, models, entitlement or artwork writes. */
export type RiskInput = { characters: readonly string[]; previouslySeen: readonly string[]; revision: boolean; transformation: boolean | null; contextChanged: boolean | null; cover: boolean; referencesValid: boolean; instructionConfidence: 'clear' | 'uncertain' };
export function likenessPlan(i: RiskInput) {
  const reasons: string[] = [];
  if (!i.characters.length || !i.referencesValid) reasons.push('invalid_references');
  if (i.characters.some(id => !i.previouslySeen.includes(id))) reasons.push('first_or_new_appearance');
  if (i.characters.length > 1) reasons.push('multiple_characters');
  if (i.revision) reasons.push('targeted_revision');
  if (i.transformation !== false) reasons.push('transformation_or_unknown');
  if (i.contextChanged !== false) reasons.push('changed_or_unknown_context');
  if (i.cover) reasons.push('cover');
  if (i.instructionConfidence !== 'clear') reasons.push('uncertain_instructions');
  return { check: reasons.length > 0, reasons, safetyCheck: true as const, productionUnchanged: true as const };
}
export function coverage(inputs: RiskInput[]) { return { panels: inputs.length, mandatory: inputs.filter(i => likenessPlan(i).check).length, rate: inputs.length ? inputs.filter(i => likenessPlan(i).check).length / inputs.length : null }; }
export type Recovery = { completedCorrections: number; systemFailures: number; attemptPending: boolean; originalPreserved: boolean };
export function recoveryAction(s: Recovery, intent: 'love' | 'mistake' | 'new_idea', verified: 'mistake' | 'variation' | 'unknown') {
  if (intent === 'love') return 'keep';
  if (intent === 'new_idea') return 'existing_change_flow';
  if (s.attemptPending) return 'wait';
  if (!s.originalPreserved) return 'restore_original';
  if (s.systemFailures >= 3) return 'defer_system_recovery';
  if (verified !== 'mistake') return 'review_without_charge';
  return s.completedCorrections < 1 ? 'one_free_correction_proposal' : 'review_without_charge';
}
export function recoveryResult(s: Recovery, result: 'failed' | 'delivered') { return { ...s, attemptPending: false, completedCorrections: s.completedCorrections + (result === 'delivered' ? 1 : 0), systemFailures: s.systemFailures + (result === 'failed' ? 1 : 0), originalPreserved: true }; }
export function mockPictureDecision(safety: 'safe' | 'unsafe' | 'unknown', likeness: 'pass' | 'fail' | 'unknown', plan: ReturnType<typeof likenessPlan>) {
  return safety !== 'safe' ? 'block_safety' : plan.check && likeness !== 'pass' ? 'preserve_and_recover' : 'mock_candidate';
}
export type Rect = { x: number; y: number; w: number; h: number };
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** Coordinates in pixels. Text is never changed; measuring and exclusion boxes are required inputs, not AI. */
export function fixedBubble(words: string, width: number, height: number, occupied: Rect[] | null, measure: (text: string) => number) {
  if (!occupied || width < 100 || height < 100) return { status: 'needs_placement' as const, words };
  const padding = 12, lineHeight = 22;
  for (const fraction of [.44, .9]) {
    const w = width * fraction, available = w - padding * 2;
    let lines = 1, current = '';
    for (const char of words) {
      if (char === '\n' || measure(current + char) > available) { lines++; current = char === '\n' ? '' : char; } else current += char;
    }
    const h = lines * lineHeight + padding * 2;
    if (h > height * .48) continue;
    for (const x of [width * .04, width * .96 - w]) for (const y of [height * .04, height * .96 - h]) {
      const r = { x, y, w, h };
      if (!occupied.some(o => overlaps(r, { x: o.x - 8, y: o.y - 8, w: o.w + 16, h: o.h + 16 }))) return { status: 'placed' as const, words, box: r, lines, lineHeight, padding };
    }
  }
  return { status: 'needs_placement' as const, words };
}
