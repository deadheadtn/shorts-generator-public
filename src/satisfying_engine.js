import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ============================================================================
// CURATED PASTEL STUDIO PALETTES (Cinema4D / Blender Satisfying Aesthetic)
// ============================================================================
export const PALETTES = {
  sage_cream: {
    bg: 0xECECE4,
    primaryClay: 0x8FA88F,
    secondaryClay: 0x597559,
    accentMetal: 0xE4C796, // Brushed champagne / rose gold
    metalRoughness: 0.20,
    metalMetalness: 0.85,
    glass: 0xF2F5EE,
    tubeFill: [0x8FA88F, 0xE4C796, 0x597559, 0xC49F82],
    hudText: '#2e3d2e',
    hudBar: '#8FA88F',
    hudBg: 'rgba(236, 236, 228, 0.82)',
    hudBorder: 'rgba(143, 168, 143, 0.4)'
  },
  terracotta_sand: {
    bg: 0xF4EFE6,
    primaryClay: 0xD47758,
    secondaryClay: 0xA85338,
    accentMetal: 0xDFB87A, // Brushed warm bronze
    metalRoughness: 0.22,
    metalMetalness: 0.88,
    glass: 0xFAF5EE,
    tubeFill: [0xD47758, 0xDFB87A, 0xA85338, 0x7E8D75],
    hudText: '#4d2d22',
    hudBar: '#D47758',
    hudBg: 'rgba(244, 239, 230, 0.82)',
    hudBorder: 'rgba(212, 119, 88, 0.4)'
  },
  lavender_gold: {
    bg: 0xEAE6F0,
    primaryClay: 0x9C8FB8,
    secondaryClay: 0x68598E,
    accentMetal: 0xF2C76A, // Brushed royal gold
    metalRoughness: 0.18,
    metalMetalness: 0.86,
    glass: 0xF6F3FA,
    tubeFill: [0x9C8FB8, 0xF2C76A, 0x68598E, 0x8FA89B],
    hudText: '#342945',
    hudBar: '#9C8FB8',
    hudBg: 'rgba(234, 230, 240, 0.82)',
    hudBorder: 'rgba(156, 143, 184, 0.4)'
  },
  obsidian_chrome: {
    bg: 0x16171A,
    primaryClay: 0x2A2C34,
    secondaryClay: 0x444957,
    accentMetal: 0xDCE2EB, // Polished liquid chrome
    metalRoughness: 0.08,
    metalMetalness: 0.96,
    glass: 0x6C7480,
    tubeFill: [0x3B4252, 0xDCE2EB, 0x5E81AC, 0x88C0D0],
    hudText: '#E6ECF5',
    hudBar: '#88C0D0',
    hudBg: 'rgba(22, 23, 26, 0.82)',
    hudBorder: 'rgba(136, 192, 208, 0.35)'
  },
  nordic_ice: {
    bg: 0xF0F4F8,
    primaryClay: 0x9BB7D4,
    secondaryClay: 0x4A6D8C,
    accentMetal: 0xD8E0E8, // Brushed platinum
    metalRoughness: 0.18,
    metalMetalness: 0.82,
    glass: 0xF5F9FD,
    tubeFill: [0x9BB7D4, 0xD8E0E8, 0x4A6D8C, 0xA8C3B5],
    hudText: '#233444',
    hudBar: '#9BB7D4',
    hudBg: 'rgba(240, 244, 248, 0.82)',
    hudBorder: 'rgba(155, 183, 212, 0.4)'
  }
};

// ASMR Harmonic Musical Scales
const SCALES = {
  f_major_9th: [174.61, 196.00, 220.00, 261.63, 329.63, 349.23, 392.00, 440.00, 523.25, 659.25, 698.46, 783.99, 880.00, 1046.50, 1318.51],
  d_dorian: [146.83, 164.81, 174.61, 196.00, 220.00, 246.94, 261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25, 587.33, 659.25]
};

// Global Engine State
let scene, camera, renderer, pmremGenerator;
let currentArchetypeRig = null;
let currentConfig = null;
let currentPalette = null;
let collisionEvents = [];

let outputCanvas, outputCtx;
let hudCanvas, hudCtx;
let currentHudState = { percent: 0, text: '0.0%' };

window.collisionEvents = collisionEvents;
window.__SCENE_READY__ = false;

// ============================================================================
// MATERIAL FACTORY
// ============================================================================
function createStudioMaterials(palette) {
  const matteClay = new THREE.MeshPhysicalMaterial({
    color: palette.primaryClay,
    roughness: 0.32,
    metalness: 0.0,
    clearcoat: 0.28,
    clearcoatRoughness: 0.18,
    reflectivity: 0.50
  });

  const secondaryClay = new THREE.MeshPhysicalMaterial({
    color: palette.secondaryClay,
    roughness: 0.35,
    metalness: 0.0,
    clearcoat: 0.22,
    clearcoatRoughness: 0.22
  });

  const brushedMetal = new THREE.MeshPhysicalMaterial({
    color: palette.accentMetal,
    roughness: palette.metalRoughness || 0.18,
    metalness: palette.metalMetalness || 0.88,
    clearcoat: 0.35,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.5
  });

  const frostedGlass = new THREE.MeshPhysicalMaterial({
    color: palette.glass,
    transmission: 0.92,
    roughness: 0.12,
    ior: 1.5,
    thickness: 1.1,
    attenuationDistance: 2.2,
    attenuationColor: new THREE.Color(palette.glass),
    specularIntensity: 1.0,
    envMapIntensity: 1.4
  });

  return { matteClay, secondaryClay, brushedMetal, frostedGlass };
}

// ============================================================================
// SEAMLESS CYCLORAMA & 3-POINT SOFTBOX LIGHTING
// ============================================================================
function setupStudioLighting(scene, palette) {
  // 1. Continuous Seamless Parametric Studio Cyclorama
  const coveWidth = 36;
  const coveDepth = 28;
  const segmentsX = 40;
  const segmentsZ = 40;

  const coveGeo = new THREE.PlaneGeometry(coveWidth, coveDepth, segmentsX, segmentsZ);
  coveGeo.rotateX(-Math.PI * 0.5);

  const pos = coveGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    let y = -5.8; // Base floor height
    if (z < 0) {
      // Smooth fillet curve transitioning to vertical wall
      const prog = Math.min(1.0, -z / 9.0);
      y = -5.8 + Math.pow(prog, 2.2) * 22.0;
    }
    pos.setY(i, y);
  }
  coveGeo.computeVertexNormals();

  const coveMat = new THREE.MeshStandardMaterial({
    color: palette.bg,
    roughness: 0.62,
    metalness: 0.01,
    side: THREE.DoubleSide
  });

  const cyclorama = new THREE.Mesh(coveGeo, coveMat);
  cyclorama.position.set(0, 0, 0);
  cyclorama.receiveShadow = true;
  scene.add(cyclorama);

  // 2. 3-Point Warm Softbox Lighting
  // Key Light (Warm softbox with high-resolution PCFShadowMap & normalBias acne mitigation)
  const keyLight = new THREE.DirectionalLight(0xFFF7EC, 2.4);
  keyLight.position.set(7, 16, 11);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 45;
  keyLight.shadow.camera.left = -11;
  keyLight.shadow.camera.right = 11;
  keyLight.shadow.camera.top = 16;
  keyLight.shadow.camera.bottom = -11;
  keyLight.shadow.bias = -0.0001;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 2.5;
  scene.add(keyLight);

  // Fill Light (Soft cool ambient fill)
  const fillLight = new THREE.DirectionalLight(0xEAF0F8, 1.05);
  fillLight.position.set(-9, 11, -3);
  scene.add(fillLight);

  // Rim / Specular Back Light
  const rimLight = new THREE.DirectionalLight(0xFFF9F0, 1.35);
  rimLight.position.set(0, 14, -12);
  scene.add(rimLight);

  // Hemisphere Ambient Bounce
  const hemiLight = new THREE.HemisphereLight(0xFFFEFA, 0xD4D8E2, 0.72);
  scene.add(hemiLight);
}

// ============================================================================
// 2D CANVAS MINIMALIST RETENTION HUD (Drawn onto Video Output)
// ============================================================================
function setupHUD(config, palette) {
  hudCanvas = document.createElement('canvas');
  hudCanvas.width = 1080;
  hudCanvas.height = 1920;
  hudCtx = hudCanvas.getContext('2d');

  outputCanvas = document.createElement('canvas');
  outputCanvas.width = 1080;
  outputCanvas.height = 1920;
  outputCtx = outputCanvas.getContext('2d');

  currentHudState = {
    percent: 0,
    text: '0.0%'
  };
}

function updateHUDState(progressPercent, customValueText = null) {
  const clamped = Math.max(0, Math.min(100, progressPercent));
  currentHudState.percent = clamped;
  currentHudState.text = customValueText || `${clamped.toFixed(1)}%`;
}

function renderHUDToCanvas(config, palette) {
  if (!hudCtx) return;
  hudCtx.clearRect(0, 0, 1080, 1920);

  const containerW = 600;
  const containerH = 80;
  const containerX = (1080 - containerW) / 2;
  const containerY = 135;
  const radius = 24;

  hudCtx.save();

  // Subtle drop shadow
  hudCtx.shadowColor = 'rgba(0, 0, 0, 0.08)';
  hudCtx.shadowBlur = 24;
  hudCtx.shadowOffsetY = 8;

  // Frosted pill container
  hudCtx.fillStyle = palette.hudBg;
  hudCtx.beginPath();
  hudCtx.roundRect(containerX, containerY, containerW, containerH, radius);
  hudCtx.fill();

  // Thin hairline border
  hudCtx.shadowColor = 'transparent';
  hudCtx.strokeStyle = palette.hudBorder || 'rgba(255, 255, 255, 0.6)';
  hudCtx.lineWidth = 1.5;
  hudCtx.stroke();

  // Typography
  hudCtx.fillStyle = palette.hudText;
  hudCtx.font = "700 19px 'Plus Jakarta Sans', -apple-system, sans-serif";
  hudCtx.letterSpacing = "2px";
  hudCtx.textAlign = 'left';
  hudCtx.textBaseline = 'middle';
  
  const label = (config.hud_label || 'ALIGNMENT HARMONY').toUpperCase();
  hudCtx.fillText(label, containerX + 28, containerY + 30);

  // Dynamic counter
  hudCtx.font = "600 20px 'Inter', monospace";
  hudCtx.letterSpacing = "1px";
  hudCtx.textAlign = 'right';
  hudCtx.fillText(currentHudState.text, containerX + containerW - 28, containerY + 30);

  // Thin Progress Track
  const barX = containerX + 28;
  const barY = containerY + 54;
  const barW = containerW - 56;
  const barH = 5;

  hudCtx.fillStyle = 'rgba(0, 0, 0, 0.07)';
  hudCtx.beginPath();
  hudCtx.roundRect(barX, barY, barW, barH, 3);
  hudCtx.fill();

  // Progress Fill
  const fillW = Math.max(8, barW * (currentHudState.percent / 100));
  hudCtx.fillStyle = palette.hudBar;
  hudCtx.beginPath();
  hudCtx.roundRect(barX, barY, fillW, barH, 3);
  hudCtx.fill();

  hudCtx.restore();
}

// ============================================================================
// ARCHETYPE 1: "Polyrhythmic Pendulum Wave"
// ============================================================================
class PolyrhythmicPendulumRig {
  constructor(scene, palette, config) {
    this.scene = scene;
    this.palette = palette;
    this.config = config;
    this.mats = createStudioMaterials(palette);
    this.scale = SCALES[config.scale_type || 'f_major_9th'];
    this.count = config.spheres_count || 15;
    this.duration = config.duration || 62.0;

    this.spheres = [];
    this.cables = [];
    this.baseCycles = 45;
    this.prevThetas = new Float32Array(this.count);

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.buildGantryAndPendulums();
  }

  buildGantryAndPendulums() {
    // Overhead Architectural Gantry Arch centered vertically in frame
    const yTop = 4.8;
    const archGeo = new THREE.BoxGeometry(10.2, 0.42, 1.2);
    const archMesh = new THREE.Mesh(archGeo, this.mats.matteClay);
    archMesh.position.set(0, yTop, 0);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    this.group.add(archMesh);

    // Support pillars
    [-4.8, 4.8].forEach(px => {
      const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 11.2, 32);
      const pillar = new THREE.Mesh(pillarGeo, this.mats.secondaryClay);
      pillar.position.set(px, -0.7, 0);
      pillar.castShadow = true;
      this.group.add(pillar);
    });

    const sphereRadius = 0.36;
    const sphereGeo = new THREE.SphereGeometry(sphereRadius, 32, 32);
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x888888,
      roughness: 0.3,
      metalness: 0.8
    });

    for (let i = 0; i < this.count; i++) {
      const x = (i - (this.count - 1) / 2) * 0.56;
      const cycles = this.baseCycles + i;
      const freq = cycles / 60.0;
      // String length tuned so spheres swing gracefully around y = -0.6
      const g = 9.81;
      const L = THREE.MathUtils.clamp((g / Math.pow(2 * Math.PI * freq, 2)) * 12.8, 3.8, 6.4);

      const sphereMat = (i % 2 === 0) ? this.mats.brushedMetal : this.mats.matteClay;
      const sphere = new THREE.Mesh(sphereGeo, sphereMat);
      sphere.castShadow = true;
      sphere.receiveShadow = true;
      this.group.add(sphere);

      const cableGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 16);
      const cable = new THREE.Mesh(cableGeo, cableMat);
      this.group.add(cable);

      this.spheres.push({ mesh: sphere, L, freq, x, cable, yTop });
      this.prevThetas[i] = 0.52;
    }
  }

  update(timeSec, frameIdx) {
    const thetaMax = 0.52;

    for (let i = 0; i < this.count; i++) {
      const p = this.spheres[i];
      const theta = thetaMax * Math.cos(2 * Math.PI * p.freq * timeSec);

      const sphereY = p.yTop - p.L * Math.cos(theta);
      const sphereZ = p.L * Math.sin(theta);

      p.mesh.position.set(p.x, sphereY, sphereZ);

      const midY = (p.yTop + sphereY) * 0.5;
      const midZ = sphereZ * 0.5;
      p.cable.position.set(p.x, midY, midZ);
      p.cable.scale.set(1, p.L, 1);
      p.cable.rotation.x = -theta;

      // Center crossing ASMR Kalimba trigger
      if ((this.prevThetas[i] <= 0 && theta > 0) || (this.prevThetas[i] >= 0 && theta < 0)) {
        const vel = Math.abs(theta - this.prevThetas[i]) * 60;
        collisionEvents.push({
          timestampMs: Math.round(timeSec * 1000),
          instrument: 'kalimba',
          noteIndex: i,
          noteFreq: this.scale[i % this.scale.length],
          velocity: Math.max(3.5, vel * 14),
          x: p.x
        });
      }
      this.prevThetas[i] = theta;
    }

    // Dynamic Camera Orbiting smoothly
    const camAngle = 0.40 * Math.sin(2 * Math.PI * (timeSec / 62.0));
    const camDist = 13.8;
    camera.position.x = Math.sin(camAngle) * camDist;
    camera.position.z = Math.cos(camAngle) * camDist;
    camera.position.y = 1.0 + Math.sin(timeSec * 0.2) * 0.5;
    camera.lookAt(0, -0.6, 0);

    const syncPhase = (timeSec % 60.0) / 60.0;
    const alignmentScore = Math.max(0, 100 - Math.sin(syncPhase * Math.PI) * 88);
    updateHUDState(syncPhase * 100, `SYNC: ${alignmentScore.toFixed(0)}%`);
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

// ============================================================================
// ARCHETYPE 2: "Infinite Isometric Marble Clockwork"
// ============================================================================
class IsometricMarbleClockworkRig {
  constructor(scene, palette, config) {
    this.scene = scene;
    this.palette = palette;
    this.config = config;
    this.mats = createStudioMaterials(palette);
    this.scale = SCALES[config.scale_type || 'f_major_9th'];

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.paddles = [];
    this.hammers = [];
    this.marbles = [];
    this.marbleCount = 14;

    this.buildClockworkStage();
  }

  buildClockworkStage() {
    // 1. Cascading Architectural Steps
    for (let s = 0; s < 6; s++) {
      const stepY = 4.2 - s * 1.6;
      const stepX = (s % 2 === 0 ? 1 : -1) * 1.6;
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.35, 1.4),
        this.mats.matteClay
      );
      step.position.set(stepX, stepY, 0);
      step.rotation.z = (s % 2 === 0 ? -0.12 : 0.12);
      step.castShadow = true;
      step.receiveShadow = true;
      this.group.add(step);
    }

    // 2. Rotating Star / Paddle Wheels
    for (let pw = 0; pw < 2; pw++) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(pw === 0 ? 3.4 : -3.4, 2.6 - pw * 3.6, 0);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 24), this.mats.brushedMetal);
      hub.rotation.x = Math.PI * 0.5;
      wheelGroup.add(hub);

      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.6), this.mats.secondaryClay);
        blade.position.x = 0.8;
        const bladePivot = new THREE.Group();
        bladePivot.rotation.z = (b / 6) * Math.PI * 2;
        bladePivot.add(blade);
        wheelGroup.add(bladePivot);
      }
      this.group.add(wheelGroup);
      this.paddles.push(wheelGroup);
    }

    // 3. 1mm Near-Miss Swinging Hammers
    for (let h = 0; h < 3; h++) {
      const hammerGroup = new THREE.Group();
      hammerGroup.position.set(h % 2 === 0 ? -0.8 : 0.8, 2.2 - h * 1.8, 0.9);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 16), this.mats.brushedMetal);
      arm.position.y = -1.1;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.6, 24), this.mats.matteClay);
      head.position.y = -2.2;
      head.rotation.z = Math.PI * 0.5;

      hammerGroup.add(arm);
      hammerGroup.add(head);
      this.group.add(hammerGroup);
      this.hammers.push({ group: hammerGroup, phase: h * 1.4 });
    }

    // 4. Logarithmic Spiral Funnel
    const funnelGeo = new THREE.ConeGeometry(2.8, 2.0, 32, 1, true);
    const funnel = new THREE.Mesh(funnelGeo, this.mats.frostedGlass);
    funnel.position.set(0, -4.6, 0);
    funnel.rotation.x = Math.PI;
    this.group.add(funnel);

    // 5. Glossy Ceramic Marbles
    const marbleGeo = new THREE.SphereGeometry(0.30, 32, 32);
    for (let m = 0; m < this.marbleCount; m++) {
      const mat = (m % 3 === 0) ? this.mats.brushedMetal : this.mats.matteClay;
      const marble = new THREE.Mesh(marbleGeo, mat);
      marble.castShadow = true;
      this.group.add(marble);
      this.marbles.push({ mesh: marble, offset: m / this.marbleCount });
    }
  }

  update(timeSec, frameIdx) {
    const loopDuration = 62.0;
    const progress = (timeSec % loopDuration) / loopDuration;

    this.paddles.forEach((p, idx) => {
      p.rotation.z = (idx === 0 ? -1 : 1) * timeSec * 1.8;
    });

    this.hammers.forEach(h => {
      h.group.rotation.z = Math.sin(timeSec * 3.2 + h.phase) * 0.72;
    });

    const cycleTime = 6.2;
    this.marbles.forEach((mb, idx) => {
      const tNorm = ((timeSec / cycleTime) + mb.offset) % 1.0;
      let x = 0, y = 0, z = 0;

      if (tNorm < 0.65) {
        const stage = tNorm / 0.65;
        const zigzag = Math.sin(stage * Math.PI * 5);
        x = zigzag * 2.2;
        y = 4.4 - stage * 8.6;
        z = Math.cos(stage * Math.PI * 5) * 0.35;
      } else if (tNorm < 0.85) {
        const fProg = (tNorm - 0.65) / 0.20;
        const r = (1.0 - fProg) * 2.2;
        const angle = fProg * Math.PI * 6;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        y = -3.8 - fProg * 1.4;
      } else {
        const liftProg = (tNorm - 0.85) / 0.15;
        x = Math.sin(liftProg * Math.PI * 8) * 0.4;
        z = Math.cos(liftProg * Math.PI * 8) * 0.4;
        y = -5.0 + liftProg * 9.4;
      }

      mb.mesh.position.set(x, y, z);

      if (frameIdx % 45 === (idx * 3) % 45) {
        collisionEvents.push({
          timestampMs: Math.round(timeSec * 1000),
          instrument: (idx % 2 === 0) ? 'wood_clack' : 'glass_dink',
          noteIndex: idx,
          noteFreq: this.scale[idx % this.scale.length],
          velocity: 7.5,
          x
        });
      }
    });

    camera.position.set(10.5, 7.5, 12.5);
    camera.lookAt(0, -0.6, 0);

    updateHUDState(progress * 100, `FLOW: ${(progress * 100).toFixed(0)}%`);
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

// ============================================================================
// ARCHETYPE 3: "3,000-Tile Domino Spiral Cascade"
// ============================================================================
class DominoSpiralCascadeRig {
  constructor(scene, palette, config) {
    this.scene = scene;
    this.palette = palette;
    this.config = config;
    this.mats = createStudioMaterials(palette);
    this.scale = SCALES[config.scale_type || 'f_major_9th'];
    this.totalTiles = 3000;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.instancedMesh = null;
    this.tileData = [];
    this.centerMonument = null;

    this.buildDominoSpiral();
  }

  buildDominoSpiral() {
    const tileGeo = new THREE.BoxGeometry(0.12, 0.72, 0.36);
    tileGeo.translate(0, 0.36, 0);

    this.instancedMesh = new THREE.InstancedMesh(tileGeo, this.mats.matteClay, this.totalTiles);
    this.instancedMesh.castShadow = true;
    this.instancedMesh.receiveShadow = true;
    this.group.add(this.instancedMesh);

    const dummy = new THREE.Object3D();
    const halfCount = this.totalTiles / 2;

    for (let arm = 0; arm < 2; arm++) {
      const angleOffset = arm * Math.PI;

      for (let i = 0; i < halfCount; i++) {
        const idx = arm * halfCount + i;
        const prog = 1.0 - (i / halfCount);
        const theta = angleOffset + (1.0 - prog) * Math.PI * 18.0;
        const r = 0.75 + Math.pow(prog, 0.85) * 8.5;

        const x = Math.cos(theta) * r;
        const z = Math.sin(theta) * r;
        const rotY = -theta + Math.PI * 0.5;

        dummy.position.set(x, -5.7, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.updateMatrix();
        this.instancedMesh.setMatrixAt(idx, dummy.matrix);

        const triggerTime = 1.0 + (1.0 - prog) * 56.5;
        this.tileData.push({ x, z, rotY, triggerTime, fallen: false });
      }
    }
    this.instancedMesh.instanceMatrix.needsUpdate = true;

    // Center Monument
    const monGroup = new THREE.Group();
    monGroup.position.set(0, -5.7, 0);
    for (let l = 0; l < 4; l++) {
      const ringGeo = new THREE.CylinderGeometry(0.65 - l * 0.12, 0.75 - l * 0.12, 0.8, 32);
      const ringMat = (l % 2 === 0) ? this.mats.frostedGlass : this.mats.brushedMetal;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.4 + l * 0.75;
      ring.castShadow = true;
      monGroup.add(ring);
    }
    this.group.add(monGroup);
    this.centerMonument = monGroup;
  }

  update(timeSec, frameIdx) {
    const dummy = new THREE.Object3D();
    const fallDuration = 0.08;
    const maxTilt = 1.15;
    let fallenCount = 0;

    for (let i = 0; i < this.totalTiles; i++) {
      const t = this.tileData[i];
      let tilt = 0;

      if (timeSec >= t.triggerTime) {
        fallenCount++;
        const elapsed = timeSec - t.triggerTime;
        const fallRatio = Math.min(1.0, elapsed / fallDuration);
        tilt = fallRatio * maxTilt;

        if (!t.fallen) {
          t.fallen = true;
          if (i % 6 === 0) {
            collisionEvents.push({
              timestampMs: Math.round(timeSec * 1000),
              instrument: 'domino',
              velocity: 6.8,
              x: t.x
            });
          }
        }
      }

      dummy.position.set(t.x, -5.7, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.rotateX(tilt);
      dummy.updateMatrix();
      this.instancedMesh.setMatrixAt(i, dummy.matrix);
    }
    this.instancedMesh.instanceMatrix.needsUpdate = true;

    if (timeSec > 58.0 && this.centerMonument) {
      const collapseProgress = Math.min(1.0, (timeSec - 58.0) / 2.0);
      this.centerMonument.scale.set(1, Math.max(0.05, 1.0 - collapseProgress * 0.85), 1);
    }

    const camAngle = timeSec * 0.12;
    const camRadius = 14.0 - Math.min(1.0, timeSec / 58.0) * 4.5;
    camera.position.set(
      Math.cos(camAngle) * camRadius,
      6.0 - Math.min(1.0, timeSec / 58.0) * 2.2,
      Math.sin(camAngle) * camRadius
    );
    camera.lookAt(0, -3.2, 0);

    const percent = (fallenCount / this.totalTiles) * 100;
    updateHUDState(percent, `TILES: ${fallenCount} / 3000`);
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

// ============================================================================
// ARCHETYPE 4: "Perfect Sorting & Color Funnel"
// ============================================================================
class ColorSortingFunnelRig {
  constructor(scene, palette, config) {
    this.scene = scene;
    this.palette = palette;
    this.config = config;
    this.mats = createStudioMaterials(palette);
    this.scale = SCALES[config.scale_type || 'f_major_9th'];

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.totalSpheres = config.sphere_count || 200;
    this.tubes = [];
    this.spheres = [];
    this.tubeFillCount = [0, 0, 0, 0];

    this.buildSortingAssembly();
  }

  buildSortingAssembly() {
    // 1. Top Hopper
    const hopperGeo = new THREE.CylinderGeometry(3.0, 1.1, 3.0, 32, 1, true);
    const hopper = new THREE.Mesh(hopperGeo, this.mats.frostedGlass);
    hopper.position.set(0, 4.8, 0);
    this.group.add(hopper);

    // 2. Oscillating Distributor Rotor
    const rotorGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.4, 24);
    this.rotor = new THREE.Mesh(rotorGeo, this.mats.brushedMetal);
    this.rotor.position.set(0, 3.0, 0);
    this.group.add(this.rotor);

    // 3. 4 Frosted Glass Tubes
    const tubeSpacing = 1.35;
    for (let tb = 0; tb < 4; tb++) {
      const tx = (tb - 1.5) * tubeSpacing;
      const tubeGeo = new THREE.CylinderGeometry(0.52, 0.52, 7.5, 32, 1, true);
      const tube = new THREE.Mesh(tubeGeo, this.mats.frostedGlass);
      tube.position.set(tx, -2.2, 0);
      this.group.add(tube);
      this.tubes.push({ x: tx, mesh: tube });
    }

    // 4. Spheres
    const colorMats = (this.palette.tubeFill || [0x8FA88F, 0xE4C796, 0x597559, 0xC49F82]).map(col => {
      return new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.32,
        metalness: 0.0,
        clearcoat: 0.25
      });
    });

    const sphereGeo = new THREE.SphereGeometry(0.32, 32, 32);
    for (let s = 0; s < this.totalSpheres; s++) {
      const colorIndex = s % 4;
      const sphere = new THREE.Mesh(sphereGeo, colorMats[colorIndex]);
      sphere.castShadow = true;
      sphere.position.set(0, 4.8 + Math.random() * 2.0, 0);
      this.group.add(sphere);

      const releaseTime = 0.5 + (s / this.totalSpheres) * 55.5;
      this.spheres.push({
        mesh: sphere,
        colorIndex,
        releaseTime,
        sorted: false
      });
    }
  }

  update(timeSec, frameIdx) {
    this.rotor.rotation.y = timeSec * 3.5;
    this.rotor.position.x = Math.sin(timeSec * 2.5) * 0.45;

    let sortedTotal = 0;

    for (let s = 0; s < this.totalSpheres; s++) {
      const sp = this.spheres[s];

      if (timeSec < sp.releaseTime) {
        const pileProg = (s / this.totalSpheres);
        sp.mesh.position.set(
          Math.sin(s * 1.7) * 0.8 * pileProg,
          4.8 + pileProg * 1.6,
          Math.cos(s * 1.7) * 0.8 * pileProg
        );
      } else {
        const elapsed = timeSec - sp.releaseTime;
        const targetTube = this.tubes[sp.colorIndex];
        const stackIndex = Math.floor(s / 4);
        const finalY = -5.4 + stackIndex * 0.65;

        if (elapsed < 0.65) {
          const dropRatio = elapsed / 0.65;
          const currentX = THREE.MathUtils.lerp(0, targetTube.x, dropRatio);
          const currentY = THREE.MathUtils.lerp(3.0, finalY, Math.pow(dropRatio, 1.8));
          sp.mesh.position.set(currentX, currentY, 0);
        } else {
          sp.mesh.position.set(targetTube.x, finalY, 0);

          if (!sp.sorted) {
            sp.sorted = true;
            this.tubeFillCount[sp.colorIndex]++;

            collisionEvents.push({
              timestampMs: Math.round(timeSec * 1000),
              instrument: 'glass_dink',
              noteIndex: sp.colorIndex * 2,
              noteFreq: this.scale[(sp.colorIndex * 2) % this.scale.length],
              velocity: 7.2,
              x: targetTube.x
            });
          }
          sortedTotal++;
        }
      }
    }

    camera.position.set(0, 0.2, 13.0);
    camera.lookAt(0, -0.8, 0);

    const purityPercent = (sortedTotal / this.totalSpheres) * 100;
    updateHUDState(purityPercent, `SORTED: ${sortedTotal} / ${this.totalSpheres}`);
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

// ============================================================================
// ARCHETYPE 5: "Kinetic Hexagonal Piston Wave"
// ============================================================================
class HexagonalPistonWaveRig {
  constructor(scene, palette, config) {
    this.scene = scene;
    this.palette = palette;
    this.config = config;
    this.mats = createStudioMaterials(palette);
    this.scale = SCALES[config.scale_type || 'f_major_9th'];

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.gridSize = config.grid_size || 20;
    this.totalPistons = this.gridSize * this.gridSize;
    this.instancedPistons = null;
    this.pistonCoords = [];
    this.surfingSpheres = [];

    this.buildHexGrid();
  }

  buildHexGrid() {
    const hexGeo = new THREE.CylinderGeometry(0.36, 0.36, 3.8, 6);
    this.instancedPistons = new THREE.InstancedMesh(hexGeo, this.mats.matteClay, this.totalPistons);
    this.instancedPistons.castShadow = true;
    this.instancedPistons.receiveShadow = true;
    this.group.add(this.instancedPistons);

    const dummy = new THREE.Object3D();
    const hexRadius = 0.38;
    const dx = hexRadius * Math.sqrt(3);
    const dz = hexRadius * 1.5;

    let pIdx = 0;
    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        const xOffset = (r % 2 === 1) ? dx * 0.5 : 0;
        const x = (c - this.gridSize / 2) * dx + xOffset;
        const z = (r - this.gridSize / 2) * dz;
        const distFromCenter = Math.sqrt(x * x + z * z);

        dummy.position.set(x, -2.5, z);
        dummy.updateMatrix();
        this.instancedPistons.setMatrixAt(pIdx, dummy.matrix);

        this.pistonCoords.push({ x, z, distFromCenter, pIdx });
        pIdx++;
      }
    }
    this.instancedPistons.instanceMatrix.needsUpdate = true;

    // Surfing Spheres
    const sphereGeo = new THREE.SphereGeometry(0.42, 32, 32);
    for (let s = 0; s < 6; s++) {
      const mat = (s % 2 === 0) ? this.mats.brushedMetal : this.mats.secondaryClay;
      const sphere = new THREE.Mesh(sphereGeo, mat);
      sphere.castShadow = true;
      this.group.add(sphere);
      this.surfingSpheres.push({
        mesh: sphere,
        orbitRadius: 2.2 + s * 0.65,
        speed: (s % 2 === 0 ? 1 : -1) * (0.85 + s * 0.15),
        phase: s * 1.05
      });
    }
  }

  update(timeSec, frameIdx) {
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.totalPistons; i++) {
      const p = this.pistonCoords[i];
      const wave = Math.sin(p.distFromCenter * 0.85 - timeSec * 2.8) * 0.85
                 + Math.cos(p.x * 0.65 - timeSec * 1.6) * 0.45;
      const y = -2.5 + wave;

      dummy.position.set(p.x, y, p.z);
      dummy.updateMatrix();
      this.instancedPistons.setMatrixAt(i, dummy.matrix);
    }
    this.instancedPistons.instanceMatrix.needsUpdate = true;

    this.surfingSpheres.forEach((sph, idx) => {
      const angle = timeSec * sph.speed + sph.phase;
      const sx = Math.cos(angle) * sph.orbitRadius;
      const sz = Math.sin(angle) * sph.orbitRadius;
      const dist = Math.sqrt(sx * sx + sz * sz);
      const waveAtSphere = Math.sin(dist * 0.85 - timeSec * 2.8) * 0.85
                         + Math.cos(sx * 0.65 - timeSec * 1.6) * 0.45;
      const sy = -2.5 + waveAtSphere + 0.42;

      sph.mesh.position.set(sx, sy, sz);

      if (frameIdx % 30 === (idx * 5) % 30) {
        collisionEvents.push({
          timestampMs: Math.round(timeSec * 1000),
          instrument: 'kalimba',
          noteIndex: idx * 2,
          noteFreq: this.scale[(idx * 2) % this.scale.length],
          velocity: 7.0,
          x: sx
        });
      }
    });

    const camAngle = 0.85 + Math.sin(timeSec * 0.1) * 0.25;
    camera.position.set(
      Math.sin(camAngle) * 12.0,
      8.0,
      Math.cos(camAngle) * 12.0
    );
    camera.lookAt(0, -1.8, 0);

    const loopProgress = (timeSec % 62.0) / 62.0;
    updateHUDState(loopProgress * 100, `WAVE: ${(loopProgress * 100).toFixed(0)}%`);
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

// ============================================================================
// ARCHETYPE 6: "Precision Near-Miss Intersecting Rings"
// ============================================================================
class NearMissRingsRig {
  constructor(scene, palette, config) {
    this.scene = scene;
    this.palette = palette;
    this.config = config;
    this.mats = createStudioMaterials(palette);
    this.scale = SCALES[config.scale_type || 'f_major_9th'];

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.rings = [];
    this.spheres = [];

    this.buildGimbalRings();
  }

  buildGimbalRings() {
    const ringRadii = [4.5, 3.5, 2.5, 1.5];
    const ringThick = 0.22;

    ringRadii.forEach((r, idx) => {
      const ringGroup = new THREE.Group();

      const ringGeo = new THREE.TorusGeometry(r, ringThick, 24, 64);
      const ringMat = (idx % 2 === 0) ? this.mats.brushedMetal : this.mats.matteClay;
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.castShadow = true;
      ringMesh.receiveShadow = true;
      ringGroup.add(ringMesh);

      this.group.add(ringGroup);
      this.rings.push({
        group: ringGroup,
        radius: r,
        axis: idx,
        speed: (idx % 2 === 0 ? 1 : -1) * (1.2 + idx * 0.45)
      });
    });

    const sphereGeo = new THREE.SphereGeometry(0.35, 32, 32);
    for (let s = 0; s < 8; s++) {
      const sphere = new THREE.Mesh(sphereGeo, this.mats.secondaryClay);
      sphere.castShadow = true;
      this.group.add(sphere);
      this.spheres.push({
        mesh: sphere,
        offset: s / 8
      });
    }
  }

  update(timeSec, frameIdx) {
    this.rings.forEach(r => {
      const rot = timeSec * r.speed;
      if (r.axis === 0) r.group.rotation.z = rot;
      else if (r.axis === 1) r.group.rotation.x = rot;
      else if (r.axis === 2) r.group.rotation.y = rot;
      else {
        r.group.rotation.x = rot * 0.7;
        r.group.rotation.y = rot * 0.7;
      }
    });

    const streamDuration = 3.8;
    this.spheres.forEach((sp, idx) => {
      const prog = ((timeSec / streamDuration) + sp.offset) % 1.0;
      const sz = -8.0 + prog * 16.0;
      const sx = Math.sin(prog * Math.PI) * 0.25;
      const sy = Math.cos(prog * Math.PI) * 0.25;

      sp.mesh.position.set(sx, sy, sz);

      if (Math.abs(sz) < 0.2 && frameIdx % 15 === 0) {
        collisionEvents.push({
          timestampMs: Math.round(timeSec * 1000),
          instrument: 'glass_dink',
          noteIndex: idx * 2,
          noteFreq: this.scale[(idx * 2) % this.scale.length],
          velocity: 8.0,
          x: sx
        });
      }
    });

    camera.position.set(7.5, 4.5, 11.5);
    camera.lookAt(0, 0, 0);

    updateHUDState(99.9, `ACCURACY: 99.9%`);
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

// ============================================================================
// ENGINE INITIALIZATION & FRAME STEPPER
// ============================================================================
export async function initSatisfyingEngine(config) {
  currentConfig = config;
  collisionEvents.length = 0;
  window.collisionEvents = collisionEvents;

  const container = document.getElementById('canvas-container');
  container.innerHTML = '';

  const paletteKey = config.palette || 'sage_cream';
  currentPalette = PALETTES[paletteKey] || PALETTES.sage_cream;

  // 3D Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(currentPalette.bg);

  // 9:16 Vertical Perspective Camera
  camera = new THREE.PerspectiveCamera(48, 1080 / 1920, 0.1, 100);
  camera.position.set(0, 1.2, 14.5);

  // WebGL Renderer
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(1080, 1920);
  renderer.setPixelRatio(1.0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  // Studio Reflections
  pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
  scene.environmentIntensity = 0.95;

  // Seamless Studio Cyclorama & 3-Point Softbox Lighting
  setupStudioLighting(scene, currentPalette);

  // 2D HUD Setup
  setupHUD(config, currentPalette);

  // Instantiate Rig
  const archetype = config.archetype || 'polyrhythmic_pendulum';
  if (archetype === 'polyrhythmic_pendulum') {
    currentArchetypeRig = new PolyrhythmicPendulumRig(scene, currentPalette, config);
  } else if (archetype === 'isometric_marble_clockwork') {
    currentArchetypeRig = new IsometricMarbleClockworkRig(scene, currentPalette, config);
  } else if (archetype === 'domino_spiral_cascade') {
    currentArchetypeRig = new DominoSpiralCascadeRig(scene, currentPalette, config);
  } else if (archetype === 'color_sorting_funnel') {
    currentArchetypeRig = new ColorSortingFunnelRig(scene, currentPalette, config);
  } else if (archetype === 'hexagonal_piston_wave') {
    currentArchetypeRig = new HexagonalPistonWaveRig(scene, currentPalette, config);
  } else if (archetype === 'near_miss_rings') {
    currentArchetypeRig = new NearMissRingsRig(scene, currentPalette, config);
  } else {
    throw new Error(`Unknown satisfying archetype: ${archetype}`);
  }

  // Pre-render initial frame
  renderer.render(scene, camera);
  renderHUDToCanvas(currentConfig, currentPalette);
  outputCtx.drawImage(renderer.domElement, 0, 0);
  outputCtx.drawImage(hudCanvas, 0, 0);

  window.__SCENE_READY__ = true;
  console.log(`[SatisfyingEngine] Scene ready for Archetype: ${archetype} (Palette: ${paletteKey})`);
}

window.initSatisfyingEngine = initSatisfyingEngine;

window.stepSimulationFrame = function(frameIdx) {
  if (!currentArchetypeRig) {
    throw new Error('SatisfyingEngine not initialized.');
  }

  const fps = 60;
  const timeSec = frameIdx / fps;

  // 1. Update 3D Archetype Rig
  currentArchetypeRig.update(timeSec, frameIdx);
  renderer.render(scene, camera);

  // 2. Render 2D Minimalist HUD
  renderHUDToCanvas(currentConfig, currentPalette);

  // 3. Composite WebGL 3D + 2D HUD onto output canvas
  outputCtx.drawImage(renderer.domElement, 0, 0);
  outputCtx.drawImage(hudCanvas, 0, 0);

  const imageBase64 = outputCanvas.toDataURL('image/jpeg', 0.95);
  return {
    frameIdx,
    activeCount: 1,
    collisionsCount: collisionEvents.length,
    imageBase64
  };
};
