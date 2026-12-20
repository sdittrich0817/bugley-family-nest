import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OceanQuest } from './OceanQuest';
import { DIVES, oceanRules, seeded } from '@/lib/ocean-quest';
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const hiddenThing = () => screen.queryByRole('img', { name: 'Something hidden in the dark water' });
// React starts each new thing after the previous one settles, so step through them one at a time.
const finish = (band: string, dive = DIVES[1]!) => { const r = oceanRules(band, dive); for (let k = 0; k < r.items + 2; k++) act(() => { vi.advanceTimersByTime(r.ms + 200); }); };
describe('Ocean Quest', () => {
  it('hides what is coming in murky water until the child spends a light', () => {
    const exit = vi.fn(), win = vi.fn();
    render(<OceanQuest stage="scout" band="explorers" random={seeded(3)} onExit={exit} onWin={win} />);
    fireEvent.click(screen.getByRole('button', { name: /Kelp Forest/ }));
    act(() => { vi.advanceTimersByTime(600); });
    expect(hiddenThing()).toBeTruthy();
    expect(screen.getByLabelText('3 lights left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Shine my light · 3 left/ }));
    expect(hiddenThing()).toBeNull();
    expect(screen.getByText(/Your light shows a/)).toBeTruthy();
    expect(screen.getByLabelText('2 lights left')).toBeTruthy();
    // One light per thing: the button waits for the next one.
    expect((screen.getByRole('button', { name: /Shine my light · 2 left/ }) as HTMLButtonElement).disabled).toBe(true);
    finish('explorers');
    expect(screen.getByText(/Dive complete!|Out of hearts!/)).toBeTruthy();
    expect(screen.getByText(/1 of 3 lights used/)).toBeTruthy();
    expect(screen.getByText(/pretend guessing machine/)).toBeTruthy();
    expect(win).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Dive again' }));
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.getByLabelText('3 lights left')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'l' });
    expect(screen.getByLabelText('2 lights left')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'l' });
    expect(screen.getByLabelText('2 lights left')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(oceanRules('explorers', DIVES[1]!).ms + 200); });
    // Space is the light even when the Up button was tapped last.
    const up = screen.getByRole('button', { name: 'Up' }); up.focus(); fireEvent.keyDown(up, { key: ' ' });
    expect(screen.getByLabelText('1 lights left')).toBeTruthy();
    finish('explorers');
    fireEvent.click(screen.getByRole('button', { name: 'All games' }));
    expect(exit).toHaveBeenCalledOnce();
  });
  it('shows everything in clear water and offers no light', () => {
    render(<OceanQuest stage="scout" band="explorers" random={seeded(5)} onExit={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Sunny Shallows/ }));
    act(() => { vi.advanceTimersByTime(600); });
    expect(hiddenThing()).toBeNull();
    expect(screen.queryByRole('button', { name: /light/i })).toBeNull();
    fireEvent.keyDown(window, { key: 'ArrowUp' }); fireEvent.keyDown(window, { key: 'ArrowDown' });
    finish('explorers', DIVES[0]!);
    expect(screen.getByText('Clear water, sure sonar.')).toBeTruthy();
  });
  it('gives Sprouts words and more light, Builders bare numbers and less', () => {
    render(<OceanQuest stage="scout" band="sprouts" random={seeded(9)} onExit={() => {}} />);
    expect(screen.getByRole('button', { name: /Midnight Deep/ }).textContent).toContain('5 lights');
    fireEvent.click(screen.getByRole('button', { name: /Midnight Deep/ }));
    act(() => { vi.advanceTimersByTime(1200); });
    expect(screen.getByText(/· (Sure!|Not sure)/)).toBeTruthy();
    expect(screen.queryByText(/\d+%/)).toBeNull();
    cleanup();
    render(<OceanQuest stage="scout" band="builders" random={seeded(9)} onExit={() => {}} />);
    expect(screen.getByRole('button', { name: /Midnight Deep/ }).textContent).toContain('2 lights');
    fireEvent.click(screen.getByRole('button', { name: /Midnight Deep/ }));
    act(() => { vi.advanceTimersByTime(1200); });
    expect(screen.getByText(/· \d+%$/)).toBeTruthy();
    expect(screen.queryByText(/🤔/)).toBeNull();
  });
});
