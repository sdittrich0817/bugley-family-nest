import type { Band } from './games';
/**
 * Doodle Duel's curated drawing words. The server draws three for each round and saves them in the
 * round's own state; the browser only ever reads them back. Every word is a single friendly object a
 * child of that age can sketch in under a minute, with no people, brands or scary things.
 */
export type DoodleKind = 'animal' | 'food' | 'nature' | 'thing' | 'travel' | 'place';
export type DoodleWord = { word: string; emoji: string; kind: DoodleKind };
const w = (kind: DoodleKind, list: string): DoodleWord[] => list.split(',').map((pair) => { const [word = '', emoji = '✏️'] = pair.trim().split(':'); return { word, emoji, kind }; });
export const DOODLE_BANK: Record<Band, DoodleWord[]> = {
  sprouts: [
    ...w('animal', 'cat:🐱,fish:🐟,snake:🐍,bird:🐦,snail:🐌,duck:🦆'),
    ...w('food', 'apple:🍎,banana:🍌,egg:🥚,cookie:🍪,carrot:🥕'),
    ...w('nature', 'sun:☀️,tree:🌳,flower:🌼,star:⭐,moon:🌙,cloud:☁️'),
    ...w('thing', 'ball:⚽,balloon:🎈,hat:🎩,cup:🥤,kite:🪁,heart:❤️'),
    ...w('travel', 'boat:⛵,car:🚗'),
    ...w('place', 'house:🏠'),
  ],
  explorers: [
    ...w('animal', 'butterfly:🦋,turtle:🐢,rabbit:🐰,elephant:🐘,whale:🐳,bee:🐝,owl:🦉'),
    ...w('food', 'pizza:🍕,ice cream:🍦,cupcake:🧁,mushroom:🍄,watermelon:🍉'),
    ...w('nature', 'rainbow:🌈,cactus:🌵,snowman:⛄,leaf:🍃'),
    ...w('thing', 'robot:🤖,umbrella:☂️,key:🔑,crown:👑,guitar:🎸,glasses:👓,drum:🥁,ladder:🪜'),
    ...w('travel', 'rocket:🚀,bicycle:🚲,bus:🚌,train:🚂'),
    ...w('place', 'tent:⛺,bridge:🌉'),
  ],
  builders: [
    ...w('animal', 'octopus:🐙,giraffe:🦒,penguin:🐧,crab:🦀,shark:🦈,dinosaur:🦕,dragon:🐉'),
    ...w('food', 'pineapple:🍍,hamburger:🍔,popcorn:🍿,pretzel:🥨'),
    ...w('nature', 'volcano:🌋,palm tree:🌴,lightning:⚡,planet:🪐'),
    ...w('thing', 'telescope:🔭,anchor:⚓,camera:📷,lightbulb:💡,scissors:✂️,backpack:🎒,trophy:🏆,compass:🧭,headphones:🎧'),
    ...w('travel', 'helicopter:🚁,airplane:✈️,skateboard:🛹,tractor:🚜,scooter:🛴'),
    ...w('place', 'castle:🏰,ferris wheel:🎡,island:🏝️'),
  ],
};
const ALL = new Map(Object.values(DOODLE_BANK).flat().map((d) => [d.word, d] as const));
export const doodleEmoji = (word: string) => ALL.get(word)?.emoji ?? '✏️';
export const isDoodleWord = (word: unknown): word is string => typeof word === 'string' && ALL.has(word);
/** Reads saved round words; anything that isn't exactly `count` different bank words is ignored. */
export function savedDoodleWords(value: unknown, count: number): string[] | undefined {
  if (!Array.isArray(value) || value.length !== count || !value.every(isDoodleWord) || new Set(value).size !== count) return undefined;
  return value as string[];
}
/**
 * Draws `count` different words for one round: different kinds of thing where the bank allows, and
 * none of the child's recent words while enough fresh ones are left.
 */
export function drawDoodleWords(band: Band, avoid: readonly string[] = [], random: () => number = Math.random, count = 3): string[] {
  const bank = DOODLE_BANK[band] ?? DOODLE_BANK.explorers;
  const fresh = bank.filter((d) => !avoid.includes(d.word));
  const pool = (fresh.length >= count ? fresh : bank).map((d) => ({ d, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.d);
  const picked: DoodleWord[] = [];
  for (const d of pool) if (picked.length < count && !picked.some((p) => p.kind === d.kind)) picked.push(d);
  for (const d of pool) if (picked.length < count && !picked.includes(d)) picked.push(d);
  return picked.map((d) => d.word);
}
