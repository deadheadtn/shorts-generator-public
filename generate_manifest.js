import fs from 'node:fs';

const scales = {
  cMinorPentatonic: [261.63, 311.13, 349.23, 392.00, 466.16, 523.25, 622.25, 698.46],
  cyberpunkSynth: [220.00, 277.18, 329.63, 440.00, 554.37, 659.25, 880.00, 1108.73],
  kalimbaAsmr: [329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00],
  futureLydian: [293.66, 329.63, 369.99, 415.30, 440.00, 493.88, 587.33, 659.25],
  hirajoshi: [220.00, 246.94, 261.63, 329.63, 349.23, 440.00, 493.88, 523.25],
  chiptuneMajor: [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51]
};

const archetypes = [
  {
    key: "gravity_inverter_tower",
    name: "The Gravity Inverter Tower",
    hooks: [
      "Gravity flips every 7 seconds — Pick your survivor 🔴🔵🟢🟡",
      "UP IS DOWN! Gravity reverses every 5s — Who escapes first? 🚀💥",
      "Reverse Gravity Ascender — Red laser sweeps push you back! ⚡🚨",
      "Heavy vs Bouncy: 100x Gravity Inversion Test 🏋️‍♂️🎈",
      "Ceiling Portal Escape: Sudden flip at 60s! 🌀⏳"
    ],
    palettes: [
      { bg_hex: "#04040a", primary_neon: "#00f0ff", secondary_neon: "#ff0055", obstacle_hex: "#111827", grid_hex: "#00ffff22", bloom_strength: 0.55 },
      { bg_hex: "#030010", primary_neon: "#9d4edd", secondary_neon: "#ff0080", obstacle_hex: "#111827", grid_hex: "#ff008022", bloom_strength: 0.55 },
      { bg_hex: "#08080c", primary_neon: "#ff5e00", secondary_neon: "#00e5ff", obstacle_hex: "#111827", grid_hex: "#ff5e0022", bloom_strength: 0.55 },
      { bg_hex: "#020a14", primary_neon: "#00ff88", secondary_neon: "#0066ff", obstacle_hex: "#111827", grid_hex: "#00ff8822", bloom_strength: 0.55 },
      { bg_hex: "#0a000a", primary_neon: "#ff00aa", secondary_neon: "#ffff00", obstacle_hex: "#111827", grid_hex: "#ff00aa22", bloom_strength: 0.55 }
    ],
    audio: [scales.cMinorPentatonic, scales.cyberpunkSynth, scales.futureLydian, scales.kalimbaAsmr, scales.hirajoshi]
  },
  {
    key: "zero_g_containment_ring",
    name: "Zero-G Shrinking Containment Ring",
    hooks: [
      "Zero-G Ring shrinks every 10s — Each bounce adds +8% SPEED! ⚡🔴",
      "Last ball inside the ring wins $10,000! 💰⚽",
      "Hyperspeed Geodesic Ring: 100+ MPH chaos in Zero Gravity! 🌪️💥",
      "Anti-Gravity Pulse: Escaping the spinning death gap 🛑🌀",
      "Can 16 balls survive the Shrinking Neon Cage? 😱🔥"
    ],
    palettes: [
      { bg_hex: "#02050f", primary_neon: "#00e1ff", secondary_neon: "#0044ff", obstacle_hex: "#111827", grid_hex: "#00e1ff22", bloom_strength: 0.55 },
      { bg_hex: "#060608", primary_neon: "#ffd700", secondary_neon: "#ff3b30", obstacle_hex: "#111827", grid_hex: "#ffd70022", bloom_strength: 0.55 },
      { bg_hex: "#0a0314", primary_neon: "#ff007f", secondary_neon: "#7928ca", obstacle_hex: "#111827", grid_hex: "#ff007f22", bloom_strength: 0.55 },
      { bg_hex: "#020c06", primary_neon: "#39ff14", secondary_neon: "#00ffcc", obstacle_hex: "#111827", grid_hex: "#39ff1422", bloom_strength: 0.55 },
      { bg_hex: "#050312", primary_neon: "#a855f7", secondary_neon: "#ec4899", obstacle_hex: "#111827", grid_hex: "#a855f722", bloom_strength: 0.55 }
    ],
    audio: [scales.cyberpunkSynth, scales.chiptuneMajor, scales.futureLydian, scales.cMinorPentatonic, scales.kalimbaAsmr]
  },
  {
    key: "singularity_orbit",
    name: "The Singularity Orbit",
    hooks: [
      "Last sphere sucked into the singularity wins $1,000 🕳️🏆",
      "Black Hole vs 10 Bouncy Orbs — Watch the event horizon! 🌌⚠️",
      "Magnetic Singularity: Repulsor Bumpers trigger crazy ricochets! ⚡🛸",
      "The Gravitational Core is accelerating! Who escapes orbit? ☄️🌀",
      "Impossible Black Hole Slingshot: 1 in 1,000 Survival Rate 🎯✨"
    ],
    palettes: [
      { bg_hex: "#020206", primary_neon: "#9d4edd", secondary_neon: "#e0aaff", obstacle_hex: "#111827", grid_hex: "#9d4edd22", bloom_strength: 0.55 },
      { bg_hex: "#040004", primary_neon: "#ff0055", secondary_neon: "#ff7700", obstacle_hex: "#111827", grid_hex: "#ff005522", bloom_strength: 0.55 },
      { bg_hex: "#00050e", primary_neon: "#00b4d8", secondary_neon: "#90e0ef", obstacle_hex: "#111827", grid_hex: "#00b4d822", bloom_strength: 0.55 },
      { bg_hex: "#080100", primary_neon: "#ff3c00", secondary_neon: "#ffb703", obstacle_hex: "#111827", grid_hex: "#ff3c0022", bloom_strength: 0.55 },
      { bg_hex: "#000806", primary_neon: "#06d6a0", secondary_neon: "#118ab2", obstacle_hex: "#111827", grid_hex: "#06d6a022", bloom_strength: 0.55 }
    ],
    audio: [scales.hirajoshi, scales.cMinorPentatonic, scales.cyberpunkSynth, scales.futureLydian, scales.kalimbaAsmr]
  },
  {
    key: "anti_gravity_pinball",
    name: "Anti-Gravity Pinball Gauntlet",
    hooks: [
      "Balls fall UPWARD! Green pegs DUPLICATE, Red pegs VAPORIZE 🟢🔴",
      "Anti-Gravity Pachinko: 1 Ball becomes 50 Balls?! 🎰🤯",
      "Negative-G Pinball Gauntlet: Can ANY ball reach the jackpot? 💎🚀",
      "Magnetic Repulsor Chaos: 1,000,000 Points or Vaporization ⚡🕹️",
      "The Red Laser Maze: Reverse Gravity Multiplier Test 💥🧪"
    ],
    palettes: [
      { bg_hex: "#02040b", primary_neon: "#22c55e", secondary_neon: "#ef4444", obstacle_hex: "#111827", grid_hex: "#22c55e22", bloom_strength: 0.55 },
      { bg_hex: "#070111", primary_neon: "#facc15", secondary_neon: "#c084fc", obstacle_hex: "#111827", grid_hex: "#facc1522", bloom_strength: 0.55 },
      { bg_hex: "#010a04", primary_neon: "#00ff66", secondary_neon: "#00ccff", obstacle_hex: "#111827", grid_hex: "#00ff6622", bloom_strength: 0.55 },
      { bg_hex: "#0b0301", primary_neon: "#fb923c", secondary_neon: "#38bdf8", obstacle_hex: "#111827", grid_hex: "#fb923c22", bloom_strength: 0.55 },
      { bg_hex: "#08000c", primary_neon: "#f43f5e", secondary_neon: "#e2e8f0", obstacle_hex: "#111827", grid_hex: "#f43f5e22", bloom_strength: 0.55 }
    ],
    audio: [scales.chiptuneMajor, scales.cyberpunkSynth, scales.cMinorPentatonic, scales.kalimbaAsmr, scales.futureLydian]
  },
  {
    key: "dual_hemisphere_war",
    name: "Dual-Hemisphere Gravity War",
    hooks: [
      "Top Gravity vs Bottom Gravity: The Zero-G Fault Line War ⚔️⬆️⬇️",
      "Oscillating between two gravities while crushers close in! 🗜️😱",
      "The 0G Equator: One push sends you to the crushing ceiling! 🧊🔥",
      "Dual-Gravity Ping Pong: Endless oscillation or crushing doom? 🏓💥",
      "Crushers Narrow Arena every 8s — Who survives the midline? ⏳💀"
    ],
    palettes: [
      { bg_hex: "#02040e", primary_neon: "#38bdf8", secondary_neon: "#fb923c", obstacle_hex: "#111827", grid_hex: "#38bdf822", bloom_strength: 0.55 },
      { bg_hex: "#060601", primary_neon: "#eab308", secondary_neon: "#ef4444", obstacle_hex: "#111827", grid_hex: "#eab30822", bloom_strength: 0.55 },
      { bg_hex: "#010e1a", primary_neon: "#2ec4b6", secondary_neon: "#e71d36", obstacle_hex: "#111827", grid_hex: "#2ec4b622", bloom_strength: 0.55 },
      { bg_hex: "#0a000e", primary_neon: "#84cc16", secondary_neon: "#d946ef", obstacle_hex: "#111827", grid_hex: "#84cc1622", bloom_strength: 0.55 },
      { bg_hex: "#030303", primary_neon: "#f8fafc", secondary_neon: "#dc2626", obstacle_hex: "#111827", grid_hex: "#ffffff22", bloom_strength: 0.55 }
    ],
    audio: [scales.cMinorPentatonic, scales.futureLydian, scales.cyberpunkSynth, scales.hirajoshi, scales.kalimbaAsmr]
  },
  {
    key: "levitating_bridge",
    name: "Levitating Glass Bridge Survival",
    hooks: [
      "Anti-Gravity Glass Bridge: 50% of tiles SHATTER on impact! 🌉💥",
      "Squid Physics in Zero-G: Falling means reverse vortex launch! 🌀🚀",
      "Stepping on fake tiles triggers Anti-Gravity Ejection! ⚡🪂",
      "The Glass Hop: Last survivor across the floating bridge wins 🏆👟",
      "Ultimate Glass Bridge: 16 Balls, 20 Rows, Only 1 Winner! 👑🤯"
    ],
    palettes: [
      { bg_hex: "#02040a", primary_neon: "#ec4899", secondary_neon: "#10b981", obstacle_hex: "#111827", grid_hex: "#ec489922", bloom_strength: 0.55 },
      { bg_hex: "#010a0e", primary_neon: "#06b6d4", secondary_neon: "#f59e0b", obstacle_hex: "#111827", grid_hex: "#06b6d422", bloom_strength: 0.55 },
      { bg_hex: "#05010c", primary_neon: "#8b5cf6", secondary_neon: "#06d6a0", obstacle_hex: "#111827", grid_hex: "#8b5cf622", bloom_strength: 0.55 },
      { bg_hex: "#0a030d", primary_neon: "#ff007f", secondary_neon: "#38bdf8", obstacle_hex: "#111827", grid_hex: "#ff007f22", bloom_strength: 0.55 },
      { bg_hex: "#03060b", primary_neon: "#eab308", secondary_neon: "#3b82f6", obstacle_hex: "#111827", grid_hex: "#eab30822", bloom_strength: 0.55 }
    ],
    audio: [scales.kalimbaAsmr, scales.cMinorPentatonic, scales.chiptuneMajor, scales.cyberpunkSynth, scales.futureLydian]
  }
];

const sponsors = [
  "SPONSOR: CYBERPUNK 2088 // QUANTUM CORE",
  "POWERED BY RAPIER3D // NEXT-GEN PHYSICS",
  "SPONSOR: HYPERDRIVE ENERGY // 100% FOCUS",
  "NEON LABS // ZERO GRAVITY RESEARCH",
  "SPONSOR: KINETIC SHIFT // VERTICAL GAINZ",
  "VELOCITY TECH // INFINITE MOMENTUM"
];

function generateGravitySchedule(archetypeKey, seed) {
  const schedule = [];
  if (archetypeKey === "gravity_inverter_tower") {
    const intervals = [0, 7, 14, 21, 28, 35, 42, 49, 56, 60];
    let upward = false;
    intervals.forEach(t => {
      schedule.push({
        time: t,
        x: 0,
        y: upward ? 14.5 : -9.8,
        z: 0
      });
      upward = !upward;
    });
  } else if (archetypeKey === "zero_g_containment_ring") {
    schedule.push({ time: 0, x: 0, y: 0, z: 0 });
    // First pulse at 6s, then every 10s
    for (let t = 6; t <= 60; t += 10) {
      schedule.push({ time: t, x: 14.0, y: 0, z: 0 });
      schedule.push({ time: t + 1.2, x: 0, y: 0, z: 0 });
    }
  } else if (archetypeKey === "singularity_orbit") {
    schedule.push({ time: 0, x: 0, y: 0, z: 0 });
    // First solar flare pulse at 6s
    for (let t = 6; t <= 60; t += 10) {
      schedule.push({ time: t, x: Math.sin(t) * 5.0, y: Math.cos(t) * 5.0, z: 0 });
      schedule.push({ time: t + 1.5, x: 0, y: 0, z: 0 });
    }
  } else if (archetypeKey === "anti_gravity_pinball") {
    schedule.push({ time: 0, x: 0, y: 11.5, z: 0 });
    // First lateral wind reversal at 6s
    for (let t = 6; t <= 60; t += 8) {
      const lateral = (t % 16 === 6 ? 6.5 : -6.5);
      schedule.push({ time: t, x: lateral, y: 13.0, z: 0 });
      schedule.push({ time: t + 2, x: 0, y: 11.5, z: 0 });
    }
  } else if (archetypeKey === "dual_hemisphere_war") {
    schedule.push({ time: 0, x: 0, y: 0, z: 0 });
    // First lateral earthquake pulse at 6s
    for (let t = 6; t <= 60; t += 10) {
      schedule.push({ time: t, x: Math.sin(t) * 7.5, y: 0, z: 0 });
      schedule.push({ time: t + 1.5, x: 0, y: 0, z: 0 });
    }
  } else if (archetypeKey === "levitating_bridge") {
    schedule.push({ time: 0, x: 0, y: -12.0, z: 0 });
    // First low-G float at 6s
    for (let t = 6; t <= 60; t += 10) {
      schedule.push({ time: t, x: 0, y: -2.0, z: 0 });
      schedule.push({ time: t + 2.5, x: 0, y: -14.0, z: 0 });
    }
  }
  return schedule;
}

function generateContenders(archetypeKey, count, palette) {
  const baseNames = [
    "RED BLAZE", "CYAN PULSE", "ACID GREEN", "GOLD SUN",
    "PURPLE NOVA", "ORANGE MAGMA", "ICE WHITE", "COBALT",
    "HOT PINK", "EMERALD", "OBSIDIAN", "TITANIUM",
    "QUANTUM", "VORTEX", "NEUTRON", "STEALTH"
  ];
  const colors = [
    "#ff0055", "#00f0ff", "#39ff14", "#ffe600",
    "#bd00ff", "#ff6600", "#ffffff", "#0066ff",
    "#ff00aa", "#00ff88", "#444455", "#a0aec0",
    "#e2e8f0", "#7928ca", "#06d6a0", "#f43f5e"
  ];

  const contenders = [];
  const spacing = 1.0;
  const startX = -((count - 1) * spacing) / 2;

  for (let i = 0; i < count; i++) {
    let spawn = [startX + i * spacing, -12, 0];
    if (archetypeKey === "zero_g_containment_ring" || archetypeKey === "singularity_orbit") {
      const angle = (i / count) * Math.PI * 2;
      const r = archetypeKey === "zero_g_containment_ring" ? 4.5 : 7.0;
      spawn = [Math.cos(angle) * r, Math.sin(angle) * r, 0];
    } else if (archetypeKey === "anti_gravity_pinball") {
      spawn = [startX + i * spacing, -14, 0];
    } else if (archetypeKey === "dual_hemisphere_war") {
      const y = (i % 2 === 0 ? 6.0 : -6.0);
      spawn = [startX + (i / 2) * spacing, y, 0];
    } else if (archetypeKey === "levitating_bridge") {
      spawn = [startX + i * spacing, 14, 0];
    }

    contenders.push({
      id: `c_${i + 1}`,
      name: baseNames[i % baseNames.length],
      color: colors[i % colors.length],
      radius: 0.52 + (i % 3) * 0.05,
      restitution: 0.88 + (i % 4) * 0.08,
      mass: 0.9 + (i % 3) * 0.4,
      spawnPos: spawn
    });
  }
  return contenders;
}

const manifest = [];
let videoId = 1;

for (let aIdx = 0; aIdx < archetypes.length; aIdx++) {
  const arch = archetypes[aIdx];
  for (let v = 0; v < 5; v++) {
    const id = videoId++;
    const contenderCounts = [4, 6, 8, 10, 12, 16];
    const contenderCount = (arch.key === "gravity_inverter_tower" && v === 0) ? 4 :
                           (arch.key === "zero_g_containment_ring" && v === 4) ? 16 :
                           (arch.key === "singularity_orbit" && v === 0) ? 12 :
                           contenderCounts[(id + v) % contenderCounts.length];

    const palette = arch.palettes[v];
    const item = {
      id: id,
      title: `${arch.name} - Episode ${v + 1}`,
      archetype: arch.key,
      hook_text: arch.hooks[v],
      gravity_schedule: generateGravitySchedule(arch.key, id),
      color_palette: palette,
      contenders: generateContenders(arch.key, contenderCount, palette),
      audio_scale: arch.audio[v],
      billboard_slot: sponsors[(id + v) % sponsors.length],
      settings: {
        camera_fov: 48,
        camera_z: 22.0,
        sub_riser_lead_sec: 1.5,
        speed_boost_factor: arch.key === "zero_g_containment_ring" ? 1.08 : 1.0,
        elimination_on_fall: true,
        sponsor_popups: [25, 50]
      }
    };
    manifest.push(item);
  }
}

// The live manifest holds entries appended by autopilot/evolution that this generator knows nothing about.
if (fs.existsSync('videos_manifest.json') && !process.argv.includes('--force')) {
  console.error('videos_manifest.json already exists. Re-run with --force to overwrite it (this discards every entry added since generation).');
  process.exit(1);
}
fs.writeFileSync('videos_manifest.json', JSON.stringify(manifest, null, 2));
console.log(`Successfully generated updated videos_manifest.json with ${manifest.length} videos.`);
