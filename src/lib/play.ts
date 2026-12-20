import type { Band } from './games';
import type { DashConfig, GuessState, PublicCase } from './play-extra';
import { doodleEmoji, savedDoodleWords } from './doodle-words';
export const PLAY_KEYS = ['creature_lab', 'story_blanks', 'doodle_duel', 'bugley_guesses', 'mystery_manor', 'glow_dash'] as const;
export type PlayKey = typeof PLAY_KEYS[number];
export const PLAY_GAMES = {
  creature_lab: { name: 'Creature Lab', line: 'Mix two things. Hatch a crazy creature!', pitch: 'Pick two things and let’s hatch a wonderfully weird creature!', secret: 'AI mixes ideas it’s seen before, just like your lab!' },
  story_blanks: { name: 'Silly Story Blanks', line: 'New sentences every round. Keep Bugley’s likely word, or surprise him!', pitch: 'I’ll guess the next word. Keep it or surprise me with your own!', secret: 'My word counter here is a tiny practice model. Real story AI also guesses likely words from patterns, on a much bigger scale. A likely word isn’t always the best idea. You decide what happens in your story!' },
  doodle_duel: { name: 'Doodle Duel', line: 'New secret words every round. Can a real AI helper guess your drawing?', pitch: 'Draw the secret word and see if I can guess it!', secret: 'Doodle Duel uses a real AI helper to look at drawings. It matches shapes to things it has seen before, and it can still guess wrong!' },
  bugley_guesses: { name:'Bugley Guesses',line:'Think of anything. Bugley will read your mind!',pitch:'Think of an animal, food, or object. I’ll ask questions, then we’ll swap!',secret:'Each answer helped me narrow it down. AI does that too!' },
  mystery_manor: { name:'Mystery Manor',line:'One friend is a sneaky robot. Can you catch it?',pitch:'Explore three rooms and find the clue that doesn’t add up!',secret:'Not everything that sounds true is true. Always check the clues!' },
  glow_dash: { name:'Glow Dash',line:'Teach Bugley when to jump. Test its brain on a glowing dash!',pitch:'Show me when to jump and when to wait. Then watch me use your examples — or take the wheel!',secret:'AI learns from examples. My little brain compares the obstacle distance and whether I’m in the air with the examples you checked. Good examples help me choose a jump, but they don’t guarantee every new situation will go right!' },
} as const;
export const playAllowed = (game: PlayKey, band: Band) => ['bugley_guesses','mystery_manor','glow_dash'].includes(game) ? band !== 'sprouts' : game !== 'story_blanks' || band !== 'builders';
export const playSeconds=(game:PlayKey)=>game==='mystery_manor'?290:game==='glow_dash'?180:240;
export const PLAY_SECONDS = 240;
export const GAME_BONUS_CAP = 3;
export const gameBonus = (stars: number, used: number) => stars >= 3 && used < GAME_BONUS_CAP ? 1 : 0;
export const normalizeWord = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').slice(0, 60);
export const comboKey = (a: string, b: string) => [normalizeWord(a), normalizeWord(b)].sort().join('+');
export const BLANKS = [
  { ask: 'Give me an animal!', choices: ['cat', 'dog', 'owl', 'octopus'] },
  { ask: 'Something gross!', choices: ['slime', 'stinky boot', 'banana mush', 'soggy pizza'] },
  { ask: 'A silly sound!', choices: ['Bloop!', 'Squish!', 'Boing!', 'Pfffft!'] },
];
/** Words of rounds started before each round saved its own; kept only so those rounds still finish. */
export const DOODLES = ['sun', 'cat', 'pizza', 'rocket', 'fish', 'house'];
export const DOODLE_TURNS = 3;
/** The word to draw this turn: the round's own server-saved words, or the old fixed list for older rounds. */
export const doodleTarget = (state: { turn: number; doodleWords?: unknown }) => savedDoodleWords(state.doodleWords, DOODLE_TURNS)?.[state.turn] ?? DOODLES[state.turn % DOODLES.length]!;
export const doodlePicture = doodleEmoji;
export const doodlePoints = (guessNumber: number) => guessNumber <= 1 ? 3 : 2;
export type DoodleThought = { guesses: { name: string; pct: number }[]; noticed: string[]; tip?: string | undefined };
export type Stroke = { points: [number, number][]; color: number };
export type PlayState = { turn: number; moves: number; words: string[]; storyWorld?: import('./story-blanks').StoryWorldId; feedback?: string | undefined; stickerKey?: string | undefined; solved?: boolean | undefined; rare?: boolean; power?: string; name?: string; story?: string; drawGuesses?: number; doodleTried?: string[]; doodle?: DoodleThought | undefined; drawingGuessed?: boolean; doodleWords?: string[]; storyPicks?: number[]; animation?: 'bounce'|'fly'|'climb'|'float'; guess?:GuessState; manor?:PublicCase; visited?:number[]; caught?:boolean; dash?:DashConfig; remixId?:string; dashFinished?:boolean };
export const initialPlayState = (): PlayState => ({ turn: 0, moves: 0, words: [] });