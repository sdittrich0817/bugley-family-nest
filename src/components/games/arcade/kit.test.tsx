import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GameFinish } from './kit';
import { Piece, hasPiece, pieceKey } from './pieces';
import { SCENES } from '@/lib/pack-teach';
import { THINGS as GUESS_THINGS } from '@/lib/guess-garden';
import { THINGS as OCEAN_THINGS } from '@/lib/ocean-quest';
import { CLUES, SUSPECTS } from '@/lib/manor-cases';
afterEach(cleanup);

describe('drawn game pieces', () => {
  it('has a drawing for every thing the child sorts, guesses, steers past or tests as a clue', () => {
    const names = [...SCENES.flatMap((s) => s.items.map((i) => i.name)), ...GUESS_THINGS.map((t) => t.name), ...OCEAN_THINGS.map((t) => t.name), ...SUSPECTS.map((s) => s.id), ...Object.keys(CLUES)];
    expect(names.filter((n) => !hasPiece(n))).toEqual([]);
  });
  it('keeps look-alike names apart and falls back to the given picture when there is no drawing', () => {
    expect(pieceKey('bat')).toBe('bat'); expect(pieceKey('bat-animal')).toBe('bat-animal'); expect(pieceKey('fur')).not.toBe(pieceKey('orange'));
    const { container } = render(<><Piece name="apple" label="apple" /><Piece name="no such thing" fallback="🎈" /><Piece name="gem" /></>);
    expect(screen.getByRole('img', { name: 'apple' }).getAttribute('data-piece')).toBe('apple');
    expect(container.textContent).toContain('🎈');
    expect(container.querySelector('[data-piece="gem"]')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('shared finish screen', () => {
  const note = { title: 'Bugley only knows what you showed him.', body: 'He copies things that look alike. A second sentence with more detail. A third sentence nobody needs at five.' };
  it('shows the result, the note from the round, the honest AI label and working choices', () => {
    const again = vi.fn(), exit = vi.fn();
    render(<GameFinish stage="scout" title="All packed!" stars={2} stats={['First try 1 of 4']} note={note} kind="A tiny pretend learner." actions={[{ label: 'Play again', onClick: again, primary: true }, { label: 'All games', onClick: exit }]} />);
    expect(screen.getByRole('heading', { name: 'All packed!' })).toBeTruthy();
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeTruthy();
    expect(screen.getByText('First try 1 of 4')).toBeTruthy();
    expect(screen.getByText('Pretend AI')).toBeTruthy();
    expect(screen.getByTestId('game-note').textContent).toContain('A third sentence');
    fireEvent.click(screen.getByRole('button', { name: 'Play again' })); fireEvent.click(screen.getByRole('button', { name: 'All games' }));
    expect(again).toHaveBeenCalledTimes(1); expect(exit).toHaveBeenCalledTimes(1);
  });
  it('gives the youngest players the whole note with a button to hear it, and labels real AI or no AI plainly', () => {
    const { unmount } = render(<GameFinish stage="grub" title="Done" note={note} brief real kind="A real AI helper looked." actions={[]} />);
    expect(screen.getByTestId('game-note').textContent).toContain('A third sentence');
    expect(screen.getByRole('button', { name: 'Hear it' })).toBeTruthy();
    expect(screen.getByText('Real AI')).toBeTruthy(); expect(screen.queryByRole('img', { name: /stars/ })).toBeNull();
    unmount();
    render(<GameFinish stage="grub" title="Done" kindLabel="Not AI" kind="The rocket follows rules." actions={[]} />);
    expect(screen.getByText('Not AI')).toBeTruthy(); expect(screen.queryByText('Pretend AI')).toBeNull(); expect(screen.queryByRole('button', { name: 'Hear it' })).toBeNull();
  });
});
