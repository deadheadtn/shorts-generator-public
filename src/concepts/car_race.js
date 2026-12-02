/**
 * Concept: 3D Country Supercar Mega Race (Downhill Knockout Grand Prix)
 * High-retention procedural diecast supercar racing tournament.
 * Features:
 * - 24 Procedural low-poly supercars with vibrant team liveries & national flags
 * - Real physics: drifting around banked turns, turbo boost pads, rail bumps
 * - 280-Unit Grand Downhill Rollercoaster Highway (35s ideal pacing)
 * - Track-aligned dynamic 3rd-person chase camera looking perfectly down the slope
 * - Grand Victory Plaza with Podium & Golden Cup celebration
 */
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { COUNTRY_LIST, createFlagTexture } from '../flag_generator.js';

export class CarRaceConcept {
  constructor(engine) {
    this.engine = engine;
    this.scene = engine.scene;
    this.world = engine.world;
    this.cars = [];
    this.trackSegments = [];
    this.boostPads = [];
    this.winner = null;
    this.eliminatedFeed = [];

    // Smooth chase camera state
    this.smoothCamPos = null;
    this.smoothLookAt = null;

    // 9-Waypoint Downhill Rollercoaster Highway (y = 65 down to y = -30, z = -40 to z = 245)
    this.waypoints = [
      { x: 0,   y: 65,  z: -40, width: 10.5 }, // 1. Starting Launch Straight (gentle 5% slope)
      { x: 0,   y: 63,  z: -10, width: 10.0 }, // 2. Launch Chute Entry
      { x: 0,   y: 48,  z: 25,  width: 9.6  }, // 3. The Mega Drop
      { x: 10,  y: 32,  z: 65,  width: 9.0  }, // 4. Banked Right Turn (Turbo Boost 1)
      { x: 12,  y: 16,  z: 105, width: 8.6  }, // 5. High-Speed Straightaway
      { x: -4,  y: 0,   z: 145, width: 8.2  }, // 6. Counter-Drift S-Curve (Neon Chevrons)
      { x: -12, y: -14, z: 180, width: 7.8  }, // 7. Banked Left Hairpin (Turbo Boost 2)
      { x: 0,   y: -26, z: 215, width: 8.5  }, // 8. Final Sprint Chute to Finish
      { x: 0,   y: -30, z: 245, width: 12.0 }  // 9. Grand Victory Plaza & Golden Podium
    ];
  }

  build() {
    if (this.engine.backgroundGrid) {
      this.engine.backgroundGrid.visible = false;
    }
    if (this.engine.billboard?.mesh) {
      this.engine.billboard.mesh.visible = false;
    }
    this.engine.camera.far = 450;
    this.engine.camera.updateProjectionMatrix();

    this.buildGrandTrack();
    this.spawnSupercars();
  }

  getTrackAtZ(z) {
    const wps = this.waypoints;
    if (!wps || wps.length === 0) {
      return { x: 0, y: 0, dir: new THREE.Vector3(0, -0.4, 0.9).normalize(), width: 8.0 };
    }
    if (z <= wps[0].z) {
      const p1 = wps[0];
      const p2 = wps[1];
      const dir = new THREE.Vector3(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z).normalize();
      return { x: p1.x, y: p1.y, dir, width: p1.width };
    }
    if (z >= wps[wps.length - 1].z) {
      const last = wps[wps.length - 1];
      return { x: last.x, y: last.y, dir: new THREE.Vector3(0, 0, 1), width: last.width };
    }
    for (let i = 0; i < wps.length - 1; i++) {
      if (z >= wps[i].z && z <= wps[i + 1].z) {
        const p1 = wps[i];
        const p2 = wps[i + 1];
        const t = (z - p1.z) / (p2.z - p1.z);
        const x = p1.x + t * (p2.x - p1.x);
        const y = p1.y + t * (p2.y - p1.y);
        const dir = new THREE.Vector3(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z).normalize();
        const width = p1.width + t * (p2.width - p1.width);
        return { x, y, dir, width };
      }
    }
    return { x: 0, y: 0, dir: new THREE.Vector3(0, -0.4, 0.9).normalize(), width: 8.0 };
  }

  buildGrandTrack() {
    const pal = this.engine.config.color_palette;

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x0a0f1d,
      metalness: 0.88,
      roughness: 0.25
    });

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.92,
      roughness: 0.15,
      emissive: new THREE.Color(pal.primary_neon || '#00f3ff'),
      emissiveIntensity: 0.45
    });

    const neonStripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(pal.primary_neon || '#00f3ff')
    });

    for (let i = 0; i < this.waypoints.length - 1; i++) {
      const p1 = this.waypoints[i];
      const p2 = this.waypoints[i + 1];

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dz = p2.z - p1.z;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const width = (p1.width + p2.width) / 2;

      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const midZ = (p1.z + p2.z) / 2;

      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

      // Roadbed Mesh
      const roadGeo = new THREE.BoxGeometry(width, 0.50, len + 0.35);
      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.position.set(midX, midY, midZ);
      roadMesh.quaternion.copy(quat);
      roadMesh.receiveShadow = true;
      this.scene.add(roadMesh);

      // Road Centerline Dashes
      const dashCount = Math.floor(len / 4.0);
      for (let d = 0; d < dashCount; d++) {
        const dOffset = -len / 2 + d * 4.0 + 2.0;
        const dashPos = new THREE.Vector3(0, 0.26, dOffset).applyQuaternion(quat).add(new THREE.Vector3(midX, midY, midZ));
        const dashMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.8), new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide }));
        dashMesh.position.copy(dashPos);
        dashMesh.quaternion.copy(quat);
        dashMesh.rotateX(-Math.PI / 2);
        this.scene.add(dashMesh);
      }

      // Left & Right Guard Rails (tall 2.4 units with overlapping segments)
      const railH = 2.4;
      [-1, 1].forEach(side => {
        const railOffset = new THREE.Vector3(side * (width / 2 + 0.18), railH / 2, 0).applyQuaternion(quat);
        const rPos = new THREE.Vector3(midX, midY, midZ).add(railOffset);

        const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, railH, len + 0.4), railMat);
        rMesh.position.copy(rPos);
        rMesh.quaternion.copy(quat);
        this.scene.add(rMesh);

        // Glowing Neon Top Trim
        const stripMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, len + 0.4), neonStripMat);
        stripMesh.position.copy(rPos).add(new THREE.Vector3(0, railH / 2 + 0.06, 0));
        stripMesh.quaternion.copy(quat);
        this.scene.add(stripMesh);

        // Rapier Rail Collider (cuboid with smooth bounce)
        const railBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(rPos.x, rPos.y, rPos.z).setRotation(quat);
        const railBody = this.world.createRigidBody(railBodyDesc);
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(0.18, railH / 2, (len + 0.4) / 2)
            .setRestitution(0.65)
            .setFriction(0.08),
          railBody
        );
      });

      // Rapier Roadbed Collider (low rolling resistance friction)
      const roadBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(midX, midY, midZ).setRotation(quat);
      const roadBody = this.world.createRigidBody(roadBodyDesc);
      const roadCol = RAPIER.ColliderDesc.cuboid(width / 2, 0.25, (len + 0.35) / 2)
        .setRestitution(0.15)
        .setFriction(0.04);
      this.world.createCollider(roadCol, roadBody);

      // Turbo Boost Pads on segments 3 and 6
      if (i === 2 || i === 5) {
        const padGeo = new THREE.PlaneGeometry(width * 0.55, 4.0);
        const padMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff, side: THREE.DoubleSide });
        const padMesh = new THREE.Mesh(padGeo, padMat);
        padMesh.position.set(midX, midY + 0.28, midZ);
        padMesh.quaternion.copy(quat);
        padMesh.rotateX(-Math.PI / 2);
        this.scene.add(padMesh);

        this.boostPads.push({
          x: midX,
          y: midY,
          z: midZ,
          radius: 3.8,
          dir: dir.clone()
        });
      }

      // Neon Drift Chevron Signs on curved segments
      if (i === 3 || i === 5 || i === 6) {
        const outerSide = (p2.x > p1.x) ? 1 : -1;
        const signOffset = new THREE.Vector3(outerSide * (width / 2 + 0.8), railH + 0.8, 0).applyQuaternion(quat);
        const signPos = new THREE.Vector3(midX, midY, midZ).add(signOffset);
        const signMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 1.4, 3.6),
          new THREE.MeshBasicMaterial({ color: 0xffd700 })
        );
        signMesh.position.copy(signPos);
        signMesh.quaternion.copy(quat);
        this.scene.add(signMesh);
      }
    }

    // Grand Checkered Finish Line Arch & Victory Plaza
    this.buildVictoryPlaza();
  }

  buildVictoryPlaza() {
    const finishZ = 222.0;
    const finishY = -27.5;
    const plazaEndY = -30.0;
    const plazaEndZ = 248.0;

    // Checkered Arch Gantry at the finish threshold
    const archGeo = new THREE.BoxGeometry(9.6, 5.6, 1.0);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.92,
      roughness: 0.12,
      emissive: 0x332200
    });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(0, finishY + 2.8, finishZ);
    this.scene.add(arch);

    // Overhead "FINISH LINE" Banner
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sCtx = signCanvas.getContext('2d');
    sCtx.fillStyle = '#0a0f1d';
    sCtx.fillRect(0, 0, 512, 128);
    sCtx.strokeStyle = '#ffd700';
    sCtx.lineWidth = 6;
    sCtx.strokeRect(6, 6, 500, 116);
    sCtx.fillStyle = '#ffd700';
    sCtx.font = '900 64px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText('🏁 FINISH LINE 🏁', 256, 64);

    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    signTex.generateMipmaps = false;
    signTex.minFilter = THREE.LinearFilter;
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.8), signMat);
    signMesh.position.set(0, finishY + 4.5, finishZ - 0.6);
    signMesh.rotation.y = Math.PI; // Face oncoming cars so text reads left-to-right
    this.scene.add(signMesh);

    // Backstop Wall at the end of the Victory Plaza
    const backWallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.8,
      roughness: 0.2,
      emissive: 0x00f3ff,
      emissiveIntensity: 0.2
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.0, 4.0, 1.0), backWallMat);
    backWall.position.set(0, plazaEndY + 2.0, plazaEndZ);
    this.scene.add(backWall);

    const backBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, plazaEndY + 2.0, plazaEndZ);
    const backBody = this.world.createRigidBody(backBodyDesc);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(7.0, 2.0, 0.5).setRestitution(0.3), backBody);

    // Golden Cup Trophy on Pedestal at the center of the podium plaza
    const cupGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(1.8, 2.2, 1.4, 24);
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd700,
      metalness: 0.95,
      roughness: 0.08,
      clearcoat: 1.0,
      emissive: 0xffaa00,
      emissiveIntensity: 0.7
    });
    const pedestal = new THREE.Mesh(baseGeo, cupMat);
    cupGroup.add(pedestal);

    const cupBodyGeo = new THREE.CylinderGeometry(1.4, 0.7, 2.0, 24);
    const cupBody = new THREE.Mesh(cupBodyGeo, cupMat);
    cupBody.position.y = 1.7;
    cupGroup.add(cupBody);

    cupGroup.position.set(0, plazaEndY + 0.9, finishZ + 14.0);
    this.scene.add(cupGroup);
    this.trophyCup = cupGroup;
  }

  spawnSupercars() {
    const count = 24;
    const carsPerRow = 4;
    // Launch straight: z = -38 to -14, y = 64.5, gentle slope
    const startY = 64.8;
    const startZ = -38.0;

    const carColors = [
      0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899,
      0x06b6d4, 0x84cc16, 0xf97316, 0x6366f1, 0x14b8a6, 0xe11d48,
      0xd946ef, 0x0284c7, 0x16a34a, 0xeab308, 0x7c3aed, 0xdb2777,
      0x0891b2, 0x65a30d, 0xea580c, 0x4f46e5, 0x0d9488, 0xbe123c
    ];

    for (let i = 0; i < count; i++) {
      const country = COUNTRY_LIST[i % COUNTRY_LIST.length];
      const row = Math.floor(i / carsPerRow);
      const col = i % carsPerRow;

      // Clean staggered 4-lane grid placed safely above road surface
      const posZ = startZ + row * 4.2;
      const trackAtSpawn = this.getTrackAtZ(posZ);
      const posX = (col - 1.5) * 2.1;
      const posY = trackAtSpawn.y + 0.85;

      const carGroup = new THREE.Group();

      // Supercar Chassis (Low-poly aerodynamic body)
      const chassisW = 1.35;
      const chassisH = 0.44;
      const chassisL = 2.45;
      const carMat = new THREE.MeshPhysicalMaterial({
        color: carColors[i % carColors.length],
        metalness: 0.85,
        roughness: 0.22,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08
      });
      const chassisGeo = new THREE.BoxGeometry(chassisW, chassisH, chassisL);
      const chassisMesh = new THREE.Mesh(chassisGeo, carMat);
      chassisMesh.castShadow = true;
      carGroup.add(chassisMesh);

      // National Flag Livery on Hood
      const flagTex = createFlagTexture(country.id);
      const flagMat = new THREE.MeshBasicMaterial({ map: flagTex });
      const flagDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.15), flagMat);
      flagDecal.rotation.x = -Math.PI / 2;
      flagDecal.position.set(0, chassisH / 2 + 0.02, 0.35);
      carGroup.add(flagDecal);

      // Cockpit Canopy (Tinted glossy dark glass)
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x030712,
        roughness: 0.08,
        metalness: 0.3,
        transmission: 0.65,
        ior: 1.5
      });
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 1.05), glassMat);
      canopy.position.set(0, chassisH / 2 + 0.17, -0.22);
      canopy.castShadow = true;
      carGroup.add(canopy);

      // Rear Aero Wing
      const wingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.2 });
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.32), wingMat);
      wing.position.set(0, chassisH / 2 + 0.38, -chassisL / 2 + 0.18);
      wing.castShadow = true;
      carGroup.add(wing);

      // Headlights & Taillights
      const headL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      headL.position.set(-0.45, 0.05, chassisL / 2 + 0.02);
      const headR = headL.clone();
      headR.position.x = 0.45;
      carGroup.add(headL, headR);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0xff0033 }));
      tail.position.set(0, 0.05, -chassisL / 2 - 0.02);
      carGroup.add(tail);

      // 4 Rolling Rubber Tires
      const wheels = [];
      const wheelGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.22, 16);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
      wheelGeo.rotateZ(Math.PI / 2);

      [
        { x: -chassisW / 2 - 0.06, y: -0.06, z: 0.72 },
        { x: chassisW / 2 + 0.06, y: -0.06, z: 0.72 },
        { x: -chassisW / 2 - 0.06, y: -0.06, z: -0.72 },
        { x: chassisW / 2 + 0.06, y: -0.06, z: -0.72 }
      ].forEach(wp => {
        const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
        wMesh.position.set(wp.x, wp.y, wp.z);
        wMesh.castShadow = true;
        carGroup.add(wMesh);
        wheels.push(wMesh);
      });

      // Overhead 2D Flag Badge Sprite with depthTest enabled
      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 160;
      badgeCanvas.height = 64;
      const bCtx = badgeCanvas.getContext('2d');
      bCtx.fillStyle = 'rgba(10, 15, 30, 0.88)';
      bCtx.roundRect(4, 4, 152, 56, 12);
      bCtx.fill();
      bCtx.strokeStyle = '#00f3ff';
      bCtx.lineWidth = 3;
      bCtx.stroke();
      bCtx.fillStyle = '#ffffff';
      bCtx.font = 'bold 26px -apple-system, sans-serif';
      bCtx.textAlign = 'center';
      bCtx.textBaseline = 'middle';
      bCtx.fillText(`${country.emoji} ${country.code}`, 80, 32);

      const badgeTex = new THREE.CanvasTexture(badgeCanvas);
      badgeTex.colorSpace = THREE.SRGBColorSpace;
      badgeTex.generateMipmaps = false;
      badgeTex.minFilter = THREE.LinearFilter;
      const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, depthTest: true, transparent: true });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(1.05, 0.42, 1);
      this.scene.add(badgeSprite);

      carGroup.position.set(posX, posY, posZ);
      this.scene.add(carGroup);

      // Rapier3D Dynamic Rigidbody
      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(posX, posY, posZ)
        .setLinearDamping(0.06)
        .setAngularDamping(0.70);
      const body = this.world.createRigidBody(bodyDesc);
      body.setAdditionalMass(12.0, true);

      // High-energy forward launch blast at frame 0
      body.setLinvel({ x: 0, y: -0.5, z: 9.5 }, true);

      // Smooth roundCuboid collider prevents catching on road seams
      const colDesc = RAPIER.ColliderDesc.roundCuboid(
        chassisW / 2 - 0.06,
        chassisH / 2 - 0.04,
        chassisL / 2 - 0.06,
        0.06
      )
        .setRestitution(0.25)
        .setFriction(0.15)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
      const collider = this.world.createCollider(colDesc, body);

      this.cars.push({
        id: country.id,
        name: country.name,
        code: country.code,
        emoji: country.emoji,
        mesh: carGroup,
        body,
        colliderHandle: collider.handle,
        badgeSprite,
        wheels,
        isAlive: true,
        finished: false,
        speedKmh: 0,
        stuckFrames: 0
      });
    }
  }

  update(timeSec, dt) {
    if (this.trophyCup) {
      this.trophyCup.rotation.y += dt * 0.8;
    }

    this.cars.forEach(c => {
      if (!c.isAlive) return;

      const pos = c.body.translation();
      const rot = c.body.rotation();

      c.mesh.position.set(pos.x, pos.y, pos.z);
      c.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
      c.badgeSprite.position.set(pos.x, pos.y + 1.1, pos.z);

      const lv = c.body.linvel();
      const currentSpeed = Math.sqrt(lv.x * lv.x + lv.y * lv.y + lv.z * lv.z);

      // When finished, brake smoothly to a stop on the Victory Plaza
      if (c.finished) {
        c.body.setLinvel({ x: lv.x * 0.88, y: lv.y, z: lv.z * 0.88 }, true);
        c.speedKmh = Math.round(currentSpeed * 18.0);
        return;
      }

      // Realistic Speed Cap (~142 KM/H = 7.8 units/s for ~35s pacing)
      if (currentSpeed > 7.8) {
        const factor = 7.8 / currentSpeed;
        c.body.setLinvel({ x: lv.x * factor, y: lv.y * factor, z: lv.z * factor }, true);
      }

      c.speedKmh = Math.round(Math.min(155, currentSpeed * 18.0));

      // Rotate wheels with forward motion
      c.wheels.forEach(w => {
        w.rotation.x += currentSpeed * dt * 3.8;
      });

      // Upright vehicle stabilization torque (keeps cars on their wheels)
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(c.mesh.quaternion);
      if (up.y < 0.80) {
        const rx = -c.mesh.rotation.z * 10.0 * dt;
        const rz = (up.x < 0 ? 1 : -1) * (1.0 - up.y) * 7.0 * dt;
        c.body.applyTorqueImpulse({ x: rx, y: 0, z: rz }, true);
      }

      // Track-aware steering & active propulsion along highway geometry
      const track = this.getTrackAtZ(pos.z);
      if (pos.z < 221.0) {
        const steerErr = track.x - pos.x;
        const steerForce = Math.max(-6.0, Math.min(6.0, steerErr * 3.5));
        const forwardForce = 16.0 * dt;

        c.body.applyImpulse({
          x: (track.dir.x * forwardForce) + (steerForce * dt),
          y: track.dir.y * forwardForce,
          z: track.dir.z * forwardForce
        }, true);
      }

      // Turbo Boost Pad collisions
      this.boostPads.forEach(pad => {
        const dx = pos.x - pad.x;
        const dy = pos.y - pad.y;
        const dz = pos.z - pad.z;
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) < pad.radius) {
          c.body.applyImpulse({ x: pad.dir.x * 5.5, y: pad.dir.y * 5.5, z: pad.dir.z * 5.5 }, true);
          this.engine.particles.burst(pos.x, pos.y, pos.z, '#00f3ff', 25, 2.0);
        }
      });

      // Elimination: Fallen off elevated highway
      if (Math.abs(pos.x - track.x) > track.width / 2 + 3.5 || pos.y < track.y - 12.0) {
        c.isAlive = false;
        c.mesh.visible = false;
        c.badgeSprite.visible = false;
        this.engine.particles.burst(pos.x, pos.y, pos.z, '#ff0055', 40, 2.2);
      }

      // Finish Line Cross Climax (z > 221.5)
      if (pos.z > 221.5 && !this.winner && !c.finished) {
        this.winner = c;
        c.finished = true;
        window.matchState = 'FINISHED';
        window.winningContender = { name: c.name, emoji: c.emoji, code: c.code };

        this.engine.epicFlash = {
          text: `🏁 🏆 ${c.emoji} ${c.name.toUpperCase()} WINS THE GRAND PRIX! 🏆 🏁`,
          timer: 180,
          maxTimer: 180,
          color: '#ffd700'
        };

        // 150-particle gold fireworks burst
        this.engine.particles.burst(pos.x, pos.y + 1.2, pos.z, '#ffd700', 150, 4.5);
        this.engine.particles.burst(pos.x, pos.y + 1.8, pos.z, '#00f3ff', 60, 3.2);
      }
    });
  }

  getCameraTarget() {
    if (this.winner) {
      // Victory celebration framing: 3/4 isometric shot of winner on podium
      const winPos = this.winner.body.translation();
      const targetPos = new THREE.Vector3(winPos.x + 3.5, winPos.y + 3.2, winPos.z - 7.5);
      if (this.smoothCamPos === null) {
        this.smoothCamPos = targetPos.clone();
      } else {
        this.smoothCamPos.lerp(targetPos, 0.08);
      }
      return this.smoothCamPos;
    }

    const alive = this.cars.filter(c => c.isAlive);
    if (alive.length === 0) return new THREE.Vector3(0, -28, 230);

    // Track leader (highest Z coordinate)
    const sorted = [...alive].sort((a, b) => b.body.translation().z - a.body.translation().z);
    const leader = sorted[0].body.translation();

    // Track geometry at leader
    const track = this.getTrackAtZ(leader.z);
    const D = track.dir; // Normalized track direction

    // Normal vector perpendicular to track in Y/Z plane
    const U = new THREE.Vector3(0, 1, 0);
    const N = U.clone().sub(D.clone().multiplyScalar(U.dot(D))).normalize();

    // Position camera 12.0 units behind and 5.2 units above the track normal
    const camX = leader.x * 0.95;
    const camY = leader.y - D.y * 12.0 + N.y * 5.2;
    const camZ = leader.z - D.z * 12.0 + N.z * 5.2;

    const targetPos = new THREE.Vector3(camX, camY, camZ);

    if (this.smoothCamPos === null) {
      this.smoothCamPos = targetPos.clone();
    } else {
      this.smoothCamPos.lerp(targetPos, 0.15);
    }

    return this.smoothCamPos;
  }

  getCameraLookAt() {
    if (this.winner) {
      const winPos = this.winner.body.translation();
      const lookTarget = new THREE.Vector3(winPos.x, winPos.y + 1.0, winPos.z);
      if (this.smoothLookAt === null) {
        this.smoothLookAt = lookTarget.clone();
      } else {
        this.smoothLookAt.lerp(lookTarget, 0.10);
      }
      return this.smoothLookAt;
    }

    const alive = this.cars.filter(c => c.isAlive);
    if (alive.length === 0) return new THREE.Vector3(0, -30, 240);

    const sorted = [...alive].sort((a, b) => b.body.translation().z - a.body.translation().z);
    const leader = sorted[0].body.translation();

    const track = this.getTrackAtZ(leader.z);
    const D = track.dir;
    const U = new THREE.Vector3(0, 1, 0);
    const N = U.clone().sub(D.clone().multiplyScalar(U.dot(D))).normalize();

    // Look at point ahead of leader along track slope
    const lookX = leader.x;
    const lookY = leader.y + D.y * 5.0 + N.y * 0.8;
    const lookZ = leader.z + D.z * 5.0 + N.z * 0.8;

    const lookTarget = new THREE.Vector3(lookX, lookY, lookZ);

    if (this.smoothLookAt === null) {
      this.smoothLookAt = lookTarget.clone();
    } else {
      this.smoothLookAt.lerp(lookTarget, 0.18);
    }

    return this.smoothLookAt;
  }
}
