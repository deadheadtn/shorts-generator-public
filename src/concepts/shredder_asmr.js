/**
 * Concept 3: The Industrial Shredder / Hydraulic Press ASMR
 * Tactile destruction physics with counter-rotating spiked gears and voxel shatter.
 */
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export class ShredderASMRConcept {
  constructor(engine) {
    this.engine = engine;
    this.scene = engine.scene;
    this.world = engine.world;
    this.rollers = [];
    this.voxels = [];
    this.crushedCount = 0;
    this.pressurePsi = 8500;
    // Instant 0.0s First Object Engagement to prevent 2-second swipe away
    const types = ['rubiks', 'gold_bars', 'diamond_prism', 'titanium_orb'];
    this.spawnSchedule = Array.from({ length: 14 }, (_, i) => ({
      time: i === 0 ? 0.0 : (2.6 + (i - 1) * 3.8),
      type: types[i % types.length],
      isFirst: i === 0
    }));
    this.spawnedIndices = new Set();
  }

  build() {
    const pal = this.engine.config.color_palette;

    // Dedicated Shredder Lighting
    const shredderSpot = new THREE.SpotLight(0xffffff, 2.2, 35, Math.PI / 4, 0.4);
    shredderSpot.position.set(0, 12, 8);
    this.scene.add(shredderSpot);

    // 1. Feeding Funnel / Hopper Plates
    for (const side of [-1, 1]) {
      const plateGeo = new THREE.BoxGeometry(4.5, 0.4, 3.2);
      const plateMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.9,
        roughness: 0.2
      });
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.set(side * 3.6, 6.0, 0);
      plate.rotation.z = -side * Math.PI / 4;
      plate.receiveShadow = true;
      this.scene.add(plate);

      // Neon Guide Strip
      const neonMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.primary_neon),
        emissive: new THREE.Color(pal.primary_neon),
        emissiveIntensity: 1.5
      });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 3.22), neonMat);
      strip.position.set(0, 0.22, 0);
      plate.add(strip);

      const pDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(side * 3.6, 6.0, 0);
      pDesc.setRotation({
        x: 0,
        y: 0,
        z: Math.sin((-side * Math.PI / 4) / 2),
        w: Math.cos((-side * Math.PI / 4) / 2)
      });
      const pBody = this.world.createRigidBody(pDesc);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(2.25, 0.2, 1.6).setRestitution(0.3), pBody);
    }

    // 2. Dual Counter-Rotating Spiked Shredder Rollers
    const rollerRadius = 1.6;
    const rollerLength = 3.2;
    const toothCount = 14;

    for (const side of [-1, 1]) {
      const posX = side * 1.75;
      const posY = 1.0;

      const rollerGroup = new THREE.Group();
      rollerGroup.position.set(posX, posY, 0);
      this.scene.add(rollerGroup);

      // Core Cylinder (Industrial Forged High-Carbon Steel)
      const coreGeo = new THREE.CylinderGeometry(rollerRadius, rollerRadius, rollerLength, 32);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.35,
        clearcoatRoughness: 0.20
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.rotation.x = Math.PI / 2;
      coreMesh.castShadow = true;
      rollerGroup.add(coreMesh);

      // Interlocking Spiked Teeth with Carbide Hardened Steel & Neon Edge
      for (let i = 0; i < toothCount; i++) {
        const angle = (i / toothCount) * Math.PI * 2;
        const toothGeo = new THREE.ConeGeometry(0.38, 0.8, 4);
        const toothMat = new THREE.MeshStandardMaterial({
          color: 0x64748b,
          metalness: 0.90,
          roughness: 0.18,
          emissive: new THREE.Color(side === -1 ? pal.primary_neon : (pal.secondary_neon || '#ff0055')),
          emissiveIntensity: 0.45
        });
        const toothMesh = new THREE.Mesh(toothGeo, toothMat);
        toothMesh.position.set(Math.cos(angle) * (rollerRadius + 0.3), Math.sin(angle) * (rollerRadius + 0.3), (i % 3 - 1) * 0.9);
        toothMesh.rotation.z = angle - Math.PI / 2;
        toothMesh.castShadow = true;
        rollerGroup.add(toothMesh);
      }

      // Rapier Kinematic Roller Body
      const rDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(posX, posY, 0);
      const rBody = this.world.createRigidBody(rDesc);
      const rCol = RAPIER.ColliderDesc.cylinder(rollerLength / 2, rollerRadius + 0.35)
        .setRestitution(0.1)
        .setFriction(0.9);
      this.world.createCollider(rCol, rBody);

      this.rollers.push({
        group: rollerGroup,
        body: rBody,
        side,
        speed: (side === -1 ? -1 : 1) * 2.8, // Inward counter-rotation
        posX,
        posY
      });
    }

    // 3. Bottom Collection Bin Walls
    this.engine.createSleekRail(-3.0, -8.0, 0.3, 10.0, 3.2, pal.primary_neon, 1);
    this.engine.createSleekRail(3.0, -8.0, 0.3, 10.0, 3.2, pal.primary_neon, -1);
    this.engine.createSleekHorizontalRail(0, -13.0, 6.0, 0.3, 3.2, pal.primary_neon);
  }

  spawnRubiksCube(startY = 9.5, initialVy = -3.0) {
    // 3x3x3 = 27 colored sub-voxels
    const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff8800, 0xffffff];
    const size = 0.55;
    const spacing = 0.58;

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const colIndex = Math.abs(x + y * 2 + z * 3) % colors.length;
          const geo = new THREE.BoxGeometry(size, size, size);
          const mat = new THREE.MeshPhysicalMaterial({
            color: colors[colIndex],
            roughness: 0.15,
            metalness: 0.1,
            clearcoat: 1.0
          });
          const mesh = new THREE.Mesh(geo, mat);
          const px = x * spacing;
          const py = startY + y * spacing;
          const pz = z * spacing;
          mesh.position.set(px, py, pz);
          this.scene.add(mesh);

          const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(px, py, pz)
            .setLinearDamping(0.05)
            .setAngularDamping(0.1);
          const body = this.world.createRigidBody(bodyDesc);
          body.setAdditionalMass(0.4, true);
          body.setLinvel({ x: 0, y: initialVy, z: 0 }, true);

          const colDesc = RAPIER.ColliderDesc.cuboid(size / 2, size / 2, size / 2)
            .setRestitution(0.3)
            .setFriction(0.7)
            .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
          const collider = this.world.createCollider(colDesc, body);

          this.voxels.push({
            mesh,
            body,
            colliderHandle: collider.handle,
            isCrushed: false,
            colorHex: `#${colors[colIndex].toString(16).padStart(6, '0')}`
          });
        }
      }
    }
  }

  spawnGoldBars(startY = 9.5, initialVy = -3.0) {
    // 3 layers of gold bullion ingots
    const barW = 1.4;
    const barH = 0.45;
    const barD = 0.7;

    for (let layer = 0; layer < 4; layer++) {
      for (let i = -1; i <= 1; i++) {
        const geo = new THREE.BoxGeometry(barW, barH, barD);
        const mat = new THREE.MeshPhysicalMaterial({
          color: 0xffd700,
          metalness: 0.98,
          roughness: 0.12,
          clearcoat: 1.0,
          emissive: 0xffaa00,
          emissiveIntensity: 0.4
        });
        const mesh = new THREE.Mesh(geo, mat);
        const px = i * 0.9 + (layer % 2 === 0 ? 0 : 0.2);
        const py = startY + layer * 0.55;
        const pz = (Math.random() - 0.5) * 0.4;
        mesh.position.set(px, py, pz);
        this.scene.add(mesh);

        const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(px, py, pz)
          .setLinearDamping(0.05);
        const body = this.world.createRigidBody(bodyDesc);
        body.setAdditionalMass(2.5, true);
        body.setLinvel({ x: 0, y: initialVy, z: 0 }, true);

        const colDesc = RAPIER.ColliderDesc.cuboid(barW / 2, barH / 2, barD / 2)
          .setRestitution(0.25)
          .setFriction(0.6)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
        const collider = this.world.createCollider(colDesc, body);

        this.voxels.push({
          mesh,
          body,
          colliderHandle: collider.handle,
          isCrushed: false,
          colorHex: '#ffd700'
        });
      }
    }
  }

  spawnDiamondPrism(startY = 9.5, initialVy = -3.0) {
    const geo = new THREE.OctahedronGeometry(1.4, 0);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x00f3ff,
      metalness: 0.1,
      roughness: 0.05,
      transmission: 0.85,
      thickness: 1.2,
      clearcoat: 1.0,
      emissive: 0x00f3ff,
      emissiveIntensity: 0.6
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, startY, 0);
    this.scene.add(mesh);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, startY, 0);
    const body = this.world.createRigidBody(bodyDesc);
    body.setAdditionalMass(5.0, true);
    body.setLinvel({ x: 0, y: initialVy, z: 0 }, true);

    const colDesc = RAPIER.ColliderDesc.ball(1.2)
      .setRestitution(0.5)
      .setFriction(0.7)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const collider = this.world.createCollider(colDesc, body);

    this.voxels.push({
      mesh,
      body,
      colliderHandle: collider.handle,
      isCrushed: false,
      colorHex: '#00f3ff'
    });
  }

  spawnTitaniumOrb(startY = 9.5, initialVy = -3.0) {
    const geo = new THREE.SphereGeometry(1.5, 32, 32);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xff0055,
      metalness: 0.95,
      roughness: 0.1,
      clearcoat: 1.0,
      emissive: 0xff2200,
      emissiveIntensity: 0.5
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, startY, 0);
    this.scene.add(mesh);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, startY, 0);
    const body = this.world.createRigidBody(bodyDesc);
    body.setAdditionalMass(10.0, true);
    body.setLinvel({ x: 0, y: initialVy, z: 0 }, true);

    const colDesc = RAPIER.ColliderDesc.ball(1.5)
      .setRestitution(0.35)
      .setFriction(0.8)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const collider = this.world.createCollider(colDesc, body);

    this.voxels.push({
      mesh,
      body,
      colliderHandle: collider.handle,
      isCrushed: false,
      colorHex: '#ff0055'
    });
  }

  update(timeSec, dt) {
    // 1. Check Spawns
    this.spawnSchedule.forEach((item, idx) => {
      if (timeSec >= item.time && !this.spawnedIndices.has(idx)) {
        this.spawnedIndices.add(idx);
        const startY = item.isFirst ? 4.2 : 9.5;
        const initialVy = item.isFirst ? -6.5 : -2.5;
        if (item.type === 'rubiks') this.spawnRubiksCube(startY, initialVy);
        if (item.type === 'gold_bars') this.spawnGoldBars(startY, initialVy);
        if (item.type === 'diamond_prism') this.spawnDiamondPrism(startY, initialVy);
        if (item.type === 'titanium_orb') this.spawnTitaniumOrb(startY, initialVy);
      }
    });

    // 2. Rotate Shredder Rollers & Kinematics
    this.rollers.forEach(r => {
      const angle = timeSec * r.speed;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      r.group.quaternion.copy(q);
      r.body.setNextKinematicRotation(q);
    });

    // 3. Update Voxel Bodies & Shredder Suction Dynamics
    let crushingNow = false;
    this.voxels.forEach(v => {
      const pos = v.body.translation();
      const rot = v.body.rotation();

      v.mesh.position.set(pos.x, pos.y, pos.z);
      v.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);

      // In the crushing zone (between rollers: y between -0.5 and 2.5, |x| < 1.8)
      if (pos.y > -0.5 && pos.y < 2.5 && Math.abs(pos.x) < 2.0) {
        crushingNow = true;
        // Inward pull force
        const inwardForceX = (pos.x > 0 ? -12.0 : 12.0);
        v.body.applyImpulse({ x: inwardForceX * dt, y: -25.0 * dt, z: 0 }, true);

        if (!v.isCrushed && Math.random() < 0.25) {
          v.isCrushed = true;
          this.crushedCount++;
          this.engine.particles.burst(pos.x, pos.y, pos.z, v.colorHex, 20, 1.2);
          if (this.engine.floatingTexts && Math.random() < 0.4) {
            this.engine.floatingTexts.spawn(pos.x, pos.y, pos.z, 500, '⚡ CRUSH!');
          }
        }
      }
    });

    // Dynamic Pressure PSI Gauge
    if (crushingNow) {
      this.pressurePsi = Math.min(22500, this.pressurePsi + 350);
    } else {
      this.pressurePsi = Math.max(6500, this.pressurePsi - 200);
    }
  }

  getCameraTarget() {
    return new THREE.Vector3(0, 3.2, 19.5);
  }

  getCameraLookAt() {
    return new THREE.Vector3(0, 2.0, 0);
  }
}
