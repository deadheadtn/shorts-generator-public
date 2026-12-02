/**
 * Master Evolution & Upload Runner
 * Executes a full cycle: Analyze -> Evolve -> Render -> Publish
 */
import { runEvolutionCycle } from './evolution_engine.js';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

async function main() {
  console.log(`\n======================================================`);
  console.log(`🤖 AUTONOMOUS EVOLUTION CYCLE INITIATED`);
  console.log(`   Time: ${new Date().toISOString()}`);
  console.log(`======================================================\n`);

  try {
    // 1. Analyze stats & evolve next generation video config
    const { nextId, newEpisodeConfig, champion } = await runEvolutionCycle();

    // 2. Render the evolved video (52.0s @ 60 FPS - Minimum 50s rule)
    console.log(`\n🎬 Step 2: Rendering Evolved Video #${nextId} (${newEpisodeConfig.archetype})...`);
    execSync(`node render_batch.js --id=${nextId} --duration=52`, { stdio: 'inherit' });
    console.log(`✅ Render complete for Video #${nextId}!`);

    // 3. Publish the queue: spaces publishes at least 4-6h apart (default 6h) and enforces max 2 videos/day via YouTube scheduler.
    console.log(`\n📤 Step 3: Publishing Video #${nextId} and queue to YouTube (Cadence: max 2/day, min 4-6h gap)...`);
    try {
      execSync(`node upload_youtube.js --queue --privacy=public`, { stdio: 'inherit' });
      console.log(`🎉 Publish step done (Video #${nextId} and queue).`);
    } catch (uploadErr) {
      if (uploadErr.message.includes('exceeded the number of videos')) {
        console.log(`⏳ Daily YouTube quota currently full. Evolved videos are safely queued on disk!`);
      } else {
        console.warn(`⚠️ YouTube upload attempt output: ${uploadErr.message}`);
      }
    }

    // 4. Cross-post to TikTok if authorized
    const tiktokTokenPath = path.resolve(process.cwd(), 'tiktok_tokens.json');
    if (fs.existsSync(tiktokTokenPath)) {
      console.log(`\n🎵 Step 4: Cross-posting Video #${nextId} to TikTok profile...`);
      try {
        execSync(`node upload_tiktok.js --id=${nextId}`, { stdio: 'inherit' });
        console.log(`🎉 Successfully published Video #${nextId} to TikTok!`);
      } catch (ttErr) {
        console.warn(`⚠️ TikTok upload output: ${ttErr.message}`);
      }
    } else {
      console.log(`\nℹ️ TikTok not yet authorized. Run 'npm run tiktok:auth' once to enable automatic dual-publishing.`);
    }

    console.log(`\n======================================================`);
    console.log(`✅ CYCLE COMPLETE. NEXT EVALUATION SCHEDULED.`);
    console.log(`======================================================\n`);
  } catch (err) {
    console.error(`❌ Evolution cycle encountered an error:`, err.message);
  }
}

main().catch(console.error);
