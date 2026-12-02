import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { ParticleSystem } from './particles.js';
import { RetentionHUD } from './hud.js';
import { StairTumblerConcept } from './concepts/stair_tumbler.js';
import { CountryRoyaleConcept } from './concepts/country_royale.js';
import { ShredderASMRConcept } from './concepts/shredder_asmr.js';
import { CarRaceConcept } from './concepts/car_race.js';

// =========================================================================
// IN-WORLD 3D FLOATING SCORE POPUP SYSTEM (+100, +250, +500, +1000, CRITICAL!)
// =========================================================================
class FloatingTextPool {
  constructor(scene, maxPopups = 20) {
    this.scene = scene;
    this.maxPopups = maxPopups;
    this.popups = [];

    const labels = ['+100', '+200', '+250', '+500', '+1000', 'CRITICAL!', 'COMBO!'];
    this.textures = {};

    labels.forEach(text => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');

      ctx.clearRect(0, 0, 256, 128);
      const isGold = text.includes('1000') || text.includes('CRITICAL');
      const glowColor = isGold ? '#ffd700' : '#00f3ff';

      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 4;
      ctx.font = '900 44px -apple-system, BlinkMacSystemFont, "Impact", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(text, 128, 64);
      ctx.fillText(text, 128, 64);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      this.textures[text] = tex;
    });

    for (let i = 0; i < maxPopups; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures['+100'],
        transparent: true,
        opacity: 0.0,
        depthTest: false,
        blending: THREE.AdditiveBlending
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(1.4, 0.7, 1);
      sprite.visible = false;
      scene.add(sprite);

      this.popups.push({
        sprite,
        active: false,
        x: 0, y: 0, z: 0,
        frame: 0,
        maxFrames: 24,
        baseScale: 1.4
      });
    }
  }

  spawn(x, y, z, points = 100, customLabel = null) {
    const text = customLabel || (
      points >= 1000 ? '+1000' :
      points >= 500 ? '+500' :
      points >= 250 ? '+250' :
      points >= 200 ? '+200' : '+100'
    );

    const p = this.popups.find(item => !item.active) || this.popups[0];
    p.active = true;
    p.x = x;
    p.y = y + 0.6;
    p.z = z + 0.4;
    p.frame = 0;
    p.sprite.visible = true;
    if (this.textures[text]) {
      p.sprite.material.map = this.textures[text];
    }
    p.sprite.material.opacity = 1.0;
    p.sprite.scale.set(0.1, 0.05, 1);
    p.sprite.position.set(p.x, p.y, p.z);
  }

  update() {
    for (const p of this.popups) {
      if (!p.active) continue;
      p.frame++;
      const progress = p.frame / p.maxFrames;
      if (progress >= 1.0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.y += 0.04;
      p.sprite.position.set(p.x, p.y, p.z);

      // Elastic pop animation
      let scale = p.baseScale;
      if (progress < 0.25) {
        scale = p.baseScale * (progress / 0.25) * 1.35;
      } else if (progress < 0.5) {
        scale = p.baseScale * 1.35 - ((progress - 0.25) / 0.25) * 0.35;
      }
      p.sprite.scale.set(scale, scale * 0.5, 1);
      p.sprite.material.opacity = Math.max(0, 1.0 - Math.pow(progress, 1.8));
    }
  }
}

class AntiGravityEngine {
  constructor() {
    this.width = 1080;
    this.height = 1920;
    this.config = null;
    this.world = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.particles = null;
    this.billboard = null;
    this.hud = null;
    this.outputCanvas = null;
    this.outputCtx = null;
    this.floatingTexts = null;
    this.activeConcept = null;

    this.contenders = [];
    this.dynamicObstacles = [];
    this.collisionEvents = [];
    this.gravitySchedule = [];
    this.lastGravityY = null;
    this.eventQueue = null;

    this.isReady = false;
    this.cameraTarget = new THREE.Vector3(0, -6, 0);
    this.cameraShake = 0.0;
    this.cameraShakeFrames = 0;

    // Visual Shockwave & Chevrons state
    this.shockwaveMesh = null;
    this.shockwaveActive = false;
    this.shockwaveFrame = 0;
    this.chevronMesh = null;
    this.chevronActive = false;
    this.chevronFrame = 0;
    this.chevronDirection = 'up';

    // Epic Center Flash State
    this.epicFlash = { text: '', timer: 0, maxTimer: 24, color: '#ffe600' };
    this.overdriveTriggered = false;

    // Ambient dust particles
    this.dustParticles = null;

    // Audio rate-limiting state
    this.lastGlobalAudioMs = 0;
  }

  async init(config) {
    this.config = config;
    this.gravitySchedule = config.gravity_schedule || [];
    window.collisionEvents = this.collisionEvents;

    // 1. Initialize Rapier Physics WASM
    await RAPIER.init();
    const initialGravity = this.gravitySchedule[0] || { x: 0, y: -9.8, z: 0 };
    this.world = new RAPIER.World(initialGravity);
    this.eventQueue = new RAPIER.EventQueue(true);
    this.lastGravityY = initialGravity.y;

    // 2. Setup Three.js Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(config.color_palette.bg_hex);

    this.camera = new THREE.PerspectiveCamera(config.settings?.camera_fov || 48, this.width / this.height, 0.1, 150);
    this.camera.position.set(0, -6, config.settings?.camera_z || 21.0);

    // 3. Renderer with ACES Tone Mapping & Shadow Map
    const container = document.getElementById('canvas-container') || document.body;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    // Studio Environment Map for realistic metallic specular reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environmentIntensity = 1.0;

    // Compositing canvas for final output (WebGL + 2D HUD)
    this.outputCanvas = document.createElement('canvas');
    this.outputCanvas.width = this.width;
    this.outputCanvas.height = this.height;
    this.outputCtx = this.outputCanvas.getContext('2d');

    // 4. Multisampled HalfFloat HDR Post-Processing Composer Chain:
    // RenderPass -> UnrealBloomPass -> OutputPass (applies tone mapping & sRGB encoding)
    const composerRenderTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      samples: 4
    });
    this.composer = new EffectComposer(this.renderer, composerRenderTarget);
    this.composer.setSize(this.width, this.height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.40,
      0.30,
      0.85
    );
    this.composer.addPass(this.bloomPass);

    // Vignette pulls the eye to the centre action and hides flat backdrop edges (linear space, before OutputPass)
    const vignettePass = new ShaderPass(VignetteShader);
    vignettePass.uniforms.offset.value = 0.95;
    vignettePass.uniforms.darkness.value = 1.15;
    this.composer.addPass(vignettePass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // 5. Crisp Studio Lighting + Directional Soft Shadows + Dynamic Chase Headlight
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.60);
    this.scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(12, 22, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 120;
    keyLight.shadow.camera.left = -20;
    keyLight.shadow.camera.right = 20;
    keyLight.shadow.camera.top = 35;
    keyLight.shadow.camera.bottom = -35;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.bias = -0.0001;
    this.scene.add(keyLight);
    this.scene.add(keyLight.target);
    this.keyLight = keyLight;

    const fillLight = new THREE.DirectionalLight(new THREE.Color(config.color_palette.primary_neon), 1.2);
    fillLight.position.set(-12, -8, 10);
    this.scene.add(fillLight);

    // Dynamic Camera Headlight (soft fill so front faces stay illuminated without harsh specular glare)
    this.cameraHeadlight = new THREE.PointLight(0xffffff, 0.95, 45);
    this.cameraHeadlight.position.set(0, 1.5, 2.0);
    this.camera.add(this.cameraHeadlight);
    this.scene.add(this.camera);

    // 6. Background Perspective Grid & Ambient Dust Particles
    this.setupBackgroundGrid();
    this.setupAmbientDust();

    // 7. Shockwave & Directional Chevrons
    this.setupShockwaveSystem();
    this.setupChevronSystem();

    // 8. In-world 3D Floating Score Texts
    this.floatingTexts = new FloatingTextPool(this.scene, 24);

    // 9. Sub-systems: Particles, Billboard (z = -4), HUD
    this.particles = new ParticleSystem(this.scene, 800);
    // ponytail: hologram billboard dropped; fake sponsor text in the arena center read as spam and hid the action

    this.hud = new RetentionHUD(this.width, this.height);

    // 10. Build Sleek Archetype Arena & Contenders
    this.buildArchetypeArena();
    this.spawnContenders();

    this.isReady = true;
    window.__SCENE_READY__ = true;
    console.log(`[AntiGravityEngine] Initialized archetype: ${config.archetype} for video ${config.id}`);
  }

  setupBackgroundGrid() {
    // 1. High-Contrast Radial Gradient Studio Backdrop (#131b2e center to #070a12 edges)
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 1024;
    bgCanvas.height = 1024;
    const bgCtx = bgCanvas.getContext('2d');
    const grad = bgCtx.createRadialGradient(512, 512, 60, 512, 512, 512);
    grad.addColorStop(0, '#131b2e');
    grad.addColorStop(0.60, '#0a0e19');
    grad.addColorStop(1, '#070a12');
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, 1024, 1024);

    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace; // untagged canvas reads as linear → backdrop rendered pale grey instead of near-black
    const backGeo = new THREE.PlaneGeometry(90, 90);
    const backMat = new THREE.MeshStandardMaterial({
      map: bgTex,
      roughness: 0.92,
      metalness: 0.05
    });
    const backWall = new THREE.Mesh(backGeo, backMat);
    backWall.position.set(0, 0, -5.25);
    backWall.receiveShadow = true;
    this.scene.add(backWall);
    this.backgroundWall = backWall;

    // 2. High Optical Flow Neon Speed-Line / Parallax Grid Layer
    const speedCanvas = document.createElement('canvas');
    speedCanvas.width = 512;
    speedCanvas.height = 512;
    const sCtx = speedCanvas.getContext('2d');
    sCtx.clearRect(0, 0, 512, 512);
    sCtx.strokeStyle = 'rgba(0, 243, 255, 0.22)';
    sCtx.lineWidth = 1.5;
    for (let x = 0; x <= 512; x += 32) {
      sCtx.beginPath(); sCtx.moveTo(x, 0); sCtx.lineTo(x, 512); sCtx.stroke();
    }
    for (let y = 0; y <= 512; y += 32) {
      sCtx.beginPath(); sCtx.moveTo(0, y); sCtx.lineTo(512, y); sCtx.stroke();
    }
    const speedTex = new THREE.CanvasTexture(speedCanvas);
    speedTex.colorSpace = THREE.SRGBColorSpace;
    speedTex.wrapS = THREE.RepeatWrapping;
    speedTex.wrapT = THREE.RepeatWrapping;
    speedTex.repeat.set(4, 4);

    const speedMat = new THREE.MeshBasicMaterial({
      map: speedTex,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending
    });
    const speedPlane = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), speedMat);
    speedPlane.position.set(0, 0, -5.15);
    this.scene.add(speedPlane);
    this.speedGridPlane = speedPlane;
    this.speedGridTex = speedTex;

    // 3. Subtle 3D perspective grid helper
    const grid = new THREE.GridHelper(60, 40, 0x1e293b, 0x0f172a);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(0, 0, -5.0);
    this.scene.add(grid);
    this.backgroundGrid = grid;
  }

  setupAmbientDust() {
    const dustCount = 140;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);

    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3 + 0] = (Math.random() - 0.5) * 22;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 36;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 2;
    }

    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.16,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending
    });

    this.dustParticles = new THREE.Points(dustGeo, dustMat);
    this.scene.add(this.dustParticles);
  }

  setupShockwaveSystem() {
    const ringGeo = new THREE.RingGeometry(0.5, 0.9, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.config.color_palette.primary_neon),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending
    });
    this.shockwaveMesh = new THREE.Mesh(ringGeo, ringMat);
    this.shockwaveMesh.position.set(0, 0, -3.5);
    this.scene.add(this.shockwaveMesh);
  }

  setupChevronSystem() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    this.chevronCanvas = canvas;
    this.chevronCtx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    const geo = new THREE.PlaneGeometry(16, 16);
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.chevronMesh = new THREE.Mesh(geo, mat);
    this.chevronMesh.position.set(0, 0, -4.5);
    this.scene.add(this.chevronMesh);
    this.chevronTexture = texture;
  }

  triggerGravityShiftFeedback(direction = 'up') {
    this.shockwaveActive = true;
    this.shockwaveFrame = 0;
    this.shockwaveMesh.position.set(this.cameraTarget.x, this.cameraTarget.y, -3.5);
    this.shockwaveMesh.scale.set(0.5, 0.5, 1);
    this.shockwaveMesh.material.opacity = 0.95;

    this.chevronActive = true;
    this.chevronFrame = 0;
    this.chevronDirection = direction;
    this.chevronMesh.position.set(0, this.cameraTarget.y, -4.5);

    this.cameraShake = 0.45;
    this.cameraShakeFrames = 6;

    // Award +1,000 PTS to all surviving contenders
    this.contenders.forEach(c => {
      if (c.isAlive) {
        c.score = (c.score || 0) + 1000;
        c.scoreFlashTimer = 24;
        c.lastPointsAdded = 1000;
        const pos = c.body.translation();
        this.floatingTexts.spawn(pos.x, pos.y, pos.z, 1000);
      }
    });

    // Epic Center Screen Notification
    this.epicFlash = {
      text: direction === 'up' ? '⚡ GRAVITY FLIPPED UP! +1,000 PTS ⚡' : '⚡ GRAVITY FLIPPED DOWN! +1,000 PTS ⚡',
      timer: 30,
      maxTimer: 30,
      color: '#ffe600'
    };

    // Meme Sound: Vine Boom on dramatic gravity shift!
    this.collisionEvents.push({
      type: 'meme_sound',
      sound: 'vine_boom',
      timestampMs: Math.round(this.timeSec * 1000),
      volume: 0.95
    });
  }

  updateShockwaveAndChevrons() {
    if (this.shockwaveActive) {
      this.shockwaveFrame++;
      const progress = this.shockwaveFrame / 24;
      if (progress >= 1.0) {
        this.shockwaveActive = false;
        this.shockwaveMesh.material.opacity = 0.0;
      } else {
        const scale = 0.5 + progress * 24.0;
        this.shockwaveMesh.scale.set(scale, scale, 1);
        this.shockwaveMesh.material.opacity = (1.0 - progress) * 0.9;
      }
    }

    if (this.chevronActive) {
      this.chevronFrame++;
      const progress = this.chevronFrame / 20;
      if (progress >= 1.0) {
        this.chevronActive = false;
        this.chevronMesh.material.opacity = 0.0;
      } else {
        const ctx = this.chevronCtx;
        ctx.clearRect(0, 0, 512, 512);

        const alpha = (1.0 - progress) * 0.15;
        ctx.fillStyle = `rgba(0, 243, 255, ${alpha})`;
        ctx.font = '900 68px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const symbols = this.chevronDirection === 'up' ? '▲  ▲  ▲' : '▼  ▼  ▼';
        ctx.fillText(symbols, 256, 160);
        ctx.fillText(symbols, 256, 256);
        ctx.fillText(symbols, 256, 352);

        this.chevronTexture.needsUpdate = true;
        this.chevronMesh.material.opacity = 1.0;
      }
    }

    if (this.epicFlash.timer > 0) {
      this.epicFlash.timer--;
    }
  }

  buildArchetypeArena() {
    const arch = this.config.archetype;
    if (arch === 'stair_tumbler_doom') {
      this.activeConcept = new StairTumblerConcept(this);
      this.activeConcept.build();
    } else if (arch === 'country_flag_royale') {
      this.activeConcept = new CountryRoyaleConcept(this);
      this.activeConcept.build();
    } else if (arch === 'industrial_shredder_asmr') {
      this.activeConcept = new ShredderASMRConcept(this);
      this.activeConcept.build();
    } else if (arch === 'gravity_inverter_tower') {
      this.buildInverterTower();
    } else if (arch === 'zero_g_containment_ring') {
      this.buildContainmentRing();
    } else if (arch === 'singularity_orbit') {
      this.buildSingularity();
    } else if (arch === 'anti_gravity_pinball') {
      this.buildPinballGauntlet();
    } else if (arch === 'dual_hemisphere_war') {
      this.buildDualHemisphere();
    } else if (arch === 'levitating_bridge') {
      this.buildLevitatingBridge();
    } else if (arch === 'supercar_mega_race') {
      this.activeConcept = new CarRaceConcept(this);
      this.activeConcept.build();
    }
  }

  buildInverterTower() {
    const pal = this.config.color_palette;
    const shaftW = 8.5;
    const shaftH = 36.0;

    this.createSleekRail(-shaftW / 2, 0, 0.35, shaftH, 1.2, pal.primary_neon, 1);
    this.createSleekRail(shaftW / 2, 0, 0.35, shaftH, 1.2, pal.primary_neon, -1);
    this.createSleekHorizontalRail(0, -shaftH / 2, shaftW, 0.35, 1.2, pal.primary_neon);

    for (let i = 0; i < 4; i++) {
      const yPos = -10 + i * 6.8;
      const sweeperGeo = new THREE.BoxGeometry(shaftW * 0.72, 0.32, 1.2);
      const sweeperMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.secondary_neon || '#ff0055'),
        emissive: new THREE.Color(pal.secondary_neon || '#ff0055'),
        emissiveIntensity: 1.4
      });
      const mesh = new THREE.Mesh(sweeperGeo, sweeperMat);
      mesh.castShadow = true;
      this.scene.add(mesh);

      const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, yPos, 0);
      const body = this.world.createRigidBody(bodyDesc);
      const colliderDesc = RAPIER.ColliderDesc.cuboid((shaftW * 0.72) / 2, 0.16, 0.6)
        .setRestitution(1.25);
      this.world.createCollider(colliderDesc, body);

      this.dynamicObstacles.push({
        mesh,
        body,
        type: 'sweeper',
        baseY: yPos,
        speed: (i % 2 === 0 ? 1 : -1) * (1.6 + i * 0.35)
      });
    }

    const portalGeo = new THREE.TorusGeometry(3.2, 0.22, 16, 64);
    const portalMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(pal.primary_neon),
      wireframe: true
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);
    portal.position.set(0, shaftH / 2 - 2, 0);
    portal.rotation.x = Math.PI / 2;
    this.scene.add(portal);
    this.ceilingPortal = portal;
  }

  buildContainmentRing() {
    const pal = this.config.color_palette;
    this.ringRadius = 7.2;
    this.ringSegments = 36;
    this.gapSegments = 4;

    this.ringMeshes = [];
    this.ringBodies = [];

    const segAngle = (Math.PI * 2) / this.ringSegments;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0, 0);
    this.ringParentBody = this.world.createRigidBody(bodyDesc);

    const segGeo = new THREE.BoxGeometry(0.8, 0.25, 1.2);
    const segMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.9,
      roughness: 0.2,
      emissive: new THREE.Color(pal.primary_neon),
      emissiveIntensity: 0.3
    });

    for (let i = 0; i < this.ringSegments; i++) {
      if (i < this.gapSegments) continue;

      const angle = i * segAngle;
      const x = Math.cos(angle) * this.ringRadius;
      const y = Math.sin(angle) * this.ringRadius;

      const segMesh = new THREE.Mesh(segGeo, segMat);
      segMesh.position.set(x, y, 0);
      segMesh.rotation.z = angle + Math.PI / 2;
      this.scene.add(segMesh);
      this.ringMeshes.push(segMesh);

      const edgeGeo = new THREE.BoxGeometry(0.8, 0.05, 1.22);
      const edgeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.primary_neon),
        emissive: new THREE.Color(pal.primary_neon),
        emissiveIntensity: 1.4
      });
      const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
      edgeMesh.position.set(0, -0.13, 0);
      segMesh.add(edgeMesh);

      const colliderDesc = RAPIER.ColliderDesc.cuboid(0.4, 0.125, 0.6)
        .setTranslation(x, y, 0)
        .setRotation({ x: 0, y: 0, z: Math.sin((angle + Math.PI / 2) / 2), w: Math.cos((angle + Math.PI / 2) / 2) })
        .setRestitution(1.15);
      this.world.createCollider(colliderDesc, this.ringParentBody);
    }
  }

  buildSingularity() {
    const pal = this.config.color_palette;

    // Solid Glowing Circular Outer Boundary Wall (radius: 9.2, restitution: 0.92)
    const boundRadius = 9.2;
    const boundSegments = 36;
    const segAngle = (Math.PI * 2) / boundSegments;
    const segWidth = (2 * Math.PI * boundRadius) / boundSegments;

    const boundMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.92,
      roughness: 0.18,
      emissive: new THREE.Color(pal.primary_neon),
      emissiveIntensity: 0.4
    });

    const neonStripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(pal.primary_neon)
    });

    for (let i = 0; i < boundSegments; i++) {
      const angle = i * segAngle;
      const x = Math.cos(angle) * boundRadius;
      const y = Math.sin(angle) * boundRadius;

      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(segWidth * 1.05, 0.45, 2.0), boundMat);
      segMesh.position.set(x, y, 0);
      segMesh.rotation.z = angle + Math.PI / 2;
      this.scene.add(segMesh);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(segWidth * 1.05, 0.12, 2.02), neonStripMat);
      strip.position.set(0, -0.22, 0);
      segMesh.add(strip);

      const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0);
      bodyDesc.setRotation({ x: 0, y: 0, z: Math.sin((angle + Math.PI / 2) / 2), w: Math.cos((angle + Math.PI / 2) / 2) });
      const body = this.world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.cuboid(segWidth * 0.525, 0.225, 1.0).setRestitution(0.92);
      this.world.createCollider(colDesc, body);
    }

    // Singularity Core (Shrunk kill-zone radius: 1.1 units inside purple torus)
    const coreGeo = new THREE.SphereGeometry(1.1, 32, 32);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.singularityCore = new THREE.Mesh(coreGeo, coreMat);
    this.scene.add(this.singularityCore);

    // Glowing Purple Torus / Accretion Disk
    const diskGeo = new THREE.RingGeometry(1.15, 2.6, 64);
    const diskMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75
    });
    this.accretionDisk = new THREE.Mesh(diskGeo, diskMat);
    this.scene.add(this.accretionDisk);

    const haloGeo = new THREE.TorusGeometry(1.2, 0.16, 16, 64);
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xa855f7,
      emissiveIntensity: 2.8
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    this.scene.add(halo);

    // White Repulsor Pillars / Bumpers
    this.orbitBumpers = [];
    const bumperCount = 4;
    for (let i = 0; i < bumperCount; i++) {
      const angle = (i / bumperCount) * Math.PI * 2;
      const r = 5.2;
      const bGeo = new THREE.CylinderGeometry(0.45, 0.45, 2.0, 24);
      const bMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.9,
        roughness: 0.12,
        emissive: new THREE.Color(pal.secondary_neon || '#ff0055'),
        emissiveIntensity: 1.5
      });
      const bMesh = new THREE.Mesh(bGeo, bMat);
      this.scene.add(bMesh);

      const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(Math.cos(angle) * r, Math.sin(angle) * r, 0);
      const body = this.world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.cylinder(1.0, 0.45).setRestitution(1.4);
      this.world.createCollider(colDesc, body);

      this.orbitBumpers.push({
        mesh: bMesh,
        body,
        radius: r,
        angle,
        speed: (i % 2 === 0 ? 1 : -1) * 1.2
      });
    }
  }

  buildPinballGauntlet() {
    const pal = this.config.color_palette;
    const rows = 7;
    const cols = 5;
    const spacingX = 2.2;
    const spacingY = 3.6;

    this.pegs = [];

    for (let r = 0; r < rows; r++) {
      const isGreenCloneRow = (r === 2 || r === 5);
      const y = -10 + r * spacingY;
      const offset = (r % 2 === 0) ? 0 : spacingX / 2;

      for (let c = 0; c < cols; c++) {
        const x = -((cols - 1) * spacingX) / 2 + c * spacingX + offset;
        const isRedLaserPeg = (r === 3 && c === 2) || (r === 6 && (c === 1 || c === 3));

        const pegColor = isRedLaserPeg
          ? '#ff0033'
          : isGreenCloneRow
          ? '#22c55e'
          : pal.primary_neon;

        const pegGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.8, 24);
        const pegMat = new THREE.MeshStandardMaterial({
          color: 0x111827,
          metalness: 0.85,
          roughness: 0.2,
          emissive: new THREE.Color(pegColor),
          emissiveIntensity: 1.4
        });
        const pegMesh = new THREE.Mesh(pegGeo, pegMat);
        pegMesh.position.set(x, y, 0);
        pegMesh.rotation.x = Math.PI / 2;
        this.scene.add(pegMesh);

        const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0);
        const body = this.world.createRigidBody(bodyDesc);
        const colDesc = RAPIER.ColliderDesc.cylinder(0.9, 0.32).setRestitution(1.4);
        const collider = this.world.createCollider(colDesc, body);

        this.pegs.push({
          mesh: pegMesh,
          colliderHandle: collider.handle,
          isGreenClone: isGreenCloneRow,
          isRedLaser: isRedLaserPeg,
          x, y
        });
      }
    }

    this.createSleekRail(-6.2, 0, 0.35, 34, 1.2, pal.secondary_neon || '#00f3ff', 1);
    this.createSleekRail(6.2, 0, 0.35, 34, 1.2, pal.secondary_neon || '#00f3ff', -1);
    // Top & bottom containment bumpers with high pinball rebound
    this.createSleekHorizontalRail(0, -15.5, 12.8, 0.5, 1.2, pal.primary_neon, 1.35);
    this.createSleekHorizontalRail(0, 16.5, 12.8, 0.5, 1.2, pal.primary_neon, 1.35);
  }

  buildDualHemisphere() {
    const pal = this.config.color_palette;

    const faultGeo = new THREE.PlaneGeometry(16, 0.2);
    const faultMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const faultLine = new THREE.Mesh(faultGeo, faultMat);
    this.scene.add(faultLine);

    this.createSleekHorizontalRail(0, 15, 16, 0.35, 1.2, pal.primary_neon);
    this.createSleekHorizontalRail(0, -15, 16, 0.35, 1.2, pal.secondary_neon || '#ff5e00');

    // Outer Side Containment Walls
    this.createSleekRail(-8.0, 0, 0.40, 30.0, 1.4, pal.primary_neon, 1);
    this.createSleekRail(8.0, 0, 0.40, 30.0, 1.4, pal.primary_neon, -1);

    this.crushers = [];
    const crusherMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.92,
      roughness: 0.18,
      emissive: new THREE.Color(pal.secondary_neon || '#ff0055'),
      emissiveIntensity: 0.5
    });

    const leftMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 26, 4), crusherMat);
    this.scene.add(leftMesh);
    const leftBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(-7.6, 0, 0);
    const leftBody = this.world.createRigidBody(leftBodyDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.8, 13, 2).setRestitution(1.2), leftBody);

    const rightMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 26, 4), crusherMat);
    this.scene.add(rightMesh);
    const rightBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(7.6, 0, 0);
    const rightBody = this.world.createRigidBody(rightBodyDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.8, 13, 2).setRestitution(1.2), rightBody);

    this.crushers.push({ mesh: leftMesh, body: leftBody, side: -1 });
    this.crushers.push({ mesh: rightMesh, body: rightBody, side: 1 });

    // Two Rotating Red Plasma Saws sweeping along the center zero-G fault line
    this.plasmaSaws = [];
    const sawGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.35, 24);
    const sawMat = new THREE.MeshStandardMaterial({
      color: 0xff0033,
      emissive: 0xff0033,
      emissiveIntensity: 2.8,
      metalness: 0.9,
      roughness: 0.1
    });

    for (let s = 0; s < 2; s++) {
      const sawGroup = new THREE.Group();
      const blade = new THREE.Mesh(sawGeo, sawMat);
      blade.rotation.x = Math.PI / 2;
      sawGroup.add(blade);

      for (let t = 0; t < 6; t++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 3), sawMat);
        tooth.position.x = Math.cos((t / 6) * Math.PI * 2) * 0.95;
        tooth.position.y = Math.sin((t / 6) * Math.PI * 2) * 0.95;
        tooth.rotation.z = (t / 6) * Math.PI * 2 - Math.PI / 2;
        sawGroup.add(tooth);
      }

      const initialX = (s === 0 ? -3.5 : 3.5);
      sawGroup.position.set(initialX, 0, 0);
      this.scene.add(sawGroup);

      const sDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(initialX, 0, 0);
      const sBody = this.world.createRigidBody(sDesc);
      this.world.createCollider(RAPIER.ColliderDesc.ball(0.95).setRestitution(1.6), sBody);

      this.plasmaSaws.push({
        group: sawGroup,
        body: sBody,
        side: s === 0 ? -1 : 1,
        speed: (s === 0 ? 1 : -1) * 16.0
      });
    }

  }

  buildLevitatingBridge() {
    const pal = this.config.color_palette;
    if (this.bridgeTiles && this.bridgeTiles.length > 0) {
      for (const t of this.bridgeTiles) {
        if (t.mesh) this.scene.remove(t.mesh);
        if (t.body) this.world.removeRigidBody(t.body);
      }
    }
    this.bridgeTiles = [];
    const rows = 8;
    const tileW = 2.6;
    const tileH = 0.25;
    const tileD = 3.0;

    for (let r = 0; r < rows; r++) {
      const y = 10 - r * 3.2;
      const fakeSide = Math.random() < 0.5 ? 0 : 1;

      for (let c = 0; c < 2; c++) {
        const x = (c === 0 ? -1.7 : 1.7);
        const isFake = (c === fakeSide);

        const tileMat = new THREE.MeshPhysicalMaterial({
          color: isFake ? new THREE.Color(pal.secondary_neon || '#ff0055') : new THREE.Color(pal.primary_neon),
          transmission: 0.85,
          opacity: 0.85,
          transparent: true,
          roughness: 0.1,
          metalness: 0.1,
          ior: 1.5
        });

        const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(tileW, tileH, tileD), tileMat);
        tileMesh.position.set(x, y, 0);
        this.scene.add(tileMesh);

        const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0);
        const body = this.world.createRigidBody(bodyDesc);
        const colDesc = RAPIER.ColliderDesc.cuboid(tileW / 2, tileH / 2, tileD / 2).setRestitution(0.7);
        const collider = this.world.createCollider(colDesc, body);

        this.bridgeTiles.push({
          mesh: tileMesh,
          body,
          colliderHandle: collider.handle,
          isFake,
          shattered: false,
          x, y
        });
      }
    }
  }

  respawnWave(round = 2) {
    if (this.config.archetype === 'levitating_bridge') {
      this.buildLevitatingBridge();
    }
    this.contenders.forEach((c, idx) => {
      c.isAlive = true;
      c.mesh.visible = true;
      if (c.trailMesh) c.trailMesh.visible = true;
      if (c.badgeSprite) c.badgeSprite.visible = true;
      c.eliminatedFrame = null;
      c.trailPositionsHistory = [];
      const sx = ((idx - 1.5) * 1.8) + (Math.random() - 0.5) * 0.5;
      const sy = 14.0 + Math.random() * 2.0;
      c.body.setTranslation({ x: sx, y: sy, z: 0 }, true);
      c.body.setLinvel({ x: (Math.random() - 0.5) * 3.0, y: -6.0 - Math.random() * 4.0, z: 0 }, true);
      this.particles.burst(sx, sy, 0, c.color || '#00f3ff', 40, 2.0);
    });
  }

  createSleekRail(x, y, width, height, depth, neonColor, innerSide = 1) {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a, // Dark slate metallic rails
      metalness: 0.92,
      roughness: 0.18
    });
    const railGeo = new THREE.BoxGeometry(width, height, depth);
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.position.set(x, y, 0);
    railMesh.castShadow = true;
    this.scene.add(railMesh);

    const neonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(neonColor),
      emissive: new THREE.Color(neonColor),
      emissiveIntensity: 1.3 // Thin 0.12-unit glowing neon border
    });
    const neonGeo = new THREE.BoxGeometry(0.12, height, depth + 0.02);
    const neonMesh = new THREE.Mesh(neonGeo, neonMat);
    neonMesh.position.set(x + (innerSide * width * 0.45), y, 0);
    neonMesh.castShadow = true;
    this.scene.add(neonMesh);

    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0);
    const body = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setRestitution(0.9);
    this.world.createCollider(colDesc, body);
  }

  createSleekHorizontalRail(x, y, width, height, depth, neonColor, restitution = 0.9) {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.92,
      roughness: 0.18
    });
    const railMesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), railMat);
    railMesh.position.set(x, y, 0);
    railMesh.castShadow = true;
    this.scene.add(railMesh);

    const neonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(neonColor),
      emissive: new THREE.Color(neonColor),
      emissiveIntensity: 1.3
    });
    const neonMesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth + 0.02), neonMat);
    neonMesh.position.set(x, y + height * 0.45, 0);
    this.scene.add(neonMesh);

    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0);
    const body = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setRestitution(restitution);
    this.world.createCollider(colDesc, body);
  }

  spawnContenders() {
    if (['stair_tumbler_doom', 'country_flag_royale', 'industrial_shredder_asmr', 'supercar_mega_race'].includes(this.config.archetype)) {
      return;
    }

    const contenderConfigs = this.config.contenders || [];
    const isRingArchetype = (this.config.archetype === 'zero_g_containment_ring');

    contenderConfigs.forEach((c, idx) => {
      const radius = c.radius || 0.55;
      const geo = new THREE.SphereGeometry(radius, 32, 32);

      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(c.color),
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        emissive: new THREE.Color(c.color),
        emissiveIntensity: 0.35
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      const [sx, sy, sz] = c.spawnPos || [0, 0, 0];
      mesh.position.set(sx, sy, sz);
      this.scene.add(mesh);

      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(sx, sy, sz)
        .setLinearDamping(0.08)
        .setAngularDamping(0.15);

      const body = this.world.createRigidBody(bodyDesc);
      body.setAdditionalMass(c.mass || 1.0, true);

      if (this.config.archetype === 'singularity_orbit') {
        const dist = Math.sqrt(sx * sx + sy * sy) || 5.2;
        const orbitalSpeed = 3.8 + Math.random() * 0.8;
        // Tangential orbital velocity so spheres orbit cleanly and bounce off repulsor bumpers
        body.setLinvel({ x: (-sy / dist) * orbitalSpeed, y: (sx / dist) * orbitalSpeed, z: 0 }, true);
      } else if (isRingArchetype) {
        const angle = Math.random() * Math.PI * 2;
        const spd = 8.5 + Math.random() * 5.5;
        body.setLinvel({ x: Math.cos(angle) * spd, y: Math.sin(angle) * spd, z: 0 }, true);
      } else if (this.config.archetype === 'anti_gravity_pinball') {
        // High-velocity UPWARD launch into the pinball gauntlet pegs
        const vx = (Math.random() - 0.5) * 6.0;
        const vy = 20.0 + Math.random() * 6.0;
        body.setLinvel({ x: vx, y: vy, z: 0 }, true);
      } else if (this.config.archetype === 'dual_hemisphere_war') {
        const vx = (Math.random() - 0.5) * 5.0;
        const vy = sy > 0 ? -18.0 - Math.random() * 3.0 : 18.0 + Math.random() * 3.0;
        body.setLinvel({ x: vx, y: vy, z: 0 }, true);
      } else {
        // High-Velocity Downward Impulse (vy: -24.0, vx: ±5.0) ensuring Frame-1 explosive collisions
        const vx = (Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 3.5);
        const vy = -22.0 - Math.random() * 4.0;
        body.setLinvel({ x: vx, y: vy, z: 0 }, true);
      }

      const colDesc = RAPIER.ColliderDesc.ball(radius)
        .setRestitution(c.restitution || 0.95)
        .setFriction(0.3)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

      const collider = this.world.createCollider(colDesc, body);

      const maxTrailPoints = 18;
      const trailPositions = new Float32Array(maxTrailPoints * 3);
      const trailColors = new Float32Array(maxTrailPoints * 3);
      for (let p = 0; p < maxTrailPoints; p++) {
        trailPositions[p * 3 + 0] = sx;
        trailPositions[p * 3 + 1] = sy;
        trailPositions[p * 3 + 2] = sz;
      }

      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));

      const trailMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        linewidth: 2
      });

      const trailMesh = new THREE.Line(trailGeo, trailMat);
      this.scene.add(trailMesh);

      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 128;
      badgeCanvas.height = 128;
      const bCtx = badgeCanvas.getContext('2d');

      bCtx.beginPath();
      bCtx.arc(64, 64, 52, 0, Math.PI * 2);
      bCtx.fillStyle = 'rgba(8, 12, 22, 0.92)';
      bCtx.fill();
      bCtx.lineWidth = 8;
      bCtx.strokeStyle = c.color;
      bCtx.stroke();

      bCtx.fillStyle = '#ffffff';
      bCtx.font = '900 54px -apple-system, BlinkMacSystemFont, sans-serif';
      bCtx.textAlign = 'center';
      bCtx.textBaseline = 'middle';
      bCtx.fillText(String(idx + 1), 64, 66);

      const badgeTexture = new THREE.CanvasTexture(badgeCanvas);
      badgeTexture.colorSpace = THREE.SRGBColorSpace;
      badgeTexture.generateMipmaps = false;
      badgeTexture.minFilter = THREE.LinearFilter;
      const badgeMat = new THREE.SpriteMaterial({
        map: badgeTexture,
        transparent: true,
        depthTest: false
      });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(0.75, 0.75, 1);
      this.scene.add(badgeSprite);

      this.contenders.push({
        id: c.id,
        name: c.name,
        color: c.color,
        indexNum: idx + 1,
        radius,
        mesh,
        body,
        colliderHandle: collider.handle,
        isAlive: true,
        eliminatedFrame: null,
        velocity: 0,
        score: 0,
        scoreFlashTimer: 0,
        lastPointsAdded: 0,
        trailPositionsHistory: [],
        trailMesh,
        trailGeo,
        badgeSprite,
        stuckFrames: 0,
        lastAudioTriggerMs: -1000
      });
    });
  }

  // =========================================================================
  // PHYSICS PRE-WARM ENGINE (Eliminates dead drop start; frame 0 is already colliding)
  // =========================================================================
  prewarmSimulation(count = 45) {
    if (!this.world) return;
    const dt = 1 / 60;
    for (let i = 0; i < count; i++) {
      const t = i * dt;
      this.updateGravity(t);
      this.updateArchetypeMechanics(t, i);
      this.world.timestep = dt;
      this.world.step(this.eventQueue);
      if (this.activeConcept && this.activeConcept.update) {
        this.activeConcept.update(t, dt);
      }
    }
    // Retain physical velocities & positions, but clear accumulated audio collision events
    this.collisionEvents = [];
    window.collisionEvents = this.collisionEvents;
  }

  // =========================================================================
  // DETERMINISTIC FRAME STEPPER (window.stepSimulationFrame)
  // =========================================================================
  async stepSimulationFrame(frameIndex) {
    if (!this.isReady) return null;

    const dt = 1 / 60;
    const timeSec = frameIndex * dt;
    const timestampMs = Math.round(timeSec * 1000);

    // 1. Update Gravity & Detect Gravity Flip
    this.updateGravity(timeSec);

    // 2. Update Archetype Dynamic Mechanics
    this.updateArchetypeMechanics(timeSec, frameIndex);

    // 3. Step Rapier3D Physics
    this.world.timestep = dt;
    this.world.step(this.eventQueue);

    if (this.activeConcept) {
      this.activeConcept.update(timeSec, dt);
    }

    // 4. Process Collision Manifolds & Trigger Audio Notes + Score Points
    const collisionsThisFrame = this.processCollisionEvents(frameIndex, timestampMs);

    // 5. Sync Contender Meshes, Motion Trails, Badges & Calculate Centroid
    const activeContenders = [];
    const centroid = new THREE.Vector3(0, 0, 0);

    this.contenders.forEach((c) => {
      // Decrement score flash timer
      if (c.scoreFlashTimer && c.scoreFlashTimer > 0) {
        c.scoreFlashTimer--;
      }

      if (!c.isAlive) return;

      const pos = c.body.translation();
      const rot = c.body.rotation();
      c.mesh.position.set(pos.x, pos.y, pos.z);
      c.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);

      // Velocity Clamp & Physics Sanitization (prevents WASM overflow / NaN panics)
      const lv = c.body.linvel();
      if (isNaN(lv.x) || isNaN(lv.y) || isNaN(lv.z)) {
        c.body.setLinvel({ x: (Math.random() - 0.5) * 4.0, y: 12.0, z: 0 }, true);
        c.velocity = 12.0;
      } else {
        const rawSpeed = Math.sqrt(lv.x * lv.x + lv.y * lv.y + lv.z * lv.z);
        const maxSpeed = 28.0;
        if (rawSpeed > maxSpeed) {
          const factor = maxSpeed / rawSpeed;
          c.body.setLinvel({ x: lv.x * factor, y: lv.y * factor, z: 0 }, true);
          c.velocity = maxSpeed;
        } else {
          c.velocity = rawSpeed;
        }
      }

      // Global Anti-Stuck Watchdog: if speed < 0.45 for > 75 frames (1.25s), apply rescue impulse
      if (c.velocity < 0.45 && !this.winner) {
        c.stuckFrames = (c.stuckFrames || 0) + 1;
        if (c.stuckFrames > 75) {
          c.body.applyImpulse({ x: (0 - pos.x) * 1.8, y: 11.5, z: 0 }, true);
          this.particles.burst(pos.x, pos.y, pos.z, '#00f3ff', 35, 1.8);
          c.stuckFrames = 0;
        }
      } else {
        c.stuckFrames = 0;
      }

      // Update Motion Trail History
      c.trailPositionsHistory.push({ x: pos.x, y: pos.y, z: pos.z });
      if (c.trailPositionsHistory.length > 18) {
        c.trailPositionsHistory.shift();
      }

      const tLen = c.trailPositionsHistory.length;
      const positions = c.trailGeo.attributes.position.array;
      const colors = c.trailGeo.attributes.color.array;
      const baseCol = new THREE.Color(c.color);

      for (let i = 0; i < 18; i++) {
        const histIdx = Math.max(0, tLen - 1 - (17 - i));
        const p = c.trailPositionsHistory[histIdx] || pos;
        positions[i * 3 + 0] = p.x;
        positions[i * 3 + 1] = p.y;
        positions[i * 3 + 2] = p.z;

        const alpha = Math.pow(i / 17, 1.6);
        colors[i * 3 + 0] = baseCol.r * alpha;
        colors[i * 3 + 1] = baseCol.g * alpha;
        colors[i * 3 + 2] = baseCol.b * alpha;
      }
      c.trailGeo.attributes.position.needsUpdate = true;
      c.trailGeo.attributes.color.needsUpdate = true;

      // Update badge position
      c.badgeSprite.position.set(pos.x, pos.y + c.radius + 0.45, pos.z + 0.1);

      // Elimination Boundary Checks
      if (this.config.settings?.elimination_on_fall) {
        if (pos.y < -26 || pos.y > 38 || Math.abs(pos.x) > 22) {
          c.isAlive = false;
          c.eliminatedFrame = frameIndex;
          this.particles.burst(pos.x, pos.y, pos.z, c.color, 45, 1.8);
          c.mesh.visible = false;
          c.trailMesh.visible = false;
          c.badgeSprite.visible = false;

          let soundToPlay = 'bonk';
          if (!this.firstEliminationTriggered) {
            this.firstEliminationTriggered = true;
            soundToPlay = 'among_us'; // First knockout stinger!
          } else {
            const pool = ['bonk', 'bruh', 'emotional_damage', 'faaah'];
            soundToPlay = pool[frameIndex % pool.length];
          }

          this.collisionEvents.push({
            type: 'meme_sound',
            sound: soundToPlay,
            timestampMs,
            volume: 0.85,
            x: pos.x
          });
          return;
        }
      }

      centroid.add(c.mesh.position);
      activeContenders.push(c);
    });

    if (activeContenders.length > 0) {
      centroid.divideScalar(activeContenders.length);
    } else {
      centroid.set(0, -6, 0);
    }

    // Mid-Game Overdrive Twist (Upgrade 2: Mandatory retention spike at t = 12.0s / frame 720)
    const twistTime = this.config.overdrive_twist_time || this.config.overdriveTwistTime || 12.0;
    if (timeSec >= twistTime && !this.overdriveTriggered) {
      this.overdriveTriggered = true;
      console.log(`[Engine] ⚡ OVERDRIVE TWIST ACTIVATED at ${timeSec.toFixed(1)}s (frame ${frameIndex})!`);

      // 1. Center Screen Kinetic Warning Banner
      this.epicFlash = {
        text: '⚠️ 2X SPEED OVERDRIVE! ⚡🔥',
        timer: 75,
        maxTimer: 75,
        color: '#ff0055'
      };

      // 2. Audio Tension Spike (Sub-bass riser event for audio_synth.js)
      this.collisionEvents.push({
        type: 'overdrive_twist',
        isOverdrive: true,
        timestampMs,
        volume: 0.95
      });

      // 3. Kinetic Acceleration: Apply speed boost to contenders & concept
      if (this.activeConcept) {
        if (typeof this.activeConcept.triggerOverdrive === 'function') {
          this.activeConcept.triggerOverdrive();
        } else if (this.activeConcept.speedMultiplier !== undefined) {
          this.activeConcept.speedMultiplier = 2.0;
        }
      }

      this.contenders.forEach(c => {
        if (c.isAlive && c.body) {
          const lv = c.body.linvel();
          const bx = Math.max(-24, Math.min(24, lv.x * 1.4));
          const by = Math.max(-24, Math.min(24, lv.y * 1.4 - 3.5));
          c.body.setLinvel({ x: bx, y: by, z: 0 }, true);
          this.particles.burst(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z, '#ff0055', 25, 1.4);
        }
      });
    }

    // Zero-Survivor Failsafe & Winner Climax Lock in elimination modes (Minimum 50s rule)
    const isSingleSurvivorMode = ['gravity_inverter_tower', 'zero_g_containment_ring', 'singularity_orbit', 'dual_hemisphere_war', 'levitating_bridge'].includes(this.config.archetype);
    const minClimaxSec = 48.0;

    if (isSingleSurvivorMode && activeContenders.length <= 1 && timeSec < minClimaxSec) {
      if (!this.waveCooldown || timeSec >= this.waveCooldown) {
        this.currentRound = (this.currentRound || 1) + 1;
        this.waveCooldown = timeSec + 5.0;
        console.log(`[Engine] ⚡ ROUND ${this.currentRound} WAVE SPAWNING at ${timeSec.toFixed(1)}s!`);
        this.epicFlash = {
          text: `🔥 ROUND ${this.currentRound} CHALLENGE! 🔥`,
          timer: 90,
          maxTimer: 90,
          color: '#ff9f1c'
        };
        this.respawnWave(this.currentRound);
      }
    } else if (isSingleSurvivorMode && activeContenders.length === 1 && !this.winner && timeSec >= minClimaxSec) {
      this.winner = activeContenders[0];
      window.matchState = 'FINISHED';
      window.winningContender = { name: this.winner.name, color: this.winner.color };
      this.collisionEvents.push({
        type: 'meme_sound',
        sound: 'coin_ding',
        timestampMs,
        volume: 0.90
      });
      this.particles.burst(this.winner.mesh.position.x, this.winner.mesh.position.y, this.winner.mesh.position.z, '#ffd700', 150, 4.0);
      this.particles.burst(this.winner.mesh.position.x, this.winner.mesh.position.y + 0.5, this.winner.mesh.position.z, '#00f3ff', 50, 3.0);
      this.epicFlash = {
        text: `🏆 ${this.winner.name.toUpperCase()} WINS! 🏆`,
        timer: 180,
        maxTimer: 180,
        color: '#ffd700'
      };
    }

    // 6. Camera Centroid Rig & Dynamic Punch-In Rig (Frames 0 to 90 / 0.0s to 1.5s)
    const punchInFrames = 90;
    let punchScale = 1.0;
    let dutchAngleRad = 0.0;
    if (frameIndex < punchInFrames) {
      const p = frameIndex / punchInFrames;
      // easeOutCubic: 1 - Math.pow(1 - p, 3)
      const ease = 1 - Math.pow(1 - p, 3);
      // Zoom from 0.48 (2.2x closer) up to 1.0 (normal)
      const baseDistMult = this.config.cameraPunchInMultiplier ? (1.0 / this.config.cameraPunchInMultiplier) : 0.48;
      punchScale = baseDistMult + (1.0 - baseDistMult) * ease;
      // 12-degree Dutch tilt (0.2094 rad) easing smoothly to 0.0 rad
      dutchAngleRad = (12.0 * Math.PI / 180.0) * (1.0 - ease);
    }

    if (this.winner && (!this.activeConcept || !this.activeConcept.getCameraTarget)) {
      // Smoothly lerp camera to frame the winning sphere (1.4x zoom in)
      const winPos = this.winner.body ? this.winner.body.translation() : this.winner.mesh.position;
      this.camera.position.lerp(new THREE.Vector3(winPos.x, winPos.y, 11.5), 0.12);
      this.camera.lookAt(winPos.x, winPos.y, 0);
    } else if (this.activeConcept && this.activeConcept.getCameraTarget) {
      const targetPos = this.activeConcept.getCameraTarget();
      const lookAtPos = this.activeConcept.getCameraLookAt ? this.activeConcept.getCameraLookAt() : targetPos;
      if (frameIndex < punchInFrames) {
        // Scaled offset for 2.2x close punch-in
        const camOffset = new THREE.Vector3().subVectors(targetPos, lookAtPos).multiplyScalar(punchScale);
        this.camera.position.copy(lookAtPos).add(camOffset);
        this.camera.lookAt(lookAtPos);
      } else if (this.config.archetype === 'stair_tumbler_doom' || this.config.archetype === 'country_flag_royale' || this.config.archetype === 'supercar_mega_race') {
        this.camera.position.copy(targetPos);
        this.camera.lookAt(lookAtPos);
      } else {
        this.camera.position.lerp(targetPos, 0.25);
        if (!this.lastLookAt) this.lastLookAt = lookAtPos.clone();
        this.lastLookAt.lerp(lookAtPos, 0.25);
        this.camera.lookAt(this.lastLookAt);
      }
    } else {
      // Clamp camera.position.y so lowest floor border never rises above bottom 12% of viewport (y_screen >= -8.5)
      const targetY = Math.max(-8.5, Math.min(12, centroid.y + 1.2));
      this.cameraTarget.lerp(new THREE.Vector3(centroid.x * 0.4, targetY, 0), 0.08);

      let shakeOffsetX = 0;
      let shakeOffsetY = 0;
      if (this.cameraShakeFrames > 0) {
        this.cameraShakeFrames--;
        shakeOffsetX = (Math.random() - 0.5) * this.cameraShake;
        shakeOffsetY = (Math.random() - 0.5) * this.cameraShake;
        this.cameraShake *= 0.85;
      }

      const baseCamZ = this.config.settings?.camera_z || 21.0;
      const finalCamZ = baseCamZ * punchScale;
      this.camera.position.x = this.cameraTarget.x * 0.5 + shakeOffsetX;
      this.camera.position.y = Math.max(-8.5, this.cameraTarget.y + shakeOffsetY);
      this.camera.position.z = finalCamZ;
      this.camera.lookAt(this.cameraTarget.x * 0.25, this.camera.position.y, 0);
    }

    if (dutchAngleRad > 0.0001) {
      this.camera.rotation.z += dutchAngleRad;
    }

    // High Optical Flow Neon Speed-Line Parallax Advance
    if (this.speedGridTex) {
      this.speedGridTex.offset.y += 0.015;
    }

    // Screen projection for Eye-Tracking Callout ("WATCH THIS ONE 👀")
    let targetSphereScreen = null;
    if (frameIndex < 108) {
      const candidate = (this.contenders && this.contenders.length > 0)
        ? (this.contenders.find(c => c.isAlive) || this.contenders[0])
        : (this.activeConcept?.safe ? this.activeConcept.safe : null);

      if (candidate) {
        const meshObj = candidate.mesh || (candidate.position ? candidate : null);
        if (meshObj && meshObj.position) {
          const worldPos = meshObj.position.clone();
          worldPos.project(this.camera);
          if (worldPos.z < 1.0) {
            targetSphereScreen = {
              x: ((worldPos.x + 1) / 2) * this.width,
              y: ((-worldPos.y + 1) / 2) * this.height
            };
          }
        }
      }
    }

    // 7. Update Shockwave, Chevrons & 3D Floating Score Texts
    this.updateShockwaveAndChevrons();
    if (this.floatingTexts) {
      this.floatingTexts.update();
    }

    // 8. Update Particles & 3D Hologram Billboard
    this.particles.update(dt);
    if (this.billboard) {
      this.billboard.update(timeSec);
    }

    // Drift ambient dust particles
    if (this.dustParticles) {
      const dPos = this.dustParticles.geometry.attributes.position.array;
      for (let i = 0; i < dPos.length / 3; i++) {
        dPos[i * 3 + 1] += (this.lastGravityY < 0 ? -0.012 : 0.012);
        if (dPos[i * 3 + 1] < -18) dPos[i * 3 + 1] = 18;
        if (dPos[i * 3 + 1] > 18) dPos[i * 3 + 1] = -18;
      }
      this.dustParticles.geometry.attributes.position.needsUpdate = true;
    }

    // 9. Render Post-Processed WebGL Scene
    this.composer.render();

    // 10. Render 2D Retention HUD Overlay with Flashing Scores
    const nextFlipInfo = this.getNextFlipInfo(timeSec);
    const showSponsorCallout = (
      (timeSec >= 24.5 && timeSec <= 28.0) ||
      (timeSec >= 49.5 && timeSec <= 53.0)
    );

    this.hud.render({
      config: this.config,
      timeSec,
      frameIndex,
      nextFlipTime: nextFlipInfo.time,
      nextFlipProgress: nextFlipInfo.progress,
      activeContenders,
      allContenders: this.contenders,
      showSponsorCallout,
      epicFlash: this.epicFlash,
      activeConcept: this.activeConcept,
      targetSphereScreen
    });

    // 11. Composite WebGL Canvas + HUD Canvas onto Output Canvas
    this.outputCtx.drawImage(this.renderer.domElement, 0, 0);
    this.outputCtx.drawImage(this.hud.canvas, 0, 0);

    const imageBase64 = this.outputCanvas.toDataURL('image/jpeg', 0.92);

    const isMatchFinished = window.matchState === 'FINISHED' || (this.winner !== null && this.winner !== undefined);
    return {
      frameIndex,
      timestampMs,
      activeCount: activeContenders.length,
      collisionsCount: collisionsThisFrame.length,
      matchState: isMatchFinished ? 'FINISHED' : 'RUNNING',
      winner: window.winningContender || (this.winner ? { name: this.winner.name, emoji: this.winner.emoji, code: this.winner.code } : null),
      imageBase64
    };
  }

  updateGravity(timeSec) {
    if (!this.gravitySchedule || this.gravitySchedule.length === 0) return;
    let target = this.gravitySchedule[0];
    for (let i = 0; i < this.gravitySchedule.length; i++) {
      if (timeSec >= this.gravitySchedule[i].time) {
        target = this.gravitySchedule[i];
      }
    }

    const prevY = this.world.gravity.y;
    this.world.gravity = { x: target.x, y: target.y, z: target.z };

    if (Math.abs(target.y - prevY) > 2.0 && this.lastGravityY !== null) {
      const direction = target.y > prevY ? 'up' : 'down';
      this.triggerGravityShiftFeedback(direction);
    }
    this.lastGravityY = target.y;
  }

  getNextFlipInfo(timeSec) {
    if (!this.gravitySchedule || this.gravitySchedule.length <= 1) {
      return { time: 999, progress: 1.0 };
    }
    for (let i = 0; i < this.gravitySchedule.length; i++) {
      const g = this.gravitySchedule[i];
      if (g.time > timeSec) {
        const prevTime = i > 0 ? this.gravitySchedule[i - 1].time : 0;
        const duration = g.time - prevTime;
        const progress = (timeSec - prevTime) / duration;
        return { time: g.time, progress: Math.max(0, Math.min(1, progress)) };
      }
    }
    return { time: 999, progress: 1.0 };
  }

  updateArchetypeMechanics(timeSec, frameIndex) {
    const arch = this.config.archetype;

    if (arch === 'gravity_inverter_tower') {
      this.dynamicObstacles.forEach((obs) => {
        if (obs.type === 'sweeper') {
          const angle = timeSec * obs.speed;
          const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
          obs.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
          obs.mesh.position.set(0, obs.baseY, 0);
          obs.mesh.quaternion.copy(q);
        }
      });
      if (this.ceilingPortal) {
        this.ceilingPortal.rotation.z += 0.04;
      }
    } else if (arch === 'zero_g_containment_ring') {
      if (this.ringParentBody) {
        const ringRot = timeSec * 0.45;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ringRot);
        this.ringParentBody.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
        this.ringMeshes.forEach(mesh => {
          mesh.rotation.z += 0.045;
        });
      }
    } else if (arch === 'singularity_orbit') {
      // Dynamic gravitational ramp: gentle early orbit, ramping up steadily after 18s
      const rampProgress = Math.min(1.0, Math.max(0.0, (timeSec - 18.0) / 28.0));
      const G = 6.0 + rampProgress * 32.0; // Ramps from 6.0 up to 38.0
      const activeAlive = this.contenders.filter(c => c.isAlive);

      this.contenders.forEach((c) => {
        if (!c.isAlive) return;
        const pos = c.body.translation();
        const distSq = pos.x * pos.x + pos.y * pos.y + pos.z * pos.z;
        const dist = Math.sqrt(distSq);

        // Zero-Survivor Failsafe: If activeAlive.length === 1, do NOT kill last standing sphere!
        // Shrunk kill-zone radius: 0.72 units (tightly inside the visual black hole core)
        if (dist < 0.72 && activeAlive.length > 1) {
          c.isAlive = false;
          c.mesh.visible = false;
          c.trailMesh.visible = false;
          c.badgeSprite.visible = false;
          this.particles.burst(pos.x, pos.y, pos.z, c.color, 75, 2.5);
          this.cameraShake = 0.6;
          this.cameraShakeFrames = 6;
          this.floatingTexts.spawn(pos.x, pos.y, pos.z, 0, 'DESTROYED!');
        } else {
          const forceMag = G / (distSq + 2.5);
          const dirX = -pos.x / dist;
          const dirY = -pos.y / dist;
          c.body.applyImpulse({ x: dirX * forceMag * (1 / 60), y: dirY * forceMag * (1 / 60), z: 0 }, true);

          // Accretion disk magnetic cushion: protects spheres from plunging straight into core early on
          if (dist < 1.7 && dist >= 0.72) {
            const cushionStrength = Math.max(0, (1.7 - dist) * (18.0 - G * 0.48));
            if (cushionStrength > 0) {
              c.body.applyImpulse({ x: -dirX * cushionStrength * (1 / 60), y: -dirY * cushionStrength * (1 / 60), z: 0 }, true);
            }
          }

          // Subtle tangential orbital momentum conservation so spheres orbit smoothly
          if (dist > 1.4 && dist < 8.8) {
            const tanX = -dirY;
            const tanY = dirX;
            c.body.applyImpulse({ x: tanX * 0.50 * (1 / 60), y: tanY * 0.50 * (1 / 60), z: 0 }, true);
          }
        }
      });

      if (this.orbitBumpers) {
        this.orbitBumpers.forEach((b) => {
          b.angle += b.speed * (1 / 60);
          const bx = Math.cos(b.angle) * b.radius;
          const by = Math.sin(b.angle) * b.radius;
          b.body.setNextKinematicTranslation({ x: bx, y: by, z: 0 });
          b.mesh.position.set(bx, by, 0);
        });
      }

      if (this.accretionDisk) {
        this.accretionDisk.rotation.z += 0.05;
      }
    } else if (arch === 'anti_gravity_pinball') {
      const lateralWind = Math.sin(timeSec * 2.0) * 2.5;
      this.contenders.forEach((c) => {
        if (!c.isAlive) return;
        c.body.applyImpulse({ x: lateralWind * (1 / 60), y: 0, z: 0 }, true);
      });
    } else if (arch === 'dual_hemisphere_war') {
      const activeAlive = this.contenders.filter(c => c.isAlive);

      this.contenders.forEach((c) => {
        if (!c.isAlive) return;
        const pos = c.body.translation();
        const hemisphereGravityY = pos.y > 0 ? -18.0 : 18.0;
        c.body.applyImpulse({ x: 0, y: hemisphereGravityY * (1 / 60) * (c.mass || 1.0), z: 0 }, true);

        // Turbulent vortex wave along y = 0 applied every 4.0 seconds
        if (Math.abs(pos.y) < 2.0 && frameIndex % 60 === (c.indexNum * 5) % 60) {
          const tossDir = (Math.sin(timeSec * 1.57 + pos.x) > 0 ? 1 : -1);
          c.body.applyImpulse({
            x: (Math.random() - 0.5) * 6.0,
            y: tossDir * (12.0 + Math.random() * 6.0),
            z: 0
          }, true);
          this.particles.burst(pos.x, pos.y, pos.z, '#ff0055', 18, 1.4);
        }

        // Laser Kill Gate on left and right edges (x < -7.1 or x > 7.1 near y = 0)
        if (Math.abs(pos.x) > 7.1 && Math.abs(pos.y) < 2.2 && activeAlive.length > 1) {
          c.isAlive = false;
          c.mesh.visible = false;
          c.trailMesh.visible = false;
          c.badgeSprite.visible = false;
          this.particles.burst(pos.x, pos.y, pos.z, '#ff0033', 60, 2.2);
          this.floatingTexts.spawn(pos.x, pos.y, pos.z, 0, 'LASER SLICED!');
        }
      });

      // Update Crushers
      if (this.crushers) {
        const squeeze = Math.sin(timeSec * 0.75) * 2.2;
        this.crushers.forEach((cr) => {
          const posX = cr.side * (7.6 - squeeze);
          cr.body.setNextKinematicTranslation({ x: posX, y: 0, z: 0 });
          cr.mesh.position.set(posX, 0, 0);
        });
      }

      // Update Rotating Red Plasma Saws: sweep horizontally back and forth along y = 0
      if (this.plasmaSaws) {
        this.plasmaSaws.forEach(ps => {
          const sweepX = ps.side * (4.2 + Math.sin(timeSec * 1.35) * 2.5);
          ps.group.position.set(sweepX, 0, 0);
          ps.group.rotation.z += ps.speed * (1 / 60);
          ps.body.setNextKinematicTranslation({ x: sweepX, y: 0, z: 0 });

          // Saws eliminate balls on contact (failsafe preserves last survivor)
          if (activeAlive.length > 1) {
            this.contenders.forEach(c => {
              if (!c.isAlive) return;
              const cp = c.body.translation();
              const dx = cp.x - sweepX;
              const dy = cp.y;
              if (Math.sqrt(dx * dx + dy * dy) < 0.76) {
                c.isAlive = false;
                c.mesh.visible = false;
                c.trailMesh.visible = false;
                c.badgeSprite.visible = false;
                this.particles.burst(cp.x, cp.y, cp.z, '#ff0033', 75, 2.4);
                this.cameraShake = 0.5;
                this.cameraShakeFrames = 5;
                this.floatingTexts.spawn(cp.x, cp.y, cp.z, 0, 'SAW ELIMINATED!');
              }
            });
          }
        });
      }
    }
  }

  processCollisionEvents(frameIndex, timestampMs) {
    const collisionsThisFrame = [];
    const audioScale = this.config.audio_scale || [440, 554, 659, 880];

    if (!this.lastCollisionDebounceMap) {
      this.lastCollisionDebounceMap = new Map();
    }

    this.eventQueue.drainCollisionEvents((handle1, handle2, started) => {
      if (!started) return;

      // Debounce collisions between the exact same pair within 45ms to eliminate machine-gun buzzing
      const pairKey = `${Math.min(handle1, handle2)}_${Math.max(handle1, handle2)}`;
      const lastHitTime = this.lastCollisionDebounceMap.get(pairKey) || 0;
      if (timestampMs - lastHitTime < 45) return;
      this.lastCollisionDebounceMap.set(pairKey, timestampMs);

      const c1 = this.contenders.find(c => c.colliderHandle === handle1) ||
                 this.activeConcept?.countries?.find(c => c.colliderHandle === handle1) ||
                 this.activeConcept?.cars?.find(c => c.colliderHandle === handle1);
      const c2 = this.contenders.find(c => c.colliderHandle === handle2) ||
                 this.activeConcept?.countries?.find(c => c.colliderHandle === handle2) ||
                 this.activeConcept?.cars?.find(c => c.colliderHandle === handle2);

      let impactVelocity = 4.0;
      let contactPos = new THREE.Vector3(0, 0, 0);
      let burstColor = this.config.color_palette.primary_neon;

      if (c1 && (c1.isAlive !== false)) {
        const lv = c1.body.linvel();
        impactVelocity = Math.max(impactVelocity, Math.sqrt(lv.x * lv.x + lv.y * lv.y + lv.z * lv.z));
        contactPos.copy(c1.mesh.position);
        burstColor = c1.color || burstColor;

        if (this.config.settings?.speed_boost_factor > 1.0) {
          const boost = this.config.settings.speed_boost_factor;
          c1.body.setLinvel({ x: lv.x * boost, y: lv.y * boost, z: lv.z * boost }, true);
        }
      }

      if (c2 && (c2.isAlive !== false)) {
        const lv = c2.body.linvel();
        impactVelocity = Math.max(impactVelocity, Math.sqrt(lv.x * lv.x + lv.y * lv.y + lv.z * lv.z));
        contactPos.copy(c2.mesh.position);
      }

      // Calculate Epic Score Points
      let pointsAwarded = 100;
      let scoreLabel = '+100';

      if (impactVelocity > 13.0) {
        pointsAwarded = 500;
        scoreLabel = 'CRITICAL!';
        this.epicFlash = {
          text: `💥 CRITICAL HIT! +${pointsAwarded} PTS`,
          timer: 20,
          maxTimer: 20,
          color: '#ff0055'
        };
      } else if (impactVelocity > 8.0) {
        pointsAwarded = 250;
        scoreLabel = '+250';
      }

      if (c1 && c1.isAlive) {
        c1.score = (c1.score || 0) + pointsAwarded;
        c1.scoreFlashTimer = 18;
        c1.lastPointsAdded = pointsAwarded;
      }
      if (c2 && c2.isAlive) {
        c2.score = (c2.score || 0) + pointsAwarded;
        c2.scoreFlashTimer = 18;
        c2.lastPointsAdded = pointsAwarded;
      }

      // Spawn in-world 3D floating score text (suppressed for country royale and supercar race to keep visuals clean)
      if (this.config.archetype !== 'country_flag_royale' && this.config.archetype !== 'supercar_mega_race') {
        this.floatingTexts.spawn(contactPos.x, contactPos.y, contactPos.z, pointsAwarded, scoreLabel);
      }

      // Archetype specific collision logic
      if (this.config.archetype === 'levitating_bridge') {
        const tile = this.bridgeTiles?.find(t => t.colliderHandle === handle1 || t.colliderHandle === handle2);
        if (tile && tile.isFake && !tile.shattered) {
          tile.shattered = true;
          this.world.removeCollider(this.world.getCollider(tile.colliderHandle), true);
          this.scene.remove(tile.mesh);
          this.particles.burst(tile.x, tile.y, 0, '#ff0055', 50, 2.0);
          this.cameraShake = 0.4;
          this.cameraShakeFrames = 5;
          this.floatingTexts.spawn(tile.x, tile.y, 0, 0, 'SHATTERED!');
        }
      }

      if (this.config.archetype === 'anti_gravity_pinball') {
        const peg = this.pegs?.find(p => p.colliderHandle === handle1 || p.colliderHandle === handle2);
        // Pegs are created before contenders, so the peg is always handle1: take the ball from whichever side is a contender
        const ball = (c1 && c1.isAlive) ? c1 : ((c2 && c2.isAlive) ? c2 : null);
        if (peg && ball) {
          if (peg.isRedLaser) {
            const aliveCount = this.contenders.filter(c => c.isAlive).length;
            if (aliveCount > 1) {
              ball.isAlive = false;
              ball.mesh.visible = false;
              ball.trailMesh.visible = false;
              ball.badgeSprite.visible = false;
              this.particles.burst(peg.x, peg.y, 0, '#ff0033', 60, 2.2);
              this.cameraShake = 0.5;
              this.cameraShakeFrames = 6;
              this.floatingTexts.spawn(peg.x, peg.y, 0, 0, 'VAPORIZED!');
            } else {
              // Last survivor deflects with a warning spark and near miss text
              ball.body.applyImpulse({ x: (Math.random() - 0.5) * 8.0, y: -14.0, z: 0 }, true);
              this.particles.burst(peg.x, peg.y, 0, '#ffaa00', 35, 1.6);
              this.floatingTexts.spawn(peg.x, peg.y, 0, 0, 'NEAR MISS! ⚠️');
            }
          } else if (peg.isGreenClone) {
            const now = timestampMs;
            if (!peg.lastCloneMs || (now - peg.lastCloneMs >= 1000)) {
              peg.lastCloneMs = now;
              ball.score = (ball.score || 0) + 500;
              ball.scoreFlashTimer = 22;
              ball.lastPointsAdded = 500;
              this.floatingTexts.spawn(peg.x, peg.y, 0, 500, 'CLONE +500');
              const aliveCount = this.contenders.filter(c => c.isAlive).length;
              if (aliveCount < 14) {
                this.cloneContender(ball, peg.x, peg.y);
              }
            }
          }
        }
      }

      const noteIdx = Math.abs(Math.round(impactVelocity * 3) + frameIndex) % audioScale.length;
      const noteFreq = audioScale[noteIdx];

      this.particles.burst(contactPos.x, contactPos.y, contactPos.z, burstColor, 20, 1.0);
      if (impactVelocity > 10.0) {
        this.cameraShake = Math.min(0.5, impactVelocity * 0.03);
        this.cameraShakeFrames = 4;
      }

      // Mandatory Audio Cooldown Gates:
      // 1. Velocity gate: impactVelocity > 2.2
      // 2. Global note cooldown: timestampMs - this.lastGlobalAudioMs >= 28
      // 3. Per-ball cooldown: timestampMs - ball.lastAudioTriggerMs >= 110
      const c1Ready = !c1 || (timestampMs - (c1.lastAudioTriggerMs ?? -1000) >= 110);
      const c2Ready = !c2 || (timestampMs - (c2.lastAudioTriggerMs ?? -1000) >= 110);
      const globalReady = !this.lastGlobalAudioMs || (timestampMs - this.lastGlobalAudioMs >= 28);
      const velocityReady = impactVelocity > 2.2;

      if (velocityReady && globalReady && (c1Ready || c2Ready)) {
        this.lastGlobalAudioMs = timestampMs;
        if (c1) c1.lastAudioTriggerMs = timestampMs;
        if (c2) c2.lastAudioTriggerMs = timestampMs;

        const event = {
          frame: frameIndex,
          timestampMs,
          velocity: Math.round(impactVelocity * 10) / 10,
          noteFreq,
          x: Math.round(contactPos.x * 10) / 10,
          y: Math.round(contactPos.y * 10) / 10,
          z: Math.round(contactPos.z * 10) / 10,
          contenderA: c1?.name || null,
          contenderB: c2?.name || null
        };

        this.collisionEvents.push(event);
        collisionsThisFrame.push(event);
      }
    });

    return collisionsThisFrame;
  }

  cloneContender(parent, pegX, pegY) {
    const cloneId = `clone_${this.contenders.length + 1}`;
    const radius = Math.max(0.42, parent.radius * 0.88);
    const geo = new THREE.SphereGeometry(radius, 24, 24);
    const mat = parent.mesh.material.clone();
    const mesh = new THREE.Mesh(geo, mat);

    // Spawn cleanly offset from parent and peg to prevent narrow-phase interpenetration panics
    const parentPos = parent.body.translation();
    const dirX = parentPos.x >= pegX ? 1 : -1;
    const spawnX = Math.max(-5.2, Math.min(5.2, parentPos.x + dirX * (radius * 2.2)));
    const spawnY = Math.max(-13.0, Math.min(14.0, parentPos.y + (Math.random() - 0.5) * 1.2));

    mesh.position.set(spawnX, spawnY, 0);
    this.scene.add(mesh);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnX, spawnY, 0)
      .setLinearDamping(0.1)
      .setAngularDamping(0.15);
    const body = this.world.createRigidBody(bodyDesc);
    body.setAdditionalMass(parent.mass || 1.0, true);

    const parentLv = parent.body.linvel();
    body.setLinvel({
      x: dirX * (5.0 + Math.random() * 4.0),
      y: Math.max(-8.0, Math.min(16.0, (parentLv.y || 8.0) + (Math.random() - 0.5) * 4.0)),
      z: 0
    }, true);

    const colDesc = RAPIER.ColliderDesc.ball(radius)
      .setRestitution(1.1)
      .setFriction(0.2)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const collider = this.world.createCollider(colDesc, body);

    // Own trail geometry and badge: sharing the parent's made both balls write the same buffers every frame
    const trailGeo = parent.trailGeo.clone();
    const trailMesh = new THREE.Line(trailGeo, parent.trailMesh.material);
    this.scene.add(trailMesh);
    const badgeSprite = parent.badgeSprite.clone();
    this.scene.add(badgeSprite);

    this.contenders.push({
      id: cloneId,
      name: `${parent.name} II`,
      color: parent.color,
      radius,
      mesh,
      body,
      colliderHandle: collider.handle,
      isAlive: true,
      eliminatedFrame: null,
      velocity: 8.0,
      score: parent.score || 0,
      scoreFlashTimer: 18,
      lastPointsAdded: 500,
      trailPositionsHistory: [],
      trailMesh,
      trailGeo,
      badgeSprite
    });

    this.particles.burst(x, y, 0, '#22c55e', 35, 1.5);
  }
}

window.initAntiGravityEngine = async function(config) {
  const engine = new AntiGravityEngine();
  await engine.init(config);
  window.__ENGINE__ = engine;
  window.stepSimulationFrame = (frameIndex) => engine.stepSimulationFrame(frameIndex);
  window.prewarmSimulation = (count) => engine.prewarmSimulation(count);
  return true;
};
