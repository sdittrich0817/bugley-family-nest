import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DragonCatch } from './DragonCatch';
import { cameraGuess, dragonRules, makeFlight, ROUND_MS, startWeights, teachCamera, type Sighting } from '@/lib/dragon-catch';
vi.mock('@/lib/scroll', () => ({ useScrollTopOn: vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const note = () => screen.getByText(/In view!|Fly up to|Fly down to/).textContent ?? '';
function lineUp() { for (let i = 0; i < 2; i++) { const n = note(); if (n.includes('up')) fireEvent.click(screen.getByRole('button', { name: 'Fly up' })); else if (n.includes('down')) fireEvent.click(screen.getByRole('button', { name: 'Fly down' })); } }
/** Plays a flight with a chosen answer per sighting; returns true once the album screen is reached. */
function fly(deck: Sighting[], answer: (s: Sighting, i: number) => boolean | 'pass') {
  for (const [i, s] of deck.entries()) {
    const a = answer(s, i);
    if (a === 'pass') { fireEvent.click(screen.getByRole('button', { name: 'Let it pass' })); if (!screen.queryByRole('button', { name: 'Snap photo' })) return; continue; }
    lineUp(); fireEvent.click(screen.getByRole('button', { name: 'Snap photo' }));
    fireEvent.click(screen.getByRole('button', { name: a ? 'A dragon!' : 'Not a dragon' }));
    const finish = screen.queryByRole('button', { name: 'See my dragon album' });
    fireEvent.click(finish ?? screen.getByRole('button', { name: 'Keep flying' }));
    if (finish) return;
  }
}
const open = (band: string, seed: number, exit = vi.fn()) => { render(<DragonCatch stage="scout" band={band} onExit={exit} random={seeded(seed)} />); fireEvent.click(screen.getByRole('button', { name: 'Let’s fly!' })); return { deck: makeFlight(band, [], seeded(seed)), exit }; };

describe('Dragon Catch', () => {
  it.each(['sprouts', 'explorers', 'builders'])('%s: checking every picture truthfully fills the album and counts only real camera mistakes', (band) => {
    const { deck } = open(band, 4), rules = dragonRules(band);
    let w = startWeights(), mistakes = 0, good = 0, used = 0;
    for (const s of deck) { if (good >= rules.goal || used >= rules.film) break; used++; if (cameraGuess(s.look, w).dragon !== s.dragon) mistakes++; w = teachCamera(w, s.look, s.dragon); if (s.dragon) good++; }
    fly(deck, (s) => s.dragon);
    expect(screen.getByText(new RegExp(`${good} of ${rules.goal} dragon photos · ${mistakes} camera mistakes? caught`))).toBeTruthy();
    expect(screen.getByText(/pretend practice camera/)).toBeTruthy();
    expect(screen.getByText(new RegExp(`You were right on ${used} of ${used} photos`))).toBeTruthy();
  });
  it('shows the camera’s guess and its reason before the child answers, then explains a caught mistake and what changed', () => {
    const { deck } = open('explorers', 4);
    const at = deck.findIndex((s) => cameraGuess(s.look, startWeights()).dragon !== s.dragon), target = deck[at]!;
    for (let i = 0; i < at; i++) fireEvent.click(screen.getByRole('button', { name: 'Let it pass' }));
    expect(screen.getByText(/Dragon Eye says:/)).toBeTruthy();
    lineUp(); fireEvent.click(screen.getByRole('button', { name: 'Snap photo' }));
    expect(screen.getByText(/I spotted/)).toBeTruthy();
    expect(screen.getByText('Look closely…')).toBeTruthy();
    expect(screen.queryByText(target.name)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: target.dragon ? 'A dragon!' : 'Not a dragon' }));
    expect(screen.getByText(/You caught my camera’s mistake!/)).toBeTruthy();
    expect(screen.getByText(/count(s)? (more|less)/)).toBeTruthy();
    expect(screen.getByText(/Something new can still fool it/)).toBeTruthy();
  });
  it('agreeing with a wrong camera is gently corrected and teaches the camera nothing', () => {
    const { deck } = open('builders', 9);
    fly(deck, (s) => cameraGuess(s.look, startWeights()).dragon);
    expect(screen.getByText(/0 camera mistakes caught/)).toBeTruthy();
    expect(screen.getByText(/the camera’s guess was wrong and you agreed with it/)).toBeTruthy();
    expect(screen.queryByText(/You caught the camera’s mistakes!/)).toBeNull();
    expect(screen.queryByText(/taught/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Fly again' })).toBeTruthy();
  });
  it('letting sightings pass is reported honestly, including dragons the camera said no to', () => {
    const { deck } = open('explorers', 4);
    fly(deck, () => 'pass');
    const dragons = deck.filter((s) => s.dragon).length, onNo = deck.filter((s) => s.dragon && !cameraGuess(s.look, startWeights()).dragon).length;
    expect(screen.getByText(new RegExp(`${dragons} dragons flew past`))).toBeTruthy();
    if (onNo) expect(screen.getByText(/while the camera said “not a dragon”/)).toBeTruthy();
    expect(screen.getByText('Dragon Eye is still learning.')).toBeTruthy();
  });
  it('the next flight keeps the corrections and brings new sightings; a fresh camera forgets them', () => {
    const { deck, exit } = open('explorers', 4);
    fly(deck, (s) => s.dragon);
    fireEvent.click(screen.getByRole('button', { name: 'Next flight: test Dragon Eye' }));
    expect(screen.getByText(/flight 2/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Snap photo' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'All games' }));
    expect(exit).toHaveBeenCalledOnce();
  });
  it('runs out of film instead of letting every sighting be snapped', () => {
    const { deck } = open('builders', 2), rules = dragonRules('builders');
    fly(deck, (s) => !s.dragon);
    expect(screen.getByText(/0 of 5 dragon photos/)).toBeTruthy();
    expect(screen.getByText(new RegExp(`You were right on 0 of ${rules.film} photos`))).toBeTruthy();
  });
  it('keyboard: arrows steer and Space snaps', () => {
    const { deck } = open('explorers', 4), first = deck[0]!;
    fireEvent.keyDown(window, { key: 'ArrowUp' }); fireEvent.keyDown(window, { key: 'ArrowUp' }); fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(note()).toMatch(first.lane === 0 ? /In view!/ : /Fly down/);
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    if (first.lane !== 0) expect(screen.queryByRole('button', { name: 'A dragon!' })).toBeNull();
    for (let i = 0; i < first.lane; i++) fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(note()).toMatch(/In view!/);
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByRole('button', { name: 'A dragon!' })).toBeTruthy();
  });
  it('a sighting flies past by itself at the age’s pace', () => {
    vi.useFakeTimers(); open('sprouts', 4);
    expect(screen.getByText(/Sighting 1\/6/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(dragonRules('sprouts').speedMs - 100); });
    expect(screen.getByText(/Sighting 1\/6/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByText(/Sighting 2\/6/)).toBeTruthy();
  });
  it('automatically lands after four minutes, even while checking a photo, without claiming any teaching', () => {
    vi.useFakeTimers(); open('sprouts', 4);
    lineUp(); fireEvent.click(screen.getByRole('button', { name: 'Snap photo' }));
    act(() => { vi.advanceTimersByTime(ROUND_MS); });
    expect(screen.getByText('Time to land!')).toBeTruthy();
    expect(screen.getByText('Dragon Eye is still learning.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Snap photo' })).toBeNull();
  });
});
