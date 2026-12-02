#!/usr/bin/env node
// Builds 100 quiz episodes (ids 7+) from scripts/quiz_bank/* into quiz_manifest.json.
// Deterministic: the same inputs always give the same manifest, so a data fix only changes the
// episodes it touches. Hand-written episodes (no `generated` flag) are left exactly as they are.
//   node scripts/generate_quiz_bank.js            # rewrite generated episodes
//   node scripts/generate_quiz_bank.js --dry-run  # print the schedule only
import fs from 'node:fs';
import path from 'node:path';
import { FLAG_COUNTRIES, FAKES } from './quiz_bank/flags.js';
import { EVENTS, PAIRS } from './quiz_bank/events.js';
import geography from './quiz_bank/trivia_geography.js';
import science from './quiz_bank/trivia_science.js';
import history from './quiz_bank/trivia_history.js';
import animals from './quiz_bank/trivia_animals.js';
import space from './quiz_bank/trivia_space.js';
import bodyFood from './quiz_bank/trivia_body_food.js';
import general from './quiz_bank/trivia_general.js';

const MANIFEST = path.resolve('quiz_manifest.json');
const FIRST_ID = 7;
const COUNTS = { genius_math: 30, which_came_first: 15, flag_quiz: 15, spot_the_fake_flag: 14, trivia_gauntlet: 26 };
const DIFF5 = ['EASY', 'MEDIUM', 'HARD', 'VERY HARD', 'ONLY 1%'];
const TRIVIA = {
  geography: { icon: '📍', qs: geography }, science: { icon: '🧬', qs: science }, history: { icon: '🏛️', qs: history },
  animals: { icon: '🐾', qs: animals }, space: { icon: '🚀', qs: space }, 'body & food': { icon: '🍎', qs: bodyFood }, general: { icon: '🧠', qs: general }
};

// ---------- deterministic helpers ----------
function rng(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return next;
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const nice = (n) => { const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
function spread(answer, ...cands) { // 3 distinct distractors, none equal to the answer
  const out = [];
  for (const c of cands) if (c !== answer && !out.includes(c) && c > 0) out.push(c);
  for (let d = 1; out.length < 3; d++) for (const c of [answer + d, answer - d]) if (out.length < 3 && c !== answer && c > 0 && !out.includes(c)) out.push(c);
  return out.slice(0, 3);
}

// ---------- genius_math ----------
const SYMBOL_SETS = [['🍎', '🍌', '🍇'], ['🍕', '🍔', '🍟'], ['🐱', '🐶', '🐭'], ['⚽', '🏀', '🎾'], ['🚗', '🚌', '🚲'], ['🌞', '🌙', '⭐'], ['🎃', '👻', '🍬'], ['🐸', '🦆', '🐢'], ['🍩', '🍪', '🧁'], ['🚀', '🛸', '🌍']];
function fruitPuzzle(r, variant) {
  const [A, B, C] = r.pick(SYMBOL_SETS);
  if (variant === 0) {
    const a = r.int(3, 12), b = r.int(2, 9), c = r.int(1, b - 1);
    const ans = c + a * b;
    return { lines: [`${A} + ${A} + ${A} = ${3 * a}`, `${A} + ${B} + ${B} = ${a + 2 * b}`, `${B} − ${C} = ${b - c}`, `${C} + ${A} × ${B} = ?`],
      ans, dis: spread(ans, (c + a) * b, c + a + b, ans + 10), why: 'Multiplication comes first.',
      breakdown: `${A} = ${a}, ${B} = ${b}, ${C} = ${c}  →  ${c} + (${a} × ${b}) = ${ans}`, values: { [A]: a, [B]: b, [C]: c } };
  }
  if (variant === 1) {
    const a = r.int(2, 9), b = r.int(2, 9), c = r.int(2, 9);
    const ans = a + b * c;
    return { lines: [`${A} × ${A} = ${a * a}`, `${A} + ${B} = ${a + b}`, `${B} × ${C} = ${b * c}`, `${A} + ${B} × ${C} = ?`],
      ans, dis: spread(ans, (a + b) * c, a + b + c, ans - 1), why: 'Multiply before you add.',
      breakdown: `${A} = ${a}, ${B} = ${b}, ${C} = ${c}  →  ${a} + (${b} × ${c}) = ${ans}`, values: { [A]: a, [B]: b, [C]: c } };
  }
  const b = r.int(2, 8), a = b + r.int(1, 6), c = r.int(1, 9);
  const ans = a * b - c;
  return { lines: [`${A} + ${B} = ${a + b}`, `${A} − ${B} = ${a - b}`, `${B} × ${C} = ${b * c}`, `${A} × ${B} − ${C} = ?`],
    ans, dis: spread(ans, a * (b - c), a * b + c, ans + 2), why: 'Multiply first, then subtract.',
    breakdown: `${A} = ${a}, ${B} = ${b}, ${C} = ${c}  →  (${a} × ${b}) − ${c} = ${ans}`, values: { [A]: a, [B]: b, [C]: c } };
}
const SEQS = [
  (r) => { const s = r.int(1, 4); const seq = [0, 1, 2, 3, 4, 5].map((i) => (s + i) ** 2); return { seq, why: 'They are square numbers.' }; },
  (r) => { const s = r.int(1, 4); const seq = [0, 1, 2, 3, 4, 5].map((i) => (s + i) * (s + i + 1)); return { seq, why: 'Each is n times n plus one.' }; },
  (r) => { const a = r.int(1, 3); const seq = [0, 1, 2, 3, 4, 5].map((i) => a * 2 ** i); return { seq, why: 'Each number doubles.' }; },
  (r) => { const s = r.int(1, 3); const seq = [0, 1, 2, 3, 4, 5].map((i) => ((s + i) * (s + i + 1)) / 2); return { seq, why: 'Add 2, then 3, then 4, and so on.' }; },
  (r) => { const seq = [r.int(1, 3), r.int(2, 5)]; while (seq.length < 6) seq.push(seq.at(-1) + seq.at(-2)); return { seq, why: 'Add the two numbers before it.' }; },
  (r) => { let x = r.int(1, 5), g = r.int(2, 4); const seq = [x]; for (let i = 0; i < 5; i++) { x += g; g += 1; seq.push(x); } return { seq, why: 'The gap grows by one each time.' }; },
  (r) => { let x = r.int(1, 3); const seq = [x]; for (let i = 0; i < 5; i++) { x = 2 * x + 1; seq.push(x); } return { seq, why: 'Double it and add one.' }; }
];
function sequencePuzzle(r) {
  const { seq, why } = r.pick(SEQS)(r);
  const ans = seq[5], gap = seq[5] - seq[4];
  return { lines: ['WHAT COMES NEXT?', `${seq.slice(0, 5).join(', ')}, ?`], ans, dis: spread(ans, seq[4] + (seq[4] - seq[3]), ans + gap, seq[4] * 2), why,
    breakdown: `${seq.slice(0, 5).join(', ')}  →  ${ans}`, sequence: seq };
}
function mentalPuzzle(r, kind) {
  if (kind === 0) {
    const p = r.pick([15, 20, 30, 40, 60, 75]), n = r.pick([40, 80, 120, 160, 200, 240]);
    const ans = (p * n) / 100;
    return { lines: ['QUICK MATH', `${p}% of ${n} = ?`], ans, dis: spread(ans, p, n - p, ans + n / 10), why: `Ten percent is ${n / 10}.`, breakdown: `10% of ${n} is ${n / 10}, so ${p}% is ${ans}`, expr: `${p}/100*${n}` };
  }
  if (kind === 1) {
    const a = r.int(11, 19), b = a - 1;
    const ans = a + b;
    return { lines: ['QUICK MATH', `${a}² − ${b}² = ?`], ans, dis: spread(ans, 1, a * 2, ans + 2), why: 'It is just a plus b.', breakdown: `${a}² − ${b}² = (${a} − ${b}) × (${a} + ${b}) = ${ans}`, expr: `${a}*${a}-${b}*${b}` };
  }
  if (kind === 2) {
    const a = r.int(6, 9), b = r.int(6, 9), c = r.int(3, 5), d = r.int(3, 6);
    const ans = a * b - c * d;
    return { lines: ['QUICK MATH', `${a} × ${b} − ${c} × ${d} = ?`], ans, dis: spread(ans, (a * b - c) * d, a * (b - c) * d, ans + 1), why: 'Multiply before you subtract.', breakdown: `${a * b} − ${c * d} = ${ans}`, expr: `${a}*${b}-${c}*${d}` };
  }
  if (kind === 3) {
    const n = r.int(4, 7);
    const ans = n + 1;
    return { lines: [Array(n).fill('1').join(' + '), '+ 1 × 0 + 1 = ?'], ans, dis: spread(ans, 0, n + 2, 1), why: 'Only one term is multiplied by zero.', breakdown: `${n} ones + 0 + 1 = ${ans}`, expr: `${Array(n).fill('1').join('+')}+1*0+1` };
  }
  const n = r.pick([80, 160, 240, 320, 400]);
  const ans = n / 8;
  return { lines: ['QUICK MATH', `½ of ¼ of ${n} = ?`], ans, dis: spread(ans, n / 4, n / 2, n / 16), why: 'A half of a quarter is an eighth.', breakdown: `¼ of ${n} is ${n / 4}, half of that is ${ans}`, expr: `${n}/8` };
}
function mathEpisode(k, id) {
  const r = rng(id * 7919 + 11);
  const puzzles = [fruitPuzzle(r, 0), sequencePuzzle(r), mentalPuzzle(r, k % 5), fruitPuzzle(r, 1 + (k % 2)), k % 3 === 0 ? mentalPuzzle(r, 3) : fruitPuzzle(r, 2)];
  const asks = ['Only one percent solve all five. Solve this in five seconds!', 'Number two. What comes next?', 'Number three. No calculator!', 'Number four. Watch the order of operations.', 'Last one. Only one percent get this!'];
  const questions = puzzles.map((p, i) => ({
    difficulty: DIFF5[i], options: r.shuffle([String(p.ans), ...p.dis.map(String)]), answer: String(p.ans),
    ask_voice: asks[i], reveal_voice: `${p.ans}! ${p.why}`, lines: p.lines, breakdown: p.breakdown,
    ...(p.values ? { values: p.values } : {}), ...(p.expr ? { expr: p.expr } : {}), ...(p.sequence ? { sequence: p.sequence } : {})
  }));
  const hooks = ['ONLY 1% SOLVE ALL 5! 🧠', 'NO CALCULATOR ALLOWED 🧮', '99% FAIL QUESTION 4 ⚡', 'ARE YOU SMARTER THAN A 10-YEAR-OLD? 🧠'];
  const titles = ['Only 1% Can Solve All 5 Math Puzzles 🧠⚡', 'Solve This Without a Calculator 🧮 (99% Fail)', 'Emoji Math: Question 4 Breaks Everyone 🍎🍌', 'Are You Smarter Than a 10-Year-Old? Math Test 🧠'];
  const pal = [['#0f2027', '#040b0e', '#10b981'], ['#1e1b4b', '#06061a', '#a78bfa'], ['#042f2e', '#021413', '#2dd4bf'], ['#1f1300', '#0a0600', '#fbbf24']][k % 4];
  return episode(id, 'genius_math', {
    title: `${titles[k % 4]} #${k + 1} #shorts`, hook: hooks[k % 4], pal,
    description: 'Five math puzzles, five seconds each. Question 4 catches almost everyone.\n\nComment your score 👇 No calculators!\n\n#math #mathpuzzle #iqtest #braintest #quiz #riddle #shorts',
    quiz: { title: 'GENIUS MATH', hook_voice: 'Only one percent solve all five.', outro_voice: 'How many did you solve? Comment your score.', count_sec: 5, questions }
  });
}

// ---------- which_came_first ----------
function gapText(years) {
  if (years >= 1e6) return `${Math.round(years / 1e6)} million years`;
  if (years < 1 / 12) return 'Just days';
  if (years < 1) return `${Math.max(1, Math.round(years * 12))} months`;
  if (years < 2) return 'About a year';
  if (years < 20) return `${Math.round(years)} years`;
  return `About ${nice(years)} years`;
}
function cameFirstEpisode(k, id) {
  const r = rng(id * 104729 + 3);
  const pairs = rng(424242).shuffle(PAIRS).slice(k * 5, k * 5 + 5); // one fixed deal of the deck, 5 pairs per episode
  const qs = pairs.map(([ka, kb]) => {
    const A = EVENTS[ka], B = EVENTS[kb];
    const first = A.date < B.date ? 'A' : 'B', W = first === 'A' ? A : B;
    const gap = Math.abs(A.date - B.date);
    return { A, B, first, W, gap, ka, kb };
  }).sort((x, y) => y.gap - x.gap); // big gaps feel easier; the close calls go last
  const questions = qs.map((q, i) => ({
    difficulty: DIFF5[i], options: ['A', 'B'], answer: q.first,
    ask_voice: i === 0 ? `Which came first? ${cap(q.A.say)}, or ${q.B.say}?` : i === 4 ? `Last one. Only one percent get this. ${cap(q.A.say)}, or ${q.B.say}?` : `Number ${['one', 'two', 'three', 'four'][i]}. ${cap(q.A.say)}, or ${q.B.say}?`,
    reveal_voice: `${cap(q.W.say)}! ${gapText(q.gap)} earlier.`,
    fact: `${gapText(q.gap)} apart`,
    card_a: { title: q.A.title, date: q.A.label, emoji: q.A.emoji, key: q.ka },
    card_b: { title: q.B.title, date: q.B.label, emoji: q.B.emoji, key: q.kb }
  }));
  const hooks = ['WHICH CAME FIRST? ⏳', '99% GET #5 WRONG ⏳', 'HISTORY IS WEIRDER THAN YOU THINK ⏳', 'OLDER THAN YOU THINK ⏳'];
  const titles = ['Which Came First? 99% Get #5 Wrong ⏳', 'History Quiz: Older Than You Think ⏳', 'Which Came First? Your Brain Will Lie to You ⏳', 'Timeline Quiz: Only 1% Get 5/5 ⏳'];
  const pal = [['#0b1b2b', '#03080e', '#38bdf8'], ['#2a1205', '#0d0601', '#fb923c'], ['#1a1033', '#070312', '#c084fc'], ['#0f2a1e', '#04110b', '#4ade80']][k % 4];
  return episode(id, 'which_came_first', {
    title: `${titles[k % 4]} #${k + 1} #shorts`, hook: hooks[k % 4], pal,
    description: 'Two events. Which one happened first? The last one fools almost everyone.\n\nComment your score 👇\n\n#history #quiz #trivia #whichcamefirst #facts #shorts',
    quiz: { title: 'WHICH CAME FIRST?', hook_voice: 'Which came first?', outro_voice: 'How many did you get? Comment your score.', ask_sec: 2.8, reveal_sec: 2.2, questions }
  });
}

// ---------- flag_quiz ----------
const FLAG_RANK = { Japan: 1, USA: 1, France: 1, Italy: 2, Germany: 2, Brazil: 2, Spain: 2, Switzerland: 2, Greece: 3, Netherlands: 3, Ireland: 3, Belgium: 3, Argentina: 3, Poland: 3, Ukraine: 3, Sweden: 4, Denmark: 4, Norway: 4, Finland: 4, Austria: 5 };
function flagEpisode(k, id) {
  const r = rng(id * 7 + 101);
  const names = FLAG_COUNTRIES.map((c) => c.name);
  const chosen = r.shuffle(FLAG_COUNTRIES).slice(0, 5).sort((a, b) => FLAG_RANK[a.name] - FLAG_RANK[b.name]);
  const questions = chosen.map((c, i) => {
    const pool = c.confusable.filter((n) => n !== c.name);
    const extra = r.shuffle(names.filter((n) => n !== c.name && !pool.includes(n)));
    const dis = r.shuffle(pool).slice(0, 3);
    while (dis.length < 3) dis.push(extra.pop());
    return { answer: c.name, emoji: c.emoji, difficulty: DIFF5[i], options: r.shuffle([c.name, ...dis]) };
  });
  const hardest = chosen[4].name;
  const hooks = ['ONLY 1% GET 5/5 🌍', `CAN YOU SPOT ${hardest.toUpperCase()}? 🌍`, '3 SECONDS PER FLAG 🌍', '99% FAIL THE LAST ONE 🌍'];
  const titles = [`Guess the Flag: Only 1% Get 5/5 🌍`, `Can You Spot the ${hardest} Flag? 🌍`, `Guess the Flag in 3 Seconds 🌍 (99% Fail #5)`, `Flag Quiz: ${chosen[0].name} is Easy, #5 is Not 🌍`];
  const pal = [['#1b1340', '#06060f', '#38bdf8'], ['#0c2340', '#040c18', '#60a5fa'], ['#2b0f2a', '#100410', '#f472b6'], ['#102a12', '#050e06', '#86efac']][k % 4];
  return episode(id, 'flag_quiz', {
    title: `${titles[k % 4]} #${k + 1} #shorts`, hook: hooks[k % 4], pal,
    description: 'Name all 5 flags before the timer hits zero. It starts easy… the last one fools almost everyone.\n\nComment your score 👇 Be honest!\n\n#guesstheflag #flagquiz #geography #quiz #trivia #flags #shorts',
    quiz: { title: 'GUESS THE FLAG', hook_voice: ['Only one percent get all five.', `Can you spot ${hardest}?`, 'Three seconds per flag.', 'Ninety-nine percent fail the last one.'][k % 4], questions }
  });
}

// ---------- spot_the_fake_flag ----------
function fakeFlagEpisode(k, id) {
  const r = rng(id * 13 + 5);
  const fakes = r.shuffle(Object.keys(FAKES)).slice(0, 5);
  const asks = ['Which flag is fake?', 'Number two. Spot the fake.', 'Number three. One of these is wrong.', 'Number four. Look closely.', 'Last one. Only one percent spot this.'];
  const questions = fakes.map((fake, i) => {
    const me = FLAG_COUNTRIES.find((c) => c.name === fake);
    const family = FLAG_COUNTRIES.filter((c) => c.name !== fake && c.family === me.family);
    const others = r.shuffle(FLAG_COUNTRIES.filter((c) => c.name !== fake && c.family !== me.family));
    const companions = r.shuffle(family).slice(0, i >= 3 ? 3 : 1); // late questions: all look-alikes
    while (companions.length < 3) companions.push(others.pop());
    const cards = r.shuffle([{ country: fake, is_fake: true, fake_type: FAKES[fake].type }, ...companions.map((c) => ({ country: c.name, is_fake: false }))])
      .map((c, j) => ({ label: 'ABCD'[j], ...c }));
    const answer = cards.find((c) => c.is_fake).label;
    return { difficulty: DIFF5[i], options: ['A', 'B', 'C', 'D'], answer, fake_country: fake, fake_reason: FAKES[fake].reason,
      ask_voice: i === 0 ? `One of these flags is fake. ${asks[0]}` : asks[i], reveal_voice: `Option ${answer}! ${FAKES[fake].voice}`, cards };
  });
  const hooks = ['ONE OF THESE IS FAKE! 🔍', 'SPOT THE MISTAKE 🔍', 'ONLY 1% FIND ALL 5 🔍', 'EVERY ROW HAS A FAKE 🔍'];
  const titles = ['Spot the Fake Flag: Only 1% Find All 5 🔍', 'One Flag Is Wrong. Can You See It? 🔍', 'Fake Flag Challenge: 99% Miss #4 🔍', 'Spot the Mistake: 5 Flags, 5 Fakes 🔍'];
  const pal = [['#1e0b36', '#070210', '#f43f5e'], ['#2b1a06', '#0f0902', '#fb923c'], ['#06243a', '#020d16', '#22d3ee'], ['#231010', '#0d0404', '#f87171']][k % 4];
  return episode(id, 'spot_the_fake_flag', {
    title: `${titles[k % 4]} #${k + 1} #shorts`, hook: hooks[k % 4], pal,
    description: 'Four flags. One has a mistake. Can you spot it before the timer runs out?\n\nComment your score 👇\n\n#flags #spotthedifference #geography #quiz #trivia #shorts',
    quiz: { title: 'SPOT THE FAKE FLAG', hook_voice: 'One of these flags is fake.', outro_voice: 'How many did you spot? Comment your score.', questions }
  });
}

// ---------- trivia_gauntlet ----------
const PASS = ['99% PASS', '85% PASS', '70% PASS', '50% PASS', '30% PASS', '15% PASS', '5% PASS', '1% PASS'];
const used = new Set(); // question text, across all gauntlet episodes
function gauntletEpisode(k, id) {
  const cats = Object.keys(TRIVIA);
  const order = cats.slice(k % cats.length).concat(cats.slice(0, k % cats.length));
  const questions = [];
  for (let level = 0; level < 8; level++) {
    const target = level / 7;
    let best = null;
    for (let c = 0; c < cats.length && !best; c++) { // rotate categories; fall through when one runs dry
      const cat = order[(level + c) % cats.length];
      const { qs, icon } = TRIVIA[cat];
      const cands = qs.map((q, i) => ({ q, d: i / (qs.length - 1), cat, icon })).filter((x) => !used.has(x.q.q));
      if (!cands.length) continue;
      best = cands.sort((x, y) => Math.abs(x.d - target) - Math.abs(y.d - target))[0];
    }
    if (!best) throw new Error(`trivia bank ran out at episode ${id} level ${level + 1}`);
    used.add(best.q.q);
    const { q, cat, icon } = best;
    const img = q.img && fs.existsSync(path.resolve('assets/images', q.img)) ? `assets/images/${q.img}` : null;
    questions.push({
      level: `LEVEL ${level + 1}`, difficulty: PASS[level], category: cap(cat), sticker: `${icon} ${cat.toUpperCase()}`,
      question: q.q, emoji: q.e, ...(img ? { image_path: img } : {}), options: q.o, answer: q.a,
      ask_voice: `Level ${level + 1}. ${q.q}`, reveal_voice: `${q.a}. ${q.why}`, reveal_explanation: q.why
    });
  }
  const hooks = ['HOW FAR CAN YOU GET? 🧠', 'ONLY 1% REACH LEVEL 8 🧠', '99% FAIL LEVEL 7 🧠', 'THE 70-SECOND IQ TEST 🧠'];
  const titles = ['Can You Beat All 8 Levels? Trivia Gauntlet 🧠', 'Only 1% Reach Level 8: Trivia Test 🧠', '99% Fail Level 7 of This Trivia Test 🧠', 'The 70-Second IQ Test: How Far Can You Get? 🧠'];
  const pal = [['#0f172a', '#020617', '#38bdf8'], ['#1a0b2e', '#080214', '#c084fc'], ['#052e16', '#02140a', '#4ade80'], ['#2a1a05', '#0f0902', '#fbbf24']][k % 4];
  return episode(id, 'trivia_gauntlet', {
    title: `${titles[k % 4]} #${k + 1} #shorts`, hook: hooks[k % 4], pal,
    description: 'Eight levels, each harder than the last. What level knocked you out?\n\nComment your level (1-8) 👇\n\n#quiz #trivia #generalknowledge #iqtest #brainteaser #shorts',
    quiz: { title: '8-LEVEL TRIVIA TEST', hook_voice: ['Can you beat all eight levels?', 'Only one percent reach level eight.', 'Ninety-nine percent fail level seven.', 'The seventy second I.Q. test. Ready?'][k % 4],
      outro_voice: 'What level did you reach? Comment your score.', ask_sec: 3.2, count_sec: 2.7, reveal_sec: 2.6, first_extra_sec: 1.2, outro_sec: 3.6, questions }
  });
}

function episode(id, archetype, { title, hook, pal, description, quiz }) {
  return { id, title, archetype, generated: true, hook_text: hook, description,
    color_palette: { bg_top: pal[0], bg_bottom: pal[1], accent: pal[2] }, quiz: { hook_text: hook, ...quiz } };
}

// ---------- schedule & write ----------
export function buildEpisodes() {
  used.clear();
  const builders = { genius_math: mathEpisode, which_came_first: cameFirstEpisode, flag_quiz: flagEpisode, spot_the_fake_flag: fakeFlagEpisode, trivia_gauntlet: gauntletEpisode };
  const slots = [];
  for (const [f, n] of Object.entries(COUNTS)) for (let k = 0; k < n; k++) slots.push({ f, k, at: (k + 0.5) / n });
  slots.sort((a, b) => a.at - b.at || a.f.localeCompare(b.f)); // even interleave: no format twice in a row
  return slots.map((s, i) => builders[s.f](s.k, FIRST_ID + i));
}

if (process.argv[1] && process.argv[1].endsWith('generate_quiz_bank.js')) {
  const episodes = buildEpisodes();
  if (process.argv.includes('--dry-run')) {
    episodes.forEach((e) => console.log(`${String(e.id).padStart(3)}  ${e.archetype.padEnd(20)} ${e.title}`));
  } else {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
    const kept = manifest.filter((v) => !v.generated);
    const clash = kept.find((v) => v.id >= FIRST_ID);
    if (clash) throw new Error(`hand-written episode ${clash.id} sits in the generated id range (>= ${FIRST_ID})`);
    // keep upload bookkeeping of a generated episode that already went out
    const prev = new Map(manifest.filter((v) => v.generated).map((v) => [v.id, v]));
    for (const e of episodes) for (const f of ['youtube_id', 'uploaded_at', 'publish_at']) if (prev.get(e.id)?.[f]) e[f] = prev.get(e.id)[f];
    fs.writeFileSync(MANIFEST, JSON.stringify([...kept, ...episodes], null, 2) + '\n');
    console.log(`wrote ${episodes.length} generated episodes (ids ${FIRST_ID}-${FIRST_ID + episodes.length - 1}) after ${kept.length} hand-written ones`);
  }
}
