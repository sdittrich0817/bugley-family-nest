import { describe, expect, it } from 'vitest';
import { THINGS, QUESTIONS, MAX_QUESTIONS, ROUND_MS, narrow, nextQuestion, separatingQuestion, type ClueAnswer } from './guess-garden';
describe('guess garden reasoning', () => {
  it('identifies every one of the 30 pictures within 15 questions', () => {
    expect(THINGS).toHaveLength(30);
    expect(MAX_QUESTIONS).toBe(15);
    for (const target of THINGS) {
      let pool = THINGS; const history: ClueAnswer[] = [];
      while (pool.length > 1 && history.length < MAX_QUESTIONS) {
        const q = nextQuestion(pool, history); if (!q) break;
        const answer = target.clues.includes(q.id) ? 'yes' : 'no';
        pool = narrow(pool, q.id, answer); history.push({id:q.id,answer});
      }
      expect(pool.map(t=>t.name)).toEqual([target.name]);
    }
  });
  it('not sure removes no candidates and is never asked again', () => {
    const q = nextQuestion(THINGS, []); if (!q) throw new Error('missing question');
    expect(narrow(THINGS,q.id,'unsure')).toEqual(THINGS);
    expect(nextQuestion(THINGS,[{id:q.id,answer:'unsure'}])?.id).not.toBe(q.id);
  });
  it('uses the most even available split', () => {
    const q = nextQuestion(THINGS, []); if (!q) throw new Error('missing question');
    const score = (id:string)=>Math.abs(15 - narrow(THINGS,id,'yes').length);
    expect(score(q.id)).toBe(Math.min(...QUESTIONS.map(x=>score(x.id))));
  });
  it('can explain what separates a wrong guess from the real answer', () => {
    const cat = THINGS.find(t=>t.name==='cat'), dog=THINGS.find(t=>t.name==='dog');
    if (!cat || !dog) throw new Error('missing targets');
    expect(separatingQuestion(cat,dog)?.id).toBe('barks');
  });
  it('bounds practice below five minutes', () => { expect(ROUND_MS).toBe(240_000); expect(ROUND_MS).toBeLessThan(300_000); });
});
import { DETECTIVE_PAR, detectiveRules, detectiveVerdict, offerQuestions, splitGrade } from './guess-garden';
describe('guess garden detective turn', () => {
  it('always offers the best splitter next to a weak clue, never an asked or useless one', () => {
    for (let seed = 1; seed < 40; seed++) {
      let s = seed; const random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
      const best = nextQuestion(THINGS, []); if (!best) throw new Error('missing');
      const offer = offerQuestions(THINGS, [], 3, random);
      expect(offer).toHaveLength(3); expect(new Set(offer.map(q => q.id)).size).toBe(3);
      expect(offer.map(q => q.id)).toContain(best.id);
      expect(offer.some(q => splitGrade(THINGS, q.id) === 'small')).toBe(true);
      const again = offerQuestions(THINGS, [best.id], 5, random);
      expect(again.map(q => q.id)).not.toContain(best.id);
      for (const q of again) { const yes = THINGS.filter(t => t.clues.includes(q.id)).length; expect(yes).toBeGreaterThan(0); expect(yes).toBeLessThan(THINGS.length); }
    }
  });
  it('grades the question, not the luck of the answer', () => {
    expect(splitGrade(THINGS, 'animal')).toBe('great');
    expect(splitGrade(THINGS, 'trunk')).toBe('small');
    expect(splitGrade(THINGS, 'food')).not.toBe('small');
  });
  it('choosing the best offered clue finds any secret in about five questions; weak clues take longer', () => {
    const play = (target: typeof THINGS[number], pickBest: boolean) => {
      let pool = THINGS, n = 0; const asked: string[] = [];
      while (pool.length > 1 && n < 40) {
        const offer = offerQuestions(pool, asked, 3, () => 0.5); if (!offer.length) break;
        const q = [...offer].sort((a, b) => { const d = (x: typeof a) => Math.abs(pool.length / 2 - pool.filter(t => t.clues.includes(x.id)).length); return pickBest ? d(a) - d(b) : d(b) - d(a); })[0]!;
        pool = narrow(pool, q.id, target.clues.includes(q.id) ? 'yes' : 'no'); asked.push(q.id); n++;
      }
      expect(pool.map(t => t.name)).toEqual([target.name]); return n;
    };
    const good = THINGS.map(t => play(t, true)), weak = THINGS.map(t => play(t, false));
    const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(Math.max(...good)).toBeLessThanOrEqual(DETECTIVE_PAR + 3);
    expect(avg(good)).toBeLessThan(avg(weak));
  });
  it('gives Explorers fewer clues and a split hint, Builders more clues and no hint', () => {
    expect(detectiveRules('explorers')).toEqual({ choices: 3, hint: true });
    expect(detectiveRules('builders')).toEqual({ choices: 5, hint: false });
    expect(detectiveVerdict(5)).toMatch(/as fast/); expect(detectiveVerdict(12)).toMatch(/about half/);
  });
});
