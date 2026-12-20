import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryMeadow } from './MemoryMeadow';
import { MEADOW_ROUND_MS } from '@/lib/memory-meadow';
vi.mock('@/lib/scroll', () => ({ useScrollTopOn: vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
/** Reads the face-up board during the peek: bug name → its two leaf numbers. */
function peekPairs() {
  const map = new Map<string, number[]>();
  for (const b of screen.getAllByRole('button', { name: /, leaf \d+/ })) { const m = b.getAttribute('aria-label')?.match(/^(.*), leaf (\d+)/); if (m?.[1]) map.set(m[1], [...(map.get(m[1]) ?? []), Number(m[2])]); }
  return [...map.entries()];
}
const flipLeaf = (n: number) => fireEvent.click(screen.getByRole('button', { name: `Flip leaf ${n}` }));
function playAll(band: string, seed: number) {
  const exit = vi.fn(); render(<MemoryMeadow stage="scout" band={band} onExit={exit} random={seeded(seed)} />);
  fireEvent.click(screen.getByRole('button', { name: 'Let’s find twins!' }));
  const pairs = peekPairs();
  fireEvent.click(screen.getByRole('button', { name: 'Hide the bugs — I’m ready!' }));
  for (const [n, [, leaves]] of pairs.entries()) {
    flipLeaf(leaves[0]!);
    expect(screen.queryByText('Bugley’s guess')).toBeNull();
    expect(screen.getByText(/I picked a leaf in secret/)).toBeTruthy();
    flipLeaf(leaves[1]!);
    fireEvent.click(screen.getByRole('button', { name: n === pairs.length - 1 ? 'See my meadow' : 'Keep finding twins' }));
  }
  return { exit, pairs };
}
describe('Memory Meadow rounds', () => {
  it.each([['sprouts', 3], ['explorers', 4], ['builders', 6]] as const)('%s play %i genuine pairs with Bugley’s guess hidden until the twin is found', (band, count) => {
    const { pairs } = playAll(band, 11);
    expect(pairs).toHaveLength(count);
    for (const [, leaves] of pairs) expect(leaves).toHaveLength(2);
    expect(screen.getByText(new RegExp(`${count} pairs found`))).toBeTruthy();
    expect(screen.getByText(/tiny practice learner/)).toBeTruthy();
  });
  it('Sprouts never see sizes; older children do', () => {
    render(<MemoryMeadow stage="scout" band="sprouts" onExit={() => {}} random={seeded(3)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Let’s find twins!' }));
    expect(peekPairs().some(([name]) => /Big|Small/.test(name))).toBe(false);
    cleanup();
    render(<MemoryMeadow stage="scout" band="explorers" onExit={() => {}} random={seeded(3)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Let’s find twins!' }));
    expect(peekPairs().some(([name]) => /^Small/.test(name))).toBe(true);
  });
  it('a wrong pair is explained by the details that differ, and teaches Bugley nothing', () => {
    render(<MemoryMeadow stage="scout" band="explorers" onExit={() => {}} random={seeded(5)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Let’s find twins!' }));
    const pairs = peekPairs();
    fireEvent.click(screen.getByRole('button', { name: 'Hide the bugs — I’m ready!' }));
    flipLeaf(pairs[0]![1][0]!); flipLeaf(pairs[1]![1][0]!);
    expect(screen.getByText(/Not twins!.*Check the (kind of bug|color|size)/)).toBeTruthy();
    expect(screen.queryByLabelText('What Bugley learned from you')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Look again' }));
    expect(screen.getByText(/0\/4 pairs/)).toBeTruthy();
  });
  it('some seed shows Bugley proved wrong, taught one detail, and the lesson written in his notebook and on the finish screen', () => {
    let seen = false;
    for (let seed = 1; seed <= 12 && !seen; seed++) {
      playAll('explorers', seed);
      const caught = Number(screen.getByText(/pairs found/).textContent?.match(/(\d+) Bugley/)?.[1]);
      if (caught > 0) {
        seen = true;
        expect(screen.getByText('Small details make a big difference.')).toBeTruthy();
        expect(screen.getByText(/Your pairs taught me this: .* bugs: also look at (kind of bug|size)/)).toBeTruthy();
        expect(screen.getByRole('button', { name: 'New meadow: test Bugley again' })).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'New meadow: test Bugley again' }));
        expect(screen.getByLabelText('What Bugley learned from you')).toBeTruthy();
        expect(screen.getByText(/meadow 2/)).toBeTruthy();
      } else expect(screen.queryByText(/taught/)).toBeNull();
      cleanup();
    }
    expect(seen).toBe(true);
  });
  it('a new meadow deals different bugs, and “Bugley forgets” clears his notebook', () => {
    const boards = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      render(<MemoryMeadow stage="scout" band="builders" onExit={() => {}} random={seeded(seed)} />);
      fireEvent.click(screen.getByRole('button', { name: 'Let’s find twins!' }));
      boards.add(peekPairs().map(([n]) => n).sort().join('|')); cleanup();
    }
    expect(boards.size).toBeGreaterThan(3);
    for (let seed = 1; seed <= 12; seed++) {
      playAll('builders', seed);
      const forget = screen.queryByRole('button', { name: 'New meadow, Bugley forgets' });
      if (forget) { fireEvent.click(forget); expect(screen.queryByLabelText('What Bugley learned from you')).toBeNull(); expect(screen.getByText('Take a good look…')).toBeTruthy(); cleanup(); return; }
      cleanup();
    }
    throw new Error('no seed produced a lesson');
  });
  it('replays and exits directly', () => {
    const { exit } = playAll('sprouts', 2);
    fireEvent.click(screen.getAllByRole('button', { name: /^New meadow/ })[0]!);
    expect(screen.getByText('Take a good look…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'All games' }));
    expect(exit).toHaveBeenCalledOnce();
  });
  it('automatically ends after four minutes, including peek time, without claiming any teaching', () => {
    vi.useFakeTimers(); render(<MemoryMeadow stage="scout" band="explorers" onExit={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Let’s find twins!' }));
    act(() => { vi.advanceTimersByTime(MEADOW_ROUND_MS); });
    expect(screen.getByText('A little meadow break!')).toBeTruthy();
    expect(screen.getByText('Twins can be tricky!')).toBeTruthy();
    expect(screen.queryByText(/taught/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hide the bugs — I’m ready!' })).toBeNull();
  });
});
