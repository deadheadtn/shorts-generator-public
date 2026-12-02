/**
 * Cadence & Rate Limiter Manager for Shorts & TikTok
 * Enforces:
 *   1. Max 2 videos published per rolling 24-hour day
 *   2. At least 4-6 hours (default: 5.0 hours) spacing between consecutive uploads
 */

import fs from 'fs';
import path from 'path';

export const CADENCE_CONFIG = {
  maxPerDay: 2,
  minGapHours: 5.0, // Minimum 4-6h spacing between uploads
  preferredGapHours: 6.0
};

const MANIFEST_PATH = path.resolve(process.cwd(), 'videos_manifest.json');

/**
 * Returns all recorded publish timestamps for a specific platform from manifest
 */
export function getPlatformPublishTimes(manifest, platform = 'youtube') {
  const times = [];
  for (const v of manifest) {
    if (platform === 'youtube' && v.youtube_id) {
      const t = Date.parse(v.publish_at || v.uploaded_at || '');
      if (t > 0) times.push(t);
    } else if (platform === 'tiktok' && (v.tiktok_id || v.tiktok_uploaded_at)) {
      const t = Date.parse(v.tiktok_uploaded_at || v.uploaded_at || '');
      if (t > 0) times.push(t);
    }
  }
  return times.sort((a, b) => a - b);
}

/**
 * Checks whether an upload is allowed RIGHT NOW under the 2/day + 5h gap rules
 */
export function checkUploadEligibility(manifest, platform = 'youtube', { minGapHours = CADENCE_CONFIG.minGapHours, maxPerDay = CADENCE_CONFIG.maxPerDay } = {}) {
  const now = Date.now();
  const times = getPlatformPublishTimes(manifest, platform);
  const minGapMs = minGapHours * 3600 * 1000;
  const dayMs = 24 * 3600 * 1000;

  // 1. Check last 24h count
  const past24hTimes = times.filter(t => t >= (now - dayMs) && t <= now);
  const scheduledFutureTimes = times.filter(t => t > now && t <= (now + dayMs));
  const totalRecent = past24hTimes.length;

  // 2. Check time elapsed since last upload
  const lastTime = times.length > 0 ? times[times.length - 1] : 0;
  const hoursSinceLast = lastTime > 0 ? ((now - lastTime) / 3600000) : Infinity;

  const nextSlot = calculateNextPublishSlot(manifest, platform, { minGapHours, maxPerDay });

  if (totalRecent >= maxPerDay) {
    return {
      allowed: false,
      reason: `Daily quota limit active: ${totalRecent}/${maxPerDay} videos already published in the last 24 hours.`,
      nextSlot,
      hoursSinceLast,
      totalRecent
    };
  }

  if (hoursSinceLast < minGapHours) {
    const waitHours = (minGapHours - hoursSinceLast).toFixed(1);
    return {
      allowed: false,
      reason: `Spacing cooldown active: only ${hoursSinceLast.toFixed(1)}h since last ${platform} upload (minimum required: ${minGapHours}h). Must wait ${waitHours}h more.`,
      nextSlot,
      hoursSinceLast,
      totalRecent
    };
  }

  return {
    allowed: true,
    reason: `Eligible for upload (${totalRecent}/${maxPerDay} published today; ${hoursSinceLast === Infinity ? 'first upload' : hoursSinceLast.toFixed(1) + 'h since last'}).`,
    nextSlot: now,
    hoursSinceLast,
    totalRecent
  };
}

/**
 * Calculates the earliest valid publish slot (in ms epoch) respecting:
 * - minGapHours between any consecutive videos
 * - maxPerDay in any 24h window
 */
export function calculateNextPublishSlot(manifest, platform = 'youtube', { minGapHours = CADENCE_CONFIG.minGapHours, maxPerDay = CADENCE_CONFIG.maxPerDay } = {}) {
  const minGapMs = minGapHours * 3600 * 1000;
  const dayMs = 24 * 3600 * 1000;
  const times = getPlatformPublishTimes(manifest, platform);

  let candidate = Date.now();

  while (true) {
    // 1. Spacing check: must be at least minGapMs after the latest scheduled time prior to candidate
    const priorTimes = times.filter(t => t <= candidate);
    if (priorTimes.length > 0) {
      const lastPrior = priorTimes[priorTimes.length - 1];
      if (candidate - lastPrior < minGapMs) {
        candidate = lastPrior + minGapMs;
        continue;
      }
    }

    // 2. Daily frequency check: count how many scheduled in [candidate - 24h, candidate]
    const windowStart = candidate - dayMs;
    const inWindow = times.filter(t => t >= windowStart && t <= candidate);
    if (inWindow.length >= maxPerDay) {
      // Shift candidate past the rolling 24h window of the oldest video in this block
      candidate = Math.max(candidate + minGapMs, inWindow[0] + dayMs + 60000);
      continue;
    }

    break;
  }

  return candidate;
}

/**
 * Records an upload timestamp and platform ID into videos_manifest.json
 */
export function recordUploadCadence(manifest, id, platform = 'youtube', externalId, publishAt = Date.now(), { persist = true } = {}) {
  const entry = manifest.find(v => v.id === id);
  if (!entry) return;

  const nowIso = new Date().toISOString();
  const publishIso = new Date(publishAt).toISOString();

  if (platform === 'youtube') {
    entry.youtube_id = externalId;
    entry.uploaded_at = nowIso;
    entry.publish_at = publishIso;
  } else if (platform === 'tiktok') {
    entry.tiktok_id = externalId;
    entry.tiktok_uploaded_at = nowIso;
  }

  if (persist) {
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  }
}
