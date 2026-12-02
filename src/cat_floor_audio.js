import fs from 'node:fs';

/**
 * ============================================================================
 * CAT FLOOR AUDIO SYNTHESIZER (src/cat_floor_audio.js)
 * ============================================================================
 * Generates tactile 48kHz 16-bit stereo WAV audio directly synchronized
 * to Cat Floor physics telemetry:
 * 1. String Drag: Band-pass filtered friction noise (1200 Hz - 4500 Hz) scaling with velocity
 * 2. Robotic Toy: Plastic wheel hum (280 Hz) + gear whine (1800 Hz) + spin electronic warbles
 * 3. Mouse & Insects: Rapid hardwood claw micro-transients (4000 Hz - 9500 Hz, 5ms @ 22-35 taps/sec)
 *    + occasional 4.8 kHz mouse squeak
 * 4. Stereo Panning: Dynamic -0.9 to +0.9 matching actor X coordinates
 * ============================================================================
 */

// Biquad Bandpass Filter implementation (Direct Form II Transposed)
class BiquadBPF {
  constructor(sampleRate, centerFreq, q) {
    this.sampleRate = sampleRate;
    this.updateCoefficients(centerFreq, q);
    this.s1 = 0;
    this.s2 = 0;
  }

  updateCoefficients(f0, q) {
    const w0 = (2 * Math.PI * f0) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;

    this.b0 = alpha / a0;
    this.b1 = 0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * Math.cos(w0)) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  process(input) {
    const out = this.b0 * input + this.s1;
    this.s1 = this.b1 * input - this.a1 * out + this.s2;
    this.s2 = this.b2 * input - this.a2 * out;
    return out;
  }
}

export function synthesizeCatFloorAudio(options = {}) {
  const {
    durationSec = 60.0,
    sampleRate = 48000,
    telemetry = [],
    outputPath
  } = options;

  const totalSamples = Math.ceil(durationSec * sampleRate);
  const leftChannel = new Float32Array(totalSamples);
  const rightChannel = new Float32Array(totalSamples);
  const samplesPerFrame = sampleRate / 60; // 800 samples per video frame

  // 1. Silent Room Tone (Ultra-low level analog air & warm floor presence < -48 dBFS)
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const roomSub = Math.sin(2 * Math.PI * 48.0 * t) * 0.0018;
    const roomAir = (Math.random() - 0.5) * 0.0006;
    const ambient = roomSub + roomAir;
    leftChannel[i] += ambient;
    rightChannel[i] += ambient;
  }

  // Filters for tactile friction and claw clicks
  const stringFilterL = new BiquadBPF(sampleRate, 2850, 1.25); // 1200 - 4500 Hz
  const stringFilterR = new BiquadBPF(sampleRate, 2850, 1.25);
  const clawFilterL = new BiquadBPF(sampleRate, 6200, 1.4);   // 4000 - 9500 Hz
  const clawFilterR = new BiquadBPF(sampleRate, 6200, 1.4);

  // Persistent oscillator phase states
  let phaseUfoWheel = 0;
  let phaseUfoGear = 0;
  let phaseUfoChirp = 0;
  let currentStringGain = 0;
  let currentUfoGain = 0;

  // Claw tap state trackers
  let tapCounter = 0;
  let activeTransients = []; // list of running micro-transients { remainingSamples, panL, panR, isMouse }

  // Mouse squeak state tracker
  let mouseSqueakSamplesRemaining = 0;
  let mouseSqueakSampleIdx = 0;
  let mouseSqueakPanL = 0.5;
  let mouseSqueakPanR = 0.5;

  // Process sample by sample
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const frameIdx = Math.min(telemetry.length - 1, Math.floor(i / samplesPerFrame));
    const telem = telemetry[frameIdx] || {
      actorType: 'string',
      x: 0,
      z: 0,
      speed: 0,
      isMoving: false,
      isFreezing: false,
      isSpinning: false,
      isSqueaking: false
    };

    // Calculate Equal-Power Stereo Panning (-0.9 to +0.9 matching actor X)
    const pan = Math.max(-0.9, Math.min(0.9, (telem.x || 0) / 10.0));
    const panAngle = (pan + 1.0) * (Math.PI / 4); // 0 to PI/2
    const panGainL = Math.cos(panAngle);
    const panGainR = Math.sin(panAngle);

    // ========================================================================
    // ACTOR A: StringToy Friction Drag
    // ========================================================================
    if (telem.actorType === 'string') {
      const targetGain = Math.min(1.0, (telem.speed || 0) / 7.0) * 0.35;
      currentStringGain += (targetGain - currentStringGain) * 0.003;

      if (currentStringGain > 0.001) {
        // Band-pass filtered friction noise (1200 - 4500 Hz)
        const rawNoise = (Math.random() * 2 - 1);
        const frictionL = stringFilterL.process(rawNoise);
        const frictionR = stringFilterR.process(rawNoise);

        // Wood plank micro-grain friction texture modulation
        const microMod = 1.0 + Math.sin(t * 180.0) * 0.15;
        const dragSignal = currentStringGain * microMod;

        leftChannel[i] += frictionL * dragSignal * panGainL;
        rightChannel[i] += frictionR * dragSignal * panGainR;
      }
    }

    // ========================================================================
    // ACTOR B: UfoToy Robotic Wheel Hum + Gear Whine + Spin Warble
    // ========================================================================
    else if (telem.actorType === 'ufo') {
      const targetGain = (telem.isMoving ? Math.min(1.0, (telem.speed || 0) / 5.0) : 0.0) * 0.22;
      currentUfoGain += (targetGain - currentUfoGain) * 0.005;

      // Wheel rolling hum (280 Hz) + gear whine (1800 Hz)
      phaseUfoWheel += (2 * Math.PI * 280.0) / sampleRate;
      phaseUfoGear += (2 * Math.PI * 1800.0) / sampleRate;
      if (phaseUfoWheel > 2 * Math.PI) phaseUfoWheel -= 2 * Math.PI;
      if (phaseUfoGear > 2 * Math.PI) phaseUfoGear -= 2 * Math.PI;

      const wheelTone = Math.sin(phaseUfoWheel) * 0.15;
      const subHarmonic = Math.sin(phaseUfoWheel * 0.5) * 0.06;
      const gearWhine = Math.sin(phaseUfoGear) * 0.08;
      const motorBuzz = (Math.random() - 0.5) * 0.02;

      const ufoMotorSignal = (wheelTone + subHarmonic + gearWhine + motorBuzz) * currentUfoGain;
      leftChannel[i] += ufoMotorSignal * panGainL;
      rightChannel[i] += ufoMotorSignal * panGainR;

      // Electronic spin warble/beep when spinning in place
      if (telem.isSpinning) {
        const chirpFreq = 2400.0 + Math.sin(t * 30.0) * 750.0;
        phaseUfoChirp += (2 * Math.PI * chirpFreq) / sampleRate;
        if (phaseUfoChirp > 2 * Math.PI) phaseUfoChirp -= 2 * Math.PI;

        // Electronic beeping rhythm (16 Hz gate)
        const beepingGate = Math.sin(t * 90.0) > 0 ? 1.0 : 0.1;
        const chirpSignal = Math.sin(phaseUfoChirp) * 0.07 * beepingGate;
        leftChannel[i] += chirpSignal * panGainL;
        rightChannel[i] += chirpSignal * panGainR;
      }
    }

    // ========================================================================
    // ACTORS C & D: Mouse & Insect Claw Taps on Hardwood
    // ========================================================================
    else if (telem.actorType === 'mouse' || telem.actorType === 'insect') {
      const isMouse = telem.actorType === 'mouse';
      const tapRate = isMouse ? 22 : 32; // 22 taps/sec for mouse, 32 taps/sec for beetle legs
      const tapIntervalSamples = Math.floor(sampleRate / tapRate);

      if (telem.isMoving) {
        tapCounter++;
        if (tapCounter >= tapIntervalSamples) {
          tapCounter = 0;
          // Trigger a 5ms micro-transient (5ms * 48 = 240 samples)
          activeTransients.push({
            totalSamples: 240,
            remainingSamples: 240,
            panL: panGainL,
            panR: panGainR,
            isMouse: isMouse
          });
        }
      } else {
        tapCounter = 0;
      }

      // Check mouse squeak trigger
      if (isMouse && telem.isSqueaking && mouseSqueakSamplesRemaining <= 0) {
        mouseSqueakSamplesRemaining = Math.floor(0.14 * sampleRate); // 140ms
        mouseSqueakSampleIdx = 0;
        mouseSqueakPanL = panGainL;
        mouseSqueakPanR = panGainR;
      }
    }

    // Process active claw transients
    for (let k = activeTransients.length - 1; k >= 0; k--) {
      const tr = activeTransients[k];
      const elapsed = tr.totalSamples - tr.remainingSamples;
      const progress = elapsed / tr.totalSamples;

      // 5ms micro-transient: sharp attack & fast exponential decay (tau ~ 1.2ms)
      const decay = Math.exp(-elapsed / (0.0014 * sampleRate));
      const impulse = (Math.random() * 2 - 1);
      const filteredClick = clawFilterL.process(impulse) * decay * (tr.isMouse ? 0.32 : 0.24);

      // Low wood plank thud resonance (1400 Hz)
      const woodResonance = Math.sin((elapsed / sampleRate) * 2 * Math.PI * 1450.0) * decay * 0.08;
      const tapSample = filteredClick + woodResonance;

      leftChannel[i] += tapSample * tr.panL;
      rightChannel[i] += tapSample * tr.panR;

      tr.remainingSamples--;
      if (tr.remainingSamples <= 0) {
        activeTransients.splice(k, 1);
      }
    }

    // Process 4.8 kHz mouse squeak
    if (mouseSqueakSamplesRemaining > 0) {
      const squeakT = mouseSqueakSampleIdx / sampleRate;
      // 4.8 kHz with slight organic vibrato and pitch contour
      const freqContour = 4800.0 + Math.sin(squeakT * 120.0) * 140.0;
      const env = Math.sin(Math.min(1.0, mouseSqueakSampleIdx / (0.14 * sampleRate)) * Math.PI);
      const squeakWave = Math.sin(squeakT * 2 * Math.PI * freqContour) * env * 0.09;

      leftChannel[i] += squeakWave * mouseSqueakPanL;
      rightChannel[i] += squeakWave * mouseSqueakPanR;

      mouseSqueakSampleIdx++;
      mouseSqueakSamplesRemaining--;
    }
  }

  // ==========================================================================
  // WAV PCM 16-Bit Export with Soft-Clipping
  // ==========================================================================
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = totalSamples * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF Header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);

  // data chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Soft-clipper and PCM conversion
  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    let sL = Math.tanh(leftChannel[i] * 0.92);
    let sR = Math.tanh(rightChannel[i] * 0.92);

    sL = Math.max(-0.95, Math.min(0.95, sL));
    sR = Math.max(-0.95, Math.min(0.95, sR));

    buffer.writeInt16LE(Math.floor(sL * 32767), offset);
    offset += 2;
    buffer.writeInt16LE(Math.floor(sR * 32767), offset);
    offset += 2;
  }

  if (outputPath) {
    fs.writeFileSync(outputPath, buffer);
    console.log(`[CatFloorAudio] Successfully synthesized ${durationSec.toFixed(1)}s stereo 48kHz WAV: ${outputPath}`);
  }

  return buffer;
}
