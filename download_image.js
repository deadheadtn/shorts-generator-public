#!/usr/bin/env node
/**
 * Automated Image Asset Downloader
 * Supports:
 *   1. Direct URL download
 *   2. Wikipedia / Wikimedia high-res public domain images
 *   3. FlagCDN official national flag PNGs
 *   4. Keyword search & download
 *   5. Automatic batch synchronization from video manifests
 */
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';

const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export async function downloadUrl(url, outputPath) {
  const dir = path.dirname(outputPath);
  fs.mkdirSync(dir, { recursive: true });

  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status} ${res.statusText}`);
  }

  const fileStream = fs.createWriteStream(outputPath);
  await pipeline(res.body, fileStream);

  const stats = fs.statSync(outputPath);
  if (stats.size === 0) {
    fs.rmSync(outputPath, { force: true });
    throw new Error(`Downloaded empty file from ${url}`);
  }

  return outputPath;
}

export async function downloadWikipediaImage(query, outputPath) {
  // Step 1: Resolve topic via opensearch if query has spaces or variations
  let topic = query.trim().replace(/\s+/g, '_');
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=1&format=json`;
    const searchRes = await fetch(searchUrl, { headers: { 'User-Agent': USER_AGENT } });
    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (searchData?.[1]?.[0]) {
        topic = searchData[1][0].replace(/\s+/g, '_');
      }
    }
  } catch (err) {
    console.warn(`[ImageDownloader] Opensearch fallback for "${query}":`, err.message);
  }

  // Step 2: Fetch summary metadata from Wikipedia REST API
  const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`;
  const summaryRes = await fetch(summaryUrl, { headers: { 'User-Agent': USER_AGENT } });
  if (!summaryRes.ok) {
    throw new Error(`Wikipedia page "${topic}" not found (HTTP ${summaryRes.status})`);
  }

  const summary = await summaryRes.json();
  const imageUrl = summary.originalimage?.source || summary.thumbnail?.source;
  if (!imageUrl) {
    throw new Error(`No image found on Wikipedia for "${topic}"`);
  }

  console.log(`[ImageDownloader] Found Wikipedia image for "${query}" (${topic}): ${imageUrl}`);
  return await downloadUrl(imageUrl, outputPath);
}

export async function downloadFlag(countryCode, outputPath, width = 640) {
  const code = countryCode.trim().toLowerCase();
  const flagUrl = `https://flagcdn.com/w${width}/${code}.png`;
  console.log(`[ImageDownloader] Downloading flag [${code}] from ${flagUrl}...`);
  return await downloadUrl(flagUrl, outputPath);
}

export async function searchAndDownloadImage(query, outputPath) {
  // Primary source: Wikipedia / Wikimedia Commons
  try {
    return await downloadWikipediaImage(query, outputPath);
  } catch (err) {
    console.warn(`[ImageDownloader] Wikipedia search failed for "${query}": ${err.message}. Trying Commons search...`);
  }

  // Secondary source: Wikimedia Commons media search
  const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=1&prop=imageinfo&iiprop=url&format=json`;
  const res = await fetch(commonsUrl, { headers: { 'User-Agent': USER_AGENT } });
  if (res.ok) {
    const data = await res.json();
    const pages = data.query?.pages;
    if (pages) {
      const firstKey = Object.keys(pages)[0];
      const imgUrl = pages[firstKey]?.imageinfo?.[0]?.url;
      if (imgUrl) {
        return await downloadUrl(imgUrl, outputPath);
      }
    }
  }

  throw new Error(`Could not find an image for search query "${query}"`);
}

export async function syncManifestImages(manifestPath = 'quiz_manifest.json', targetDir = 'assets/images') {
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest file "${manifestPath}" does not exist.`);
  }

  const raw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(raw);
  let downloadedCount = 0;

  for (const video of manifest) {
    if (!video.quiz || !video.quiz.questions) continue;
    for (const [qIdx, q] of video.quiz.questions.entries()) {
      // Check card_a / card_b
      for (const cardKey of ['card_a', 'card_b']) {
        const card = q[cardKey];
        if (card && card.wiki_topic && !card.image_path) {
          const filename = `${card.wiki_topic.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.jpg`;
          const outPath = path.join(targetDir, filename);
          if (!fs.existsSync(outPath)) {
            console.log(`[Sync] Downloading image for Q${qIdx + 1} ${cardKey}: "${card.wiki_topic}"...`);
            try {
              await downloadWikipediaImage(card.wiki_topic, outPath);
              card.image_path = outPath;
              downloadedCount++;
            } catch (err) {
              console.error(`[Sync Error] Failed for "${card.wiki_topic}":`, err.message);
            }
          } else {
            card.image_path = outPath;
          }
        }
      }
    }
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`[Sync] Manifest updated. Downloaded ${downloadedCount} new images.`);
}

// CLI Execution
async function main() {
  const args = process.argv.slice(2);
  const options = {};

  args.forEach(arg => {
    if (arg.startsWith('--url=')) options.url = arg.split('=')[1];
    else if (arg.startsWith('--wiki=')) options.wiki = arg.split('=')[1];
    else if (arg.startsWith('--search=')) options.search = arg.split('=')[1];
    else if (arg.startsWith('--flag=')) options.flag = arg.split('=')[1];
    else if (arg.startsWith('--out=')) options.out = arg.split('=')[1];
    else if (arg.startsWith('--manifest=')) options.manifest = arg.split('=')[1];
  });

  if (options.manifest) {
    await syncManifestImages(options.manifest, options.out || 'assets/images');
    return;
  }

  if (!options.out) {
    console.error('Usage:');
    console.error('  node download_image.js --url="https://..." --out="assets/images/file.jpg"');
    console.error('  node download_image.js --wiki="Great Pyramid of Giza" --out="assets/images/pyramid.jpg"');
    console.error('  node download_image.js --flag="us" --out="assets/flags/us.png"');
    console.error('  node download_image.js --search="Colosseum" --out="assets/images/colosseum.jpg"');
    console.error('  node download_image.js --manifest="quiz_manifest.json"');
    process.exit(1);
  }

  if (options.url) {
    const saved = await downloadUrl(options.url, options.out);
    console.log(`✅ Saved: ${saved}`);
  } else if (options.wiki) {
    const saved = await downloadWikipediaImage(options.wiki, options.out);
    console.log(`✅ Saved: ${saved}`);
  } else if (options.flag) {
    const saved = await downloadFlag(options.flag, options.out);
    console.log(`✅ Saved: ${saved}`);
  } else if (options.search) {
    const saved = await searchAndDownloadImage(options.search, options.out);
    console.log(`✅ Saved: ${saved}`);
  } else {
    console.error('Specify --url, --wiki, --flag, or --search.');
    process.exit(1);
  }
}

if (process.argv[1] && process.argv[1].endsWith('download_image.js')) {
  main().catch(err => {
    console.error('❌ Download failed:', err.message);
    process.exit(1);
  });
}
