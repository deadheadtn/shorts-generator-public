// Shared by the browser renderer (src/quiz_engine.js) and the Node audio mixer (quiz_audio.js),
// so picture and sound can never drift apart. Pure data, no imports.

export const ASK_SEC = 2.0;       // question voice-over slot
export const COUNT_SEC = 3.0;     // 3..2..1 countdown
export const REVEAL_SEC = 1.7;    // answer shown + spoken
export const FIRST_EXTRA_SEC = 1.3; // Q1 also carries the hook line
export const OUTRO_SEC = 3.6;

export function buildTimeline(config) {
  if (config.archetype === 'intuition_test' || !config.quiz?.questions) {
    const dur = config.duration || 5.0;
    const reveal = config.quiz?.reveal_second || 3.8;
    return {
      segments: [{
        index: 0,
        q: config.quiz || config,
        start: 0,
        countStart: 0,
        reveal: reveal,
        end: dur
      }],
      outro: { start: reveal, end: dur },
      duration: dur
    };
  }

  const questions = config.quiz.questions;
  let t = 0;
  const askSec = config.quiz.ask_sec || ASK_SEC;
  const countSec = config.quiz.count_sec || COUNT_SEC;
  const revealSec = config.quiz.reveal_sec || REVEAL_SEC;
  const firstExtra = config.quiz.first_extra_sec !== undefined ? config.quiz.first_extra_sec : FIRST_EXTRA_SEC;
  const outroSec = config.quiz.outro_sec || OUTRO_SEC;

  const segments = questions.map((q, i) => {
    const ask = (q.ask_sec || askSec) + (i === 0 ? firstExtra : 0);
    const count = q.count_sec || countSec;
    const rev = q.reveal_sec || revealSec;
    const seg = {
      index: i,
      q,
      start: t,
      countStart: t + ask,
      reveal: t + ask + count,
      end: t + ask + count + rev
    };
    t = seg.end;
    return seg;
  });
  const outro = { start: t, end: t + outroSec };
  return { segments, outro, duration: outro.end };
}

export function quizVoiceLines(config) {
  if (config.archetype === 'intuition_test' || !config.quiz?.questions) {
    return [];
  }
  const n = config.quiz.questions.length;
  const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  const { segments, outro } = buildTimeline(config);
  const lines = [];
  segments.forEach((s, i) => {
    let ask = s.q.ask_voice;
    if (!ask) {
      ask = i === 0
        ? `${config.quiz.hook_voice || ''} ${config.quiz.question_prompt || 'Which country is this?'}`.trim()
        : i === n - 1
          ? (config.quiz.last_prompt || 'Last one. Only one percent!')
          : `Number ${words[i]}.`;
    }
    const reveal = s.q.reveal_voice || `${s.q.answer}!`;
    lines.push({ at: s.start + 0.15, slot: s.countStart - s.start - 0.2, text: ask });
    lines.push({ at: s.reveal + 0.2, slot: (s.end - s.reveal) - 0.25, text: reveal });
  });
  const outroText = config.quiz.outro_voice || 'How many did you get? Comment your score.';
  lines.push({ at: outro.start + 0.2, slot: (config.quiz?.outro_sec || OUTRO_SEC) - 0.5, text: outroText });
  return lines;
}
