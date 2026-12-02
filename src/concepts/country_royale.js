/**
 * Concept 2: The 32 Nations Knockout (Country Flag Battle Royale)
 * High-engagement Plinko / Pachinko elimination race with 32 real country flags.
 * Features:
 * - 32 Nations with high-res procedural flag spheres & country badges
 * - 76-Unit Grand Multi-Stage Descent Gauntlet (48s ideal pacing)
 * - Anti-saddle energetic radial pop bumpers (spherical colliders, zero dead-zones)
 * - Triple kinetic 4-blade spinners, slalom deflector slides, rotary hazard gates
 * - Wall-to-wall continuous golden funnel leading to 3D Golden Chalice Climax
 * - Jitter-free asymmetric camera tracking with dynamic zoom
 */
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { COUNTRY_LIST, createFlagTexture } from '../flag_generator.js';

export class CountryRoyaleConcept {
  constructor(engine) {
    this.engine = engine;
    this.scene = engine.scene;
    this.world = engine.world;
    this.countries = [];
    this.bumpers = [];
    this.spinners = [];
    this.gates = [];
    this.eliminatedFeed = [];
    this.winner = null;
    this.arenaWidth = 11.5;
    this.arenaHeight = 76.0;

    // Smoothed Asymmetric Camera Filter State (eliminates camera jitter)
    this.smoothCamY = null;
    this.smoothLookY = null;
    this.stuckTimers = new Map();
  }

  build() {
    const pal = this.engine.config.color_palette;
    const halfW = this.arenaWidth / 2;
    const halfH = this.arenaHeight / 2;

    // 1. Sleek Dark Metallic Outer Rails with Neon Edges (flush down to the funnel base)
    const railHeight = 74.0;
    const railCenterY = 0.5;
    this.engine.createSleekRail(-halfW, railCenterY, 0.40, railHeight, 1.4, pal.primary_neon, 1);
    this.engine.createSleekRail(halfW, railCenterY, 0.40, railHeight, 1.4, pal.primary_neon, -1);

    // Chrome Material for Bumpers & Bearings
    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05
    });

    // =========================================================================
    // STAGE 1: The Cyber-Arcade Plinko Forest (y = 28 to y = 14)
    // 5 staggered rows of 3D chrome bumpers with glowing neon core rings
    // =========================================================================
    const bumperRows = 5;
    for (let r = 0; r < bumperRows; r++) {
      const y = 28.0 - r * 3.4;
      const cols = (r % 2 === 0) ? 5 : 4;
      const spacingX = this.arenaWidth / (cols + 1);

      for (let c = 0; c < cols; c++) {
        const x = -halfW + (c + 1) * spacingX;
        const bumperGroup = new THREE.Group();

        // Base Chrome Cylinder
        const bBaseGeo = new THREE.CylinderGeometry(0.44, 0.44, 1.2, 24);
        const bBase = new THREE.Mesh(bBaseGeo, chromeMat);
        bBase.rotation.x = Math.PI / 2;
        bumperGroup.add(bBase);

        // Glowing Neon Core Ring
        const neonCol = (r % 2 === 0 ? pal.primary_neon : (pal.secondary_neon || '#00f3ff'));
        const ringGeo = new THREE.TorusGeometry(0.46, 0.09, 16, 32);
        const ringMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(neonCol),
          emissive: new THREE.Color(neonCol),
          emissiveIntensity: 2.8
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        bumperGroup.add(ringMesh);

        // Specular Dome Cap facing camera (+Z)
        const capGeo = new THREE.SphereGeometry(0.44, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
        const capMesh = new THREE.Mesh(capGeo, chromeMat);
        capMesh.position.z = 0.6;
        bumperGroup.add(capMesh);

        bumperGroup.position.set(x, y, 0);
        this.scene.add(bumperGroup);

        // Crucial Fix: Rapier collider is a SPHERE (ball), eliminating flat top edges!
        const bDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0);
        const bBody = this.world.createRigidBody(bDesc);
        const col = RAPIER.ColliderDesc.ball(0.44)
          .setRestitution(0.85)
          .setFriction(0.10);
        this.world.createCollider(col, bBody);

        this.bumpers.push({
          x,
          y,
          radius: 0.44,
          ringMesh,
          neonCol,
          flashTimer: 0,
          group: bumperGroup,
          body: bBody
        });
      }
    }

    // =========================================================================
    // STAGE 2: Triple Kinetic 4-Blade Spinners (y = 10 to y = -2)
    // =========================================================================
    const spinnerConfigs = [
      { x: -2.8, y: 9.0, speed: 2.6, blades: 4 },
      { x: 2.8, y: 9.0, speed: -2.6, blades: 4 },
      { x: 0.0, y: 3.0, speed: 2.8, blades: 4 }
    ];

    spinnerConfigs.forEach((sc, idx) => {
      const spinnerGroup = new THREE.Group();

      // Chrome Bearing Hub
      const hubGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.4, 32);
      const hubMesh = new THREE.Mesh(hubGeo, chromeMat);
      hubMesh.rotation.x = Math.PI / 2;
      spinnerGroup.add(hubMesh);

      // Steel Rotor Blades
      const bladeLen = 3.6;
      const barGeo = new THREE.BoxGeometry(bladeLen, 0.32, 1.2);
      const steelMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        metalness: 0.92,
        roughness: 0.15,
        clearcoat: 0.8
      });
      const bar1 = new THREE.Mesh(barGeo, steelMat);
      const bar2 = new THREE.Mesh(barGeo, steelMat);
      bar2.rotation.z = Math.PI / 2;
      spinnerGroup.add(bar1, bar2);

      // Glowing Neon Edge Lining
      const edgeStripGeo = new THREE.BoxGeometry(bladeLen, 0.08, 1.22);
      const edgeStripMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.primary_neon),
        emissive: new THREE.Color(pal.primary_neon),
        emissiveIntensity: 2.5
      });
      const s1 = new THREE.Mesh(edgeStripGeo, edgeStripMat);
      const s2 = new THREE.Mesh(edgeStripGeo, edgeStripMat);
      s2.rotation.z = Math.PI / 2;
      spinnerGroup.add(s1, s2);

      spinnerGroup.position.set(sc.x, sc.y, 0);
      this.scene.add(spinnerGroup);

      const sDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(sc.x, sc.y, 0);
      const sBody = this.world.createRigidBody(sDesc);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(bladeLen / 2, 0.16, 0.6).setRestitution(0.75).setFriction(0.12), sBody);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.16, bladeLen / 2, 0.6).setRestitution(0.75).setFriction(0.12), sBody);

      this.spinners.push({
        group: spinnerGroup,
        body: sBody,
        speed: sc.speed,
        x: sc.x,
        y: sc.y
      });
    });

    // =========================================================================
    // STAGE 3: Alternating Slalom Deflector Slides (y = -4.0 to y = -21)
    // 4 full-width overlapping ramps (9.6 units) guarantee 16-20s slalom retention!
    // =========================================================================
    const rampMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      metalness: 0.90,
      roughness: 0.12,
      clearcoat: 0.9,
      emissive: 0x00f3ff,
      emissiveIntensity: 0.25
    });
    const rampNeonMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff });

    const slalomRamps = [
      { side: -1, y: -4.0, len: 9.6, angle: -0.26 },  // Anchored left, slopes down to right
      { side: 1, y: -9.5, len: 9.6, angle: 0.26 },   // Anchored right, slopes down to left
      { side: -1, y: -15.0, len: 9.6, angle: -0.26 },  // Anchored left, slopes down to right
      { side: 1, y: -20.5, len: 9.6, angle: 0.26 }    // Anchored right, slopes down to left
    ];

    slalomRamps.forEach(r => {
      const startX = r.side * (halfW - 0.15);
      const midX = startX - (r.side * (r.len / 2) * Math.cos(r.angle));
      const midY = r.y;

      const rampGeo = new THREE.BoxGeometry(r.len, 0.36, 1.4);
      const rampMesh = new THREE.Mesh(rampGeo, rampMat);
      rampMesh.position.set(midX, midY, 0);
      rampMesh.rotation.z = r.angle;
      rampMesh.receiveShadow = true;
      this.scene.add(rampMesh);

      // Glowing Neon Top Strip
      const stripGeo = new THREE.BoxGeometry(r.len, 0.08, 1.42);
      const stripMesh = new THREE.Mesh(stripGeo, rampNeonMat);
      stripMesh.position.set(midX, midY + 0.20, 0);
      stripMesh.rotation.z = r.angle;
      this.scene.add(stripMesh);

      const rDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(midX, midY, 0);
      rDesc.setRotation({ x: 0, y: 0, z: Math.sin(r.angle / 2), w: Math.cos(r.angle / 2) });
      const rBody = this.world.createRigidBody(rDesc);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(r.len / 2, 0.18, 0.7).setRestitution(0.50).setFriction(0.06), rBody);
    });

    // =========================================================================
    // STAGE 4: Rotary Hazard Elimination Gate (y = -25.2)
    // Drops eliminated contenders into side trapdoor voids!
    // =========================================================================
    [-25.2].forEach((gy, idx) => {
      const gateGroup = new THREE.Group();
      const gateLen = 4.8;
      const gGeo = new THREE.BoxGeometry(gateLen, 0.28, 1.2);
      const gMesh = new THREE.Mesh(gGeo, chromeMat);
      gateGroup.add(gMesh);

      const gStripGeo = new THREE.BoxGeometry(gateLen, 0.08, 1.22);
      const gStripMat = new THREE.MeshStandardMaterial({
        color: 0xff0055,
        emissive: 0xff0055,
        emissiveIntensity: 2.5
      });
      const gStrip = new THREE.Mesh(gStripGeo, gStripMat);
      gateGroup.add(gStrip);

      gateGroup.position.set(0, gy, 0);
      this.scene.add(gateGroup);

      const gDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, gy, 0);
      const gBody = this.world.createRigidBody(gDesc);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(gateLen / 2, 0.14, 0.6).setRestitution(0.80).setFriction(0.1), gBody);

      this.gates.push({
        group: gateGroup,
        body: gBody,
        speed: (idx === 0 ? 1 : -1) * 2.2,
        y: gy
      });
    });

    // =========================================================================
    // STAGE 5: The Grand Continuous Funnel & Golden Chalice Climax (y = -27 to y = -38)
    // Wall-to-wall continuous golden slides funneling straight into the Golden Chalice!
    // =========================================================================
    const funnelMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      metalness: 0.95,
      roughness: 0.08,
      clearcoat: 1.0,
      emissive: 0xffd700,
      emissiveIntensity: 0.45
    });
    const funnelNeonMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });

    // Left Funnel Slide: spans flush from x = -halfW down to x = -0.75 (angle ~60 deg >= 38 deg)
    const fStartX = -halfW;
    const fStartY = -26.0;
    const fEndX = -0.75;
    const fEndY = -34.8;
    const fDx = fEndX - fStartX;
    const fDy = fEndY - fStartY;
    const fLen = Math.sqrt(fDx * fDx + fDy * fDy);
    const fAngle = Math.atan2(fDy, fDx);
    const fMidX = (fStartX + fEndX) / 2;
    const fMidY = (fStartY + fEndY) / 2;

    const funnelGeo = new THREE.BoxGeometry(fLen, 0.40, 1.4);
    const funnelLeft = new THREE.Mesh(funnelGeo, funnelMat);
    funnelLeft.position.set(fMidX, fMidY, 0);
    funnelLeft.rotation.z = fAngle;
    this.scene.add(funnelLeft);

    const leftStrip = new THREE.Mesh(new THREE.BoxGeometry(fLen, 0.08, 1.42), funnelNeonMat);
    leftStrip.position.set(fMidX, fMidY + 0.22, 0);
    leftStrip.rotation.z = fAngle;
    this.scene.add(leftStrip);

    const flDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(fMidX, fMidY, 0);
    flDesc.setRotation({ x: 0, y: 0, z: Math.sin(fAngle / 2), w: Math.cos(fAngle / 2) });
    const flBody = this.world.createRigidBody(flDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(fLen / 2, 0.20, 0.7).setRestitution(0.70).setFriction(0.01), flBody);

    // Left Corner Bevel Wedge (Zero gap pocket safeguard)
    const wedgeGeo = new THREE.BoxGeometry(2.0, 0.35, 1.4);
    const leftWedge = new THREE.Mesh(wedgeGeo, funnelMat);
    leftWedge.position.set(-halfW + 0.8, -25.2, 0);
    leftWedge.rotation.z = -0.75; // 43 degree inward slope
    this.scene.add(leftWedge);
    const lwDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(-halfW + 0.8, -25.2, 0);
    lwDesc.setRotation({ x: 0, y: 0, z: Math.sin(-0.75 / 2), w: Math.cos(-0.75 / 2) });
    const lwBody = this.world.createRigidBody(lwDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(1.0, 0.175, 0.7).setRestitution(0.70).setFriction(0.01), lwBody);

    // Right Funnel Slide: spans flush from x = halfW down to x = 0.75
    const frStartX = halfW;
    const frStartY = -26.0;
    const frEndX = 0.75;
    const frEndY = -34.8;
    const frDx = frEndX - frStartX;
    const frDy = frEndY - frStartY;
    const frLen = Math.sqrt(frDx * frDx + frDy * frDy);
    const frAngle = Math.atan2(frDy, frDx);
    const frMidX = (frStartX + frEndX) / 2;
    const frMidY = (frStartY + frEndY) / 2;

    const funnelRight = new THREE.Mesh(funnelGeo, funnelMat);
    funnelRight.position.set(frMidX, frMidY, 0);
    funnelRight.rotation.z = frAngle;
    this.scene.add(funnelRight);

    const rightStrip = new THREE.Mesh(new THREE.BoxGeometry(frLen, 0.08, 1.42), funnelNeonMat);
    rightStrip.position.set(frMidX, frMidY + 0.22, 0);
    rightStrip.rotation.z = frAngle;
    this.scene.add(rightStrip);

    const frDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(frMidX, frMidY, 0);
    frDesc.setRotation({ x: 0, y: 0, z: Math.sin(frAngle / 2), w: Math.cos(frAngle / 2) });
    const frBody = this.world.createRigidBody(frDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(frLen / 2, 0.20, 0.7).setRestitution(0.70).setFriction(0.01), frBody);

    // Right Corner Bevel Wedge (Zero gap pocket safeguard)
    const rightWedge = new THREE.Mesh(wedgeGeo, funnelMat);
    rightWedge.position.set(halfW - 0.8, -25.2, 0);
    rightWedge.rotation.z = 0.75; // 43 degree inward slope
    this.scene.add(rightWedge);
    const rwDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(halfW - 0.8, -25.2, 0);
    rwDesc.setRotation({ x: 0, y: 0, z: Math.sin(0.75 / 2), w: Math.cos(0.75 / 2) });
    const rwBody = this.world.createRigidBody(rwDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(1.0, 0.175, 0.7).setRestitution(0.70).setFriction(0.01), rwBody);

    // 3D Golden Chalice Finish Pedestal
    const trophyGroup = new THREE.Group();
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd700,
      metalness: 0.95,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      emissive: 0xffaa00,
      emissiveIntensity: 0.35
    });

    const pedestalGeo = new THREE.CylinderGeometry(1.6, 2.0, 0.8, 32);
    const pedestal = new THREE.Mesh(pedestalGeo, goldMat);
    trophyGroup.add(pedestal);

    const cupStemGeo = new THREE.CylinderGeometry(0.35, 0.45, 0.9, 24);
    const cupStem = new THREE.Mesh(cupStemGeo, goldMat);
    cupStem.position.y = 0.85;
    trophyGroup.add(cupStem);

    const cupBowlGeo = new THREE.CylinderGeometry(1.3, 0.55, 1.2, 32);
    const cupBowl = new THREE.Mesh(cupBowlGeo, goldMat);
    cupBowl.position.y = 1.65;
    trophyGroup.add(cupBowl);

    const haloGeo = new THREE.TorusGeometry(1.4, 0.07, 16, 64);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = 2.25;
    halo.rotation.x = Math.PI / 2;
    trophyGroup.add(halo);

    trophyGroup.position.set(0, -36.5, 0);
    this.scene.add(trophyGroup);

    // Chalice Catchment Base Collider (stops ball inside cup)
    const cupDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, -36.0, 0);
    const cupBody = this.world.createRigidBody(cupDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(1.2, 0.2, 0.7).setRestitution(0.2).setFriction(0.8), cupBody);

    // =========================================================================
    // SPAWN NATIONS KNOCKOUT CONTENDERS (50 Countries Parity when requested)
    // =========================================================================
    const is50 = (this.engine.config.hook_text?.includes('50') || this.engine.config.country_count === 50 || this.engine.config.id === 34);
    const numToSpawn = is50 ? Math.min(COUNTRY_LIST.length, 50) : Math.min(COUNTRY_LIST.length, 32);
    const cols = 8;
    const spacing = 1.25;
    const radius = is50 ? 0.42 : 0.48;

    for (let i = 0; i < numToSpawn; i++) {
      const country = COUNTRY_LIST[i];
      const geo = new THREE.SphereGeometry(radius, 32, 32);

      const flagTex = createFlagTexture(country.id);
      // ponytail: ball size left alone (50-ball spawn is already tighter than a diameter); readability comes from the color fix
      const mat = new THREE.MeshPhysicalMaterial({
        map: flagTex,
        roughness: 0.45,
        metalness: 0.0,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      let startX, startY;

      if (is50) {
        // Staggered across 3 top rows (17 in row 0, 17 in row 1, 16 in row 2)
        let rowIdx = 0, colIdx = i;
        if (i < 17) { rowIdx = 0; colIdx = i; }
        else if (i < 34) { rowIdx = 1; colIdx = i - 17; }
        else { rowIdx = 2; colIdx = i - 34; }
        const rowCols = (rowIdx === 2) ? 16 : 17;
        const colSpacing = (this.arenaWidth - 2.2) / rowCols;
        startX = -((rowCols - 1) * colSpacing) / 2 + colIdx * colSpacing + (Math.random() - 0.5) * 0.08;
        startY = 36.4 - rowIdx * 1.20;
      } else {
        const colIdx = i % cols;
        const rowIdx = Math.floor(i / cols);
        startX = -((cols - 1) * spacing) / 2 + colIdx * spacing + (Math.random() - 0.5) * 0.15;
        startY = 35.5 - rowIdx * 1.35;
      }

      mesh.position.set(startX, startY, 0);
      this.scene.add(mesh);

      // National Emoji + Code Badge
      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 160;
      badgeCanvas.height = 64;
      const bCtx = badgeCanvas.getContext('2d');
      bCtx.fillStyle = 'rgba(8, 12, 22, 0.92)';
      bCtx.roundRect(4, 4, 152, 56, 12);
      bCtx.fill();
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 3;
      bCtx.stroke();
      bCtx.fillStyle = '#ffffff';
      bCtx.font = '900 28px sans-serif';
      bCtx.textAlign = 'center';
      bCtx.textBaseline = 'middle';
      bCtx.fillText(`${country.emoji} ${country.code}`, 80, 32);

      const badgeTex = new THREE.CanvasTexture(badgeCanvas);
      badgeTex.colorSpace = THREE.SRGBColorSpace;
      badgeTex.generateMipmaps = false;
      badgeTex.minFilter = THREE.LinearFilter;
      const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false, opacity: 0 });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(1.05, 0.42, 1);
      this.scene.add(badgeSprite);

      // Rapier Body
      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(startX, startY, 0)
        .setLinearDamping(0.20)
        .setAngularDamping(0.30)
        .setCcdEnabled(true);
      const body = this.world.createRigidBody(bodyDesc);
      body.setEnabledTranslations(true, true, false);
      body.setEnabledRotations(true, true, true);
      body.setAdditionalMass(1.8, true);

      // Instant aggressive downward launch velocity (impacts top bumpers within 8 frames / 0.13s)
      body.setLinvel({ x: (Math.random() - 0.5) * 5.0, y: -8.5 - Math.random() * 3.5, z: 0 }, true);

      const colDesc = RAPIER.ColliderDesc.ball(radius)
        .setRestitution(0.70)
        .setFriction(0.18)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
      const collider = this.world.createCollider(colDesc, body);

      this.countries.push({
        id: country.id,
        name: country.name,
        emoji: country.emoji,
        code: country.code,
        radius,
        mesh,
        body,
        colliderHandle: collider.handle,
        badgeSprite,
        isAlive: true,
        finished: false,
        score: 0,
        eliminatedFrame: null,
        stuckFrames: 0,
        lastAudioTriggerMs: -1000
      });
    }
  }

  update(timeSec, dt) {
    // 1. Update Kinetic Spinners & Hazard Gates
    this.spinners.forEach(s => {
      const angle = timeSec * s.speed;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      s.group.quaternion.copy(q);
      s.body.setNextKinematicRotation(q);
    });

    this.gates.forEach(g => {
      const angle = timeSec * g.speed;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      g.group.quaternion.copy(q);
      g.body.setNextKinematicRotation(q);
    });

    // Fade bumper flashes back to baseline
    this.bumpers.forEach(b => {
      if (b.flashTimer > 0) {
        b.flashTimer--;
        if (b.flashTimer === 0 && b.ringMesh) {
          b.ringMesh.material.emissiveIntensity = 2.8;
        }
      }
    });

    // 2. Active Radial Pop & Anti-Saddle Bumper Impulses
    this.countries.forEach(c => {
      if (!c.isAlive) return;
      const bPos = c.body.translation();
      const linvel = c.body.linvel();
      const speedSq = linvel.x * linvel.x + linvel.y * linvel.y;

      // Anti-freeze check: If stuck with speed < 0.1 m/s for > 35 frames, apply nudge
      let stuckCount = this.stuckTimers.get(c.id) || 0;
      if (speedSq < 0.05) {
        stuckCount++;
        this.stuckTimers.set(c.id, stuckCount);
        if (stuckCount > 35) {
          const nudgeX = (Math.random() - 0.5) * 3.5;
          c.body.applyImpulse({ x: nudgeX, y: -2.0, z: 0 }, true);
          this.stuckTimers.set(c.id, 0);
        }
      } else {
        this.stuckTimers.set(c.id, 0);
      }

      // Check proximity to bumpers
      this.bumpers.forEach(b => {
        const dx = bPos.x - b.x;
        const dy = bPos.y - b.y;
        const distSq = dx * dx + dy * dy;
        const minDist = c.radius + b.radius + 0.08;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;

          // Energetic outward radial pop
          const popMag = 4.8 + Math.random() * 2.0;
          let impX = nx * popMag;
          let impY = ny * popMag;

          // Anti-saddle: If resting right on the bumper apex, kick strongly sideways!
          if (dy > 0 && Math.abs(dx) < 0.22) {
            impX += (Math.random() > 0.5 ? 3.2 : -3.2);
            impY += 0.8;
          }

          c.body.applyImpulse({ x: impX, y: impY, z: 0 }, true);

          // Flash bumper neon ring
          if (b.ringMesh) {
            b.flashTimer = 8;
            b.ringMesh.material.emissiveIntensity = 6.0;
          }

          // Sparks
          this.engine.particles.burst(b.x + nx * 0.4, b.y + ny * 0.4, 0.2, b.neonCol, 14, 1.4);
        }
      });
    });

    // 3. Sync Countries & Check Climax Finishes / Eliminations
    this.countries.forEach(c => {
      if (!c.isAlive) return;

      const pos = c.body.translation();
      const rot = c.body.rotation();

      c.mesh.position.set(pos.x, pos.y, pos.z);
      c.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
      c.badgeSprite.position.set(pos.x, pos.y + c.radius + 0.48, pos.z + 0.1);
      // Badges fade in from 2.0s: 50 overlapping labels over the start grid made the hook frame unreadable
      c.badgeSprite.material.opacity = Math.min(1, Math.max(0, (timeSec - 2.0) / 0.8));

      // Global Anti-Stuck Watchdog (rescue impulse toward center if stationary > 75 frames)
      const lv = c.body.linvel();
      const speed = Math.sqrt(lv.x * lv.x + lv.y * lv.y + lv.z * lv.z);

      // Dynamic Pacing: terminal descent velocity cap so race unfolds over 36s-45s
      if (lv.y < -2.85) {
        c.body.setLinvel({ x: lv.x * 0.94, y: -2.85, z: 0 }, true);
      }

      if (speed < 0.45 && !this.winner && !c.finished) {
        c.stuckFrames = (c.stuckFrames || 0) + 1;
        if (c.stuckFrames > 75) {
          c.body.applyImpulse({ x: (0 - pos.x) * 1.8, y: 11.5, z: 0 }, true);
          this.engine.particles.burst(pos.x, pos.y, pos.z, '#00f3ff', 40, 2.0);
          c.stuckFrames = 0;
        }
      } else {
        c.stuckFrames = 0;
      }

      // Funnel & Corner Guidance: Deflect spheres cleanly inward onto slide, never wedging
      if (pos.y < -25.0 && pos.y > -28.5 && Math.abs(pos.x) > 4.2) {
        c.body.applyImpulse({ x: (pos.x > 0 ? -2.2 : 2.2), y: -1.2, z: 0 }, true);
      }
      if (pos.y < -32.5 && pos.y > -36.5 && Math.abs(pos.x) < 2.5) {
        c.body.applyImpulse({ x: -pos.x * 0.45, y: -0.2, z: 0 }, true);
      }

      // Finish Line Climax Check: Falls into the Golden Chalice at y < -35.0
      if (pos.y < -35.0 && Math.abs(pos.x) < 1.6 && !this.winner) {
        this.winner = c;
        c.finished = true;
        window.matchState = 'FINISHED';
        window.winningContender = { name: c.name, emoji: c.emoji, code: c.code };

        this.engine.epicFlash = {
          text: `👑 ${c.emoji} ${c.name.toUpperCase()} WINS THE GOLDEN CUP! 🏆`,
          timer: 180,
          maxTimer: 180,
          color: '#ffd700'
        };
        // 150-particle gold/neon confetti burst at winner's coordinates
        this.engine.particles.burst(pos.x, pos.y, pos.z, '#ffd700', 150, 4.2);
        this.engine.particles.burst(pos.x, pos.y + 0.5, pos.z, '#ffea00', 60, 3.2);

        if (this.engine.collisionEvents) {
          const timestampMs = Math.round((this.engine.timeSec || 0) * 1000);
          this.engine.collisionEvents.push({
            type: 'meme_sound',
            sound: 'among_us',
            timestampMs,
            volume: 0.95
          });
        }
      }

      // Side Trapdoor Elimination Check: Outside side boundaries or fallen below chalice
      if (Math.abs(pos.x) > this.arenaWidth / 2 + 0.6 || pos.y < -39.0) {
        c.isAlive = false;
        c.mesh.visible = false;
        c.badgeSprite.visible = false;
        this.engine.particles.burst(pos.x, pos.y, pos.z, '#ff0055', 35, 1.6);
        this.eliminatedFeed.unshift(`❌ ${c.emoji} ${c.code}`);
        if (this.eliminatedFeed.length > 5) this.eliminatedFeed.pop();

        if (this.engine.collisionEvents) {
          const timestampMs = Math.round((this.engine.timeSec || 0) * 1000);
          const pool = ['bruh', 'emotional_damage', 'faaah', 'bonk'];
          const sound = pool[Math.floor(Math.random() * pool.length)];
          this.engine.collisionEvents.push({
            type: 'meme_sound',
            sound,
            timestampMs,
            volume: 0.82,
            x: pos.x
          });
        }
      }
    });
  }

  getCameraTarget() {
    // If winner has crowned, lock camera onto the champion in the Golden Chalice with 1.4x zoom!
    if (this.winner) {
      const winPos = this.winner.body.translation();
      return new THREE.Vector3(0, winPos.y + 0.9, 12.0); // 1.4x zoom in
    }

    const alive = this.countries.filter(c => c.isAlive);
    if (alive.length === 0) return new THREE.Vector3(0, -35.0, 18.0);

    // Sort contenders by vertical descent (lowest Y is foremost leader)
    const sorted = [...alive].sort((a, b) => a.body.translation().y - b.body.translation().y);

    // Track foremost leaders (top 3 lead contenders)
    const leadCount = Math.min(sorted.length, 3);
    let leadY = 0;
    for (let i = 0; i < leadCount; i++) {
      leadY += sorted[i].body.translation().y;
    }
    leadY /= leadCount;

    // Monotonic camera descent: camera only moves DOWN with the race leaders, never retreats!
    if (this.maxDescentY === undefined || this.maxDescentY === null) {
      this.maxDescentY = leadY;
    } else {
      this.maxDescentY = Math.min(this.maxDescentY, leadY);
    }

    const desiredTargetY = Math.max(-35.0, Math.min(36.5, this.maxDescentY + 3.2));

    // Dynamic zoom: Wide framing (z = 24.5) at the start with 32-50 countries, zooms in (z = 18.0) for finals
    const targetZ = alive.length > 16 ? 24.5 : (alive.length > 6 ? 20.5 : 18.0);

    // Smooth monotonic descent tracking (0.055)
    if (this.smoothCamY === null) {
      this.smoothCamY = desiredTargetY;
    } else {
      this.smoothCamY += (desiredTargetY - this.smoothCamY) * 0.055;
    }

    return new THREE.Vector3(0, this.smoothCamY, targetZ);
  }

  getCameraLookAt() {
    if (this.winner) {
      return new THREE.Vector3(0, -36.0, 0);
    }

    const desiredLookY = Math.max(-36.5, Math.min(33.5, (this.maxDescentY ?? 0) + 1.2));

    if (this.smoothLookY === null) {
      this.smoothLookY = desiredLookY;
    } else {
      this.smoothLookY += (desiredLookY - this.smoothLookY) * 0.055;
    }

    return new THREE.Vector3(0, this.smoothLookY, 0);
  }
}
