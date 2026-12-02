import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * ============================================================================
 * CAT FLOOR ENGINE - "Whitewashed Wood Floor" Cat TV Generator
 * ============================================================================
 * Designed to exact viral Cat TV specifications:
 * - 16:9 4K/1080p high-key whitewashed wood floor aesthetic
 * - Locked top-down PerspectiveCamera (fov: 35, pos: [0, 18, 2.5], lookAt: [0, 0, 0])
 * - Soft offset directional drop shadow rig (-4, 15, 3)
 * - 4 Procedural Actors:
 *   1. StringToy: 45-node Verlet rope with braided ridges, curled hook tip, Y-lift
 *   2. UfoToy: Multi-tiered sky blue saucer with LED dots, chrome collar & spinning cat head
 *   3. MouseActor: Teardrop body, flicking ears, twitching nose (14 Hz), 8-segment whip tail
 *   4. InsectActor: Dual high-contrast glossy beetles with 6-leg tripod gait & sweeping antennae
 * - Deterministic frame stepping via window.stepFrame(frameIdx) at 60 FPS
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// Procedural Whitewashed Wood Plank Texture Generator (2048x2048)
// ----------------------------------------------------------------------------
export function generateWhitewashedWoodTextures() {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Bump/normal canvas for tactile wood seams and cathedral grain relief
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d');

  // 1. High-key warm off-white base color (#F5F4F2)
  ctx.fillStyle = '#F5F4F2';
  ctx.fillRect(0, 0, size, size);

  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, size, size);

  // 2. Subtle micro-grain noise and tonal variation across planks
  const plankCount = 7;
  const plankHeight = size / plankCount;

  // Draw 6 horizontal plank seams (#DCD9D4, 3px soft groove lines)
  for (let p = 0; p < plankCount; p++) {
    const plankTop = p * plankHeight;
    const plankBottom = (p + 1) * plankHeight;

    // Slight individual plank tone tint (imperceptible high-key wood shifts)
    const tintShift = (Math.sin(p * 1.7) * 2.5 + Math.cos(p * 3.1) * 1.5);
    const r = Math.min(255, Math.max(240, Math.round(245 + tintShift)));
    const g = Math.min(255, Math.max(239, Math.round(244 + tintShift * 0.9)));
    const b = Math.min(255, Math.max(237, Math.round(242 + tintShift * 0.7)));
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, plankTop, size, plankHeight);

    // Longitudinal wood grain fibers along X
    for (let f = 0; f < 100; f++) {
      const fiberY = plankTop + Math.random() * plankHeight;
      const alpha = 0.08 + Math.random() * 0.12;
      ctx.strokeStyle = `rgba(215, 208, 200, ${alpha})`;
      ctx.lineWidth = 1.5 + Math.random() * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, fiberY);
      ctx.bezierCurveTo(
        size * 0.33, fiberY + (Math.random() - 0.5) * 8,
        size * 0.66, fiberY + (Math.random() - 0.5) * 8,
        size, fiberY
      );
      ctx.stroke();
    }

    // Low-contrast cathedral wood-grain curves (rgba(215, 210, 204, 0.35))
    const archCount = 2 + (p % 2);
    for (let a = 0; a < archCount; a++) {
      const archCenterX = (size / (archCount + 1)) * (a + 1) + (Math.sin(p * 2.5 + a) * 160);
      const archCenterY = plankTop + plankHeight * 0.5 + (Math.cos(p * 1.9 + a) * 40);
      const ringCount = 18;

      for (let ring = 0; ring < ringCount; ring++) {
        const radiusY = 16 + ring * 12.0;
        const radiusX = radiusY * (2.6 + Math.sin(a * 1.2) * 0.5);
        const curveAlpha = 0.18 + (ring / ringCount) * 0.18; // max ~0.36

        ctx.strokeStyle = `rgba(210, 202, 194, ${curveAlpha})`;
        ctx.lineWidth = 2.2 + Math.sin(ring * 0.8) * 0.8;

        // Cathedral parabolic arch
        ctx.beginPath();
        const startX = Math.max(0, archCenterX - radiusX);
        const endX = Math.min(size, archCenterX + radiusX);
        const step = 16;

        for (let x = startX; x <= endX; x += step) {
          const dx = (x - archCenterX) / radiusX;
          if (Math.abs(dx) <= 1.0) {
            // Parabola with gentle natural waviness
            const archY = archCenterY + (1 - dx * dx) * radiusY + Math.sin(x * 0.015 + ring) * 5.0;
            if (archY >= plankTop && archY <= plankBottom) {
              if (x === startX) ctx.moveTo(x, archY);
              else ctx.lineTo(x, archY);
            }
          }
        }
        ctx.stroke();

        // Subtle bump line for grain
        bumpCtx.strokeStyle = `rgba(130, 130, 130, 0.25)`;
        bumpCtx.lineWidth = 2.0;
        bumpCtx.stroke();
      }
    }
  }

  // 3. Draw the 6 horizontal plank seams (depth grooves + beveled highlight)
  for (let s = 1; s < plankCount; s++) {
    const seamY = Math.round(s * plankHeight);

    // Soft groove outer shadow (#DCD9D4, 6px soft line)
    ctx.strokeStyle = '#DCD9D4';
    ctx.lineWidth = 6.0;
    ctx.beginPath();
    ctx.moveTo(0, seamY);
    ctx.lineTo(size, seamY);
    ctx.stroke();

    // Center micro-groove line for tactile plank gap definition
    ctx.strokeStyle = '#BEB8B0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, seamY);
    ctx.lineTo(size, seamY);
    ctx.stroke();

    // Subtle upper edge highlight for plank bevel
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, seamY - 3);
    ctx.lineTo(size, seamY - 3);
    ctx.stroke();

    // Bump map seam groove (dark depression groove)
    bumpCtx.strokeStyle = '#303030';
    bumpCtx.lineWidth = 6.0;
    bumpCtx.beginPath();
    bumpCtx.moveTo(0, seamY);
    bumpCtx.lineTo(size, seamY);
    bumpCtx.stroke();

    // Bump map bevel highlight
    bumpCtx.strokeStyle = '#C0C0C0';
    bumpCtx.lineWidth = 2.5;
    bumpCtx.beginPath();
    bumpCtx.moveTo(0, seamY - 3);
    bumpCtx.lineTo(size, seamY - 3);
    bumpCtx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 16;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.ClampToEdgeWrapping;
  bumpTexture.wrapT = THREE.ClampToEdgeWrapping;
  bumpTexture.generateMipmaps = true;

  return { texture, bumpTexture };
}

// ----------------------------------------------------------------------------
// Procedural Braided Cord Texture (Normal/Bump ridges)
// ----------------------------------------------------------------------------
export function generateBraidedCordTexture(baseHex = 0xC83228) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base braided color
  const color = new THREE.Color(baseHex);
  const colStr = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`;
  ctx.fillStyle = colStr;
  ctx.fillRect(0, 0, size, size);

  // Diagonal intertwined braided ridges
  const ridgeSpacing = 16;
  ctx.lineWidth = 4;

  for (let i = -size; i < size * 2; i += ridgeSpacing) {
    // Forward weave strand
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    // Dark valley beside strand
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.moveTo(i + 5, 0);
    ctx.lineTo(i + 5 + size, size);
    ctx.stroke();

    // Backward weave strand
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.moveTo(i + 5, size);
    ctx.lineTo(i + 5 + size, 0);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(24, 2);
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  return texture;
}

/**
 * ============================================================================
 * ACTOR A: The Slithering Braided Cord / String (StringToy)
 * ============================================================================
 * - 45-node Verlet rope chain with distance constraints
 * - Rendered via dynamic CatmullRomCurve3 & TubeGeometry
 * - Pre-bent curled J-hook tail tip (last 5 nodes)
 * - Dynamic Y-elevation (0.05 to 0.45) during pulls so drop shadow separates
 * - Erratic figure-8s, 15-unit sudden yanks, and 2.0s dead freeze
 */
export class StringToy {
  constructor(scene, colorHex = 0xC83228) {
    this.scene = scene;
    this.nodeCount = 45;
    this.segmentLength = 0.20; // total length ~ 8.8 units
    this.radius = 0.14;
    this.nodes = [];
    this.prevNodes = [];
    this.liftY = [];

    // Initialize 45 nodes
    for (let i = 0; i < this.nodeCount; i++) {
      // Start off-screen right
      const x = 14.0 + i * this.segmentLength;
      const y = this.radius;
      const z = 0.0;
      this.nodes.push(new THREE.Vector3(x, y, z));
      this.prevNodes.push(new THREE.Vector3(x, y, z));
      this.liftY.push(0);
    }

    // Material with braided cord ridges
    this.braidedTexture = generateBraidedCordTexture(colorHex);
    this.material = new THREE.MeshStandardMaterial({
      map: this.braidedTexture,
      roughness: 0.65,
      metalness: 0.08
    });

    // Initial dummy curve & tube mesh
    const curve = new THREE.CatmullRomCurve3(this.nodes);
    this.geometry = new THREE.TubeGeometry(curve, 80, this.radius, 12, false);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.scene.add(this.mesh);

    this.visible = true;
    this.yankIntensity = 0;
    this.currentSpeed = 0;
  }

  setVisible(visible) {
    this.visible = visible;
    this.mesh.visible = visible;
  }

  // Choreographed head trajectory across 15-20s window (with empty floor margins at boundary)
  getHeadTarget(localTime) {
    // 0.0 - 0.6s: Off-screen boundary buffer (empty floor frame for seamless multi-seed cuts)
    if (localTime < 0.6) {
      return { x: 18.0, z: 0, yanking: false, freezing: false };
    }
    // 0.6 - 2.0s: Smooth entry from right edge
    if (localTime < 2.0) {
      const t = (localTime - 0.6) / 1.4;
      const ease = 1 - Math.cos((t * Math.PI) / 2);
      const x = THREE.MathUtils.lerp(18.0, 4.5, ease);
      const z = Math.sin(localTime * 4.0) * 1.8;
      return { x, z, yanking: false, freezing: false };
    }
    // 2.0 - 5.0s: Erratic figure-8 across center floor
    if (localTime < 5.0) {
      const t = (localTime - 2.0) * 1.6;
      const scaleX = 4.2;
      const scaleZ = 2.4;
      const x = Math.sin(t) * scaleX;
      const z = Math.sin(t * 2.0) * scaleZ;
      return { x, z, yanking: false, freezing: false };
    }
    // 5.0 - 6.5s: SUDDEN 15-UNIT YANK across to the left!
    if (localTime < 6.5) {
      const t = (localTime - 5.0) / 1.5;
      // High-acceleration snap pull
      const snapEase = Math.pow(t, 2.2);
      const x = THREE.MathUtils.lerp(3.5, -7.5, snapEase);
      const z = THREE.MathUtils.lerp(-1.0, 1.8, Math.sin(t * Math.PI)) + Math.sin(t * 12.0) * 0.4;
      return { x, z, yanking: true, freezing: false };
    }
    // 6.5 - 8.8s: 2.3-SECOND DEAD FREEZE! Curled tip twitches slightly
    if (localTime < 8.8) {
      const freezeX = -7.5;
      const freezeZ = 1.8;
      return { x: freezeX, z: freezeZ, yanking: false, freezing: true };
    }
    // 8.8 - 11.5s: Slow, teasing predatory creep and sudden micro-darts
    if (localTime < 11.5) {
      const t = (localTime - 8.8) / 2.7;
      const creepEase = Math.sin((t * Math.PI) / 2);
      const x = THREE.MathUtils.lerp(-7.5, 2.0, creepEase);
      const z = 1.8 + Math.sin(t * 8.0) * 1.2;
      return { x, z, yanking: false, freezing: false };
    }
    // 11.5 - 18.0s: Final frantic snap pull slithering completely off-screen right
    if (localTime < 18.0) {
      const t = Math.min(1.0, (localTime - 11.5) / 3.5);
      const exitEase = Math.pow(t, 2.5);
      const x = THREE.MathUtils.lerp(2.0, 18.0, exitEase);
      const z = Math.sin(localTime * 7.0) * 2.5;
      return { x, z, yanking: true, freezing: false };
    }
    // 18.0 - 20.0s: Completely off-screen empty floor frame
    return { x: 18.0, z: 0, yanking: false, freezing: false };
  }

  update(timeSec, localTime) {
    if (!this.visible) return { speed: 0, x: 0, z: 0 };

    const target = this.getHeadTarget(localTime);
    const head = this.nodes[0];
    const prevHeadX = head.x;
    const prevHeadZ = head.z;

    // Head movement
    head.x = target.x;
    head.z = target.z;
    head.y = this.radius;

    const dx = head.x - prevHeadX;
    const dz = head.z - prevHeadZ;
    this.currentSpeed = Math.sqrt(dx * dx + dz * dz) * 60; // units/sec

    // Dynamic lift factor based on speed and yanking
    const targetYank = target.yanking ? 1.0 : (this.currentSpeed > 5.0 ? 0.6 : 0.0);
    this.yankIntensity += (targetYank - this.yankIntensity) * 0.15;

    // 1. Verlet Integration for nodes 1..44
    const damping = 0.88;
    for (let i = 1; i < this.nodeCount; i++) {
      const curr = this.nodes[i];
      const prev = this.prevNodes[i];

      const vx = (curr.x - prev.x) * damping;
      const vz = (curr.z - prev.z) * damping;

      prev.x = curr.x;
      prev.z = curr.z;

      curr.x += vx;
      curr.z += vz;
    }

    // 2. Distance Constraints relaxation (10 passes for inextensibility)
    const iterations = 10;
    for (let it = 0; it < iterations; it++) {
      for (let i = 0; i < this.nodeCount - 1; i++) {
        const n1 = this.nodes[i];
        const n2 = this.nodes[i + 1];

        const deltaX = n2.x - n1.x;
        const deltaZ = n2.z - n1.z;
        const dist = Math.sqrt(deltaX * deltaX + deltaZ * deltaZ) || 0.0001;
        const diff = (dist - this.segmentLength) / dist;

        if (i === 0) {
          // Head is locked to target
          n2.x -= deltaX * diff;
          n2.z -= deltaZ * diff;
        } else {
          n1.x += deltaX * diff * 0.5;
          n1.z += deltaZ * diff * 0.5;
          n2.x -= deltaX * diff * 0.5;
          n2.z -= deltaZ * diff * 0.5;
        }
      }
    }

    // 3. Smooth Curled Hook Tip Constraint (Last 6 nodes pre-bent into a graceful J-hook)
    const hookStart = 38;
    const curlAngles = [0.15, 0.38, 0.72, 1.18, 1.75, 2.35]; // Smooth progressive curl

    for (let j = 0; j < curlAngles.length; j++) {
      const nodeIdx = hookStart + 1 + j;
      if (nodeIdx >= this.nodeCount) break;

      const prevNode = this.nodes[nodeIdx - 1];
      const prevPrevNode = this.nodes[Math.max(0, nodeIdx - 2)];
      const baseHeading = Math.atan2(prevNode.z - prevPrevNode.z, prevNode.x - prevPrevNode.x);

      // Subtle hook tip twitch during freeze
      const twitch = target.freezing ? Math.sin(timeSec * 12.0 + j * 0.6) * 0.15 : 0;
      const targetAngle = baseHeading + curlAngles[j] * 0.35 + twitch;

      const idealX = prevNode.x + Math.cos(targetAngle) * this.segmentLength;
      const idealZ = prevNode.z + Math.sin(targetAngle) * this.segmentLength;

      const spring = target.freezing ? 0.35 : 0.20;
      this.nodes[nodeIdx].x += (idealX - this.nodes[nodeIdx].x) * spring;
      this.nodes[nodeIdx].z += (idealZ - this.nodes[nodeIdx].z) * spring;
    }

    // 4. Dynamic Y Elevation: Lift selected mid-segments along Y (0.05 to 0.45)
    // during pulls so the drop shadow separates realistically from the cord
    for (let i = 0; i < this.nodeCount; i++) {
      if (i === 0 || i >= this.nodeCount - 3) {
        this.nodes[i].y = this.radius;
      } else {
        // Bell-shaped arch wave traveling down the cord
        const arch = Math.sin((i / this.nodeCount) * Math.PI);
        const wave = Math.sin(i * 0.35 - timeSec * 16.0);
        const dynamicLift = Math.max(0, arch * (0.05 + this.yankIntensity * 0.42 * (0.5 + 0.5 * wave)));
        this.nodes[i].y = this.radius + dynamicLift;
      }
    }

    // 5. Update Three.js TubeGeometry
    const curve = new THREE.CatmullRomCurve3(this.nodes);
    this.geometry.dispose();
    this.geometry = new THREE.TubeGeometry(curve, 80, this.radius, 12, false);
    this.mesh.geometry = this.geometry;

    return {
      speed: this.currentSpeed,
      x: head.x,
      z: head.z,
      isYanking: target.yanking,
      isFreezing: target.freezing
    };
  }

  destroy() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
    this.braidedTexture.dispose();
  }
}

/**
 * ============================================================================
 * ACTOR B: The Blue UFO / Robotic Bug Toy (UfoToy)
 * ============================================================================
 * - Multi-tiered toy:
 *   - Bottom saucer skirt in glossy sky blue (#1E88E5) with 6 yellow LED dots (#FFEA00)
 *   - Middle metallic silver collar (TorusGeometry)
 *   - Upper blue dome (CylinderGeometry)
 *   - Top lime-green cat head (#7CB342) that spins 360 degrees on direction changes
 * - Robotic bumper-car physics: smooth glide, abrupt brake, 0.5s spin in place
 */
export class UfoToy {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();

    // 1. Bottom wide saucer skirt (CylinderGeometry(0.45, 0.65, 0.25, 32))
    const skirtGeo = new THREE.CylinderGeometry(0.45, 0.65, 0.25, 32);
    this.skirtMat = new THREE.MeshPhysicalMaterial({
      color: 0x1E88E5, // Glossy sky blue
      roughness: 0.18,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10
    });
    this.skirt = new THREE.Mesh(skirtGeo, this.skirtMat);
    this.skirt.position.y = 0.125;
    this.skirt.castShadow = true;
    this.skirt.receiveShadow = false;
    this.group.add(this.skirt);

    // Ring of 6 yellow LED dots (#FFEA00) around the rim
    this.leds = [];
    const ledGeo = new THREE.SphereGeometry(0.045, 16, 16);
    this.ledMat = new THREE.MeshStandardMaterial({
      color: 0xFFEA00,
      emissive: 0xFFEA00,
      emissiveIntensity: 0.9,
      roughness: 0.2
    });
    const ledRadius = 0.60;
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const led = new THREE.Mesh(ledGeo, this.ledMat);
      led.position.set(Math.cos(angle) * ledRadius, 0.13, Math.sin(angle) * ledRadius);
      this.skirt.add(led);
      this.leds.push(led);
    }

    // 2. Middle metallic silver collar (TorusGeometry(0.38, 0.05, 16, 32))
    const collarGeo = new THREE.TorusGeometry(0.38, 0.05, 16, 32);
    this.collarMat = new THREE.MeshPhysicalMaterial({
      color: 0xDCE2EB,
      metalness: 0.95,
      roughness: 0.12,
      clearcoat: 0.35,
      clearcoatRoughness: 0.15
    });
    this.collar = new THREE.Mesh(collarGeo, this.collarMat);
    this.collar.position.y = 0.25;
    this.collar.rotation.x = Math.PI / 2;
    this.collar.castShadow = true;
    this.group.add(this.collar);

    // 3. Upper blue dome (CylinderGeometry(0.35, 0.42, 0.25, 32))
    const domeGeo = new THREE.CylinderGeometry(0.35, 0.42, 0.25, 32);
    this.dome = new THREE.Mesh(domeGeo, this.skirtMat);
    this.dome.position.y = 0.375;
    this.dome.castShadow = true;
    this.group.add(this.dome);

    // 4. Top lime-green cat head (#7CB342) with two pointed ears & cartoon eyes
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.58;

    const headGeo = new THREE.SphereGeometry(0.28, 24, 24);
    headGeo.scale(1.0, 0.88, 0.96);
    this.headMat = new THREE.MeshPhysicalMaterial({
      color: 0x7CB342, // Lime green
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.40,
      clearcoatRoughness: 0.15
    });
    this.headMesh = new THREE.Mesh(headGeo, this.headMat);
    this.headMesh.castShadow = true;
    this.headGroup.add(this.headMesh);

    // Pointed ears (ConeGeometry)
    const earGeo = new THREE.ConeGeometry(0.09, 0.20, 16);
    const earMat = new THREE.MeshStandardMaterial({ color: 0x689F38, roughness: 0.45 });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xF48FB1, roughness: 0.5 });

    // Left ear
    const earL = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.15, 0.22, 0.02);
    earL.rotation.z = 0.38;
    earL.castShadow = true;
    this.headGroup.add(earL);

    const innerEarL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 16), innerEarMat);
    innerEarL.position.set(-0.15, 0.20, 0.04);
    innerEarL.rotation.z = 0.38;
    this.headGroup.add(innerEarL);

    // Right ear
    const earR = new THREE.Mesh(earGeo, earMat);
    earR.position.set(0.15, 0.22, 0.02);
    earR.rotation.z = -0.38;
    earR.castShadow = true;
    this.headGroup.add(earR);

    const innerEarR = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 16), innerEarMat);
    innerEarR.position.set(0.15, 0.20, 0.04);
    innerEarR.rotation.z = -0.38;
    this.headGroup.add(innerEarR);

    // Cartoon eyes (White sclera + black pupils)
    const eyeScleraGeo = new THREE.SphereGeometry(0.065, 16, 16);
    const eyePupilGeo = new THREE.SphereGeometry(0.035, 16, 16);
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.1 });
    const eyePupilMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 });

    const eyeL = new THREE.Mesh(eyeScleraGeo, eyeWhiteMat);
    eyeL.position.set(-0.10, 0.06, 0.23);
    const pupilL = new THREE.Mesh(eyePupilGeo, eyePupilMat);
    pupilL.position.set(-0.10, 0.06, 0.28);
    this.headGroup.add(eyeL);
    this.headGroup.add(pupilL);

    const eyeR = new THREE.Mesh(eyeScleraGeo, eyeWhiteMat);
    eyeR.position.set(0.10, 0.06, 0.23);
    const pupilR = new THREE.Mesh(eyePupilGeo, eyePupilMat);
    pupilR.position.set(0.10, 0.06, 0.28);
    this.headGroup.add(eyeR);
    this.headGroup.add(pupilR);

    this.group.add(this.headGroup);
    this.scene.add(this.group);

    this.visible = true;
    this.headSpinAngle = 0;
    this.prevPos = new THREE.Vector3();
    this.currentSpeed = 0;
  }

  setVisible(visible) {
    this.visible = visible;
    this.group.visible = visible;
  }

  // Choreographed bumper-car trajectory (15.0s window)
  getPose(localTime) {
    let x = 0, z = 0, yaw = 0, isSpinning = false, isMoving = true;

    // 0.0 - 2.5s: Enter from off-screen left (X: -13.0 -> -4.0)
    if (localTime < 2.5) {
      const t = localTime / 2.5;
      x = THREE.MathUtils.lerp(-13.0, -4.0, t);
      z = -1.2;
      yaw = 0;
      isMoving = true;
    }
    // 2.5 - 3.2s: Abrupt brake stop! Spins 120 degrees in place
    else if (localTime < 3.2) {
      const t = (localTime - 2.5) / 0.7;
      x = -4.0;
      z = -1.2;
      yaw = t * 2.1;
      isSpinning = true;
      isMoving = false;
    }
    // 3.2 - 6.0s: Fast zip diagonally to center-right (X: -4.0 -> 3.5, Z: -1.2 -> 2.0)
    else if (localTime < 6.0) {
      const t = (localTime - 3.2) / 2.8;
      const ease = Math.sin((t * Math.PI) / 2);
      x = THREE.MathUtils.lerp(-4.0, 3.5, ease);
      z = THREE.MathUtils.lerp(-1.2, 2.0, ease);
      yaw = Math.atan2(2.0 - (-1.2), 3.5 - (-4.0)) - Math.PI / 2;
      isMoving = true;
    }
    // 6.0 - 7.0s: Stop & spin 180 degrees in place
    else if (localTime < 7.0) {
      const t = (localTime - 6.0) / 1.0;
      x = 3.5;
      z = 2.0;
      yaw = 0.4 + t * Math.PI;
      isSpinning = true;
      isMoving = false;
    }
    // 7.0 - 10.0s: Smooth circular arc patrolling center wood planks
    else if (localTime < 10.0) {
      const t = (localTime - 7.0) / 3.0;
      const angle = t * Math.PI * 1.8 + 0.5;
      x = Math.sin(angle) * 3.8;
      z = Math.cos(angle) * 2.2;
      yaw = angle + Math.PI / 2;
      isMoving = true;
    }
    // 10.0 - 10.8s: Quick 360-degree snap spin
    else if (localTime < 10.8) {
      const t = (localTime - 10.0) / 0.8;
      x = Math.sin(Math.PI * 1.8 + 0.5) * 3.8;
      z = Math.cos(Math.PI * 1.8 + 0.5) * 2.2;
      yaw = t * Math.PI * 2.0;
      isSpinning = true;
      isMoving = false;
    }
    // 10.8 - 15.0s: High-speed acceleration dashing off-screen right
    else {
      const t = (localTime - 10.8) / 4.2;
      const ease = Math.pow(t, 2.0);
      const startX = Math.sin(Math.PI * 1.8 + 0.5) * 3.8;
      const startZ = Math.cos(Math.PI * 1.8 + 0.5) * 2.2;
      x = THREE.MathUtils.lerp(startX, 14.0, ease);
      z = THREE.MathUtils.lerp(startZ, -2.5, ease);
      yaw = Math.atan2(-2.5 - startZ, 14.0 - startX) - Math.PI / 2;
      isMoving = true;
    }

    return { x, z, yaw, isSpinning, isMoving };
  }

  update(timeSec, localTime) {
    if (!this.visible) return { speed: 0, x: 0, z: 0, isSpinning: false };

    const pose = this.getPose(localTime);

    this.group.position.x = pose.x;
    this.group.position.z = pose.z;
    this.group.rotation.y = pose.yaw;

    // Head spin mechanic: spins 360 degrees on direction change or spin
    if (pose.isSpinning) {
      this.headSpinAngle += 0.28;
    } else {
      this.headSpinAngle += (0 - this.headSpinAngle) * 0.1;
    }
    this.headGroup.rotation.y = this.headSpinAngle;

    // Calculate movement velocity
    const dx = this.group.position.x - this.prevPos.x;
    const dz = this.group.position.z - this.prevPos.z;
    this.currentSpeed = Math.sqrt(dx * dx + dz * dz) * 60;
    this.prevPos.copy(this.group.position);

    // Pulse yellow LEDs
    const ledPulse = 0.5 + 0.5 * Math.sin(timeSec * 16.0);
    this.ledMat.emissiveIntensity = pose.isSpinning ? 1.5 : (0.6 + ledPulse * 0.6);

    return {
      speed: this.currentSpeed,
      x: this.group.position.x,
      z: this.group.position.z,
      isSpinning: pose.isSpinning,
      isMoving: pose.isMoving
    };
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

/**
 * ============================================================================
 * ACTOR C: The Scurrying Mouse (MouseActor)
 * ============================================================================
 * - Teardrop fur-shaded body (#3A3A3C charcoal grey)
 * - Pink inner ears that flick nervously
 * - Dark bead eyes & twitching nose (14 Hz)
 * - 8-segment sine-wave articulated tail that trails and whips behind
 * - Enters, sprints 6 units, freezes 2.0s, darts diagonally, pauses, bolts
 */
export class MouseActor {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();

    // 1. Teardrop body (tapered front, rounded rear)
    const bodyGeo = new THREE.SphereGeometry(0.34, 24, 24);
    bodyGeo.scale(0.85, 0.70, 1.4); // Teardrop proportions
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0x3A3A3C, // Charcoal grey
      roughness: 0.88,
      metalness: 0.04
    });
    this.bodyMesh = new THREE.Mesh(bodyGeo, this.bodyMat);
    this.bodyMesh.position.y = 0.20;
    this.bodyMesh.castShadow = true;
    this.group.add(this.bodyMesh);

    // 2. Pink twitching nose
    const noseGeo = new THREE.SphereGeometry(0.035, 16, 16);
    this.noseMat = new THREE.MeshStandardMaterial({ color: 0xF48FB1, roughness: 0.5 });
    this.noseMesh = new THREE.Mesh(noseGeo, this.noseMat);
    this.noseMesh.position.set(0, 0.16, 0.48);
    this.group.add(this.noseMesh);

    // 3. Dark bead eyes
    const eyeGeo = new THREE.SphereGeometry(0.04, 16, 16);
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 });
    const eyeL = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeL.position.set(-0.14, 0.22, 0.32);
    const eyeR = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeR.position.set(0.14, 0.22, 0.32);
    this.group.add(eyeL);
    this.group.add(eyeR);

    // 4. Flicking cupped ears (high-contrast pink/peach interior)
    const earOuterGeo = new THREE.SphereGeometry(0.16, 16, 16);
    earOuterGeo.scale(1.0, 1.2, 0.3);
    const earInnerGeo = new THREE.SphereGeometry(0.12, 16, 16);
    earInnerGeo.scale(1.0, 1.1, 0.2);
    this.earInnerMat = new THREE.MeshStandardMaterial({ color: 0xFF8A80, roughness: 0.5 });

    this.earLGroup = new THREE.Group();
    this.earLGroup.position.set(-0.18, 0.34, 0.12);
    const earLOuter = new THREE.Mesh(earOuterGeo, this.bodyMat);
    const earLInner = new THREE.Mesh(earInnerGeo, this.earInnerMat);
    earLInner.position.z = 0.03;
    earLOuter.castShadow = true;
    this.earLGroup.add(earLOuter);
    this.earLGroup.add(earLInner);
    this.earLGroup.rotation.y = -0.35;
    this.earLGroup.rotation.z = 0.45;
    this.group.add(this.earLGroup);

    this.earRGroup = new THREE.Group();
    this.earRGroup.position.set(0.18, 0.34, 0.12);
    const earROuter = new THREE.Mesh(earOuterGeo, this.bodyMat);
    const earRInner = new THREE.Mesh(earInnerGeo, this.earInnerMat);
    earRInner.position.z = 0.03;
    earROuter.castShadow = true;
    this.earRGroup.add(earROuter);
    this.earRGroup.add(earRInner);
    this.earRGroup.rotation.y = 0.35;
    this.earRGroup.rotation.z = -0.45;
    this.group.add(this.earRGroup);

    // 4b. Fine whiskers sweeping outward from snout
    const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xDDDDDD, roughness: 0.3 });
    const whiskerGeo = new THREE.CylinderGeometry(0.005, 0.003, 0.38, 6);
    whiskerGeo.rotateZ(Math.PI / 2);

    for (let side = -1; side <= 1; side += 2) {
      for (let w = 0; w < 3; w++) {
        const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
        whisker.position.set(side * 0.18, 0.16 + (w - 1) * 0.03, 0.44);
        whisker.rotation.y = side * (0.4 + w * 0.2);
        whisker.rotation.z = (w - 1) * 0.15;
        this.group.add(whisker);
      }
    }
    earRInner.position.z = 0.02;
    earROuter.castShadow = true;
    this.earRGroup.add(earROuter);
    this.earRGroup.add(earRInner);
    this.earRGroup.rotation.y = 0.3;
    this.earRGroup.rotation.z = -0.4;
    this.group.add(this.earRGroup);

    // 5. 8-Segment sine-wave articulated tail
    this.tailSegments = [];
    this.tailSegmentCount = 8;
    this.tailLength = 0.18;
    this.tailMat = new THREE.MeshStandardMaterial({ color: 0x504B48, roughness: 0.7 });

    let parentJoint = this.group;
    for (let s = 0; s < this.tailSegmentCount; s++) {
      const radius = THREE.MathUtils.lerp(0.045, 0.015, s / this.tailSegmentCount);
      const segGeo = new THREE.CylinderGeometry(radius * 0.8, radius, this.tailLength, 12);
      segGeo.translate(0, 0, -this.tailLength * 0.5);
      segGeo.rotateX(Math.PI / 2);

      const segMesh = new THREE.Mesh(segGeo, this.tailMat);
      segMesh.castShadow = true;

      const joint = new THREE.Group();
      if (s === 0) {
        joint.position.set(0, 0.14, -0.42);
      } else {
        joint.position.set(0, 0, -this.tailLength);
      }
      joint.add(segMesh);
      parentJoint.add(joint);
      this.tailSegments.push(joint);
      parentJoint = joint;
    }

    this.scene.add(this.group);
    this.visible = true;
    this.prevPos = new THREE.Vector3();
    this.currentSpeed = 0;
  }

  setVisible(visible) {
    this.visible = visible;
    this.group.visible = visible;
  }

  // Choreographed mouse schedule across 15.0s
  getPose(localTime) {
    let x = 0, z = 0, yaw = 0, isFreezing = false, isSqueaking = false;

    // 0.0 - 2.2s: Enters from left edge, sprints 6 units to center
    if (localTime < 2.2) {
      const t = localTime / 2.2;
      const ease = 1 - Math.cos((t * Math.PI) / 2);
      x = THREE.MathUtils.lerp(-13.5, -1.5, ease);
      z = THREE.MathUtils.lerp(-1.0, -0.4, ease);
      yaw = Math.PI / 2;
    }
    // 2.2 - 4.6s: 2.4s DEAD FREEZE! Body motionless, 14 Hz nose twitch
    else if (localTime < 4.6) {
      x = -1.5;
      z = -0.4;
      yaw = Math.PI / 2;
      isFreezing = true;
      // Occasional squeak at 3.4s
      if (localTime >= 3.3 && localTime <= 3.55) {
        isSqueaking = true;
      }
    }
    // 4.6 - 7.0s: Sudden dart diagonally across planks to (2.5, 2.2)
    else if (localTime < 7.0) {
      const t = (localTime - 4.6) / 2.4;
      const ease = Math.sin((t * Math.PI) / 2);
      x = THREE.MathUtils.lerp(-1.5, 2.5, ease);
      z = THREE.MathUtils.lerp(-0.4, 2.2, ease);
      yaw = Math.atan2(2.2 - (-0.4), 2.5 - (-1.5)) - Math.PI / 2;
    }
    // 7.0 - 9.2s: Second freeze near bottom edge
    else if (localTime < 9.2) {
      x = 2.5;
      z = 2.2;
      yaw = 0.8;
      isFreezing = true;
    }
    // 9.2 - 11.2s: Quick zigzag sprints
    else if (localTime < 11.2) {
      const t = (localTime - 9.2) / 2.0;
      x = 2.5 + Math.sin(t * Math.PI * 2) * 1.8;
      z = 2.2 - t * 2.0;
      yaw = Math.cos(t * Math.PI * 2) * 0.8;
    }
    // 11.2 - 15.0s: Bolts off-screen right
    else {
      const t = (localTime - 11.2) / 3.8;
      const ease = Math.pow(t, 2.4);
      x = THREE.MathUtils.lerp(2.5, 14.5, ease);
      z = THREE.MathUtils.lerp(0.2, -1.8, ease);
      yaw = Math.PI / 2 + 0.15;
    }

    return { x, z, yaw, isFreezing, isSqueaking };
  }

  update(timeSec, localTime) {
    if (!this.visible) return { speed: 0, x: 0, z: 0, isFreezing: false, isSqueaking: false };

    const pose = this.getPose(localTime);

    this.group.position.x = pose.x;
    this.group.position.z = pose.z;
    this.group.rotation.y = pose.yaw;

    // Movement calculation
    const dx = this.group.position.x - this.prevPos.x;
    const dz = this.group.position.z - this.prevPos.z;
    this.currentSpeed = Math.sqrt(dx * dx + dz * dz) * 60;
    this.prevPos.copy(this.group.position);

    // 14 Hz nose twitch during freeze
    if (pose.isFreezing) {
      const noseTwitch = Math.sin(timeSec * 88.0) * 0.015; // 14 Hz = 2 * PI * 14 ~ 88 rad/s
      this.noseMesh.position.z = 0.48 + noseTwitch;

      // Ear flicks
      const flick = Math.sin(timeSec * 32.0) * 0.12;
      this.earLGroup.rotation.x = flick;
      this.earRGroup.rotation.x = -flick;

      // Subtle tail tip twitch
      for (let s = 0; s < this.tailSegmentCount; s++) {
        const factor = (s / this.tailSegmentCount);
        this.tailSegments[s].rotation.y = Math.sin(timeSec * 16.0 + s * 0.4) * 0.08 * factor;
      }
    } else {
      // Articulated trailing sine-wave tail whipping behind
      this.noseMesh.position.z = 0.48;
      const whipFreq = Math.min(24.0, 8.0 + this.currentSpeed * 1.5);
      for (let s = 0; s < this.tailSegmentCount; s++) {
        const lag = s * 0.35;
        this.tailSegments[s].rotation.y = Math.sin(timeSec * whipFreq - lag) * 0.22;
      }
    }

    return {
      speed: this.currentSpeed,
      x: this.group.position.x,
      z: this.group.position.z,
      isFreezing: pose.isFreezing,
      isSqueaking: pose.isSqueaking
    };
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

/**
 * ============================================================================
 * ACTOR D: High-Contrast Insects (Cockroach / Beetle / Ladybug)
 * ============================================================================
 * - Glossy carapace (MeshPhysicalMaterial with clearcoat: 1.0)
 * - 6 articulated leg pairs oscillating on an alternating tripod gait (sin(time * 35))
 * - Long curving antennae sweeping constantly ahead of head
 * - Wall-hugging scurries, sudden 90-degree snap turns, antennae cleaning pause
 */
export class InsectActor {
  constructor(scene, isSecondary = false) {
    this.scene = scene;
    this.isSecondary = isSecondary;
    this.scaleFactor = isSecondary ? 0.75 : 1.0;
    this.group = new THREE.Group();

    // 1. Glossy carapace (MeshPhysicalMaterial with clearcoat: 1.0)
    const carapaceGeo = new THREE.SphereGeometry(0.24, 20, 20);
    carapaceGeo.scale(0.7, 0.45, 1.2);
    this.carapaceMat = new THREE.MeshPhysicalMaterial({
      color: isSecondary ? 0x221208 : 0x1A0F08, // Dark obsidian/amber beetle
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      roughness: 0.15,
      metalness: 0.10
    });
    this.carapaceMesh = new THREE.Mesh(carapaceGeo, this.carapaceMat);
    this.carapaceMesh.position.y = 0.14 * this.scaleFactor;
    this.carapaceMesh.castShadow = true;
    this.group.add(this.carapaceMesh);

    // Elytra center seam
    const seamGeo = new THREE.BoxGeometry(0.015, 0.02, 0.45);
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x0A0604, roughness: 0.8 });
    const seamMesh = new THREE.Mesh(seamGeo, seamMat);
    seamMesh.position.set(0, 0.22 * this.scaleFactor, -0.05);
    this.group.add(seamMesh);

    // Head segment
    const headGeo = new THREE.SphereGeometry(0.10, 16, 16);
    headGeo.scale(0.8, 0.6, 0.8);
    this.headMesh = new THREE.Mesh(headGeo, this.carapaceMat);
    this.headMesh.position.set(0, 0.12 * this.scaleFactor, 0.28 * this.scaleFactor);
    this.headMesh.castShadow = true;
    this.group.add(this.headMesh);

    // 2 Long curving antennae sweeping constantly ahead of head
    this.antennae = [];
    const antCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.15, 0.04, 0.35),
      new THREE.Vector3(-0.42, 0.08, 0.82),
      new THREE.Vector3(-0.70, 0.12, 1.25)
    ]);
    const antGeoL = new THREE.TubeGeometry(antCurveL, 24, 0.012, 8, false);
    const antMat = new THREE.MeshStandardMaterial({ color: 0x2E180E, roughness: 0.4 });
    this.antMeshL = new THREE.Mesh(antGeoL, antMat);
    this.antMeshL.position.set(-0.04, 0.14 * this.scaleFactor, 0.32 * this.scaleFactor);
    this.antMeshL.castShadow = true;
    this.group.add(this.antMeshL);

    const antCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.15, 0.04, 0.35),
      new THREE.Vector3(0.42, 0.08, 0.82),
      new THREE.Vector3(0.70, 0.12, 1.25)
    ]);
    const antGeoR = new THREE.TubeGeometry(antCurveR, 24, 0.012, 8, false);
    this.antMeshR = new THREE.Mesh(antGeoR, antMat);
    this.antMeshR.position.set(0.04, 0.14 * this.scaleFactor, 0.32 * this.scaleFactor);
    this.antMeshR.castShadow = true;
    this.group.add(this.antMeshR);

    // 6 Articulated leg pairs (Tripod gait)
    this.legs = [];
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1A0E08, roughness: 0.5 });

    // 3 leg pairs: front (Z=0.18), middle (Z=0.0), rear (Z=-0.18)
    const legZOffsets = [0.18, 0.0, -0.18];
    for (let side = -1; side <= 1; side += 2) { // -1 left, 1 right
      for (let p = 0; p < 3; p++) {
        const legGroup = new THREE.Group();
        legGroup.position.set(side * 0.12 * this.scaleFactor, 0.12 * this.scaleFactor, legZOffsets[p] * this.scaleFactor);

        // Femur (upper leg)
        const femurGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.22, 8);
        femurGeo.translate(0, 0.11, 0);
        femurGeo.rotateZ(side * -0.7);
        const femur = new THREE.Mesh(femurGeo, legMat);
        femur.castShadow = true;
        legGroup.add(femur);

        // Tibia (lower leg reaching down to floor)
        const tibiaGeo = new THREE.CylinderGeometry(0.014, 0.008, 0.24, 8);
        tibiaGeo.translate(0, -0.12, 0);
        tibiaGeo.rotateZ(side * 0.4);
        tibiaGeo.translate(side * 0.14, 0.16, 0);
        const tibia = new THREE.Mesh(tibiaGeo, legMat);
        tibia.castShadow = true;
        legGroup.add(tibia);

        this.group.add(legGroup);
        this.legs.push({
          group: legGroup,
          side: side,
          pairIdx: p,
          // Tripod grouping: (Left0, Right1, Left2) vs (Right0, Left1, Right2)
          isTripodGroupA: (side === -1 && p % 2 === 0) || (side === 1 && p % 2 === 1)
        });
      }
    }

    this.group.scale.set(this.scaleFactor, this.scaleFactor, this.scaleFactor);
    this.scene.add(this.group);
    this.visible = true;
    this.prevPos = new THREE.Vector3();
    this.currentSpeed = 0;
  }

  setVisible(visible) {
    this.visible = visible;
    this.group.visible = visible;
  }

  getPose(localTime) {
    let x = 0, z = 0, yaw = 0, isCleaning = false;
    const offset = this.isSecondary ? 0.6 : 0.0;
    const adjustedTime = Math.max(0, localTime - offset);

    if (!this.isSecondary) {
      // Primary Beetle trajectory (15.0s)
      // 0.0 - 2.8s: Scurry from top edge down across planks
      if (adjustedTime < 2.8) {
        const t = adjustedTime / 2.8;
        x = THREE.MathUtils.lerp(-4.0, -2.0, t);
        z = THREE.MathUtils.lerp(-8.0, -1.0, t);
        yaw = Math.PI - 0.2;
      }
      // 2.8 - 4.5s: Sudden 90-degree snap turn right
      else if (adjustedTime < 4.5) {
        const t = (adjustedTime - 2.8) / 1.7;
        x = THREE.MathUtils.lerp(-2.0, 3.5, t);
        z = -1.0;
        yaw = Math.PI / 2;
      }
      // 4.5 - 6.5s: PAUSE to clean antennae!
      else if (adjustedTime < 6.5) {
        x = 3.5;
        z = -1.0;
        yaw = Math.PI / 2;
        isCleaning = true;
      }
      // 6.5 - 9.5s: Frantic zig-zag escapes
      else if (adjustedTime < 9.5) {
        const t = (adjustedTime - 6.5) / 3.0;
        x = 3.5 - Math.sin(t * Math.PI * 3) * 1.5 - t * 4.0;
        z = -1.0 + t * 4.0;
        yaw = Math.sin(t * Math.PI * 3) * 0.8;
      }
      // 9.5 - 15.0s: Sprint off-screen bottom-left
      else {
        const t = (adjustedTime - 9.5) / 5.5;
        const ease = Math.pow(t, 2.0);
        x = THREE.MathUtils.lerp(-2.0, -14.0, ease);
        z = THREE.MathUtils.lerp(3.0, 8.5, ease);
        yaw = -Math.PI * 0.75;
      }
    } else {
      // Secondary Beetle trajectory (follows in pursuit / flanking)
      if (adjustedTime < 3.2) {
        const t = adjustedTime / 3.2;
        x = THREE.MathUtils.lerp(-5.5, -3.2, t);
        z = THREE.MathUtils.lerp(-8.5, -1.8, t);
        yaw = Math.PI - 0.25;
      } else if (adjustedTime < 5.0) {
        const t = (adjustedTime - 3.2) / 1.8;
        x = THREE.MathUtils.lerp(-3.2, 2.2, t);
        z = -1.8;
        yaw = Math.PI / 2;
      } else if (adjustedTime < 7.0) {
        x = 2.2;
        z = -1.8;
        yaw = Math.PI / 2 + 0.1;
        isCleaning = true;
      } else if (adjustedTime < 10.0) {
        const t = (adjustedTime - 7.0) / 3.0;
        x = 2.2 - t * 4.5;
        z = -1.8 + Math.cos(t * Math.PI * 2) * 1.8 + t * 3.5;
        yaw = -0.5;
      } else {
        const t = (adjustedTime - 10.0) / 5.0;
        const ease = Math.pow(t, 1.8);
        x = THREE.MathUtils.lerp(-2.3, -13.5, ease);
        z = THREE.MathUtils.lerp(1.7, 7.5, ease);
        yaw = -Math.PI * 0.7;
      }
    }

    return { x, z, yaw, isCleaning };
  }

  update(timeSec, localTime) {
    if (!this.visible) return { speed: 0, x: 0, z: 0, isCleaning: false };

    const pose = this.getPose(localTime);

    this.group.position.x = pose.x;
    this.group.position.z = pose.z;
    this.group.rotation.y = pose.yaw;

    // Movement calculation
    const dx = this.group.position.x - this.prevPos.x;
    const dz = this.group.position.z - this.prevPos.z;
    this.currentSpeed = Math.sqrt(dx * dx + dz * dz) * 60;
    this.prevPos.copy(this.group.position);

    // Antennae sweeping animation (sin(time * 8))
    const antSweep = Math.sin(timeSec * 8.0) * 0.22;
    this.antMeshL.rotation.y = antSweep;
    this.antMeshR.rotation.y = -antSweep;

    // 6 Leg pairs: Alternating Tripod Gait (sin(time * 35))
    if (!pose.isCleaning && this.currentSpeed > 0.5) {
      const gait = Math.sin(timeSec * 35.0);
      for (const leg of this.legs) {
        const phase = leg.isTripodGroupA ? gait : -gait;
        leg.group.rotation.y = phase * 0.35;
        leg.group.rotation.z = Math.max(0, phase) * 0.25; // leg lift during swing phase
      }
    } else if (pose.isCleaning) {
      // Antennae cleaning motion with front tarsi
      const cleanMotion = Math.sin(timeSec * 22.0) * 0.35;
      for (const leg of this.legs) {
        if (leg.pairIdx === 0) { // front legs grooming
          leg.group.rotation.y = cleanMotion;
          leg.group.rotation.x = 0.2;
        } else {
          leg.group.rotation.set(0, 0, 0);
        }
      }
    } else {
      for (const leg of this.legs) {
        leg.group.rotation.set(0, 0, 0);
      }
    }

    return {
      speed: this.currentSpeed,
      x: this.group.position.x,
      z: this.group.position.z,
      isCleaning: pose.isCleaning
    };
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

/**
 * ============================================================================
 * CAT FLOOR ENGINE - Main Director & Scene Orchestrator
 * ============================================================================
 */
export class CatFloorEngine {
  constructor(options = {}) {
    this.container = options.container || document.getElementById('canvas-container') || document.body;
    this.width = options.width || 1920;
    this.height = options.height || 1080;
    this.aspectRatio = 16 / 9;
    this.fps = 60;
    this.durationSec = options.durationSec || 60.0;
    this.totalFrames = Math.round(this.durationSec * this.fps);
    this.activeActorFilter = options.actor || 'all'; // 'all', 'string', 'ufo', 'mouse', 'insect'

    this.audioTelemetry = [];
    window.__AUDIO_TELEMETRY__ = this.audioTelemetry;

    this.initScene();
    this.initFloor();
    this.initLights();
    this.initActors();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xF5F4F2); // High-key warm off-white

    // Camera Rig: Locked, high-angle top-down PerspectiveCamera (fov: 35, pos: [0, 18, 2.5], lookAt: [0, 0, 0])
    this.camera = new THREE.PerspectiveCamera(35, this.aspectRatio, 0.1, 100);
    this.camera.position.set(0, 18, 2.5);
    this.camera.lookAt(0, 0, 0);

    // WebGL Renderer with High-DPI support and PCFShadowMap (up to date with three.js r170+)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(1.0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.container.appendChild(this.renderer.domElement);
  }

  initFloor() {
    const { texture, bumpTexture } = generateWhitewashedWoodTextures();
    this.floorTexture = texture;
    this.floorBump = bumpTexture;

    // Floor mesh: PlaneGeometry(32, 18) laid horizontally on XZ plane
    const floorGeo = new THREE.PlaneGeometry(32, 18);
    this.floorMaterial = new THREE.MeshStandardMaterial({
      map: this.floorTexture,
      bumpMap: this.floorBump,
      bumpScale: 0.008,
      roughness: 0.75,
      metalness: 0.02
    });

    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMaterial);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.set(0, 0, 0);
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);
  }

  initLights() {
    // Studio Environment Map for realistic metallic and clearcoat reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    // 1. Bright AmbientLight(0xffffff, 1.35) for crisp, clean whitewashed wood
    this.ambientLight = new THREE.AmbientLight(0xffffff, 1.35);
    this.scene.add(this.ambientLight);

    // 2. DirectionalLight(0xffffff, 0.95) at (-4, 15, 3) with crisp soft shadows & acne prevention
    this.dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
    this.dirLight.position.set(-4, 15, 3);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.radius = 2.5;
    this.dirLight.shadow.bias = -0.0001;
    this.dirLight.shadow.normalBias = 0.02;

    // Directional shadow camera bounds covering the floor
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 10;
    this.dirLight.shadow.camera.bottom = -10;
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 30;
    this.dirLight.shadow.camera.updateProjectionMatrix();

    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
  }

  initActors() {
    this.stringToy = new StringToy(this.scene, 0xC83228);
    this.ufoToy = new UfoToy(this.scene);
    this.mouseActor = new MouseActor(this.scene);
    this.insectActor1 = new InsectActor(this.scene, false);
    this.insectActor2 = new InsectActor(this.scene, true);

    // Set initial visibility
    this.updateActorVisibility(0);
  }

  updateActorVisibility(segmentIdx) {
    if (this.activeActorFilter !== 'all') {
      this.stringToy.setVisible(this.activeActorFilter === 'string');
      this.ufoToy.setVisible(this.activeActorFilter === 'ufo');
      this.mouseActor.setVisible(this.activeActorFilter === 'mouse');
      this.insectActor1.setVisible(this.activeActorFilter === 'insect');
      this.insectActor2.setVisible(this.activeActorFilter === 'insect');
      return;
    }

    // Segment 0: 0-15s String
    // Segment 1: 15-30s UFO
    // Segment 2: 30-45s Mouse
    // Segment 3: 45-60s Insects
    this.stringToy.setVisible(segmentIdx === 0);
    this.ufoToy.setVisible(segmentIdx === 1);
    this.mouseActor.setVisible(segmentIdx === 2);
    this.insectActor1.setVisible(segmentIdx === 3);
    this.insectActor2.setVisible(segmentIdx === 3);
  }

  step(frameIdx) {
    const timeSec = frameIdx / this.fps;
    const segmentDuration = 15.0; // 15.0s per actor
    let segmentIdx = Math.floor(timeSec / segmentDuration) % 4;

    if (this.activeActorFilter !== 'all') {
      if (this.activeActorFilter === 'string') segmentIdx = 0;
      else if (this.activeActorFilter === 'ufo') segmentIdx = 1;
      else if (this.activeActorFilter === 'mouse') segmentIdx = 2;
      else if (this.activeActorFilter === 'insect') segmentIdx = 3;
    }

    const localTime = (this.activeActorFilter !== 'all') ? (timeSec % segmentDuration) : (timeSec % segmentDuration);
    this.updateActorVisibility(segmentIdx);

    let telemetryEntry = {
      frameIdx,
      timeSec,
      actorType: ['string', 'ufo', 'mouse', 'insect'][segmentIdx],
      x: 0,
      z: 0,
      speed: 0,
      isMoving: false,
      isFreezing: false,
      isSpinning: false,
      isSqueaking: false
    };

    if (segmentIdx === 0) {
      const info = this.stringToy.update(timeSec, localTime);
      telemetryEntry.x = info.x;
      telemetryEntry.z = info.z;
      telemetryEntry.speed = info.speed;
      telemetryEntry.isMoving = info.speed > 0.4;
      telemetryEntry.isFreezing = info.isFreezing;
    } else if (segmentIdx === 1) {
      const info = this.ufoToy.update(timeSec, localTime);
      telemetryEntry.x = info.x;
      telemetryEntry.z = info.z;
      telemetryEntry.speed = info.speed;
      telemetryEntry.isMoving = info.isMoving;
      telemetryEntry.isSpinning = info.isSpinning;
    } else if (segmentIdx === 2) {
      const info = this.mouseActor.update(timeSec, localTime);
      telemetryEntry.x = info.x;
      telemetryEntry.z = info.z;
      telemetryEntry.speed = info.speed;
      telemetryEntry.isMoving = info.speed > 0.5;
      telemetryEntry.isFreezing = info.isFreezing;
      telemetryEntry.isSqueaking = info.isSqueaking;
    } else if (segmentIdx === 3) {
      const info1 = this.insectActor1.update(timeSec, localTime);
      const info2 = this.insectActor2.update(timeSec, localTime);
      telemetryEntry.x = info1.x;
      telemetryEntry.z = info1.z;
      telemetryEntry.speed = Math.max(info1.speed, info2.speed);
      telemetryEntry.isMoving = telemetryEntry.speed > 0.4;
      telemetryEntry.isCleaning = info1.isCleaning || info2.isCleaning;
    }

    this.audioTelemetry.push(telemetryEntry);
    this.renderer.render(this.scene, this.camera);

    const imageBase64 = this.renderer.domElement.toDataURL('image/jpeg', 0.95);
    return {
      frameIdx,
      timeSec,
      imageBase64,
      telemetry: telemetryEntry
    };
  }
}

// ----------------------------------------------------------------------------
// Global Window Initializer for Browser & Playwright
// ----------------------------------------------------------------------------
let globalEngine = null;

export function initCatFloor(options = {}) {
  globalEngine = new CatFloorEngine(options);
  window.__CAT_FLOOR_ENGINE__ = globalEngine;
  window.__SCENE_READY__ = true;
  console.log('[CatFloorEngine] Initialized successfully. Ready for 60 FPS deterministic stepping.');
  return globalEngine;
}

window.initCatFloor = initCatFloor;

window.stepFrame = function(frameIdx) {
  if (!globalEngine) throw new Error('CatFloorEngine is not initialized.');
  return globalEngine.step(frameIdx);
};

window.getAudioTelemetry = function() {
  return window.__AUDIO_TELEMETRY__ || [];
};
