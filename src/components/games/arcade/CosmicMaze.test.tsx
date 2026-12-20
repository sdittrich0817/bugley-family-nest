import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CosmicMaze } from './CosmicMaze';
import { MAZE_ROUND_MS, mazeLevels, mazeRules, runLevel } from '@/lib/maze-rules';

vi.mock('@/components/studio/Sidekick', () => ({ speak: vi.fn() }));
vi.mock('@/lib/scroll', () => ({ useScrollTopOn: () => {} }));
const KID = 'maze-test-child';
afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });
/** Opens the game with some worlds already unlocked on this device (made-up child, nothing else stored). */
function open(band: 'sprouts' | 'explorers' | 'builders', unlocked = 0, onExit = vi.fn()) {
  localStorage.setItem(`bugley-arcade:${KID}`, JSON.stringify({ level: { cosmic_maze: unlocked } }));
  vi.useFakeTimers();
  render(<CosmicMaze childId={KID} band={band} stage="scout" onExit={onExit} />);
  return onExit;
}
const world = (n: number) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${n}`) }));
const add = (title: RegExp) => fireEvent.click(screen.getByRole('button', { name: title }));
/** Lets a run play out: one timer per step. */
const fly = (band: 'sprouts' | 'explorers' | 'builders', steps: number) => { for (let i = 0; i <= steps; i++) act(() => { vi.advanceTimersByTime(mazeRules(band).stepMs + 5); }); };
const go = () => fireEvent.click(screen.getByRole('button', { name: /^Go/ }));

describe('Cosmic Maze: Sprouts picture on-ramp', () => {
  it('offers three picture rules, no “otherwise”, no reordering, no stepping and no race', () => {
    open('sprouts', 2); world(3);
    expect(screen.getAllByRole('button', { name: /^Add rule:/ })).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Otherwise/ })).toBeNull();
    add(/Path ahead/);
    expect(screen.queryByRole('button', { name: /Move rule/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Step' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Add rule:/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Worlds' }));
    expect(screen.queryByText('Race Bugley')).toBeNull();
  });
  it('a rocket that stops shows what it saw and lights up the picture that fits; adding it reaches the portal', () => {
    open('sprouts', 1); world(2); add(/Path ahead/); go();
    const bend = mazeLevels('sprouts')[1]!;
    fly('sprouts', runLevel(bend, [bend.reference[0]!]).steps.length);
    expect(screen.getByTestId('maze-stop')).toBeTruthy();
    expect(screen.getByTestId('maze-saw').getAttribute('aria-label')).toBe('At the stop the rocket saw: wall ahead, path on the right, wall on the left.');
    expect(screen.getByTestId('maze-thought').textContent).toBe('No picture fits here!');
    expect(screen.getByRole('button', { name: /Add rule: Path right/ }).className).toContain('maze-suggest');
    expect(screen.getByRole('button', { name: /Add rule: Path left/ }).className).not.toContain('maze-suggest');
    add(/Path right/); go(); fly('sprouts', runLevel(bend, bend.reference).steps.length);
    expect(within(screen.getByTestId('maze-result')).getByText('Portal reached!')).toBeTruthy();
    expect(screen.queryByTestId('maze-stop')).toBeNull();
    expect(JSON.parse(localStorage.getItem(`bugley-arcade:${KID}`)!).level.cosmic_maze).toBe(2);
  });
});

describe('Cosmic Maze: Explorers and Builders debugging', () => {
  it('Step moves one square at a time and marks which rules were skipped, fired and never read', () => {
    open('explorers', 2); world(3);
    add(/Path left/); add(/Path ahead/); add(/Path right/);
    fireEvent.click(screen.getByRole('button', { name: 'Step' }));
    const marks = () => [...document.querySelectorAll('[data-mark]')].map((e) => e.getAttribute('data-mark'));
    expect(marks()).toEqual(['skip', 'fire', 'unread']);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByTestId('maze-result')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Step' }));
    expect(marks()).toEqual(['skip', 'skip', 'fire']);
  });
  it('a rule that turns the wrong way is named when the rocket bonks', () => {
    open('explorers', 1); world(2); add(/Path ahead/); add(/Path right/);
    fireEvent.click(screen.getByRole('button', { name: '⤺ Left' })); go(); fly('explorers', 6);
    expect(screen.getByTestId('maze-thought').textContent).toContain('Rule 2 fit');
    expect(within(screen.getByTestId('maze-result')).getByText('Bonk! That way is a wall.')).toBeTruthy();
  });
  it('a second, different set of rules for the same world is listed as another way with its own steps', () => {
    open('explorers', 4); world(5);
    for (const t of [/Path right/, /Path ahead/, /Path left/, /Otherwise/]) add(t);
    const level = mazeLevels('explorers')[4]!;
    go(); fly('explorers', runLevel(level, level.reference).steps.length);
    expect(screen.getByTestId('maze-ways').querySelectorAll('li')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Try another way' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move rule 3 up' })); fireEvent.click(screen.getByRole('button', { name: 'Move rule 2 up' })); fireEvent.click(screen.getByRole('button', { name: 'Move rule 3 up' }));
    go(); fly('explorers', 60);
    const ways = [...screen.getByTestId('maze-ways').querySelectorAll('li')].map((li) => li.textContent);
    expect(ways).toHaveLength(2); expect(ways[0]).not.toBe(ways[1]?.replace('Way 2', 'Way 1'));
    expect(within(screen.getByTestId('maze-result')).getByText('You have found 2 different ways for this world.')).toBeTruthy();
  });
  it('Builders see the fuel gauge run down and an out-of-fuel explanation', () => {
    open('builders', 5); world(5);
    for (const t of [/Path right/, /Path ahead/, /Path left/, /Otherwise/]) add(t);
    const level = mazeLevels('builders')[4]!;
    expect(screen.getByTestId('maze-fuel').textContent).toBe(`⛽ ${level.fuel}`);
    go(); fly('builders', level.fuel! + 2);
    expect(screen.getByTestId('maze-fuel').textContent).toBe('⛽ 0');
    expect(screen.getByTestId('maze-thought').textContent).toContain('Out of fuel');
  });
});

describe('Cosmic Maze: four-minute visit', () => {
  it('counts from the first world, stops play at four minutes and reports only what happened', () => {
    const exit = open('explorers', 0);
    act(() => { vi.advanceTimersByTime(MAZE_ROUND_MS + 5000); });
    expect(screen.queryByTestId('maze-over')).toBeNull();
    world(1); add(/Path ahead/); go(); fly('explorers', 5);
    expect(within(screen.getByTestId('maze-result')).getByText('Portal reached!')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(MAZE_ROUND_MS); });
    const over = screen.getByTestId('maze-over');
    expect(over.textContent).toContain('Portal reached!'); expect(over.textContent).not.toContain('debugging');
    expect(screen.queryByRole('button', { name: /^Go/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'All games' })); expect(exit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Fly again' }));
    expect(screen.getByRole('button', { name: /^2/ })).toBeTruthy();
    act(() => { vi.advanceTimersByTime(MAZE_ROUND_MS + 5000); });
    expect(screen.queryByTestId('maze-over')).toBeNull();
  });
  it('a visit with a failed run then a fix says so', () => {
    open('sprouts', 1); world(2); add(/Path ahead/); go(); fly('sprouts', 5);
    add(/Path right/); go(); fly('sprouts', 8);
    act(() => { vi.advanceTimersByTime(MAZE_ROUND_MS); });
    expect(screen.getByTestId('maze-over').textContent).toContain('Once your rules stopped short, you changed them, and then they worked.');
  });
});
