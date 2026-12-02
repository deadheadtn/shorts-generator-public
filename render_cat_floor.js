import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { synthesizeCatFloorAudio } from './src/cat_floor_audio.js';

/**
 * ============================================================================
 * CAT FLOOR 4K 60FPS BATCH & LONG-FORM RENDERER (render_cat_floor.js)
 * ============================================================================
 * Deterministic frame stepping via Playwright & Three.js WebGL.
 * Features:
 * - 60 FPS deterministic stepping via window.stepFrame(frameIdx)
 * - Multi-seed pool segment generator (--generate-pool=8)
 * - Seeded pseudo-random shuffle concatenator (--concat-hours=N)
 * - 1080p (1920x1080) and 4K (3840x2160) resolution support
 * - Dynamic stereo-panned 48kHz audio synthesis (src/cat_floor_audio.js)
 * - Instant long-form assembly via FFmpeg stream copy
 * ============================================================================
 */

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    resolution: '1080p',
    duration: 60.0,
    frames: null,
    actor: 'all', // 'all', 'string', 'ufo', 'mouse', 'insect'
    outputDir: './output',
    concatHours: null,
    quick: false,
    existing: null,
    generatePool: null, // e.g. 8
    seed: 101
  };

  args.forEach(arg => {
    if (arg.startsWith('--resolution=')) {
      options.resolution = arg.split('=')[1].toLowerCase();
    } else if (arg.startsWith('--duration=')) {
      options.duration = parseFloat(arg.split('=')[1]);
    } else if (arg.startsWith('--frames=')) {
      options.frames = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--actor=')) {
      options.actor = arg.split('=')[1].toLowerCase();
    } else if (arg.startsWith('--output-dir=')) {
      options.outputDir = arg.split('=')[1];
    } else if (arg.startsWith('--concat-hours=')) {
      options.concatHours = parseFloat(arg.split('=')[1]);
    } else if (arg.startsWith('--existing=')) {
      options.existing = arg.split('=')[1];
    } else if (arg.startsWith('--generate-pool=')) {
      options.generatePool = parseInt(arg.split('=')[1], 10);
    } else if (arg === '--generate-pool') {
      options.generatePool = 8;
    } else if (arg.startsWith('--seed=')) {
      options.seed = parseInt(arg.split('=')[1], 10);
    } else if (arg === '--quick' || arg === '--test') {
      options.quick = true;
      options.duration = 10.0; // 10-second fast test
    }
  });

  if (options.frames) {
    options.duration = options.frames / 60;
  } else {
    options.frames = Math.round(options.duration * 60);
  }

  return options;
}

async function renderSegment({ page, actor, durationSec, seed, outputMp4, resTag, width, height, outputDir }) {
  const totalFrames = Math.round(durationSec * 60);
  const timestamp = Date.now();
  const tempMjpeg = path.resolve(outputDir, `temp_video_${timestamp}.mkv`);
  const tempWav = path.resolve(outputDir, `temp_audio_${timestamp}.wav`);

  // Navigate to cat_floor.html with specific actor, duration, and seed
  const htmlPath = path.resolve('cat_floor.html');
  const fileUrl = `file://${htmlPath}?headless=true&res=${resTag.toLowerCase()}&actor=${actor}&duration=${durationSec}&seed=${seed}`;
  await page.goto(fileUrl);
  await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 35000 });

  // Spawn FFmpeg video encoder pipe
  const ffmpegVideo = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', '60',
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '17', // Pristine visual quality for 4K/1080p wood grain & shadows
    '-pix_fmt', 'yuv420p',
    tempMjpeg
  ]);

  let ffmpegErr = '';
  ffmpegVideo.stderr.on('data', d => { ffmpegErr += d.toString(); });

  const startTime = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const frameResult = await page.evaluate((idx) => window.stepFrame(idx), f);
    if (!frameResult || !frameResult.imageBase64) {
      throw new Error(`Failed to capture frame ${f}`);
    }

    const base64Data = frameResult.imageBase64.replace(/^data:image\/jpeg;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const canWrite = ffmpegVideo.stdin.write(buffer);
    if (!canWrite) {
      await new Promise(resolve => ffmpegVideo.stdin.once('drain', resolve));
    }

    if (f % 120 === 0 || f === totalFrames - 1) {
      const elapsedSec = (Date.now() - startTime) / 1000;
      const fps = ((f + 1) / elapsedSec).toFixed(1);
      process.stdout.write(`\r[${path.basename(outputMp4)}] Frame ${f + 1}/${totalFrames} (${(((f + 1) / totalFrames) * 100).toFixed(0)}%) | ${fps} FPS   `);
    }
  }

  process.stdout.write('\n');
  ffmpegVideo.stdin.end();

  await new Promise((resolve, reject) => {
    ffmpegVideo.on('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg video stream exited with code ${code}: ${ffmpegErr}`));
    });
  });

  // Extract spatial audio telemetry
  const audioTelemetry = await page.evaluate(() => window.__AUDIO_TELEMETRY__ || []);

  // Synthesize tactile 48kHz audio soundtrack
  synthesizeCatFloorAudio({
    durationSec,
    sampleRate: 48000,
    audioTelemetry,
    outputPath: tempWav
  });

  // Mux video + audio
  await new Promise((resolve, reject) => {
    const muxer = spawn('ffmpeg', [
      '-y',
      '-i', tempMjpeg,
      '-i', tempWav,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '256k',
      '-shortest',
      '-movflags', '+faststart',
      outputMp4
    ]);

    let muxErr = '';
    muxer.stderr.on('data', d => { muxErr += d.toString(); });
    muxer.on('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg muxing failed with code ${code}: ${muxErr}`));
    });
  });

  if (fs.existsSync(tempMjpeg)) fs.unlinkSync(tempMjpeg);
  if (fs.existsSync(tempWav)) fs.unlinkSync(tempWav);

  const stats = fs.statSync(outputMp4);
  const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`✅ Segment ready: ${path.basename(outputMp4)} (${sizeMB} MB in ${totalDuration}s)`);
}

async function renderCatFloor() {
  const options = parseArgs();
  const is4K = options.resolution === '4k' || options.resolution === '2160p';
  const width = is4K ? 3840 : 1920;
  const height = is4K ? 2160 : 1080;
  const durationSec = options.duration;
  const resTag = is4K ? '4K' : '1080p';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  if (!fs.existsSync(options.outputDir)) {
    fs.mkdirSync(options.outputDir, { recursive: true });
  }

  let baseFilename = `cat_tv_whitewashed_floor_${resTag}_${options.actor}_${Math.round(durationSec)}s`;
  let outputMp4 = path.resolve(options.outputDir, `${baseFilename}.mp4`);

  // Handle single existing file override
  if (options.existing) {
    outputMp4 = path.resolve(options.existing);
    if (!fs.existsSync(outputMp4)) {
      throw new Error(`Specified existing video not found: ${outputMp4}`);
    }
    console.log(`[Concat] Using existing video for long-form assembly: ${outputMp4}`);
  } else {
    // Launch Playwright Chromium
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-web-security',
        '--allow-file-access-from-files',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--use-gl=angle',
        `--window-size=${width},${height}`
      ]
    });

    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1
    });

    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error(`[Browser Error] ${msg.text()}`);
      }
    });

    // 1. Multi-Seed Pool Generation (--generate-pool=8)
    if (options.generatePool && options.generatePool > 0) {
      const poolCount = options.generatePool;
      const poolActors = ['string', 'ufo', 'mouse', 'insect'];
      const poolDuration = 20.0; // 20-second deterministic segments

      console.log(`\n===============================================================`);
      console.log(`🏊 GENERATING MULTI-SEED ACTOR SEGMENT POOL (${poolCount} x ${poolDuration}s)`);
      console.log(`===============================================================`);
      console.log(`   Resolution: ${width}x${height} (${resTag} 16:9)`);
      console.log(`   Policy:     Every segment begins and ends with empty floor frame.`);

      for (let i = 1; i <= poolCount; i++) {
        const pad = String(i).padStart(2, '0');
        const segActor = poolActors[(i - 1) % poolActors.length];
        const segSeed = 100 + i;
        const segFile = path.resolve(options.outputDir, `pool_seg_${pad}.mp4`);

        console.log(`\n🎬 [Pool ${i}/${poolCount}] Rendering ${path.basename(segFile)} (Actor: ${segActor}, Seed: ${segSeed})...`);
        await renderSegment({
          page,
          actor: segActor,
          durationSec: poolDuration,
          seed: segSeed,
          outputMp4: segFile,
          resTag,
          width,
          height,
          outputDir: options.outputDir
        });
      }

      outputMp4 = path.resolve(options.outputDir, 'pool_seg_01.mp4');
    } else {
      // Standard showcase render
      console.log(`\n===============================================================`);
      console.log(`🐱 CAT TV "WHITEWASHED WOOD FLOOR" 60 FPS RENDERER`);
      console.log(`===============================================================`);
      console.log(`   Resolution:   ${width}x${height} (${resTag} 16:9)`);
      console.log(`   Duration:     ${durationSec.toFixed(1)}s (${Math.round(durationSec * 60)} frames @ 60 FPS)`);
      console.log(`   Actor Mode:   ${options.actor.toUpperCase()}`);

      await renderSegment({
        page,
        actor: options.actor,
        durationSec,
        seed: options.seed,
        outputMp4,
        resTag,
        width,
        height,
        outputDir: options.outputDir
      });
    }

    await browser.close();
  }

  // 2. Long-Form Multi-Seed Shuffle Assembly (--concat-hours=N)
  if (options.concatHours && options.concatHours > 0) {
    const targetSeconds = options.concatHours * 3600;
    const longformName = `cat_tv_whitewashed_floor_${resTag}_${options.concatHours}h_longform.mp4`;
    const longformPath = path.resolve(options.outputDir, longformName);
    const concatListPath = path.resolve(options.outputDir, `concat_manifest_${timestamp}.txt`);

    // Scan for multi-seed pool segments
    const poolFiles = fs.readdirSync(options.outputDir)
      .filter(f => /^pool_seg_\d+\.mp4$/.test(f))
      .sort()
      .map(f => path.resolve(options.outputDir, f));

    let concatLines = '';
    let totalSegs = 0;

    if (poolFiles.length > 0) {
      console.log(`\n===============================================================`);
      console.log(`🔀 MULTI-SEED SHUFFLE CONCATENATION (${options.concatHours} Hours)`);
      console.log(`===============================================================`);
      console.log(`Found ${poolFiles.length} pool segments in ${options.outputDir}:`);
      poolFiles.forEach(f => console.log(`  • ${path.basename(f)}`));

      let accumulatedSec = 0;
      let lastIdx = -1;
      let prngState = 1013904223; // Seeded LCG PRNG for repeatable shuffle
      const nextRand = () => {
        prngState = (prngState * 1664525 + 1013904223) % 4294967296;
        return prngState / 4294967296;
      };

      const segDur = 20.0;
      while (accumulatedSec < targetSeconds) {
        let candidateIdx;
        do {
          candidateIdx = Math.floor(nextRand() * poolFiles.length);
        } while (candidateIdx === lastIdx && poolFiles.length > 1);

        concatLines += `file '${poolFiles[candidateIdx]}'\n`;
        lastIdx = candidateIdx;
        accumulatedSec += segDur;
        totalSegs++;
      }
      console.log(`[Concat] Generated non-repeating shuffle sequence with ${totalSegs} seamless cuts.`);
    } else {
      const repeatCount = Math.ceil(targetSeconds / durationSec);
      console.log(`\n⏳ Assembling ${options.concatHours}-Hour Long-Form Cat TV Video (${repeatCount} loops of base video)...`);
      for (let r = 0; r < repeatCount; r++) {
        concatLines += `file '${outputMp4}'\n`;
      }
      totalSegs = repeatCount;
    }

    fs.writeFileSync(concatListPath, concatLines);

    // Instant lossless FFmpeg stream copy
    const concatStart = Date.now();
    await new Promise((resolve, reject) => {
      const concatter = spawn('ffmpeg', [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath,
        '-c', 'copy',
        '-movflags', '+faststart',
        longformPath
      ]);

      let concatErr = '';
      concatter.stderr.on('data', d => { concatErr += d.toString(); });
      concatter.on('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg concat failed: ${concatErr}`));
      });
    });

    if (fs.existsSync(concatListPath)) fs.unlinkSync(concatListPath);

    const lfStats = fs.statSync(longformPath);
    const lfSizeMB = (lfStats.size / 1024 / 1024).toFixed(2);
    const lfDuration = ((Date.now() - concatStart) / 1000).toFixed(1);

    console.log(`\n🎉 LONG-FORM MULTI-SEED CAT TV ASSEMBLY COMPLETED in ${lfDuration}s!`);
    console.log(`   File: ${longformPath}`);
    console.log(`   Size: ${lfSizeMB} MB (${(lfSizeMB / 1024).toFixed(2)} GB)`);
    console.log(`   Cuts: ${totalSegs} seamless segments`);
    console.log(`   Total Length: ${(totalSegs * 20.0 / 3600).toFixed(2)} hours`);
    console.log(`===============================================================\n`);
  }
}

renderCatFloor().catch(err => {
  console.error('\n❌ Render failed with error:', err);
  process.exit(1);
});
