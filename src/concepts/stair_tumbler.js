/**
 * Concept 1: 100 Speed Bumps / Stair Tumbler of Doom
 * Heavy-impact tumbling physics with high-speed locked chase camera,
 * tall containment guard rails, and glowing cyber beacon pylons.
 */
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export class StairTumblerConcept {
  constructor(engine) {
    this.engine = engine;
    this.scene = engine.scene;
    this.world = engine.world;
    this.safe = null;
    this.obstacles = [];
    this.totalSteps = 100;
    this.currentStep = 0;
    this.integrity = 100;
    this.stepHeight = 0.75;
    this.stepDepth = 1.6;
    this.stairWidth = 7.0;
  }

  build() {
    const pal = this.engine.config.color_palette;
    const startY = 22.0;
    const startZ = -6.0;

    // 0. Atmospheric Cyber Stadium Arena Backdrop (Eliminates dead black void)
    const backdropGeo = new THREE.CylinderGeometry(28, 28, 42, 32, 1, true, -Math.PI / 2, Math.PI);
    const backdropMat = new THREE.MeshStandardMaterial({
      color: 0x0a0f1d,
      roughness: 0.85,
      metalness: 0.2,
      side: THREE.BackSide
    });
    const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    backdropMesh.position.set(0, startY - 4.0, startZ + 14.0);
    this.scene.add(backdropMesh);

    // Vertical Horizon Neon Beacons behind starting steps
    for (const bx of [-12, -6, 0, 6, 12]) {
      const bGeo = new THREE.BoxGeometry(0.16, 28.0, 0.16);
      const bMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(pal.primary_neon),
        transparent: true,
        opacity: 0.30
      });
      const bMesh = new THREE.Mesh(bGeo, bMat);
      bMesh.position.set(bx, startY + 8.0, startZ - 6.5);
      this.scene.add(bMesh);
    }

    // 1. Build the 100 Steps of Doom
    for (let i = 0; i < this.totalSteps; i++) {
      const stepY = startY - i * this.stepHeight;
      const stepZ = startZ + i * this.stepDepth * 0.45;
      const isMilestone = (i > 0 && i % 20 === 0);

      // Step Platform Mesh
      const stepGeo = new THREE.BoxGeometry(this.stairWidth, this.stepHeight, this.stepDepth);
      const stepMat = new THREE.MeshStandardMaterial({
        color: isMilestone ? 0x1e1b4b : 0x0f172a,
        metalness: 0.85,
        roughness: 0.25
      });
      const stepMesh = new THREE.Mesh(stepGeo, stepMat);
      stepMesh.position.set(0, stepY, stepZ);
      stepMesh.receiveShadow = true;
      this.scene.add(stepMesh);

      // Neon Step Edge Strip
      const edgeGeo = new THREE.BoxGeometry(this.stairWidth, 0.08, 0.08);
      const edgeMat = new THREE.MeshBasicMaterial({
        color: isMilestone ? new THREE.Color(pal.secondary_neon || '#ffd700') : new THREE.Color(pal.primary_neon)
      });
      const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
      edgeMesh.position.set(0, stepY + this.stepHeight * 0.46, stepZ + this.stepDepth * 0.48);
      this.scene.add(edgeMesh);

      // Milestone Step Number Sign
      if (isMilestone) {
        const signCanvas = document.createElement('canvas');
        signCanvas.width = 256;
        signCanvas.height = 128;
        const sCtx = signCanvas.getContext('2d');
        sCtx.fillStyle = '#080c18';
        sCtx.fillRect(0, 0, 256, 128);
        sCtx.strokeStyle = '#ff0055';
        sCtx.lineWidth = 6;
        sCtx.strokeRect(4, 4, 248, 120);
        sCtx.fillStyle = '#ffffff';
        sCtx.font = '900 48px sans-serif';
        sCtx.textAlign = 'center';
        sCtx.textBaseline = 'middle';
        sCtx.fillText(`STEP ${i}`, 128, 64);

        const signTex = new THREE.CanvasTexture(signCanvas);
        signTex.colorSpace = THREE.SRGBColorSpace;
        signTex.generateMipmaps = false;
        signTex.minFilter = THREE.LinearFilter;
        const signMat = new THREE.MeshBasicMaterial({ map: signTex });
        const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), signMat);
        signMesh.position.set(0, stepY, stepZ + this.stepDepth * 0.52);
        this.scene.add(signMesh);
      }

      // Rapier Collider for Step
      const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, stepY, stepZ);
      const body = this.world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.cuboid(this.stairWidth / 2, this.stepHeight / 2, this.stepDepth / 2)
        .setRestitution(0.35)
        .setFriction(0.65);
      this.world.createCollider(colDesc, body);
    }

    // 2. Cyber Beacon Pylons Every 10 Steps (On outer sides, never clipping camera!)
    for (let i = 10; i < this.totalSteps; i += 10) {
      const stepY = startY - i * this.stepHeight;
      const stepZ = startZ + i * this.stepDepth * 0.45;

      const pylonMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        metalness: 0.9,
        roughness: 0.2
      });
      const pylonNeonMat = new THREE.MeshBasicMaterial({
        color: i % 20 === 0 ? new THREE.Color(pal.secondary_neon || '#ffd700') : new THREE.Color(pal.primary_neon)
      });

      for (const px of [-1, 1]) {
        const posX = px * (this.stairWidth / 2 + 1.2);
        // Vertical Pylon Column
        const pGeo = new THREE.CylinderGeometry(0.25, 0.35, 7.0, 16);
        const pMesh = new THREE.Mesh(pGeo, pylonMat);
        pMesh.position.set(posX, stepY + 2.5, stepZ);
        this.scene.add(pMesh);

        // Glowing Beacon Orb on Top
        const orbGeo = new THREE.SphereGeometry(0.40, 16, 16);
        const orbMesh = new THREE.Mesh(orbGeo, pylonNeonMat);
        orbMesh.position.set(posX, stepY + 6.2, stepZ);
        this.scene.add(orbMesh);
      }
    }

    // 3. Tall Heavy-Duty Side Guard Rails (4.8 units tall, completely prevents safe escaping)
    for (const side of [-1, 1]) {
      const railX = (side * this.stairWidth) / 2;
      const totalLen = Math.sqrt(
        Math.pow(this.totalSteps * this.stepHeight, 2) +
        Math.pow(this.totalSteps * this.stepDepth * 0.45, 2)
      );
      const midY = startY - (this.totalSteps * this.stepHeight) / 2;
      const midZ = startZ + (this.totalSteps * this.stepDepth * 0.45) / 2;
      const angleX = Math.atan2(this.totalSteps * this.stepHeight, this.totalSteps * this.stepDepth * 0.45);

      const railHeight = 4.8;
      const railGeo = new THREE.BoxGeometry(0.4, railHeight, totalLen);
      const railMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.92,
        roughness: 0.15
      });
      const railMesh = new THREE.Mesh(railGeo, railMat);
      railMesh.position.set(railX, midY + 2.2, midZ);
      railMesh.rotation.x = -angleX + Math.PI / 2;
      this.scene.add(railMesh);

      // Glowing Neon Top Strip on Guard Rail
      const stripGeo = new THREE.BoxGeometry(0.14, 0.14, totalLen);
      const stripMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.primary_neon),
        emissive: new THREE.Color(pal.primary_neon),
        emissiveIntensity: 2.2
      });
      const stripMesh = new THREE.Mesh(stripGeo, stripMat);
      stripMesh.position.set(railX, midY + railHeight / 2 + 2.2, midZ);
      stripMesh.rotation.x = -angleX + Math.PI / 2;
      this.scene.add(stripMesh);

      // Rapier Collider for Rail (4.8 units tall, safe CANNOT bounce over)
      const rBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(railX, midY + 2.2, midZ);
      rBodyDesc.setRotation({
        x: Math.sin((-angleX + Math.PI / 2) / 2),
        y: 0,
        z: 0,
        w: Math.cos((-angleX + Math.PI / 2) / 2)
      });
      const rBody = this.world.createRigidBody(rBodyDesc);
      const rCol = RAPIER.ColliderDesc.cuboid(0.20, railHeight / 2, totalLen / 2)
        .setRestitution(0.45)
        .setFriction(0.20);
      this.world.createCollider(rCol, rBody);
    }

    // 4. Spinning Hammer Obstacles at Steps 20, 40, 60, 80
    // Fix: Use horizontal cuboid collider matching the spinning horizontal blade
    [20, 40, 60, 80].forEach((stepIdx, idx) => {
      const stepY = startY - stepIdx * this.stepHeight + 1.8;
      const stepZ = startZ + stepIdx * this.stepDepth * 0.45;

      const hammerLen = 5.5;
      const hammerGeo = new THREE.CylinderGeometry(0.4, 0.4, hammerLen, 24);
      const hammerMat = new THREE.MeshStandardMaterial({
        color: 0xff0033,
        emissive: 0xff0033,
        emissiveIntensity: 1.8,
        metalness: 0.9,
        roughness: 0.15
      });
      const hammerMesh = new THREE.Mesh(hammerGeo, hammerMat);
      hammerMesh.position.set(0, stepY, stepZ);
      hammerMesh.rotation.z = Math.PI / 2;
      this.scene.add(hammerMesh);

      const hBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, stepY, stepZ);
      const hBody = this.world.createRigidBody(hBodyDesc);
      // Horizontal cuboid collider that rotates with the hammer:
      const hCol = RAPIER.ColliderDesc.cuboid(hammerLen / 2, 0.4, 0.4).setRestitution(0.60);
      this.world.createCollider(hCol, hBody);

      this.obstacles.push({
        mesh: hammerMesh,
        body: hBody,
        speed: (idx % 2 === 0 ? 1 : -1) * 3.5,
        baseY: stepY,
        baseZ: stepZ
      });
    });

    // 5. Spawn High-Detail 100,000 KG Obsidian Anvil / Vault Monolith
    const safeW = 1.6;
    const safeH = 1.6;
    const safeD = 1.6;
    const safeGeo = new THREE.BoxGeometry(safeW, safeH, safeD);

    const isObsidian = (this.engine.config.title || '').toLowerCase().includes('obsidian');
    const isDiamond = (this.engine.config.title || '').toLowerCase().includes('diamond');

    const safeMat = new THREE.MeshPhysicalMaterial({
      color: isDiamond ? 0x70e0ff : (isObsidian ? 0x090d16 : 0xffd700),
      metalness: isDiamond ? 0.12 : (isObsidian ? 0.92 : 0.92),
      roughness: isDiamond ? 0.08 : (isObsidian ? 0.22 : 0.24),
      transmission: isDiamond ? 0.78 : 0.0,
      ior: isDiamond ? 2.42 : 1.5,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      emissive: isDiamond ? 0x00f3ff : (isObsidian ? 0x1e1b4b : 0x78350f),
      emissiveIntensity: isDiamond ? 0.30 : 0.12
    });

    const safeSpawnY = startY + 0.55;
    const safeSpawnZ = startZ + 0.85;
    const safeMesh = new THREE.Mesh(safeGeo, safeMat);
    safeMesh.position.set(0, safeSpawnY, safeSpawnZ);
    safeMesh.castShadow = true;
    this.scene.add(safeMesh);

    // Tactical Gunmetal Steel Corner Reinforcement Plates (8 corners)
    const bracketMat = new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      metalness: 0.92,
      roughness: 0.35,
      clearcoat: 0.50
    });
    const bSize = 0.35;
    const halfSafe = safeW / 2;
    for (const cx of [-1, 1]) {
      for (const cy of [-1, 1]) {
        for (const cz of [-1, 1]) {
          const bGeo = new THREE.BoxGeometry(bSize, bSize, bSize);
          const bMesh = new THREE.Mesh(bGeo, bracketMat);
          bMesh.position.set(cx * (halfSafe - bSize / 4), cy * (halfSafe - bSize / 4), cz * (halfSafe - bSize / 4));
          safeMesh.add(bMesh);
        }
      }
    }

    // Heavy Vault Door Detail on Front Face (Z+)
    const doorFrameGeo = new THREE.BoxGeometry(safeW * 0.75, safeH * 0.75, 0.06);
    const doorFrameMat = new THREE.MeshPhysicalMaterial({
      color: isObsidian ? 0x1e293b : 0xb45309,
      metalness: 0.92,
      roughness: 0.20
    });
    const doorFrame = new THREE.Mesh(doorFrameGeo, doorFrameMat);
    doorFrame.position.set(0, 0, halfSafe + 0.03);
    safeMesh.add(doorFrame);

    // Chrome Vault Combination Dial
    const dialGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.12, 32);
    const dial = new THREE.Mesh(dialGeo, bracketMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 0, halfSafe + 0.09);
    safeMesh.add(dial);

    // Glowing Neon Safe Edge Lines
    const edges = new THREE.EdgesGeometry(safeGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: isObsidian ? 0x00c8e0 : 0xffffff,
      linewidth: 2.5
    });
    const lineSegments = new THREE.LineSegments(edges, lineMat);
    safeMesh.add(lineSegments);

    const safeBodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, safeSpawnY, safeSpawnZ)
      .setLinearDamping(0.02)
      .setAngularDamping(0.06);

    const safeBody = this.world.createRigidBody(safeBodyDesc);
    safeBody.setAdditionalMass(35.0, true);
    // Instant aggressive downward tumble over the front lip of step 0 onto step 1
    safeBody.setLinvel({ x: 0.18, y: -7.5, z: 6.5 }, true);
    safeBody.setAngvel({ x: 5.5, y: 0.2, z: 0.1 }, true);

    const safeCol = RAPIER.ColliderDesc.cuboid(safeW / 2, safeH / 2, safeD / 2)
      .setRestitution(0.40)
      .setFriction(0.50)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    this.world.createCollider(safeCol, safeBody);

    this.safe = {
      mesh: safeMesh,
      body: safeBody,
      startY: safeSpawnY,
      startZ: safeSpawnZ,
      speedKmH: 0
    };
  }

  update(timeSec, dt) {
    if (!this.safe) return;

    // 1. Update spinning hammer obstacles
    this.obstacles.forEach(obs => {
      const angle = timeSec * obs.speed;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      obs.mesh.quaternion.copy(q);
      obs.body.setNextKinematicRotation(q);
    });

    // 2. Sync Safe mesh to physics body
    const pos = this.safe.body.translation();
    const rot = this.safe.body.rotation();
    this.safe.mesh.position.set(pos.x, pos.y, pos.z);
    this.safe.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);

    // 3. Calculate step progress & speed
    const dropDist = Math.max(0, this.safe.startY - pos.y);
    this.currentStep = Math.min(this.totalSteps, Math.floor(dropDist / this.stepHeight));

    const linvel = this.safe.body.linvel();
    const speed = Math.sqrt(linvel.x * linvel.x + linvel.y * linvel.y + linvel.z * linvel.z);
    this.safe.speedKmH = Math.round(speed * 3.6);

    // If safe reaches bottom, reset cleanly for infinite loop
    if (this.currentStep >= this.totalSteps || pos.y < -85) {
      this.safe.body.setTranslation({ x: 0, y: this.safe.startY, z: this.safe.startZ }, true);
      this.safe.body.setLinvel({ x: 0.18, y: -9.5, z: 5.5 }, true);
      this.safe.body.setAngvel({ x: 4.2, y: 0.5, z: 0.1 }, true);
      this.integrity = 100;
    }
  }

  onCollision(impulse) {
    if (impulse > 4.0) {
      this.integrity = Math.max(12, this.integrity - Math.floor(impulse * 0.4));
      const pos = this.safe.body.translation();
      this.engine.particles.burst(pos.x, pos.y, pos.z, '#ffd700', 35, 1.6);
      if (this.engine.floatingTexts) {
        this.engine.floatingTexts.spawn(pos.x, pos.y, pos.z, 250, '💥 CRUNCH!');
      }
      if (this.engine.collisionEvents && impulse > 8.0) {
        this.engine.collisionEvents.push({
          type: 'meme_sound',
          sound: impulse > 14.0 ? 'metal_pipe' : 'bonk',
          timestampMs: Math.round((this.engine.timeSec || 0) * 1000),
          volume: Math.min(1.0, 0.6 + impulse * 0.02)
        });
      }
    }
  }

  getCameraTarget() {
    if (!this.safe) return new THREE.Vector3(0, 24, -12);
    const pos = this.safe.body.translation();
    // Centered chase: pos.x followed directly, 4.2 above, 5.5 behind
    return new THREE.Vector3(pos.x, pos.y + 4.2, pos.z - 5.5);
  }

  getCameraLookAt() {
    if (!this.safe) return new THREE.Vector3(0, 10, 5);
    const pos = this.safe.body.translation();
    // Look through the safe's center, slightly angled down along the stair slope
    return new THREE.Vector3(pos.x, pos.y + 0.4, pos.z + 1.0);
  }
}
