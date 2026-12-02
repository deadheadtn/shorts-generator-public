import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { synthesizeSoundtrack, generateTTSHook } from './audio_synth.js';
import { buildQuizAudio } from './quiz_audio.js';
import { buildTimeline } from './src/quiz_timeline.js';

let options; // CLI options, set in main(); renderVideo reads climaxFrames from it

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    id: null,
    mode: '30s',
    duration: null,
    frames: null,
    outputDir: './output',
    archetypes: false,
    manifest: null,
    target: null, // 'shorts' (32.0s) or 'tiktok-monetized' (62.0s)
    tiktokMonetized: false,
    climaxFrames: 24, // 30K View Jail Escape: Snap climax termination (0.4s) prevents viewer swipe-away
    prewarmFrames: 45, // Sub-2s Anti-Swipe: Step physics 45 frames before capture so Frame 1 is high impact
    coldOpen: false,  // Sub-2s Anti-Swipe: Flash-forward 1.2s chaos teaser prepended with bass drop
    ttsHook: false    // Sub-2s Anti-Swipe: Voiceover TTS hook layer with -6dB synth ducking
  };

  args.forEach(arg => {
    if (arg.startsWith('--id=')) {
      options.id = arg.split('=')[1];
    } else if (arg.startsWith('--mode=')) {
      options.mode = arg.split('=')[1];
    } else if (arg.startsWith('--target=')) {
      options.target = arg.split('=')[1].toLowerCase();
      if (options.target === 'tiktok-monetized' || options.target === 'monetized') {
        options.tiktokMonetized = true;
      }
    } else if (arg.startsWith('--duration=')) {
      options.duration = parseFloat(arg.split('=')[1]);
    } else if (arg.startsWith('--frames=')) {
      options.frames = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--climax-frames=')) {
      options.climaxFrames = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--prewarm-frames=')) {
      options.prewarmFrames = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--output-dir=')) {
      options.outputDir = arg.split('=')[1];
    } else if (arg.startsWith('--manifest=')) {
      options.manifest = arg.split('=')[1];
    } else if (arg === '--archetypes') {
      options.archetypes = true;
    } else if (arg === '--tiktok-monetized') {
      options.tiktokMonetized = true;
      options.target = 'tiktok-monetized';
    } else if (arg === '--cold-open') {
      options.coldOpen = true;
    } else if (arg === '--tts-hook') {
      options.ttsHook = true;
    }
  });

  if (!options.manifest) {
    if (options.id && !isNaN(parseInt(options.id, 10)) && parseInt(options.id, 10) >= 100) {
      options.manifest = 'satisfying_manifest.json';
    } else {
      options.manifest = 'videos_manifest.json';
    }
  }

  const isSatisfying = options.manifest.includes('satisfying');

  if (!options.target) {
    options.target = options.tiktokMonetized ? 'tiktok-monetized' : 'shorts';
  }

  if (options.target === 'tiktok-monetized' || options.tiktokMonetized) {
    options.target = 'tiktok-monetized';
    options.duration = 62.0; // 62.0s @ 60 FPS (Best of 3 Rounds Tournament)
    options.frames = 3720;
  } else if (!options.frames) {
    if (options.mode === '10s' || options.mode === 'quick') {
      options.frames = 600;  // 10.0s @ 60 FPS
      options.duration = 10.0;
    } else if (options.duration) {
      // Enforce strict minimum 50.0s duration unless quick mode
      options.duration = Math.max(50.0, options.duration);
      options.frames = Math.round(options.duration * 60);
    } else {
      // Default: 52.0s @ 60 FPS (3,120 frames) ensuring > 50s runtime
      options.duration = isSatisfying ? 62.0 : 52.0;
      options.frames = Math.round(options.duration * 60);
    }
  } else {
    if (options.frames < 3000 && options.mode !== 'quick' && options.mode !== '10s') {
      options.frames = 3120;
    }
    options.duration = options.frames / 60;
  }

  return options;
}

// Two-pass ffmpeg loudnorm to -14 LUFS. Raw synth output ranged -36..-14 LUFS between episodes and YouTube only ever turns audio down.
function normalizeLoudness(wavPath) {
  const target = 'I=-14:TP=-1.5:LRA=20';
  const probe = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', wavPath, '-af', `loudnorm=${target}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
  const err = probe.stderr || '';
  const m = JSON.parse(err.slice(err.lastIndexOf('{'), err.lastIndexOf('}') + 1));
  if (!isFinite(parseFloat(m.input_i))) return; // silent track, nothing to normalize
  const tmp = wavPath.replace(/\.wav$/, '_norm.wav');
  const apply = spawnSync('ffmpeg', ['-y', '-hide_banner', '-nostats', '-i', wavPath, '-af',
    `loudnorm=${target}:measured_I=${m.input_i}:measured_LRA=${m.input_lra}:measured_TP=${m.input_tp}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
    '-ar', '48000', tmp], { encoding: 'utf8' });
  if (apply.status !== 0) throw new Error(`loudnorm failed: ${(apply.stderr || '').slice(-400)}`);
  fs.renameSync(tmp, wavPath);
  console.log(`[AudioSynth] Loudness ${m.input_i} LUFS -> -14 LUFS`);
}

async function renderVideo(page, videoConfig, totalFrames, outputDir, port, manifestFile) {
  const videoId = videoConfig.id;
  const padId = String(videoId).padStart(2, '0');
  const archetype = videoConfig.archetype;
  const isQuiz = archetype === 'flag_quiz' || archetype === 'spot_the_fake_flag' || archetype === 'which_came_first' || archetype === 'genius_math' || !!videoConfig.quiz;
  if (isQuiz) totalFrames = Math.round(buildTimeline(videoConfig).duration * 60); // quiz length is set by its timeline, not the 50s physics minimum
  const outputMp4Name = `video_${padId}_${archetype}.mp4`;
  const outputMp4 = path.resolve(outputDir, outputMp4Name);
  const tempWav = path.resolve(outputDir, `temp_audio_${padId}.wav`);
  const tempMjpeg = path.resolve(outputDir, `temp_video_${padId}.mkv`);

  console.log(`\n======================================================`);
  console.log(`🎬 STARTING RENDER: Video #${padId} [${videoConfig.title}]`);
  console.log(`   Archetype: ${archetype}`);
  console.log(`   Hook: "${videoConfig.hook_text}"`);
  console.log(`   Target Max: ${totalFrames} frames @ 60 FPS (${(totalFrames / 60).toFixed(1)}s)`);
  console.log(`======================================================\n`);

  const manifestQuery = manifestFile ? `&manifest=${encodeURIComponent(manifestFile)}` : '';
  const targetQuery = options.target ? `&target=${encodeURIComponent(options.target)}` : '';
  const sceneUrl = `http://localhost:${port}/?id=${videoId}${manifestQuery}${targetQuery}`;
  await page.goto(sceneUrl);
  await page.waitForFunction(() => window.__SCENE_READY__ === true || !!window.__INIT_ERROR__, { timeout: 35000 });
  const initError = await page.evaluate(() => window.__INIT_ERROR__);
  if (initError) throw new Error(`Scene init failed for video ${padId}: ${initError}`);

  // Upgrade 2: Pre-capture Frame 90 Hero Thumbnail for Frame 0 Bake-in
  const heroThumbFrame = Math.min(90, Math.floor(totalFrames * 0.25));
  let heroBuffer = null;
  console.log(`[Video ${padId}] 📸 Pre-capturing Frame ${heroThumbFrame} hero thumbnail for Frame 0 bake-in...`);
  for (let preF = 0; preF <= heroThumbFrame; preF++) {
    const preRes = await page.evaluate((idx) => window.stepSimulationFrame(idx), preF);
    if (preF === heroThumbFrame && preRes?.imageBase64) {
      const b64 = preRes.imageBase64.replace(/^data:image\/jpeg;base64,/, '');
      heroBuffer = Buffer.from(b64, 'base64');
      const thumbJpgName = `thumb_${padId}_${archetype}.jpg`;
      const thumbPath = path.resolve(outputDir, thumbJpgName);
      fs.writeFileSync(thumbPath, heroBuffer);
      console.log(`📸 [Video ${padId}] Saved hero thumbnail: ${thumbJpgName}`);
    }
  }

  // Reload scene fresh for clean deterministic recording pass
  await page.goto(sceneUrl);
  await page.waitForFunction(() => window.__SCENE_READY__ === true || !!window.__INIT_ERROR__, { timeout: 35000 });

  // Sub-2s Anti-Swipe: Physics Pre-warm
  // Steps simulation before frame capture starts so Frame 1 is already in full kinetic collision
  const prewarmCount = options.prewarmFrames !== undefined ? options.prewarmFrames : 45;
  if (prewarmCount > 0) {
    console.log(`[Video ${padId}] ⚡ Pre-warming physics simulation by ${prewarmCount} steps before capture...`);
    await page.evaluate((count) => {
      if (typeof window.prewarmSimulation === 'function') {
        window.prewarmSimulation(count);
      }
    }, prewarmCount);
  }

  const ffmpegVideo = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', '60',
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    tempMjpeg
  ]);

  let ffmpegError = '';
  ffmpegVideo.stderr.on('data', (d) => {
    ffmpegError += d.toString();
  });

  const startTime = Date.now();
  let frameCount = 0;
  let finishedAtFrame = null;
  // 30K View Jail Escape: Snap climax termination (24 frames = 0.4s) prevents viewer swipe-away before video end
  const climaxPostFrames = options.climaxFrames || 24; 

  for (let f = 0; f < totalFrames; f++) {
    const frameResult = await page.evaluate((frameIdx) => {
      return window.stepSimulationFrame(frameIdx);
    }, f);

    if (!frameResult || !frameResult.imageBase64) {
      throw new Error(`Failed to capture frame ${f}`);
    }

    const base64Data = frameResult.imageBase64.replace(/^data:image\/jpeg;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // Upgrade 2: Bake Frame 90 Hero Thumbnail directly into Frame 0 of video stream
    let bufferToWrite = buffer;
    if (f === 0 && heroBuffer) {
      bufferToWrite = heroBuffer;
    }
    
    const canWrite = ffmpegVideo.stdin.write(bufferToWrite);
    if (!canWrite) {
      await new Promise(resolve => ffmpegVideo.stdin.once('drain', resolve));
    }

    frameCount++;

    // 1. Dynamic Match Termination Climax Lock
    // STRICT MINIMUM DURATION: Never terminate early before at least 50.0 seconds (3,000 frames)
    const minRequiredFrames = Math.min(totalFrames, 3000);
    if (frameResult.matchState === 'FINISHED' && finishedAtFrame === null && f >= minRequiredFrames) {
      finishedAtFrame = f;
      const winnerName = frameResult.winner?.name || 'CHAMPION';
      console.log(`\n🏆 [Video ${padId}] MATCH FINISHED at frame ${f} (${(f / 60).toFixed(1)}s)! Winner: ${winnerName}. Recording ${climaxPostFrames} climax snap frames...`);
    }

    // Terminate cleanly (0.4s snap cut) only after 50.0s minimum is satisfied
    if (finishedAtFrame !== null && f >= minRequiredFrames && (f - finishedAtFrame) >= climaxPostFrames) {
      console.log(`\n🎬 [Video ${padId}] Climax snap cut complete at frame ${f} (${(frameCount / 60).toFixed(1)}s). Cleanly ending recording to maximize retention.`);
      break;
    }

    if (f % 60 === 0 || f === totalFrames - 1) {
      const elapsedSec = (Date.now() - startTime) / 1000;
      const fps = (frameCount / elapsedSec).toFixed(1);
      const progress = ((frameCount / totalFrames) * 100).toFixed(1);
      process.stdout.write(`\r[Video ${padId}] Frame ${frameCount}/${totalFrames} (${progress}%) | ${fps} FPS | Active: ${frameResult.activeCount ?? 0} | Collisions: ${frameResult.collisionsCount ?? 0}   `);
    }
  }

  process.stdout.write('\n');
  ffmpegVideo.stdin.end();

  await new Promise((resolve, reject) => {
    ffmpegVideo.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg video stream exited with code ${code}: ${ffmpegError}`));
    });
  });

  // Extract collision logs from engine
  const collisionEvents = await page.evaluate(() => window.collisionEvents || []);
  console.log(`[Video ${padId}] Simulation logged ${collisionEvents.length} audio events.`);

  const durationSec = frameCount / 60;

  // Sub-2s Anti-Swipe: Cold-Open Flash-Forward Option (--cold-open)
  // Extracts 72 frames (1.2s) from peak chaos window, overlays "WAIT FOR THE END...", and prepends
  let finalVideoInput = tempMjpeg;
  let tempTeaser = null;
  let tempConcat = null;

  if (options.coldOpen) {
    console.log(`[Video ${padId}] ⚡ Generating Cold-Open Flash-Forward Teaser (1.2s / 72 frames)...`);
    const chaosStartTime = Math.min(15.0, Math.max(1.0, durationSec * 0.4));
    tempTeaser = path.resolve(outputDir, `temp_teaser_${padId}.mp4`);
    tempConcat = path.resolve(outputDir, `temp_concat_${padId}.mp4`);

    const teaserRes = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-nostats',
      '-ss', String(chaosStartTime),
      '-t', '1.2',
      '-i', tempMjpeg,
      '-vf', "drawtext=text='WAIT FOR THE END...':fontcolor=white:fontsize=84:x=(w-text_w)/2:y=(h-text_h)/2:box=1:boxcolor=black@0.75:boxborderw=24",
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      tempTeaser
    ]);

    if (teaserRes.status === 0 && fs.existsSync(tempTeaser)) {
      const concatRes = spawnSync('ffmpeg', [
        '-y', '-hide_banner', '-nostats',
        '-i', tempTeaser,
        '-i', tempMjpeg,
        '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0[v]',
        '-map', '[v]',
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '18',
        '-pix_fmt', 'yuv420p',
        tempConcat
      ]);
      if (concatRes.status === 0 && fs.existsSync(tempConcat)) {
        finalVideoInput = tempConcat;
        console.log(`[Video ${padId}] ⚡ Cold-Open Flash-Forward successfully prepended!`);
      }
    }
  }

  // Sub-2s Anti-Swipe: Optional Voiceover TTS Hook Layer
  let ttsWavPath = null;
  if (options.ttsHook && videoConfig.hook_text) {
    const candidateTts = path.resolve(outputDir, `temp_tts_${padId}.wav`);
    ttsWavPath = generateTTSHook(videoConfig.hook_text, candidateTts);
  }

  // Procedurally synthesize stereo soundtrack matching recorded duration (+ cold open if active)
  if (isQuiz) await buildQuizAudio({ config: videoConfig, durationSec, outputPath: tempWav });
  else synthesizeSoundtrack({
    durationSec,
    sampleRate: 48000,
    collisionEvents,
    gravitySchedule: videoConfig.gravity_schedule,
    scaleType: videoConfig.scale_type || 'c_minor_pentatonic',
    scale: videoConfig.audio_scale,
    coldOpen: options.coldOpen,
    ttsHookAudioPath: ttsWavPath,
    outputPath: tempWav
  });
  normalizeLoudness(tempWav);

  // Mux video stream + synthesized audio soundtrack into final MP4
  const finalDurationSec = durationSec + (options.coldOpen ? 1.2 : 0);
  console.log(`[Video ${padId}] Muxing video (${finalDurationSec.toFixed(1)}s) and synthesized audio into final H.264 MP4...`);
  await new Promise((resolve, reject) => {
    const muxer = spawn('ffmpeg', [
      '-y',
      '-i', finalVideoInput,
      '-i', tempWav,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      outputMp4
    ]);

    muxer.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg muxing failed with code ${code}`));
    });
  });

  // Clean temporary files
  if (fs.existsSync(tempMjpeg)) fs.unlinkSync(tempMjpeg);
  if (fs.existsSync(tempWav)) fs.unlinkSync(tempWav);
  if (tempTeaser && fs.existsSync(tempTeaser)) fs.unlinkSync(tempTeaser);
  if (tempConcat && fs.existsSync(tempConcat)) fs.unlinkSync(tempConcat);
  if (ttsWavPath && fs.existsSync(ttsWavPath)) fs.unlinkSync(ttsWavPath);

  // Friendly named alias
  if (archetype === 'supercar_mega_race') {
    const aliasNamedMp4 = path.resolve(outputDir, `supercar_mega_race.mp4`);
    try { fs.copyFileSync(outputMp4, aliasNamedMp4); } catch (e) {}
  }

  // Tip #6 (Trending Audio Workflows): Staging copy for mobile uploads with trending sounds
  const mobileStagingDir = path.resolve(outputDir, 'staging_mobile');
  if (!fs.existsSync(mobileStagingDir)) {
    fs.mkdirSync(mobileStagingDir, { recursive: true });
  }
  try {
    fs.copyFileSync(outputMp4, path.resolve(mobileStagingDir, outputMp4Name));
  } catch (_) {}

  const stats = fs.statSync(outputMp4);
  const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log(`✅ COMPLETED: ${outputMp4}`);
  console.log(`   Size: ${sizeMB} MB | Duration: ${durationSec.toFixed(1)}s | Render Time: ${totalDuration}s\n`);
}

async function main() {
  options = parseArgs();
  console.log('--- 3D Short-Form Video Factory ---');
  console.log(`Manifest: ${options.manifest}`);
  console.log(`Target Duration: ${options.duration.toFixed(1)}s (${options.frames} frames @ 60 FPS)`);
  console.log('Options:', options);

  if (!fs.existsSync(options.outputDir)) {
    fs.mkdirSync(options.outputDir, { recursive: true });
  }

  const manifestPath = path.resolve(options.manifest);
  if (!fs.existsSync(manifestPath)) {
    console.error(`Manifest file not found: ${manifestPath}`);
    process.exit(1);
  }

  const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestRaw);

  const isSatisfying = options.manifest.includes('satisfying');
  const defaultArchetypeIds = isSatisfying ? [101, 106, 111, 116, 121, 126] : [1, 6, 11, 16, 21, 26];

  let targetVideos = [];

  if (options.archetypes || options.id === 'archetypes') {
    targetVideos = defaultArchetypeIds.map(id => manifest.find(v => v.id === id)).filter(Boolean);
  } else if (options.id) {
    if (options.id.includes(',')) {
      const ids = options.id.split(',').map(Number);
      targetVideos = manifest.filter(v => ids.includes(v.id));
    } else if (options.id.includes('-')) {
      const [start, end] = options.id.split('-').map(Number);
      targetVideos = manifest.filter(v => v.id >= start && v.id <= end);
    } else if (options.id !== 'all') {
      const singleId = parseInt(options.id, 10);
      targetVideos = manifest.filter(v => v.id === singleId);
    } else {
      targetVideos = manifest;
    }
  } else {
    targetVideos = defaultArchetypeIds.map(id => manifest.find(v => v.id === id)).filter(Boolean);
  }

  if (targetVideos.length === 0) {
    console.error('No matching videos found in manifest.');
    process.exit(1);
  }

  console.log(`Queued ${targetVideos.length} video(s) for rendering.`);

  const serverPort = 5174;
  const viteServer = await createServer({
    server: { port: serverPort },
  });
  await viteServer.listen();
  console.log(`Vite scene server listening on http://localhost:${serverPort}`);

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--enable-webgl',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--window-size=1080,1920'
    ]
  });

  const context = await browser.newContext({
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1
  });

  const page = await context.newPage();
  page.on('console', msg => {
    if (msg.type() === 'error') console.error('BROWSER ERROR:', msg.text());
  });

  try {
    for (let i = 0; i < targetVideos.length; i++) {
      const videoConfig = targetVideos[i];
      await renderVideo(page, videoConfig, options.frames, options.outputDir, serverPort, options.manifest);
    }
    console.log('🎉 ALL BATCH RENDERS COMPLETED SUCCESSFULLY!');
  } catch (err) {
    console.error('Batch render error:', err);
    process.exitCode = 1;
  } finally {
    await browser.close();
    await viteServer.close();
    process.exit(); // an aborted render leaves the frame-pipe ffmpeg child open, which otherwise keeps node alive forever
  }
}

main().catch(console.error);
