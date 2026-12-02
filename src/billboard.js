import * as THREE from 'three';

export function createHologramBillboard(sponsorText, palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');

  function renderBillboardContent(timeSec = 0) {
    ctx.clearRect(0, 0, 1024, 340);

    // Dark translucent glass canvas background
    const bgGrad = ctx.createLinearGradient(0, 0, 1024, 340);
    bgGrad.addColorStop(0, 'rgba(8, 12, 20, 0.88)');
    bgGrad.addColorStop(0.5, 'rgba(12, 18, 30, 0.92)');
    bgGrad.addColorStop(1, 'rgba(8, 12, 20, 0.88)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 340);

    // Thin crisp border
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.primary_neon || '#00f3ff';
    ctx.strokeRect(12, 12, 1000, 316);

    // Subtle scanlines
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    for (let y = 20; y < 330; y += 10) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(1008, y);
      ctx.stroke();
    }

    // Top partner badge
    ctx.fillStyle = 'rgba(0, 243, 255, 0.15)';
    ctx.fillRect(36, 28, 190, 26);
    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 28, 190, 26);

    ctx.fillStyle = '#00f3ff';
    ctx.font = '800 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('OFFICIAL SPONSOR', 48, 46);

    // Main Sponsor Text - High contrast white and cyan
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sponsorText.toUpperCase(), 512, 175);

    // Sub-text
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = '#00f3ff';
    ctx.fillText('NEXT-GEN 3D PHYSICS // ZERO-G RESEARCH', 512, 235);

    // Subtle scan sweep line
    const sweepY = (timeSec * 110) % 320;
    ctx.fillStyle = 'rgba(0, 243, 255, 0.12)';
    ctx.fillRect(16, sweepY, 992, 3);
  }

  renderBillboardContent(0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  // Dark translucent glass panel
  const geometry = new THREE.PlaneGeometry(13.5, 4.5);
  const material = new THREE.MeshPhysicalMaterial({
    map: texture,
    color: 0x080c14,
    transparent: true,
    opacity: 0.75,
    roughness: 0.1,
    metalness: 0.2,
    emissive: new THREE.Color(palette.primary_neon || 0x00f3ff),
    emissiveIntensity: 0.15,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0, -4.0); // Exactly at z = -4 so spheres clearly pass in front

  // Thin glowing outer frame
  const frameGeo = new THREE.BoxGeometry(13.7, 4.7, 0.08);
  const frameEdges = new THREE.EdgesGeometry(frameGeo);
  const frameMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(palette.primary_neon || 0x00f3ff),
    linewidth: 2,
    transparent: true,
    opacity: 0.9
  });
  const frameLines = new THREE.LineSegments(frameEdges, frameMat);
  mesh.add(frameLines);

  return {
    mesh,
    update: (timeSec) => {
      renderBillboardContent(timeSec);
      texture.needsUpdate = true;
    }
  };
}
