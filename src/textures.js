// Procedural canvas textures (facades, foliage, signs) and loaded CC0 photo textures.
import * as THREE from 'three';

export const texLoader = new THREE.TextureLoader();
let maxAniso = 4;
export function setAniso(n) { maxAniso = n; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}

const cache = new Map();
export function photo(name, { srgb = true } = {}) {
  const key = 'p:' + name;
  if (cache.has(key)) return cache.get(key);
  const t = texLoader.load(`assets/textures/${name}.jpg`);
  t.name = name;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  cache.set(key, t);
  return t;
}

function shade(hex, k) {
  const c = new THREE.Color(hex);
  if (k > 0) c.lerp(new THREE.Color(1, 1, 1), k); else c.multiplyScalar(1 + k);
  return '#' + c.getHexString();
}

// Simple value noise for speckle
function speckle(g, w, h, amount, alpha) {
  const img = g.getImageData(0, 0, w, h); const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n; if (alpha) d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

// A single lit back wall behind all the serving hatches. Keep the small
// props in the texture so they still read across the lawn at mobile LOD.
export function counterTexture() {
  const c = canvas(1024, 384), g = c.getContext('2d');
  function rect(x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); }
  rect(0, 0, 1024, 384, '#2a1d19');
  for (let y = 30; y < 384; y += 32) {
    for (let x = -(y % 64); x < 1024; x += 64) rect(x, y, 62, 30, '#654534');
  }
  const colors = ['#af3730', '#258d85', '#d99039', '#908038', '#f2e0ad'];
  for (const x0 of [24, 684]) {
    for (let row = 0; row < 3; row++) {
      const base = 134 + row * 94;
      rect(x0 - 4, base - 70, 328, 82, '#281e1d');
      rect(x0 - 12, base, 344, 10, '#b87e4d');
      for (let i = 0; i < 12; i++) {
        const x = x0 + 8 + 26 * i, h = 31 + ((i * 3 + row * 2) % 5) * 6;
        rect(x + 6, base - h - 7, 9, 8, '#c6a078');
        rect(x, base - h, 20, h, colors[(Math.floor(i / 3) + row + x0) % 5]);
        rect(x, base - h * 0.68, 20, 13, '#ffe4b6');
        rect(x + 3, base - h + 3, 4, h - 7, '#ffffff4a');
        rect(x + 15, base - h, 5, h, '#00000044');
      }
    }
  }
  rect(363, 48, 298, 237, '#ce945d');
  rect(369, 54, 286, 225, '#162929');
  g.textAlign = 'center'; g.fillStyle = '#f6cc8e'; g.font = 'bold 30px Georgia,serif';
  g.fillText('FRESH BREWS', 512, 101);
  rect(406, 119, 212, 2, '#d7ba82');
  g.fillStyle = '#faf4d7'; g.font = 'bold 25px Arial,sans-serif';
  ['CHAI   /   COFFEE', 'MAGGI', 'SAMOSA'].forEach((item, i) => g.fillText(item, 512, 158 + i * 44));
  for (const x of [178, 846]) {
    const glow = g.createRadialGradient(x, 49, 0, x, 49, 218);
    glow.addColorStop(0, '#fff5c9e0'); glow.addColorStop(0.24, '#ffb04b66'); glow.addColorStop(1, '#ff910000');
    rect(x - 220, 0, 440, 280, glow);
    rect(x - 3, 0, 6, 29, '#151312');
    rect(x - 39, 38, 78, 12, '#ffefb8');
    rect(x - 48, 26, 96, 15, '#29231f');
  }
  const shadow = g.createLinearGradient(0, 0, 0, 384);
  shadow.addColorStop(0, '#00000099'); shadow.addColorStop(0.25, '#00000000');
  shadow.addColorStop(1, '#130e1188'); rect(0, 0, 1024, 384, shadow);
  return toTex(c, { repeat: false });
}

// One bay x one floor of a facade. Styles echo the real buildings (see reference notes).
export function facadeTexture(wall, trim, opts = {}) {
  const { win = true, style = 'band', glass = '#2c3b45' } = opts;
  const key = `f:${wall}:${trim}:${win}:${style}:${glass}`;
  if (cache.has(key)) return cache.get(key);
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  // weathering gradient
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.10)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // floor slab band
  g.fillStyle = trim; g.fillRect(0, H - 26, W, 26);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, H - 28, W, 3);
  if (style === 'fins') { // vertical fins (Enright, Library)
    for (let x = 0; x < W; x += 64) { g.fillStyle = shade(wall, -0.12); g.fillRect(x, 0, 12, H - 26); g.fillStyle = shade(wall, 0.12); g.fillRect(x + 12, 0, 3, H - 26); }
  }
  if (win) {
    const wx = style === 'wide' ? 22 : 62, ww = style === 'wide' ? W - 44 : 132, wy = 58, wh = 120;
    g.fillStyle = shade(trim, 0.1); g.fillRect(wx - 8, wy - 8, ww + 16, wh + 18);
    g.fillStyle = glass; g.fillRect(wx, wy, ww, wh);
    // (reflections, recess and the room behind the glass come from the facade shader)
    // mullions
    g.fillStyle = shade(trim, 0.25);
    const n = style === 'wide' ? 4 : 2;
    for (let i = 1; i < n; i++) g.fillRect(wx + (ww * i) / n - 2, wy, 4, wh);
    g.fillRect(wx, wy + wh * 0.38, ww, 4);
    // sill shadow
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(wx - 8, wy + wh + 10, ww + 16, 5);
    // (sunshades are real geometry now: facade.js)
  }
  speckle(g, W, H, 14);
  const t = toTex(c); cache.set(key, t); return t;
}

// Night version: windows lit at random
export function facadeEmissive(win) {
  const key = 'fe:' + win;
  if (cache.has(key)) return cache.get(key);
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (win) { g.fillStyle = '#ffcf8a'; g.fillRect(62, 58, 132, 120); }
  const t = toTex(c); cache.set(key, t); return t;
}

// Leaf cluster with alpha, used on tree canopy cards
export function leafTexture(hue = 0) {
  const key = 'leaf:' + hue;
  if (cache.has(key)) return cache.get(key);
  const W = 256, c = canvas(W, W), g = c.getContext('2d');
  g.clearRect(0, 0, W, W);
  const base = [[52, 92, 34], [70, 112, 40], [40, 74, 30], [88, 128, 52], [60, 100, 30]];
  for (let i = 0; i < 520; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.6) * W * 0.46;
    const x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r;
    const [cr, cg, cb] = base[(Math.random() * base.length) | 0];
    const k = 0.75 + Math.random() * 0.5 + hue * 0.1;
    g.fillStyle = `rgb(${cr * k | 0},${cg * k | 0},${cb * k | 0})`;
    g.save(); g.translate(x, y); g.rotate(Math.random() * Math.PI);
    g.beginPath(); g.ellipse(0, 0, 9 + Math.random() * 7, 4 + Math.random() * 3, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const t = toTex(c, { repeat: false }); cache.set(key, t); return t;
}

// Sparse leaf clusters used only for canopy SHADOWS: the gaps let sunflecks through, so the
// ground under trees gets dappled light (the look of the campus avenues in the clips).
export function dappleTexture() {
  if (cache.has('dapple')) return cache.get('dapple');
  const W = 256, c = canvas(W, W), g = c.getContext('2d');
  g.clearRect(0, 0, W, W); g.fillStyle = '#000';
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.7) * W * 0.42;
    const x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r, s = 10 + Math.random() * 16;
    for (let k = 0; k < 9; k++) {
      g.save(); g.translate(x + (Math.random() - 0.5) * s * 1.6, y + (Math.random() - 0.5) * s * 1.6); g.rotate(Math.random() * Math.PI);
      g.beginPath(); g.ellipse(0, 0, s * (0.35 + Math.random() * 0.3), s * (0.2 + Math.random() * 0.15), 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  const t = toTex(c, { repeat: false, srgb: false }); cache.set('dapple', t); return t;
}

export function frondTexture() {
  if (cache.has('frond')) return cache.get('frond');
  const W = 128, H = 512, c = canvas(W, H), g = c.getContext('2d');
  g.strokeStyle = '#5d6b33'; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 0); g.stroke();
  for (let y = 10; y < H - 10; y += 7) {
    const len = Math.sin((y / H) * Math.PI) * (W / 2 - 4);
    const k = 0.8 + Math.random() * 0.4;
    g.strokeStyle = `rgb(${62 * k | 0},${104 * k | 0},${38 * k | 0})`; g.lineWidth = 4;
    g.beginPath(); g.moveTo(W / 2, y); g.lineTo(W / 2 - len, y - 24); g.stroke();
    g.beginPath(); g.moveTo(W / 2, y); g.lineTo(W / 2 + len, y - 24); g.stroke();
  }
  const t = toTex(c, { repeat: false }); cache.set('frond', t); return t;
}

export function barkTexture() {
  if (cache.has('bark')) return cache.get('bark');
  const W = 128, c = canvas(W, W * 2), g = c.getContext('2d');
  g.fillStyle = '#5b4a3b'; g.fillRect(0, 0, W, W * 2);
  for (let i = 0; i < 90; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(30,22,16,.35)' : 'rgba(140,120,100,.25)'; g.fillRect(Math.random() * W, Math.random() * W * 2, 2 + Math.random() * 4, 20 + Math.random() * 60); }
  const t = toTex(c); cache.set('bark', t); return t;
}

// Black and white kerb stripes
export function kerbTexture() {
  if (cache.has('kerb')) return cache.get('kerb');
  const c = canvas(128, 32), g = c.getContext('2d');
  g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#1d1d1f'; g.fillRect(64, 0, 64, 32);
  speckle(g, 128, 32, 18);
  const t = toTex(c); cache.set('kerb', t); return t;
}

// Text sign. Returns {texture, aspect}
export function signTexture(lines, { bg = '#ffffff', fg = '#1b3f8f', font = '800 64px "Segoe UI",Arial', w = 1024, h = 256, border = null, align = 'center' } = {}) {
  const key = 's:' + JSON.stringify([lines, bg, fg, font, w, h, border, align]);
  if (cache.has(key)) return cache.get(key);
  const c = canvas(w, h), g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); }
  g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = align;
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((ln, i) => {
    const f = typeof ln === 'object' ? ln.font : font; const s = typeof ln === 'object' ? ln.text : ln;
    g.font = f; g.fillStyle = (typeof ln === 'object' && ln.color) || fg;
    g.fillText(s, align === 'center' ? w / 2 : 30, (h * (i + 0.5)) / L.length, w - 40);
  });
  const t = toTex(c, { repeat: false }); t.generateMipmaps = true;
  const out = { texture: t, aspect: w / h }; cache.set(key, out); return out;
}

// Soft round blob (for shadows / glow)
export function blobTexture(color = '0,0,0') {
  const key = 'blob:' + color;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = toTex(c, { repeat: false, srgb: false }); cache.set(key, t); return t;
}

// Large soft variation map to break up ground tiling
export function macroNoise() {
  if (cache.has('macro')) return cache.get('macro');
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 400; i++) {
    const r = 6 + Math.random() * 40, x = Math.random() * S, y = Math.random() * S;
    const v = (Math.random() * 120 + 70) | 0;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},0.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.save(); g.translate(dx, dy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  }
  const t = toTex(c, { srgb: false }); cache.set('macro', t); return t;
}
