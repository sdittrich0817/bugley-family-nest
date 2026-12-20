import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TeachLab } from './CreatureTeach';
import { SCENES, TEACH_ROUND_MS, bestLesson, guess, mark, packStars, rightCount, teachRules, whyLine, type Example } from '@/lib/pack-teach';
vi.mock('@/lib/scroll', () => ({ useScrollTopOn: vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
const lunch = SCENES[0]!;
const it_ = (name: string) => { const x = lunch.items.find((i) => i.name === name); if (!x) throw new Error(name); return x; };
// A fixed "shuffle": items keep their written order.
const inOrder = () => { let n = 0; return () => (n += 0.01); };
// This child likes fruit and treats, and nothing else.
const likes = (name: string) => ['fruit', 'treat'].includes(it_(name).kind);

describe('Teach Bugley', () => {
  it('offers several everyday scenes', () => {
    expect(SCENES.map((s) => s.id)).toEqual(['lunch', 'baseball', 'beach', 'bedtime']);
  });
  it('Bugley copies by kind first, then color', () => {
    const [apple, , , , broccoli, , chili] = lunch.items;
    expect(guess([{ item: apple!, yes: true }, { item: broccoli!, yes: false }], chili!).yes).toBe(false);
    expect(guess([{ item: apple!, yes: true }], chili!).clue).toBe('color');
  });
  it('explains a guess from the examples, or admits it is only guessing', () => {
    const ex: Example[] = [{ item: it_('apple'), yes: true }];
    expect(whyLine(mark(ex, [{ item: it_('banana'), yes: true }])[0]!)).toBe('It goes with the apple 🍎 you showed me. Both are fruit.');
    expect(whyLine(mark(ex, [{ item: it_('chili'), yes: false }])[0]!)).toBe('It’s red like the apple 🍎 you showed me.');
    expect(whyLine(mark(ex, [{ item: it_('donut'), yes: true }])[0]!)).toMatch(/never saw anything like it/);
  });
  it('one well-chosen extra example can fix more than one mistake', () => {
    const ex: Example[] = [{ item: it_('apple'), yes: true }, { item: it_('banana'), yes: true }];
    const answers: Example[] = ['broccoli', 'carrot', 'eggplant', 'grapes'].map((n) => ({ item: it_(n), yes: likes(n) }));
    expect(rightCount(ex, answers)).toBe(1);
    expect(rightCount([...ex, { item: it_('carrot'), yes: false }], answers)).toBe(4);
    expect(bestLesson(ex, answers)).toBe(4);
  });
  it('always remembers a thing it was shown, even when other examples disagree', () => {
    const ex: Example[] = ['apple', 'strawberry', 'banana', 'grapes', 'chili'].map((n) => ({ item: it_(n), yes: true }));
    expect(guess(ex, it_('eggplant')).yes).toBe(true);
    const taught = [...ex, { item: it_('eggplant'), yes: false }];
    expect(guess(taught, it_('eggplant'))).toMatchObject({ yes: false, clue: 'same' });
    expect(whyLine(mark(taught, [{ item: it_('eggplant'), yes: false }])[0]!)).toMatch(/so I remember it/);
  });
  it('sizes the round by age and keeps stars proportional', () => {
    expect(teachRules('sprouts')).toEqual({ teach: 4, test: 4, lessons: 1, choose: false });
    expect(teachRules('explorers')).toEqual({ teach: 6, test: 6, lessons: 2, choose: false });
    expect(teachRules('builders')).toEqual({ teach: 5, test: 7, lessons: 1, choose: true });
    for (const s of SCENES) expect(s.items.length).toBeGreaterThanOrEqual(12);
    expect([packStars(6), packStars(5), packStars(3), packStars(2), packStars(4, 4), packStars(2, 4), packStars(6, 7)]).toEqual([3, 3, 2, 1, 3, 2, 3]);
  });
  it('plays a lunch round through to the end', () => {
    const onWin = vi.fn();
    render(<TeachLab stage="scout" onWin={onWin} />);
    fireEvent.click(screen.getByText('Pack my lunch'));
    for (let k = 0; k < 6; k++) fireEvent.click(screen.getByRole('button', { name: /Yum!/ }));
    for (let k = 0; k < 6; k++) { fireEvent.click(screen.getByRole('button', { name: /Yum!/ })); fireEvent.click(screen.getByRole('button', { name: /Next/ })); }
    expect(onWin).toHaveBeenCalledWith(3);
    expect(screen.getByRole('button', { name: /Play again/ })).toBeTruthy();
  });
  it('keeps Bugley’s guess secret until the child answers, then lets a mistake become the next lesson', () => {
    const onWin = vi.fn();
    render(<TeachLab stage="scout" band="explorers" random={inOrder()} onWin={onWin} />);
    fireEvent.click(screen.getByText('Pack my lunch'));
    // Shown in order: apple, strawberry, banana, grapes, broccoli, carrot.
    for (const n of ['apple', 'strawberry', 'banana', 'grapes', 'broccoli', 'carrot']) { expect(screen.getByText(n)).toBeTruthy(); fireEvent.click(screen.getByRole('button', { name: likes(n) ? /Yum!/ : /Yuck!/ })); }
    // Quiz: chili, eggplant, donut, cookie, cupcake, pizza. Bugley has never seen a treat or a meal.
    for (const n of ['chili', 'eggplant', 'donut', 'cookie', 'cupcake', 'pizza']) {
      expect(screen.getByText(n)).toBeTruthy();
      expect(screen.getByLabelText('Bugley’s guess is hidden')).toBeTruthy();
      expect(screen.queryByText(/I guessed/)).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: likes(n) ? /Yum!/ : /Yuck!/ }));
      expect(screen.getByText(/I guessed/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    }
    expect(onWin).not.toHaveBeenCalled();
    const first = Number(screen.getByText(/I got \d of 6 right\. Help me fix my mistakes!/).textContent?.match(/I got (\d)/)?.[1]);
    expect(first).toBeLessThan(6);
    const mistakes = screen.getAllByRole('button', { name: /^Teach Bugley the / });
    expect(mistakes.length).toBe(6 - first);
    fireEvent.click(mistakes[0]!);
    if (mistakes.length > 1) fireEvent.click(screen.getAllByRole('button', { name: /^Teach Bugley the / }).find((b) => !(b as HTMLButtonElement).disabled)!);
    const now = Number(screen.getByText(/First try \d of 6/).textContent?.match(/Now (\d)/)?.[1]);
    expect(now).toBeGreaterThan(first);
    fireEvent.click(screen.getByRole('button', { name: /See my stars/ }));
    expect(onWin).toHaveBeenCalledWith(packStars(now, 6));
    expect(screen.getByText(/tiny pretend learner/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Play again/ }));
    expect(screen.getByText(/Show me 1 of 6/)).toBeTruthy();
  });
  it('lets Builders choose which examples to show, then quizzes only unseen things', () => {
    render(<TeachLab stage="scout" band="builders" random={inOrder()} onWin={() => {}} />);
    fireEvent.click(screen.getByText('Pack my lunch'));
    const shown = ['apple', 'broccoli', 'donut', 'pizza', 'banana'];
    for (const n of shown) { fireEvent.click(screen.getByRole('button', { name: `Show Bugley the ${n}` })); fireEvent.click(screen.getByRole('button', { name: likes(n) ? /Yum!/ : /Yuck!/ })); }
    expect(screen.getByText(/Bugley's try 1 of 7/)).toBeTruthy();
    const seen: string[] = [];
    for (let k = 0; k < 7; k++) {
      const name = lunch.items.find((i) => screen.queryByText(i.name))?.name ?? ''; seen.push(name);
      fireEvent.click(screen.getByRole('button', { name: likes(name) ? /Yum!/ : /Yuck!/ })); fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    }
    expect(new Set(seen).size).toBe(7);
    for (const n of shown) expect(seen).not.toContain(n);
  });
  it('gives Sprouts a short round and stops after four minutes', () => {
    vi.useFakeTimers(); const onWin = vi.fn();
    render(<TeachLab stage="scout" band="sprouts" onWin={onWin} />);
    fireEvent.click(screen.getByText('Bedtime'));
    expect(screen.getByText(/Show me 1 of 4/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(TEACH_ROUND_MS); });
    expect(screen.getByText('Clubhouse break!')).toBeTruthy();
    expect(onWin).not.toHaveBeenCalled();
    expect(TEACH_ROUND_MS).toBeLessThan(300_000);
  });
});
