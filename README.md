# 🚀 Anti-Gravity Video Factory

> Autonomous, procedural 3D short-form and long-form video engine powered by **Three.js**, **Rapier3D physics**, **Playwright headless capture**, **procedural Web Audio/WAV synthesis**, and **FFmpeg stream muxing**.

Includes a Darwinian autonomous feedback loop that pulls live YouTube analytics, diagnoses algorithmic view bottlenecks (**1K, 10K, and 30K View Jails**), and mutates future video generations to maximize retention and completion rates.

---

## 📑 Table of Contents

- [Architectural Overview](#-architectural-overview)
- [Video Engines & Archetypes](#-video-engines--archetypes)
  - [1. Anti-Gravity Physics Engine (Vertical 9:16)](#1-anti-gravity-physics-engine-vertical-916)
  - [2. Oddly Satisfying ASMR Studio (Vertical 9:16)](#2-oddly-satisfying-asmr-studio-vertical-916)
  - [3. Cat TV "Whitewashed Wood Floor" Generator (16:9 4K / 1080p)](#3-cat-tv-whitewashed-wood-floor-generator-169-4k--1080p)
- [Algorithmic View Jail Escape System](#-algorithmic-view-jail-escape-system)
- [Tactile Audio Synthesizers](#-tactile-audio-synthesizers)
- [CLI Quickstart & Command Reference](#-cli-quickstart--command-reference)
- [Autonomous Autopilot & Darwinian Evolution](#-autonomous-autopilot--darwinian-evolution)
- [Project Structure](#-project-structure)

---

## 🏗 Architectural Overview

```
                                      ┌─────────────────────────────────────┐
                                      │        Configuration Manifest       │
                                      │  videos_manifest.json / satisfying  │
                                      └──────────────────┬──────────────────┘
                                                         │
                                                         ▼
                                      ┌─────────────────────────────────────┐
                                      │          Procedural Engine          │
                                      │   Three.js + Rapier3D Simulation    │
                                      └──────────────────┬──────────────────┘
                                                         │
                                    ┌────────────────────┴────────────────────┐
                                    ▼                                         ▼
                     ┌─────────────────────────────┐           ┌─────────────────────────────┐
                     │     Playwright Headless     │           │   Telemetry-Driven Audio    │
                     │  Deterministic 60 FPS Step  │           │   48kHz Stereo WAV Synth    │
                     └──────────────┬──────────────┘           └──────────────┬──────────────┘
                                    │ (MJPEG raw pipe)                        │ (WAV PCM)
                                    └────────────────────┬────────────────────┘
                                                         │
                                                         ▼
                                      ┌─────────────────────────────────────┐
                                      │           FFmpeg Pipeline           │
                                      │  CRF 17-18 x264 Muxer + Stream Copy │
                                      └──────────────────┬──────────────────┘
                                                         │
                                                         ▼
                                      ┌─────────────────────────────────────┐
                                      │     Automated YouTube / TikTok      │
                                      │    Upload + Telemetry Analytics     │
                                      └──────────────────┬──────────────────┘
                                                         │
                                                         ▼
                                      ┌─────────────────────────────────────┐
                                      │     Darwinian Evolution Engine      │
                                      │ View Jail Diagnostics & Auto-Mutate │
                                      └─────────────────────────────────────┘
```

---

## 🎮 Video Engines & Archetypes

### 1. Anti-Gravity Physics Engine (Vertical 9:16)
Located in [`src/engine.js`](src/engine.js), driven by [Rapier3D physics](https://rapier.rs/) and Three.js WebGL:
- **`country_flag_royale`**: Funnel elimination races where 16–32 national spheres battle through dynamic obstacle fields.
- **`stair_tumbler_doom`**: Extreme mass physics where an indestructible 100,000 kg obsidian anvil cascades down escalating steps.
- **`industrial_shredder_asmr`**: Dual high-torque voxel crushing gears with dynamic fragment explosion physics.
- **`supercar_mega_race`**: Micro-supercars racing through looping gravity spirals and kinetic speed boosters.
- **`zero_g_containment_ring`**: High-velocity sphere containment with gravitational inversion schedules.

### 2. Oddly Satisfying ASMR Studio (Vertical 9:16)
Located in [`src/satisfying_engine.js`](src/satisfying_engine.js). Cinema4D/Blender aesthetic featuring soft studio lighting, procedural clay/chrome materials, and ASMR harmonic scales:
- **`endless_marble_run`**: Spiral Archimedean screws with precision ball drops into resonating clay chalices.
- **`hydraulic_press_slice`**: Monolithic geometric crushers slicing pastel soft-body cylinders.
- **`spiral_vortex_crush`**: Interlocking dual-spiral counter-rotating rings.
- **`gravity_sand_cascade`**: Thousands of chromatic microspheres cascading down stepped architectural ramps.
- **`kinetic_domino_loop`**: Self-resetting procedural domino chains.
- **Curated Palettes**: `sage_cream`, `terracotta_sand`, `matte_obsidian`, `lavender_chrome`, `desert_clay`, `arctic_frost`.

### 3. Cat TV "Whitewashed Wood Floor" Generator (16:9 4K / 1080p)
Located in [`src/cat_floor_engine.js`](src/cat_floor_engine.js) and [`render_cat_floor.js`](render_cat_floor.js). Modeled directly after the viral Scandinavian whitewashed oak floor Cat TV aesthetic:
- **Camera Rig**: Locked top-down `PerspectiveCamera` (`fov: 35`, pos: `[0, 18, 2.5]` looking at `[0, 0, 0]`) with a 7.9° tilt to expose 3D elevation and drop shadows.
- **Procedural Floor Texture**: 2048×2048 CanvasTexture featuring high-key warm off-white (`#F5F4F2`), 6 horizontal plank seams with shadow grooves (`#DCD9D4`) and bevel highlights, plus low-contrast cathedral grain arches (`rgba(210, 202, 194, 0.35)`).
- **Directional Shadow Rig**: `AmbientLight(1.35)` + `DirectionalLight(0.9)` at `(-4, 15, 3)` with `2048x2048` PCF soft shadows.
- **4 Procedural Actors**:
  1. **Slithering Braided Cord (`StringToy`)**: 45-node Verlet rope chain with crimson red braided weave bump map, pre-bent J-hook tail curl, dynamic Y-lift ($0.05$ to $0.45$) for detached drop shadows, 15-unit sudden yanks, and a 2.3s dead freeze with tip twitch.
  2. **Robotic Bug Toy (`UfoToy`)**: Multi-tiered sky-blue skirt (`#1E88E5`) with 6 pulsing yellow LEDs, chrome collar, upper dome, and a 360° spinning lime-green cat head with pointed ears and eyes.
  3. **Scurrying Mouse (`MouseActor`)**: Teardrop charcoal fur body, pink inner ears that flick, 14 Hz twitching nose, whiskers, and an 8-segment whip tail.
  4. **Dual Beetles (`InsectActor`)**: Glossy obsidian carapaces (`clearcoat: 1.0`), alternating 6-leg tripod gaits (`sin(time * 35)`), and long sweeping antennae ($1.25$ units).
- **Lossless Long-Form Concatenator**: Generates 1-to-4-hour Cat TV videos via FFmpeg stream copy (`-f concat -c copy`) in ~3 seconds.

---

## 🎯 Algorithmic View Jail Escape System

Integrated into [`analytics.js`](analytics.js), [`src/experiment_matrix.js`](src/experiment_matrix.js), [`render_batch.js`](render_batch.js), and [`evolution_engine.js`](evolution_engine.js). Automatically classifies YouTube Shorts performance and mutates video parameters:

| View Jail | View Threshold | Algorithmic Bottleneck | Automated System Escape |
| :--- | :--- | :--- | :--- |
| **0–150 Views** | $< 150$ | **AI Slop / Low-Trust Filter**: Generic mass-produced signals. | Injects human-curated styling, high-contrast neon/clay palettes, and physical collision telemetry. |
| **1K Seed Jail** | $300 - 1,500$ | **Seed Audience Mismatch**: Viewers swipe in 0–2s due to static start. | Boosts initial gravity acceleration ($Y = -16.0$ to $-18.0$) for instant frame-0 velocity; cuts warmup delays. |
| **10K Niche Jail** | $1,500 - 12,000$ | **Insider Niche Boundary**: Fails the "Stranger Test"; hook is too descriptive. | Reframes hooks to Universal High Stakes / Curiosity gaps (*"Can Anything Stop..."*, *"Only 1 Country Survives..."*). |
| **30K Max Security** | $12,000 - 45,000$ | **Micro-Pacing & Outro Leaks**: Viewers swipe during celebration. | **Snap Climax Cut (0.4s / 24 frames)** instead of 3.0s victory lag; constrains duration to 28–32s for $>85\%$ APV. |

---

## 🔊 Tactile Audio Synthesizers

### Short-Form Physics ASMR Synth ([`audio_synth.js`](audio_synth.js))
- Pure Node.js 48 kHz 16-bit stereo PCM WAV synthesizer.
- Harmonic scale quantizing: C Minor Pentatonic, F Major 9th, and D Dorian.
- Procedural sub-bass ground drone, flips/risers, and resonant metallic collision clangs keyed directly to physics contact velocities.

### Cat Floor Tactile Audio Synth ([`src/cat_floor_audio.js`](src/cat_floor_audio.js))
- Equal-power dynamic stereo panning ($-0.9$ to $+0.9$) mapped to actor screen coordinates.
- **String Friction**: Direct Form II bandpass filter (1200 Hz – 4500 Hz) scaled by rope velocity.
- **Robotic Toy**: 280 Hz wheel hum + 1800 Hz gear whine + frequency-modulated electronic spin beeps.
- **Hardwood Claw Clicks**: 5ms micro-transients (4000 Hz – 9500 Hz) at 22–32 taps/sec with wood resonance.
- **Mouse Squeak**: Organic 4.8 kHz bell-curved sine sweep with subtle vibrato.

---

## ⚡ CLI Quickstart & Command Reference

### Installation
```bash
# Clone and install dependencies
npm install

# Install Playwright Chromium binaries
npx playwright install chromium

# Optional: configure credentials for YouTube/TikTok upload & analytics
cp .env.example .env
cp client_secrets.example.json client_secrets.json
cp tiktok_cookies.example.json tiktok_cookies.json
```

### Rendering Commands

```bash
# Render a standard vertical Short (30 seconds)
npm run render:30s

# Render a specific episode by ID
node render_batch.js --id=1 --duration=30

# Render Cat TV 60s Showcase (1080p, 60 FPS)
npm run render:cat

# Quick test render of Cat TV (10 seconds)
npm run render:cat:quick

# Full 4K Cat TV Showcase (3840x2160 @ 60 FPS)
npm run render:cat:4k

# Assemble 2-Hour Long-Form Cat TV Video via lossless stream copy
node render_cat_floor.js --existing=output/cat_tv_whitewashed_floor_1080p_all_60s.mp4 --concat-hours=2

# Render isolated Cat TV actor
node render_cat_floor.js --actor=string --duration=15
```

### Analytics & Evolution Commands

```bash
# View real-time YouTube velocity, "What Sticks" cohorts, and View Jail audits
npm run stats

# Run Darwinian Evolution cycle (diagnoses dominant view jail & breeds next episode)
npm run evolve

# Dry-run evolution cycle without writing to manifest
node evolution_engine.js --dry-run

# Run full autonomous cycle (telemetry -> evolution -> render -> upload)
npm run cycle
```

---

## 🔄 Autonomous Autopilot & Darwinian Evolution

The autonomous pipeline ([`run_cycle.js`](run_cycle.js) & [`autopilot.js`](autopilot.js)) operates in continuous closed loops:

```
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│  YouTube Data & │  ───► │ View Jail Audit │  ───► │ Breed Evolved   │
│ Analytics API   │       │ & Diagnostics   │       │ Episode Config  │
└─────────────────┘       └─────────────────┘       └────────┬────────┘
                                                             │
┌─────────────────┐       ┌─────────────────┐                │
│ Auto-Upload to  │  ◄─── │ Playwright 60fps│  ◄─────────────┘
│ YouTube/TikTok  │       │ Batch Renderer  │
└─────────────────┘       └─────────────────┘
```

1. **Telemetry Ingestion**: Gathers views, likes, comments, watch time, and average percentage viewed per video.
2. **Jail Audit**: Identifies whether uploads are plateauing at 1K, 10K, or 30K views.
3. **Genetic Mutation**: Mutates physics gravity schedules, neon color palettes, camera parameters, and universal curiosity hooks.
4. **Deterministic Render**: Headless Chromium steps 60 frames per second directly into FFmpeg stdin.
5. **Auto Publish**: Muxed MP4s are uploaded via YouTube Data API v3 and TikTok API with automated tags, descriptions, and schedule timestamps.

---

## 📁 Project Structure

```
shorts/
├── src/
│   ├── engine.js               # Anti-Gravity 3D Physics Engine (Three.js + Rapier3D)
│   ├── satisfying_engine.js    # Oddly Satisfying ASMR Engine (Pastel Studio)
│   ├── cat_floor_engine.js     # Whitewashed Wood Floor 4K Cat TV Engine
│   ├── cat_floor_audio.js      # 48kHz Tactile Audio Synthesizer (Friction, Clicks, Whirrs)
│   ├── experiment_matrix.js    # Cohort Analysis Matrix & View Jail Classifier
│   ├── flag_generator.js       # Procedural SVG & Texture Flag Generator
│   ├── hud.js                  # Minimalist 2D Leaderboard & Victory Banner HUD
│   ├── particles.js            # Particle Burst & Collision Spark Systems
│   └── billboard.js            # Dynamic In-Scene 3D Billboard & Sponsor Rig
├── audio_synth.js              # ASMR Pentatonic & Dorian Soundtrack Synthesizer
├── render_batch.js             # Vertical Shorts Headless 60 FPS Batch Renderer
├── render_cat_floor.js         # Cat TV 4K/1080p Renderer with --concat-hours Stream Copy
├── cat_floor.html              # Responsive 16:9 Interactive Player for Cat TV
├── analytics.js                # Live YouTube Telemetry & View Jail Audit Dashboard
├── evolution_engine.js         # Darwinian Autonomous Feedback & Mutation Loop
├── autopilot.js                # Multi-episode Automated Render & Upload Orchestrator
├── run_cycle.js                # One-Click Autonomous Evolution Cycle
├── upload_youtube.js           # YouTube Data API v3 Upload Handler
├── upload_tiktok.js            # TikTok Upload & Session Handler
├── videos_manifest.json        # Main Anti-Gravity Video Manifest
├── satisfying_manifest.json    # Oddly Satisfying ASMR Video Manifest
└── package.json                # Scripts & Dependencies
```

---

## 📜 License

MIT License. Designed and engineered for high-performance procedural physics rendering, autonomous short-form content generation, and algorithmic retention optimization.
