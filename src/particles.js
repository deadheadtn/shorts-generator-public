import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene, maxParticles = 600) {
    this.scene = scene;
    this.maxParticles = maxParticles;
    this.particles = [];
    this.freeIndices = [];

    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);
    this.sizes = new Float32Array(maxParticles);

    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

    // Glow dot texture for spark burst
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.2)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;

    const material = new THREE.PointsMaterial({
      size: 0.85,
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexColors: true,
    });

    this.points = new THREE.Points(geometry, material);
    scene.add(this.points);

    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0,
        maxLife: 1.0,
        r: 1, g: 1, b: 1,
        size: 0.8
      });
      this.freeIndices.push(i);
      this.sizes[i] = 0;
    }
  }

  burst(x, y, z, colorHex, count = 24, speedMult = 1.0) {
    const col = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      if (this.freeIndices.length === 0) break;
      const idx = this.freeIndices.pop();
      const p = this.particles[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const spd = (3.0 + Math.random() * 8.0) * speedMult;
      p.vx = Math.cos(theta) * Math.cos(phi) * spd;
      p.vy = Math.sin(theta) * Math.cos(phi) * spd;
      p.vz = Math.sin(phi) * spd;
      
      p.life = 0.0;
      p.maxLife = 0.35 + Math.random() * 0.45;
      p.r = col.r;
      p.g = col.g;
      p.b = col.b;
      p.size = 0.6 + Math.random() * 0.8;
    }
  }

  update(dt = 1 / 60) {
    let activeCount = 0;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this.sizes[i] = 0;
        continue;
      }

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.sizes[i] = 0;
        this.freeIndices.push(i);
        continue;
      }

      // Physics integration for particles
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 0.95;
      p.vy *= 0.95;
      p.vz *= 0.95;

      const progress = p.life / p.maxLife;
      const alpha = Math.max(0, 1.0 - progress);

      this.positions[i * 3 + 0] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;

      this.colors[i * 3 + 0] = p.r * alpha;
      this.colors[i * 3 + 1] = p.g * alpha;
      this.colors[i * 3 + 2] = p.b * alpha;

      this.sizes[i] = p.size * (1.0 - progress * 0.5);
      activeCount++;
    }

    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.points.geometry.attributes.size.needsUpdate = true;
  }
}
