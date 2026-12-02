/**
 * Continuous Autopilot Factory
 * Generates, renders, and publishes new viral 48s episodes automatically.
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const MANIFEST_PATH = path.resolve(process.cwd(), 'videos_manifest.json');

// Episode templates for the 3 winning viral formats
const EPISODE_TEMPLATES = [
  {
    archetype: 'country_flag_royale',
    title: '32 Nations Knockout! Which Flag Survives The Giant Vortex? 🌍🏆 #shorts',
    hook_text: '32 Nations Knockout! Which Flag Survives The Giant Vortex? 🌍🏆',
    palette: {
      bg_hex: '#050814',
      primary_neon: '#00f3ff',
      secondary_neon: '#ff0055',
      obstacle_hex: '#111827',
      bloom_strength: 0.55
    },
    pollComment: 'Drop your country flag in the comments before 0:05! 🇺🇸🇫🇷🇧🇷🇲🇽 Winner gets pinned! 👇'
  },
  {
    archetype: 'stair_tumbler_doom',
    title: 'Can an Unbreakable Diamond Monolith Survive 100 Steps of Doom? 💎💥 #shorts',
    hook_text: 'Can an Unbreakable Diamond Monolith survive 100 Steps of Doom? 💎💥',
    palette: {
      bg_hex: '#060913',
      primary_neon: '#00f3ff',
      secondary_neon: '#ffd700',
      obstacle_hex: '#1e293b',
      bloom_strength: 0.55
    },
    pollComment: 'Will the Diamond Monolith reach Step 100 intact or crack? Guess before Step 30! 👇'
  },
  {
    archetype: 'industrial_shredder_asmr',
    title: "1,000-Ton Shredder vs Giant Voxel Rainbow Jawbreaker 💥🍭 (Pure ASMR) #shorts",
    hook_text: "1,000-Ton Shredder vs Giant Voxel Rainbow Jawbreaker 💥🍭 (Pure ASMR)",
    palette: {
      bg_hex: '#040711',
      primary_neon: '#ff0055',
      secondary_neon: '#00ff88',
      obstacle_hex: '#1e293b',
      bloom_strength: 0.55
    },
    pollComment: 'Which layer was most satisfying: Red, Yellow, Cyan or the Gold Core? 👇'
  }
];

function getNextId(manifest) {
  const maxId = manifest.reduce((max, v) => Math.max(max, v.id || 0), 0);
  return maxId + 1;
}

export async function runAutopilotBatch(count = 3, duration = 52) {
  console.log(`\n======================================================`);
  console.log(`🚀 CONTINUOUS AUTOPILOT FACTORY ACTIVATED`);
  console.log(`   Episodes to Generate: ${count}`);
  console.log(`   Target Duration:      ${duration}s (${Math.round(duration * 60)} frames @ 60 FPS)`);
  console.log(`======================================================\n`);

  for (let i = 0; i < count; i++) {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const nextId = getNextId(manifest);
    const template = EPISODE_TEMPLATES[i % EPISODE_TEMPLATES.length];

    console.log(`\n--- [Autopilot] Step 1: Creating Episode #${nextId} ---`);
    console.log(`   Format: ${template.archetype}`);
    console.log(`   Title:  "${template.title}"`);

    const newEntry = {
      id: nextId,
      archetype: template.archetype,
      title: template.title,
      hook_text: template.hook_text,
      gravity_schedule: [
        { time: 0, x: 0, y: template.archetype === 'stair_tumbler_doom' ? -14.0 : -9.8, z: template.archetype === 'stair_tumbler_doom' ? 4.5 : 0 }
      ],
      color_palette: template.palette,
      contenders: [],
      audio_scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
      billboard_slot: 'SPONSOR: VIRAL SHORTS LAB',
      settings: {
        camera_fov: 50,
        camera_z: 22,
        elimination_on_fall: template.archetype === 'country_flag_royale'
      }
    };

    manifest.push(newEntry);
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
    console.log(`✅ Appended Episode #${nextId} to videos_manifest.json`);

    console.log(`\n--- [Autopilot] Step 2: Rendering 48s 60 FPS Video #${nextId} ---`);
    try {
      execSync(`node render_batch.js --id=${nextId} --duration=${duration}`, { stdio: 'inherit' });
      console.log(`✅ Render complete for Video #${nextId}!`);
    } catch (err) {
      console.error(`❌ Render failed for Video #${nextId}:`, err.message);
      continue;
    }

    console.log(`\n--- [Autopilot] Step 3: Uploading Video #${nextId} to YouTube ---`);
    try {
      execSync(`node upload_youtube.js --id=${nextId} --privacy=public`, { stdio: 'inherit' });
      console.log(`🎉 Video #${nextId} successfully published to YouTube!`);
    } catch (uploadErr) {
      console.error(`⚠️ Upload failed or quota reached for Video #${nextId}:`, uploadErr.message);
    }
  }

  console.log(`\n======================================================`);
  console.log(`🎉 AUTOPILOT RUN FINISHED SUCCESSFULLY!`);
  console.log(`======================================================\n`);
}

// Direct CLI
if (process.argv[1]?.endsWith('autopilot.js')) {
  const args = process.argv.slice(2);
  let count = 3;
  let duration = 48;
  for (const arg of args) {
    if (arg.startsWith('--count=')) count = parseInt(arg.split('=')[1], 10);
    if (arg.startsWith('--duration=')) duration = parseFloat(arg.split('=')[1]);
  }
  runAutopilotBatch(count, duration);
}
