// Arcade catalog and private per-child progress. Game definitions are data so
// Part 2 ("Make it yours") can clone a configuration instead of rewriting a game.
import type { PlayKey } from './play';

export type ArcadeCategory = 'action' | 'puzzles' | 'creativity' | 'explore' | 'ai';
export const ARCADE_CATEGORIES: { key: ArcadeCategory; label: string }[] = [
  { key: 'action', label: 'Adventure & Action' },
  { key: 'puzzles', label: 'Puzzles & Brain Games' },
  { key: 'creativity', label: 'Creativity & Imagination' },
  { key: 'explore', label: 'Exploration & Discovery' },
  { key: 'ai', label: 'AI Learning' },
];

export type ArcadeId = PlayKey | 'cosmic_maze' | 'creature_lab_v2' | 'ocean_quest' | 'dragon_catch' | 'memory_meadow';
export type ArcadeGame = { id: ArcadeId; name: string; line: string; categories: ArcadeCategory[]; engine: 'play' | 'maze' | 'creatures' | 'manor' | 'guesses' | 'ocean' | 'dragon' | 'memory'; controls: string };

export const ARCADE_GAMES: ArcadeGame[] = [
  { id: 'memory_meadow', name: 'Memory Meadow', line: 'Find the bug twins among look-alikes. Prove Bugley wrong and teach him which details matter!', categories: ['puzzles', 'ai'], engine: 'memory', controls: 'Flip leaves to find identical bugs' },
  { id: 'ocean_quest', name: 'Ocean Quest', line: 'Dive into dark water. Trust Bugley’s sonar, or shine your light to check?', categories: ['action', 'ai'], engine: 'ocean', controls: 'Tap the sea or ↑ ↓ to steer; L or Space for your light' },
  { id: 'dragon_catch', name: 'Dragon Catch', line: 'Fly through Dragon Valley. Is it REALLY a dragon? Catch the camera’s mistakes!', categories: ['action', 'explore', 'ai'], engine: 'dragon', controls: '↑ ↓ to fly, Space to snap a photo' },
  { id: 'creature_lab_v2', name: 'Creature Lab', line: 'Teach Bugley your picks, test him, then fix his mistakes!', categories: ['creativity', 'explore'], engine: 'creatures', controls: 'Tap to choose' },
  { id: 'cosmic_maze', name: 'Cosmic Maze', line: 'Give your rocket rules, watch where they go wrong, and fix them!', categories: ['puzzles', 'explore'], engine: 'maze', controls: 'Tap rule pictures, then Go. Tab and Enter work too' },
  { id: 'mystery_manor', name: 'Mystery Manor', line: 'A know-it-all robot sounds so sure. Test the clues before you believe it!', categories: ['ai', 'puzzles'], engine: 'manor', controls: 'Tap clues to look, tap again to test, then decide' },
  { id: 'bugley_guesses', name: 'Bugley Guesses', line: 'Keep a secret from Bugley, then swap and be the clue detective!', categories: ['ai'], engine: 'guesses', controls: 'Answer clues, then pick your own' },
  { id: 'doodle_duel', name: 'Doodle Duel', line: 'New secret words every round. Can a real AI helper guess your drawing?', categories: ['ai', 'creativity'], engine: 'play', controls: 'Draw with finger or mouse' },
  { id: 'story_blanks', name: 'Silly Story Blanks', line: 'New sentences every round. Keep Bugley’s likely word, or surprise him!', categories: ['ai', 'creativity'], engine: 'play', controls: 'Tap or type' },
];
export const FEATURED: ArcadeId = 'dragon_catch';

// ---------- private, per-child, on-device progress ----------
type Progress = { recent: ArcadeId[]; plays: Partial<Record<ArcadeId, number>>; best: Partial<Record<ArcadeId, number>>; level: Partial<Record<ArcadeId, number>>; found: string[] };
const empty = (): Progress => ({ recent: [], plays: {}, best: {}, level: {}, found: [] });
const key = (childId: string) => `bugley-arcade:${childId}`;
export function readProgress(childId: string): Progress {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(key(childId)) ?? '{}') }; } catch { return empty(); }
}
function write(childId: string, p: Progress) { try { localStorage.setItem(key(childId), JSON.stringify(p)); } catch { /* storage full or blocked */ } }
export function markPlayed(p: Progress, id: ArcadeId): Progress { return { ...p, plays: { ...p.plays, [id]: (p.plays[id] ?? 0) + 1 }, recent: [id, ...p.recent.filter((r) => r !== id)].slice(0, 4) }; }
/** Most-played first, then most recent; only games still in the catalog. */
export function favoriteGames(p: Progress, n = 3): ArcadeId[] {
  const ids = [...new Set([...p.recent, ...(Object.keys(p.plays) as ArcadeId[])])].filter((id) => ARCADE_GAMES.some((g) => g.id === id));
  return ids.sort((a, b) => (p.plays[b] ?? 0) - (p.plays[a] ?? 0) || p.recent.indexOf(a) - p.recent.indexOf(b)).slice(0, n);
}
/** PLAY games are server-graded and can award capped bonus Glow. */
export const earnsGlow = (g: ArcadeGame) => g.engine === 'play';
export function recordBest(p: Progress, id: ArcadeId, score: number): Progress { return (p.best[id] ?? -1) >= score ? p : { ...p, best: { ...p.best, [id]: score } }; }
export function unlockLevel(p: Progress, id: ArcadeId, level: number): Progress { return (p.level[id] ?? 0) >= level ? p : { ...p, level: { ...p.level, [id]: level } }; }
export function addFound(p: Progress, name: string): Progress { return p.found.includes(name) ? p : { ...p, found: [...p.found, name] }; }
export function updateProgress(childId: string, fn: (p: Progress) => Progress) { const next = fn(readProgress(childId)); write(childId, next); return next; }
