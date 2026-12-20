import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MysteryManor } from './MysteryManor';
import { CLUES, MANOR_ROUND_MS, SUSPECTS, addNotebookEntry, dailyCase, fitCount, hashKey, isWin, judge, levelOpen, makeGame, makeKidCase, manorRules, manorStars, manorTakeaway, mistakeFor, readNotebook, rightCount, seeded, todayKey, unlockedCount, type CaseRecord, type Level, type ManorBand, type Tag } from '@/lib/manor-cases';

afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });
const BANDS: ManorBand[] = ['sprouts', 'explorers', 'builders'], LEVELS3: Level[] = ['rookie', 'detective', 'master'];

const fits = (id: string, tag: string) => SUSPECTS.find((s) => s.id === id)!.tags.includes(tag as never);

describe('Catch the Sneaky Robot', () => {
  it('every generated mystery has exactly one friend matching all clues', () => {
    for (const level of ['rookie', 'detective', 'master'] as Level[]) for (let seed = 1; seed < 60; seed++) {
      for (const c of makeGame(level, 4, seeded(seed))) {
        expect(c.cast.filter((s) => c.clues.every((cl) => fits(s, cl.tag)))).toEqual([c.answer]);
        expect(c.cast).toContain(c.botSays);
      }
    }
  });
  it('different rooms each game, and games differ', () => {
    const a = makeGame('rookie', 0, seeded(1)), b = makeGame('rookie', 0, seeded(2));
    expect(new Set(a.map((c) => c.question)).size).toBe(a.length);
    expect(a.map((c) => c.id).join()).not.toBe(b.map((c) => c.id).join());
  });
  it('starts with 4 friends, one more per win, up to 8; levels unlock at 2 and 4 wins', () => {
    expect(unlockedCount(0)).toBe(4); expect(unlockedCount(1)).toBe(5); expect(unlockedCount(9)).toBe(8);
    expect(levelOpen('detective', 1)).toBe(false); expect(levelOpen('detective', 2)).toBe(true);
    expect(levelOpen('master', 3)).toBe(false); expect(levelOpen('master', 4)).toBe(true);
  });
  it('detective robot names a friend that fits at least one clue when wrong', () => {
    for (let seed = 1; seed < 40; seed++) for (const c of makeGame('detective', 2, seeded(seed))) {
      if (c.botSays !== c.answer && c.mistake !== 'hunch') expect(c.clues.some((cl) => fits(c.botSays, cl.tag))).toBe(true);
    }
  });
  it('trusting a wrong robot loses; naming the real culprit wins', () => {
    const c = makeGame('rookie', 0, seeded(3)).find((x) => x.botSays !== x.answer)!;
    expect(judge(c, true).ok).toBe(false);
    expect(judge(c, false, c.answer).ok).toBe(true);
  });
  it('plays a full rookie game', () => {
    const onWin = vi.fn();
    render(<MysteryManor stage="scout" onWin={onWin} />);
    fireEvent.click(screen.getByRole('button', { name: /Rookie/ }));
    for (let n = 0; n < 4; n++) {
      for (let k = 0; k < 3; k++) fireEvent.click(screen.getByLabelText(`Clue ${k + 1}`));
      fireEvent.click(screen.getByText('✅ Robot is right'));
      fireEvent.click(screen.getByRole('button', { name: /Next mystery|See my detective stars/ }));
    }
    expect(onWin).toHaveBeenCalled();
    expect(screen.getByText('Play again')).toBeTruthy();
    expect(screen.getByTestId('manor-note').textContent).toMatch(/robot/i);
  });
  it('Case of the Day is the same all day and changes tomorrow', () => {
    const a = dailyCase('rookie', 0, '2026-11-01'), b = dailyCase('rookie', 0, '2026-11-01'), c = dailyCase('rookie', 0, '2026-11-02');
    expect(a).toEqual(b);
    expect(a.id).not.toBe(c.id);
  });
  it('kid-made mystery: clear clues let the robot solve it, vague clues make it guess', () => {
    const pool = SUSPECTS.map((s) => s.id);
    // Owl is the only one with feathers + glasses + night: robot must solve it.
    const clear = makeKidCase(0, 'owl', ['feathers', 'glasses', 'night'] as Tag[], pool, seeded(1));
    expect(clear.botSays).toBe('owl');
    expect(clear.answer).toBe('owl');
    // 'fur' alone fits many friends: the robot cannot know and must not name the culprit by logic.
    const vague = makeKidCase(0, 'owl', ['fur', 'fur', 'fur'] as Tag[], pool, seeded(1));
    expect(vague.answer).toBe('owl');
    expect(vague.lesson).toContain('more than one friend');
  });
  it('notebook keeps newest first, caps at 60, and survives bad data', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(readNotebook(storage)).toEqual([]);
    for (let n = 0; n < 70; n++) addNotebookEntry(storage, { room: `Room ${n}`, roomEmoji: '🚪', culprit: 'fox', solved: true, date: todayKey() });
    const list = readNotebook(storage);
    expect(list.length).toBe(60);
    expect(list[0]!.room).toBe('Room 69');
    store.set('bugley-manor-notebook', 'not json');
    expect(readNotebook(storage)).toEqual([]);
  });
  it('hashKey is stable and date keys are zero-padded', () => {
    expect(hashKey('manor-daily-2026-11-01')).toBe(hashKey('manor-daily-2026-11-01'));
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('Mystery Manor by age', () => {
  it('Sprouts get three short two-clue cases with at most three friends; older detectives get four three-clue cases', () => {
    expect(manorRules('sprouts')).toMatchObject({ cases: 3, clues: 2, maxCast: 3, tests: 2, percent: false });
    expect(manorRules('explorers')).toMatchObject({ cases: 4, clues: 3, tests: 2, percent: true });
    expect(manorRules('builders')).toMatchObject({ cases: 4, clues: 3, tests: 1, percent: true });
    for (const band of BANDS) for (const level of LEVELS3) for (let seed = 1; seed < 40; seed++) {
      const game = makeGame(level, 4, seeded(seed), band), R = manorRules(band);
      expect(game).toHaveLength(R.cases);
      for (const c of game) { expect(c.clues).toHaveLength(R.clues); expect(c.cast.length).toBeLessThanOrEqual(R.maxCast); expect(c.cast.filter((s) => fitCount(c, s) === c.clues.length)).toEqual([c.answer]); }
    }
  });
  it('every game has a case the robot gets right and one it gets wrong, so neither answer is always safe', () => {
    for (const band of BANDS) for (const level of LEVELS3) for (let seed = 1; seed < 40; seed++) {
      const game = makeGame(level, 4, seeded(seed), band), right = game.filter((c) => c.botSays === c.answer).length;
      expect(right).toBe(rightCount(level, game.length)); expect(right).toBeLessThan(game.length);
    }
  });
  it('the robot’s highest sureness always sits on a wrong answer, and sureness alone does not tell right from wrong', () => {
    let rightAtTop = 0, rightBelowTop = 0;
    for (const band of BANDS) for (let seed = 1; seed < 80; seed++) {
      const game = makeGame('master', 4, seeded(seed), band), top = Math.max(...game.map((c) => c.sure));
      expect(game.some((c) => c.sure === top && c.botSays !== c.answer)).toBe(true);
      expect([...game.map((c) => c.sure)].sort()).toEqual([...manorRules(band).sures].sort());
      for (const c of game) if (c.botSays === c.answer) c.sure >= 95 ? rightAtTop++ : rightBelowTop++;
    }
    expect(rightAtTop).toBeGreaterThan(0); expect(rightBelowTop).toBeGreaterThan(0);
  });
  it('wrong answers get subtler with level and age: hunches fit no clue, near misses fit all but one', () => {
    expect(mistakeFor('rookie', 'sprouts')).toBe('hunch'); expect(mistakeFor('master', 'sprouts')).toBe('one');
    expect(LEVELS3.map((l) => mistakeFor(l, 'explorers'))).toEqual(['hunch', 'one', 'near']);
    expect(LEVELS3.map((l) => mistakeFor(l, 'builders'))).toEqual(['one', 'near', 'near']);
    let near = 0;
    for (let seed = 1; seed < 60; seed++) for (const c of makeGame('master', 4, seeded(seed), 'builders')) {
      if (c.mistake === 'none') { expect(c.botSays).toBe(c.answer); continue; }
      expect(c.botSays).not.toBe(c.answer);
      if (c.mistake === 'hunch') expect(c.botWhy).toContain(SUSPECTS.find((s) => s.id === c.botSays)!.hunch);
      else { expect(fitCount(c, c.botSays)).toBeGreaterThan(0); expect(c.lesson).toContain('does not'); if (fitCount(c, c.botSays) === c.clues.length - 1) near++; }
    }
    expect(near).toBeGreaterThan(20);
  });
  it('stars and wins follow the number of cases in the game', () => {
    expect(manorStars(3, 3)).toBe(3); expect(manorStars(2, 3)).toBe(2); expect(manorStars(1, 3)).toBe(1); expect(isWin(3, 4)).toBe(true); expect(isWin(2, 4)).toBe(false);
  });
  it('the finish note quotes only the cases played', () => {
    const rec = (r: Partial<CaseRecord>): CaseRecord => ({ room: 'Kitchen', sure: 100, botRight: false, ok: true, tests: 1, trusted: false, ...r });
    expect(manorTakeaway([]).title).toBe('The case is still open.');
    const t = manorTakeaway([rec({ room: 'Attic', sure: 100 }), rec({ room: 'Pond', sure: 60, botRight: true, trusted: true })]);
    expect(t.title).toBe('Sounding sure is not the same as being right.');
    expect(t.body).toContain('In the Attic the robot said it was 100% sure, and it was wrong.'); expect(t.body).toContain('In the Pond it was 60% sure, and it was right.'); expect(t.body).toContain('tested clues in 2 of 2 cases');
    const blind = manorTakeaway([rec({ trusted: true, ok: false, tests: 0 })], false);
    expect(blind.body).toContain('Once you agreed without testing a clue'); expect(blind.body).toContain('super sure');
    expect(manorTakeaway([rec({ botRight: true, sure: 80 })]).title).toBe('The clues decide, not the robot.');
  });
});

describe('Mystery Manor screen', () => {
  const openCase = (band: ManorBand) => { render(<MysteryManor stage="scout" band={band} onWin={vi.fn()} />); fireEvent.click(screen.getByRole('button', { name: /Rookie/ })); const n = manorRules(band).clues; for (let k = 0; k < n; k++) fireEvent.click(screen.getByLabelText(`Clue ${k + 1}`)); };
  it('clues can be tested on the robot’s friend only after it speaks, and only as many times as the age allows', () => {
    render(<MysteryManor stage="scout" band="builders" onWin={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Rookie/ }));
    fireEvent.click(screen.getByLabelText('Clue 1'));
    expect(screen.queryByRole('button', { name: /^Test on/ })).toBeNull();
    fireEvent.click(screen.getByLabelText('Clue 2')); fireEvent.click(screen.getByLabelText('Clue 3'));
    expect(screen.getByTestId('manor-tests').textContent).toBe('Clue tests left: 1');
    const tests = screen.getAllByRole('button', { name: /^Test on/ }); expect(tests).toHaveLength(3);
    fireEvent.click(tests[0]!);
    expect(screen.getByTestId('manor-tests').textContent).toBe('Clue tests left: 0');
    expect(screen.queryByRole('button', { name: /^Test on/ })).toBeNull();
    expect(document.querySelectorAll('[data-tested]')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /(Fits|Does not fit) / })).toBeTruthy();
  });
  it('Sprouts see two picture clues, sureness lights instead of a number, and can test both', () => {
    openCase('sprouts');
    expect(document.querySelectorAll('[data-clue]')).toHaveLength(2);
    expect(within(screen.getByTestId('manor-robot')).getByRole('img').getAttribute('aria-label')).toMatch(/super sure|very sure|kind of sure/);
    expect(screen.getByTestId('manor-robot').textContent).not.toMatch(/\d+%/);
    for (const b of screen.getAllByRole('button', { name: /^Test on/ })) fireEvent.click(b);
    expect(document.querySelectorAll('[data-tested]')).toHaveLength(2);
  });
  it('a test stamp tells the truth about the robot’s friend', () => {
    for (let round = 0; round < 12; round++) {
      openCase('explorers');
      fireEvent.click(screen.getAllByRole('button', { name: /^Test on/ })[0]!);
      const label = document.querySelector('[data-tested]')!.getAttribute('aria-label')!;
      const [, text, verdict, name] = label.match(/^(.*)\. (Fits|Does not fit) (\w+)$/)!;
      const tag = (Object.keys(CLUES) as Tag[]).find((t) => CLUES[t].texts.includes(text!))!, friend = SUSPECTS.find((f) => f.name === name)!;
      expect(friend.tags.includes(tag)).toBe(verdict === 'Fits');
      cleanup();
    }
  });
  it('stops after four minutes with a note and a way back in or out', () => {
    vi.useFakeTimers();
    const exit = vi.fn();
    render(<MysteryManor stage="scout" band="explorers" onExit={exit} onWin={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Rookie/ }));
    act(() => { vi.advanceTimersByTime(MANOR_ROUND_MS - 2000); });
    expect(screen.queryByTestId('manor-timeup')).toBeNull();
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.getByTestId('manor-timeup')).toBeTruthy();
    expect(screen.queryByLabelText('Clue 1')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /All games/ })); expect(exit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Open the manor again' }));
    expect(screen.getByRole('button', { name: /Rookie/ })).toBeTruthy();
  });
});

describe('Mystery Manor friends shelf', () => {
  it('keeps friends that are not unlocked yet hidden, so meeting them stays a surprise', () => {
    localStorage.clear();
    const { container } = render(<MysteryManor stage="scout" band="explorers" onWin={() => {}} />);
    const shelf = [...container.querySelectorAll('[title]')];
    expect(shelf.filter((e) => e.getAttribute('title') === 'Locked').length).toBe(4);
    for (const e of shelf.filter((x) => x.getAttribute('title') === 'Locked')) { expect(e.querySelector('[data-piece]')).toBeNull(); expect(e.textContent).toBe('❔'); }
    expect(shelf.filter((e) => e.getAttribute('title') !== 'Locked').every((e) => e.querySelector('[data-piece]'))).toBe(true);
  });
});
