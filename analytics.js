/**
 * YouTube Retention & Audience Analytics Dashboard
 * Connects to YouTube Analytics API v2 + YouTube Data API v3
 */

import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { analyzeWhatSticks, diagnoseViewJail } from './src/experiment_matrix.js';

const TOKEN_PATH = path.resolve(process.cwd(), 'tokens.json');
const SECRETS_PATH = path.resolve(process.cwd(), 'client_secrets.json');

async function getAuthClient() {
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

export async function fetchChannelTelemetry() {
  const auth = await getAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  console.log('\n======================================================');
  console.log('📊 REAL-TIME VIDEO PERFORMANCE TELEMETRY');
  console.log('======================================================\n');

  const channelRes = await youtube.channels.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    mine: true
  });

  const channel = channelRes.data.items[0];
  console.log(`Channel:     @${channel.snippet.customUrl || channel.snippet.title}`);
  console.log(`Subscribers: ${channel.statistics.subscriberCount}`);
  console.log(`Total Videos: ${channel.statistics.videoCount}`);
  console.log(`Total Views:  ${channel.statistics.viewCount}\n`);

  const uploadsPlaylistId = channel.contentDetails.relatedPlaylists.uploads;
  const playlistRes = await youtube.playlistItems.list({
    part: ['snippet', 'contentDetails'],
    playlistId: uploadsPlaylistId,
    maxResults: 15
  });

  const videoIds = playlistRes.data.items.map(item => item.contentDetails.videoId);
  if (videoIds.length === 0) return;

  const videosRes = await youtube.videos.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    id: videoIds
  });

  console.log('-------------------------------------------------------------------------------------------------');
  console.log('TITLE                                              | VIEWS  | LIKES | COMMENTS | PUBLISHED (UTC)');
  console.log('-------------------------------------------------------------------------------------------------');

  const now = new Date();
  const manifestPath = path.resolve(process.cwd(), 'videos_manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];

  const videoTelemetryList = [];

  videosRes.data.items.forEach(v => {
    const title = v.snippet.title.slice(0, 50).padEnd(50);
    const views = parseInt(v.statistics.viewCount || 0, 10);
    const likes = parseInt(v.statistics.likeCount || 0, 10);
    const comments = parseInt(v.statistics.commentCount || 0, 10);
    const pubDate = new Date(v.snippet.publishedAt);
    const hoursAgo = Math.max(0.1, (now - pubDate) / (1000 * 60 * 60));
    const velocity = views / hoursAgo;
    const timeStr = `${hoursAgo.toFixed(1)}h ago`.padStart(11);

    // Match with manifest archetype
    const matched = manifest.find(m => m.youtube_id === v.id) || {}; // recorded at upload; `upload_youtube.js --backfill` for older ones
    const archetype = matched.archetype || 'other';

    videoTelemetryList.push({
      title: v.snippet.title,
      archetype,
      views,
      likes,
      comments,
      hoursAgo,
      velocity
    });

    console.log(`${title} | ${String(views).padStart(6)} | ${String(likes).padStart(5)} | ${String(comments).padStart(8)} | ${timeStr}`);
  });
  console.log('-------------------------------------------------------------------------------------------------\n');

  // Scientific "What Sticks" Cohort Analysis
  const sticksReport = analyzeWhatSticks(videoTelemetryList);
  console.log('======================================================');
  console.log('🎯 EXPERIMENTAL COHORT ANALYSIS: "WHAT STICKS"');
  console.log('======================================================\n');

  console.log('--- 1. By Archetype Category ---');
  console.log('COHORT                   | VIDEOS | VIEWS  | AVG VELOCITY | LIKE % | ENGAGEMENT');
  console.log('-----------------------------------------------------------------------------');
  sticksReport.archetypeRanking.forEach(r => {
    console.log(
      `${r.cohort.padEnd(24)} | ` +
      `${String(r.videosTested).padStart(6)} | ` +
      `${String(r.totalViews).padStart(6)} | ` +
      `${String(r.avgVelocity + ' v/h').padStart(12)} | ` +
      `${String(r.likeRate + '%').padStart(6)} | ` +
      `${String(r.engagementScore).padStart(10)}`
    );
  });
  console.log('-----------------------------------------------------------------------------\n');

  console.log('--- 2. By Hook & Framing Strategy ---');
  console.log('HOOK CATEGORY            | VIDEOS | VIEWS  | AVG VELOCITY | LIKE % | ENGAGEMENT');
  console.log('-----------------------------------------------------------------------------');
  sticksReport.hookRanking.forEach(r => {
    console.log(
      `${r.cohort.padEnd(24)} | ` +
      `${String(r.videosTested).padStart(6)} | ` +
      `${String(r.totalViews).padStart(6)} | ` +
      `${String(r.avgVelocity + ' v/h').padStart(12)} | ` +
      `${String(r.likeRate + '%').padStart(6)} | ` +
      `${String(r.engagementScore).padStart(10)}`
    );
  });
  console.log('-----------------------------------------------------------------------------\n');

  // 3. YouTube Shorts View Jail Diagnostic Report
  console.log('=============================================================================');
  console.log('🚨 YOUTUBE SHORTS VIEW JAIL AUDIT & ESCAPE ROUTES');
  console.log('=============================================================================');
  videoTelemetryList.forEach(v => {
    const diag = diagnoseViewJail(v);
    console.log(`\n• "${v.title.slice(0, 52)}"`);
    console.log(`  Views: ${v.views} | Velocity: ${v.velocity.toFixed(1)} v/h | Status: ${diag.badge}`);
    console.log(`  ⚠️  Diagnosis:    ${diag.diagnosis}`);
    console.log(`  🚀  Escape Route: ${diag.escapeRoute}`);
  });
  console.log('\n=============================================================================\n');
}

export async function fetchRetentionReports() {
  const auth = await getAuthClient();
  const ytAnalytics = google.youtubeAnalytics({ version: 'v2', auth });

  console.log('======================================================');
  console.log('📈 AUDIENCE RETENTION & TRAFFIC SOURCE REPORT');
  console.log('======================================================\n');

  const today = new Date().toISOString().split('T')[0];
  const startDate = '2026-11-01';

  try {
    const res = await ytAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate: startDate,
      endDate: today,
      metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained',
      dimensions: 'video',
      sort: '-views',
      maxResults: 10
    });

    if (!res.data.rows || res.data.rows.length === 0) {
      console.log('ℹ️ Detailed retention data is currently being processed by YouTube.');
      console.log('   (Note: YouTube Analytics reports update 24-48 hours after upload).\n');
      return;
    }

    console.log('VIDEO ID    | VIEWS  | WATCH (MIN) | AVG DURATION | RETENTION % | SUBS GAINED');
    console.log('------------------------------------------------------------------------------');
    res.data.rows.forEach(row => {
      const [vid, views, mins, avgDurSec, avgPct, subs] = row;
      console.log(
        `${String(vid).padEnd(11)} | ` +
        `${String(views).padStart(6)} | ` +
        `${Number(mins).toFixed(1).padStart(11)} | ` +
        `${Number(avgDurSec).toFixed(1)}s`.padStart(12) + ` | ` +
        `${Number(avgPct).toFixed(1)}%`.padStart(11) + ` | ` +
        `${String(subs).padStart(11)}`
      );
    });
    console.log('------------------------------------------------------------------------------\n');
  } catch (err) {
    if (err.message.includes('insufficient authentication scopes')) {
      console.log('🔒 YouTube Analytics API requires the `yt-analytics.readonly` OAuth scope.');
      console.log('   Run `npm run auth:analytics` to enable detailed retention curve queries.\n');
    } else {
      console.error('Analytics Error:', err.message);
    }
  }
}

async function main() {
  await fetchChannelTelemetry();
  await fetchRetentionReports();
}

main().catch(console.error);
