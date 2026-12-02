/**
 * Official TikTok Content Posting API v2 Automator
 * - Full PKCE OAuth 2.0 flow with S256 verification
 * - Local HTTPS/HTTP listener + manual terminal paste fallback
 * - Automatic token refresh engine
 * - Creator profile & privacy level verification (/v2/post/creator_info/query/)
 * - Chunked binary video streaming (/v2/post/publish/video/init/)
 * - Live publish status polling (/v2/post/publish/status/fetch/)
 */

import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';
import url from 'url';
import crypto from 'crypto';
import readline from 'readline';
import { CADENCE_CONFIG, checkUploadEligibility, recordUploadCadence } from './src/cadence_manager.js';

const SECRETS_PATH = path.resolve(process.cwd(), 'tiktok_secrets.json');
const TOKEN_PATH = path.resolve(process.cwd(), 'tiktok_tokens.json');
const MANIFEST_PATH = path.resolve(process.cwd(), 'videos_manifest.json');
const OUTPUT_DIR = path.resolve(process.cwd(), 'output');

const SSL_KEY_PATH = path.resolve(process.cwd(), 'localhost.key');
const SSL_CERT_PATH = path.resolve(process.cwd(), 'localhost.crt');

function getSecrets() {
  if (!fs.existsSync(SECRETS_PATH)) {
    throw new Error('tiktok_secrets.json not found! Please provide client_key and client_secret.');
  }
  return JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8'));
}

function generateRandomString(length = 64) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function generateCodeChallenge(verifier) {
  return crypto.createHash('sha256').update(verifier).digest('hex');
}

export async function refreshTikTokToken(refreshToken) {
  const secrets = getSecrets();
  console.log('🔄 Refreshing TikTok access token...');

  const params = new URLSearchParams({
    client_key: secrets.client_key,
    client_secret: secrets.client_secret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken
  });

  const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  const data = await res.json();
  if (data.error && data.error.code !== 'ok') {
    throw new Error(`Failed to refresh TikTok token: ${data.error.message || JSON.stringify(data)}`);
  }

  const tokenPayload = data.data || data;
  tokenPayload.obtained_at = Date.now();
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokenPayload, null, 2));
  console.log('✅ TikTok token refreshed successfully.');
  return tokenPayload;
}

export async function authorizeTikTok() {
  const secrets = getSecrets();
  const port = 3000;
  const redirectUri = secrets.redirect_uri || `https://localhost:${port}/tiktok/callback`;
  const isHttps = redirectUri.startsWith('https://');

  if (fs.existsSync(TOKEN_PATH)) {
    try {
      const tokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
      const tokenPayload = tokens.data || tokens;
      const obtainedAt = tokenPayload.obtained_at || 0;
      const expiresInMs = (tokenPayload.expires_in || 86400) * 1000;

      // If token is younger than expiry minus 5 minutes buffer
      if (Date.now() - obtainedAt < expiresInMs - 300000 && tokenPayload.access_token) {
        return tokenPayload;
      }

      if (tokenPayload.refresh_token) {
        return await refreshTikTokToken(tokenPayload.refresh_token);
      }
    } catch (e) {
      console.warn('⚠️ Existing tiktok_tokens.json invalid or expired. Re-authorizing...');
    }
  }

  const codeVerifier = generateRandomString(64);
  const codeChallenge = generateCodeChallenge(codeVerifier);
  const csrfState = generateRandomString(24);
  const scope = 'video.upload,video.publish';

  const authUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${secrets.client_key}&scope=${encodeURIComponent(scope)}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&state=${csrfState}&code_challenge=${codeChallenge}&code_challenge_method=S256`;

  console.log('\n======================================================');
  console.log('🎵 TIKTOK ACCOUNT OAUTH 2.0 AUTHORIZATION');
  console.log('======================================================');
  console.log('Opening authorization URL in your default browser...');
  console.log(`\n👉  ${authUrl}\n`);
  console.log('1. Log into your TikTok account and click "Authorize"');
  console.log('2. The browser will redirect back to localhost.');
  console.log('   (If you see a certificate warning in the browser, click Advanced -> Proceed to localhost)');
  console.log('   OR simply paste the full redirected URL into the prompt below.\n');

  import('child_process').then(({ exec }) => {
    exec(`open "${authUrl}"`, () => {});
  });

  return new Promise((resolve, reject) => {
    let resolved = false;
    let server = null;
    let rl = null;

    const cleanup = () => {
      if (server) {
        try { server.close(); } catch (_) {}
      }
      if (rl) {
        try { rl.close(); } catch (_) {}
      }
    };

    const handleCodeExchange = async (code) => {
      if (resolved) return;
      resolved = true;
      cleanup();

      try {
        console.log('\nExchanging authorization code for TikTok access tokens...');
        const tokenParams = new URLSearchParams({
          client_key: secrets.client_key,
          client_secret: secrets.client_secret,
          code: code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
          code_verifier: codeVerifier
        });

        const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: tokenParams.toString()
        });

        const tokenData = await tokenRes.json();
        if (tokenData.error && tokenData.error.code !== 'ok') {
          throw new Error(`TikTok Token Error (${tokenData.error.code}): ${tokenData.error.message || JSON.stringify(tokenData)}`);
        }

        const payload = tokenData.data || tokenData;
        payload.obtained_at = Date.now();
        fs.writeFileSync(TOKEN_PATH, JSON.stringify(payload, null, 2));

        console.log('✅ TikTok tokens successfully saved to tiktok_tokens.json!\n');
        resolve(payload);
      } catch (err) {
        reject(err);
      }
    };

    const requestHandler = async (req, res) => {
      try {
        if (req.url.startsWith('/tiktok/callback')) {
          const qs = new url.URL(req.url, `http://localhost:${port}`).searchParams;
          const code = qs.get('code');
          const error = qs.get('error');
          const errorDescription = qs.get('error_description');

          if (error) {
            res.writeHead(400, { 'Content-Type': 'text/html' });
            res.end(`<h1 style="color:red">Authorization Failed: ${error}</h1><p>${errorDescription || ''}</p>`);
            cleanup();
            reject(new Error(`TikTok OAuth Denied: ${error} - ${errorDescription}`));
            return;
          }

          if (code) {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; text-align: center; margin-top: 100px;">
                <h1 style="color: #00f2fe; font-size: 2.5rem; margin-bottom: 8px;">✅ Authorization Successful!</h1>
                <p style="font-size: 1.2rem; color: #444;">TikTok account successfully connected to 3D Short Factory.</p>
                <p style="color: #888;">You can close this tab and return to your terminal.</p>
              </div>
            `);
            await handleCodeExchange(code);
          }
        }
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    // Start local server (HTTPS if certs present, else HTTP)
    try {
      if (isHttps && fs.existsSync(SSL_KEY_PATH) && fs.existsSync(SSL_CERT_PATH)) {
        server = https.createServer({
          key: fs.readFileSync(SSL_KEY_PATH),
          cert: fs.readFileSync(SSL_CERT_PATH)
        }, requestHandler);
      } else {
        server = http.createServer(requestHandler);
      }

      server.listen(port, () => {
        console.log(`📡 Local listener active on ${isHttps ? 'https' : 'http'}://localhost:${port}/tiktok/callback`);
      });
      server.on('error', (err) => {
        console.warn(`⚠️ Local server warning (${err.message}). Terminal manual input fallback is ready.`);
      });
    } catch (e) {
      console.warn('⚠️ Could not start local server. Use manual paste below.');
    }

    // Terminal manual paste fallback
    rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question('Paste redirected URL or "code" here (if not automatically caught): ', async (answer) => {
      const cleanAnswer = answer.trim();
      if (!cleanAnswer) return;

      let extractedCode = cleanAnswer;
      if (cleanAnswer.includes('code=')) {
        try {
          const parsed = new URL(cleanAnswer);
          extractedCode = parsed.searchParams.get('code') || cleanAnswer;
        } catch (_) {
          const match = cleanAnswer.match(/code=([^&]+)/);
          if (match) extractedCode = match[1];
        }
      }

      if (extractedCode) {
        await handleCodeExchange(extractedCode);
      }
    });
  });
}

export async function getCreatorInfo(accessToken) {
  try {
    const res = await fetch('https://open.tiktokapis.com/v2/post/creator_info/query/', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8'
      }
    });

    const data = await res.json();
    if (data.data) {
      console.log(`👤 Connected TikTok Creator: @${data.data.creator_username || data.data.creator_nickname || 'Account'}`);
      console.log(`   Allowed privacy levels: ${(data.data.privacy_level_options || []).join(', ')}`);
      return data.data;
    }
  } catch (e) {
    console.warn(`⚠️ Could not query creator info: ${e.message}`);
  }
  return null;
}

export async function uploadToTikTok({ videoPath, title, requestedPrivacy = 'PUBLIC_TO_EVERYONE' }) {
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file does not exist: ${videoPath}`);
  }

  const tokenPayload = await authorizeTikTok();
  const accessToken = tokenPayload.access_token;
  if (!accessToken) {
    throw new Error('No access_token found in tokens. Please re-authenticate.');
  }

  const creatorInfo = await getCreatorInfo(accessToken);
  let privacyLevel = requestedPrivacy;
  if (creatorInfo && creatorInfo.privacy_level_options) {
    if (!creatorInfo.privacy_level_options.includes(privacyLevel)) {
      if (creatorInfo.privacy_level_options.includes('PUBLIC_TO_EVERYONE')) {
        privacyLevel = 'PUBLIC_TO_EVERYONE';
      } else if (creatorInfo.privacy_level_options.includes('SELF_ONLY')) {
        privacyLevel = 'SELF_ONLY';
        console.log(`ℹ️ Account is currently in developer test mode. Uploading with privacy: SELF_ONLY (visible to you on profile).`);
      } else {
        privacyLevel = creatorInfo.privacy_level_options[0];
      }
    }
  }

  const fileSize = fs.statSync(videoPath).size;
  console.log(`\n📤 Uploading ${path.basename(videoPath)} (${(fileSize / 1024 / 1024).toFixed(2)} MB) to TikTok...`);
  console.log(`   Caption: "${title}"`);
  console.log(`   Privacy: ${privacyLevel}`);

  // Determine chunk size (10 MB chunks)
  const CHUNK_SIZE = 10 * 1024 * 1024;
  const totalChunkCount = Math.ceil(fileSize / CHUNK_SIZE);

  // Step 1: Initialize Direct Post
  console.log(`🚀 Initializing TikTok Direct Post with ${totalChunkCount} chunk(s)...`);
  const initRes = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8'
    },
    body: JSON.stringify({
      post_info: {
        title: title.slice(0, 150),
        privacy_level: privacyLevel,
        disable_duet: false,
        disable_stitch: false,
        disable_comment: false,
        video_cover_timestamp_ms: 1500
      },
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: fileSize,
        chunk_size: totalChunkCount === 1 ? fileSize : CHUNK_SIZE,
        total_chunk_count: totalChunkCount
      }
    })
  });

  const initData = await initRes.json();
  if (initData.error && initData.error.code !== 'ok') {
    throw new Error(`TikTok Init Error (${initData.error.code}): ${initData.error.message || JSON.stringify(initData)}`);
  }

  const publishId = initData.data?.publish_id;
  const uploadUrl = initData.data?.upload_url;
  if (!uploadUrl) {
    throw new Error(`TikTok did not return an upload_url: ${JSON.stringify(initData)}`);
  }

  console.log(`✅ Upload session created! Publish ID: ${publishId}`);

  // Step 2: Upload Video File in Chunks
  console.log(`📡 Streaming video bytes to TikTok upload endpoint...`);
  const fileBuffer = fs.readFileSync(videoPath);

  for (let i = 0; i < totalChunkCount; i++) {
    const startByte = i * CHUNK_SIZE;
    const endByte = Math.min((i + 1) * CHUNK_SIZE, fileSize);
    const chunkBuffer = fileBuffer.subarray(startByte, endByte);
    const chunkLen = chunkBuffer.length;

    console.log(`   [Chunk ${i + 1}/${totalChunkCount}] Uploading bytes ${startByte} - ${endByte - 1} (${(chunkLen / 1024 / 1024).toFixed(2)} MB)...`);

    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Range': `bytes ${startByte}-${endByte - 1}/${fileSize}`,
        'Content-Length': String(chunkLen)
      },
      body: chunkBuffer
    });

    if (!putRes.ok) {
      throw new Error(`TikTok Chunk ${i + 1} Upload Failed with status ${putRes.status}: ${await putRes.text()}`);
    }
  }

  console.log(`✅ All chunks successfully streamed to TikTok!`);

  // Step 3: Poll Publish Status
  console.log(`⏳ Awaiting TikTok processing and publish confirmation...`);
  let status = 'PROCESSING_UPLOAD';
  let attempts = 0;

  while (attempts < 20) {
    await new Promise(r => setTimeout(r, 4000));
    attempts++;

    try {
      const statusRes = await fetch('https://open.tiktokapis.com/v2/post/publish/status/fetch/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8'
        },
        body: JSON.stringify({ publish_id: publishId })
      });

      const statusData = await statusRes.json();
      status = statusData.data?.status || status;

      console.log(`   [Attempt ${attempts}] Status: ${status}`);

      if (status === 'SUCCESS' || status === 'PUBLISH_COMPLETE') {
        console.log(`\n🎉 TIKTOK PUBLISH CONFIRMED!`);
        console.log(`   Publish ID: ${publishId}`);
        console.log(`   The video is now live on your TikTok profile!\n`);
        return { publishId, status: 'SUCCESS' };
      }

      if (status === 'FAILED') {
        console.error(`❌ TikTok publish failed: ${statusData.data?.fail_reason || JSON.stringify(statusData)}`);
        return { publishId, status: 'FAILED' };
      }
    } catch (err) {
      console.warn(`   Status check warning: ${err.message}`);
    }
  }

  console.log(`\nℹ️ Video is still processing on TikTok servers. Publish ID: ${publishId}`);
  return { publishId, status };
}

// CLI
async function main() {
  const args = process.argv.slice(2);
  let id = null;
  let filePath = null;
  let force = false;
  let manifestPath = MANIFEST_PATH;

  for (const arg of args) {
    if (arg.startsWith('--id=')) id = parseInt(arg.split('=')[1], 10);
    if (arg.startsWith('--file=')) filePath = arg.split('=')[1];
    if (arg.startsWith('--manifest=')) manifestPath = path.resolve(process.cwd(), arg.split('=')[1]);
    if (arg === '--force') force = true;
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  if (id) {
    const videoConfig = manifest.find(v => v.id === id);
    if (!videoConfig) {
      console.error(`❌ Video ID ${id} not found in manifest.`);
      process.exit(1);
    }

    const eligibility = checkUploadEligibility(manifest, 'tiktok', { minGapHours: CADENCE_CONFIG.minGapHours, maxPerDay: CADENCE_CONFIG.maxPerDay });
    if (!force && !eligibility.allowed) {
      console.log(`\n⏳ TIKTOK CADENCE LIMIT ENFORCED (Max 2 videos/day, at least 4-6h spacing):`);
      console.log(`   Reason: ${eligibility.reason}`);
      console.log(`   🛑 Skipping upload. Next eligible slot: ${new Date(eligibility.nextSlot).toLocaleString()}`);
      console.log(`   💡 Use --force to override cadence rules and upload anyway.\n`);
      return;
    }

    // Canonical render name only. Bare video_N.mp4 files are old batch-position aliases and may be a different video.
    const actualFile = path.join(OUTPUT_DIR, `video_${String(id).padStart(2, '0')}_${videoConfig.archetype}.mp4`);
    if (!fs.existsSync(actualFile)) {
      console.error(`❌ Video file not found: ${actualFile}`);
      process.exit(1);
    }

    const isQuiz = !!videoConfig.quiz || videoConfig.archetype === 'intuition_test';
    const caption = isQuiz
      ? `${videoConfig.title} #fyp #viral #quiz #intuition #shorts #mindgames #trending`
      : `${videoConfig.title} #fyp #viral #satisfying #physics`;
    const res = await uploadToTikTok({
      videoPath: actualFile,
      title: caption
    });
    if (res && res.publishId) {
      recordUploadCadence(manifest, id, 'tiktok', res.publishId);
    }
  } else if (filePath) {
    const eligibility = checkUploadEligibility(manifest, 'tiktok', { minGapHours: CADENCE_CONFIG.minGapHours, maxPerDay: CADENCE_CONFIG.maxPerDay });
    if (!force && !eligibility.allowed) {
      console.log(`\n⏳ TIKTOK CADENCE LIMIT ENFORCED (Max 2 videos/day, at least 4-6h spacing):`);
      console.log(`   Reason: ${eligibility.reason}`);
      console.log(`   🛑 Skipping upload. Next eligible slot: ${new Date(eligibility.nextSlot).toLocaleString()}`);
      console.log(`   💡 Use --force to override cadence rules and upload anyway.\n`);
      return;
    }

    const fullPath = path.resolve(process.cwd(), filePath);
    const caption = path.basename(filePath).replace(/\.[^/.]+$/, '').replace(/_/g, ' ') + ' #fyp #viral #satisfying';
    await uploadToTikTok({
      videoPath: fullPath,
      title: caption
    });
  } else {
    // If no args, perform authorization handshake test
    console.log('Testing TikTok authentication...');
    const tokens = await authorizeTikTok();
    console.log('Authentication active. Querying creator info...');
    await getCreatorInfo(tokens.access_token);
  }
}

main().catch(err => {
  console.error('\n❌ TikTok error:', err.message);
  process.exit(1);
});
