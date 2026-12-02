import fs from 'node:fs';
import path from 'node:path';
import { google } from 'googleapis';

const CONFIG_PATH = path.resolve('ab_test_cat_video.json');
const SECRETS_PATH = path.resolve('client_secrets.json');
const TOKEN_PATH = path.resolve('tokens.json');

// Default High-CTR Title & Thumbnail Variants tailored specifically for Cat TV
export const DEFAULT_CAT_TEST_CONFIG = {
  videoId: process.env.YT_AB_TEST_VIDEO_ID || 'YOUR_YOUTUBE_VIDEO_ID',
  testIntervalHours: 24,  // Rotate every 24-48 hours
  currentVariantIndex: 0,
  lastSwitchTime: null,
  activeWinner: null,
  variants: [
    {
      id: 'variant_A',
      name: 'SEO & Search Intent (Clarity + High Keywords)',
      title: 'CAT TV 2 HOURS: Catching The Scurrying Mouse & Magic String 🐾🐭 (Entertainment for Cats)',
      thumbnail: 'output/cat_tv_thumb_variant_A_badge.jpg',
      tags: ['cat tv', 'cat tv 2 hours', 'entertainment for cats', 'games for cats to watch', 'mouse for cats', 'cat games', 'videos for cats', 'cat video', '4k cat tv'],
      description: 'Hypnotic 2-Hour Cat TV entertainment designed to keep your indoor cats captivated, stimulated, and happy! 🐾🐭\n\nFeatures realistic scurrying mice, jiggling braided strings, glowing saucers, and tactile audio panned across clean whitewashed wooden floorboards at 60 FPS.\n\n👉 Leave this on your TV for your cat while you work, study, or relax!\n🔔 Subscribe for daily 4K Cat TV games & relaxing animations.\n\n#cattv #catgames #entertainmentforcats #cats #catvideos #cattv2hours',
      snapshots: []
    },
    {
      id: 'variant_B',
      name: 'Curiosity & Reaction Hook (High CTR Click Magnet)',
      title: 'Your Cat Will NOT Look Away! 🐾 2 Hours of Hypnotic Cat TV (Mice & Bugs in 4K 60FPS)',
      thumbnail: 'output/cat_tv_thumb_variant_A_badge.jpg',
      tags: ['cat tv', 'your cat will love this', 'cat reaction', 'cat entertainment', 'mouse for cats', 'bugs for cats', 'cat tv 4k', 'hypnotic cat tv'],
      description: 'Watch your cat react! 🐾 2 Hours of high-energy mouse chasing, fluttering strings, and buzzing beetles across clean wooden floorboards.\n\nEngineered specifically to activate feline hunting instincts and relieve indoor boredom.\n\nLeave your cat\'s reaction in the comments! 👇\n\n#cattv #catchthemouse #catgames #entertainmentforcats #indoorcat',
      snapshots: []
    },
    {
      id: 'variant_C',
      name: 'Calming Babysitter Angle (Indoor Boredom Relief)',
      title: 'CAT TV: The Ultimate 2-Hour Mouse Hunt on Clean Wood Floor 🐭✨ (Keep Bored Cats Entertained)',
      thumbnail: 'output/cat_tv_thumb_variant_C_action.jpg',
      tags: ['cat tv', 'keep cats entertained', 'cat babysitter', 'calm cat tv', 'mouse hunt', 'cat games to watch', 'cat entertainment 2 hours'],
      description: 'The ultimate virtual playground for bored indoor cats! 🐾✨ 2 Full Hours of seamless mouse hunts, braided string toys, and colorful beetles on a high-key whitewashed wooden floor.\n\nTurn up the volume for tactile ASMR scampering and paw-friendly squeaks!\n\n#cattv #relaxmycat #catentertainment #catgames #mouseforcats',
      snapshots: []
    },
    {
      id: 'variant_D',
      name: 'Direct Interactive Game (Playful Call to Action)',
      title: 'Catch The Mouse! 🐾 Cat Games to Watch on Wooden Floor (2 Hours 4K 60FPS Cat TV)',
      thumbnail: 'output/cat_tv_thumb_variant_B_clean.jpg',
      tags: ['catch the mouse', 'cat games to watch', 'games for cats', 'cat tv mouse', 'play with cat', 'cat tv 2 hours', 'cat entertainment'],
      description: 'Can your cat catch the mouse? 🐭🐾 Put your phone, tablet, or TV in front of your cat and watch them pounce!\n\n2 Hours of non-stop 60FPS smooth animation on clean wood planks.\n\n#cattv #catchthemouse #catgamestowatch #gamesforcats #cattoys',
      snapshots: []
    }
  ]
};

function getAuthClient() {
  if (!fs.existsSync(SECRETS_PATH) || !fs.existsSync(TOKEN_PATH)) {
    throw new Error('Missing client_secrets.json or tokens.json');
  }
  const rawSecrets = JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8'));
  const creds = rawSecrets.installed || rawSecrets.web;
  const tokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));

  const oauth2Client = new google.auth.OAuth2(
    creds.client_id,
    creds.client_secret,
    'http://localhost:3000/oauth2callback'
  );
  oauth2Client.setCredentials(tokens);
  return oauth2Client;
}

export function loadConfig() {
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    } catch {
      return DEFAULT_CAT_TEST_CONFIG;
    }
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CAT_TEST_CONFIG, null, 2));
  return DEFAULT_CAT_TEST_CONFIG;
}

export function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

export async function fetchLiveStats(youtube, videoId) {
  const res = await youtube.videos.list({
    part: ['snippet', 'statistics', 'status'],
    id: [videoId]
  });
  if (!res.data.items || res.data.items.length === 0) {
    throw new Error(`Video not found on YouTube: ${videoId}`);
  }
  const v = res.data.items[0];
  return {
    title: v.snippet.title,
    description: v.snippet.description,
    privacyStatus: v.status.privacyStatus,
    views: parseInt(v.statistics.viewCount || '0', 10),
    likes: parseInt(v.statistics.likeCount || '0', 10),
    comments: parseInt(v.statistics.commentCount || '0', 10)
  };
}

export async function applyVariant(variantIndex, { forceThumb = false, makePublic = false } = {}) {
  const config = loadConfig();
  const vIdx = variantIndex % config.variants.length;
  const variant = config.variants[vIdx];
  const videoId = config.videoId;

  console.log(`\n======================================================`);
  console.log(`🚀 APPLYING VARIANT [${vIdx + 1}/${config.variants.length}]: ${variant.name}`);
  console.log(`   Video ID: ${videoId}`);
  console.log(`   New Title: "${variant.title}"`);
  console.log(`======================================================\n`);

  const auth = getAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  // 1. Get current video details for categoryId preservation
  const curRes = await youtube.videos.list({
    part: ['snippet', 'status'],
    id: [videoId]
  });
  const curVideo = curRes.data.items[0];
  const categoryId = curVideo?.snippet?.categoryId || '15'; // 15 = Pets & Animals

  const snippet = {
    ...curVideo.snippet,
    title: variant.title,
    description: variant.description || curVideo.snippet.description,
    tags: variant.tags || curVideo.snippet.tags,
    categoryId
  };

  const status = {
    privacyStatus: makePublic ? 'public' : curVideo.status.privacyStatus
  };

  await youtube.videos.update({
    part: ['snippet', 'status'],
    requestBody: {
      id: videoId,
      snippet,
      status
    }
  });
  console.log(`✅ Title successfully updated on YouTube!`);

  // 2. Set Custom Thumbnail if provided
  if (variant.thumbnail && fs.existsSync(variant.thumbnail)) {
    try {
      console.log(`🖼️ Uploading custom thumbnail: ${variant.thumbnail}...`);
      await youtube.thumbnails.set({
        videoId,
        media: {
          mimeType: 'image/jpeg',
          body: fs.createReadStream(variant.thumbnail)
        }
      });
      console.log(`✅ Thumbnail updated successfully!`);
    } catch (err) {
      console.warn(`⚠️ Thumbnail update notice (may require verified channel in Studio): ${err.message}`);
    }
  }

  // Update test state
  const now = Date.now();
  const liveStats = await fetchLiveStats(youtube, videoId);

  // Close previous snapshot if exists
  const prevIdx = config.currentVariantIndex;
  const prevVar = config.variants[prevIdx];
  if (prevVar && config.lastSwitchTime) {
    const elapsedHours = Math.max(0.01, (now - config.lastSwitchTime) / 3600e3);
    const lastSnap = prevVar.snapshots[prevVar.snapshots.length - 1];
    if (lastSnap && !lastSnap.endedAt) {
      lastSnap.endedAt = now;
      lastSnap.endViews = liveStats.views;
      lastSnap.deltaViews = Math.max(0, lastSnap.endViews - lastSnap.startViews);
      lastSnap.hoursTested = parseFloat(elapsedHours.toFixed(2));
      lastSnap.viewsPerHour = parseFloat((lastSnap.deltaViews / elapsedHours).toFixed(2));
    }
  }

  // Start snapshot for new variant
  variant.snapshots.push({
    startedAt: now,
    endedAt: null,
    startViews: liveStats.views,
    endViews: null,
    deltaViews: 0,
    hoursTested: 0,
    viewsPerHour: 0
  });

  config.currentVariantIndex = vIdx;
  config.lastSwitchTime = now;
  saveConfig(config);

  console.log(`📌 Active test variant set to: Variant ${vIdx + 1}`);
}

export async function printStatus() {
  const config = loadConfig();
  const auth = getAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });
  const liveStats = await fetchLiveStats(youtube, config.videoId);

  console.log('\n===============================================================');
  console.log('📊 CAT TV TITLE A/B TESTING DASHBOARD');
  console.log('===============================================================');
  console.log(`Target Video:    https://youtu.be/${config.videoId}`);
  console.log(`Privacy Status:  [${liveStats.privacyStatus.toUpperCase()}]`);
  console.log(`Live Title:      "${liveStats.title}"`);
  console.log(`Total Views:     ${liveStats.views} | Likes: ${liveStats.likes} | Comments: ${liveStats.comments}`);
  console.log(`Rotation Window: Every ${config.testIntervalHours} Hours`);
  console.log('---------------------------------------------------------------\n');

  console.log('CANDIDATE VARIANTS & STATISTICAL PERFORMANCE:');
  config.variants.forEach((v, idx) => {
    const isActive = idx === config.currentVariantIndex;
    const marker = isActive ? '👉 [ACTIVE]' : '   ';
    console.log(`${marker} Variant ${idx + 1}: ${v.name}`);
    console.log(`      Title: "${v.title}"`);
    console.log(`      Thumb: ${v.thumbnail}`);

    const completedSnaps = v.snapshots.filter(s => s.endedAt !== null);
    const totalDeltaViews = completedSnaps.reduce((acc, s) => acc + s.deltaViews, 0);
    const totalHours = completedSnaps.reduce((acc, s) => acc + s.hoursTested, 0);
    const avgVPH = totalHours > 0 ? (totalDeltaViews / totalHours).toFixed(2) : '0.00';

    console.log(`      Performance: ${totalDeltaViews} views over ${totalHours.toFixed(1)}h (${avgVPH} views/hour)`);
    if (isActive && config.lastSwitchTime) {
      const liveHours = ((Date.now() - config.lastSwitchTime) / 3600e3).toFixed(1);
      console.log(`      Current Run: Running for ${liveHours} hours`);
    }
    console.log('');
  });

  console.log('===============================================================\n');
}

export async function runAutoRotation() {
  const config = loadConfig();
  const now = Date.now();
  const lastTime = config.lastSwitchTime || 0;
  const elapsedHours = (now - lastTime) / 3600e3;

  console.log(`[AB-Test Auto] Checking rotation status: ${elapsedHours.toFixed(2)}h / ${config.testIntervalHours}h elapsed.`);

  if (elapsedHours >= config.testIntervalHours) {
    const nextIdx = (config.currentVariantIndex + 1) % config.variants.length;
    console.log(`[AB-Test Auto] Window expired! Rotating to Variant ${nextIdx + 1}...`);
    await applyVariant(nextIdx);
  } else {
    const remaining = (config.testIntervalHours - elapsedHours).toFixed(1);
    console.log(`[AB-Test Auto] Variant ${config.currentVariantIndex + 1} is still active. Next rotation in ~${remaining} hours.`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const config = loadConfig();

  if (args.includes('--status')) {
    await printStatus();
    return;
  }

  if (args.includes('--auto')) {
    await runAutoRotation();
    return;
  }

  if (args.some(a => a.startsWith('--switch'))) {
    const switchArg = args.find(a => a.startsWith('--switch'));
    let targetIdx = config.currentVariantIndex + 1;
    if (switchArg.includes('=')) {
      targetIdx = parseInt(switchArg.split('=')[1], 10) - 1;
    }
    await applyVariant(targetIdx);
    return;
  }

  if (args.includes('--public') || args.includes('--set-public')) {
    await applyVariant(config.currentVariantIndex, { makePublic: true });
    return;
  }

  if (args.some(a => a.startsWith('--set-thumb='))) {
    const thumbPath = args.find(a => a.startsWith('--set-thumb=')).split('=')[1];
    const auth = getAuthClient();
    const youtube = google.youtube({ version: 'v3', auth });
    console.log(`Setting custom thumbnail: ${thumbPath} on video ${config.videoId}...`);
    await youtube.thumbnails.set({
      videoId: config.videoId,
      media: {
        mimeType: 'image/jpeg',
        body: fs.createReadStream(thumbPath)
      }
    });
    console.log('✅ Custom thumbnail successfully updated!');
    return;
  }

  // Default: show status
  await printStatus();
}

main().catch(err => {
  console.error('Error running ab_test_titles:', err);
  process.exit(1);
});
