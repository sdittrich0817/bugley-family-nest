import { describe, expect, it } from 'vitest';
import { acceptStoryWord, compareStory, compareWord, drawStoryPicks, finishSillyStory, savedStoryPicks, storyTakeaway, storyWorld, STORY_VARIANTS, STORY_WORLDS, storyPredictions, surpriseCount, wordLine } from './story-blanks';
import { playAllowed, playSeconds } from './play';
describe('Silly Story Blanks rules',()=>{
 it('uses example frequencies rather than treating guesses as answers',()=>{const b=storyWorld('dragon').blanks[0];if(!b)throw new Error('Missing blank');expect(storyPredictions(b).map(p=>[p.word,p.pct])).toEqual([['cake',67],['pizza',25],['apples',8]]);});
 it('preserves a child’s unexpected idea and completes after three words',()=>{const w=storyWorld('dragon');const first=acceptStoryWord(w,[],'striped socks');expect(first.words).toEqual(['striped socks']);expect(first.story).toBeUndefined();const done=acceptStoryWord(w,['striped socks','a dancing pickle'],'juggle planets');expect(done.story).toContain('dragon ate striped socks.');expect(surpriseCount(w,done.words)).toBe(3);expect(()=>acceptStoryWord(w,done.words,'again')).toThrow();});
 it('keeps the ages 5–9 restriction',()=>{expect(playAllowed('story_blanks','sprouts')).toBe(true);expect(playAllowed('story_blanks','explorers')).toBe(true);expect(playAllowed('story_blanks','builders')).toBe(false);});
 it('ends in four minutes, strictly below five',()=>{expect(playSeconds('story_blanks')).toBe(240);});
 it('each world has three complete sentence prompts and distinct guesses',()=>{for(const w of STORY_WORLDS){expect(w.blanks).toHaveLength(3);for(const b of w.blanks)expect(new Set(b.examples.map(e=>e.word)).size).toBe(3);}});
 it('each world has three sentence choices for each of its three places, all with distinct words', () => {
  expect(STORY_VARIANTS).toBe(3);
  for (const w of STORY_WORLDS) { expect(w.slots).toHaveLength(3); for (const slot of w.slots) { expect(slot).toHaveLength(3); expect(new Set(slot.map((b) => b.before)).size).toBe(3); for (const b of slot) { expect(new Set([...b.examples, ...b.surprises].map((e) => e.word.toLowerCase())).size).toBe(5); expect(b.examples.map((e) => e.count)).toEqual([8, 3, 1]); } } }
  expect(new Set(STORY_WORLDS.flatMap((w) => w.slots.flat().map((b) => b.before))).size).toBe(27);
 });
 it('saved sentence choices pick the round’s sentences; missing or spoiled choices fall back to the original three', () => {
  const w = storyWorld('space', [2, 0, 1]);
  expect(w.blanks.map((b) => b.before)).toEqual([w.slots[0]![2]!.before, w.slots[1]![0]!.before, w.slots[2]![1]!.before]);
  for (const bad of [undefined, null, [0, 1], [0, 1, 3], [0, 1, -1], ['0', 1, 2], [0.5, 1, 2], 'x', { 0: 1 }]) { expect(savedStoryPicks(bad)).toBeUndefined(); expect(storyWorld('space', bad).blanks).toEqual(storyWorld('space').blanks); }
  expect(storyWorld('space').blanks[0]!.before).toBe('To reach the moon, the penguin climbed into');
  expect(finishSillyStory(storyWorld('school', [1, 1, 1]), ['a fly pie', 'a house', '“Hooray!”'])).toBe('For his school lunch, the frog brought a fly pie. In art class, the frog painted a house. When the bell rang, the frog shouted “Hooray!” The whole class giggled. What a wonderful first day!');
 });
 it('new rounds steer away from the sentences of the last rounds, place by place', () => {
  let n = 0; const rnd = () => ((n += 0.37) % 1);
  for (let i = 0; i < 40; i++) { const a = drawStoryPicks([], rnd), b = drawStoryPicks([a], rnd), c = drawStoryPicks([b, a], rnd); expect(savedStoryPicks(a)).toEqual(a);
   for (let s = 0; s < 3; s++) { expect(b[s]).not.toBe(a[s]); expect(c[s]).not.toBe(a[s]); expect(c[s]).not.toBe(b[s]); }
   const d = drawStoryPicks([c, b, a], rnd); for (let s = 0; s < 3; s++) expect(d[s]).not.toBe(c[s]); }
 });
 it('sorts a child’s word into top guess, counted-but-rare or never counted, ignoring case and a leading “a”', () => {
  const b = storyWorld('dragon').blanks[0]!;
  expect(compareWord(b, 'Cake')).toMatchObject({ kind: 'top', count: 8, total: 12 });
  expect(compareWord(b, ' apples ')).toMatchObject({ kind: 'seen', count: 1 });
  expect(compareWord(b, 'striped socks')).toMatchObject({ kind: 'new', count: 0 });
  expect(compareWord(storyWorld('dragon').blanks[1]!, 'toy').kind).toBe('top');
  expect(wordLine(compareWord(b, 'apples'))).toContain('once'); expect(wordLine(compareWord(b, 'a shoe'))).toContain('never counted'); expect(wordLine(compareWord(b, 'cake'))).toContain('top guess');
 });
 it('the reveal note counts only the words chosen and never calls the likely word the right one', () => {
  const w = storyWorld('dragon');
  expect(storyTakeaway(compareStory(w, ['cake', 'a toy', 'dance'])).title).toBe('The most expected story.');
  const mixed = storyTakeaway(compareStory(w, ['a shoe', 'a ball', 'dance']));
  expect(mixed.title).toBe('You went where my counts could not.'); expect(mixed.body).toContain('1 of your words was not in my counts'); expect(mixed.body).toContain('1 was a word I had counted only a little'); expect(mixed.body).toContain('1 matched my top guess');
  expect(storyTakeaway(compareStory(w, ['pizza', 'a toy', 'dance'])).title).toBe('You took the rarer path.');
  for (const words of [['cake', 'a toy', 'dance'], ['x', 'y', 'z']]) expect(storyTakeaway(compareStory(w, words)).body).not.toMatch(/right answer|correct/i);
  expect(storyTakeaway([]).title).toBe('Your story is waiting.');
 });
});
