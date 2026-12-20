import { act, fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BugleyGuesses } from './BugleyGuesses';
import { THINGS, MAX_QUESTIONS, narrow, nextQuestion, ROUND_MS, type ClueAnswer } from '@/lib/guess-garden';
vi.mock('@/lib/scroll', () => ({ useScrollTopOn: vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('Bugley Guesses practice flow', () => {
  it('reaches the real guess from child answers, then replays and exits', () => {
    const exit = vi.fn(); render(<BugleyGuesses stage="scout" onExit={exit}/>);
    fireEvent.click(screen.getByRole('button',{name:/I’ve got my secret/}));
    const cat = THINGS.find(t=>t.name==='cat'); if (!cat) throw new Error('missing cat');
    let pool = THINGS; const history: ClueAnswer[] = [];
    for (let n=0; n<MAX_QUESTIONS && pool.length>1; n++) {
      const q = nextQuestion(pool,history); if (!q) break;
      const answer = cat.clues.includes(q.id) ? 'yes' : 'no';
      fireEvent.click(screen.getByRole('button',{name:answer==='yes'?'Yes':'No'}));
      history.push({id:q.id,answer}); pool=narrow(pool,q.id,answer);
    }
    fireEvent.click(screen.getByRole('button',{name:'You got it!'}));
    fireEvent.click(screen.getByRole('button',{name:'Play again'}));
    fireEvent.click(screen.getByRole('button',{name:/I’ve got my secret/}));
    for(let n=0;n<MAX_QUESTIONS;n++) fireEvent.click(screen.getByRole('button',{name:'Not sure'}));
    fireEvent.click(screen.getByRole('button',{name:'Not my secret!'}));
    fireEvent.click(screen.getByRole('button',{name:/dog/}));
    fireEvent.click(screen.getByRole('button',{name:'All games'}));
    expect(exit).toHaveBeenCalledOnce();
  });
  it('ends an active round after four minutes', () => {
    vi.useFakeTimers(); render(<BugleyGuesses stage="scout" onExit={()=>{}}/>);
    fireEvent.click(screen.getByRole('button',{name:/I’ve got my secret/}));
    act(() => { vi.advanceTimersByTime(ROUND_MS); });
    expect(screen.queryByRole('button',{name:'Yes'})).toBeNull();
    expect(screen.getByRole('button',{name:'Play again'})).toBeTruthy();
  });
});
import { DETECTIVE_PAR, offerQuestions } from '@/lib/guess-garden';
describe('Bugley Guesses detective turn', () => {
  const fixed = () => 0.34; // secret = THINGS[10], the owl
  it('lets the child pick clues, shows the pictures shrink, counts a wrong guess and replays', () => {
    const exit = vi.fn(); render(<BugleyGuesses stage="scout" band="explorers" random={fixed} onExit={exit}/>);
    fireEvent.click(screen.getByRole('button',{name:/I’ll be the detective!/}));
    const owl = THINGS[10]; if (!owl) throw new Error('missing owl'); expect(owl.name).toBe('owl');
    expect(screen.getByText(/Questions: 0 · 30 pictures left/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Guess cat'}));
    expect(screen.getByText(/Not the cat! That guess counted as a question/)).toBeTruthy();
    expect(screen.getByText(/Questions: 1 · 29 pictures left/)).toBeTruthy();
    let pool = THINGS.filter(t=>t.name!=='cat'), asked: string[] = [], n = 1;
    while (pool.length > 1) {
      const offer = offerQuestions(pool, asked, 3, fixed), q = offer[0]; if (!q) break;
      expect(screen.getAllByLabelText(/^Yes fits \d+ pictures, no fits \d+$/).length).toBe(offer.length);
      fireEvent.click(screen.getByRole('button',{name:new RegExp(q.text.replace('?','\\?'))}));
      pool = narrow(pool, q.id, owl.clues.includes(q.id)?'yes':'no'); asked.push(q.id); n++;
      expect(screen.getByText(new RegExp(`Questions: ${n} · ${pool.length} picture`))).toBeTruthy();
    }
    expect(screen.getByText(/Only one picture fits\. Tap it!/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Guess owl'}));
    expect(screen.getByText('It was the owl!')).toBeTruthy();
    expect(screen.getByText(new RegExp(`Your best: ${n} questions · My splitter brain: about ${DETECTIVE_PAR}`))).toBeTruthy();
    expect(screen.getByText(/small set of rules, not a big AI/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'New secret'}));
    expect(screen.getByText(/Questions: 0 · 30 pictures left/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/Swap: Bugley guesses/}));
    expect(screen.getByRole('button',{name:/I’ve got my secret/})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/I’ll be the detective!/}));
    // The best count survives swapping away and back.
    fireEvent.click(screen.getByRole('button',{name:'Guess owl'}));
    expect(screen.getByText(/Your best: 0 questions/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/Bugley guesses/}));
    fireEvent.click(screen.getByRole('button',{name:/I’ll be the detective!/}));
    fireEvent.click(screen.getByRole('button',{name:'Guess cat'}));
    fireEvent.click(screen.getByRole('button',{name:'Guess owl'}));
    expect(screen.getByText(/Your best: 0 questions/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'All games'}));
    expect(exit).toHaveBeenCalledOnce();
  });
  it('gives Builders five clues without the split hint, and stops after four minutes', () => {
    vi.useFakeTimers(); render(<BugleyGuesses stage="scout" band="builders" random={fixed} onExit={()=>{}}/>);
    fireEvent.click(screen.getByRole('button',{name:/I’ll be the detective!/}));
    expect(screen.queryByLabelText(/^Yes fits/)).toBeNull();
    expect(offerQuestions(THINGS, [], 5, fixed)).toHaveLength(5);
    act(() => { vi.advanceTimersByTime(ROUND_MS); });
    expect(screen.getByText('Clue break!')).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Guess owl'})).toBeNull();
  });
});
