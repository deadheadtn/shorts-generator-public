// Unified Quiz Renderer: supports flag_quiz (3D waving flag), spot_the_fake_flag (2x2 flag anomaly grid),
// which_came_first (2-card chronological battle), genius_math (emoji equation board),
// and trivia_gauntlet (8-level multi-topic gauntlet with featured images).
// Everything is a pure deterministic function of time stepped frame-by-frame at 60 FPS.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildTimeline } from './quiz_timeline.js';
import { drawRealFlag, drawFakeFlag, FLAG_RATIOS } from './flag_drawings.js';

const W = 1080, H = 1920;
const FONT = '"Plus Jakarta Sans", "Apple Color Emoji", sans-serif';

// Official colours and proportions for the 3D waving flag in standard flag_quiz
const stripes = (colors, vertical) => (c, w, h) => colors.forEach((col, i) => {
  c.fillStyle = col;
  if (vertical) c.fillRect(Math.floor(i * w / colors.length), 0, Math.ceil(w / colors.length) + 1, h);
  else c.fillRect(0, Math.floor(i * h / colors.length), w, Math.ceil(h / colors.length) + 1);
});
const disc = (bg, fg, cx, r) => (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.fillStyle = fg; c.beginPath(); c.arc(w * cx, h / 2, h * r, 0, Math.PI * 2); c.fill();
};
export const FLAGS = {
  Bangladesh: { ratio: 3 / 5, draw: disc('#006A4E', '#F42A41', 0.45, 1 / 3) },
  Luxembourg: { ratio: 3 / 5, draw: stripes(['#EA141D', '#FFFFFF', '#51ADDA'], false) },
  ...Object.fromEntries(Object.entries(FLAG_RATIOS).map(([name, ratio]) => [name, { ratio, draw: (c, w, h) => drawRealFlag(c, name, w, h) }]))
};

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutBack = (x) => { const c = 1.9; x = clamp01(x); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const easeInCubic = (x) => Math.pow(clamp01(x), 3);

// Largest font size ≤ `size` at which `text` fits in maxW (generated titles and reasons vary in length)
function fitFont(c, text, maxW, size, min, weight = 800) {
  c.font = `${weight} ${size}px ${FONT}`;
  while (c.measureText(text).width > maxW && size > min) c.font = `${weight} ${--size}px ${FONT}`;
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

class QuizEngine {
  async init(config) {
    this.config = config;
    this.archetype = config.archetype || 'flag_quiz';
    this.isIntuitionTest = (this.archetype === 'intuition_test' || this.archetype === 'vintage_parchment' || config.quiz?.layout === 'stacked_cards');
    this.pal = config.color_palette || (this.isIntuitionTest
      ? { bg_top: '#E8DFC5', bg_bottom: '#D5C8A3', accent: '#2E7D32', text: '#2C2A29' }
      : { bg_top: '#1b1340', bg_bottom: '#06060f', accent: '#38bdf8' });
    this.timeline = buildTimeline(config);

    this.out = document.createElement('canvas');
    this.out.width = W; this.out.height = H;
    this.outCtx = this.out.getContext('2d');
    this.overlay = document.createElement('canvas');
    this.overlay.width = W; this.overlay.height = H;
    this.ctx = this.overlay.getContext('2d');

    if (this.archetype === 'flag_quiz') {
      for (const q of config.quiz.questions) {
        if (!FLAGS[q.answer]) throw new Error(`No exact flag drawing for "${q.answer}"`);
        if (!q.options.includes(q.answer)) throw new Error(`Options for "${q.answer}" do not include the answer`);
      }
    }

    try {
      await document.fonts.load(`800 56px "Playfair Display"`);
      await document.fonts.load(`700 32px "Playfair Display"`);
      await document.fonts.load(`800 80px "Plus Jakarta Sans"`);
      await document.fonts.load(`600 24px "Inter"`);
      await document.fonts.ready;
    } catch {
      // Font load fallback
    }

    // Preload all question images for instant synchronous canvas rendering
    this.loadedImages = {};
    if (config.quiz && config.quiz.questions) {
      for (const q of config.quiz.questions) {
        const paths = [q.image_path, q.reveal_image_path].filter(Boolean);
        for (const p of paths) {
          if (!this.loadedImages[p]) {
            const img = new Image();
            const src = p.startsWith('/') ? p : `/${p}`;
            img.src = src;
            await new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = () => {
                console.warn(`[QuizEngine] Failed to load image: ${src}`);
                resolve();
              };
            });
            this.loadedImages[p] = img;
          }
        }
      }
    }

    // Preload option images for intuition tests
    if (this.isIntuitionTest) {
      const opts = config.options || config.quiz?.options || [];
      for (const opt of opts) {
        const paths = [opt.image_path, opt.image, opt.reveal_image_path].filter(Boolean);
        for (const p of paths) {
          if (!this.loadedImages[p]) {
            const img = new Image();
            const src = p.startsWith('/') ? p : `/${p}`;
            img.src = src;
            await new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = () => {
                console.warn(`[QuizEngine] Failed to load option image: ${src}`);
                resolve();
              };
            });
            this.loadedImages[p] = img;
          }
        }
      }

      this.initParchmentTexture();
      const container = document.getElementById('canvas-container') || document.body;
      container.appendChild(this.out);
      window.collisionEvents = [];
      window.__SCENE_READY__ = true;
      return;
    }

    const container = document.getElementById('canvas-container') || document.body;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(W, H);
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.gradientTexture();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.2;

    this.camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
    this.camera.position.set(0, 0, 14);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x808090, 0.65));
    const key = new THREE.DirectionalLight(0xffffff, 0.78);
    key.position.set(-4, 6, 9);
    this.scene.add(key);

    this.buildBokeh();
    if (this.archetype === 'flag_quiz') {
      this.buildFlags();
    } else {
      this.flags = [];
    }

    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setSize(W, H);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const vignette = new ShaderPass(VignetteShader);
    vignette.uniforms.offset.value = 0.9;
    vignette.uniforms.darkness.value = 1.2;
    this.composer.addPass(vignette);
    this.composer.addPass(new OutputPass());

    this.overlay = document.createElement('canvas');
    this.overlay.width = W; this.overlay.height = H;
    this.ctx = this.overlay.getContext('2d');
    this.out = document.createElement('canvas');
    this.out.width = W; this.out.height = H;
    this.outCtx = this.out.getContext('2d');

    window.collisionEvents = [];
    window.__SCENE_READY__ = true;
  }

  gradientTexture() {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, this.pal.bg_top);
    grad.addColorStop(1, this.pal.bg_bottom);
    g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  buildBokeh() {
    const r = rng((this.config.id || 1) * 97 + 13);
    const n = 70;
    const pos = new Float32Array(n * 3);
    this.bokehSeed = [];
    for (let i = 0; i < n; i++) this.bokehSeed.push({ x: (r() - 0.5) * 16, y: (r() - 0.5) * 22, z: -3 - r() * 6, s: 0.2 + r() * 0.5, p: r() * 6.28 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = document.createElement('canvas');
    dot.width = dot.height = 64;
    const d = dot.getContext('2d');
    const grad = d.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.35)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    d.fillStyle = grad; d.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(dot);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.bokeh = new THREE.Points(geo, new THREE.PointsMaterial({
      map: tex, size: 0.9, color: new THREE.Color(this.pal.accent), transparent: true, opacity: 0.35,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.scene.add(this.bokeh);
  }

  buildFlags() {
    this.flagWidth = 4.6;
    this.flagY = 1.2;
    this.flags = this.config.quiz.questions.map((q) => {
      const spec = FLAGS[q.answer];
      const fw = Math.min(this.flagWidth, 2.6 / spec.ratio), fh = fw * spec.ratio; // tall flags (Switzerland 1:1) shrink so the top clears the progress dots
      const c = document.createElement('canvas');
      c.width = 1024; c.height = Math.round(1024 * spec.ratio);
      spec.draw(c.getContext('2d'), c.width, c.height);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const geo = new THREE.PlaneGeometry(fw, fh, 48, 28);
      geo.translate(fw / 2, 0, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }));
      const group = new THREE.Group();
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 0.9, roughness: 0.3 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, fh + 1.6, 20), poleMat);
      pole.position.set(-0.04, -0.6, 0);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), poleMat);
      finial.position.set(-0.04, fh / 2 + 0.28, 0);
      group.add(mesh, pole, finial);
      group.position.set(-fw / 2, this.flagY, 0);
      group.visible = false;
      this.scene.add(group);
      return { group, mesh, base: Float32Array.from(geo.attributes.position.array), fw, fh, q };
    });
  }

  waveFlag(f, t) {
    const pos = f.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = f.base[i * 3], y = f.base[i * 3 + 1];
      const u = x / f.fw;
      pos.array[i * 3 + 2] = u * 0.28 * Math.sin(u * 5.5 - t * 4.2 + y * 0.9) + u * u * 0.08 * Math.sin(t * 2.3 + y * 2.0);
    }
    pos.needsUpdate = true;
    f.mesh.geometry.computeVertexNormals();
  }

  update(t) {
    const { segments } = this.timeline;
    this.bokehSeed.forEach((b, i) => {
      const a = this.bokeh.geometry.attributes.position.array;
      a[i * 3] = b.x + Math.sin(t * 0.3 + b.p) * 0.6;
      a[i * 3 + 1] = ((b.y + t * b.s + 11) % 22) - 11;
      a[i * 3 + 2] = b.z;
    });
    this.bokeh.geometry.attributes.position.needsUpdate = true;

    if (this.flags.length > 0) {
      this.flags.forEach((f, i) => {
        const s = segments[i];
        const visible = t >= s.start && t < s.end;
        f.group.visible = visible;
        if (!visible) return;
        const enter = easeOutBack((t - s.start) / 0.45);
        const exit = easeInCubic((t - (s.end - 0.3)) / 0.3);
        const pulse = t >= s.reveal ? 1 + 0.09 * Math.sin(clamp01((t - s.reveal) / 0.45) * Math.PI) : 1;
        f.group.position.x = -f.fw / 2 + (1 - enter) * 9 - exit * 10;
        f.group.position.y = this.flagY + Math.sin(t * 1.1) * 0.06;
        f.group.rotation.y = Math.sin(t * 0.7) * 0.12 + (1 - enter) * 0.6;
        f.group.scale.setScalar(pulse);
        this.waveFlag(f, t);
      });
    }
  }

  drawOverlay(t) {
    const c = this.ctx;
    c.clearRect(0, 0, W, H);
    const { segments, outro } = this.timeline;
    const seg = segments.find((s) => t >= s.start && t < s.end);
    const n = segments.length;
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    // Header Title
    c.font = `800 86px ${FONT}`;
    c.lineWidth = 14; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineJoin = 'round';
    c.strokeText(this.config.quiz.title, W / 2, 200);
    c.fillStyle = '#ffffff'; c.fillText(this.config.quiz.title, W / 2, 200);

    if (seg) {
      const label = seg.q.level
        ? `${seg.q.level}  ·  ${seg.q.category ? seg.q.category.toUpperCase() : ''}  ·  ${seg.q.difficulty}`
        : `QUESTION ${seg.index + 1}/${n}  ·  ${seg.q.difficulty}`;
      c.font = `800 36px ${FONT}`;
      const pw = c.measureText(label).width + 64;
      const hard = seg.index === n - 1;
      roundRect(c, W / 2 - pw / 2, 262, pw, 68, 34);
      c.fillStyle = hard ? '#ef4444' : this.pal.accent; c.fill();
      c.fillStyle = hard ? '#ffffff' : '#0b0b14'; c.fillText(label, W / 2, 297);
    }

    // Progress dots
    const dotSpacing = n > 5 ? 44 : 48;
    const dotRadius = n > 5 ? 11 : 14;
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * dotSpacing;
      const done = t >= segments[i].reveal;
      c.beginPath(); c.arc(x, 378, dotRadius, 0, Math.PI * 2);
      c.fillStyle = done ? '#22c55e' : 'rgba(255,255,255,0.18)'; c.fill();
      if (seg && seg.index === i && !done) { c.lineWidth = 3.5; c.strokeStyle = '#ffffff'; c.stroke(); }
    }

    // Format-specific question rendering
    if (seg) {
      if (this.archetype === 'trivia_gauntlet') {
        this.drawTriviaGauntlet(c, seg, t);
      } else if (this.archetype === 'spot_the_fake_flag') {
        this.drawSpotTheFakeFlag(c, seg, t);
      } else if (this.archetype === 'which_came_first') {
        this.drawWhichCameFirst(c, seg, t);
      } else if (this.archetype === 'genius_math') {
        this.drawGeniusMath(c, seg, t);
      } else {
        this.drawFlagQuiz(c, seg, t);
      }
    }

    if (t >= outro.start) this.drawOutro(c, t - outro.start);
  }

  // FORMAT 4: TRIVIA GAUNTLET (8 Levels, Multi-Category with Featured Images & 4 Answers)
  drawTriviaGauntlet(c, s, t) {
    const revealed = t >= s.reveal;

    // 1. Question Title Card
    const qw = 920, qh = 110, qx = (W - qw) / 2, qy = 440;
    c.save();
    roundRect(c, qx, qy, qw, qh, 24);
    c.fillStyle = 'rgba(15, 23, 42, 0.94)';
    c.fill();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(255, 255, 255, 0.16)'; c.stroke();

    c.font = `800 38px ${FONT}`;
    let qFontSize = 38;
    while (c.measureText(s.q.question).width > qw - 60 && qFontSize > 26) {
      c.font = `800 ${--qFontSize}px ${FONT}`;
    }
    c.fillStyle = '#ffffff';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(s.q.question, W / 2, qy + qh / 2);
    c.restore();

    // 2. Featured Image Card
    const iw = 880, ih = 510, ix = (W - iw) / 2, iy = 575;
    const imgApp = easeOutBack((t - s.start - 0.1) / 0.35);
    if (imgApp > 0) {
      c.save();
      c.translate(W / 2, iy + ih / 2);
      c.scale(imgApp, imgApp);
      c.translate(-iw / 2, -ih / 2);

      // Clip for image and rounded corners
      roundRect(c, 0, 0, iw, ih, 26);
      c.clip();

      const imgKey = (revealed && s.q.reveal_image_path && this.loadedImages?.[s.q.reveal_image_path])
        ? s.q.reveal_image_path
        : s.q.image_path;
      const img = this.loadedImages?.[imgKey];
      if (img && img.complete && img.naturalWidth > 0) {
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const cardRatio = iw / ih;
        let sx, sy, sw, sh;
        if (imgRatio > cardRatio) {
          sh = img.naturalHeight;
          sw = sh * cardRatio;
          sx = (img.naturalWidth - sw) / 2;
          sy = 0;
        } else {
          sw = img.naturalWidth;
          sh = sw / cardRatio;
          sx = 0;
          sy = (img.naturalHeight - sh) / 2;
        }
        c.drawImage(img, sx, sy, sw, sh, 0, 0, iw, ih);

        // Top & bottom darkening gradients
        const grad = c.createLinearGradient(0, 0, 0, ih);
        grad.addColorStop(0, 'rgba(0,0,0,0.5)');
        grad.addColorStop(0.2, 'rgba(0,0,0,0.0)');
        grad.addColorStop(0.7, 'rgba(0,0,0,0.0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.65)');
        c.fillStyle = grad;
        c.fillRect(0, 0, iw, ih);
      } else {
        // No photo: a big emoji on a soft radial glow carries the card instead
        c.fillStyle = 'rgba(20, 30, 48, 0.95)';
        c.fillRect(0, 0, iw, ih);
        const glow = c.createRadialGradient(iw / 2, ih / 2, 20, iw / 2, ih / 2, ih * 0.7);
        glow.addColorStop(0, this.pal.accent + '55'); glow.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = glow; c.fillRect(0, 0, iw, ih);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (s.q.emoji) {
          c.font = `800 260px ${FONT}`; c.fillText(s.q.emoji, iw / 2, ih / 2 + 16);
        } else {
          c.font = `800 64px ${FONT}`; c.fillStyle = '#ffffff'; c.fillText(s.q.category || 'QUESTION', iw / 2, ih / 2);
        }
      }

      // Category Sticker (top-left)
      const sticker = s.q.sticker || s.q.category?.toUpperCase() || 'QUESTION';
      c.font = `800 28px ${FONT}`;
      const stw = c.measureText(sticker).width + 36;
      roundRect(c, 24, 24, stw, 48, 14);
      c.fillStyle = 'rgba(0, 0, 0, 0.78)'; c.fill();
      c.lineWidth = 2; c.strokeStyle = this.pal.accent; c.stroke();
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(sticker, 24 + stw / 2, 49);

      c.restore();

      // Card Border & Glow
      c.save();
      c.translate(W / 2, iy + ih / 2);
      c.scale(imgApp, imgApp);
      c.translate(-iw / 2, -ih / 2);
      roundRect(c, 0, 0, iw, ih, 26);
      c.lineWidth = revealed ? 5 : 2.5;
      c.strokeStyle = revealed ? '#22c55e' : 'rgba(255, 255, 255, 0.22)';
      if (revealed) {
        c.shadowColor = '#22c55e';
        c.shadowBlur = 30;
      }
      c.stroke();
      c.restore();
    }

    // 3. Middle Section: Timer / Hook
    const timerY = 1170;
    if (s.index === 0 && t < s.countStart) {
      const k = easeOutBack((t - 0.1) / 0.35);
      c.save(); c.translate(W / 2, timerY); c.scale(k, k); c.rotate(-0.02);
      c.font = `800 58px ${FONT}`;
      const txt = this.config.quiz.hook_text || 'HOW FAR CAN YOU GET? 🧠';
      const bw = c.measureText(txt).width + 80;
      roundRect(c, -bw / 2, -52, bw, 104, 24);
      c.fillStyle = '#facc15'; c.fill();
      c.fillStyle = '#111111'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(txt, 0, 4);
      c.restore();
    } else if (t >= s.countStart && t < s.reveal) {
      const left = s.reveal - t;
      const num = Math.ceil(left);
      const frac = left - Math.floor(left);
      const pop = 1 + 0.18 * Math.pow(frac, 6);
      const urgent = num <= 1;
      c.save(); c.translate(W / 2, timerY); c.scale(pop, pop);
      c.beginPath(); c.arc(0, 0, 68, 0, Math.PI * 2); c.fillStyle = 'rgba(10,10,20,0.85)'; c.fill();
      c.lineWidth = 12; c.strokeStyle = 'rgba(255,255,255,0.15)'; c.stroke();
      c.beginPath(); c.arc(0, 0, 68, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (s.reveal - s.countStart)));
      c.strokeStyle = urgent ? '#ef4444' : this.pal.accent; c.lineCap = 'round'; c.stroke();
      c.font = `800 76px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(num), 0, 5);
      c.restore();
    }

    // 4. 2x2 Answer Cards
    const cw = 415, ch = 118, gapX = 40, gapY = 22;
    const x0 = 105, y0 = 1270;
    s.q.options.forEach((opt, k) => {
      const col = k % 2, row = Math.floor(k / 2);
      const x = x0 + col * (cw + gapX), y = y0 + row * (ch + gapY);
      const appear = easeOutBack((t - s.start - 0.2 - k * 0.06) / 0.35);
      if (appear <= 0) return;
      const isRight = opt === s.q.answer;

      c.save();
      c.translate(x + cw / 2, y + ch / 2); c.scale(appear, appear); c.translate(-cw / 2, -ch / 2);
      if (revealed && !isRight) c.globalAlpha = 0.35;
      roundRect(c, 0, 0, cw, ch, 22);
      c.fillStyle = (revealed && isRight) ? '#22c55e' : 'rgba(255,255,255,0.94)';
      if (revealed && isRight) { c.shadowColor = '#22c55e'; c.shadowBlur = 32; }
      c.fill(); c.shadowBlur = 0;

      // Letter circle
      c.beginPath(); c.arc(48, ch / 2, 28, 0, Math.PI * 2);
      c.fillStyle = (revealed && isRight) ? '#ffffff' : this.pal.accent; c.fill();
      c.font = `800 32px ${FONT}`; c.fillStyle = (revealed && isRight) ? '#15803d' : '#0b0b14';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText((revealed && isRight) ? '✓' : 'ABCD'[k], 48, ch / 2 + 2);

      // Option text
      c.textAlign = 'left';
      let optSize = 36;
      c.font = `800 ${optSize}px ${FONT}`;
      while (c.measureText(opt).width > cw - 100 && optSize > 24) c.font = `800 ${--optSize}px ${FONT}`;
      c.fillStyle = (revealed && isRight) ? '#ffffff' : '#0b0b14';
      c.fillText(opt, 92, ch / 2 + 2);
      c.restore();
    });

    // 5. Reveal Explanation Banner
    if (revealed && s.q.reveal_explanation) {
      const k = easeOutBack((t - s.reveal) / 0.3);
      c.save(); c.translate(W / 2, 1590); c.scale(k, k);
      const ew = 920, eh = 84;
      roundRect(c, -ew / 2, -eh / 2, ew, eh, 20);
      c.fillStyle = 'rgba(6, 26, 18, 0.95)';
      c.shadowColor = '#22c55e'; c.shadowBlur = 28; c.fill(); c.shadowBlur = 0;
      c.lineWidth = 2.5; c.strokeStyle = '#22c55e'; c.stroke();

      fitFont(c, `✓  ${s.q.reveal_explanation}`, 880, 30, 22);
      c.fillStyle = '#facc15';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(`✓  ${s.q.reveal_explanation}`, 0, 2);
      c.restore();
    }
  }

  // FORMAT 1: SPOT THE FAKE FLAG (2x2 flag cards grid with anomaly)
  drawSpotTheFakeFlag(c, s, t) {
    const cards = s.q.cards || [];
    const cw = 415, ch = 340, gapX = 50, gapY = 30;
    const x0 = 100, y0 = 450;
    const revealed = t >= s.reveal;

    cards.forEach((card, k) => {
      const col = k % 2, row = Math.floor(k / 2);
      const x = x0 + col * (cw + gapX), y = y0 + row * (ch + gapY);
      const appear = easeOutBack((t - s.start - 0.12 - k * 0.06) / 0.35);
      if (appear <= 0) return;

      const isFake = card.is_fake;
      c.save();
      c.translate(x + cw / 2, y + ch / 2);
      c.scale(appear, appear);
      if (revealed && !isFake) c.globalAlpha = 0.4;
      c.translate(-cw / 2, -ch / 2);

      // Card Base
      roundRect(c, 0, 0, cw, ch, 24);
      c.fillStyle = 'rgba(20, 20, 36, 0.92)';
      if (revealed && isFake) {
        c.shadowColor = '#ef4444';
        c.shadowBlur = 36;
      }
      c.fill();
      c.shadowBlur = 0;

      // Card Border
      c.lineWidth = (revealed && isFake) ? 6 : 2;
      c.strokeStyle = (revealed && isFake) ? '#ef4444' : 'rgba(255, 255, 255, 0.16)';
      c.stroke();

      // Top Badge Circle (A, B, C, D)
      c.beginPath(); c.arc(42, 42, 22, 0, Math.PI * 2);
      c.fillStyle = (revealed && isFake) ? '#ef4444' : this.pal.accent;
      c.fill();
      c.font = `800 28px ${FONT}`;
      c.fillStyle = (revealed && isFake) ? '#ffffff' : '#0b0b14';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(card.label || 'ABCD'[k], 42, 44);

      // Country Name
      c.font = `800 32px ${FONT}`;
      c.fillStyle = '#ffffff';
      c.textAlign = 'left';
      c.fillText(card.country.toUpperCase(), 76, 43);

      // Flag Rendering Area inside Card
      const fx = 25, fy = 78, fw = 365, fh = 236;
      c.save();
      roundRect(c, fx, fy, fw, fh, 16);
      c.clip();
      c.translate(fx, fy);
      if (isFake) {
        drawFakeFlag(c, card.country, card.fake_type, fw, fh);
      } else {
        drawRealFlag(c, card.country, fw, fh);
      }
      c.restore();

      // Subtle border on flag
      c.save();
      roundRect(c, fx, fy, fw, fh, 16);
      c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke();
      c.restore();

      // On Reveal: Stamp
      if (revealed) {
        c.save();
        c.translate(cw / 2, fy + fh / 2);
        if (isFake) {
          c.rotate(-0.1);
          c.font = `900 52px ${FONT}`;
          const txt = '❌ FAKE!';
          const sw = c.measureText(txt).width + 50;
          roundRect(c, -sw / 2, -40, sw, 80, 18);
          c.fillStyle = '#ef4444'; c.shadowColor = '#000000'; c.shadowBlur = 20; c.fill();
          c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.stroke();
          c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(txt, 0, 2);
        } else {
          c.font = `800 32px ${FONT}`;
          const txt = '✓ REAL';
          const sw = c.measureText(txt).width + 36;
          roundRect(c, -sw / 2, -26, sw, 52, 14);
          c.fillStyle = 'rgba(34, 197, 94, 0.9)'; c.fill();
          c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(txt, 0, 2);
        }
        c.restore();
      }

      c.restore();
    });

    // Middle Timer / Hook Section
    const timerY = 1250;
    if (s.index === 0 && t < s.countStart) {
      const k = easeOutBack((t - 0.1) / 0.35);
      c.save(); c.translate(W / 2, timerY); c.scale(k, k); c.rotate(-0.02);
      c.font = `800 62px ${FONT}`;
      const txt = this.config.quiz.hook_text || 'ONE OF THESE IS FAKE! 🔍';
      const bw = c.measureText(txt).width + 80;
      roundRect(c, -bw / 2, -56, bw, 112, 24);
      c.fillStyle = '#facc15'; c.fill();
      c.fillStyle = '#111111'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(txt, 0, 4);
      c.restore();
    } else if (t >= s.countStart && t < s.reveal) {
      const left = s.reveal - t;
      const num = Math.ceil(left);
      const frac = left - Math.floor(left);
      const pop = 1 + 0.18 * Math.pow(frac, 6);
      const urgent = num <= 1;
      c.save(); c.translate(W / 2, timerY); c.scale(pop, pop);
      c.beginPath(); c.arc(0, 0, 76, 0, Math.PI * 2); c.fillStyle = 'rgba(10,10,20,0.85)'; c.fill();
      c.lineWidth = 14; c.strokeStyle = 'rgba(255,255,255,0.15)'; c.stroke();
      c.beginPath(); c.arc(0, 0, 76, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (s.reveal - s.countStart)));
      c.strokeStyle = urgent ? '#ef4444' : this.pal.accent; c.lineCap = 'round'; c.stroke();
      c.font = `800 84px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(num), 0, 6);
      c.restore();

      // Prompt Subtitle below timer
      c.font = `800 38px ${FONT}`;
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.textAlign = 'center';
      c.fillText('WHICH FLAG HAS A MISTAKE? 🔍', W / 2, timerY + 115);
    }

    // Lower Reveal Explanation Card
    if (revealed) {
      const k = easeOutBack((t - s.reveal) / 0.3);
      c.save(); c.translate(W / 2, 1470); c.scale(k, k);
      const bw = 900, bh = 240;
      roundRect(c, -bw / 2, -bh / 2, bw, bh, 30);
      c.fillStyle = 'rgba(24, 12, 34, 0.94)';
      c.shadowColor = '#ef4444'; c.shadowBlur = 40; c.fill(); c.shadowBlur = 0;
      c.lineWidth = 3; c.strokeStyle = '#ef4444'; c.stroke();

      // Top line: Option Letter + Country
      const top = `❌ OPTION ${s.q.answer} IS FAKE! (${s.q.fake_country.toUpperCase()})`;
      fitFont(c, top, 840, 52, 34);
      c.fillStyle = '#ef4444';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(top, 0, -50);

      // Bottom line: Explanation
      const why = `⚠️ ${s.q.fake_reason}`;
      fitFont(c, why, 840, 40, 26);
      c.fillStyle = '#facc15';
      c.fillText(why, 0, 30);
      c.restore();
    }
  }

  // FORMAT 2: WHICH CAME FIRST? (2-card chronological battle)
  drawWhichCameFirst(c, s, t) {
    const revealed = t >= s.reveal;
    const cardA = s.q.card_a, cardB = s.q.card_b;
    const cw = 880, ch = 330, x = (W - cw) / 2;
    const yA = 460, yB = 860;

    // Card A
    const appA = easeOutBack((t - s.start - 0.1) / 0.35);
    if (appA > 0) {
      c.save(); c.translate(W / 2, yA + ch / 2); c.scale(appA, appA); c.translate(-cw / 2, -ch / 2);
      const isWinner = s.q.answer === 'A';
      if (revealed && !isWinner) c.globalAlpha = 0.45;
      roundRect(c, 0, 0, cw, ch, 28);
      c.fillStyle = 'rgba(18, 26, 44, 0.92)';
      if (revealed && isWinner) { c.shadowColor = '#22c55e'; c.shadowBlur = 40; }
      c.fill(); c.shadowBlur = 0;
      c.lineWidth = (revealed && isWinner) ? 6 : 2;
      c.strokeStyle = (revealed && isWinner) ? '#22c55e' : 'rgba(255,255,255,0.18)';
      c.stroke();

      // Badge A
      c.beginPath(); c.arc(60, 60, 30, 0, Math.PI * 2);
      c.fillStyle = (revealed && isWinner) ? '#22c55e' : this.pal.accent; c.fill();
      c.font = `800 38px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('A', 60, 62);

      // Emoji
      c.font = `800 70px ${FONT}`;
      c.fillText(cardA.emoji || '🏛️', 150, 60);

      // Title
      fitFont(c, cardA.title, cw - 120, 44, 30); c.fillStyle = '#ffffff'; c.textAlign = 'left';
      c.fillText(cardA.title, 60, 160);

      // Date slot
      c.textAlign = 'left';
      if (revealed) {
        c.font = `800 56px ${FONT}`;
        c.fillStyle = isWinner ? '#22c55e' : '#94a3b8';
        c.fillText(`📅  ${cardA.date}`, 60, 248);
        if (isWinner) {
          c.font = `800 40px ${FONT}`; c.fillStyle = '#facc15'; c.textAlign = 'right';
          c.fillText('👑 CAME FIRST!', cw - 60, 60);
        }
      } else {
        c.font = `800 50px ${FONT}`; c.fillStyle = 'rgba(255,255,255,0.3)';
        c.fillText('📅  ???', 60, 248);
      }
      c.restore();
    }

    // VS Badge
    c.save();
    c.beginPath(); c.arc(W / 2, 825, 42, 0, Math.PI * 2);
    c.fillStyle = '#f59e0b'; c.fill();
    c.font = `900 36px ${FONT}`; c.fillStyle = '#111827'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('VS', W / 2, 827);
    c.restore();

    // Card B
    const appB = easeOutBack((t - s.start - 0.2) / 0.35);
    if (appB > 0) {
      c.save(); c.translate(W / 2, yB + ch / 2); c.scale(appB, appB); c.translate(-cw / 2, -ch / 2);
      const isWinner = s.q.answer === 'B';
      if (revealed && !isWinner) c.globalAlpha = 0.45;
      roundRect(c, 0, 0, cw, ch, 28);
      c.fillStyle = 'rgba(18, 26, 44, 0.92)';
      if (revealed && isWinner) { c.shadowColor = '#22c55e'; c.shadowBlur = 40; }
      c.fill(); c.shadowBlur = 0;
      c.lineWidth = (revealed && isWinner) ? 6 : 2;
      c.strokeStyle = (revealed && isWinner) ? '#22c55e' : 'rgba(255,255,255,0.18)';
      c.stroke();

      // Badge B
      c.beginPath(); c.arc(60, 60, 30, 0, Math.PI * 2);
      c.fillStyle = (revealed && isWinner) ? '#22c55e' : this.pal.accent; c.fill();
      c.font = `800 38px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('B', 60, 62);

      // Emoji
      c.font = `800 70px ${FONT}`;
      c.fillText(cardB.emoji || '🦣', 150, 60);

      // Title
      fitFont(c, cardB.title, cw - 120, 44, 30); c.fillStyle = '#ffffff'; c.textAlign = 'left';
      c.fillText(cardB.title, 60, 160);

      // Date slot
      c.textAlign = 'left';
      if (revealed) {
        c.font = `800 56px ${FONT}`;
        c.fillStyle = isWinner ? '#22c55e' : '#94a3b8';
        c.fillText(`📅  ${cardB.date}`, 60, 248);
        if (isWinner) {
          c.font = `800 40px ${FONT}`; c.fillStyle = '#facc15'; c.textAlign = 'right';
          c.fillText('👑 CAME FIRST!', cw - 60, 60);
        }
      } else {
        c.font = `800 50px ${FONT}`; c.fillStyle = 'rgba(255,255,255,0.3)';
        c.fillText('📅  ???', 60, 248);
      }
      c.restore();
    }

    // Countdown Timer
    const timerY = 1270;
    if (t >= s.countStart && t < s.reveal) {
      const left = s.reveal - t;
      const num = Math.ceil(left);
      const frac = left - Math.floor(left);
      const pop = 1 + 0.18 * Math.pow(frac, 6);
      c.save(); c.translate(W / 2, timerY); c.scale(pop, pop);
      c.beginPath(); c.arc(0, 0, 74, 0, Math.PI * 2); c.fillStyle = 'rgba(10,10,20,0.85)'; c.fill();
      c.lineWidth = 14; c.strokeStyle = 'rgba(255,255,255,0.15)'; c.stroke();
      c.beginPath(); c.arc(0, 0, 74, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (s.reveal - s.countStart)));
      c.strokeStyle = this.pal.accent; c.lineCap = 'round'; c.stroke();
      c.font = `800 84px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(num), 0, 6);
      c.restore();
    }

    // Reveal Fact Card
    if (revealed) {
      const k = easeOutBack((t - s.reveal) / 0.3);
      c.save(); c.translate(W / 2, 1460); c.scale(k, k);
      const bw = 900, bh = 220;
      roundRect(c, -bw / 2, -bh / 2, bw, bh, 28);
      c.fillStyle = 'rgba(12, 22, 38, 0.94)';
      c.shadowColor = '#22c55e'; c.shadowBlur = 36; c.fill(); c.shadowBlur = 0;
      c.lineWidth = 3; c.strokeStyle = '#22c55e'; c.stroke();

      const winTitle = s.q.answer === 'A' ? cardA.title : cardB.title;
      const crown = `👑 ${winTitle} CAME FIRST!`;
      fitFont(c, crown, 840, 48, 30);
      c.fillStyle = '#22c55e'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(crown, 0, -42);

      fitFont(c, s.q.fact || '', 840, 36, 24);
      c.fillStyle = '#facc15';
      c.fillText(s.q.fact || '', 0, 36);
      c.restore();
    }
  }

  // FORMAT 3: GENIUS MATH (Emoji Equation Board + 4 options)
  drawGeniusMath(c, s, t) {
    const revealed = t >= s.reveal;
    const lines = s.q.lines || [];
    const bw = 900, bh = 600, bx = (W - bw) / 2, by = 460;

    // Board
    c.save();
    roundRect(c, bx, by, bw, bh, 32);
    c.fillStyle = 'rgba(10, 24, 30, 0.94)';
    c.shadowColor = this.pal.accent; c.shadowBlur = 24; c.fill(); c.shadowBlur = 0;
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke();

    // Equation lines
    lines.forEach((line, idx) => {
      const ly = by + 90 + idx * 125;
      const isTarget = idx === lines.length - 1;
      c.font = isTarget ? `800 68px ${FONT}` : `700 58px ${FONT}`;
      c.fillStyle = isTarget ? '#facc15' : '#ffffff';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(line, W / 2, ly);
    });
    c.restore();

    // Countdown Timer
    const timerY = 1170;
    if (t >= s.countStart && t < s.reveal) {
      const left = s.reveal - t;
      const num = Math.ceil(left);
      const frac = left - Math.floor(left);
      const pop = 1 + 0.18 * Math.pow(frac, 6);
      c.save(); c.translate(W / 2, timerY); c.scale(pop, pop);
      c.beginPath(); c.arc(0, 0, 72, 0, Math.PI * 2); c.fillStyle = 'rgba(10,10,20,0.85)'; c.fill();
      c.lineWidth = 14; c.strokeStyle = 'rgba(255,255,255,0.15)'; c.stroke();
      c.beginPath(); c.arc(0, 0, 72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (s.reveal - s.countStart)));
      c.strokeStyle = this.pal.accent; c.lineCap = 'round'; c.stroke();
      c.font = `800 80px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(num), 0, 6);
      c.restore();
    }

    // 2x2 Answer Pills
    const cw = 410, ch = 120, gapX = 40, gapY = 24;
    const x0 = 110, y0 = 1270;
    s.q.options.forEach((opt, k) => {
      const col = k % 2, row = Math.floor(k / 2);
      const x = x0 + col * (cw + gapX), y = y0 + row * (ch + gapY);
      const appear = easeOutBack((t - s.start - 0.2 - k * 0.08) / 0.35);
      if (appear <= 0) return;
      const isRight = opt === s.q.answer;

      c.save();
      c.translate(x + cw / 2, y + ch / 2); c.scale(appear, appear); c.translate(-cw / 2, -ch / 2);
      if (revealed && !isRight) c.globalAlpha = 0.35;
      roundRect(c, 0, 0, cw, ch, 24);
      c.fillStyle = (revealed && isRight) ? '#10b981' : 'rgba(255,255,255,0.92)';
      if (revealed && isRight) { c.shadowColor = '#10b981'; c.shadowBlur = 32; }
      c.fill(); c.shadowBlur = 0;

      // Letter circle
      c.beginPath(); c.arc(50, ch / 2, 30, 0, Math.PI * 2);
      c.fillStyle = (revealed && isRight) ? '#ffffff' : this.pal.accent; c.fill();
      c.font = `800 34px ${FONT}`; c.fillStyle = (revealed && isRight) ? '#059669' : '#0b0b14';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText((revealed && isRight) ? '✓' : 'ABCD'[k], 50, ch / 2 + 2);

      // Value
      c.font = `800 52px ${FONT}`;
      c.fillStyle = (revealed && isRight) ? '#ffffff' : '#0b0b14';
      c.textAlign = 'left';
      c.fillText(opt, 110, ch / 2 + 2);
      c.restore();
    });

    // Breakdown Banner
    if (revealed && s.q.breakdown) {
      const k = easeOutBack((t - s.reveal) / 0.3);
      c.save(); c.translate(W / 2, 1600); c.scale(k, k);
      const sw = 900, sh = 100;
      roundRect(c, -sw / 2, -sh / 2, sw, sh, 20);
      c.fillStyle = 'rgba(5, 40, 30, 0.95)';
      c.shadowColor = '#10b981'; c.shadowBlur = 28; c.fill(); c.shadowBlur = 0;
      c.lineWidth = 2.5; c.strokeStyle = '#10b981'; c.stroke();
      fitFont(c, s.q.breakdown, 860, 38, 26); c.fillStyle = '#facc15'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(s.q.breakdown, 0, 2);
      c.restore();
    }
  }

  // FORMAT 0: STANDARD FLAG QUIZ (3D waving flag + 4 options)
  drawFlagQuiz(c, s, t) {
    const midY = 1090;
    if (s.index === 0 && t < s.countStart) {
      const k = easeOutBack((t - 0.1) / 0.35);
      c.save(); c.translate(W / 2, midY); c.scale(k, k); c.rotate(-0.03);
      c.font = `800 62px ${FONT}`;
      const txt = this.config.quiz.hook_text;
      const bw = c.measureText(txt).width + 80;
      roundRect(c, -bw / 2, -56, bw, 112, 24);
      c.fillStyle = '#facc15'; c.fill();
      c.fillStyle = '#111111'; c.fillText(txt, 0, 4);
      c.restore();
    }
    if (t >= s.countStart && t < s.reveal) {
      const left = s.reveal - t;
      const num = Math.ceil(left);
      const frac = left - Math.floor(left);
      const pop = 1 + 0.18 * Math.pow(frac, 6);
      const urgent = num <= 1;
      c.save(); c.translate(W / 2, midY); c.scale(pop, pop);
      c.beginPath(); c.arc(0, 0, 82, 0, Math.PI * 2); c.fillStyle = 'rgba(10,10,20,0.75)'; c.fill();
      c.lineWidth = 14; c.strokeStyle = 'rgba(255,255,255,0.15)'; c.stroke();
      c.beginPath(); c.arc(0, 0, 82, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (s.reveal - s.countStart)));
      c.strokeStyle = urgent ? '#ef4444' : this.pal.accent; c.lineCap = 'round'; c.stroke();
      c.font = `800 92px ${FONT}`; c.fillStyle = '#ffffff'; c.fillText(String(num), 0, 6);
      c.restore();
    }
    if (t >= s.reveal) {
      const k = easeOutBack((t - s.reveal) / 0.3);
      c.save(); c.translate(W / 2, midY); c.scale(k, k);
      c.font = `800 74px ${FONT}`;
      const txt = `${s.q.emoji || ''}  ${s.q.answer.toUpperCase()}`;
      const bw = c.measureText(txt).width + 90;
      roundRect(c, -bw / 2, -62, bw, 124, 30);
      c.fillStyle = '#22c55e'; c.shadowColor = '#22c55e'; c.shadowBlur = 40; c.fill(); c.shadowBlur = 0;
      c.fillStyle = '#ffffff'; c.fillText(txt, 0, 4);
      c.restore();
    }

    const cw = 408, ch = 124, gap = 24, x0 = 120, y0 = 1200;
    s.q.options.forEach((opt, k) => {
      const x = x0 + (k % 2) * (cw + gap), y = y0 + Math.floor(k / 2) * (ch + gap);
      const appear = easeOutBack((t - s.start - 0.3 - k * 0.08) / 0.35);
      if (appear <= 0) return;
      const revealed = t >= s.reveal;
      const right = opt === s.q.answer;
      c.save();
      c.globalAlpha = revealed && !right ? 0.35 : 1;
      c.translate(x + cw / 2, y + ch / 2); c.scale(appear, appear); c.translate(-cw / 2, -ch / 2);
      roundRect(c, 0, 0, cw, ch, 28);
      c.fillStyle = revealed && right ? '#22c55e' : 'rgba(255,255,255,0.94)'; c.fill();
      c.beginPath(); c.arc(56, ch / 2, 34, 0, Math.PI * 2);
      c.fillStyle = revealed && right ? '#ffffff' : this.pal.accent; c.fill();
      c.font = `800 38px ${FONT}`; c.fillStyle = revealed && right ? '#16a34a' : '#0b0b14';
      c.fillText(revealed && right ? '✓' : 'ABCD'[k], 56, ch / 2 + 2);
      c.textAlign = 'left';
      let size = 44;
      c.font = `800 ${size}px ${FONT}`;
      while (c.measureText(opt).width > cw - 120 && size > 28) c.font = `800 ${--size}px ${FONT}`;
      c.fillStyle = revealed && right ? '#ffffff' : '#0b0b14';
      c.fillText(opt, 106, ch / 2 + 2);
      c.restore();
    });
  }

  drawOutro(c, dt) {
    const k = easeOutBack(dt / 0.4);
    c.save(); c.translate(W / 2, 720); c.scale(k, k);
    c.font = `800 88px ${FONT}`; c.fillStyle = '#ffffff';
    if (this.archetype === 'trivia_gauntlet') {
      c.fillText('WHAT LEVEL', 0, -55); c.fillText('DID YOU REACH? 🧠', 0, 50);
    } else {
      c.fillText('HOW MANY', 0, -60); c.fillText('DID YOU GET?', 0, 50);
    }
    c.restore();

    if (this.archetype === 'trivia_gauntlet') {
      const tiers = this.config.quiz.score_tiers || [
        { range: '0 - 2 RIGHT:', rank: '💀 NPC BRAIN', color: '#ef4444' },
        { range: '3 - 4 RIGHT:', rank: '😐 AVERAGE HUMAN', color: '#38bdf8' },
        { range: '5 RIGHT:', rank: '🧠 DANGEROUSLY SMART', color: '#facc15' },
        { range: 'PERFECT:', rank: '👑 TOP 1% GENIUS', color: '#22c55e' }
      ];
      const bh = tiers.length * 58 + 32;
      const bw = 860, by = 900;
      const app = easeOutBack((dt - 0.2) / 0.35);
      if (app > 0) {
        c.save(); c.translate(W / 2, by + bh / 2); c.scale(app, app); c.translate(-bw / 2, -bh / 2);
        roundRect(c, 0, 0, bw, bh, 24);
        c.fillStyle = 'rgba(15, 23, 42, 0.94)'; c.fill();
        c.lineWidth = 2.5; c.strokeStyle = this.pal.accent; c.stroke();
        c.font = `800 32px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
        tiers.forEach((tier, ti) => {
          const rowY = 38 + ti * 58;
          c.fillStyle = '#94a3b8';
          c.fillText(tier.range, 45, rowY);
          c.fillStyle = tier.color || '#ffffff';
          c.fillText(tier.rank, 320, rowY);
        });
        c.restore();
      }
    }

    // Outro banner CTA
    const b = 1 + 0.05 * Math.sin(dt * 7);
    c.save(); c.translate(W / 2, 1260); c.scale(b, b);
    c.font = `800 58px ${FONT}`;
    const txt = this.archetype === 'trivia_gauntlet' ? 'COMMENT YOUR LEVEL (1-8) 👇' : 'COMMENT YOUR SCORE 👇';
    const bw = c.measureText(txt).width + 80;
    roundRect(c, -bw / 2, -54, bw, 108, 26);
    c.fillStyle = '#facc15'; c.fill();
    c.fillStyle = '#111111'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(txt, 0, 4);
    c.restore();
  }

  initParchmentTexture() {
    this.noiseCanvas = document.createElement('canvas');
    this.noiseCanvas.width = 512;
    this.noiseCanvas.height = 512;
    const nCtx = this.noiseCanvas.getContext('2d');
    const imgData = nCtx.createImageData(512, 512);
    const data = imgData.data;
    let s = 133742;
    const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

    for (let i = 0; i < data.length; i += 4) {
      const grain = Math.floor((r() - 0.5) * 44);
      data[i] = Math.min(255, Math.max(0, 230 + grain));     // R
      data[i + 1] = Math.min(255, Math.max(0, 220 + grain)); // G
      data[i + 2] = Math.min(255, Math.max(0, 195 + grain)); // B
      data[i + 3] = Math.floor(r() * 28 + 12);              // Alpha
    }
    nCtx.putImageData(imgData, 0, 0);
  }

  wrapText(c, text, maxW) {
    if (!text) return [];
    if (text.includes('\n')) {
      return text.split('\n').flatMap((l) => this.wrapText(c, l, maxW));
    }
    const words = text.split(/\s+/);
    const lines = [];
    let cur = words[0] || '';
    for (let i = 1; i < words.length; i++) {
      const w = words[i];
      if (c.measureText(cur + ' ' + w).width <= maxW) {
        cur += ' ' + w;
      } else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  drawImageCover(c, img, x, y, w, h, r = 0) {
    c.save();
    if (r > 0) {
      roundRect(c, x, y, w, h, r);
      c.clip();
    }
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const destRatio = w / h;
    let sw, sh, sx, sy;
    if (imgRatio > destRatio) {
      sh = img.naturalHeight;
      sw = sh * destRatio;
      sx = (img.naturalWidth - sw) / 2;
      sy = 0;
    } else {
      sw = img.naturalWidth;
      sh = sw / destRatio;
      sx = 0;
      sy = (img.naturalHeight - sh) / 2;
    }
    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    c.restore();
  }

  drawMinimalistBrain(c, cx, cy) {
    c.save();
    c.lineWidth = 2.4;
    c.strokeStyle = '#2C2A29';
    c.lineCap = 'round';
    c.lineJoin = 'round';

    // Left hemisphere contour
    c.beginPath();
    c.moveTo(cx - 3, cy - 26);
    c.bezierCurveTo(cx - 28, cy - 30, cx - 46, cy - 14, cx - 46, cy + 2);
    c.bezierCurveTo(cx - 46, cy + 18, cx - 36, cy + 28, cx - 22, cy + 30);
    c.bezierCurveTo(cx - 10, cy + 32, cx - 4, cy + 28, cx - 3, cy + 22);
    c.stroke();

    // Right hemisphere contour
    c.beginPath();
    c.moveTo(cx + 3, cy - 26);
    c.bezierCurveTo(cx + 28, cy - 30, cx + 46, cy - 14, cx + 46, cy + 2);
    c.bezierCurveTo(cx + 46, cy + 18, cx + 36, cy + 28, cx + 22, cy + 30);
    c.bezierCurveTo(cx + 10, cy + 32, cx + 4, cy + 28, cx + 3, cy + 22);
    c.stroke();

    // Internal sulci/gyri curves (Left)
    c.beginPath();
    c.moveTo(cx - 14, cy - 18);
    c.bezierCurveTo(cx - 24, cy - 10, cx - 18, cy, cx - 34, cy + 2);
    c.moveTo(cx - 12, cy + 12);
    c.bezierCurveTo(cx - 20, cy + 14, cx - 24, cy + 20, cx - 14, cy + 22);
    c.stroke();

    // Internal sulci/gyri curves (Right)
    c.beginPath();
    c.moveTo(cx + 14, cy - 18);
    c.bezierCurveTo(cx + 24, cy - 10, cx + 18, cy, cx + 34, cy + 2);
    c.moveTo(cx + 12, cy + 12);
    c.bezierCurveTo(cx + 20, cy + 14, cx + 24, cy + 20, cx + 14, cy + 22);
    c.stroke();

    // Central intuition spark / nexus (8-point star)
    c.save();
    c.translate(cx, cy);
    c.beginPath();
    c.arc(0, 0, 3.5, 0, Math.PI * 2);
    c.fillStyle = '#2C2A29';
    c.fill();
    c.restore();

    c.restore();
  }

  drawProceduralEye(c, cx, cy, idx, opt, isReveal, isWinner) {
    c.save();
    const w = 420;
    const h = 180;

    // Palette lookup
    const variant = opt.variant || (idx === 0 ? 'amber' : idx === 1 ? 'blue' : 'emerald');
    const palettes = {
      blue: { base: '#0284C7', light: '#38BDF8', dark: '#0369A1', rim: '#082F49' },
      amber: { base: '#D97706', light: '#FCD34D', dark: '#92400E', rim: '#451A03' },
      emerald: { base: '#16A34A', light: '#86EFAC', dark: '#166534', rim: '#052E16' },
      violet: { base: '#9333EA', light: '#D8B4FE', dark: '#6B21A8', rim: '#3B0764' },
      gray: { base: '#64748B', light: '#CBD5E1', dark: '#334155', rim: '#0F172A' }
    };
    const pal = palettes[variant] || palettes.blue;

    // Sclera (eyeball white)
    c.beginPath();
    c.moveTo(cx - w / 2, cy);
    c.quadraticCurveTo(cx, cy - h / 2, cx + w / 2, cy);
    c.quadraticCurveTo(cx, cy + h / 2, cx - w / 2, cy);
    c.closePath();

    const scleraGrad = c.createRadialGradient(cx, cy, 30, cx, cy, w / 2);
    scleraGrad.addColorStop(0, '#FFFFFF');
    scleraGrad.addColorStop(0.8, '#F1F5F9');
    scleraGrad.addColorStop(1, '#E2E8F0');
    c.fillStyle = scleraGrad;
    c.fill();

    // Subtle tear duct (canthus) at left corner
    c.beginPath();
    c.moveTo(cx - w / 2, cy);
    c.arc(cx - w / 2 + 10, cy, 7, 0, Math.PI * 2);
    c.fillStyle = 'rgba(239, 68, 68, 0.22)';
    c.fill();

    // Clip to eye contour for iris & pupil
    c.save();
    c.beginPath();
    c.moveTo(cx - w / 2, cy);
    c.quadraticCurveTo(cx, cy - h / 2, cx + w / 2, cy);
    c.quadraticCurveTo(cx, cy + h / 2, cx - w / 2, cy);
    c.clip();

    // Iris outer limbal ring
    const irisR = 74;
    c.beginPath();
    c.arc(cx, cy, irisR, 0, Math.PI * 2);
    c.fillStyle = pal.rim;
    c.fill();

    // Iris base radial gradient
    c.beginPath();
    c.arc(cx, cy, irisR - 3, 0, Math.PI * 2);
    const irisGrad = c.createRadialGradient(cx, cy, 14, cx, cy, irisR - 3);
    irisGrad.addColorStop(0.0, pal.light);
    irisGrad.addColorStop(0.55, pal.base);
    irisGrad.addColorStop(1.0, pal.dark);
    c.fillStyle = irisGrad;
    c.fill();

    // Iris radial fibers / striations
    c.save();
    c.lineWidth = 1.2;
    for (let a = 0; a < 36; a++) {
      const angle = (a / 36) * Math.PI * 2;
      const rInner = 28 + (a % 3) * 4;
      const rOuter = irisR - 5 - (a % 2) * 3;
      c.beginPath();
      c.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
      c.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
      c.strokeStyle = (a % 2 === 0) ? 'rgba(255, 255, 255, 0.42)' : 'rgba(0, 0, 0, 0.28)';
      c.stroke();
    }
    c.restore();

    // Pupil
    const pupilR = 27;
    c.beginPath();
    c.arc(cx, cy, pupilR, 0, Math.PI * 2);
    c.fillStyle = '#09090B';
    c.fill();

    // Specular catchlights (studio softbox reflection)
    c.beginPath();
    c.ellipse(cx - 20, cy - 20, 14, 8, -Math.PI / 4, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.92)';
    c.fill();

    c.beginPath();
    c.arc(cx + 18, cy + 16, 4.5, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.75)';
    c.fill();

    if (isReveal && isWinner) {
      // Golden / emerald sparkling starburst highlight on winning eye
      c.save();
      c.translate(cx - 18, cy - 18);
      c.rotate(Math.PI / 4);
      c.fillStyle = 'rgba(255, 255, 255, 0.95)';
      c.fillRect(-2, -18, 4, 36);
      c.fillRect(-18, -2, 36, 4);
      c.restore();
    }

    c.restore(); // end clip

    // Eyelid line & lashes outline
    c.beginPath();
    c.moveTo(cx - w / 2, cy);
    c.quadraticCurveTo(cx, cy - h / 2, cx + w / 2, cy);
    c.lineWidth = 3.5;
    c.strokeStyle = '#1E1D1B';
    c.stroke();

    c.beginPath();
    c.moveTo(cx - w / 2, cy);
    c.quadraticCurveTo(cx, cy + h / 2, cx + w / 2, cy);
    c.lineWidth = 2.0;
    c.strokeStyle = '#4A4641';
    c.stroke();

    // Upper eyelid crease
    c.beginPath();
    c.moveTo(cx - w / 2 + 35, cy - 20);
    c.quadraticCurveTo(cx, cy - h / 2 - 24, cx + w / 2 - 35, cy - 20);
    c.lineWidth = 1.5;
    c.strokeStyle = '#A89F91';
    c.stroke();

    c.restore();
  }

  drawProceduralDoor(c, cx, cy, idx, opt, isReveal, isWinner) {
    c.save();
    const dw = 170;
    const dh = 240;
    const dx = cx - dw / 2;
    const dy = cy - dh / 2;

    // Arched Door Outer Frame
    c.beginPath();
    c.moveTo(dx, dy + dh);
    c.lineTo(dx, dy + dw / 2);
    c.arc(cx, dy + dw / 2, dw / 2, Math.PI, 0, false);
    c.lineTo(dx + dw, dy + dh);
    c.closePath();
    c.fillStyle = '#292524';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#44403C';
    c.stroke();

    // Inner Door Planks (Rich Mahogany)
    c.save();
    c.beginPath();
    c.moveTo(dx + 6, dy + dh - 4);
    c.lineTo(dx + 6, dy + dw / 2);
    c.arc(cx, dy + dw / 2, dw / 2 - 6, Math.PI, 0, false);
    c.lineTo(dx + dw - 6, dy + dh - 4);
    c.closePath();
    c.clip();

    const doorGrad = c.createLinearGradient(dx, dy, dx + dw, dy);
    doorGrad.addColorStop(0, '#451A03');
    doorGrad.addColorStop(0.5, '#78350F');
    doorGrad.addColorStop(1, '#3B1502');
    c.fillStyle = doorGrad;
    c.fill();

    // Vertical plank lines
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    for (let p = 1; p < 4; p++) {
      const px = dx + (dw * p) / 4;
      c.beginPath();
      c.moveTo(px, dy);
      c.lineTo(px, dy + dh);
      c.stroke();
    }

    // Door Number Plate
    c.fillStyle = '#D97706';
    c.fillRect(cx - 24, cy - 35, 48, 30);
    c.lineWidth = 1.5;
    c.strokeStyle = '#78350F';
    c.strokeRect(cx - 24, cy - 35, 48, 30);
    c.font = '700 20px "Playfair Display", Georgia, serif';
    c.fillStyle = '#1C1917';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(opt.label || String(idx + 1), cx, cy - 20);

    // Brass Knocker Ring & Keyhole
    c.beginPath();
    c.arc(cx, cy + 28, 16, 0, Math.PI * 2);
    c.lineWidth = 3.5;
    c.strokeStyle = '#FBBF24';
    c.stroke();

    c.beginPath();
    c.arc(cx + 42, cy + 30, 4, 0, Math.PI * 2);
    c.moveTo(cx + 42, cy + 32);
    c.lineTo(cx + 40, cy + 42);
    c.lineTo(cx + 44, cy + 42);
    c.closePath();
    c.fillStyle = (isReveal && isWinner) ? '#F59E0B' : '#0F172A';
    c.fill();

    if (isReveal && isWinner) {
      // Golden glow pouring out
      const glow = c.createRadialGradient(cx, cy + 20, 10, cx, cy + 20, 110);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.7)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0.0)');
      c.fillStyle = glow;
      c.fillRect(dx - 30, dy - 30, dw + 60, dh + 60);
    }

    c.restore();
    c.restore();
  }

  drawProceduralCup(c, cx, cy, idx, opt, isReveal, isWinner) {
    c.save();
    // Golden Chalice / Cup
    const chaliceGrad = c.createLinearGradient(cx - 60, cy, cx + 60, cy);
    chaliceGrad.addColorStop(0.0, '#B45309');
    chaliceGrad.addColorStop(0.3, '#FDE047');
    chaliceGrad.addColorStop(0.6, '#F59E0B');
    chaliceGrad.addColorStop(1.0, '#78350F');

    // Bowl
    c.beginPath();
    c.moveTo(cx - 60, cy - 60);
    c.lineTo(cx + 60, cy - 60);
    c.quadraticCurveTo(cx + 55, cy + 10, cx, cy + 25);
    c.quadraticCurveTo(cx - 55, cy + 10, cx - 60, cy - 60);
    c.closePath();
    c.fillStyle = chaliceGrad;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#78350F';
    c.stroke();

    // Stem
    c.fillStyle = chaliceGrad;
    c.fillRect(cx - 10, cy + 25, 20, 50);

    // Decorative knop
    c.beginPath();
    c.arc(cx, cy + 48, 14, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Base
    c.beginPath();
    c.ellipse(cx, cy + 78, 52, 14, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Rim highlight
    c.beginPath();
    c.ellipse(cx, cy - 60, 60, 14, 0, 0, Math.PI * 2);
    c.fillStyle = '#FEF08A';
    c.fill();
    c.stroke();

    // If winner during reveal: Floating sparkling gem / diamond
    if (isReveal && isWinner) {
      const gemY = cy - 90;
      c.save();
      c.translate(cx, gemY);
      c.beginPath();
      c.moveTo(0, -22);
      c.lineTo(24, -4);
      c.lineTo(16, 22);
      c.lineTo(-16, 22);
      c.lineTo(-24, -4);
      c.closePath();
      const gemGrad = c.createLinearGradient(-20, -20, 20, 20);
      gemGrad.addColorStop(0, '#E0F2FE');
      gemGrad.addColorStop(0.5, '#38BDF8');
      gemGrad.addColorStop(1, '#0284C7');
      c.fillStyle = gemGrad;
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = '#FFFFFF';
      c.stroke();

      // Sparkles
      c.fillStyle = '#FFFFFF';
      c.fillRect(-2, -32, 4, 12);
      c.fillRect(-6, -28, 12, 4);
      c.restore();
    }

    c.restore();
  }

  drawProceduralChest(c, cx, cy, idx, opt, isReveal, isWinner) {
    c.save();
    const w = 180, h = 130;
    const x = cx - w / 2, y = cy - h / 2 + 10;

    // Body
    c.fillStyle = (idx === 0) ? '#831843' : (idx === 1) ? '#1E3A8A' : '#064E3B'; // burgundy, sapphire, emerald velvet
    roundRect(c, x, y, w, h, 14);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#D97706';
    c.stroke();

    // Gold brass banding
    c.fillStyle = '#F59E0B';
    c.fillRect(x + 30, y, 14, h);
    c.fillRect(x + w - 44, y, 14, h);

    // Lock clasp
    c.beginPath();
    c.arc(cx, y + 24, 18, 0, Math.PI * 2);
    c.fillStyle = '#FBBF24';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#78350F';
    c.stroke();

    c.beginPath();
    c.arc(cx, y + 22, 5, 0, Math.PI * 2);
    c.fillStyle = '#1C1917';
    c.fill();

    if (isReveal && isWinner) {
      c.font = '700 24px "Inter", sans-serif';
      c.fillStyle = '#FDE047';
      c.textAlign = 'center';
      c.fillText('💎 1,000,000', cx, y - 24);
    }

    c.restore();
  }

  drawProceduralTarot(c, cx, cy, idx, opt, isReveal, isWinner) {
    c.save();
    const w = 150, h = 210;
    const x = cx - w / 2, y = cy - h / 2;

    roundRect(c, x, y, w, h, 12);
    c.fillStyle = '#FAF7F0';
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = '#2C2A29';
    c.stroke();

    // Inner hairline
    roundRect(c, x + 6, y + 6, w - 12, h - 12, 8);
    c.lineWidth = 1;
    c.strokeStyle = '#6B5E4A';
    c.stroke();

    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 64px "Playfair Display", Georgia, serif';
    c.fillStyle = '#2C2A29';

    const symbols = ['☀️', '🌙', '⭐', '🗝️', '👁️'];
    const sym = opt.symbol || symbols[idx % symbols.length];
    c.fillText(sym, cx, cy - 10);

    c.font = '700 16px "Playfair Display", Georgia, serif';
    c.fillStyle = '#5A4E3D';
    c.fillText(opt.text || `CARD ${opt.label || idx + 1}`, cx, cy + 65);

    c.restore();
  }

  renderIntuitionTest(t) {
    const c = this.outCtx;
    const cfg = this.config;
    const W = 1080, H = 1920;
    c.clearRect(0, 0, W, H);

    const isReveal = (t >= 3.8);
    const revProgress = isReveal ? Math.min(1.0, (t - 3.8) / 0.22) : 0.0;
    const correctIdx = cfg.correct_index !== undefined ? cfg.correct_index : 1;

    // 1. Warm Vintage Parchment Texture (#E8DFC5 to #D5C8A3)
    const bgGrad = c.createRadialGradient(W / 2, 720, 120, W / 2, 960, 1150);
    bgGrad.addColorStop(0.0, '#F5EFE1');
    bgGrad.addColorStop(0.35, '#E8DFC5');
    bgGrad.addColorStop(0.75, '#DFD3B3');
    bgGrad.addColorStop(1.0, '#D5C8A3');
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, W, H);

    // Subtle noise & organic fiber overlay
    if (this.noiseCanvas) {
      c.save();
      c.globalAlpha = 0.06;
      if (!this.noisePattern) this.noisePattern = c.createPattern(this.noiseCanvas, 'repeat');
      c.fillStyle = this.noisePattern;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    // Perimeter Vignette
    const vig = c.createRadialGradient(W / 2, H / 2, 600, W / 2, H / 2, 1100);
    vig.addColorStop(0.0, 'rgba(44, 42, 41, 0.0)');
    vig.addColorStop(1.0, 'rgba(44, 42, 41, 0.14)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);

    // 2. Vintage Borders & Ornamental Brackets
    c.save();
    roundRect(c, 36, 36, W - 72, H - 72, 8);
    c.lineWidth = 2.5;
    c.strokeStyle = '#3A3428';
    c.stroke();

    roundRect(c, 44, 44, W - 88, H - 88, 6);
    c.lineWidth = 1.0;
    c.strokeStyle = '#5A4E3D';
    c.stroke();

    const drawCornerFlourish = (cx, cy, dirX, dirY) => {
      c.beginPath();
      c.moveTo(cx, cy + dirY * 26);
      c.lineTo(cx, cy);
      c.lineTo(cx + dirX * 26, cy);
      c.lineWidth = 2.0;
      c.strokeStyle = '#3A3428';
      c.stroke();

      c.save();
      c.translate(cx + dirX * 10, cy + dirY * 10);
      c.rotate(Math.PI / 4);
      c.fillStyle = '#3A3428';
      c.fillRect(-3, -3, 6, 6);
      c.restore();
    };

    drawCornerFlourish(44, 44, 1, 1);
    drawCornerFlourish(W - 44, 44, -1, 1);
    drawCornerFlourish(44, H - 44, 1, -1);
    drawCornerFlourish(W - 44, H - 44, -1, -1);
    c.restore();

    // 3. Header & Minimalist Brain/Psychology Line-Art Icon
    const iconY = 110;
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    c.font = '700 18px "Playfair Display", Georgia, serif';
    c.fillStyle = '#6B5E4A';
    c.letterSpacing = '5px';
    c.fillText('THE INTUITION TEST', W / 2, iconY - 48);

    this.drawMinimalistBrain(c, W / 2, iconY);

    c.beginPath();
    c.moveTo(200, iconY + 54);
    c.lineTo(460, iconY + 54);
    c.moveTo(620, iconY + 54);
    c.lineTo(880, iconY + 54);
    c.lineWidth = 1.2;
    c.strokeStyle = '#6B5E4A';
    c.stroke();

    c.font = '700 18px "Playfair Display", Georgia, serif';
    c.fillStyle = '#6B5E4A';
    c.fillText('✦', W / 2, iconY + 54);
    c.restore();

    // 4. Question Text in Upper Third
    const questionText = cfg.question || cfg.title?.replace(/#shorts/i, '').trim() || 'Which eye is the blue eye?';
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'top';
    c.fillStyle = '#2C2A29';
    c.font = '800 54px "Playfair Display", Georgia, serif';

    const lines = this.wrapText(c, questionText, 860);
    const startY = lines.length > 1 ? 245 : 270;
    lines.forEach((line, idx) => {
      c.fillText(line, W / 2, startY + idx * 68);
    });

    const subY = startY + lines.length * 68 + 18;
    c.font = '600 22px "Playfair Display", Georgia, serif';
    c.fillStyle = '#7A6C56';
    const subText = cfg.sub_text || 'TRUST YOUR FIRST INSTINCT • DECIDE NOW';
    c.fillText(subText, W / 2, subY);
    c.restore();

    // 5. Dynamic Dual-State Image Grid Compositing (The Options Stack)
    const options = cfg.options || [
      { label: 'A', text: 'Option A', variant: 'amber' },
      { label: 'B', text: 'Option B', variant: 'blue' },
      { label: 'C', text: 'Option C', variant: 'emerald' }
    ];

    const cardW = 880;
    const cardH = 325;
    const cardX = (W - cardW) / 2;
    const cardYs = [490, 850, 1210];

    options.forEach((opt, idx) => {
      const cardY = cardYs[idx];
      const isWinner = (idx === correctIdx);
      const optRevealed = isReveal && isWinner;

      c.save();

      if (isReveal && !isWinner) {
        c.globalAlpha = 1.0 - 0.48 * revProgress;
      }

      if (optRevealed) {
        c.shadowColor = 'rgba(46, 125, 50, 0.75)';
        c.shadowBlur = 36;
        c.shadowOffsetY = 6;
      } else {
        c.shadowColor = 'rgba(44, 42, 41, 0.16)';
        c.shadowBlur = 24;
        c.shadowOffsetY = 10;
      }

      roundRect(c, cardX, cardY, cardW, cardH, 22);
      c.fillStyle = '#FFFFFF';
      c.fill();

      if (optRevealed) {
        c.lineWidth = 8.0;
        c.strokeStyle = '#2E7D32';
      } else {
        c.lineWidth = 2.0;
        c.strokeStyle = '#2C2A29';
      }
      c.stroke();
      c.restore();

      // Artwork Region Clipped inside Card
      c.save();
      roundRect(c, cardX + 3, cardY + 3, cardW - 6, cardH - 6, 20);
      c.clip();

      const artX = cardX + 160;
      const artY = cardY + 12;
      const artW = cardW - 220;
      const artH = cardH - 24;

      const imgKey = opt.image_path || opt.image;
      const loadedImg = this.loadedImages?.[imgKey];
      if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
        this.drawImageCover(c, loadedImg, artX, artY, artW, artH, 14);
      } else {
        const optType = cfg.options_type || (cfg.question?.toLowerCase().includes('door') ? 'doors'
          : cfg.question?.toLowerCase().includes('cup') ? 'cups'
          : cfg.question?.toLowerCase().includes('safe') || cfg.question?.toLowerCase().includes('chest') ? 'chests'
          : cfg.question?.toLowerCase().includes('tarot') || cfg.question?.toLowerCase().includes('symbol') ? 'tarot'
          : 'eyes');

        this.drawProceduralOption(c, artX, artY, artW, artH, optType, idx, opt, isReveal, isWinner);
      }
      c.restore();

      // Circular Letter Badge (A, B, C)
      const badgeX = cardX + 85;
      const badgeY = cardY + cardH / 2;
      c.save();
      c.beginPath();
      c.arc(badgeX, badgeY, 34, 0, Math.PI * 2);
      c.fillStyle = '#F3EBD7';
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = '#2C2A29';
      c.stroke();

      c.font = '700 32px "Playfair Display", Georgia, serif';
      c.fillStyle = '#2C2A29';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(opt.label || String.fromCharCode(65 + idx), badgeX, badgeY + 1);
      c.restore();

      // Animated Emerald Checkmark Overlay on Winning Card
      if (optRevealed) {
        const checkX = cardX + cardW - 85;
        const checkY = cardY + cardH / 2;
        const bounce = easeOutBack(revProgress);

        c.save();
        c.translate(checkX, checkY);
        c.scale(bounce, bounce);

        c.beginPath();
        c.arc(0, 0, 36, 0, Math.PI * 2);
        c.fillStyle = '#2E7D32';
        c.shadowColor = 'rgba(46, 125, 50, 0.6)';
        c.shadowBlur = 18;
        c.fill();

        c.beginPath();
        c.moveTo(-14, 0);
        c.lineTo(-4, 10);
        c.lineTo(14, -10);
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = '#FFFFFF';
        c.stroke();
        c.restore();

        c.save();
        c.font = '800 24px "Inter", sans-serif';
        c.fillStyle = '#2E7D32';
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillText('CORRECT', checkX - 48, checkY);
        c.restore();
      }
    });

    // 6. Suspense Progress Gauge / Viral CTA Banner
    const barY = 1600;
    if (!isReveal) {
      const prog = Math.min(1.0, t / 3.8);
      const trackX = 100, trackW = 880, trackH = 8;

      c.save();
      c.font = '700 24px "Playfair Display", Georgia, serif';
      c.fillStyle = '#5A4E3D';
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      const promptText = (t < 1.5)
        ? 'TRUST YOUR FIRST INSTINCT'
        : (t < 2.8)
          ? 'LOCK IN YOUR ANSWER...'
          : `REVEALING IN ${Math.max(1, Math.ceil(3.8 - t))}...`;
      c.fillText(promptText, W / 2, barY - 14);

      roundRect(c, trackX, barY, trackW, trackH, 4);
      c.fillStyle = '#D5C8A3';
      c.fill();

      if (prog > 0) {
        roundRect(c, trackX, barY, trackW * prog, trackH, 4);
        c.fillStyle = '#2C2A29';
        c.fill();

        c.save();
        c.translate(trackX + trackW * prog, barY + trackH / 2);
        c.rotate(Math.PI / 4);
        c.fillStyle = '#2C2A29';
        c.fillRect(-6, -6, 12, 12);
        c.restore();
      }
      c.restore();
    } else {
      const ctaY = 1565;
      const pop = easeOutBack(revProgress);
      c.save();
      c.translate(W / 2, ctaY + 45);
      c.scale(pop, pop);
      c.translate(-W / 2, -(ctaY + 45));

      roundRect(c, 100, ctaY, 880, 92, 22);
      c.fillStyle = '#2C2A29';
      c.fill();
      c.lineWidth = 2.0;
      c.strokeStyle = '#D5C8A3';
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '800 30px "Playfair Display", Georgia, serif';
      c.fillStyle = '#FFFFFF';
      c.fillText('DID YOUR INTUITION GET IT RIGHT? 👇', W / 2, ctaY + 34);

      c.font = '600 20px "Inter", sans-serif';
      c.fillStyle = '#4ADE80';
      c.fillText('COMMENT YOUR ANSWER • 91.8% FAILED', W / 2, ctaY + 68);
      c.restore();
    }
  }

  drawProceduralOption(c, x, y, w, h, type, idx, opt, isReveal, isWinner) {
    const cx = x + w / 2;
    const cy = y + h / 2;

    if (type === 'eyes') {
      this.drawProceduralEye(c, cx, cy, idx, opt, isReveal, isWinner);
    } else if (type === 'doors') {
      this.drawProceduralDoor(c, cx, cy, idx, opt, isReveal, isWinner);
    } else if (type === 'cups') {
      this.drawProceduralCup(c, cx, cy, idx, opt, isReveal, isWinner);
    } else if (type === 'chests') {
      this.drawProceduralChest(c, cx, cy, idx, opt, isReveal, isWinner);
    } else {
      this.drawProceduralTarot(c, cx, cy, idx, opt, isReveal, isWinner);
    }
  }

  step(frameIndex) {
    const t = frameIndex / 60;
    if (this.isIntuitionTest) {
      this.renderIntuitionTest(t);
      return {
        frameIndex,
        activeCount: 0,
        collisionsCount: 0,
        matchState: t >= (this.config.duration || 5.0) ? 'FINISHED' : 'RUNNING',
        imageBase64: this.out.toDataURL('image/jpeg', 0.92)
      };
    }

    this.update(t);
    this.composer.render();
    this.drawOverlay(t);
    this.outCtx.drawImage(this.renderer.domElement, 0, 0);
    this.outCtx.drawImage(this.overlay, 0, 0);
    return {
      frameIndex,
      activeCount: 0,
      collisionsCount: 0,
      matchState: t >= this.timeline.duration ? 'FINISHED' : 'RUNNING',
      imageBase64: this.out.toDataURL('image/jpeg', 0.92)
    };
  }
}

window.initQuizEngine = async function (config) {
  const engine = new QuizEngine();
  await engine.init(config);
  window.__ENGINE__ = engine;
  window.stepSimulationFrame = (f) => engine.step(f);
  return true;
};
