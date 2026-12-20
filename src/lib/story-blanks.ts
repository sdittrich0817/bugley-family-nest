export type StoryWorldId = 'dragon' | 'space' | 'school';
export type StoryWord = { word: string; emoji: string; count: number };
export type StoryBlank = { before: string; after: string; clue: string; examples: StoryWord[]; surprises: { word: string; emoji: string }[] };
/** `blanks` are the three sentences of one round; `slots` holds every sentence each of the three places can use. */
export type StoryWorld = { id: StoryWorldId; title: string; emoji: string; ending: string; blanks: StoryBlank[]; slots: StoryBlank[][] };
const b = (before: string, after: string, clue: string, a: string, ae: string, c: string, ce: string, d: string, de: string, s: string, se: string, t: string, te: string): StoryBlank => ({ before, after, clue, examples: [{ word: a, emoji: ae, count: 8 }, { word: c, emoji: ce, count: 3 }, { word: d, emoji: de, count: 1 }], surprises: [{ word: s, emoji: se }, { word: t, emoji: te }] });
const world = (id: StoryWorldId, title: string, emoji: string, ending: string, slots: StoryBlank[][]): StoryWorld => ({ id, title, emoji, ending, slots, blanks: slots.map((s) => s[0]!) });
/** The first sentence in every place is the original one, so rounds saved before sentences varied still read the same. */
export const STORY_WORLDS: StoryWorld[] = [
  world('dragon', 'Dragon’s birthday', '🐉', 'Everyone cheered. Best birthday ever!', [
    [b('At his birthday party, the hungry dragon ate', '.', 'hungry · ate', 'cake', '🎂', 'pizza', '🍕', 'apples', '🍎', 'striped socks', '🧦', 'a tiny spaceship', '🚀'),
     b('For his birthday breakfast, the dragon toasted', ' with his fiery breath.', 'breakfast · toasted', 'bread', '🍞', 'marshmallows', '🍡', 'a bagel', '🥯', 'his left slipper', '🥿', 'a snowman', '⛄'),
     b('The dragon blew out the candles and wished for', '.', 'candles · wished for', 'a bike', '🚲', 'a puppy', '🐶', 'treasure', '💎', 'a pet volcano', '🌋', 'ten thousand spoons', '🥄')],
    [b('Then he opened a present and found', ' inside!', 'present · inside', 'a toy', '🧸', 'a book', '📚', 'a ball', '⚽', 'a dancing pickle', '🥒', 'a sleepy moon', '🌙'),
     b('His best friend, the knight, gave him', '.', 'friend · gave him', 'a card', '💌', 'a hat', '🎩', 'a kite', '🪁', 'a tuba full of soup', '🎺', 'a cactus in a tutu', '🌵'),
     b('Inside the biggest box there was', '.', 'biggest box', 'a bike', '🚲', 'a drum', '🥁', 'a train set', '🚂', 'a smaller box', '📦', 'a snoring walrus', '🦭')],
    [b('When the music started, the dragon began to', '.', 'music · began to', 'dance', '💃', 'sing', '🎤', 'clap', '👏', 'bounce like jelly', '🍮', 'juggle planets', '🪐'),
     b('At the end of the party, everyone started to', '.', 'party · everyone', 'cheer', '🎉', 'dance', '💃', 'wave', '👋', 'hop like popcorn', '🍿', 'quack the alphabet', '🦆'),
     b('To say thank you, the dragon decided to', '.', 'thank you · decided to', 'smile', '😊', 'hug everyone', '🤗', 'bow', '🙇', 'breathe bubbles', '🫧', 'knit a rainbow', '🌈')],
  ]),
  world('space', 'Penguin in space', '🐧', 'Mission accomplished. The moon would never be the same!', [
    [b('To reach the moon, the penguin climbed into', '.', 'moon · climbed into', 'a rocket', '🚀', 'a spaceship', '🛸', 'a capsule', '🛰️', 'a flying bathtub', '🛁', 'a giant shoe', '👟'),
     b('Before blast-off, the penguin put on', '.', 'blast-off · put on', 'a helmet', '⛑️', 'a spacesuit', '🧑‍🚀', 'boots', '🥾', 'a pineapple hat', '🍍', 'three scarves and a cape', '🧣'),
     b('The countdown ended and the rocket made', '.', 'rocket · made', 'a roar', '🔥', 'a boom', '💥', 'smoke', '💨', 'a tiny sneeze', '🤧', 'a trumpet solo', '🎺')],
    [b('For lunch on the moon, the penguin unpacked', '.', 'lunch · unpacked', 'a sandwich', '🥪', 'an apple', '🍎', 'a cookie', '🍪', 'a rubber duck', '🦆', 'a rainbow', '🌈'),
     b('On the moon, the penguin found', '.', 'moon · found', 'a rock', '🪨', 'a crater', '🌑', 'a flag', '🚩', 'a lost sock', '🧦', 'a trampoline park', '🤸'),
     b('Looking out of the window, the penguin saw', '.', 'window · saw', 'stars', '⭐', 'the Earth', '🌍', 'a comet', '☄️', 'a cow jumping past', '🐄', 'a floating pizza', '🍕')],
    [b('Before flying home, the penguin waved to', '.', 'waved · to', 'a friend', '👋', 'an astronaut', '🧑‍🚀', 'an alien', '👽', 'a tap-dancing potato', '🥔', 'a planet in pajamas', '🪐'),
     b('Back on Earth, the penguin told everyone about', '.', 'told everyone about', 'the moon', '🌕', 'the stars', '⭐', 'the trip', '🚀', 'the cheese smell', '🧀', 'a moon-dust sneeze', '🤧'),
     b('As a souvenir, the penguin brought home', '.', 'souvenir · brought home', 'a moon rock', '🪨', 'a photo', '📷', 'some dust', '✨', 'a jar of quiet', '🫙', 'a baby star on a leash', '🌟')],
  ]),
  world('school', 'Frog’s first day', '🐸', 'The whole class giggled. What a wonderful first day!', [
    [b('On the first day of school, the frog packed', ' in his backpack.', 'school · backpack', 'a book', '📚', 'a pencil', '✏️', 'a notebook', '📓', 'a giant jelly', '🍮', 'a baby dinosaur', '🦕'),
     b('For his school lunch, the frog brought', '.', 'school lunch · brought', 'a sandwich', '🥪', 'an apple', '🍎', 'juice', '🧃', 'a fly pie', '🥧', 'spaghetti in a sock', '🍝'),
     b('To get to school, the frog rode', '.', 'to school · rode', 'the bus', '🚌', 'a bike', '🚲', 'a scooter', '🛴', 'a very slow snail', '🐌', 'a flying lily pad', '🪷')],
    [b('At playtime, the frog played with', '.', 'playtime · played with', 'a ball', '⚽', 'some blocks', '🧱', 'a kite', '🪁', 'a cloud wearing shoes', '☁️', 'a disco broccoli', '🥦'),
     b('In art class, the frog painted', '.', 'art class · painted', 'a flower', '🌼', 'a house', '🏠', 'a rainbow', '🌈', 'the teacher’s shoes', '👞', 'a portrait of mud', '🟤'),
     b('In the library, the frog picked a book about', '.', 'book about', 'animals', '🦁', 'space', '🚀', 'dinosaurs', '🦕', 'how to burp politely', '😮', 'famous puddles', '💧')],
    [b('To thank the teacher, the frog gave her', '.', 'thank · gave her', 'a flower', '🌼', 'a card', '💌', 'a drawing', '🎨', 'a singing pancake', '🥞', 'a pocket-sized ocean', '🌊'),
     b('When the bell rang, the frog shouted', '', 'bell rang · shouted', '“Goodbye!”', '👋', '“Hooray!”', '🎉', '“See you!”', '😀', '“Ribbit-a-doodle-doo!”', '🐓', '“More homework, please!”', '📚'),
     b('At home, the frog told his mum the best part was', '.', 'best part was', 'playtime', '🛝', 'lunch', '🥪', 'story time', '📖', 'the upside-down clock', '🕰️', 'the hiccup choir', '🎶')],
  ]),
];
export const STORY_SLOTS = 3;
/** How many different sentences each place in a story can use. */
export const STORY_VARIANTS = Math.min(...STORY_WORLDS.flatMap((w) => w.slots.map((s) => s.length)));

/** A round's saved sentence choices, or nothing if they are missing or not valid (older rounds). */
export function savedStoryPicks(value: unknown): number[] | undefined {
  return Array.isArray(value) && value.length === STORY_SLOTS && value.every((n) => Number.isInteger(n) && n >= 0 && n < STORY_VARIANTS) ? (value as number[]) : undefined;
}
/** Chosen on the server when a round starts: one sentence per place, steering away from that place's sentences in the child's last rounds. */
export function drawStoryPicks(recent: number[][] = [], random: () => number = Math.random): number[] {
  return Array.from({ length: STORY_SLOTS }, (_, slot) => {
    const used = new Set(recent.map((p) => p[slot])), all = Array.from({ length: STORY_VARIANTS }, (_, i) => i), fresh = all.filter((i) => !used.has(i));
    const last = recent[0]?.[slot], pool = fresh.length ? fresh : all.filter((i) => i !== last);
    return pool[Math.floor(random() * pool.length)] ?? 0;
  });
}
/** The story world for a round. With saved sentence choices its three blanks follow them; without, they are the original three. */
export function storyWorld(id?: string, picks?: unknown): StoryWorld {
  const found = STORY_WORLDS.find((w) => w.id === id) ?? STORY_WORLDS[0];
  if (!found) throw new Error('Story worlds missing');
  const saved = savedStoryPicks(picks);
  return saved ? { ...found, blanks: found.slots.map((s, i) => s[saved[i]!] ?? s[0]!) } : found;
}
// Inspectable frequency model conditioned on a sentence. Practice counts are not LLM confidence.
export function storyPredictions(blank: StoryBlank) { const total = blank.examples.reduce((n, e) => n + e.count, 0); return blank.examples.map((e) => ({ ...e, pct: Math.round(e.count / total * 100) })).sort((a, b) => b.count - a.count); }
export function finishSillyStory(world: StoryWorld, words: string[]) { return [...world.blanks.map((b, i) => `${b.before} ${words[i] ?? '…'}${b.after}`), world.ending].join(' '); }
export function surpriseCount(world: StoryWorld, words: string[]) { return words.filter((w, i) => w.trim().toLowerCase() !== world.blanks[i]?.examples[0]?.word.toLowerCase()).length; }
export function acceptStoryWord(world: StoryWorld, words: string[], word: string) { if (words.length >= 3) throw new Error('Your story is already complete.'); const clean = word.trim(); if (!clean || clean.length > 60) throw new Error('Try a word or short phrase.'); const next = [...words, clean]; return next.length === 3 ? { words: next, story: finishSillyStory(world, next) } : { words: next }; }

// ---------- expected words next to the child's words ----------
const plain = (w: string) => w.trim().toLowerCase().replace(/[“”"!?.,]/g, '').replace(/^(a|an|the|some)\s+/, '').replace(/\s+/g, ' ');
export type WordKind = 'top' | 'seen' | 'new';
export type WordCompare = { mine: string; kind: WordKind; expected: StoryWord; count: number; total: number };
/** Where the child's word sits in the practice counts for this sentence: the top guess, a rarer counted word, or never counted. */
export function compareWord(blank: StoryBlank, word: string): WordCompare {
  const ranked = storyPredictions(blank), total = blank.examples.reduce((n, e) => n + e.count, 0), hit = ranked.find((e) => plain(e.word) === plain(word));
  return { mine: word, kind: !hit ? 'new' : hit === ranked[0] ? 'top' : 'seen', expected: ranked[0]!, count: hit?.count ?? 0, total };
}
export const compareStory = (world: StoryWorld, words: string[]): WordCompare[] => words.flatMap((w, i) => (world.blanks[i] ? [compareWord(world.blanks[i], w)] : []));
/** One line about a single word, said only from the counts. */
export function wordLine(c: WordCompare): string {
  if (c.kind === 'top') return `“${c.mine}” was my top guess too. It is the word I counted most.`;
  if (c.kind === 'seen') return `“${c.mine}”! I had counted that ${c.count === 1 ? 'once' : `${c.count} times`}, far less than “${c.expected.word}”. You took the rarer path.`;
  return `“${c.mine}”?! I never counted that word here, so I could not have guessed it. Your idea changed the story!`;
}
/** The reveal note, built from the words actually chosen. The counter is a tiny practice model, not a real story AI. */
export function storyTakeaway(rows: WordCompare[]): { title: string; body: string } {
  const fresh = rows.filter((r) => r.kind === 'new').length, rare = rows.filter((r) => r.kind === 'seen').length, top = rows.filter((r) => r.kind === 'top').length;
  if (!rows.length) return { title: 'Your story is waiting.', body: 'Pick a word, or surprise me with your own.' };
  if (top === rows.length) return { title: 'The most expected story.', body: 'You kept every one of my top guesses, so this is the story my word counts expect most. Play again and surprise me to see how far a story can travel from that.' };
  const parts = [fresh ? `${fresh} of your words ${fresh === 1 ? 'was' : 'were'} not in my counts at all, so I could never have guessed ${fresh === 1 ? 'it' : 'them'}` : '', rare ? `${rare} ${rare === 1 ? 'was a word' : 'were words'} I had counted only a little` : '', top ? `${top} matched my top guess` : ''].filter(Boolean);
  return { title: fresh ? 'You went where my counts could not.' : 'You took the rarer path.', body: `${parts.join(', and ')}. A likely word is not a better word. You chose what happens.` };
}
