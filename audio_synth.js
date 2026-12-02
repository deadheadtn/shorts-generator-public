import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const sampleCache = new Map();

/**
 * Loads an external WAV or MP3 sample into Float32Array PCM buffers.
 * If given an MP3, auto-converts to 48kHz WAV via ffmpeg and caches the result.
 */
export function loadWavSample(filePath) {
  if (sampleCache.has(filePath)) return sampleCache.get(filePath);

  // Auto-convert MP3/AIFF to WAV if needed
  if (filePath.endsWith('.mp3') || filePath.endsWith('.aiff') || filePath.endsWith('.aif')) {
    const wavPath = filePath.replace(/\.(mp3|aiff|aif)$/, '.wav');
    if (!fs.existsSync(wavPath) && fs.existsSync(filePath)) {
      spawnSync('ffmpeg', ['-y', '-hide_banner', '-nostats', '-i', filePath, '-ar', '48000', '-ac', '2', wavPath]);
    }
    filePath = wavPath;
  }

  if (!fs.existsSync(filePath)) return null;

  try {
    const buf = fs.readFileSync(filePath);
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return null;

    let pos = 12;
    let numChannels = 2;
    let sampleRate = 48000;
    let bitsPerSample = 16;
    let audioFormat = 1;
    let dataOffset = 44;
    let dataSize = 0;

    while (pos < buf.length - 8) {
      const chunkId = buf.toString('ascii', pos, pos + 4);
      const chunkSize = buf.readUInt32LE(pos + 4);
      if (chunkId === 'fmt ') {
        audioFormat = buf.readUInt16LE(pos + 8);
        numChannels = buf.readUInt16LE(pos + 10);
        sampleRate = buf.readUInt32LE(pos + 12);
        bitsPerSample = buf.readUInt16LE(pos + 22);
      } else if (chunkId === 'data') {
        dataOffset = pos + 8;
        dataSize = chunkSize;
        break;
      }
      pos += 8 + chunkSize;
    }

    const bytesPerSample = bitsPerSample / 8;
    const blockAlign = numChannels * bytesPerSample;
    const totalSamples = Math.floor(dataSize / blockAlign);
    const left = new Float32Array(totalSamples);
    const right = new Float32Array(totalSamples);

    for (let i = 0; i < totalSamples; i++) {
      const offset = dataOffset + i * blockAlign;
      if (bitsPerSample === 16) {
        left[i] = buf.readInt16LE(offset) / 32768.0;
        right[i] = numChannels > 1 ? buf.readInt16LE(offset + 2) / 32768.0 : left[i];
      } else if (bitsPerSample === 32 && audioFormat === 3) {
        left[i] = buf.readFloatLE(offset);
        right[i] = numChannels > 1 ? buf.readFloatLE(offset + 4) : left[i];
      }
    }

    const sample = { left, right, sampleRate, length: totalSamples };
    sampleCache.set(filePath, sample);
    return sample;
  } catch (err) {
    console.warn(`[AudioSynth] Failed to parse sample ${filePath}:`, err.message);
    return null;
  }
}

/**
 * Mixes a meme sound into the master audio channels.
 * Prioritizes external audio files in assets/sounds/ (<soundName>.wav / .mp3)
 * Falls back to built-in procedural synthesizers (Vine Boom, Metal Pipe, Bonk, Bruh, Coin, Laser, Bell).
 */
export function mixMemeSound(leftChannel, rightChannel, startSample, sampleRate, soundName, volume = 0.85, panNorm = 0) {
  const pan = Math.min(0.85, Math.max(-0.85, panNorm));
  const panL = Math.cos((pan + 1) * Math.PI * 0.25);
  const panR = Math.sin((pan + 1) * Math.PI * 0.25);
  const totalSamples = leftChannel.length;

  const rawKey = (soundName || '').toLowerCase().trim().replace(/[- ]+/g, '_');
  const aliasMap = {
    'among_us_role_reveal_sound': 'among_us',
    'among_us_role_reveal': 'among_us',
    'imposter': 'among_us',
    'shocked_sound': 'shocked',
    'shocked_sound_effect': 'shocked',
    'dexter_meme': 'dexter',
    'are_you_out_of_your_mind_greenscreen_change_quality_and_end_wont_cut_off_2': 'are_you_out_of_your_mind',
    'out_of_your_mind': 'are_you_out_of_your_mind',
    'metal_pipe_clang': 'metal_pipe',
    'metal_pipe_falling_sound': 'metal_pipe',
    'pipe': 'metal_pipe',
    'cartoon_bonk': 'bonk',
    'bonk_sound_effect': 'bonk',
    'bruh_sound_effect': 'bruh',
    'bruh_sound': 'bruh',
    'run_vine': 'run',
    'run_vine_sound_effect': 'run',
    'metal_gear_alert': 'metal_gear',
    'metal_gear_solid_alert': 'metal_gear',
    'metal_gear_alert_sound_effect': 'metal_gear',
    'alert': 'metal_gear',
    'minecraft_explosion_meme_sound_effect': 'minecraft_explosion',
    'explosion': 'minecraft_explosion',
    'boom': 'vine_boom',
    'vine_boom_meme': 'vine_boom',
    'taco_bell_bong_sound': 'taco_bell',
    'bell': 'taco_bell',
    'gong': 'taco_bell',
    'meme_violin_sad_violin': 'sad_violin',
    'sad': 'sad_violin',
    'emotional': 'emotional_damage',
    'emotional_damage_meme': 'emotional_damage'
  };
  const resolvedName = aliasMap[rawKey] || rawKey;

  // 1. Check for real audio file in assets/sounds/ (<resolvedName>.wav, .mp3, .ogg or rawKey)
  const soundDir = path.resolve('assets/sounds');
  const candidateNames = [resolvedName, rawKey];
  for (const name of candidateNames) {
    const possiblePaths = [
      path.join(soundDir, `${name}.wav`),
      path.join(soundDir, `${name}.mp3`),
      path.join(soundDir, `${name}.ogg`)
    ];

    for (const p of possiblePaths) {
      const loaded = loadWavSample(p);
      if (loaded) {
        for (let s = 0; s < loaded.length && (startSample + s) < totalSamples; s++) {
          leftChannel[startSample + s] += loaded.left[s] * volume * panL;
          rightChannel[startSample + s] += loaded.right[s] * volume * panR;
        }
        return;
      }
    }
  }

  // 2. Procedural Meme Sound Generators Fallback
  if (resolvedName === 'among_us') {
    // Procedural Among Us Role Reveal Stinger fallback:
    // Dissonant minor-second cluster (C6 & Db6) with subtle FM vibrato & sub bass drop
    const durSec = 2.4;
    const count = Math.floor(durSec * sampleRate);
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      const env = Math.exp(-t / 0.85);
      const subEnv = Math.exp(-t / 0.45);
      const vibrato = Math.sin(2 * Math.PI * 6.5 * t) * 6.0;
      const f1 = 1046.5 + vibrato;
      const f2 = 1108.7 - vibrato;
      const highLead = (Math.sin(2 * Math.PI * f1 * t) * 0.45 + Math.sin(2 * Math.PI * f2 * t) * 0.45) * env;
      const sub = Math.sin(2 * Math.PI * (82.0 * Math.exp(-t * 3.5) + 40.0) * t) * subEnv * 0.65;
      const val = (highLead + sub) * volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  } else if (resolvedName === 'vine_boom') {
    const durSec = 1.6;
    const count = Math.floor(durSec * sampleRate);
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      let punch = 0;
      if (t < 0.08) {
        const slap = Math.sin(2 * Math.PI * (240.0 * Math.exp(-t * 35.0) + 75.0) * t) * Math.exp(-t / 0.018) * 0.85;
        const snap = (Math.random() * 2 - 1) * Math.exp(-t / 0.008) * 0.35;
        punch = slap + snap;
      }
      const sub = Math.tanh(Math.sin(2 * Math.PI * (88.0 * Math.exp(-t * 2.8) + 36.0) * t) * Math.exp(-t / 0.55) * 1.8);
      const boom = (Math.sin(2 * Math.PI * 54.0 * t) * 0.6 + Math.sin(2 * Math.PI * 108.0 * t) * 0.4) * Math.exp(-t / 0.8) * 0.35;
      const val = (punch + sub + boom) * volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  } else if (resolvedName === 'metal_pipe') {
    const durSec = 1.1;
    const count = Math.floor(durSec * sampleRate);
    const modes = [
      { freq: 520, amp: 0.5, decay: 0.25 },
      { freq: 885, amp: 0.45, decay: 0.35 },
      { freq: 1420, amp: 0.38, decay: 0.28 },
      { freq: 2180, amp: 0.32, decay: 0.20 },
      { freq: 3650, amp: 0.28, decay: 0.15 },
      { freq: 5120, amp: 0.18, decay: 0.10 }
    ];
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      const strike = (Math.random() * 2 - 1) * Math.exp(-t / 0.006) * 0.6;
      let metal = 0;
      for (const m of modes) metal += Math.sin(2 * Math.PI * m.freq * t) * Math.exp(-t / m.decay) * m.amp;
      const val = (strike + metal * 0.7) * volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  } else if (resolvedName === 'bonk') {
    const durSec = 0.32;
    const count = Math.floor(durSec * sampleRate);
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      const freq = 110.0 + 440.0 * Math.exp(-t * 45.0);
      const tone = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / 0.08) * 0.85;
      const slap = (Math.random() * 2 - 1) * Math.exp(-t / 0.005) * 0.3;
      const val = (tone + slap) * volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  } else if (resolvedName === 'bruh') {
    const durSec = 0.52;
    const count = Math.floor(durSec * sampleRate);
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      const pitch = 125.0 - t * 65.0;
      let voice = 0;
      for (let k = 1; k <= 12; k++) {
        const hf = pitch * k;
        const w = Math.exp(-Math.pow(hf - 520, 2) / 35000) + Math.exp(-Math.pow(hf - 1050, 2) / 60000) * 0.7 + Math.exp(-Math.pow(hf - 2400, 2) / 120000) * 0.3;
        voice += Math.sin(2 * Math.PI * hf * t) * w;
      }
      const env = t < 0.04 ? (t / 0.04) : Math.exp(-(t - 0.04) / 0.22);
      const rMod = 1.0 + 0.25 * Math.sin(2 * Math.PI * 28.0 * t);
      const val = Math.tanh(voice * 0.35 * env * rMod) * volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  } else if (resolvedName === 'coin_ding' || resolvedName === 'coin' || resolvedName === 'ding') {
    const durSec = 0.45;
    const count = Math.floor(durSec * sampleRate);
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      let val = 0;
      if (t < 0.065) {
        val = Math.sin(2 * Math.PI * 987.77 * t) * 0.65; // B5
      } else {
        const t2 = t - 0.065;
        val = Math.sin(2 * Math.PI * 1318.51 * t2) * Math.exp(-t2 / 0.25) * 0.75; // E6
      }
      val *= volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  } else if (resolvedName === 'laser_zap' || resolvedName === 'laser' || resolvedName === 'pew') {
    const durSec = 0.16;
    const count = Math.floor(durSec * sampleRate);
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      const freq = 120.0 + 2600.0 * Math.exp(-t * 28.0);
      const val = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / 0.06) * 0.75 * volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  } else if (resolvedName === 'taco_bell') {
    const durSec = 1.8;
    const count = Math.floor(durSec * sampleRate);
    for (let h = 0; h < count && (startSample + h) < totalSamples; h++) {
      const t = h / sampleRate;
      const b1 = Math.sin(2 * Math.PI * 392.0 * t) * Math.exp(-t / 0.85) * 0.6;
      const b2 = Math.sin(2 * Math.PI * 1180.0 * t) * Math.exp(-t / 0.45) * 0.35;
      const b3 = Math.sin(2 * Math.PI * 1960.0 * t) * Math.exp(-t / 0.25) * 0.25;
      const strike = (Math.random() * 2 - 1) * Math.exp(-t / 0.008) * 0.4;
      const val = (b1 + b2 + b3 + strike) * volume;
      leftChannel[startSample + h] += val * panL;
      rightChannel[startSample + h] += val * panR;
    }
  }
}

// Mid-range C Minor Pentatonic Scale (196Hz to 587Hz)
export const C_MINOR_PENTATONIC = [
  196.00, // G3
  233.08, // Bb3
  261.63, // C4
  311.13, // Eb4
  349.23, // F4
  392.00, // G4
  466.16, // Bb4
  523.25, // C5
  587.33  // Eb5
];

// Curated ASMR Tunings for Satisfying Studio
export const F_MAJOR_9TH_SCALE = [
  174.61, 196.00, 220.00, 261.63, 329.63,
  349.23, 392.00, 440.00, 523.25, 659.25,
  698.46, 783.99, 880.00, 1046.50, 1318.51
];

export const D_DORIAN_SCALE = [
  146.83, 164.81, 174.61, 196.00, 220.00, 246.94,
  261.63, 293.66, 329.63, 349.23, 392.00, 440.00,
  493.88, 523.25, 587.33, 659.25, 698.46, 783.99
];

function quantizeToScale(rawFreq, scale = C_MINOR_PENTATONIC) {
  let closest = scale[0];
  let minDiff = Infinity;
  for (const f of scale) {
    const diff = Math.abs(f - rawFreq);
    if (diff < minDiff) {
      minDiff = diff;
      closest = f;
    }
  }
  return closest;
}

export function synthesizeSoundtrack(options) {
  const {
    durationSec = 48.0,
    sampleRate = 48000,
    collisionEvents = [],
    gravitySchedule = [],
    scaleType = 'c_minor_pentatonic',
    scale = null, // explicit frequency list (manifest audio_scale) beats scaleType
    coldOpen = false,
    ttsHookAudioPath = null,
    outputPath
  } = options;

  let activeScale = C_MINOR_PENTATONIC;
  if (Array.isArray(scale) && scale.length) activeScale = scale;
  else if (scaleType === 'f_major_9th') activeScale = F_MAJOR_9TH_SCALE;
  else if (scaleType === 'd_dorian') activeScale = D_DORIAN_SCALE;

  const coldOpenOffsetSec = coldOpen ? 1.2 : 0.0;
  const totalDurationSec = durationSec + coldOpenOffsetSec;

  // Procedural audio generation
  const totalSamples = Math.ceil(totalDurationSec * sampleRate);
  const leftChannel = new Float32Array(totalSamples);
  const rightChannel = new Float32Array(totalSamples);

  // =========================================================================
  // -1. COLD-OPEN FLASH-FORWARD AUDIO (0.0s - 1.2s)
  // When coldOpen = true:
  // - Prepend 1.2s reverse-cymbal whoosh swell building to peak chaos
  // - At 1.2s, snap-cut bass drop impact triggering the race start
  // =========================================================================
  if (coldOpen) {
    const coldOpenSamples = Math.floor(coldOpenOffsetSec * sampleRate);
    for (let i = 0; i < coldOpenSamples; i++) {
      const t = i / sampleRate;
      const progress = t / coldOpenOffsetSec;

      // Reverse-cymbal filtered whoosh riser (exponential ramp)
      const riserEnv = Math.pow(progress, 2.8) * 0.72;
      const noise = (Math.random() * 2 - 1) * riserEnv * 0.45;
      const tonalSweep = Math.sin(2 * Math.PI * (240.0 + Math.pow(progress, 3.0) * 3200.0) * t) * riserEnv * 0.35;
      const subSwell = Math.sin(2 * Math.PI * (45.0 + progress * 75.0) * t) * Math.pow(progress, 2.0) * 0.40;

      const val = noise + tonalSweep + subSwell;
      leftChannel[i] += val * 0.90;
      rightChannel[i] += val * 0.85;
    }

    // Impact transient snap at 1.2s boundary
    const snapStart = coldOpenSamples;
    const snapCount = Math.floor(0.25 * sampleRate);
    for (let s = 0; s < snapCount && (snapStart + s) < totalSamples; s++) {
      const t = s / sampleRate;
      const subDrop = Math.sin(2 * Math.PI * (140.0 * Math.exp(-t * 24.0) + 35.0) * t) * Math.exp(-t / 0.08) * 0.78;
      const cymbalHit = (Math.random() * 2 - 1) * Math.exp(-t / 0.02) * 0.35;
      leftChannel[snapStart + s] += subDrop + cymbalHit;
      rightChannel[snapStart + s] += subDrop + cymbalHit;
    }
  }

  // =========================================================================
  // 0. MANDATORY FRAME-0 ACOUSTIC HOOK TRANSIENT
  // Designed for instant retention & ear-catch across mobile phone speakers and headphones:
  // 1. Sample 0 Sub-Bass Drop (120Hz -> 38Hz over 280ms at -2dBFS = ~0.794 amp)
  // 2. Stereo-Widened Pentatonic Chord Shimmer at t = 0.05s (523Hz, 659Hz, 784Hz, 1046Hz)
  // 3. Phone-audible punch transient (240Hz body + 740/1480/2960Hz snap harmonics)
  // =========================================================================
  const hookStartSample = Math.floor(coldOpenOffsetSec * sampleRate);
  const hookDuration = 0.45;
  const hookSamples = Math.min(totalSamples - hookStartSample, Math.floor(hookDuration * sampleRate));

  for (let i = 0; i < hookSamples; i++) {
    const t = i / sampleRate;
    const destIdx = hookStartSample + i;

    // --- Part A: Sub-Bass Drop (120Hz -> 38Hz over 280ms at -2dBFS = ~0.794 amplitude) ---
    let subDrop = 0;
    if (t < 0.28) {
      const subFreq = 38.0 + 82.0 * Math.exp(-t * 10.5);
      const subEnv = Math.exp(-t / 0.11) * 0.794; // -2 dBFS target
      subDrop = Math.sin(2 * Math.PI * subFreq * t) * subEnv;
    }

    // --- Part B: Stereo-Widened Pentatonic Chord Shimmer at t = 0.05s ---
    // Notes: C5 (523.25Hz), E5 (659.25Hz), G5 (783.99Hz), C6 (1046.50Hz)
    let shimmerL = 0;
    let shimmerR = 0;
    if (t >= 0.05 && t < 0.40) {
      const tShimmer = t - 0.05;
      const attack = Math.min(1.0, tShimmer / 0.012);
      const decay = Math.exp(-tShimmer / 0.095);
      const shimmerEnv = attack * decay * 0.38;

      const n1 = Math.sin(2 * Math.PI * 523.25 * tShimmer); // C5
      const n2 = Math.sin(2 * Math.PI * 659.25 * tShimmer); // E5
      const n3 = Math.sin(2 * Math.PI * 783.99 * tShimmer); // G5
      const n4 = Math.sin(2 * Math.PI * 1046.50 * tShimmer); // C6

      // Stereo widening: Alternate panning & spatial width
      shimmerL = (n1 * 0.75 + n2 * 0.25 + n3 * 0.80 + n4 * 0.20) * shimmerEnv;
      shimmerR = (n1 * 0.25 + n2 * 0.75 + n3 * 0.20 + n4 * 0.80) * shimmerEnv;
    }

    // --- Part C: Phone-Audible Mid-Range Punch (0 to 140ms) ---
    let punch = 0;
    if (t < 0.14) {
      const punchEnv = Math.exp(-t / 0.032);
      const sweepFreq = 260.0 * Math.exp(-t * 22.0) + 85.0;
      const midBody = Math.sin(2 * Math.PI * sweepFreq * t) * punchEnv * 0.42;

      const snapEnv = Math.exp(-t / 0.012);
      const snapNoise = (
        Math.sin(2 * Math.PI * 740.0 * t) * 0.35 +
        Math.sin(2 * Math.PI * 1480.0 * t) * 0.28 +
        Math.sin(2 * Math.PI * 2960.0 * t) * 0.20
      ) * snapEnv * 0.40;

      punch = midBody + snapNoise;
    }

    // --- Part D: Kinetic Whoosh Riser (0 to 380ms) ---
    const whooshEnv = Math.pow(Math.min(1.0, t / 0.24), 1.6) * Math.exp(-Math.max(0, t - 0.24) / 0.08);
    const whooshFreq = 320.0 + Math.pow(t / 0.38, 2.0) * 880.0;
    const whooshTone = (Math.sin(2 * Math.PI * whooshFreq * t) + 0.45 * Math.sin(2 * Math.PI * whooshFreq * 1.5 * t)) * 0.16;
    const noiseTexture = ((Math.random() * 2 - 1) * 0.10) * whooshEnv;
    const whoosh = (whooshTone + noiseTexture) * whooshEnv;

    leftChannel[destIdx] += (subDrop * 0.88 + punch * 0.90 + whoosh * 0.85 + shimmerL);
    // Haas micro-offset on right channel for 3D width
    const rIdx = Math.min(totalSamples - 1, destIdx + Math.floor(0.0025 * sampleRate));
    rightChannel[rIdx] += (subDrop * 0.88 + punch * 0.85 + whoosh * 0.80 + shimmerR);
  }

  // 1. Warm Ambient Sub-Drone & Room Atmosphere (Calming, studio presence)
  let root = activeScale[0];
  while (root > 80) root /= 2;
  while (root < 40) root *= 2;
  for (let i = hookStartSample; i < totalSamples; i++) {
    const t = (i - hookStartSample) / sampleRate;
    const subGround = Math.sin(2 * Math.PI * root * t) * 0.024;
    const warmHarmonic = Math.sin(2 * Math.PI * root * 1.5 * t) * 0.012;
    const airTexture = Math.sin(2 * Math.PI * root * 7.5 * t) * 0.003;
    const breathe = 1.0 + Math.sin(2 * Math.PI * 0.25 * t) * 0.12;

    const ambient = (subGround + warmHarmonic + airTexture) * breathe;
    leftChannel[i] += ambient;
    rightChannel[i] += ambient;
  }

  // 2. Sub-Bass Risers & Flip Impact (Clean low-end swell)
  const riserDuration = 1.2;
  if (Array.isArray(gravitySchedule)) {
    gravitySchedule.forEach((g) => {
      const scheduleTime = g.time + coldOpenOffsetSec;
      if (scheduleTime <= coldOpenOffsetSec || scheduleTime > totalDurationSec) return;

      const riserStartSec = Math.max(coldOpenOffsetSec, scheduleTime - riserDuration);
      const startSample = Math.floor(riserStartSec * sampleRate);
      const endSample = Math.floor(scheduleTime * sampleRate);

      for (let i = startSample; i < endSample; i++) {
        const progress = (i - startSample) / (endSample - startSample);
        const freq = 40.0 * Math.pow(90.0 / 40.0, progress);
        const amp = Math.pow(progress, 2.2) * 0.35;
        const t = (i - startSample) / sampleRate;
        const sampleVal = Math.sin(2 * Math.PI * freq * t) * amp;

        leftChannel[i] += sampleVal * 0.85;
        rightChannel[i] += sampleVal * 0.85;
      }

      // Punch impact
      const punchSamples = Math.floor(0.20 * sampleRate);
      for (let p = 0; p < punchSamples && (endSample + p) < totalSamples; p++) {
        const punchProgress = p / punchSamples;
        const punchFreq = 80.0 * (1.0 - punchProgress * 0.5);
        const punchAmp = (1.0 - punchProgress) * 0.42;
        const t = p / sampleRate;
        const punchVal = Math.sin(2 * Math.PI * punchFreq * t) * punchAmp;

        leftChannel[endSample + p] += punchVal;
        rightChannel[endSample + p] += punchVal;
      }
    });
  }

  // 3. Tactile ASMR Synthesis (Warm Marimba / Kalimba with 12ms soft attack & 220ms decay)
  const adjustedEvents = collisionEvents.map(e => ({
    ...e,
    timestampMs: e.timestampMs + coldOpenOffsetSec * 1000
  }));
  const sortedEvents = [...adjustedEvents].sort((a, b) => a.timestampMs - b.timestampMs);

  for (let eIdx = 0; eIdx < sortedEvents.length; eIdx++) {
    const evt = sortedEvents[eIdx];
    const startSample = Math.floor((evt.timestampMs / 1000) * sampleRate);
    if (startSample >= totalSamples) continue;

    // Viral Meme Sound Effect Trigger (File sample or procedural synth)
    if (evt.type === 'meme_sound' || evt.memeSound) {
      const soundName = evt.sound || evt.memeSound;
      mixMemeSound(leftChannel, rightChannel, startSample, sampleRate, soundName, evt.volume ?? 0.85, (evt.x || 0) / 5.5);
      continue;
    }

    // Overdrive Twist Sub-Bass Tension Riser (Upgrade 2: mid-video retention spike)
    if (evt.type === 'overdrive_twist' || evt.isOverdrive) {
      const riserLenSec = 1.4;
      const riserSamples = Math.floor(riserLenSec * sampleRate);
      const riserStart = Math.max(0, startSample - Math.floor(0.9 * sampleRate));
      for (let s = 0; s < riserSamples && (riserStart + s) < totalSamples; s++) {
        const p = s / riserSamples;
        const t = s / sampleRate;
        // Exponential sub-bass ramp (35 Hz -> 155 Hz)
        const freq = 35.0 * Math.pow(155.0 / 35.0, p);
        const env = Math.pow(p, 2.2) * 0.85;
        const sub = Math.sin(2 * Math.PI * freq * t) * env;
        // High-frequency whoosh riser
        const noise = (Math.random() * 2 - 1) * Math.pow(p, 3.2) * 0.38;
        leftChannel[riserStart + s] += (sub + noise) * 0.95;
        rightChannel[riserStart + s] += (sub + noise) * 0.95;
      }
      // Snap bass drop transient
      const dropSamples = Math.floor(0.28 * sampleRate);
      for (let s = 0; s < dropSamples && (startSample + s) < totalSamples; s++) {
        const t = s / sampleRate;
        const drop = Math.sin(2 * Math.PI * (160.0 * Math.exp(-t * 22.0) + 38.0) * t) * Math.exp(-t / 0.09) * 0.95;
        leftChannel[startSample + s] += drop;
        rightChannel[startSample + s] += drop;
      }
      continue;
    }

    // Concurrency throttle
    let concurrentHits = 0;
    for (let j = Math.max(0, eIdx - 8); j < Math.min(sortedEvents.length, eIdx + 8); j++) {
      if (Math.abs(sortedEvents[j].timestampMs - evt.timestampMs) < 28) {
        concurrentHits++;
      }
    }
    const polyphonyScale = 1.0 / Math.sqrt(Math.max(1, concurrentHits * 0.9));

    const instrument = evt.instrument || 'marimba';
    const velNorm = Math.min(1.0, Math.max(0.25, (evt.velocity || 5.0) / 12.0));
    const velAmp = velNorm * polyphonyScale * 0.45;

    // Stereo spatial panning
    const pan = Math.min(0.85, Math.max(-0.85, (evt.x || 0) / 5.5));
    const panL = Math.cos((pan + 1) * Math.PI * 0.25);
    const panR = Math.sin((pan + 1) * Math.PI * 0.25);

    if (instrument === 'wood_clack' || instrument === 'domino') {
      const hitDuration = 0.045;
      const hitSamples = Math.floor(hitDuration * sampleRate);

      for (let h = 0; h < hitSamples && (startSample + h) < totalSamples; h++) {
        const t = h / sampleRate;
        const thumpEnv = Math.exp(-t / 0.025);
        const thump = Math.sin(2 * Math.PI * 140.0 * (1.0 - t * 4.0) * t) * thumpEnv * 0.32;

        const clickEnv = Math.exp(-t / 0.018);
        const clickNoise = (
          Math.sin(2 * Math.PI * 1150.0 * t) * 0.35 +
          Math.sin(2 * Math.PI * 1680.0 * t) * 0.30 +
          Math.sin(2 * Math.PI * 2240.0 * t) * 0.25
        ) * clickEnv * 0.35;

        const totalHit = (thump + clickNoise) * velAmp;
        leftChannel[startSample + h] += totalHit * panL;
        rightChannel[startSample + h] += totalHit * panR;
      }
    } else if (instrument === 'glass_dink') {
      const hitDuration = 0.16;
      const hitSamples = Math.floor(hitDuration * sampleRate);
      const glassFreq = evt.noteFreq || (evt.noteIndex !== undefined ? activeScale[evt.noteIndex % activeScale.length] * 2 : 1046.5);

      for (let h = 0; h < hitSamples && (startSample + h) < totalSamples; h++) {
        const t = h / sampleRate;
        const attack = Math.min(1.0, t / 0.002);
        const decay = Math.exp(-t / 0.065);
        const env = attack * decay * velAmp * 0.36;

        const f1 = Math.sin(2 * Math.PI * glassFreq * t);
        const f2 = Math.sin(2 * Math.PI * glassFreq * 2.756 * t) * 0.20;
        const totalHit = (f1 + f2) * env;

        leftChannel[startSample + h] += totalHit * panL;
        rightChannel[startSample + h] += totalHit * panR;
      }
    } else {
      // Warm Marimba / Kalimba: Fundamental sine + subtle 2nd harmonic (0.15 gain)
      // Tuned strictly to C Minor Pentatonic (or activeScale)
      let freq;
      if (evt.noteIndex !== undefined) {
        freq = activeScale[Math.abs(evt.noteIndex) % activeScale.length];
      } else if (evt.noteFreq) {
        freq = quantizeToScale(evt.noteFreq, activeScale);
      } else {
        freq = activeScale[eIdx % activeScale.length];
      }

      // 12ms soft attack, 220ms exponential decay
      const hitDuration = 0.26;
      const hitSamples = Math.floor(hitDuration * sampleRate);

      for (let h = 0; h < hitSamples && (startSample + h) < totalSamples; h++) {
        const t = h / sampleRate;

        // 12ms soft attack curve
        const attack = Math.min(1.0, t / 0.012);
        // 220ms exponential decay
        const decay = Math.exp(-t / 0.095);
        const env = attack * decay * velAmp;

        // Fundamental sine + subtle 2nd harmonic (0.15 gain)
        const fundamental = Math.sin(2 * Math.PI * freq * t);
        const secondHarmonic = Math.sin(2 * Math.PI * (freq * 2.0) * t) * 0.15;
        const sampleVal = (fundamental + secondHarmonic) * env * 0.42;

        leftChannel[startSample + h] += sampleVal * panL;
        rightChannel[startSample + h] += sampleVal * panR;

        // Soft studio room echo tap (+60ms delay)
        const echoOffset = Math.floor(0.060 * sampleRate);
        if (startSample + h + echoOffset < totalSamples) {
          leftChannel[startSample + h + echoOffset] += sampleVal * panR * 0.15;
          rightChannel[startSample + h + echoOffset] += sampleVal * panL * 0.15;
        }
      }
    }
  }

  // 3.5 Optional TTS Hook Voice Layer with -6dB Synth Ducking
  if (ttsHookAudioPath && fs.existsSync(ttsHookAudioPath)) {
    const tts = loadWavSample(ttsHookAudioPath);
    if (tts && tts.length > 0) {
      const ttsStart = hookStartSample;
      const duckEnd = Math.min(totalSamples, ttsStart + tts.length + Math.floor(0.15 * sampleRate));
      const duckMultiplier = 0.501; // -6 dB ducking

      // Apply -6dB ducking to background synth soundtrack during voiceover
      for (let i = ttsStart; i < duckEnd; i++) {
        // Release ramp during last 150ms
        const releaseFactor = i >= (ttsStart + tts.length) ? (i - (ttsStart + tts.length)) / Math.floor(0.15 * sampleRate) : 0;
        const curDucking = duckMultiplier + (1.0 - duckMultiplier) * releaseFactor;
        leftChannel[i] *= curDucking;
        rightChannel[i] *= curDucking;
      }

      // Mix TTS voiceover into master channels
      for (let s = 0; s < tts.length && (ttsStart + s) < totalSamples; s++) {
        leftChannel[ttsStart + s] += tts.left[s] * 0.95;
        rightChannel[ttsStart + s] += tts.right[s] * 0.95;
      }
      console.log(`[AudioSynth] Mixed TTS hook layer with -6dB ducking (${(tts.length / sampleRate).toFixed(2)}s).`);
    }
  }

  // 4. Master Soft-Clipper: Math.tanh(sample * 0.85) to prevent any peak above -1.0 dBFS
  const wavBuffer = createStereoWavBuffer(leftChannel, rightChannel, sampleRate);
  fs.writeFileSync(outputPath, wavBuffer);
  console.log(`[AudioSynth] Generated clean ASMR soundtrack -> ${outputPath} (${(wavBuffer.length / 1024 / 1024).toFixed(2)} MB)`);
  return outputPath;
}

/**
 * Procedural/System TTS Voiceover generator
 * Synthesizes hook text into a WAV file using macOS say or fallback
 */
export function generateTTSHook(text, outputPath) {
  if (!text) return null;
  const cleanText = text.replace(/[^a-zA-Z0-9\s%!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanText) return null;

  try {
    const tempAiff = outputPath.replace(/\.wav$/, '.aiff');
    const sayRes = spawnSync('say', ['-v', 'Samantha', '-r', '195', cleanText, '-o', tempAiff]);
    if (sayRes.status === 0 && fs.existsSync(tempAiff) && fs.statSync(tempAiff).size > 100) {
      spawnSync('ffmpeg', ['-y', '-hide_banner', '-nostats', '-i', tempAiff, '-ar', '48000', '-ac', '2', outputPath]);
      if (fs.existsSync(tempAiff)) fs.unlinkSync(tempAiff);
      if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 100) {
        return outputPath;
      }
    }
  } catch (_) {}
  return null;
}

function createStereoWavBuffer(leftChannel, rightChannel, sampleRate) {
  const numChannels = 2;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const numSamples = leftChannel.length;
  const dataSize = numSamples * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF Header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // "fmt "
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);

  // "data"
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // 1-pole warm studio lowpass filter
  let lpfL = 0;
  let lpfR = 0;
  const lpfAlpha = 0.65;

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    lpfL = lpfL + lpfAlpha * (leftChannel[i] - lpfL);
    lpfR = lpfR + lpfAlpha * (rightChannel[i] - lpfR);

    // Mandatory Master Soft-Clipper: Math.tanh(s * 0.85)
    // Never peaks above -1.0 dBFS (~0.89 max amplitude)
    let sL = Math.tanh(lpfL * 0.85);
    let sR = Math.tanh(lpfR * 0.85);

    // Absolute clamp safety
    sL = Math.max(-0.95, Math.min(0.95, sL));
    sR = Math.max(-0.95, Math.min(0.95, sR));

    buffer.writeInt16LE(Math.floor(sL * 32767), offset);
    offset += 2;
    buffer.writeInt16LE(Math.floor(sR * 32767), offset);
    offset += 2;
  }

  return buffer;
}
