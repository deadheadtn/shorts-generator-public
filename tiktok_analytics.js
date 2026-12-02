/**
 * TikTok Creator Studio Real-Time Analytics Dashboard & Video Discoverer
 * - Syncs all videos from your TikTok account via TikTok Studio
 * - Directly queries TikTok Creator Center Insight API (/aweme/v2/data/insight/)
 */

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const COOKIES_PATH = path.resolve(process.cwd(), 'tiktok_cookies.json');

function loadCookies() {
  if (!fs.existsSync(COOKIES_PATH)) {
    throw new Error('tiktok_cookies.json not found!');
  }
  return JSON.parse(fs.readFileSync(COOKIES_PATH, 'utf8'));
}

function saveCookies(data) {
  fs.writeFileSync(COOKIES_PATH, JSON.stringify(data, null, 2));
}

/**
 * Discovers all video IDs currently published on the TikTok account
 */
export async function syncVideosFromProfile() {
  console.log('🔄 Discovering published videos from TikTok Studio...');
  const cookiesData = loadCookies();

  const cookies = [
    { name: 'sessionid', value: cookiesData.sessionid, domain: '.tiktok.com', path: '/' },
    { name: 'sessionid_ss', value: cookiesData.sessionid_ss || cookiesData.sessionid, domain: '.tiktok.com', path: '/' },
    { name: 'tt_csrf_token', value: cookiesData.tt_csrf_token, domain: '.tiktok.com', path: '/' },
    { name: 'tt-target-idc', value: cookiesData.target_idc || 'us-eastred', domain: '.tiktok.com', path: '/' }
  ];

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'
  });
  await context.addCookies(cookies);

  const page = await context.newPage();
  let discoveredItems = [];

  page.on('response', async (res) => {
    const u = res.url();
    if (u.includes('creator/manage/item_list') || u.includes('item_list/v1')) {
      try {
        const json = await res.json();
        if (Array.isArray(json.item_list)) {
          discoveredItems = json.item_list;
        }
      } catch (_) {}
    }
  });

  try {
    await page.goto('https://www.tiktok.com/tiktokstudio/content', { waitUntil: 'networkidle', timeout: 25000 });
  } catch (_) {}

  await browser.close();

  if (discoveredItems.length > 0) {
    const ids = discoveredItems.map(item => String(item.item_id || item.id || item.aweme_id)).filter(Boolean);
    cookiesData.known_videos = ids;
    saveCookies(cookiesData);
    console.log(`✅ Successfully discovered and synced ${ids.length} videos from your TikTok account!\n`);
    return ids;
  }

  console.log('ℹ️ No new video items intercepted; using cached known_videos.');
  return cookiesData.known_videos || [];
}

export async function fetchTikTokVideoTelemetry(videoId, config) {
  const cookies = config || loadCookies();
  const cookieHeader = [
    `tt_csrf_token=${cookies.tt_csrf_token}`,
    `sessionid=${cookies.sessionid}`,
    `sessionid_ss=${cookies.sessionid_ss || cookies.sessionid}`,
    `tt-target-idc=${cookies.target_idc || 'us-eastred'}`
  ].join('; ');

  const typeRequests = JSON.stringify([
    { insigh_type: 'video_info', aweme_id: videoId },
    { insigh_type: 'video_vv_history_48_hours', aweme_id: videoId },
    { insigh_type: 'video_uv', aweme_id: videoId },
    { insigh_type: 'video_viewer_follower_percent', aweme_id: videoId },
    { insigh_type: 'video_viewer_gender_percent_realtime', aweme_id: videoId },
    { insigh_type: 'video_viewer_age_percent_realtime', aweme_id: videoId },
    { insigh_type: 'video_viewer_location_percent_realtime', aweme_id: videoId }
  ]);

  const url = `https://www.tiktok.com/aweme/v2/data/insight/?locale=en&aid=1988&app_name=tiktok_creator_center&device_platform=web_pc&type_requests=${encodeURIComponent(typeRequests)}`;

  const res = await fetch(url, {
    headers: {
      'accept': 'application/json, text/plain, */*',
      'cookie': cookieHeader,
      'tt-csrf-token': cookies.tt_csrf_token,
      'referer': `https://www.tiktok.com/tiktokstudio/analytics/${videoId}/overview`
    }
  });

  if (!res.ok) {
    throw new Error(`HTTP Error ${res.status}: ${res.statusText}`);
  }

  const data = await res.json();
  if (data.status_code !== 0) {
    throw new Error(`TikTok API error (code ${data.status_code}): ${data.status_msg || 'Unauthorized / expired session'}`);
  }

  return data;
}

export function formatTelemetryDashboard(data, fallbackId) {
  const info = data.video_info;
  if (!info) {
    console.log(`\n⏳ Video ${fallbackId}: Processing / Just published. TikTok insight engine usually takes ~30-45m to index new posts.`);
    return;
  }

  const stats = info.statistics || {};
  const author = info.author || {};
  const createDate = info.create_time ? new Date(info.create_time * 1000).toLocaleString() : 'N/A';
  const hoursLive = info.create_time ? ((Date.now() - info.create_time * 1000) / (1000 * 60 * 60)).toFixed(1) : 'N/A';

  console.log('\n======================================================');
  console.log(`📱 TIKTOK VIDEO ANALYTICS: ${info.desc || 'Untitled'}`);
  console.log(`   Video ID: ${info.aweme_id}`);
  console.log('======================================================');
  console.log(`Creator:       @${author.unique_id || 'unknown'} (${author.nickname || ''})`);
  console.log(`Published:     ${createDate} (${hoursLive} hours ago)`);
  console.log(`Duration:      ${((info.video?.duration || 0) / 1000).toFixed(1)}s`);
  console.log(`Privacy:       ${info.status?.private_status === 0 ? 'Public' : 'Private/Unlisted'}`);
  console.log('------------------------------------------------------');
  console.log('📈 ENGAGEMENT METRICS:');
  console.log(`  👁️  Views (VV):      ${stats.play_count ?? 0}`);
  console.log(`  ❤️  Likes (Diggs):   ${stats.digg_count ?? 0}`);
  console.log(`  💬 Comments:        ${stats.comment_count ?? 0}`);
  console.log(`  🔗 Shares:          ${stats.share_count ?? 0}`);
  console.log(`  ⭐ Saves/Favorites: ${stats.collect_count ?? 0}`);

  const playCount = stats.play_count || 0;
  if (playCount > 0) {
    const likeRate = ((stats.digg_count / playCount) * 100).toFixed(2);
    const saveRate = ((stats.collect_count / playCount) * 100).toFixed(2);
    console.log(`  ⚡ Like Ratio:      ${likeRate}%`);
    console.log(`  📌 Save Ratio:      ${saveRate}%`);
  }

  // Hourly velocity
  const hourly = data.video_vv_history_48_hours;
  if (Array.isArray(hourly) && hourly.length > 0) {
    console.log('\n⏱️ HOURLY VIEW VELOCITY (Last 48 Hours):');
    const values = hourly.map(h => h.value ?? 0);
    console.log(`  Progression: [ ${values.join(' -> ')} views ]`);
  }

  // Demographics
  const genders = data.video_viewer_gender_percent_realtime?.value?.value;
  if (Array.isArray(genders)) {
    console.log('\n👥 GENDER BREAKDOWN:');
    genders.forEach(g => {
      const pct = (parseFloat(g.str_value) * 100).toFixed(1);
      const label = g.key.replace('_vv', '').toUpperCase();
      console.log(`  • ${label.padEnd(8)}: ${pct}%`);
    });
  }

  const ages = data.video_viewer_age_percent_realtime?.value?.value;
  if (Array.isArray(ages)) {
    console.log('\n🎂 AGE DISTRIBUTION:');
    ages.forEach(a => {
      const pct = (parseFloat(a.str_value) * 100).toFixed(1);
      console.log(`  • ${a.key.padEnd(8)}: ${pct}%`);
    });
  }

  const countries = data.video_viewer_location_percent_realtime?.value?.country_percent_list;
  if (Array.isArray(countries) && countries.length > 0) {
    console.log('\n🌍 TOP AUDIENCE COUNTRIES:');
    countries.slice(0, 5).forEach(c => {
      const pct = (c.country_vv_percent * 100).toFixed(1);
      console.log(`  • ${c.country_name.padEnd(6)}: ${pct}%`);
    });
  }

  console.log('======================================================\n');
}

async function main() {
  const args = process.argv.slice(2);
  let targetId = null;
  let doSync = false;

  for (const arg of args) {
    if (arg.startsWith('--id=')) targetId = arg.split('=')[1];
    if (arg === '--sync' || arg === '--discover') doSync = true;
  }

  let videoIds = [];
  if (targetId) {
    videoIds = [targetId];
  } else if (doSync) {
    videoIds = await syncVideosFromProfile();
  } else {
    const cookies = loadCookies();
    videoIds = cookies.known_videos || [];
  }

  const cookies = loadCookies();
  for (const vid of videoIds) {
    try {
      const telemetry = await fetchTikTokVideoTelemetry(vid, cookies);
      formatTelemetryDashboard(telemetry, vid);
    } catch (err) {
      console.error(`❌ Failed to fetch analytics for video ${vid}:`, err.message);
    }
  }
}

if (process.argv[1] && process.argv[1].endsWith('tiktok_analytics.js')) {
  main().catch(console.error);
}
