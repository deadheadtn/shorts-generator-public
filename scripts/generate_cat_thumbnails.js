import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUTPUT_DIR = path.resolve('output');

/**
 * High-Converting Cat TV Thumbnail Generator
 * Generates 1920x1080 (16:9) crisp YouTube thumbnails from the Three.js Cat Floor engine.
 * Produces 3 tested thumbnail variants:
 * 1. Variant A (Badge): Hero Mouse + 'CAT TV 🐾 2 HOURS' High-CTR Pill Badge
 * 2. Variant B (Clean): Pure Photorealistic Minimalist (Clean Wood Grain + Mouse + Drop Shadow)
 * 3. Variant C (Action): Multi-Toy Gauntlet (Mouse + Braided Rope + UFO) + 'CATCH THE MOUSE 🐭'
 */
async function generateThumbnails() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  console.log('\n======================================================');
  console.log('📸 GENERATING VIRAL CAT TV YOUTUBE THUMBNAILS (1920x1080)');
  console.log('======================================================\n');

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
      '--window-size=1920,1080'
    ]
  });

  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1
  });

  const htmlPath = path.resolve('cat_floor.html');

  // --- VARIANT A: Hero Mouse with 'CAT TV 🐾 2 HOURS' Badge ---
  console.log('Generating Variant A: Hero Mouse + High-CTR Badge Overlay...');
  await page.goto(`file://${htmlPath}?headless=true&actor=mouse&duration=60&seed=202`);
  await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 35000 });

  // Advance to frame 75 where the mouse is in full stride with curled tail and whiskers
  for (let f = 0; f <= 75; f++) {
    await page.evaluate(idx => window.stepFrame(idx), f);
  }

  // Draw High-CTR YouTube Badge Overlay directly onto a 2D composite canvas in browser
  const thumbABase64 = await page.evaluate(() => {
    const glCanvas = document.querySelector('canvas');
    const compCanvas = document.createElement('canvas');
    compCanvas.width = 1920;
    compCanvas.height = 1080;
    const ctx = compCanvas.getContext('2d');

    // 1. Draw WebGL 3D Scene
    ctx.drawImage(glCanvas, 0, 0, 1920, 1080);

    // 2. High-Contrast Vignette around corners to make floor & mouse pop
    const grad = ctx.createRadialGradient(960, 540, 600, 960, 540, 1100);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(10, 12, 16, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1920, 1080);

    // 3. Top-Left High-CTR Pill Badge: "CAT TV 🐾 2 HOURS"
    const badgeX = 70;
    const badgeY = 70;
    const badgeW = 460;
    const badgeH = 120;
    const r = 24;

    // Soft drop shadow behind badge
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 35;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 12;

    // Dark sleek pill background
    ctx.fillStyle = 'rgba(13, 14, 18, 0.88)';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, r);
    ctx.fill();

    // Glowing Neon Amber / Gold border stroke
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Text: "CAT TV 🐾"
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 52px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('CAT TV 🐾', badgeX + 32, badgeY + 62);

    // Subtext: "2 HOURS • 4K 60FPS"
    ctx.fillStyle = '#ffd700';
    ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('2 HOURS • 4K 60FPS', badgeX + 34, badgeY + 98);

    // 4. Bottom-Right Hook Pill: "CATCH THE MOUSE 🐭"
    const b2W = 440;
    const b2H = 75;
    const b2X = 1920 - b2W - 70;
    const b2Y = 1080 - b2H - 70;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.40)';
    ctx.shadowBlur = 25;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#e11d48'; // Vibrant Cherry Red
    ctx.beginPath();
    ctx.roundRect(b2X, b2Y, b2W, b2H, 18);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('CATCH THE MOUSE 🐭', b2X + 26, b2Y + 50);

    return compCanvas.toDataURL('image/jpeg', 0.94);
  });

  const pathA = path.join(OUTPUT_DIR, 'cat_tv_thumb_variant_A_badge.jpg');
  fs.writeFileSync(pathA, Buffer.from(thumbABase64.replace(/^data:image\/jpeg;base64,/, ''), 'base64'));
  console.log(`✅ Saved Variant A: ${pathA} (${(fs.statSync(pathA).size / 1024).toFixed(1)} KB)`);

  // --- VARIANT B: Clean Photorealistic Minimalist ---
  console.log('\nGenerating Variant B: Clean Photorealistic Minimalist (No Text)...');
  await page.goto(`file://${htmlPath}?headless=true&actor=mouse&duration=60&seed=303`);
  await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 35000 });

  // Advance to frame 90
  for (let f = 0; f <= 90; f++) {
    await page.evaluate(idx => window.stepFrame(idx), f);
  }

  const thumbBBase64 = await page.evaluate(() => {
    const glCanvas = document.querySelector('canvas');
    return glCanvas.toDataURL('image/jpeg', 0.95);
  });

  const pathB = path.join(OUTPUT_DIR, 'cat_tv_thumb_variant_B_clean.jpg');
  fs.writeFileSync(pathB, Buffer.from(thumbBBase64.replace(/^data:image\/jpeg;base64,/, ''), 'base64'));
  console.log(`✅ Saved Variant B: ${pathB} (${(fs.statSync(pathB).size / 1024).toFixed(1)} KB)`);

  // --- VARIANT C: Multi-Toy Action (String + Mouse + UFO) ---
  console.log('\nGenerating Variant C: Multi-Toy Gauntlet + Action Pill...');
  await page.goto(`file://${htmlPath}?headless=true&actor=all&duration=60&seed=404`);
  await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 35000 });

  // Advance to frame 120
  for (let f = 0; f <= 120; f++) {
    await page.evaluate(idx => window.stepFrame(idx), f);
  }

  const thumbCBase64 = await page.evaluate(() => {
    const glCanvas = document.querySelector('canvas');
    const compCanvas = document.createElement('canvas');
    compCanvas.width = 1920;
    compCanvas.height = 1080;
    const ctx = compCanvas.getContext('2d');

    ctx.drawImage(glCanvas, 0, 0, 1920, 1080);

    // Sleek Center-Bottom Pill
    const badgeW = 620;
    const badgeH = 80;
    const badgeX = (1920 - badgeW) / 2;
    const badgeY = 1080 - badgeH - 60;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = 'rgba(13, 14, 18, 0.92)';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 20);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('🐾 2 HOURS OF CAT TV (4K 60FPS)', badgeX + 38, badgeY + 54);

    return compCanvas.toDataURL('image/jpeg', 0.94);
  });

  const pathC = path.join(OUTPUT_DIR, 'cat_tv_thumb_variant_C_action.jpg');
  fs.writeFileSync(pathC, Buffer.from(thumbCBase64.replace(/^data:image\/jpeg;base64,/, ''), 'base64'));
  console.log(`✅ Saved Variant C: ${pathC} (${(fs.statSync(pathC).size / 1024).toFixed(1)} KB)`);

  // Copy Variant A as default main thumbnail
  const defaultPath = path.join(OUTPUT_DIR, 'cat_tv_whitewashed_floor_1080p_2h_longform.jpg');
  fs.copyFileSync(pathA, defaultPath);
  console.log(`\n⭐ Set default hero thumbnail: ${defaultPath}`);

  await browser.close();
  console.log('\n🎉 ALL 3 THUMBNAILS SUCCESSFULLY GENERATED!\n');
}

generateThumbnails().catch(err => {
  console.error('Thumbnail generation failed:', err);
  process.exit(1);
});
