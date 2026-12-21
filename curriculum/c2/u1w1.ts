// Bugley Curriculum 2.0 — DRAFT pilot content for Unit 1, Week 1. Not loaded by the app: the app reads lessons from
// the database. This file is the single reviewable source used to (1) build the proposed database rows,
// (2) feed the offline stand-in, and (3) print the educator documents. Draft for founder/educator review.
import type { BandPlan, Item, Plan } from "../../src/lib/lesson";

export const VERSION = "c2-u1w1-0.1.0-draft";
export const IDS = { season: "c2000000-0000-4000-8000-000000000001", unit: "c2000000-0000-4000-8000-000000000101", session: "c2000000-0000-4000-8000-000000010101", act: (n: number) => `c2000000-0000-4000-8000-0000010101${String(n).padStart(2, "0")}` };
type Band = "sprouts" | "explorers" | "builders";
type Step = { key: string; dbStep: "story" | "try" | "make" | "think" | "campfire"; dbKind: "done" | "choice" | "free"; strand: "understand" | "create" | "discern" | "decide"; offscreen?: boolean; title: string; bands: Record<Band, { kid_title: string; instructions: string; minutes: number; item: Item | null }> };
const f = 2 as const;

const sprouts: BandPlan = {
  objectives: [
    { id: "o1", pillar: "understand", can: "I can say what AI is: a machine helper that guesses. It is not alive.", measure: "Shown a device that talks, the child says or picks that AI is a machine made by people, not a living thing." },
    { id: "o2", pillar: "understand", can: "I can tell jobs AI can help with from jobs only people do.", measure: "The child sorts everyday jobs into “AI can help” and “only people”, and picks the right one in a new example." },
    { id: "o3", pillar: "think", can: "I know AI can be wrong, so I look and ask a person.", measure: "When a helper’s guess does not match what the child can see, the child chooses to check and ask a grown-up." },
  ],
  minutes: { child: 18, parent: 3, mission: 10 },
  guide: {
    idea: "AI is a machine helper that makes guesses from lots of examples. It is not alive, it can be wrong, and people decide.",
    say: ["“AI is a machine that guesses. People made it.”", "“It can be wrong, so we look and we ask.”"],
    ask: ["“Is the Guess Box alive? How do you know?”", "“What is something only you can do?”"],
    listen: ["“It’s a machine” or “people made it”.", "Any way of checking: looking again, asking you."],
    myth: "Young children often think a talking device is alive or has feelings. Don’t correct sharply; ask “What makes something alive?” and compare with a pet or a plant.",
  },
  mission: { title: "Machine or Me? hunt", need: [], steps: ["Walk through your home together.", "Find three things a machine helps with (a timer, a light, a phone).", "Find three things only your family does (hugs, jokes, choosing dinner).", "Let your child tell you which pile each one goes in, and why."], talk: "What is one thing you never want a machine to do for you?" },
  next: { o1: "Point at things at home and ask “alive or machine?” Let your child explain.", o2: "Play “AI can help or only people?” with three jobs at dinner.", o3: "Next time a device gets something wrong, say “Oops, it guessed. How can we check?”" },
};
const explorers: BandPlan = {
  objectives: [
    { id: "o1", pillar: "understand", can: "I can explain that AI finds patterns in examples to make guesses. It does not understand or feel.", measure: "The child picks or gives an explanation of AI as a pattern-matching tool, and rejects “it understands” and “it is alive”." },
    { id: "o2", pillar: "learn", can: "I can sort jobs into: AI can help, check it first, and people only.", measure: "The child sorts tasks into three groups with reasons, and names a job that should stay with a person in a new example." },
    { id: "o3", pillar: "think", can: "I can check an AI answer with another source before I trust it.", measure: "Given a confident AI answer, the child chooses a real way to check it (a different source or a person who knows) and says who decides." },
  ],
  minutes: { child: 22, parent: 3, mission: 10 },
  guide: {
    idea: "AI is a tool that finds patterns in huge numbers of examples and uses them to guess. It can sound sure and still be wrong, so we check, and people decide.",
    say: ["“AI can help. I check. People decide.”", "“Sounding sure is not the same as being right.”"],
    ask: ["“How did the Guess Box learn? How is that different from how you learn?”", "“If an AI answer matters, how could we check it?”"],
    listen: ["Patterns or examples, not “it knows everything”.", "A real second source: a book, a trusted site, a person. Asking the same tool again is not checking."],
    myth: "Children this age often believe a confident answer. Practise the pause: “It sounds sure. How do we know?”",
  },
  mission: { title: "The Sure-or-True game", need: ["Paper slips", "A pencil each"], steps: ["Everyone writes three “facts”: two true, one made up.", "Read each one aloud in your most confident voice.", "The others say Trust or Check, and how they would check.", "Reveal the made-up ones. Did sounding sure fool anyone?"], talk: "When is it fine to just trust, and when must we check?" },
  next: { o1: "Ask your child to explain to a sibling or a toy how the Guess Box learned.", o2: "Pick three jobs from your day and sort them together: help, check or people only.", o3: "Look up one fun fact together in two places and compare." },
};
const builders: BandPlan = {
  objectives: [
    { id: "o1", pillar: "understand", can: "I can explain why AI can sound confident and still be wrong.", measure: "The child explains that AI predicts what fits its training examples without checking truth, and separates confidence from correctness." },
    { id: "o2", pillar: "learn", can: "I can decide what to hand to AI, what to check, and what to keep human, including my own learning.", measure: "The child sorts tasks into hand over / use then check / keep human with reasons, and picks a plan that keeps the learning with the learner." },
    { id: "o3", pillar: "think", can: "I can justify a decision about an AI answer using evidence and stakes.", measure: "Given a confident AI claim, the child chooses independent verification, and for a high-stakes case defers to a qualified person." },
  ],
  minutes: { child: 24, parent: 3, mission: 10 },
  guide: {
    idea: "AI systems predict likely answers from training examples. A confidence number shows how well something fits those patterns, not whether it is true. People decide what to hand over, check what comes back, and own the result.",
    say: ["“Confident and correct are different things.”", "“Who is responsible if we use a wrong answer?”"],
    ask: ["“What would you hand to AI, what would you check, and what would you keep human? Why?”", "“What is lost if a tool does your practice for you?”"],
    listen: ["Reasons, not just rules: stakes, evidence, responsibility.", "That learning itself cannot be handed over."],
    myth: "Older children may swing to “AI is always wrong” or “it lies”. Steer toward: it has no intentions; it predicts. The useful skill is deciding when and how to check.",
  },
  mission: { title: "Our family AI agreement, first draft", need: ["One sheet of paper"], steps: ["Each person names one AI feature your family meets (search suggestions, a voice assistant, video recommendations).", "For each, decide together: hand over, check, or keep human.", "Write three family rules from what you decided.", "Everyone signs. You will look at it again at the end of the unit."], talk: "Who is responsible when a tool gets it wrong?" },
  next: { o1: "Ask your child to explain “confident is not correct” using an example of their own.", o2: "Before the next piece of schoolwork, ask: which parts are yours to do, and where could a tool fairly help?", o3: "Pick a claim you hear this week and check it in two independent sources together." },
};

export const plan: Plan = {
  format: f, version: VERSION, key: "u1w1", unitWeeks: 6, topic: "Meet AI: what it can and can’t do", question: "What can AI do, what can’t it do, and who decides?",
  quests: [{ title: "Discover", blurb: "Meet the Guess Box" }, { title: "Practice", blurb: "Sort it and check it" }, { title: "Make & Show", blurb: "Make something, then show what you know" }],
  bands: { sprouts, explorers, builders },
};

const b = (quest: 1 | 2 | 3, phase: Item["phase"], objective?: string) => ({ format: f, quest, phase, ...(objective ? { objective } : {}) });
export const steps: Step[] = [
  { key: "story", dbStep: "story", dbKind: "done", strand: "understand", title: "Bugley and the Guess Box", bands: {
    sprouts: { kid_title: "Bugley and the Guess Box", instructions: "Listen to the story. Tap the arrow to turn the page.", minutes: 3, item: { ...b(1, "discover"), type: "story", pages: [
      { art: "meet", text: "Bugley finds a box in the woods. It blinks! It is a Guess Box. A Guess Box is a kind of AI." },
      { art: "examples", text: "AI is a machine helper. People showed it lots and lots of pictures. Now it can guess." },
      { art: "oops", text: "Bugley holds up a red apple. “Ladybug!” says the Guess Box. Oops! AI guesses. Guesses can be wrong." },
      { art: "decide", text: "The Guess Box is not alive. It cannot hug. It cannot care. People check. People decide." },
    ] } },
    explorers: { kid_title: "Bugley and the Guess Box", instructions: "Read or listen to the story, then turn the page.", minutes: 3, item: { ...b(1, "discover"), type: "story", pages: [
      { art: "meet", text: "Deep in the Glimmerwood, Bugley finds a humming box with a glass eye. A tag says: GUESS BOX, a pretend AI. AI is a tool people build to make smart guesses." },
      { art: "examples", text: "How did it get good at guessing? People showed it thousands of examples: pictures, words, sounds. It found patterns in them. It did not learn by living, the way you do." },
      { art: "oops", text: "Bugley shows it a red apple dotted with rain. “Ladybug!” says the Guess Box, very sure of itself. Red and spotty fit its pattern. It sounded sure, and it was wrong." },
      { art: "decide", text: "The Guess Box can’t feel sorry. It doesn’t know what is true or what matters to you. So Bugley makes a rule: AI can help. I check. People decide." },
    ] } },
    builders: { kid_title: "Bugley and the Guess Box", instructions: "Read the story. Notice what the confidence number does and doesn’t tell you.", minutes: 3, item: { ...b(1, "discover"), type: "story", pages: [
      { art: "meet", text: "Bugley’s find in the Glimmerwood is labelled GUESS BOX: a pretend AI built for practice. Real AI systems work on the same idea. They are software trained on huge numbers of examples to predict a likely answer." },
      { art: "examples", text: "Training means adjusting the system until its predictions match the examples. Nobody teaches it meanings. It has never tasted an apple or met a ladybug. It has only seen how the data usually goes." },
      { art: "oops", text: "So when Bugley shows it a red apple dotted with rain, it answers “Ladybug, 97% sure.” That number measures how well the picture fits its patterns, not whether the answer is true. Confident and correct are different things." },
      { art: "decide", text: "The Guess Box can’t check its own answer, feel responsible, or know what matters to you. That leaves three jobs for people: decide what to hand over, check what comes back, and own the result." },
    ] } },
  } },
  { key: "what", dbStep: "try", dbKind: "choice", strand: "understand", title: "What is AI?", bands: {
    sprouts: { kid_title: "What is AI?", instructions: "What is AI?", minutes: 2, item: { ...b(1, "practice", "o1"), type: "choice", options: [
      { label: "A machine helper that guesses", piece: "guessbox", correct: true, why: "Yes! AI is a machine helper. It makes guesses." },
      { label: "A real, live bug", piece: "bee", correct: false, why: "AI is not alive. It is a machine that people made. Try again!" },
      { label: "Magic", piece: "gem", correct: false, why: "It is not magic. People built it and showed it lots of examples. Try again!" },
    ] } },
    explorers: { kid_title: "What is AI?", instructions: "Which sentence describes AI best?", minutes: 2, item: { ...b(1, "practice", "o1"), type: "choice", options: [
      { label: "A tool that finds patterns in examples to make guesses", correct: true, why: "That’s it. Patterns in, guesses out. Useful, and not always right." },
      { label: "A living brain that understands everything", correct: false, why: "AI isn’t alive and doesn’t understand the way you do. It matches patterns. Have another go." },
      { label: "A book where every answer is already correct", correct: false, why: "AI doesn’t look up guaranteed answers. It predicts, so it can be wrong. Have another go." },
    ] } },
    builders: { kid_title: "Fluent isn’t proof", instructions: "A chatbot writes a smooth, confident paragraph about a river. What does that tell you?", minutes: 2, item: { ...b(1, "practice", "o1"), type: "choice", options: [
      { label: "Only that the words fit patterns it learned. It may still be wrong", correct: true, why: "Exactly. Fluent text shows pattern fit. Truth needs checking." },
      { label: "It must have checked the facts before answering", correct: false, why: "Most AI tools predict likely text; they don’t verify it. Checking is your job. Try again." },
      { label: "It understood the question the way a person would", correct: false, why: "It processed patterns in text. Fluent is not the same as understanding. Try again." },
    ] } },
  } },
  { key: "sort", dbStep: "try", dbKind: "choice", strand: "discern", title: "Sort it", bands: {
    sprouts: { kid_title: "AI or people?", instructions: "Who can do it? Tap a card, then tap a basket.", minutes: 4, item: { ...b(2, "practice", "o2"), type: "sort",
      bins: [{ key: "ai", label: "AI can help", piece: "guessbox" }, { key: "people", label: "Only people", piece: "people" }],
      cards: [
        { key: "picture", label: "Guess what is in a picture", piece: "butterfly", bin: "ai", why: "Yes! AI saw lots of pictures, so it can guess." },
        { key: "hug", label: "Give a real hug", piece: "heart", bin: "people", why: "Hugs are for people. A machine can’t feel." },
        { key: "song", label: "Pick a song you might like", piece: "drums", bin: "ai", why: "AI can pick a song. You choose if you like it!" },
        { key: "private", label: "Keep your name and home private", piece: "backpack", bin: "people", why: "Your name and your home are private. You and your family keep them safe." },
        { key: "many", label: "Sort lots of photos fast", piece: "leaf", bin: "ai", why: "Sorting lots of things fast is a good job for AI." },
        { key: "bedtime", label: "Decide your bedtime", piece: "bed", bin: "people", why: "A grown-up decides bedtime. AI does not decide for your family." },
      ] } },
    explorers: { kid_title: "Help, check or people only?", instructions: "Tap a card, then tap where it belongs.", minutes: 4, item: { ...b(2, "practice", "o2"), type: "sort",
      bins: [{ key: "help", label: "AI can help" }, { key: "check", label: "Check it first" }, { key: "people", label: "People only" }],
      cards: [
        { key: "photos", label: "Sort 1,000 photos into cats and dogs", piece: "cat", bin: "help", why: "Fast pattern work is what AI is good at." },
        { key: "rhymes", label: "Suggest rhyming words for your poem", piece: "storybook", bin: "help", why: "AI can suggest. You still pick the words. It’s your poem." },
        { key: "fact", label: "Give you a fact for a school report", piece: "books", bin: "check", why: "It can answer, and it can be wrong. Check a book or ask someone who knows." },
        { key: "berry", label: "Say whether a wild berry is safe to eat", piece: "strawberry", bin: "check", why: "Never trust a guess with safety. Check with an adult who knows." },
        { key: "fair", label: "Decide who was unfair in an argument", piece: "ball", bin: "people", why: "Being fair means knowing people and caring about them. That’s a human job." },
        { key: "spelling", label: "Do your spelling practice for you", piece: "backpack", bin: "people", why: "It could print letters, but your brain would learn nothing. Practice is yours." },
        { key: "address", label: "Hold on to your full name and address", piece: "bag", bin: "people", why: "Private details stay with you and your family. Don’t type them into an AI tool." },
        { key: "proud", label: "Feel proud of your drawing", piece: "kite", bin: "people", why: "AI has no feelings. The proud feeling is all yours." },
      ] } },
    builders: { kid_title: "Hand over, check or keep human?", instructions: "Place each job. Think about stakes, evidence and who learns.", minutes: 4, item: { ...b(2, "practice", "o2"), type: "sort",
      bins: [{ key: "hand", label: "Hand it to AI" }, { key: "check", label: "Use AI, then check" }, { key: "human", label: "Keep it human" }],
      cards: [
        { key: "titles", label: "Suggest ten title ideas for your comic", bin: "hand", why: "Low stakes, lots of options, and you choose. A good use." },
        { key: "alpha", label: "Put a long word list in alphabetical order", bin: "hand", why: "Mechanical, and easy to confirm at a glance." },
        { key: "summary", label: "Summarise a science article for your project", bin: "check", why: "Summaries can drop or invent details. Compare it with the article." },
        { key: "volcano", label: "Explain why volcanoes erupt", bin: "check", why: "A useful start, but confirm with a trusted source before you repeat it." },
        { key: "spelling", label: "Fix the spelling in your finished story", bin: "check", why: "Helpful, but it can “fix” names or change your meaning. Read every change. It’s still your story." },
        { key: "report", label: "Write your book report so you don’t have to", bin: "human", why: "Then you don’t practise reading, thinking or writing, which is the point. AI can’t learn for you." },
        { key: "forgive", label: "Decide whether to forgive a friend", bin: "human", why: "A judgement about people and values. Advice can come from people who know you; the decision is yours." },
        { key: "blame", label: "Take responsibility if the answer was wrong", bin: "human", why: "Tools can’t be responsible. Whoever uses the answer owns it." },
        { key: "details", label: "Store your full name, school and address", bin: "human", why: "Personal details aren’t the tool’s to keep. Leave them out, and ask a parent before sharing anything about yourself." },
      ] } },
  } },
  { key: "ask", dbStep: "try", dbKind: "choice", strand: "discern", title: "Ask and check", bands: {
    sprouts: { kid_title: "Is it right?", instructions: "Bugley shows the Guess Box his dog. What should Bugley do?", minutes: 2, item: { ...b(2, "practice", "o3"), type: "choice", say: "That is a cat!", options: [
      { label: "Look again and ask a grown-up", piece: "dog", correct: true, why: "Good checking! It is a dog. Look with your own eyes, and ask a person." },
      { label: "Believe it. The box is always right", piece: "cat", correct: false, why: "AI can be wrong. Look again. Is that a cat? Try again!" },
    ] } },
    explorers: { kid_title: "Sure, or true?", instructions: "You ask: “How many legs does a spider have?” What is the smartest move?", minutes: 2, item: { ...b(2, "practice", "o3"), type: "choice", say: "Six. I am 100% sure.", options: [
      { label: "Check a book or ask a grown-up who knows", correct: true, why: "Spiders have eight legs. It sounded sure and was still wrong. Checking caught it." },
      { label: "Write down six. It said 100% sure", correct: false, why: "Sounding sure doesn’t make it right. What could you check it against? Try again." },
      { label: "Ask the same box again and use what it says", correct: false, why: "Asking the same guesser again isn’t checking. You need a different source. Try again." },
    ] } },
    builders: { kid_title: "99% sure?", instructions: "You’re researching for a class poster. What is the best next step?", minutes: 2, item: { ...b(2, "practice", "o3"), type: "choice", say: "The Great Wall of China can be seen from the Moon with the naked eye. Confidence: 99%.", options: [
      { label: "Check two independent, trusted sources before using it", correct: true, why: "This is a well-known myth: the wall can’t be seen from the Moon with the naked eye. The 99% didn’t make it true. Cross-checking did." },
      { label: "Use it. 99% is practically certain", correct: false, why: "The 99% describes pattern fit, not truth. What would actually test the claim? Try again." },
      { label: "Ask the Guess Box whether it’s sure", correct: false, why: "It will likely repeat itself. A system can’t verify its own guess. Try again." },
    ] } },
  } },
  { key: "game", dbStep: "try", dbKind: "done", strand: "discern", title: "Play and spot", bands: {
    sprouts: { kid_title: "Play: Memory Meadow", instructions: "Want to play? This part is extra.", minutes: 4, item: { ...b(2, "practice"), optional: true, type: "connect", game: "memory_meadow", name: "Memory Meadow", look: "Bugley guesses which bugs match. Catch him when he is wrong!" } },
    explorers: { kid_title: "Play: Dragon Catch", instructions: "An extra game that fits this lesson. You can skip it.", minutes: 4, item: { ...b(2, "practice"), optional: true, type: "connect", game: "dragon_catch", name: "Dragon Catch", look: "The camera is a pretend AI. It will call things dragons that aren’t. Catching its mistakes is you checking." } },
    builders: { kid_title: "Play: Mystery Manor", instructions: "An optional game that fits this lesson.", minutes: 4, item: { ...b(2, "practice"), optional: true, type: "connect", game: "mystery_manor", name: "Mystery Manor", look: "A pretend AI detective sounds very sure. Test the clues before you believe it: confidence isn’t evidence." } },
  } },
  { key: "make", dbStep: "make", dbKind: "done", strand: "create", offscreen: true, title: "Make it yourself", bands: {
    sprouts: { kid_title: "Draw: Me and a helper", instructions: "Time to make something with your own hands. No screen!", minutes: 5, item: { ...b(3, "apply"), type: "make", steps: ["Get paper and crayons.", "Draw yourself doing something you are good at.", "Draw a helper machine next to you."], keep: "Show your drawing to your grown-up. Keep it in your Bugley folder." } },
    explorers: { kid_title: "Make: my three-part poster", instructions: "Make this by hand. It’s your thinking, so no AI.", minutes: 6, item: { ...b(3, "apply"), type: "make", steps: ["Fold a page into three parts: AI CAN HELP, CHECK IT, PEOPLE ONLY.", "Write or draw two things in each part. Use your own ideas, not the ones from the game.", "Sign it. It’s your work."], keep: "Put it where your family can see it, or keep it in your Bugley folder." } },
    builders: { kid_title: "Write: my AI rules card", instructions: "Write this by hand, in your own words, without AI.", minutes: 6, item: { ...b(3, "apply"), type: "make", steps: ["On a card, write three rules for yourself: one thing you’d hand to AI, one you’d always check, one you’ll keep human.", "Add a reason after each rule in one sentence.", "Sign and date it."], keep: "Keep the card for your Bugley portfolio. You’ll come back to it at the end of the unit." } },
  } },
  { key: "reflect", dbStep: "think", dbKind: "free", strand: "decide", title: "Think back", bands: {
    sprouts: { kid_title: "What will you remember?", instructions: "Pick the one you want to remember.", minutes: 1, item: { ...b(3, "reflect"), type: "reflect", own: false, starters: [{ label: "AI can be wrong", piece: "apple" }, { label: "People decide", piece: "people" }, { label: "I can do lots by myself", piece: "kite" }] } },
    explorers: { kid_title: "What will you remember?", instructions: "Pick the thought that fits you best. Add your own words on your paper if you like.", minutes: 1, item: { ...b(3, "reflect"), type: "reflect", own: false, starters: [{ label: "It surprised me that AI can sound sure and be wrong." }, { label: "I’ll check answers with another source." }, { label: "My practice and my decisions stay mine." }] } },
    builders: { kid_title: "What changed your thinking?", instructions: "Pick the line closest to your own view. Add your own words on your paper if you like.", minutes: 1, item: { ...b(3, "reflect"), type: "reflect", own: false, starters: [{ label: "Confidence isn’t correctness." }, { label: "I’ll check with a second source." }, { label: "My learning and my decisions stay mine." }] } },
  } },
  { key: "show1", dbStep: "try", dbKind: "choice", strand: "understand", title: "Show what you know 1", bands: {
    sprouts: { kid_title: "Show what you know", instructions: "A tablet talks. It tells you a story. Is it alive?", minutes: 1, item: { ...b(3, "show", "o1"), type: "choice", options: [
      { label: "No. It is a machine", piece: "guessbox", correct: true, why: "Right! It can talk, but it is a machine. People made it." },
      { label: "Yes. It talks, so it is alive", piece: "frog", correct: false, why: "Talking does not make it alive. Think about who made it." },
    ] } },
    explorers: { kid_title: "Show what you know", instructions: "Maya says: “The homework helper understands me. It’s basically alive.” What would you tell her?", minutes: 1, item: { ...b(3, "show", "o1"), type: "choice", options: [
      { label: "It matches patterns from examples. It doesn’t understand or feel", correct: true, why: "Yes. It can sound friendly because of patterns in words, not because it understands." },
      { label: "She’s right. If it chats, it understands", correct: false, why: "Chatting comes from word patterns. Think about how the Guess Box learned." },
      { label: "It’s alive, but only when it’s switched on", correct: false, why: "Switched on or off, it’s a tool people built. Think about how the Guess Box learned." },
    ] } },
    builders: { kid_title: "Show what you know", instructions: "Why can an AI system be confidently wrong?", minutes: 1, item: { ...b(3, "show", "o1"), type: "choice", options: [
      { label: "It predicts what usually fits its training examples, without checking truth", correct: true, why: "Yes. Confidence reflects pattern fit. Nothing in that step checks the facts." },
      { label: "It gets tired after too many questions", correct: false, why: "Software doesn’t tire. Think about what the 97% in the story measured." },
      { label: "It lies on purpose to trick people", correct: false, why: "It has no intentions of its own. Think about what the 97% in the story measured." },
    ] } },
  } },
  { key: "show2", dbStep: "try", dbKind: "choice", strand: "discern", title: "Show what you know 2", bands: {
    sprouts: { kid_title: "Show what you know", instructions: "Who can tuck you in and say “I love you”?", minutes: 1, item: { ...b(3, "show", "o2"), type: "choice", options: [
      { label: "A person who loves me", piece: "heart", correct: true, why: "Yes! Love and cuddles come from people." },
      { label: "An AI helper", piece: "guessbox", correct: false, why: "A machine can say words, but it cannot love. Who can?" },
    ] } },
    explorers: { kid_title: "Show what you know", instructions: "Which job should stay with a person?", minutes: 1, item: { ...b(3, "show", "o2"), type: "choice", options: [
      { label: "Deciding how to say sorry to a friend", correct: true, why: "Yes. Saying sorry takes care and knowing your friend. That’s yours." },
      { label: "Sorting a big photo album by colour", correct: false, why: "That’s pattern work, a fine job for AI. Which one needs a person’s heart?" },
      { label: "Suggesting names for a pet hamster", correct: false, why: "Suggestions are fine, because you choose in the end. Which one needs a person’s heart?" },
    ] } },
    builders: { kid_title: "Show what you know", instructions: "Jordan has a history essay due. Which plan keeps the learning his?", minutes: 1, item: { ...b(3, "show", "o2"), type: "choice", options: [
      { label: "Write the draft himself, then ask for feedback and check the suggestions", correct: true, why: "Yes. He does the thinking and writing; the tool only reviews, and he checks it." },
      { label: "Have AI write it, then change a few words", correct: false, why: "Swapping words isn’t writing. Who did the thinking in that plan?" },
      { label: "Have AI write it and read it once before handing in", correct: false, why: "Reading it once doesn’t build the skill. Who did the thinking in that plan?" },
    ] } },
  } },
  { key: "show3", dbStep: "try", dbKind: "choice", strand: "decide", title: "Show what you know 3", bands: {
    sprouts: { kid_title: "Show what you know", instructions: "You see rain on the window. What do you do?", minutes: 1, item: { ...b(3, "show", "o3"), type: "choice", say: "It is sunny today!", options: [
      { label: "Trust my eyes and tell a grown-up", piece: "umbrella", correct: true, why: "Yes! You checked. You can see the rain. The helper guessed wrong." },
      { label: "Go out with no coat", piece: "sunglasses", correct: false, why: "Check first! Look at the window. What do you see?" },
    ] } },
    explorers: { kid_title: "Show what you know", instructions: "A cooking helper sounds very confident. What do you do?", minutes: 1, item: { ...b(3, "show", "o3"), type: "choice", say: "Bake the cookies at 900 degrees for 2 hours.", options: [
      { label: "Stop and check the recipe with a grown-up", correct: true, why: "Yes. That would burn everything. A recipe and a grown-up are real checks." },
      { label: "Do it. It’s a cooking helper, so it must know", correct: false, why: "Helpers guess, and guesses can be wrong. What would be a real check?" },
      { label: "Ask it to say it again", correct: false, why: "Hearing the same guess twice isn’t checking. What would be a real check?" },
    ] } },
    builders: { kid_title: "Show what you know", instructions: "An AI tool looks at a mushroom from the garden. What is the most defensible decision?", minutes: 1, item: { ...b(3, "show", "o3"), type: "choice", say: "Safe to eat. Confidence: 95%.", options: [
      { label: "Don’t eat it. Ask a qualified adult", correct: true, why: "Yes. When a mistake could hurt someone, a guess isn’t enough, however confident." },
      { label: "Eat a small piece. 95% is high", correct: false, why: "The number is pattern fit, not safety. What do the stakes call for?" },
      { label: "Ask a second AI tool and go with the majority", correct: false, why: "Two guessers can share the same blind spot. What do the stakes call for?" },
    ] } },
  } },
  { key: "mission", dbStep: "campfire", dbKind: "done", strand: "decide", offscreen: true, title: "Family mission", bands: Object.fromEntries((["sprouts", "explorers", "builders"] as const).map((band) => { const m = plan.bands[band].mission; return [band, { kid_title: m.title, instructions: `${m.steps.join(" ")} Then talk: ${m.talk}`, minutes: plan.bands[band].minutes.mission, item: null }]; })) as Step["bands"] },
];

const PRIMER = "This week your family meets AI as a tool that guesses from examples. It can help, it can be wrong, and people decide. Your child hears a short story, sorts jobs for AI and for people, practises checking a confident answer, makes something by hand, and then shows what they understood. Your part takes about three minutes: read the guide, ask one question, and try the optional family mission.";
/** The week in the shape the app reads from the database (a published season with its unit, session and activities). */
export function weekTree(published = true) {
  return { id: IDS.season, number: 3, title: "Bugley AI Literacy (draft)", kind: "series", published, units: [{
    id: IDS.unit, number: 1, title: "Meet AI", published: true, lead_strand: "understand", family_question: plan.question, dinner_question: "Is the Guess Box alive? How do you know?",
    story_prompt: "Bugley and the Guess Box", mission_project: "Make a family “AI can help / we check / people decide” page for your home.", badge_name: "Meet AI", badge_description: "Finished all six weeks of Meet AI.", journal_prompt: "Draw or write one thing AI can help with and one thing you will always do yourself.",
    sessions: [{ id: IDS.session, week_number: 1, title: plan.topic, parent_primer: PRIMER, script: JSON.stringify(plan), source_news_id: null, printables: [],
      activities: steps.map((s, i) => ({ id: IDS.act(i + 1), position: i + 1, title: s.title, strand: s.strand, step: s.dbStep, kind: s.dbKind, offscreen: !!s.offscreen,
        activity_versions: (["sprouts", "explorers", "builders"] as const).map((band) => { const v = s.bands[band]; return { age_band: band, kid_title: v.kid_title, instructions: v.instructions, minutes: v.minutes, choices: v.item ?? [] }; }) })) }],
  }] };
}
