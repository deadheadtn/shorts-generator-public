# 🎵 Viral Meme Sound Engine (`assets/sounds/`)

This directory houses audio sample files for viral short-form meme sound effects (TikTok, YouTube Shorts, Instagram Reels).

---

## 🚀 How It Works (Dual Mode: Real Files + Procedural Fallback)

1. **Auto-Detection & Ingestion**: Whenever an in-game event triggers a meme sound, the audio engine checks `assets/sounds/` for matching audio files:
   - `<soundName>.wav` (loaded with zero latency into Float32Array stereo PCM at 48kHz)
   - `<soundName>.mp3` (automatically converted to 48kHz stereo WAV via FFmpeg and cached)
   - `<soundName>.ogg`
2. **Zero-File Fallback**: If no sample file is found on disk, the engine **procedurally synthesizes** the sound mathematically in real-time (sub-bass 808 drop, modal metal pipe inharmonics, cartoon pitch sweeps, vocal formant resonators, eerie Among Us stinger) so videos render reliably even without external assets!

---

## ⚡ Quick Download Script

To automatically download and transcode all top viral meme sounds into broadcast-standard 48kHz WAVs:

```bash
# Download the complete viral soundboard (Among Us, Vine Boom, Metal Pipe, Bruh, etc.)
npm run sounds:download

# Or download a custom sound directly from Myinstants or any URL:
node scripts/download_meme_sounds.js --name=custom_sound --url=https://www.myinstants.com/media/sounds/example.mp3
```

---

## 📁 Library of Supported Meme Sounds

| Sound Name / Key | Sound Effect | Auto Aliases | Typical Trigger Event in Simulation |
| :--- | :--- | :--- | :--- |
| `among_us` | **Among Us Role Reveal / Imposter** | `among_us_role_reveal`, `imposter` | First contender elimination, champion crown |
| `vine_boom` | **Vine Boom** (heavy distorted 808 sub) | `boom`, `vine_boom_meme` | Gravity inversion flip, critical hazard launch |
| `metal_pipe` | **Metal Pipe Clang / Falling** | `pipe`, `metal_pipe_clang` | High-velocity anvil impact (>14 m/s), crusher smash |
| `bonk` | **Cartoon Bat Bonk** | `cartoon_bonk`, `bonk_sound_effect` | Ball-on-ball collision, bumper rebound |
| `bruh` | **"Bruh" Sound Effect** | `bruh_sound`, `bruh_sound_effect` | Trapdoor drop, edge elimination |
| `emotional_damage` | **"Emotional Damage!"** | `emotional`, `emotional_damage_meme` | Contender void fall knockout |
| `faaah` | **FAAAH Scream** | `fah` | Massive obstacle ejector fling |
| `shocked` | **Shocked Dramatic Sound** | `shocked_sound`, `shocked_sound_effect` | Sudden laser activation, unexpected barrier |
| `dexter` | **Dexter Meme Sound** | `dexter_meme` | Dramatic suspense, near-miss camera zoom |
| `are_you_out_of_your_mind` | **"Are You Out of Your Mind?!"** | `out_of_your_mind`, `meme` | Extreme chaotic chain reaction |
| `sad_violin` | **Sad Violin** | `sad`, `meme_violin_sad_violin` | Sole survivor elimination, close defeat |
| `metal_gear` | **Metal Gear Alert (!) Stinger** | `alert`, `metal_gear_alert` | Sudden speed boost, proximity hazard |
| `minecraft_explosion` | **Minecraft Explosion** | `explosion` | Bomb obstacle detonating, particle burst |
| `taco_bell` | **Taco Bell Bong** | `bell`, `gong` | Mega milestone, +1000 score, champion cup |
| `coin_ding` | **Retro Coin / Ding** | `coin`, `ding` | Gate pass, checkpoint chime |
| `run` | **"RUN" (Vine beat)** | `run_vine` | High-speed gravity acceleration |

---

## 🎮 How to Trigger Meme Sounds in Code

In any concept, engine script, or animation:

```javascript
// Example 1: Trigger Vine Boom on gravity shift or climax
this.collisionEvents.push({
  type: 'meme_sound',
  sound: 'vine_boom',
  timestampMs: Math.round(this.timeSec * 1000),
  volume: 0.95
});

// Example 2: Trigger Among Us role reveal stinger on first knockout
this.collisionEvents.push({
  type: 'meme_sound',
  sound: 'among_us',
  timestampMs,
  volume: 0.90,
  x: pos.x // Panned across stereo field (-5.0 left to +5.0 right)
});
```

---

## 🌐 Adding New Sounds from Myinstants

1. Open [Myinstants](https://www.myinstants.com/).
2. Right click on the play button of any sound and copy the audio URL (e.g. `https://www.myinstants.com/media/sounds/among-us-role-reveal-sound.mp3`).
3. Run:
```bash
node scripts/download_meme_sounds.js --name=your_sound_name --url=https://www.myinstants.com/media/sounds/your_sound_name.mp3
```
The file will be saved as `assets/sounds/your_sound_name.mp3` and automatically transcoded to `your_sound_name.wav`.
