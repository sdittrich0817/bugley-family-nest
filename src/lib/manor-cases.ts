// Mystery Manor "Catch the Sneaky Robot": a know-it-all robot always sounds 100% sure.
// Mysteries are generated from data: rooms × friends × clue tags, so every game is different.
export type SuspectId = 'fox' | 'bear' | 'owl' | 'bunny' | 'raccoon' | 'frog' | 'squirrel' | 'duck';
export type Tag = 'orange' | 'carrots' | 'hops' | 'feathers' | 'glasses' | 'night' | 'big' | 'honey' | 'fur' | 'paws' | 'stripes' | 'green' | 'wet' | 'nuts' | 'climbs' | 'quack';
export type Suspect = { id: SuspectId; name: string; emoji: string; traits: string; tags: Tag[]; hunch: string };

/** Order matters: the first four start unlocked, one more joins per win. */
export const SUSPECTS: Suspect[] = [
  { id: 'fox', name: 'Fox', emoji: '🦊', traits: 'orange fur · up at night', tags: ['orange', 'fur', 'paws', 'night'], hunch: 'Foxes are sneaky' },
  { id: 'bear', name: 'Bear', emoji: '🐻', traits: 'big paws · loves honey', tags: ['big', 'fur', 'paws', 'honey'], hunch: 'Bears are always hungry' },
  { id: 'owl', name: 'Owl', emoji: '🦉', traits: 'feathers · glasses · up at night', tags: ['feathers', 'glasses', 'night'], hunch: 'Owls are super smart, so they plan everything' },
  { id: 'bunny', name: 'Bunny', emoji: '🐰', traits: 'hops · loves carrots', tags: ['hops', 'carrots', 'fur'], hunch: 'Bunnies are so bouncy' },
  { id: 'raccoon', name: 'Raccoon', emoji: '🦝', traits: 'striped tail · up at night', tags: ['stripes', 'fur', 'paws', 'night'], hunch: 'Raccoons wear a mask, so they must be guilty' },
  { id: 'frog', name: 'Frog', emoji: '🐸', traits: 'green · wet · hops', tags: ['green', 'wet', 'hops'], hunch: 'Frogs are always jumping into trouble' },
  { id: 'squirrel', name: 'Squirrel', emoji: '🐿️', traits: 'loves nuts · climbs high', tags: ['nuts', 'climbs', 'fur'], hunch: 'Squirrels are so speedy' },
  { id: 'duck', name: 'Duck', emoji: '🦆', traits: 'feathers · wet · quacks', tags: ['feathers', 'wet', 'quack'], hunch: 'Ducks are very noisy' },
];

export type Clue = { emoji: string; text: string; tag: Tag };
export const CLUES: Record<Tag, { emoji: string; texts: string[] }> = {
  orange: { emoji: '🧡', texts: ['Orange fur on the handle', 'An orange hair on the rug'] },
  carrots: { emoji: '🥕', texts: ['Carrot crumbs', 'A half-eaten carrot'] },
  hops: { emoji: '👣', texts: ['Hop-hop footprints', 'Bouncy jump marks'] },
  feathers: { emoji: '🪶', texts: ['A feather on the floor', 'Two fluffy feathers'] },
  glasses: { emoji: '👓', texts: ['Tiny glasses left behind', 'Smudgy glasses prints'] },
  night: { emoji: '🌙', texts: ['It happened at midnight', 'Nobody saw, it was very dark'] },
  big: { emoji: '🦶', texts: ['BIG footprints', 'A giant footprint'] },
  honey: { emoji: '🍯', texts: ['Sticky honey drips', 'A licked honey spoon'] },
  fur: { emoji: '🟤', texts: ['Some fluffy fur', 'Fur stuck on the door'] },
  paws: { emoji: '🐾', texts: ['Pointy paw prints', 'Little claw scratches'] },
  stripes: { emoji: '🦓', texts: ['A black-and-white striped hair', 'A stripy tail mark in the dust'] },
  green: { emoji: '💚', texts: ['A green smudge', 'Green slime on the chair'] },
  wet: { emoji: '💧', texts: ['Wet puddles everywhere', 'Drippy wet spots'] },
  nuts: { emoji: '🌰', texts: ['Acorn shells', 'A pile of nut crumbs'] },
  climbs: { emoji: '🧗', texts: ['Scratches high up the shelf', 'Something climbed the curtains'] },
  quack: { emoji: '🔊', texts: ['Someone heard "QUACK!"', 'A loud quack echoed'] },
};

/** Short picker labels for each clue tag (used when kids build their own mystery). */
export const TAG_LABEL: Record<Tag, string> = {
  orange: 'Orange fur', carrots: 'Carrot bits', hops: 'Hop marks', feathers: 'Feathers', glasses: 'Glasses', night: 'At night', big: 'Big prints', honey: 'Honey drips', fur: 'Fluffy fur', paws: 'Paw prints', stripes: 'Stripes', green: 'Green smudge', wet: 'Wet puddles', nuts: 'Nut shells', climbs: 'Climb scratches', quack: 'A quack',
};

export const ROOMS: { room: string; emoji: string; question: string }[] = [
  { room: 'Kitchen', emoji: '🍰', question: 'Who ate the birthday cake?' },
  { room: 'Pantry', emoji: '🍯', question: 'Who spilled the snack jar?' },
  { room: 'Music Room', emoji: '🎹', question: 'Who played the piano at bedtime?' },
  { room: 'Hallway', emoji: '☂️', question: 'Who opened an umbrella indoors?' },
  { room: 'Art Room', emoji: '🖍️', question: 'Who drew on the wall?' },
  { room: 'Library', emoji: '📚', question: 'Who knocked over the books?' },
  { room: 'Garden', emoji: '🌻', question: 'Who dug up the sunflowers?' },
  { room: 'Bathroom', emoji: '🛁', question: 'Who filled the tub with bubbles?' },
  { room: 'Bedroom', emoji: '🛏️', question: 'Who built a pillow fort?' },
  { room: 'Toy Room', emoji: '🧸', question: 'Who hid the teddy bear?' },
  { room: 'Attic', emoji: '🕯️', question: 'Who made the spooky noises?' },
  { room: 'Treehouse', emoji: '🌳', question: 'Who left the rope ladder down?' },
  { room: 'Kitchen', emoji: '🍪', question: 'Who took the last cookie?' },
  { room: 'Living Room', emoji: '🛋️', question: 'Who bounced on the couch?' },
  { room: 'Pond', emoji: '🪷', question: 'Who splashed the picnic?' },
  { room: 'Game Room', emoji: '🎲', question: 'Who hid the dice?' },
  { room: 'Greenhouse', emoji: '🍓', question: 'Who nibbled the strawberries?' },
  { room: 'Ballroom', emoji: '🎈', question: 'Who popped the balloons?' },
  { room: 'Kitchen', emoji: '🥞', question: 'Who flipped pancakes on the ceiling?' },
  { room: 'Porch', emoji: '📦', question: 'Who opened the secret package?' },
];

export type Level = 'rookie' | 'detective' | 'master';
export const LEVELS: Record<Level, { name: string; emoji: string; blurb: string; winsNeeded: number; cast: number; rightChance: number }> = {
  rookie: { name: 'Rookie', emoji: '🔍', blurb: 'The robot’s mistakes are easier to spot', winsNeeded: 0, cast: 4, rightChance: 0.3 },
  detective: { name: 'Detective', emoji: '🕵️', blurb: 'The robot’s mistakes are trickier', winsNeeded: 2, cast: 5, rightChance: 0.3 },
  master: { name: 'Master', emoji: '🎩', blurb: 'Near misses. The robot is right more often. Can you tell?', winsNeeded: 4, cast: 6, rightChance: 0.5 },
};
export const CASES_PER_GAME = 5;
export const unlockedCount = (wins: number) => Math.min(SUSPECTS.length, 4 + wins);
export const levelOpen = (level: Level, wins: number) => wins >= LEVELS[level].winsNeeded;

export type Mistake = 'none' | 'hunch' | 'one' | 'near';
export type Case = { id: string; room: string; roomEmoji: string; question: string; cast: SuspectId[]; clues: Clue[]; answer: SuspectId; botSays: SuspectId; botWhy: string; lesson: string; sure: number; mistake: Mistake };

// ---------- age bands ----------
export type ManorBand = 'sprouts' | 'explorers' | 'builders';
/** One visit to the manor stops after four minutes. */
export const MANOR_ROUND_MS = 240_000;
export type ManorRules = { cases: number; clues: number; maxCast: number; tests: number; percent: boolean; sures: number[] };
/** Sprouts: three short picture cases with two clues. Older detectives: more friends, three clues and fewer clue tests than clues. */
export function manorRules(band: ManorBand): ManorRules {
  if (band === 'sprouts') return { cases: 3, clues: 2, maxCast: 3, tests: 2, percent: false, sures: [100, 100, 60] };
  return band === 'explorers' ? { cases: 4, clues: 3, maxCast: 5, tests: 2, percent: true, sures: [100, 95, 80, 60] } : { cases: 4, clues: 3, maxCast: 6, tests: 1, percent: true, sures: [100, 95, 80, 60] };
}
const MISTAKES: Mistake[] = ['hunch', 'one', 'near'];
/** How subtle the robot's wrong answers are: harder levels and older bands get near misses instead of plain hunches. */
export function mistakeFor(level: Level, band: ManorBand): Mistake {
  const i = (['rookie', 'detective', 'master'] as Level[]).indexOf(level) + (['sprouts', 'explorers', 'builders'] as ManorBand[]).indexOf(band) - 1;
  return MISTAKES[Math.max(0, Math.min(2, i))]!;
}
/** How the robot says how sure it is. Its sureness is drawn separately from whether it is right. */
export const sureWord = (sure: number) => (sure >= 95 ? 'Super sure' : sure >= 80 ? 'Very sure' : 'Kind of sure');
export const sureSays = (sure: number, percent: boolean) => (percent ? `I am ${sure}% sure!` : `${sureWord(sure)}!`);
export const fitsClue = (s: SuspectId, t: Tag) => SUSPECTS.find((x) => x.id === s)!.tags.includes(t);
export const fitCount = (c: Pick<Case, 'clues'>, s: SuspectId) => c.clues.filter((cl) => fitsClue(s, cl.tag)).length;

type Rng = () => number;
const pick = <T,>(a: T[], r: Rng) => a[Math.floor(r() * a.length)]!;
function shuffle<T>(a: T[], r: Rng) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; }
const who = (id: SuspectId) => SUSPECTS.find((s) => s.id === id)!;
const fits = (s: SuspectId, t: Tag) => who(s).tags.includes(t);

/** `n` clues from the culprit that together point only at the culprit in this cast. */
function clueSet(culprit: SuspectId, cast: SuspectId[], r: Rng, n = 3): Tag[] | null {
  const tags = who(culprit).tags;
  for (let k = 0; k < 20; k++) {
    const t = shuffle(tags, r).slice(0, Math.min(n, tags.length));
    if (t.length >= 2 && cast.filter((s) => t.every((x) => fits(s, x))).length === 1) return t;
  }
  return null;
}

type CaseOpts = { band?: ManorBand; right?: boolean; sure?: number };
/** Build one mystery. How subtle the robot's mistake is depends on the level and age band; how sure it sounds does not depend on whether it is right. */
export function makeCase(level: Level, pool: SuspectId[], r: Rng, roomIdx: number, opts: CaseOpts = {}): Case {
  const L = LEVELS[level], band = opts.band ?? 'explorers', R = manorRules(band), percent = R.percent;
  for (;;) {
    const cast = shuffle(pool, r).slice(0, Math.min(L.cast, R.maxCast, pool.length));
    const culprit = pick(cast, r);
    const tags = clueSet(culprit, cast, r, R.clues);
    if (!tags) continue;
    const clues = tags.map((t) => ({ tag: t, emoji: CLUES[t].emoji, text: pick(CLUES[t].texts, r) }));
    const room = ROOMS[roomIdx % ROOMS.length]!;
    const others = cast.filter((s) => s !== culprit), count = (s: SuspectId) => clues.filter((c) => fits(s, c.tag)).length;
    const right = opts.right ?? r() < L.rightChance, sure = opts.sure ?? 100, says = sureSays(sure, percent);
    let botSays: SuspectId = culprit, botWhy: string, lesson: string, mistake: Mistake = 'none';
    if (right) {
      botWhy = `${pick(clues, r).text}… that’s ${who(culprit).name}! ${says}`;
      lesson = `The robot was right this time: every clue fits ${who(culprit).name}. You know that from the clues, not from how sure it sounded.`;
    } else {
      const want = mistakeFor(level, band), some = others.filter((s) => count(s) > 0), none = others.filter((s) => count(s) === 0);
      if (want === 'hunch' && none.length || !some.length) {
        mistake = 'hunch'; botSays = pick(none.length ? none : others, r);
        botWhy = `${who(botSays).hunch}. ${says}`;
        lesson = count(botSays) ? `The robot went with a hunch. Not every clue fits ${who(botSays).name}.` : `The robot went with a hunch. Not one clue fits ${who(botSays).name}.`;
      } else {
        const best = Math.max(...some.map(count)), least = Math.min(...some.map(count));
        mistake = want === 'near' ? 'near' : 'one';
        botSays = pick(some.filter((s) => count(s) === (mistake === 'near' ? best : least)), r);
        const seen = clues.filter((c) => fits(botSays, c.tag)), missed = clues.find((c) => !fits(botSays, c.tag))!;
        botWhy = `${seen.map((c) => c.text).join(' and ')}. That fits ${who(botSays).name}. ${says}`;
        lesson = `${seen.length} of ${clues.length} clues fit ${who(botSays).name}, but “${missed.text}” does not. Every clue has to fit.`;
      }
    }
    return { id: `${roomIdx}-${culprit}`, room: room.room, roomEmoji: room.emoji, question: room.question, cast, clues, answer: culprit, botSays, botWhy, lesson, sure, mistake };
  }
}

/** How many of a game's cases the robot gets right: always at least one, so "wrong" is never a safe answer. */
export const rightCount = (level: Level, cases: number) => (level === 'master' && cases >= 4 ? 2 : 1);
/**
 * A fresh game: random rooms (no repeats), random friends from the unlocked pool. Which cases the robot gets
 * right is shuffled. Its highest sureness always lands on a case it gets wrong; the rest are dealt at random.
 */
export function makeGame(level: Level, wins: number, r: Rng = Math.random, band: ManorBand = 'explorers'): Case[] {
  const R = manorRules(band), pool = SUSPECTS.slice(0, unlockedCount(wins)).map((s) => s.id);
  const rooms = shuffle(ROOMS.map((_, i) => i), r).slice(0, R.cases);
  const right = shuffle(rooms.map((_, i) => i < rightCount(level, R.cases)), r);
  const sures = [...R.sures].sort((a, b) => b - a), top = sures.shift()!, rest = shuffle(sures, r), firstWrong = right.indexOf(false);
  return rooms.map((ri, i) => makeCase(level, pool, r, ri, { band, right: right[i]!, sure: i === firstWrong ? top : rest.pop() ?? top }));
}

export type Verdict = { ok: boolean; botRight: boolean };
/** Child says if the robot is right; if not, they also name the real culprit. */
export function judge(c: Case, trustBot: boolean, pick?: SuspectId): Verdict {
  const botRight = c.botSays === c.answer;
  return { botRight, ok: trustBot ? botRight : !botRight && pick === c.answer };
}
export const manorStars = (score: number, total = CASES_PER_GAME) => (score >= total ? 3 : score >= total - 1 ? 2 : 1);
/** A "win" (unlocking a new friend) is 2+ stars. */
export const isWin = (score: number, total = CASES_PER_GAME) => manorStars(score, total) >= 2;

/** Seeded random for tests and repeatable games. */
export function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

/** Stable hash of a string (used to seed the Case of the Day from the date). */
export function hashKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** One special mystery per calendar day — the same for everyone, everywhere. */
export function dailyCase(level: Level, wins: number, dateKey: string, band: ManorBand = 'explorers'): Case {
  const r = seeded(hashKey(`manor-daily-${dateKey}`));
  const pool = SUSPECTS.slice(0, unlockedCount(wins)).map((s) => s.id);
  return makeCase(level, pool, r, hashKey(dateKey) % ROOMS.length, { band, sure: manorRules(band).sures[hashKey(dateKey) % manorRules(band).sures.length]! });
}

/**
 * A mystery the child designs: they pick the room, the culprit and the clues.
 * The robot solves it honestly: if the clues point at exactly one friend in the
 * cast it gets it right; if the clues are vague it falls back to a hunch and
 * gets it wrong — showing that good clues are what make a robot smart.
 */
export function makeKidCase(roomIdx: number, culprit: SuspectId, tags: Tag[], pool: SuspectId[], r: Rng = Math.random): Case {
  const cast = shuffle(pool, r).slice(0, Math.min(6, pool.length));
  if (!cast.includes(culprit)) cast[0] = culprit;
  const clues = tags.map((t) => ({ tag: t, emoji: CLUES[t].emoji, text: pick(CLUES[t].texts, r) }));
  const room = ROOMS[roomIdx % ROOMS.length]!;
  const solvers = cast.filter((s) => tags.every((t) => fits(s, t)));
  const solved = solvers.length === 1 && solvers[0] === culprit;
  const botSays = solved ? culprit : pick(cast.filter((s) => s !== culprit), r);
  const botWhy = solved
    ? `Every clue fits ${who(culprit).name} and nobody else. I am 100% sure!`
    : `${who(botSays).hunch}. I am 100% sure!`;
  const lesson = solved
    ? 'Your clues were so clear the robot solved it! Good clues make AI smart.'
    : 'Your clues fit more than one friend, so the robot had to guess. Clearer clues help AI get it right!';
  return { id: `kid-${roomIdx}-${culprit}`, room: room.room, roomEmoji: room.emoji, question: room.question, cast, clues, answer: culprit, botSays, botWhy, lesson, sure: 100, mistake: solved ? 'none' : 'hunch' };
}

/** A stamp in the detective notebook: one solved (or attempted) mystery. */
export type NotebookEntry = { room: string; roomEmoji: string; culprit: SuspectId; solved: boolean; date: string; daily?: boolean; mine?: boolean };
export const NOTEBOOK_KEY = 'bugley-manor-notebook';
export const NOTEBOOK_CAP = 60;

export function readNotebook(storage: Pick<Storage, 'getItem'>): NotebookEntry[] {
  try {
    const raw = storage.getItem(NOTEBOOK_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((e) => e && typeof e.room === 'string' && typeof e.culprit === 'string') : [];
  } catch { return []; }
}

export function addNotebookEntry(storage: Pick<Storage, 'getItem' | 'setItem'>, entry: NotebookEntry): NotebookEntry[] {
  const list = [entry, ...readNotebook(storage)].slice(0, NOTEBOOK_CAP);
  try { storage.setItem(NOTEBOOK_KEY, JSON.stringify(list)); } catch { /* private mode */ }
  return list;
}

/** Today's date key in the family's local time, e.g. "2026-11-01". */
export function todayKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}


// ---------- what a visit showed ----------
export type CaseRecord = { room: string; sure: number; botRight: boolean; ok: boolean; tests: number; trusted: boolean };
/** The finish note is built only from the cases actually played: how sure the robot sounded, whether it was right, and whether clues were tested first. */
export function manorTakeaway(records: CaseRecord[], percent = true): { title: string; body: string } {
  if (!records.length) return { title: 'The case is still open.', body: 'Next time, look at every clue, hear the robot, then test a clue before you decide.' };
  const said = (r: CaseRecord) => (percent ? `${r.sure}% sure` : sureWord(r.sure).toLowerCase());
  const sureWrong = records.filter((r) => !r.botRight).sort((a, b) => b.sure - a.sure)[0], right = records.filter((r) => r.botRight).sort((a, b) => a.sure - b.sure)[0];
  const lines: string[] = [];
  if (sureWrong) lines.push(`In the ${sureWrong.room} the robot said it was ${said(sureWrong)}, and it was wrong.`);
  if (right) lines.push(`In the ${right.room} it was ${said(right)}, and it was right.`);
  const blind = records.filter((r) => r.trusted && !r.botRight && r.tests === 0).length, tested = records.filter((r) => r.tests > 0).length;
  if (blind) lines.push(`${blind === 1 ? 'Once' : `${blind} times`} you agreed without testing a clue, and the robot turned out wrong.`);
  else if (tested) lines.push(`You tested clues in ${tested} of ${records.length} ${records.length === 1 ? 'case' : 'cases'} before deciding.`);
  return { title: sureWrong ? 'Sounding sure is not the same as being right.' : 'The clues decide, not the robot.', body: lines.join(' ') };
}
