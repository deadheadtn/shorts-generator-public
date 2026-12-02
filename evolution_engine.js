/**
 * Autonomous Darwinian Evolution Engine
 * 1. Analyzes live video telemetry from YouTube
 * 2. Identifies winning archetypes, hooks, and mechanics
 * 3. Rotates formats: the oldest-published archetype goes next (repeats of a format got ~0 views here)
 * 4. Mutates the episode: new hook/title, palette, music scale, country count
 * 5. Automatically renders and uploads the next generation
 */

import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { execSync } from 'child_process';
import { diagnoseViewJail } from './src/experiment_matrix.js';

const MANIFEST_PATH = path.resolve(process.cwd(), 'videos_manifest.json');
const SECRETS_PATH = path.resolve(process.cwd(), 'client_secrets.json');
const TOKEN_PATH = path.resolve(process.cwd(), 'tokens.json');
const LOG_PATH = path.resolve(process.cwd(), 'output', 'evolution_log.json');

// Three hooks per format. The pool index advances with each episode of that format, so titles never repeat back to back.
// Stair tumbler hooks also pick the object: the concept reads 'obsidian' / 'diamond' from the title (gold otherwise).
const HOOKS = {
  country_flag_royale: [
    'Your Country vs 31 Others — Who Reaches the Golden Cup? 🌍🏆',
    '50 Flags Drop, 1 Survives the Neon Gauntlet 🌍⚡',
    'Which Flag Falls Last? 32 Nations, 1 Golden Cup 🏆🌍'
  ],
  stair_tumbler_doom: [
    'Can Anything Stop a 100,000 KG Obsidian Anvil at Terminal Velocity? 🔨💥',
    'Golden Vault vs 100 Steps of Doom — Does It Crack? 🛡️💥',
    'Diamond Block vs 100 Speed Bumps at 135 KM/H 💎💥'
  ],
  industrial_shredder_asmr: [
    'What Happens When 10,000 Dominoes Hit a 1,000-Ton Shredder? 💥🧱',
    '1,000-Ton Shredder vs Solid Gold Bar — Pure ASMR 🪙💥',
    'Shredding a Neon Diamond Cube in Slow Motion 💎🔊'
  ],
  singularity_orbit: [
    'Which Color Escapes the Black Hole? Last Survivor Wins 🕳️🏆',
    'Black Hole Gravity Flips Every 7s — Who Survives? 🕳️⚡',
    '12 Spheres vs the Singularity — Pick Yours Before 0:05 🕳️🔴🔵'
  ],
  zero_g_containment_ring: [
    'The Ring Shrinks Every 5 Seconds — Who Gets Crushed Last? ⭕💥',
    'Zero-G Containment Ring: 12 Balls, 1 Survivor ⭕🏆',
    'Can Anything Escape the Shrinking Ring? ⭕⚡'
  ],
  dual_hemisphere_war: [
    'Which Side of Gravity Wins? Red vs Blue Hemisphere ⚔️⬆️⬇️',
    'Gravity Splits in Two — Who Falls the Wrong Way? ⬆️⬇️💥',
    'Top Gravity vs Bottom Gravity: The Fault Line War ⚔️'
  ],
  levitating_bridge: [
    'Glass Bridge Challenge: Which Ball Makes It Across? 🌉🏆',
    '50% of the Glass Tiles SHATTER — Last Ball Standing Wins 🌉💥',
    'Every Tile Could Break… Pick Your Survivor 🌉⚡'
  ],
  gravity_inverter_tower: [
    'Gravity Flips Every 7 Seconds — Pick Your Survivor 🔴🔵🟢🟡',
    'Up Becomes Down Every 7s — Last Ball Wins 🔄💥',
    'Tower of Flipping Gravity: Who Survives 10 Flips? 🔄🏆'
  ],
  anti_gravity_pinball: [
    'Balls Fall UPWARD! Green Pegs Clone, Red Pegs Vaporize 🟢🔴',
    'Upside-Down Pinball: Clone or Vaporize? 🟢🔴⚡',
    'Reverse Gravity Pinball — Which Color Multiplies Fastest? 🟢🔴'
  ],
  supercar_mega_race: [
    "Your Country's Supercar vs 23 Others — First to the Flag Wins 🏎️🏁",
    'Neon Grand Prix: Which Nation Takes the Podium? 🏎️🏆',
    '24 Supercars, 1 Hairpin of Doom — Who Survives? 🏎️💨'
  ]
};

// 3-4 Word High-Impact Center Pop Hooks
const PUNCH_HOOKS = {
  country_flag_royale: [
    'YOUR FLAG DIES FIRST 💀',
    '50 FLAGS DROP NOW 🌍⚡',
    'WHO SURVIVES THE DROP? 🏆'
  ],
  stair_tumbler_doom: [
    '100,000 KG VS DOOM 💥',
    'DOES THE VAULT CRACK? 🛡️💥',
    '135 KM/H SPEED BUMPS 💎💥'
  ],
  industrial_shredder_asmr: [
    '10,000 DOMINOES VS SHREDDER 💥',
    '1,000 TONS VS GOLD 🪙💥',
    'NEON DIAMOND SHREDDED 💎🔊'
  ],
  singularity_orbit: [
    'BLACK HOLE ESCAPE CHALLENGE 🕳️🏆',
    'GRAVITY FLIPS IN 3... 🕳️⚡',
    'PICK YOUR COLOR NOW 🔴🔵'
  ],
  zero_g_containment_ring: [
    'SHRINKING RING CRUSH CHALLENGE ⭕💥',
    '12 BALLS 1 SURVIVOR ⭕🏆',
    'CAN ANYTHING ESCAPE THIS? ⭕⚡'
  ],
  dual_hemisphere_war: [
    'GRAVITY SPLITS IN HALF ⚔️💥',
    'RED VS BLUE GRAVITY ⬆️⬇️',
    'THE FAULT LINE WAR ⚔️'
  ],
  levitating_bridge: [
    '50% OF TILES SHATTER 🌉💥',
    'GLASS BRIDGE SURVIVAL RUN 🌉🏆',
    'PICK YOUR SURVIVOR NOW 🌉⚡'
  ],
  gravity_inverter_tower: [
    'GRAVITY INVERTS RIGHT NOW 🔄💥',
    'UP BECOMES DOWN QUICK 🔄⚡',
    'SURVIVE 10 GRAVITY FLIPS 🔄🏆'
  ],
  anti_gravity_pinball: [
    'BALLS FALL UPWARD FAST 🟢🔴',
    'CLONE OR VAPORIZE NOW 🟢🔴⚡',
    'REVERSE PINBALL MADNESS 🟢🔴'
  ],
  supercar_mega_race: [
    'YOUR COUNTRY SUPERCAR RACES 🏎️🏁',
    'NEON GRAND PRIX SHOWDOWN 🏎️🏆',
    'HAIRPIN TURN OF DOOM 🏎️💨'
  ]
};

const PALETTES = [
  { bg_hex: '#050814', primary_neon: '#00f3ff', secondary_neon: '#ff0055', obstacle_hex: '#1e293b' },
  { bg_hex: '#0a0612', primary_neon: '#ff9f1c', secondary_neon: '#9d4edd', obstacle_hex: '#2a1f3d' },
  { bg_hex: '#031a12', primary_neon: '#39ff14', secondary_neon: '#ffd700', obstacle_hex: '#163a2a' },
  { bg_hex: '#120409', primary_neon: '#ff2d55', secondary_neon: '#00e5ff', obstacle_hex: '#3a1020' },
  { bg_hex: '#06101f', primary_neon: '#ffd700', secondary_neon: '#ff6b00', obstacle_hex: '#1b2a44' }
];
const SCALES = [
  [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],   // C major pentatonic
  [110.0, 146.83, 164.81, 220.0, 293.66],           // A minor-ish
  [130.81, 155.56, 174.61, 196.0, 233.08, 261.63]   // C minor pentatonic
];
const COOLDOWN_H = 72;

// Clone the latest episode of the format and change what the viewer sees first: hook, palette, key, country count.
function mutateEpisode(manifest, arch, nextId, dominantJail = 'SUB_2S_SWIPE_JAIL') {
  const prior = manifest.filter(v => v.archetype === arch);
  const base = prior[prior.length - 1];
  if (!base) throw new Error(`no manifest entry to base a ${arch} episode on`);
  const n = prior.length;
  const hook = HOOKS[arch][n % HOOKS[arch].length];
  const punchHook = PUNCH_HOOKS[arch] ? PUNCH_HOOKS[arch][n % PUNCH_HOOKS[arch].length] : 'WATCH THIS ONE 👀';
  let pal = PALETTES[n % PALETTES.length];
  if (base.color_palette && pal.primary_neon === base.color_palette.primary_neon) pal = PALETTES[(n + 1) % PALETTES.length];
  const ep = JSON.parse(JSON.stringify(base));
  delete ep.youtube_id; delete ep.uploaded_at; delete ep.publish_at;
  ep.id = nextId;
  ep.title = `${hook} #shorts`;
  ep.hook_text = punchHook;
  ep.color_palette = { ...(base.color_palette || {}), ...pal, bloom_strength: base.color_palette?.bloom_strength ?? 0.55 };
  ep.audio_scale = SCALES[n % SCALES.length];
  if (arch === 'country_flag_royale') ep.country_count = /50/.test(hook) ? 50 : 32;

  // Sub-2-Second Swipe Jail & Hook Failure Mutations (AVD < 4.0s)
  if (dominantJail === 'HOOK_FAILURE' || dominantJail === 'SUB_2S_SWIPE_JAIL' || !dominantJail) {
    ep.frame0_velocity = [-24.0, -22.0, -19.0][Math.floor(Math.random() * 3)];
    ep.hook_card_color = ['#ffe600', '#ff0055', '#00f3ff', '#39ff14'][Math.floor(Math.random() * 4)];
    ep.camera_punch_in = [1.8, 2.2, 2.6][Math.floor(Math.random() * 3)];
    ep.prewarm_frames = [30, 60, 90][Math.floor(Math.random() * 3)];
    ep.center_hook_style = ['ARROW_TARGET', 'FLASH_FORWARD', 'GIANT_3_WORD'][Math.floor(Math.random() * 3)];
  }

  // Mid-Game Drop-Off Mutations (AVD 8.0s - 18.0s)
  if (dominantJail === 'MID_GAME_DROPOFF') {
    ep.overdrive_twist_time = [10.0, 11.5, 14.0][Math.floor(Math.random() * 3)];
    ep.obstacle_density = [1.25, 1.4, 1.6][Math.floor(Math.random() * 3)];
    ep.contender_count = Math.min(50, Math.round((ep.contender_count || 16) * 1.35));
  }

  return ep;
}

// Append one entry to a JSON array log. Accepts the legacy single-object file and an unreadable file (starts fresh).
export function appendJsonLog(logPath, entry) {
  let log = [];
  try {
    const prev = JSON.parse(fs.readFileSync(logPath, 'utf8'));
    log = Array.isArray(prev) ? prev : [prev];
  } catch (_) {}
  log.push(entry);
  fs.writeFileSync(logPath, JSON.stringify(log, null, 2));
  return log.length;
}

async function getAuth() {
  const rawSecrets = JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8'));
  const creds = rawSecrets.installed || rawSecrets.web;
  const tokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));

  const oauth = new google.auth.OAuth2(creds.client_id, creds.client_secret, 'http://localhost:3000/oauth2callback');
  oauth.setCredentials(tokens);
  return oauth;
}

// Average view percentage and duration per video from YouTube Analytics (lags uploads by 24-48h). Empty map when unavailable.
async function fetchRetention(auth, videoIds) {
  const out = new Map();
  if (videoIds.length === 0) return out;
  try {
    const ytAnalytics = google.youtubeAnalytics({ version: 'v2', auth });
    const end = new Date();
    const start = new Date(end.getTime() - 30 * 86400000);
    const res = await ytAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      metrics: 'averageViewPercentage,averageViewDuration',
      dimensions: 'video',
      filters: `video==${videoIds.join(',')}`
    });
    (res.data.rows || []).forEach(([vid, pct, dur]) => out.set(vid, { pct: Number(pct), avd: Number(dur) }));
  } catch (e) {
    console.log(`  (retention unavailable: ${e.message.slice(0, 80)})`);
  }
  return out;
}

export async function runEvolutionCycle({ dryRun = false, archetype = null } = {}) {
  console.log(`\n======================================================`);
  console.log(`🧬 DARWINIAN AUTONOMOUS FEEDBACK & EVOLUTION CYCLE`);
  console.log(`   Time: ${new Date().toISOString()}`);
  console.log(`======================================================\n`);

  let videoItems = [];
  let retention = new Map();
  try {
    const auth = await getAuth();
    const youtube = google.youtube({ version: 'v3', auth });

    // 1. Fetch channel uploads
    const channelRes = await youtube.channels.list({ part: ['contentDetails'], mine: true });
    const uploadsPlaylistId = channelRes.data.items[0].contentDetails.relatedPlaylists.uploads;

    const playlistRes = await youtube.playlistItems.list({
      part: ['snippet', 'contentDetails'],
      playlistId: uploadsPlaylistId,
      maxResults: 20
    });

    const videoIds = playlistRes.data.items.map(i => i.contentDetails.videoId);
    const videosRes = await youtube.videos.list({
      part: ['snippet', 'statistics'],
      id: videoIds
    });
    videoItems = videosRes.data.items || [];
    retention = await fetchRetention(auth, videoIds);
  } catch (apiErr) {
    console.log(`  ℹ️ Live YouTube telemetry unavailable (${apiErr.message.slice(0, 60)}). Falling back to manifest history.`);
  }

  // 2. Map each upload to its manifest entry by youtube_id (recorded at upload; `upload_youtube.js --backfill` for older ones)
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const archetypeScores = {};
  const now = new Date();
  console.log('--- Telemetry & Velocity Analysis ---');

  videoItems.forEach(v => {
    const title = v.snippet.title;
    const views = parseInt(v.statistics.viewCount || 0, 10);
    const hoursLive = Math.max(0.2, (now - new Date(v.snippet.publishedAt)) / (1000 * 60 * 60));
    const vph = views / hoursLive;
    const entry = manifest.find(m => m.youtube_id === v.id);
    const arch = entry ? entry.archetype : 'unknown';
    const retData = retention.get(v.id);
    const avgPct = retData ? (typeof retData === 'object' ? retData.pct : retData) : undefined;
    const avd = retData && typeof retData === 'object' && retData.avd !== undefined ? retData.avd : (avgPct ? (avgPct / 100) * 32.0 : null);
    // ponytail: views/hour favors newer uploads; once Analytics data lands, average view % scales it (50% = neutral).
    // Upgrade path if this misleads: views in the first 24h per video from the Analytics API (day dimension).
    const score = avgPct ? vph * (avgPct / 50) : vph;

    if (!archetypeScores[arch]) archetypeScores[arch] = { totalViews: 0, count: 0, scoreSum: 0, vphSum: 0 };
    archetypeScores[arch].totalViews += views;
    archetypeScores[arch].count += 1;
    archetypeScores[arch].scoreSum += score;
    archetypeScores[arch].vphSum += vph;

    const pctStr = avgPct ? `, ${avgPct.toFixed(0)}% watched` : '';
    const avdStr = avd ? `, AVD: ${avd.toFixed(1)}s` : '';
    console.log(`• [${arch.padEnd(24)}] #${entry ? entry.id : '?'} "${title.slice(0, 40)}" -> ${views} views (${vph.toFixed(1)} views/hr${pctStr}${avdStr})`);
  });

  // 3. Rank archetypes by average score; uploads not linked to a manifest entry cannot be learned from
  const rankings = Object.entries(archetypeScores)
    .filter(([arch]) => arch !== 'unknown')
    .map(([arch, data]) => ({ arch, avgScore: data.scoreSum / data.count, avgVph: data.vphSum / data.count, totalViews: data.totalViews, count: data.count }))
    .sort((a, b) => b.avgScore - a.avgScore);

  console.log('\n--- Archetype Performance Leaderboard ---');
  rankings.forEach((r, idx) => {
    console.log(`  #${idx + 1} [${r.arch}] score ${r.avgScore.toFixed(1)} | avg ${r.avgVph.toFixed(1)} views/hr over ${r.count} video(s)`);
  });
  if (archetypeScores.unknown) console.log(`  (${archetypeScores.unknown.count} upload(s) have no youtube_id in the manifest and were ignored)`);

  // 3b. View Jail Diagnostic & Algorithmic Prescriptions
  console.log('\n--- Algorithmic View Jail Telemetry ---');
  const jailCounts = {
    HOOK_FAILURE: 0,
    MID_GAME_DROPOFF: 0,
    SUB_2S_SWIPE_JAIL: 0,
    AI_SLOP_FILTER: 0,
    '1K_SEED_JAIL': 0,
    '10K_NICHE_JAIL': 0,
    '30K_PACING_JAIL': 0,
    ESCAPED_VIRAL: 0
  };
  videoItems.forEach(v => {
    const views = parseInt(v.statistics.viewCount || 0, 10);
    const hoursLive = Math.max(0.2, (now - new Date(v.snippet.publishedAt)) / (1000 * 60 * 60));
    const retData = retention.get(v.id);
    const avgPct = retData ? (typeof retData === 'object' ? retData.pct : retData) : undefined;
    const avd = retData && typeof retData === 'object' && retData.avd !== undefined ? retData.avd : (avgPct ? (avgPct / 100) * 32.0 : null);
    const diag = diagnoseViewJail({ views, hoursAgo: hoursLive, avd, vvsa: avgPct });
    jailCounts[diag.tier] = (jailCounts[diag.tier] || 0) + 1;
    console.log(`  • "${v.snippet.title.slice(0, 36)}" -> ${diag.badge}`);
  });

  const dominantJail = Object.entries(jailCounts).sort((a, b) => b[1] - a[1])[0][0];
  console.log(`\n🎯 TARGETED VIEW JAIL TO BREAK: [${dominantJail}]`);

  const champion = rankings[0] || { arch: 'country_flag_royale', avgScore: 0 };
  const runnerUp = rankings[1] || champion;
  if (rankings.length === 0) console.log('  (no linked uploads yet: defaulting champion)');

  console.log(`\n🏆 CHAMPION ARCHETYPE: "${champion.arch}" (Highest algorithmic pickup)`);
  console.log(`🥈 RUNNER UP:          "${runnerUp.arch}"`);

  // 4. Next format by rotation, not by champion: the first upload of each format got 250-1100 views here and
  //    every repeat got 0-3, so novelty is the lever. Oldest-published archetype goes next; anything published
  //    within COOLDOWN_H is skipped unless every format is. --archetype=<name> forces one.
  const lastPublished = {};
  for (const v of manifest) {
    const t = v.youtube_id ? (Date.parse(v.publish_at || v.uploaded_at || '') || 0) : 0;
    if (!(v.archetype in lastPublished) || t > lastPublished[v.archetype]) lastPublished[v.archetype] = t;
  }
  const rotation = Object.keys(HOOKS)
    .map(arch => ({ arch, last: lastPublished[arch] || 0, hoursAgo: lastPublished[arch] ? (now - lastPublished[arch]) / 3600e3 : Infinity }))
    .sort((a, b) => a.last - b.last || a.arch.localeCompare(b.arch));
  const fresh = rotation.filter(r => r.hoursAgo >= COOLDOWN_H);
  const pick = archetype ? { arch: archetype, hoursAgo: Infinity } : (fresh[0] || rotation[0]);
  if (!HOOKS[pick.arch]) throw new Error(`unknown archetype "${pick.arch}"; known: ${Object.keys(HOOKS).join(', ')}`);
  console.log('\n--- Format Rotation (oldest published first) ---');
  rotation.forEach(r => console.log(`  ${r.arch === pick.arch ? '→' : ' '} ${r.arch.padEnd(26)} ${r.hoursAgo === Infinity ? 'never published' : r.hoursAgo.toFixed(0) + 'h ago'}`));
  if (archetype) console.log(`  (forced via --archetype=${archetype})`);

  const nextId = manifest.reduce((max, v) => Math.max(max, v.id || 0), 0) + 1;
  const newEpisodeConfig = mutateEpisode(manifest, pick.arch, nextId, dominantJail);

  // 5. Append & Record Evolution Log
  if (dryRun) {
    console.log(`\n[dry-run] would append #${nextId} [${pick.arch}] "${newEpisodeConfig.title}" palette ${newEpisodeConfig.color_palette.primary_neon} (nothing written)`);
    return { nextId, newEpisodeConfig, champion };
  }
  manifest.push(newEpisodeConfig);
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  const logEntry = {
    timestamp: now.toISOString(),
    policy: 'rotation',
    archetype: pick.arch,
    champion: champion.arch,
    spawnedId: nextId,
    spawnedTitle: newEpisodeConfig.title
  };
  appendJsonLog(LOG_PATH, logEntry);

  console.log(`\n✅ Generated Evolved Episode #${nextId}: "${newEpisodeConfig.title}"`);
  console.log(`   (format rotation; leaderboard champion was ${champion.arch})\n`);

  return { nextId, newEpisodeConfig, champion };
}

if (process.argv[1]?.endsWith('evolution_engine.js')) {
  const forced = (process.argv.find(a => a.startsWith('--archetype=')) || '').split('=')[1] || null;
  runEvolutionCycle({ dryRun: process.argv.includes('--dry-run'), archetype: forced }).catch(console.error);
}
