#!/usr/bin/env node

/**
 * ============================================================================
 * QUIZ & INTUITION TEST AUTOMATED BATCH RENDERER (render_quiz.js)
 * ============================================================================
 * Principal Creative Technologist & Short-Form Quiz Automation Architect
 *
 * Capabilities:
 * - Deterministic 60 FPS frame stepping via Playwright & HTML5 Canvas / Three.js
 * - Strict 1080x1920 vertical format for YouTube Shorts & TikTok
 * - Vintage Parchment Studio rendering with dynamic dual-state image grid
 * - Tactile 48kHz audio synthesis (12Hz wooden tick-tocks + 3.85s C5/E5 chime)
 * - Direct FFmpeg stdin piping with automated high-efficiency H.264 muxing
 * - Produces publication-ready .mp4 files matching upload_youtube.js and TikTok queues
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { synthesizeIntuitionAudio } from './quiz_audio.js';

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    id: null,
    count: null,
    all: false,
    preview: false,
    fps: 60,
    manifest: 'quiz_manifest.json',
    outputDir: './output'
  };

  for (const arg of args) {
    if (arg.startsWith('--id=')) {
      options.id = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--count=')) {
      options.count = parseInt(arg.split('=')[1], 10);
    } else if (arg === '--all') {
      options.all = true;
    } else if (arg === '--preview' || arg === '--test') {
      options.preview = true;
    } else if (arg.startsWith('--fps=')) {
      options.fps = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--manifest=')) {
      options.manifest = arg.split('=')[1];
    } else if (arg.startsWith('--output-dir=')) {
      options.outputDir = arg.split('=')[1];
    }
  }

  return options;
}

async function main() {
  const options = parseArgs();
  const manifestPath = path.resolve(process.cwd(), options.manifest);

  if (!fs.existsSync(manifestPath)) {
    console.error(`❌ Manifest file not found: ${manifestPath}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const outputDir = path.resolve(process.cwd(), options.outputDir);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Filter videos to render
  let targetVideos = [];
  if (options.id !== null) {
    const video = manifest.find((v) => v.id === options.id);
    if (!video) {
      console.error(`❌ Video ID ${options.id} not found in manifest.`);
      process.exit(1);
    }
    targetVideos = [video];
  } else if (options.all) {
    targetVideos = manifest;
  } else if (options.count) {
    targetVideos = manifest.slice(0, options.count);
  } else {
    // Default to first video for quick test if neither --all nor --count is specified
    targetVideos = [manifest[0]];
  }

  console.log(`\n============================================================`);
  console.log(`📜 VINTAGE PARCHMENT QUIZ & INTUITION TEST STUDIO`);
  console.log(`   Episodes to Render : ${targetVideos.length}`);
  console.log(`   Resolution         : 1080x1920 (Strict 9:16 Portrait)`);
  console.log(`   Frame Rate         : ${options.fps} FPS`);
  console.log(`   Manifest           : ${options.manifest}`);
  console.log(`   Output Directory   : ${outputDir}`);
  console.log(`============================================================\n`);

  // Start Vite dev server for zero-latency module and asset serving
  console.log(`[Studio] Launching internal asset server...`);
  const viteServer = await createServer({
    server: { port: 0 },
    logLevel: 'error'
  });
  await viteServer.listen();
  const port = viteServer.config.server.port;
  console.log(`[Studio] Server ready on http://localhost:${port}`);

  // Launch Playwright Headless Chromium instance
  console.log(`[Studio] Initializing Chromium render pipe...`);
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--disable-web-security',
      '--allow-file-access-from-files',
      '--no-sandbox',
      '--disable-setuid-sandbox'
    ]
  });

  const page = await browser.newPage({
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1
  });

  const renderStartTime = Date.now();
  let completedCount = 0;

  for (const videoConfig of targetVideos) {
    const vId = videoConfig.id;
    const padId = String(vId).padStart(2, '0');
    const archetype = videoConfig.archetype || 'intuition_test';
    const durationSec = options.preview ? 1.0 : (videoConfig.duration || 5.0);
    const totalFrames = Math.round(durationSec * options.fps);

    const outputMp4Name = `video_${padId}_${archetype}.mp4`;
    const outputMp4 = path.resolve(outputDir, outputMp4Name);
    const outputThumbName = `thumb_${padId}_${archetype}.jpg`;
    const outputThumb = path.resolve(outputDir, outputThumbName);
    const tempMjpeg = path.resolve(outputDir, `temp_video_${padId}.mkv`);
    const tempWav = path.resolve(outputDir, `temp_audio_${padId}.wav`);

    console.log(`\n------------------------------------------------------------`);
    console.log(`🎬 [${completedCount + 1}/${targetVideos.length}] Rendering Video #${padId}: "${videoConfig.question || videoConfig.title}"`);
    console.log(`   Type: ${videoConfig.options_type || 'generic'} | Correct: Option ${String.fromCharCode(65 + (videoConfig.correct_index ?? 1))}`);
    console.log(`   Target: ${totalFrames} frames (${durationSec.toFixed(1)}s @ ${options.fps} FPS) -> ${outputMp4Name}`);

    // Step 1: Synthesize Tactile 48kHz Stereo Soundtrack
    console.log(`   🔊 Synthesizing tactile ASMR audio soundtrack (12Hz wooden ticks + 3.85s chime)...`);
    synthesizeIntuitionAudio({
      durationSec,
      revealTime: videoConfig.quiz?.reveal_second || 3.85,
      outputPath: tempWav
    });

    // Step 2: Navigate to canvas scene in Playwright
    const sceneUrl = `http://localhost:${port}/?id=${vId}&manifest=${encodeURIComponent(options.manifest)}`;
    await page.goto(sceneUrl);
    await page.waitForFunction(() => window.__SCENE_READY__ === true || !!window.__INIT_ERROR__, { timeout: 30000 });

    const initErr = await page.evaluate(() => window.__INIT_ERROR__);
    if (initErr) {
      throw new Error(`Scene initialization failed for Video #${padId}: ${initErr}`);
    }

    // Step 3: Spawn FFmpeg video encoder stream
    const ffmpegVideo = spawn('ffmpeg', [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(options.fps),
      '-i', 'pipe:0',
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      tempMjpeg
    ]);

    let ffmpegErr = '';
    ffmpegVideo.stderr.on('data', (d) => {
      ffmpegErr += d.toString();
    });

    const epStartTime = Date.now();
    let thumbBuffer = null;
    const thumbFrameTarget = Math.round(totalFrames * 0.8); // 80% mark (in reveal state)

    // Step 4: Step simulation frames deterministically and pipe into FFmpeg
    for (let f = 0; f < totalFrames; f++) {
      const frameResult = await page.evaluate((frameIdx) => {
        return window.stepSimulationFrame ? window.stepSimulationFrame(frameIdx) : window.stepFrame(frameIdx);
      }, f);

      if (!frameResult || !frameResult.imageBase64) {
        throw new Error(`Failed to capture frame ${f} for video #${padId}`);
      }

      const b64 = frameResult.imageBase64.replace(/^data:image\/jpeg;base64,/, '');
      const buffer = Buffer.from(b64, 'base64');

      if (f === thumbFrameTarget) {
        thumbBuffer = buffer;
      }

      const canWrite = ffmpegVideo.stdin.write(buffer);
      if (!canWrite) {
        await new Promise((resolve) => ffmpegVideo.stdin.once('drain', resolve));
      }

      if (f % 60 === 0 || f === totalFrames - 1) {
        const elapsed = (Date.now() - epStartTime) / 1000;
        const currentFps = ((f + 1) / elapsed).toFixed(1);
        const percent = Math.round(((f + 1) / totalFrames) * 100);
        process.stdout.write(`\r   ⏳ Encoding: Frame ${f + 1}/${totalFrames} (${percent}%) | Speed: ${currentFps} FPS   `);
      }
    }

    process.stdout.write('\n');
    ffmpegVideo.stdin.end();

    await new Promise((resolve, reject) => {
      ffmpegVideo.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg video encoding failed with code ${code}: ${ffmpegErr}`));
      });
    });

    // Save hero thumbnail if captured
    if (thumbBuffer) {
      fs.writeFileSync(outputThumb, thumbBuffer);
      console.log(`   📸 Saved reveal thumbnail: ${outputThumbName}`);
    }

    // Step 5: Mux video and tactile audio into publication-ready MP4
    console.log(`   🎛️  Muxing H.264 video and 48kHz AAC stereo soundtrack...`);
    const muxResult = spawnSync('ffmpeg', [
      '-y',
      '-hide_banner',
      '-nostats',
      '-i', tempMjpeg,
      '-i', tempWav,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      outputMp4
    ]);

    if (muxResult.status !== 0) {
      throw new Error(`FFmpeg muxing failed: ${muxResult.stderr?.toString()}`);
    }

    // Clean up temporary files
    try {
      if (fs.existsSync(tempMjpeg)) fs.unlinkSync(tempMjpeg);
      if (fs.existsSync(tempWav)) fs.unlinkSync(tempWav);
    } catch (_) {}

    const stat = fs.statSync(outputMp4);
    const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);
    console.log(`   ✅ Render Complete: ${outputMp4Name} (${sizeMb} MB)`);
    console.log(`   🚀 Ready for upload_youtube.js and TikTok publishing queues!`);
    completedCount++;
  }

  // Cleanup browser and server
  await browser.close();
  await viteServer.close();

  const totalElapsed = ((Date.now() - renderStartTime) / 1000).toFixed(1);
  console.log(`\n============================================================`);
  console.log(`🎉 BATCH RENDER COMPLETE!`);
  console.log(`   Rendered Videos : ${completedCount}/${targetVideos.length}`);
  console.log(`   Total Time      : ${totalElapsed}s`);
  console.log(`   Publish Queue   : Run "node upload_youtube.js --queue --manifest=quiz_manifest.json"`);
  console.log(`============================================================\n`);
}

main().catch((err) => {
  console.error('\n❌ [Fatal Render Error]:', err);
  process.exit(1);
});
