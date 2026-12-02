// Flag & intuition test quiz soundtrack: voice-over lines, tick/ding/whoosh SFX and a light music bed,
// all placed on the timeline. Also provides standalone 5-second tactile audio synthesis for vintage parchment intuition tests.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import crypto from 'crypto';
import { loadWavSample, mixMemeSound } from './audio_synth.js';
import { buildTimeline, quizVoiceLines } from './src/quiz_timeline.js';

const SR = 48000;

// QUIZ_VOICE env wins; otherwise the best installed English voice (Premium > Enhanced > Samantha).
export function pickVoice(listing = spawnSync('say', ['-v', '?'], { encoding: 'utf8' }).stdout || '') {
  if (process.env.QUIZ_VOICE) return process.env.QUIZ_VOICE;
  const en = listing.split('\n')
    .map((l) => l.match(/^(.+?)\s+(en_(?:US|GB|AU|IE|CA))\s+#/)) // long names leave only one space before the locale
    .filter(Boolean)
    .map((m) => m[1].trim());
  // Natural voices only: the en list also holds novelty voices (Albert, Bells, Zarvox...) and names
  // shift between macOS versions ("Samantha" vs "Samantha (English (US))").
  const natural = ['Ava', 'Zoe', 'Evan', 'Nathan', 'Allison', 'Samantha', 'Daniel', 'Karen', 'Moira'];
  const ranked = en.filter((n) => natural.some((p) => n.startsWith(p)))
    .sort((a, b) => natural.findIndex((p) => a.startsWith(p)) - natural.findIndex((p) => b.startsWith(p)));
  return ranked.find((n) => /Premium/.test(n)) || ranked.find((n) => /Enhanced/.test(n)) || ranked[0] || 'Samantha';
}

// Gemini TTS (key in gemini_secrets.json, git-ignored, or GEMINI_API_KEY). The free tier allows only
// 10 requests per model per day, so a whole video's lines go out in ONE request and the audio is
// split at the pauses. Each model has its own daily quota, so on a per-day 429 the next one is tried.
const GEMINI_MODELS = process.env.QUIZ_TTS_MODEL ? [process.env.QUIZ_TTS_MODEL]
  : ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
const GEMINI_VOICE = process.env.QUIZ_GEMINI_VOICE || 'Puck';
const VO_CACHE = path.resolve('output/vo_cache');

function geminiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  try { return JSON.parse(fs.readFileSync(path.resolve('gemini_secrets.json'), 'utf8')).api_key; } catch { return null; }
}

// A plain "Say this like a host: ..." prefix gets read aloud by the 3.x models, and they reject
// systemInstruction; direction in labelled sections with a TRANSCRIPT block is what they follow.
// Pause wording is per model: 3.1 paired "Number two." with the next answer under a plain "pause
// between lines", while 2.5 stopped pausing altogether under the stricter wording that fixed 3.1.
function geminiPrompt(model, lines) {
  const pauses = model.startsWith('gemini-2.5')
    ? 'Pace: quick. Leave a clear one-second pause between transcript lines.'
    : 'Pace: quick within a line.\nEvery transcript line is a separate clip: after EVERY line, including the short ones, stay silent for two full seconds. Inside a line, keep pauses very short.';
  return '# AUDIO PROFILE: Quiz show host\n## DIRECTOR\'S NOTES\n'
    + `Style: upbeat, energetic TV quiz show host. ${pauses}\n`
    + '## TRANSCRIPT\n' + lines.map((l) => l.text).join('\n');
}

async function geminiRequest(model, prompt, key, outWav) {
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: GEMINI_VOICE } } } }
  };
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body)
    });
    const raw = await res.text();
    const wait = parseFloat((raw.match(/"retryDelay":\s*"([\d.]+)s"/) || [])[1] || '20');
    if (res.status === 429 && wait <= 90 && attempt < 3) { // per-minute limit; a per-day one says "retry in 21h"
      console.warn(`[QuizAudio] ${model} rate limit, retrying in ${wait}s`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`${model} ${res.status}: ${raw || '(empty body)'}`);
    const part = JSON.parse(raw).candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
    if (!part) throw new Error(`${model} returned no audio: ${raw}`);
    const rate = (part.mimeType.match(/rate=(\d+)/) || [])[1] || '24000'; // raw 16-bit mono PCM
    const pcm = outWav.replace(/\.wav$/, '.pcm');
    fs.writeFileSync(pcm, Buffer.from(part.data, 'base64'));
    const ff = spawnSync('ffmpeg', ['-y', '-hide_banner', '-nostats', '-f', 's16le', '-ar', rate, '-ac', '1', '-i', pcm, outWav], { encoding: 'utf8' });
    fs.rmSync(pcm, { force: true });
    if (ff.status !== 0) throw new Error(`ffmpeg failed on ${model} PCM: ${ff.stderr}`);
    return;
  }
}

// Cut between lines at the n-1 longest inner pauses (midpoints). Silences are [start, end] pairs.
// ponytail: assumes a pause inside a line is shorter than the pauses between lines; the per-segment
// length check below catches the miss, add whisper word timestamps if it ever trips in practice.
export function cutPoints(silences, n, dur) {
  const inner = silences.filter(([s, e]) => s > 0.05 && e < dur - 0.05);
  if (inner.length < n - 1) throw new Error(`found ${inner.length} pauses, need ${n - 1}`);
  return inner.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, n - 1)
    .map(([s, e]) => (s + e) / 2).sort((a, b) => a - b);
}

function splitAtPauses(wav, lines, outDir) {
  const dur = parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav], { encoding: 'utf8' }).stdout);
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', 'silencedetect=n=-40dB:d=0.25', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  const silences = starts.map((s, i) => [s, ends[i] ?? dur]);
  const cuts = [0, ...cutPoints(silences, lines.length, dur), dur];
  return lines.map((l, i) => {
    // Speech only: each segment also holds half of the pause on either side
    const quiet = silences.reduce((q, [s, e]) => q + Math.max(0, Math.min(e, cuts[i + 1]) - Math.max(s, cuts[i])), 0);
    const speech = cuts[i + 1] - cuts[i] - quiet, words = l.text.split(/\s+/).length;
    if (speech < 0.2 || speech > 0.6 + 0.6 * words) throw new Error(`split looks wrong: "${l.text}" got ${speech.toFixed(2)}s of speech`);
    const out = path.join(outDir, `temp_quiz_vo_seg_${i}.wav`);
    const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-nostats', '-i', wav, '-ss', String(cuts[i]), '-to', String(cuts[i + 1]), out], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`ffmpeg split failed: ${r.stderr}`);
    return out;
  });
}

// Guard against the model reading the director's notes aloud (it did, with the old prompt).
// Uses local whisper when installed; the verdict is cached next to the clip.
function readsNotesAloud(wav) {
  const okFile = wav.replace(/\.wav$/, '.ok');
  if (fs.existsSync(okFile)) return false;
  if (spawnSync('which', ['whisper']).status !== 0) return false;
  const dir = fs.mkdtempSync(path.join(path.dirname(wav), 'wh_'));
  spawnSync('whisper', [wav, '--model', 'base', '--language', 'en', '--output_dir', dir, '--output_format', 'txt', '--fp16', 'False'], { encoding: 'utf8' });
  const txtFile = fs.readdirSync(dir).find((f) => f.endsWith('.txt'));
  const text = txtFile ? fs.readFileSync(path.join(dir, txtFile), 'utf8') : '';
  fs.rmSync(dir, { recursive: true, force: true });
  const bad = /profile|director|transcript|pace|quiz show host/i.test(text);
  if (!bad && text.trim()) fs.writeFileSync(okFile, text);
  return bad;
}

async function geminiVoice(lines, key, outDir) {
  const errors = [];
  fs.mkdirSync(VO_CACHE, { recursive: true });
  for (const model of GEMINI_MODELS) {
    const prompt = geminiPrompt(model, lines);
    const id = crypto.createHash('sha1').update([model, GEMINI_VOICE, prompt].join('|')).digest('hex').slice(0, 16);
    const wav = path.join(VO_CACHE, `${id}.wav`);
    try {
      if (!fs.existsSync(wav)) await geminiRequest(model, prompt, key, wav);
      if (readsNotesAloud(wav)) { fs.renameSync(wav, wav.replace(/\.wav$/, '.rejected.wav')); throw new Error(`${model} read the director's notes aloud`); }
      const files = splitAtPauses(wav, lines, outDir);
      console.log(`[QuizAudio] Voice: Gemini ${model} / ${GEMINI_VOICE} (1 request, cache ${id})`);
      return files;
    } catch (err) {
      errors.push(err.message);
    }
  }
  throw new Error(errors.join('\n   '));
}

function sayFile(text, voice, outPath) {
  const say = spawnSync('say', ['-v', voice, '-r', '195', '-o', outPath, text], { encoding: 'utf8' });
  if (say.status !== 0) throw new Error(`say failed for voice "${voice}": ${say.stderr}`);
  return outPath;
}

// Trim silence at both ends, then squeeze lines that overrun their slot instead of talking over the next beat
function fitToSlot(src, text, slotSec, wavPath) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB';
  const ff = (af, input, output) => {
    const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-nostats', '-i', input, '-af', af, '-ar', String(SR), '-ac', '2', output], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`ffmpeg failed on voice line "${text}": ${r.stderr}`);
  };
  const trimmed = wavPath.replace(/\.wav$/, '_trim.wav');
  ff(`${trim},areverse,${trim},areverse`, src, trimmed);
  const dur = parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', trimmed], { encoding: 'utf8' }).stdout);
  const tempo = dur > slotSec ? Math.min(1.35, dur / slotSec) : 1;
  if (dur / slotSec > 1.35) console.warn(`[QuizAudio] "${text}" is ${dur.toFixed(2)}s for a ${slotSec.toFixed(2)}s slot; still long after 1.35x`);
  ff(`atempo=${tempo.toFixed(3)}`, trimmed, wavPath);
  fs.rmSync(trimmed, { force: true });
  return loadWavSample(wavPath);
}

// One voice per video: if every Gemini model fails, the whole video falls back to macOS say.
async function voiceSources(lines, tmpDir, id) {
  const key = geminiKey();
  if (key) {
    try {
      return await geminiVoice(lines, key, tmpDir);
    } catch (err) {
      console.warn(`\n⚠️  [QuizAudio] GEMINI TTS FAILED, falling back to macOS say for this video.\n   ${err.message}\n`);
    }
  }
  const voice = pickVoice();
  console.log(`[QuizAudio] Voice: macOS ${voice}`);
  return lines.map((l, i) => sayFile(l.text, voice, path.join(tmpDir, `temp_quiz_vo_${id}_${i}.aiff`)));
}

function writeWav(L, R, outPath) {
  const buf = Buffer.alloc(44 + L.length * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + L.length * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; i++) {
    buf.writeInt16LE(Math.round(Math.tanh(L[i]) * 32000), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.tanh(R[i]) * 32000), 46 + i * 4);
  }
  fs.writeFileSync(outPath, buf);
}

/**
 * Tactile Quiz Audio Synthesis for Intuition Tests (5.0s loop, 48kHz stereo PCM WAV)
 * - Ticking Clock / Suspense: Subtle wooden tick-tock micro-transients (12 Hz) during guess phase (0.0s - 3.8s)
 * - Reveal Chime: Resonant Kalimba / Bell sine chord (523.25 Hz C5 + 659.25 Hz E5) at exact second 3.85
 */
export function synthesizeIntuitionAudio({ durationSec = 5.0, revealTime = 3.85, outputPath = 'output/quiz_audio.wav' } = {}) {
  const N = Math.ceil(durationSec * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);

  let seed = 424242;
  const noise = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 1073741823.5) - 1.0;
  };

  const addStereo = (t0, dur, fnL, fnR) => {
    const s0 = Math.floor(t0 * SR);
    const nSamples = Math.floor(dur * SR);
    for (let i = 0; i < nSamples && (s0 + i) < N; i++) {
      if (s0 + i >= 0) {
        const tau = i / SR;
        L[s0 + i] += fnL(tau);
        R[s0 + i] += (fnR || fnL)(tau);
      }
    }
  };

  // 1. GUESS PHASE SUSPENSE: Subtle warm tactile sub-bed (55 Hz heartbeat pulse)
  const pulsePeriod = 0.8;
  for (let t = 0.05; t < 3.8; t += pulsePeriod) {
    addStereo(t, 0.22, (tau) => {
      const env = Math.sin(Math.PI * (tau / 0.22));
      return Math.sin(2 * Math.PI * 55 * tau) * env * 0.045;
    });
  }

  // 2. TICKING CLOCK: Subtle wooden tick-tock micro-transients at 12 Hz
  // 12 Hz = tick every 1/12th second (83.33ms) until the reveal threshold at 3.8s
  const tickInterval = 1.0 / 12.0;
  const guessEnd = Math.min(3.80, revealTime);
  let tickCount = 0;

  for (let t = 0.02; t < guessEnd; t += tickInterval) {
    const isTick = (tickCount % 2 === 0);
    const f0 = isTick ? 1480 : 1040;
    const f1 = isTick ? 2960 : 2080;
    const f2 = isTick ? 740 : 520;
    
    // Slight crescendo as tension mounts
    const prog = t / guessEnd;
    const amp = (0.16 + 0.08 * (prog * prog));
    
    // Pan slightly: Tick = 15% Left, Tock = 15% Right
    const panL = isTick ? 1.05 : 0.85;
    const panR = isTick ? 0.85 : 1.05;

    addStereo(t, 0.028,
      (tau) => {
        const decay = Math.exp(-tau / 0.0075);
        const tone = (
          Math.sin(2 * Math.PI * f0 * tau) * 0.65 +
          Math.sin(2 * Math.PI * f1 * tau) * 0.20 +
          Math.sin(2 * Math.PI * f2 * tau) * 0.15 +
          noise() * 0.10
        );
        return tone * decay * amp * panL;
      },
      (tau) => {
        const decay = Math.exp(-tau / 0.0075);
        const tone = (
          Math.sin(2 * Math.PI * f0 * tau) * 0.65 +
          Math.sin(2 * Math.PI * f1 * tau) * 0.20 +
          Math.sin(2 * Math.PI * f2 * tau) * 0.15 +
          noise() * 0.10
        );
        return tone * decay * amp * panR;
      }
    );
    tickCount++;
  }

  // 3. REVEAL CHIME: Warm, resonant Kalimba / Bell sine chord at exact second 3.85
  // C5 (523.25 Hz) + E5 (659.25 Hz)
  const chimeStart = revealTime; // 3.85s
  const chimeDur = Math.max(0.1, durationSec - chimeStart);

  const freqC5 = 523.25;
  const freqE5 = 659.25;
  const freqG5 = 783.99; // subtle sweet fifth harmonic sparkle
  const freqC6 = 1046.50; // octave bell overtone

  addStereo(chimeStart, chimeDur,
    (tau) => {
      // Tactile Kalimba tine strike transient (2ms attack, 12ms decay)
      const tineAttack = Math.sin(2 * Math.PI * 420 * tau) * Math.exp(-tau / 0.006) * 0.18;
      
      // Resonant singing sustain
      const decayLong = Math.exp(-tau / 0.95);
      const decayMid = Math.exp(-tau / 0.55);

      const toneC5 = Math.sin(2 * Math.PI * freqC5 * tau) * decayLong * 0.44;
      const toneE5 = Math.sin(2 * Math.PI * freqE5 * tau) * decayLong * 0.42;
      const toneG5 = Math.sin(2 * Math.PI * freqG5 * tau) * decayMid * 0.12;
      const toneC6 = Math.sin(2 * Math.PI * freqC6 * tau) * decayMid * 0.10;

      return (tineAttack + toneC5 + toneE5 + toneG5 + toneC6) * 0.92;
    },
    (tau) => {
      // Right channel: slight +0.28 Hz acoustic detune for rich spatial stereo shimmer
      const tineAttack = Math.sin(2 * Math.PI * 424 * tau) * Math.exp(-tau / 0.006) * 0.18;
      
      const decayLong = Math.exp(-tau / 0.95);
      const decayMid = Math.exp(-tau / 0.55);

      const toneC5 = Math.sin(2 * Math.PI * (freqC5 + 0.28) * tau) * decayLong * 0.44;
      const toneE5 = Math.sin(2 * Math.PI * (freqE5 - 0.25) * tau) * decayLong * 0.42;
      const toneG5 = Math.sin(2 * Math.PI * (freqG5 + 0.35) * tau) * decayMid * 0.12;
      const toneC6 = Math.sin(2 * Math.PI * (freqC6 + 0.40) * tau) * decayMid * 0.10;

      return (tineAttack + toneC5 + toneE5 + toneG5 + toneC6) * 0.92;
    }
  );

  // 4. SEAMLESS LOOP SMOOTHING: Smooth cosine fade to zero over the final 80ms
  const fadeStart = durationSec - 0.08;
  const sFade = Math.floor(fadeStart * SR);
  for (let i = sFade; i < N; i++) {
    const tau = (i - sFade) / (N - sFade);
    const env = 0.5 * (1.0 + Math.cos(Math.PI * tau)); // 1.0 -> 0.0
    L[i] *= env;
    R[i] *= env;
  }

  // Ensure output dir exists
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  writeWav(L, R, outputPath);
  console.log(`[QuizAudio] Synthesized tactile intuition audio (5.0s @ 48kHz stereo) -> ${outputPath}`);
  return outputPath;
}

export async function buildQuizAudio({ config, durationSec, outputPath }) {
  // If intuition test or single-round short quiz, use pure tactile audio synthesis
  if (config.archetype === 'intuition_test' || !config.quiz?.questions || durationSec <= 7.0) {
    const revealTime = config.quiz?.reveal_second || 3.85;
    return synthesizeIntuitionAudio({ durationSec, revealTime, outputPath });
  }

  const { segments, outro } = buildTimeline(config);
  const N = Math.ceil(durationSec * SR);
  const L = new Float32Array(N), R = new Float32Array(N);
  const music = new Float32Array(N);
  let seed = 12345;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
  const add = (buf, start, len, fn) => {
    const s0 = Math.floor(start * SR);
    for (let i = 0; i < len * SR && s0 + i < N; i++) if (s0 + i >= 0) buf[s0 + i] += fn(i / SR);
  };
  const both = (start, len, fn) => { add(L, start, len, fn); add(R, start, len, fn); };

  // Music bed: 104 bpm kick + offbeat hat + Am-F-C-G pad; hats double during countdowns
  const beat = 60 / 104;
  const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
  const inCount = (t) => segments.some((s) => t >= s.countStart && t < s.reveal);
  for (let b = 0; b * beat < outro.start + 1.5; b++) {
    const t0 = b * beat;
    add(music, t0, 0.25, (t) => Math.sin(2 * Math.PI * (48 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t / 0.09) * 0.42);
    for (const off of inCount(t0) ? [0.25, 0.5, 0.75] : [0.5]) add(music, t0 + off * beat, 0.04, (t) => noise() * Math.exp(-t / 0.012) * 0.09);
  }
  const bar = beat * 4;
  for (let k = 0; k * bar < durationSec; k++) {
    const ch = chords[k % chords.length];
    add(music, k * bar, bar, (t) => {
      const env = Math.min(1, t / 0.4) * Math.min(1, (bar - t) / 0.3);
      return env * 0.035 * ch.reduce((a, f) => a + Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t), 0);
    });
  }

  // Voice-over, with the music ducked underneath it
  const tmpDir = path.dirname(outputPath);
  const duck = new Float32Array(N).fill(1);
  const lines = quizVoiceLines(config);
  const sources = await voiceSources(lines, tmpDir, config.id);
  lines.forEach((line, i) => {
    const clip = fitToSlot(sources[i], line.text, line.slot, path.join(tmpDir, `temp_quiz_vo_${config.id}_${i}.wav`));
    fs.rmSync(sources[i], { force: true }); // temp segment or say clip; the Gemini original stays in output/vo_cache
    const s0 = Math.floor(line.at * SR);
    for (let j = 0; j < clip.length && s0 + j < N; j++) { L[s0 + j] += clip.left[j] * 1.1; R[s0 + j] += clip.right[j] * 1.1; }
    for (let j = s0 - SR * 0.05; j < s0 + clip.length + SR * 0.12 && j < N; j++) if (j >= 0) duck[j] = 0.3;
    fs.rmSync(path.join(tmpDir, `temp_quiz_vo_${config.id}_${i}.wav`), { force: true });
  });
  let g = 1;
  for (let i = 0; i < N; i++) {
    g += (duck[i] - g) * 0.0006; // ~35 ms smoothing so ducking does not click
    L[i] += music[i] * g; R[i] += music[i] * g;
  }

  // SFX
  segments.forEach((s, i) => {
    both(s.start, 0.45, (t) => { const x = t / 0.45; return noise() * Math.sin(Math.PI * x) * 0.16 * (1 - x); });
    for (let k = 0; k < 3; k++) {
      const f = k === 2 ? 2400 : 1700;
      both(s.countStart + k, 0.06, (t) => Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.012) * 0.45);
    }
    both(s.reveal, 0.8, (t) => Math.sin(2 * Math.PI * 1318.5 * t) * Math.exp(-t / 0.25) * 0.28
      + (t > 0.09 ? Math.sin(2 * Math.PI * 1975.5 * (t - 0.09)) * Math.exp(-(t - 0.09) / 0.35) * 0.24 : 0));
    if (i === segments.length - 1) mixMemeSound(L, R, Math.floor(s.reveal * SR), SR, 'vine_boom', 0.7, 0);
  });

  writeWav(L, R, outputPath);
  console.log(`[QuizAudio] Mixed ${segments.length} questions -> ${outputPath}`);
  return outputPath;
}

// Standalone CLI invocation
if (process.argv[1] && process.argv[1].endsWith('quiz_audio.js')) {
  const out = process.argv[2] || 'output/quiz_audio.wav';
  const dur = parseFloat(process.argv[3] || '5.0');
  synthesizeIntuitionAudio({ durationSec: dur, outputPath: out });
}
