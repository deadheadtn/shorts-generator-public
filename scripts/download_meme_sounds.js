import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { spawnSync } from 'node:child_process';

const SOUNDS_DIR = path.resolve('assets/sounds');

// Default meme sounds repository mapped to reliable CDN / soundboard endpoints
const DEFAULT_MEME_SOUNDS = {
  among_us: 'https://www.myinstants.com/media/sounds/among-us-role-reveal-sound.mp3',
  faaah: 'https://www.myinstants.com/media/sounds/faaah.mp3',
  shocked: 'https://www.myinstants.com/media/sounds/shocked-sound-effect.mp3',
  dexter: 'https://www.myinstants.com/media/sounds/dexter-meme.mp3',
  are_you_out_of_your_mind: 'https://www.myinstants.com/media/sounds/are-you-out-of-your-mind-greenscreen-change-quality-and-end-wont-cut-off_2.mp3',
  vine_boom: 'https://www.myinstants.com/media/sounds/vine-boom.mp3',
  bruh: 'https://www.myinstants.com/media/sounds/bruh-sound-effect_WstdzdM.mp3',
  metal_pipe: 'https://www.myinstants.com/media/sounds/metal-pipe-clang.mp3',
  bonk: 'https://www.myinstants.com/media/sounds/bonk-sound-effect.mp3',
  emotional_damage: 'https://www.myinstants.com/media/sounds/emotional-damage-meme.mp3',
  sad_violin: 'https://www.myinstants.com/media/sounds/meme-violin-sad-violin.mp3',
  metal_gear: 'https://www.myinstants.com/media/sounds/metal-gear-solid-alert.mp3',
  run: 'https://www.myinstants.com/media/sounds/run-vine-sound-effect.mp3',
  taco_bell: 'https://www.myinstants.com/media/sounds/taco-bell-bong-sound.mp3',
  minecraft_explosion: 'https://www.myinstants.com/media/sounds/minecraft-explosion-meme-sound-effect.mp3'
};

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        // Follow redirect
        file.close();
        fs.unlinkSync(destPath);
        return downloadFile(res.headers.location, destPath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(destPath);
        return reject(new Error(`HTTP status ${res.statusCode} for ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve(destPath));
      });
    });
    req.on('error', (err) => {
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      reject(err);
    });
  });
}

function convertToWav(mp3Path, wavPath) {
  const result = spawnSync('ffmpeg', [
    '-y',
    '-hide_banner',
    '-nostats',
    '-loglevel', 'error',
    '-i', mp3Path,
    '-ar', '48000',
    '-ac', '2',
    wavPath
  ]);
  return result.status === 0;
}

async function main() {
  if (!fs.existsSync(SOUNDS_DIR)) {
    fs.mkdirSync(SOUNDS_DIR, { recursive: true });
  }

  // Parse command line arguments: e.g. --name=my_sound --url=https://...
  const args = process.argv.slice(2);
  let customName = null;
  let customUrl = null;

  for (const arg of args) {
    if (arg.startsWith('--name=')) customName = arg.split('=')[1];
    if (arg.startsWith('--url=')) customUrl = arg.split('=')[1];
  }

  const tasks = customName && customUrl 
    ? { [customName]: customUrl } 
    : DEFAULT_MEME_SOUNDS;

  console.log(`\n=== Downloading Meme Sounds (${Object.keys(tasks).length} items) ===\n`);

  for (const [name, url] of Object.entries(tasks)) {
    const mp3File = path.join(SOUNDS_DIR, `${name}.mp3`);
    const wavFile = path.join(SOUNDS_DIR, `${name}.wav`);

    process.stdout.write(`Fetching [${name}] from ${url} ... `);
    try {
      await downloadFile(url, mp3File);
      const stats = fs.statSync(mp3File);
      const converted = convertToWav(mp3File, wavFile);
      if (converted) {
        console.log(`OK (${(stats.size / 1024).toFixed(1)} KB) -> Transcoded to 48kHz WAV`);
      } else {
        console.log(`OK (MP3 only, ffmpeg transcode failed)`);
      }
    } catch (err) {
      console.log(`FAILED: ${err.message}`);
    }
  }

  console.log('\nAll sound downloads completed! Stored in:', SOUNDS_DIR);
}

main().catch(console.error);
