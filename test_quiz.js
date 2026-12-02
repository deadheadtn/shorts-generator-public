// node test_quiz.js — every quiz episode in quiz_manifest.json is re-checked from its own data:
// math answers are recomputed, "which came first" from the event dates, flags against the drawings,
// voice lines against their time slots, and nothing is asked twice across the whole bank.
import assert from 'node:assert';
import fs from 'node:fs';
import { pickVoice, cutPoints } from './quiz_audio.js';
import { buildTimeline, quizVoiceLines } from './src/quiz_timeline.js';
import { FLAG_RATIOS, FAKE_FLAGS } from './src/flag_drawings.js';
import { EVENTS } from './scripts/quiz_bank/events.js';

delete process.env.QUIZ_VOICE;
const listing = [
  'Albert              en_US    # Hello! My name is Albert.',
  'Daniel              en_GB    # Hello! My name is Daniel.',
  'Samantha (English (US)) en_US    # Hello! My name is Samantha.',
  'Thomas              fr_FR    # Bonjour'
].join('\n');
assert.strictEqual(pickVoice(listing), 'Samantha (English (US))', 'one-space long names must parse; novelty voices skipped');
assert.strictEqual(pickVoice(listing + '\nAva (Premium)       en_US    # Hi'), 'Ava (Premium)', 'Premium wins');

const words = (s) => s.trim().split(/\s+/).length;
const DRAWABLE = new Set(Object.keys(FLAG_RATIOS).map((n) => n.toLowerCase()));
const HAND_DRAWN_3D = new Set(['Bangladesh', 'Luxembourg']); // episode 1's custom 3D flags
const evalExpr = (expr) => {
  const js = expr.replace(/×/g, '*').replace(/−/g, '-').replace(/÷/g, '/');
  assert.match(js, /^[\d\s+\-*/().]+$/, `unsafe expression "${expr}"`);
  return Function(`return (${js})`)();
};

const manifest = JSON.parse(fs.readFileSync('quiz_manifest.json', 'utf8'));
const seenTitles = new Set(), seenQuestions = new Set(), seenSets = new Set();
let problems = 0;
const check = (ok, msg) => { if (!ok) { problems++; console.error('✗', msg); } };

manifest.forEach((cfg, idx) => {
  const tag = `#${cfg.id} ${cfg.archetype}`;
  check(!seenTitles.has(cfg.title), `${tag}: duplicate title "${cfg.title}"`); seenTitles.add(cfg.title);
  if (idx) check(cfg.id === manifest[idx - 1].id + 1, `${tag}: ids not contiguous`);
  if (idx) check(cfg.archetype !== manifest[idx - 1].archetype || !cfg.generated, `${tag}: same format twice in a row`);

  const { segments, outro, duration } = buildTimeline(cfg);

  if (cfg.archetype === 'intuition_test') {
    check(cfg.question, `${tag}: missing question`);
    check(cfg.options && cfg.options.length === 3, `${tag}: must have 3 stacked options`);
    check(cfg.correct_index >= 0 && cfg.correct_index < 3, `${tag}: invalid correct_index`);
    check(cfg.duration === 5.0, `${tag}: must be 5.0s seamless loop`);
    check(cfg.quiz && cfg.quiz.reveal_second === 3.8, `${tag}: reveal must be at 3.8s`);
    check(outro.end === duration, `${tag}: outro`);
    return;
  }
  segments.forEach((s, i) => {
    const q = s.q, qt = `${tag} Q${i + 1}`;
    check(s.start < s.countStart && s.countStart < s.reveal && s.reveal < s.end, `${qt}: segment ordered`);
    if (i) check(s.start === segments[i - 1].end, `${qt}: segment contiguous`);
    check(q.options.includes(q.answer), `${qt}: options miss the answer "${q.answer}"`);
    check(new Set(q.options).size === (cfg.archetype === 'which_came_first' ? 2 : 4), `${qt}: options not distinct`);
    if (cfg.generated) q.options.forEach((o) => check(o.length <= 24, `${qt}: option too long "${o}"`));

    if (cfg.archetype === 'genius_math') {
      const last = q.lines.at(-1).replace(/=\s*\?\s*$/, '');
      if (q.values) {
        let e = last; for (const [sym, v] of Object.entries(q.values)) e = e.split(sym).join(String(v));
        check(String(evalExpr(e)) === q.answer, `${qt}: emoji puzzle answer ${q.answer} ≠ ${evalExpr(e)} (${last})`);
        for (const line of q.lines.slice(0, -1)) { // every clue line must hold for the stated values
          let [lhs, rhs] = line.split('='); for (const [sym, v] of Object.entries(q.values)) lhs = lhs.split(sym).join(String(v));
          check(evalExpr(lhs) === Number(rhs), `${qt}: clue "${line}" is false for ${JSON.stringify(q.values)}`);
        }
      } else if (q.sequence) {
        check(q.lines.at(-1) === `${q.sequence.slice(0, 5).join(', ')}, ?` && String(q.sequence[5]) === q.answer, `${qt}: sequence mismatch`);
      } else if (q.expr) {
        check(String(evalExpr(q.expr)) === q.answer, `${qt}: ${q.expr} ≠ ${q.answer}`);
      } else check(!cfg.generated, `${qt}: generated math question carries no way to recompute it`);
    }
    if (cfg.archetype === 'which_came_first' && cfg.generated) {
      const A = EVENTS[q.card_a.key], B = EVENTS[q.card_b.key];
      check(A && B, `${qt}: unknown event key`);
      if (A && B) {
        check(A.date !== B.date, `${qt}: identical dates`);
        check((A.date < B.date ? 'A' : 'B') === q.answer, `${qt}: answer ${q.answer} contradicts dates ${A.date} vs ${B.date}`);
        check(q.card_a.date === A.label && q.card_b.date === B.label, `${qt}: card labels drifted from the event table`);
        const pair = [q.card_a.key, q.card_b.key].sort().join('|');
        check(!seenSets.has(pair), `${qt}: pair ${pair} already used`); seenSets.add(pair);
      }
    }
    if (cfg.archetype === 'flag_quiz') {
      check(DRAWABLE.has(q.answer.toLowerCase()) || HAND_DRAWN_3D.has(q.answer), `${qt}: no flag drawing for "${q.answer}"`);
    }
    if (cfg.archetype === 'spot_the_fake_flag') {
      const fakes = q.cards.filter((c) => c.is_fake);
      check(fakes.length === 1, `${qt}: ${fakes.length} fake cards`);
      const fake = fakes[0];
      check(fake && fake.label === q.answer && fake.country === q.fake_country, `${qt}: answer/fake_country do not point at the fake card`);
      const types = FAKE_FLAGS[q.fake_country.toLowerCase()];
      check(types && (!fake.fake_type || types[fake.fake_type]), `${qt}: no fake drawing for ${q.fake_country}/${fake?.fake_type}`);
      q.cards.filter((c) => !c.is_fake).forEach((c) => check(DRAWABLE.has(c.country.toLowerCase()), `${qt}: cannot draw real flag "${c.country}"`));
      check(q.cards.map((c) => c.label).join('') === 'ABCD', `${qt}: card labels`);
    }
    if (cfg.archetype === 'trivia_gauntlet') {
      check(q.question && q.reveal_explanation, `${qt}: missing question or explanation`);
      check(!seenQuestions.has(q.question), `${qt}: asked before: "${q.question}"`); seenQuestions.add(q.question);
      if (q.image_path) check(fs.existsSync(q.image_path), `${qt}: missing image ${q.image_path}`);
      if (cfg.generated) check(words(q.question) <= 9, `${qt}: question too long to speak (${words(q.question)} words)`);
    }
  });
  if (cfg.archetype === 'trivia_gauntlet') check(segments.length === 8, `${tag}: gauntlet needs 8 levels`);
  if (cfg.archetype === 'flag_quiz' || cfg.archetype === 'spot_the_fake_flag') {
    const set = cfg.archetype + ':' + segments.map((s) => s.q.answer === 'A' || s.q.answer.length === 1 ? s.q.fake_country : s.q.answer).sort().join('|');
    check(!seenSets.has(set), `${tag}: same five flags as an earlier episode`); seenSets.add(set);
  }
  check(outro.end === duration, `${tag}: outro`);
  check(duration <= 80, `${tag}: ${duration.toFixed(1)}s is too long for a Short`);
  quizVoiceLines(cfg).forEach((l) => {
    check(l.slot > 0.8 && l.at + l.slot <= duration, `${tag}: voice slot for "${l.text}"`);
    // Gemini at "quick pace" speaks ~3 words/s; fitToSlot may squeeze 1.35x on top
    if (cfg.generated) check(words(l.text) / l.slot <= 3.8, `${tag}: "${l.text}" is ${words(l.text)} words for a ${l.slot.toFixed(1)}s slot`);
  });
});

// Real silencedetect output from a 5-line Gemini clip: the 0.36s pause inside line 1 must not be a cut
const sil = [[2.5696, 2.9278], [4.2126, 5.3464], [6.105, 6.6797], [7.2843, 8.6916], [9.4874, 10.9264], [11.8289, 12.2]];
assert.deepStrictEqual(cutPoints(sil, 5, 12.2).map((c) => +c.toFixed(2)), [4.78, 6.39, 7.99, 10.21]);
assert.throws(() => cutPoints(sil, 7, 12.2), /need 6/);

if (problems) { console.error(`${problems} problem(s) in quiz_manifest.json`); process.exit(1); }
console.log(`quiz checks passed: ${manifest.length} episodes, ${manifest.reduce((n, c) => n + (c.quiz.questions ? c.quiz.questions.length : 1), 0)} questions in all`);
