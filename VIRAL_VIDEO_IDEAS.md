# 🎬 Viral Video Blueprint: High-Retention Video Ideas That Break the Algorithm

This document outlines **production-ready, battle-tested video concepts** engineered specifically to escape YouTube's **1K Seed Jail**, **10K Niche Jail**, and **30K "Maximum Security" Pacing Jail**.

Each concept includes:
- **Hook Reframing** (passes the "Stranger Test")
- **Frame-0 Visual Velocity** (beats the 0–2s swipe rate)
- **Micro-Pacing & Transformation Schedule** (sustains mid-video watch time)
- **Climax & Outro Cut Mechanism** (ensures $>85\%$ completion rate or $>100\%$ loop)
- **Ready-to-Use Manifest Config & CLI Command**

---

## 🧠 The 3-Gate Viral Engineering Formula

```
           GATE 1 (0.0s - 1.5s)                     GATE 2 (1.5s - End)                      GATE 3 (Final 0.5s)
     ┌──────────────────────────────┐         ┌──────────────────────────────┐         ┌──────────────────────────────┐
     │   Instant Visual Velocity    │         │      The "Stranger Test"     │         │       Zero-Drag Snap Cut     │
     │  No camera ramp, no warmup;  │  ───►   │  High stakes, open loops, or │  ───►   │  Cut instantly on the win    │
     │  physics explodes at frame 0 │         │  satisfying transformations  │         │  beat; 0.4s climax or loop   │
     └──────────────────────────────┘         └──────────────────────────────┘         └──────────────────────────────┘
            [Escapes 1K Jail]                        [Escapes 10K Jail]                       [Escapes 30K Jail]
```

---

## 🏆 Category A: High-Stakes Physics & Survival Gauntlets (Vertical 9:16)

### Idea 1: "The 100,000 KG Obsidian Anvil vs 100 Speed Bumps of Doom"
- **Engine Archetype:** `stair_tumbler_doom`
- **Estimated Performance Tier:** $100\text{K} - 1\text{M}+$ Views
- **Target Duration:** `28.0s` (tight, intense)
- **Hook Text / On-Screen Text:** `Can ANYTHING stop an anvil at terminal velocity? 🔨💥`
- **Why It Works:**
  - *The Stranger Test:* Even someone with zero physics interest stops to see if an unstoppable heavy object breaks through an obstacle course.
  - *Frame 0 Hook:* Anvil starts already falling at $Y = -18.0\text{ m/s}^2$ with heavy bass impact within 0.3 seconds.
  - *Micro-Pacing:* Every 4 steps, obstacles escalate in density and change neon color (Blue $\to$ Gold $\to$ Red Alert).
  - *Outro:* The moment the anvil disintegrates the final barrier, the video cuts instantly at frame 24 of the explosion.

```json
{
  "id": 201,
  "archetype": "stair_tumbler_doom",
  "title": "Can ANYTHING Stop a 100,000 KG Anvil at Terminal Velocity? 🔨💥 #shorts",
  "hook_text": "Can ANYTHING stop an anvil at terminal velocity? 🔨💥",
  "gravity_schedule": [{ "time": 0, "x": 0, "y": -18.0, "z": 5.2 }],
  "color_palette": {
    "bg_hex": "#06040A",
    "primary_neon": "#ff0055",
    "secondary_neon": "#ffd700",
    "obstacle_hex": "#1e293b",
    "bloom_strength": 0.70
  },
  "audio_scale": [110.0, 146.83, 164.81, 220.0, 293.66],
  "settings": { "camera_fov": 52, "camera_z": 20, "elimination_on_fall": false }
}
```
**Render Command:**
```bash
node render_batch.js --id=201 --duration=28 --climax-frames=24
```

---

### Idea 2: "Only 1 Country Survives the 100,000-Ton Golden Funnel"
- **Engine Archetype:** `country_flag_royale`
- **Estimated Performance Tier:** $250\text{K} - 2\text{M}+$ Views
- **Target Duration:** `36.0s`
- **Hook Text / On-Screen Text:** `Only 1 country survives the 100,000-Ton Funnel... 🌍💥 (99% Eliminated)`
- **Why It Works:**
  - *Tribal Identity + Survival Stakes:* Viewers instantly search for their own country flag and root for it.
  - *Visual Escalation:* 32 spheres drop into 3 cascading bottleneck rings. Elimination rate increases exponentially.
  - *Comment Bait:* "Did your country make top 3?" fuels comment velocity (crucial for YouTube's virality signal).
  - *Outro:* 0.4s snap celebration on the winning flag ball passing through the final golden gate.

```json
{
  "id": 202,
  "archetype": "country_flag_royale",
  "title": "Only 1 Country Survives the 100,000-Ton Crusher... 🌍💥 #shorts",
  "hook_text": "Only 1 Country Survives... 🌍💥 (99% Fail)",
  "gravity_schedule": [{ "time": 0, "x": 0, "y": -14.5, "z": 0 }],
  "color_palette": {
    "bg_hex": "#030712",
    "primary_neon": "#ffd700",
    "secondary_neon": "#00f3ff",
    "obstacle_hex": "#111827",
    "bloom_strength": 0.65
  },
  "audio_scale": [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  "settings": { "camera_fov": 50, "camera_z": 22, "elimination_on_fall": true }
}
```
**Render Command:**
```bash
node render_batch.js --id=202 --duration=36 --climax-frames=24
```

---

### Idea 3: "What Happens When 10,000 Dominoes Hit an Industrial Shredder?"
- **Engine Archetype:** `industrial_shredder_asmr`
- **Estimated Performance Tier:** $150\text{K} - 800\text{K}$ Views
- **Target Duration:** `30.0s`
- **Hook Text / On-Screen Text:** `What happens when 10,000 dominoes hit a titanium shredder? 💥🧱`
- **Why It Works:**
  - *Curiosity Gap + ASMR Destruction:* Viewers cannot look away from dynamic voxel disintegration.
  - *Audio Pacing:* Low rumbling motor hum synchronized with crisp high-frequency glass/clay crunch transients.

```json
{
  "id": 203,
  "archetype": "industrial_shredder_asmr",
  "title": "What Happens When 10,000 Dominoes Hit an Industrial Shredder? 💥🧱 #shorts",
  "hook_text": "10,000 Dominoes vs 1,000-Ton Shredder 💥🧱",
  "gravity_schedule": [{ "time": 0, "x": 0, "y": -14.0, "z": 0 }],
  "color_palette": {
    "bg_hex": "#050814",
    "primary_neon": "#00ff88",
    "secondary_neon": "#ff0055",
    "obstacle_hex": "#1e293b",
    "bloom_strength": 0.60
  },
  "audio_scale": [130.81, 164.81, 196.0, 246.94, 261.63],
  "settings": { "camera_fov": 46, "camera_z": 18, "elimination_on_fall": false }
}
```
**Render Command:**
```bash
node render_batch.js --id=203 --duration=30 --climax-frames=24
```

---

## 🎨 Category B: Oddly Satisfying ASMR Loops (Vertical 9:16)

### Idea 4: "The Infinite Pastel Marble Vortex (100% Completion Loop)"
- **Engine Archetype:** `endless_marble_run` (in [`src/satisfying_engine.js`](src/satisfying_engine.js))
- **Palette:** `sage_cream` (matte sage clay, brushed champagne bronze, off-white studio)
- **Target Duration:** `24.0s` (infinite seamless loop)
- **Hook Text:** `Only 1% of simulations line up this cleanly... 🧘‍♂️✨`
- **Why It Works:**
  - *Infinite Loop Metric:* The final marble drops into the funnel which seamlessly matches the position of the first marble at frame 0. Viewers watch through twice, yielding $>115\%$ Average Percentage Viewed.
  - *Tactile Audio:* Curated F Major 9th pentatonic chime tuning (`174.6 Hz` to `1318.5 Hz`) that triggers ASMR relaxation.

```json
{
  "id": 101,
  "archetype": "endless_marble_run",
  "palette": "sage_cream",
  "title": "Only 1% of Simulations Line Up This Cleanly... 🧘‍♂️✨ (Pure ASMR) #shorts",
  "hook_text": "Only 1% line up this cleanly... ✨",
  "audio_scale": "f_major_9th",
  "duration": 24.0
}
```
**Render Command:**
```bash
node render_batch.js --id=101 --manifest=satisfying_manifest.json --duration=24
```

---

### Idea 5: "Hydraulic Press: 99.9% Pure Matte Clay Slicing"
- **Engine Archetype:** `hydraulic_press_slice`
- **Palette:** `terracotta_sand` (warm terracotta, gold bronze, sand glass)
- **Target Duration:** `28.0s`
- **Hook Text:** `Wait for the geometric split at the bottom... 📐🧱`
- **Why It Works:**
  - *Delayed Payoff / Open Loop:* Telling the viewer to "wait for the split at the bottom" keeps retention flat across the entire middle section.

```json
{
  "id": 106,
  "archetype": "hydraulic_press_slice",
  "palette": "terracotta_sand",
  "title": "Wait For The Geometric Split at The Bottom... 📐🧱 (Oddly Satisfying) #shorts",
  "hook_text": "Wait for the geometric split... 📐🧱",
  "audio_scale": "d_dorian",
  "duration": 28.0
}
```
**Render Command:**
```bash
node render_batch.js --id=106 --manifest=satisfying_manifest.json --duration=28
```

---

## 🐱 Category C: Cat TV "Whitewashed Wood Floor" (16:9 4K & Long-Form)

> Cat TV videos run in **16:9 4K 60 FPS** and monetize on YouTube through high watch-time (10–45 minutes average per cat owner) and repeat background streaming.

### Idea 6: "The Slithering Crimson Shoelace: 2-Second Dead Freeze"
- **Engine Module:** [`src/cat_floor_engine.js`](src/cat_floor_engine.js) (`StringToy`)
- **Format:** 16:9 4K 60 FPS
- **Duration:** 15.0s showcase or 2-Hour Loop
- **Hook / Visual Mechanic:**
  - Red braided cord slithers in S-curves across white oak planks.
  - Sudden 15-unit high-speed yank lifts mid-segments along Y ($0.05$ to $0.45$), casting a detached soft shadow.
  - **The Dead Freeze:** Head stops dead for 2.3 seconds while only the curled J-hook tail twitches at 12 Hz. Cats lock pupils and pounce.
- **Audio:** 1200 Hz – 4500 Hz bandpass friction noise mapped to velocity + equal-power stereo panning.

**Render Commands:**
```bash
# 1. Render pristine 60-second base showcase
node render_cat_floor.js --actor=string --duration=60

# 2. Assemble 2-Hour 4K Cat TV stream copy
node render_cat_floor.js --existing=output/cat_tv_whitewashed_floor_1080p_string_60s.mp4 --concat-hours=2
```

---

### Idea 7: "The Scurrying Charcoal Mouse with 14 Hz Nose Twitch"
- **Engine Module:** [`src/cat_floor_engine.js`](src/cat_floor_engine.js) (`MouseActor`)
- **Format:** 16:9 4K 60 FPS
- **Hook / Visual Mechanic:**
  - Charcoal grey mouse with pink inner ears dashes 6 units from edge, freezes dead in the plank center for 2.4s.
  - Nose twitches at 14 Hz (`Math.sin(time * 88)`), ears flick nervously, whiskers vibrate.
  - Sudden dart across plank seams and maximum sprint exit with whipping 8-segment tail.
- **Audio:** Rapid 22 taps/sec hardwood claw transients (4000 Hz – 9500 Hz) + organic 4.8 kHz squeak during freeze.

**Render Command:**
```bash
node render_cat_floor.js --actor=mouse --duration=60
```

---

### Idea 8: "The 4-Hour Ambient Cat Entertainment Station (Full 4-Actor Rotation)"
- **Engine Module:** [`render_cat_floor.js`](render_cat_floor.js)
- **Format:** 16:9 4K 60 FPS
- **Title for YouTube:** `Cat TV 4K 60FPS 🐱 String, Mouse, UFO & Bugs on Wood Floor (4 HOURS Pure Entertainment)`
- **Rotation Structure (repeating every 60 seconds):**
  - `0:00 - 0:15`: Slithering Braided String (Figure-8s, Yanks & Dead Freeze)
  - `0:15 - 0:30`: Robotic Bug UFO (Saucer glide, 360° cat head spins & chirps)
  - `0:30 - 0:45`: Scurrying Mouse (14 Hz nose twitch & hardwood claw sprints)
  - `0:45 - 1:00`: Dual Beetles (Wall-hugging scurries, tripod gait & grooming pause)
- **Why It Explodes on YouTube:** Cat owners leave this playing on TV screens for hours while at work. High audience retention time signals authority to YouTube's search and suggested video algorithms.

**Render Commands:**
```bash
# Step 1: Render the 60s 4K Master Showcase
node render_cat_floor.js --resolution=4k --duration=60

# Step 2: Instant 4-Hour Stream Copy Assembly (Takes ~10 seconds)
node render_cat_floor.js --existing=output/cat_tv_whitewashed_floor_4K_all_60s.mp4 --concat-hours=4
```

---

## 📈 Summary Comparison Matrix

| Concept | Aspect Ratio | Target Length | Core Retention Trigger | Escape Route Target |
| :--- | :--- | :--- | :--- | :--- |
| **Anvil vs 100 Speed Bumps** | 9:16 Vertical | 28.0s | Unstoppable heavy mass vs cascading obstacles | 1K + 10K + 30K |
| **Country Flag Funnel Royale** | 9:16 Vertical | 36.0s | Tribal rooting interest + comments | 10K Niche Escape |
| **Dominoes vs Shredder** | 9:16 Vertical | 30.0s | Hypnotic voxel destruction ASMR | 1K Seed Escape |
| **Pastel Marble Spiral** | 9:16 Vertical | 24.0s | Infinite seamless loop ($>100\%$ APV) | 30K Pacing Escape |
| **Cat TV 4-Actor Rotation** | 16:9 4K | 1h - 4h | Real-world feline optical tracking & claw clicks | Long-Form Search/Suggest |

---

## 🚀 How to Add New Ideas to the Auto-Evolution System

To queue any of these ideas for autonomous rendering and evolution:
1. Append the config object into [`videos_manifest.json`](videos_manifest.json) or [`satisfying_manifest.json`](satisfying_manifest.json).
2. Run `npm run autopilot -- --count=1 --id=<YOUR_ID>` to render and upload automatically.
3. Check retention diagnostic rankings anytime via `npm run stats`.
