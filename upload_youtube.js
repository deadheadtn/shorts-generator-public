/**
 * Automated YouTube Shorts Uploader & SEO Metadata Publisher
 * Uses official Google APIs (YouTube Data API v3 + OAuth 2.0)
 */

import fs from 'fs';
import path from 'path';
import http from 'http';
import url from 'url';
import { google } from 'googleapis';
import { CADENCE_CONFIG, calculateNextPublishSlot, checkUploadEligibility, recordUploadCadence } from './src/cadence_manager.js';

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/yt-analytics.readonly'
];

const TOKEN_PATH = path.resolve(process.cwd(), 'tokens.json');
const MANIFEST_PATH = path.resolve(process.cwd(), 'videos_manifest.json');
const OUTPUT_DIR = path.resolve(process.cwd(), 'output');

// Persist the YouTube id on the manifest entry so later --queue runs skip it without guessing from titles
function recordUpload(manifest, id, videoId, publishAt = Date.now(), { persist = true } = {}) {
  recordUploadCadence(manifest, id, 'youtube', videoId, publishAt, { persist });
}

// Cadence Pacing (Max 2 videos/day, at least 4-6 hours between uploads)
function nextPublishSlot(manifest, intervalMs) {
  const minGapHours = (intervalMs !== undefined && intervalMs !== null)
    ? (intervalMs / 3600e3)
    : CADENCE_CONFIG.minGapHours;
  return calculateNextPublishSlot(manifest, 'youtube', { minGapHours, maxPerDay: CADENCE_CONFIG.maxPerDay });
}

// Find client secrets JSON
function getClientSecretPath() {
  const directPath = path.resolve(process.cwd(), 'client_secrets.json');
  if (fs.existsSync(directPath)) return directPath;

  const files = fs.readdirSync(process.cwd());
  const secretFile = files.find(f => f.startsWith('client_secret') && f.endsWith('.json'));
  if (secretFile) return path.resolve(process.cwd(), secretFile);

  return null;
}

// Generate viral metadata for manifest entry
function buildVideoMetadata(videoConfig) {
  if (videoConfig.quiz) {
    let title = videoConfig.title;
    if (!title.toLowerCase().includes('#shorts')) {
      title = `${title} #shorts`;
    }
    const description = videoConfig.description ? `${videoConfig.description}\n\n👉 Subscribe for a new quiz every day!` : `${videoConfig.hook_text || videoConfig.title}\n\n` +
      `Can you beat all 8 levels? Comment what level eliminated you! 👇\n` +
      `👉 Subscribe for daily IQ challenges, trivia gauntlets & mind-bending facts!\n\n` +
      `#quiz #trivia #generalknowledge #iqtest #brainteaser #shorts #viral #challenge #mindblowing`;
    const tags = ['quiz', 'trivia', 'general knowledge', 'iq test', 'brain teaser', 'shorts', 'viral', 'challenge', 'facts', 'mind games'];
    const pollComment = videoConfig.poll_comment || (videoConfig.archetype === 'trivia_gauntlet'
      ? `Be honest: Did anyone actually score a perfect 8/8? Drop your score below! 👇🏆\n📘 Level 1 - 3 (Novice)\n🎓 Level 4 - 5 (Scholar)\n🧠 Level 6 - 7 (Top 5% Elite)\n👑 8/8 (The Top 1% Genius)`
      : `How many did you get? Comment your score 👇 Be honest!`);
    return { title, description, tags, pollComment };
  }

  const titles = {
    stair_tumbler_doom: `Can a 10,000 KG Golden Safe Survive 80 Steps of Doom? 🛡️💥 #shorts`,
    country_flag_royale: `50 Countries Enter — Which Country Wins The Golden Cup? 🏆🌍 #shorts`,
    industrial_shredder_asmr: `1,000-Ton Industrial Shredder vs 24K Gold & Rubik's Cube 💥🧱 #shorts`,
    gravity_inverter_tower: `Gravity Flips Every 7 Seconds! 😱 Pick Your Survivor 🔴🔵 #shorts`,
    zero_g_containment_ring: `Only ONE Ball Escapes The Shrinking Zero-G Ring ⚡🔴🔵 #shorts`,
    singularity_orbit: `12 Spheres vs Black Hole Singularity 🕳️💥 (Last Survivor Wins) #shorts`,
    anti_gravity_pinball: `Falling UPWARD Through a Neon Laser Pinball Gauntlet 🟢🔴 #shorts`,
    dual_hemisphere_war: `Top Gravity vs Bottom Gravity: The Zero-G Fault Line War ⚔️⬆️⬇️ #shorts`,
    levitating_bridge: `50% of Anti-Gravity Glass Tiles SHATTER on Impact! 🌉💥 #shorts`,
    supercar_mega_race: `24 Country Supercars Knockout! Who Wins The Grand Prix? 🏎️💨 #shorts`
  };

  // Manifest titles like "The Gravity Inverter Tower - Episode 3" are labels, not hooks: publish the hook text instead
  const genericTitle = !videoConfig.title || /- Episode \d+$/.test(videoConfig.title);
  let title = genericTitle
    ? (videoConfig.hook_text || titles[videoConfig.archetype] || 'Satisfying 3D Physics Simulation')
    : videoConfig.title;
  if (!title.toLowerCase().includes('#shorts')) {
    title = `${title} #shorts`;
  }

  const pollComments = {
    stair_tumbler_doom: `Will the Golden Safe reach Step 80 or get CRUSHED? Drop your guess before Step 20! 👇`,
    country_flag_royale: `Drop your country flag in the comments before 0:05! 🇺🇸🇫🇷🇧🇷🇲🇽 Winner gets pinned! 👇`,
    industrial_shredder_asmr: `Which object was most satisfying to watch crush: Rubik's Cube, Solid Gold, or Neon Diamond? 👇`,
    supercar_mega_race: `Drop your country flag before the first hairpin turn! 🇺🇸🇯🇵🇩🇪🇮🇹 Winner gets pinned! 👇`
  };

  const pollComment = pollComments[videoConfig.archetype] || `Pick ONE color before 0:05: 🔴 Red, 🔵 Blue, 🟢 Green, or 🟡 Yellow? Winner gets pinned! 👇`;

  const description = `${videoConfig.hook_text}\n\n` +
    `Who is your pick? Watch until the end!\n` +
    `👉 Subscribe for daily 3D physics experiments & Part 2!\n\n` +
    `#physics #satisfying #oddlysatisfying #simulation #gaming #asmr #shorts #viral #threejs`;

  const tags = [
    'physics',
    'simulation',
    'satisfying',
    'oddly satisfying',
    'gaming',
    'shorts',
    'viral',
    '3d',
    'asmr',
    'entertainment'
  ];

  return { title, description, tags, pollComment };
}

// Authorize OAuth2 client
async function authorize() {
  const secretPath = getClientSecretPath();
  if (!secretPath) {
    console.error('\n❌ ERROR: client_secrets.json not found in project directory!');
    console.error('Please download your OAuth Client ID JSON from Google Cloud Console and place it at:');
    console.error(`   ${path.resolve(process.cwd(), 'client_secrets.json')}\n`);
    process.exit(1);
  }

  const rawSecrets = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
  const creds = rawSecrets.installed || rawSecrets.web;

  if (!creds) {
    console.error('❌ Invalid client secrets format. Ensure it was downloaded as "Desktop app".');
    process.exit(1);
  }

  const port = 3000;
  const redirectUri = `http://localhost:${port}/oauth2callback`;

  const oauth2Client = new google.auth.OAuth2(
    creds.client_id,
    creds.client_secret,
    redirectUri
  );

  // Check if we have saved tokens
  if (fs.existsSync(TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
    oauth2Client.setCredentials(token);

    oauth2Client.on('tokens', (newTokens) => {
      const currentTokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
      const updated = { ...currentTokens, ...newTokens };
      fs.writeFileSync(TOKEN_PATH, JSON.stringify(updated, null, 2));
    });

    return oauth2Client;
  }

  // Need new authorization via local HTTP callback server
  return new Promise((resolve, reject) => {
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'consent'
    });

    console.log('\n======================================================');
    console.log('🔑 YOUTUBE CHANNEL AUTHORIZATION REQUIRED');
    console.log('======================================================');
    console.log('Opening authorization URL in your default browser...');
    console.log(`\n👉  ${authUrl}\n`);
    console.log('Waiting for approval in browser...');

    // Auto-open on macOS if possible
    import('child_process').then(({ exec }) => {
      exec(`open "${authUrl}"`, (err) => {
        if (err) console.log('Could not auto-open browser, please click the link above.');
      });
    });

    const server = http.createServer(async (req, res) => {
      try {
        if (req.url.startsWith('/oauth2callback')) {
          const qs = new url.URL(req.url, `http://localhost:${port}`).searchParams;
          const code = qs.get('code');

          if (code) {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
              <div style="font-family: sans-serif; text-align: center; margin-top: 100px;">
                <h1 style="color: #10b981;">✅ Authorization Successful!</h1>
                <p>You can close this browser window and return to your terminal.</p>
              </div>
            `);

            server.close();

            const { tokens } = await oauth2Client.getToken(code);
            oauth2Client.setCredentials(tokens);
            fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
            console.log('✅ Tokens successfully saved to tokens.json!\n');
            resolve(oauth2Client);
          } else {
            res.writeHead(400, { 'Content-Type': 'text/html' });
            res.end('<h1>Authorization failed: No code received</h1>');
            server.close();
            reject(new Error('No auth code received'));
          }
        }
      } catch (err) {
        server.close();
        reject(err);
      }
    }).listen(port, () => {
      // Server listening
    });
  });
}

// Upload a single video
async function uploadVideo({ videoPath, title, description, tags, privacy = 'public', pollComment = null, publishAt = null }) {
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file does not exist: ${videoPath}`);
  }

  const auth = await authorize();
  const youtube = google.youtube({ version: 'v3', auth });

  const fileSize = fs.statSync(videoPath).size;
  console.log(`\n📤 Uploading ${path.basename(videoPath)} (${(fileSize / 1024 / 1024).toFixed(2)} MB)...`);
  console.log(`   Title:   "${title}"`);
  // Only a public upload gets scheduled; unlisted/private stay as asked. Slots within a minute publish right away.
  const scheduled = privacy === 'public' && publishAt && publishAt > Date.now() + 60e3;
  const status = scheduled
    ? { privacyStatus: 'private', publishAt: new Date(publishAt).toISOString(), selfDeclaredMadeForKids: false }
    : { privacyStatus: privacy, selfDeclaredMadeForKids: false };
  console.log(`   Privacy: ${privacy}${scheduled ? ` (goes public at ${status.publishAt})` : ''}`);

  const res = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: title.slice(0, 100),
        description: description,
        tags: tags,
        categoryId: '24' // Entertainment / Gaming
      },
      status
    },
    media: {
      body: fs.createReadStream(videoPath)
    }
  });

  const videoId = res.data.id;
  const videoUrl = `https://youtube.com/shorts/${videoId}`;

  console.log(`\n🎉 UPLOAD COMPLETE!`);
  console.log(`   Video ID:  ${videoId}`);
  console.log(`   Short URL: ${videoUrl}\n`);

  // Tip #7 (Custom Thumbnails): Automatically attach high-contrast hero thumbnail if available
  const dir = path.dirname(videoPath);
  const baseName = path.basename(videoPath, path.extname(videoPath));
  const candidateThumbs = [
    path.join(dir, `${baseName.replace(/^video_/, 'thumb_')}.jpg`),
    path.join(dir, `${baseName.replace(/^video_/, 'thumb_')}.png`),
    path.join(dir, `${baseName}.jpg`),
    path.join(dir, `${baseName}.png`)
  ];
  const thumbPath = candidateThumbs.find(p => fs.existsSync(p));

  if (thumbPath) {
    try {
      console.log(`🖼️ Uploading custom thumbnail: ${path.basename(thumbPath)}...`);
      await youtube.thumbnails.set({
        videoId: videoId,
        media: {
          mimeType: thumbPath.endsWith('.png') ? 'image/png' : 'image/jpeg',
          body: fs.createReadStream(thumbPath)
        }
      });
      console.log(`✅ Custom thumbnail successfully set for video ${videoId}!`);
    } catch (thumbErr) {
      console.warn(`⚠️ Could not set custom thumbnail (may require channel phone verification in Studio): ${thumbErr.message}`);
    }
  }

  // Optionally add the interactive ballot comment
  if (pollComment) {
    try {
      console.log(`💬 Posting interactive poll comment...`);
      await youtube.commentThreads.insert({
        part: ['snippet'],
        requestBody: {
          snippet: {
            videoId: videoId,
            topLevelComment: {
              snippet: {
                textOriginal: pollComment
              }
            }
          }
        }
      });
      console.log(`✅ Interactive poll comment posted successfully!`);
    } catch (commentErr) {
      console.warn(`⚠️ Could not post comment automatically: ${commentErr.message}`);
    }
  }

  return { videoId, videoUrl };
}

// CLI Execution
async function main() {
  const args = process.argv.slice(2);
  let id = null;
  let filePath = null;
  let privacy = 'public'; // default public, or 'private', 'unlisted'
  let queueMode = false;
  let cliTitle = null;
  let backfill = null; // true = auto-match, or 'manifestId:youtubeId,...' for explicit pairs
  let intervalMs = 6 * 3600e3; // --interval=<hours> between publishes (Default: 6h = max 2 videos/day with 4-6h spacing); 0 = publish right away
  let dryRun = false;
  let force = false;
  let delayHours = null;
  let manifestPath = MANIFEST_PATH;

  for (const arg of args) {
    if (arg.startsWith('--id=')) id = parseInt(arg.split('=')[1], 10);
    if (arg.startsWith('--manifest=')) manifestPath = path.resolve(process.cwd(), arg.split('=')[1]);
    if (arg.startsWith('--file=')) filePath = arg.split('=')[1];
    if (arg.startsWith('--privacy=')) privacy = arg.split('=')[1];
    if (arg === '--queue') queueMode = true;
    if (arg.startsWith('--title=')) cliTitle = arg.slice('--title='.length);
    if (arg === '--backfill') backfill = true;
    if (arg.startsWith('--backfill=')) backfill = arg.slice('--backfill='.length);
    if (arg.startsWith('--interval=')) intervalMs = parseFloat(arg.split('=')[1]) * 3600e3;
    if (arg.startsWith('--delay=')) delayHours = parseFloat(arg.split('=')[1]);
    if (arg === '--dry-run') dryRun = true;
    if (arg === '--force') force = true;
  }

  // Load manifest
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  if (backfill !== null) {
    // One-time: attach youtube_id to manifest entries uploaded before it was recorded.
    // Auto-matches only when exactly one entry publishes under the same title;
    // everything else is printed with its YouTube id for --backfill=manifestId:youtubeId,...
    const auth = await authorize();
    const youtube = google.youtube({ version: 'v3', auth });
    const channelRes = await youtube.channels.list({ part: ['contentDetails'], mine: true });
    const uploadsPlaylist = channelRes.data.items[0].contentDetails.relatedPlaylists.uploads;
    const plRes = await youtube.playlistItems.list({ part: ['snippet', 'contentDetails'], playlistId: uploadsPlaylist, maxResults: 50 });
    const uploads = (plRes.data.items || []).map(i => ({ ytId: i.contentDetails.videoId, title: i.snippet.title, publishedAt: i.snippet.publishedAt }));
    let applied = 0;
    const claim = (entry, up, how) => {
      entry.youtube_id = up.ytId;
      entry.uploaded_at = up.publishedAt;
      applied++;
      console.log(`  ✅ #${entry.id} <- ${up.ytId} "${up.title.slice(0, 50)}" (${how})`);
    };
    if (typeof backfill === 'string') {
      for (const pair of backfill.split(',')) {
        const [mid, ytId] = pair.split(':');
        const entry = manifest.find(v => v.id === parseInt(mid, 10));
        const up = uploads.find(u => u.ytId === ytId);
        if (entry && up) claim(entry, up, 'explicit');
        else console.log(`  ⚠️ skipped pair ${pair}: ${entry ? 'YouTube id not among the last 50 uploads' : 'manifest id not found'}`);
      }
    }
    for (const up of uploads) {
      if (manifest.some(v => v.youtube_id === up.ytId)) continue;
      // "video N" filename titles are NOT trusted: video_N.mp4 used to be a batch-position alias, so N was often a different video
      const t = up.title.toLowerCase().trim();
      const byTitle = manifest.filter(v => !v.youtube_id && buildVideoMetadata(v).title.slice(0, 100).toLowerCase().trim() === t);
      const entry = byTitle.length === 1 ? byTitle[0] : null;
      if (entry) claim(entry, up, 'exact title');
      else console.log(`  ❓ unmatched: ${up.ytId} "${up.title.slice(0, 60)}" (${up.publishedAt.slice(0, 16)})`);
    }
    if (applied > 0) fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
    console.log(`Backfill: ${applied} manifest entr${applied === 1 ? 'y' : 'ies'} updated, ${manifest.filter(v => v.youtube_id).length} now carry youtube_id.`);
    return;
  }

  if (queueMode) {
    console.log(`\n======================================================`);
    console.log(`📋 CHECKING PENDING VIDEO UPLOAD QUEUE`);
    console.log(`======================================================`);

    const auth = await authorize();
    const youtube = google.youtube({ version: 'v3', auth });

    // Fetch existing channel videos to avoid duplicates & check warmup status (Tip #1)
    let existingTitles = new Set();
    try {
      const channelRes = await youtube.channels.list({ part: ['snippet', 'statistics', 'contentDetails'], mine: true });
      const channelItem = channelRes.data.items?.[0];
      const videoCount = parseInt(channelItem?.statistics?.videoCount || '0', 10);
      if (videoCount < 5) {
        console.log('\n======================================================');
        console.log('⚠️ CHANNEL WARMUP ADVISORY (Tip #1: 1K Seed Jail Defense)');
        console.log('======================================================');
        console.log(`Channel "@${channelItem?.snippet?.customUrl || channelItem?.snippet?.title}" has only ${videoCount} published video(s).`);
        console.log('Brand new channels risk automated spam caps (capped at 500-1K views).');
        console.log(`Publish cadence is spaced at ${intervalMs / 3600e3}h intervals (max 2/day).`);
        console.log('💡 Tip: Warm up this channel by watching & engaging naturally on the mobile app!\n');
      }

      const uploadsPlaylist = channelItem?.contentDetails?.relatedPlaylists?.uploads;
      if (uploadsPlaylist) {
        const plRes = await youtube.playlistItems.list({
          part: ['snippet'],
          playlistId: uploadsPlaylist,
          maxResults: 50
        });
        (plRes.data.items || []).forEach(item => {
          existingTitles.add(item.snippet.title.toLowerCase().trim());
        });
      }
    } catch (e) {
      console.warn(`Could not fetch channel uploads: ${e.message}`);
    }

    // Scan output directory for rendered videos
    const files = fs.readdirSync(OUTPUT_DIR).filter(f => f.startsWith('video_') && f.endsWith('.mp4'));
    const candidates = [];

    files.forEach(file => {
      // Canonical render name only. Bare video_N.mp4 files are old batch-position aliases and may be a different video.
      const match = file.match(/^video_(\d+)_([a-z0-9_]+)\.mp4$/);
      if (match) {
        const vId = parseInt(match[1], 10);
        const config = manifest.find(v => v.id === vId);
        if (config) {
          const meta = buildVideoMetadata(config);
          // youtube_id is written after each upload; exact-title match only covers entries uploaded before that field existed
          const alreadyUploaded = !!config.youtube_id || existingTitles.has(meta.title.slice(0, 100).toLowerCase().trim());
          if (!alreadyUploaded && !candidates.some(c => c.id === vId)) {
            candidates.push({
              id: vId,
              file: path.join(OUTPUT_DIR, file),
              config,
              meta
            });
          }
        }
      }
    });

    // Prioritize newest videos (highest ID first: #38, #34, #36...)
    candidates.sort((a, b) => b.id - a.id);

    console.log(`Found ${candidates.length} un-uploaded video(s) ready in output/:`);
    candidates.forEach(c => {
      console.log(`  • Video #${c.id}: "${c.meta.title}" (${(fs.statSync(c.file).size / 1024 / 1024).toFixed(1)} MB)`);
    });

    if (candidates.length === 0) {
      console.log(`✅ All rendered videos are already published!`);
      return;
    }

    if (dryRun) {
      const mockManifest = JSON.parse(JSON.stringify(manifest));
      console.log(`\nPublish plan (Cadence: max 2 videos/day, at least ${intervalMs / 3600e3}h spacing):`);
      for (const c of candidates) {
        const slot = nextPublishSlot(mockManifest, intervalMs);
        console.log(`  📅 #${c.id} at ${new Date(slot).toISOString()} ("${c.meta.title.slice(0, 42)}")`);
        recordUpload(mockManifest, c.id, 'DRY_RUN_ID', slot, { persist: false });
      }
      return;
    }

    console.log(`\nStarting queue publishing with Cadence Rules (Max 2 videos/day, at least ${intervalMs / 3600e3}h spacing)...`);
    for (const item of candidates) {
      console.log(`\n------------------------------------------------------`);
      console.log(`🚀 Uploading Video #${item.id}: "${item.meta.title}"`);
      console.log(`------------------------------------------------------`);
      try {
        const slot = force ? Date.now() : nextPublishSlot(manifest, intervalMs);
        const { videoId } = await uploadVideo({
          videoPath: item.file,
          title: item.meta.title,
          description: item.meta.description,
          tags: item.meta.tags,
          privacy: privacy,
          pollComment: item.meta.pollComment,
          publishAt: slot
        });
        recordUpload(manifest, item.id, videoId, slot);
        console.log(slot > Date.now() + 60e3
          ? `📅 Video #${item.id} scheduled for ${new Date(slot).toISOString()}`
          : `✅ Video #${item.id} published successfully!`);
      } catch (uploadErr) {
        if (uploadErr.message.includes('exceeded the number of videos')) {
          console.log(`\n⏳ YOUTUBE DAILY UPLOAD QUOTA REACHED (10/10 uploads in rolling 24h window).`);
          console.log(`   Video #${item.id} and remaining queue are safely saved on disk.`);
          console.log(`   The quota automatically rolls over every 24 hours.`);
          console.log(`   💡 Tip: Complete standard SMS phone verification in YouTube Studio to instantly lift this limit!`);
          break;
        } else {
          console.error(`❌ Upload failed for Video #${item.id}:`, uploadErr.message);
        }
      }
    }
    return;
  }

  if (id) {
    const videoConfig = manifest.find(v => v.id === id);
    if (!videoConfig) {
      console.error(`❌ Video ID ${id} not found in manifest.`);
      process.exit(1);
    }

    // Check possible filenames
    const candidateFiles = [
      path.join(OUTPUT_DIR, `video_${String(id).padStart(2, '0')}_${videoConfig.archetype}.mp4`),
      path.join(OUTPUT_DIR, `video_${id}_${videoConfig.archetype}.mp4`),
      path.join(OUTPUT_DIR, `${videoConfig.archetype}.mp4`),
      path.join(OUTPUT_DIR, `video_${id}.mp4`)
    ];
    const actualFile = candidateFiles.find(f => fs.existsSync(f));
    if (!actualFile) {
      console.error(`❌ Rendered video for ID ${id} not found in output/`);
      process.exit(1);
    }

    const meta = buildVideoMetadata(videoConfig);
    const eligibility = checkUploadEligibility(manifest, 'youtube', { minGapHours: intervalMs / 3600e3, maxPerDay: CADENCE_CONFIG.maxPerDay });
    let slot = Date.now();

    if (delayHours !== null) {
      slot = Date.now() + delayHours * 3600e3;
      console.log(`\n⏱️ SCHEDULED PUBLISH SLOT CONFIGURED:`);
      console.log(`   📅 Video #${id} will be uploaded privately and scheduled to go public in ${delayHours}h at: ${new Date(slot).toISOString()}`);
    } else if (!force && privacy === 'public' && !eligibility.allowed) {
      slot = eligibility.nextSlot;
      console.log(`\n⏳ CADENCE LIMIT ENFORCED (Max 2 videos/day, at least 4-6h spacing):`);
      console.log(`   Reason: ${eligibility.reason}`);
      console.log(`   📅 Video #${id} will be uploaded privately and scheduled to go public at: ${new Date(slot).toISOString()}`);
    }

    const { videoId } = await uploadVideo({
      videoPath: actualFile,
      title: meta.title,
      description: meta.description,
      tags: meta.tags,
      privacy: privacy,
      pollComment: meta.pollComment,
      publishAt: slot
    });
    recordUpload(manifest, id, videoId, slot);
    if (manifestPath !== MANIFEST_PATH) {
      const entry = manifest.find(v => v.id === id);
      if (entry) {
        entry.youtube_id = videoId;
        entry.uploaded_at = new Date().toISOString();
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
      }
    }
    console.log(slot > Date.now() + 60e3
      ? `📅 Video #${id} scheduled for ${new Date(slot).toISOString()}`
      : `✅ Video #${id} published successfully!`);
  } else if (filePath) {
    if (!cliTitle) {
      console.error('❌ --file uploads need --title="..." (otherwise the filename becomes the public title).');
      process.exit(1);
    }
    const resolvedPath = path.resolve(process.cwd(), filePath);
    await uploadVideo({
      videoPath: resolvedPath,
      title: cliTitle.toLowerCase().includes('#shorts') ? cliTitle : `${cliTitle} #shorts`,
      description: 'Satisfying 3D Anti-Gravity Physics Simulation #shorts #satisfying #physics',
      tags: ['physics', 'satisfying', 'shorts'],
      privacy: privacy
    });
  } else {
    console.log(`
--- Automated YouTube Shorts Uploader ---
Usage:
  node upload_youtube.js --id=<video_id> [--privacy=public|unlisted|private]
  node upload_youtube.js --file=<path_to_video.mp4> [--privacy=public|unlisted|private]
  node upload_youtube.js --queue [--dry-run]            publish every un-uploaded render, spaced out
  --interval=<hours>   gap between public publishes (default 2; 0 = right now). Later slots upload private
                       with publishAt and YouTube flips them public on time.

Examples:
  node upload_youtube.js --id=1 --privacy=public
  node upload_youtube.js --id=2 --privacy=unlisted
    `);
  }
}

main().catch(err => {
  console.error('\n❌ Upload script failed:', err.message);
  process.exit(1);
});
