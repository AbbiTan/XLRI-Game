// Shrubs, hedges, bougainvillea, marigold beds, potted plants and leaf litter.
// Everything is built from leaf cards on a shaped volume (like the trees), with
// procedurally painted textures, so there is nothing to download:
//  - foliage / flower clumps are painted on a canvas once at load
//  - a dark core inside each bush hides the gaps between cards
//  - shading normals come from the bush's overall shape (reads as one soft mass)
//  - inner cards are darkened (baked occlusion); same wind + translucency as the trees
//  - instances are split into spatial cells so the GPU skips what's off-screen or far
import * as THREE from 'three';
import { windify } from './trees.js';

// ---------- painted textures ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

function leafShape(g, x, y, len, wid, ang, fill, rib) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(wid, -len * 0.2, wid * 0.9, -len * 0.75, 0, -len);
  g.bezierCurveTo(-wid * 0.9, -len * 0.75, -wid, -len * 0.2, 0, 0);
  g.fillStyle = fill; g.fill();
  if (rib) { g.strokeStyle = rib; g.lineWidth = Math.max(0.8, wid * 0.14); g.beginPath(); g.moveTo(0, -len * 0.04); g.lineTo(0, -len * 0.88); g.stroke(); }
  g.restore();
}

// left half: dense small-leaved foliage clump; right half: flowers (variant); bottom-left: solid core patch
function paintAtlas(flower) {
  const S = 512, [c, g] = canvas(S * 2, S), r = rng(flower === 'bract' ? 11 : flower === 'marigold' ? 23 : 5);
  const clump = (ox, n, palette, sz) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.36, t = i / n;
      const x = ox + S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d;
      const len = sz * (0.75 + r() * 0.5), wid = len * (0.34 + r() * 0.12);
      const [h, s, l] = palette(r, t);
      const grad = g.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
      grad.addColorStop(0, hsl(h, s, l * 0.8)); grad.addColorStop(1, hsl(h + 4, s, Math.min(80, l * 1.25)));
      leafShape(g, x, y, len, wid, a + Math.PI / 2 + (r() - 0.5) * 1.2, grad, hsl(h, s * 0.7, l * 1.35, 0.55));
    }
  };
  // foliage: back leaves darker, front leaves lighter and glossier
  const green = (r, t) => [88 + r() * 26, 32 + r() * 22, 14 + t * 20 + r() * 8];
  clump(0, 420, green, 46);
  if (flower === 'bract') { // bougainvillea: a few leaves, then masses of magenta bracts in threes
    clump(S, 70, (r, t) => [95 + r() * 15, 38, 16 + t * 14], 60);
    for (let i = 0; i < 95; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.37, x = S + S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d;
      const h = 318 + r() * 16, l = 40 + r() * 22, s0 = 34 + r() * 16;
      for (let k = 0; k < 3; k++) {
        const b = r() * 0.4 + (k * Math.PI * 2) / 3;
        const grad = g.createRadialGradient(x, y, 1, x, y, s0); grad.addColorStop(0, hsl(h, 70, l * 0.75)); grad.addColorStop(1, hsl(h + 6, 78, l * 1.18));
        leafShape(g, x, y, s0, s0 * 0.62, b, grad, hsl(h, 60, l * 0.7, 0.35));
      }
      g.fillStyle = hsl(55, 40, 85); g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill();
    }
  } else if (flower === 'marigold') { // ruffled orange / yellow pompoms over feathery leaves
    clump(S, 160, (r, t) => [100 + r() * 12, 40, 14 + t * 16], 34);
    for (let i = 0; i < 38; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.36, x = S + S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d;
      const R = 20 + r() * 14, h = r() < 0.65 ? 28 + r() * 8 : 42 + r() * 6;
      for (let ring = 3; ring >= 0; ring--) {
        const rr = R * (0.35 + ring * 0.22);
        for (let k = 0; k < 14; k++) {
          const b = (k / 14) * Math.PI * 2 + ring;
          g.fillStyle = hsl(h, 92, 38 + (3 - ring) * 7 + r() * 8);
          g.beginPath(); g.ellipse(x + Math.cos(b) * rr * 0.55, y + Math.sin(b) * rr * 0.55, rr * 0.42, rr * 0.3, b, 0, 7); g.fill();
        }
      }
    }
  } else { // ixora-like red clusters on the "flower" half for mixed shrubs
    clump(S, 260, green, 48);
    for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.33, x = S + S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d;
      for (let k = 0; k < 26; k++) { const b = r() * 7, q = Math.sqrt(r()) * 22; g.fillStyle = hsl(356 + r() * 10, 78, 40 + r() * 14); g.beginPath(); g.arc(x + Math.cos(b) * q, y + Math.sin(b) * q, 4 + r() * 2, 0, 7); g.fill(); }
    }
  }
  g.fillStyle = '#26401d'; g.fillRect(0, S - 48, 48, 48); // solid core patch
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const CORE_UV = [24 / 1024, 24 / 512];

// fallen leaves: one patch of ~70 dry leaves on transparent ground
function paintLitter() {
  const S = 512, [c, g] = canvas(S, S), r = rng(97);
  for (let i = 0; i < 90; i++) {
    const x = S * (0.08 + r() * 0.84), y = S * (0.08 + r() * 0.84), len = 18 + r() * 16;
    const dry = r(), h = dry < 0.7 ? 28 + r() * 18 : 70 + r() * 20, s = 35 + r() * 30, l = 28 + r() * 26;
    leafShape(g, x, y, len, len * 0.36, r() * 7, hsl(h, s, l, 0.95), hsl(h, s, l * 0.7, 0.8));
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- leaf-card volumes ----------
const _v = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(1, 0, 0);

class GeoBuilder {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; }
  card(c, cn, sn, s, rot, half, ao) { // centre, card normal, shading normal, size, spin, atlas half (0 leaves / 1 flowers), occlusion
    _t1.crossVectors(cn, Math.abs(cn.y) < 0.9 ? _up : _x).normalize(); _t2.crossVectors(cn, _t1);
    const cr = Math.cos(rot), sr = Math.sin(rot), b = this.P.length / 3;
    const u0 = half * 0.5;
    for (const [a, bb, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      const px = a * cr - bb * sr, py = a * sr + bb * cr;
      _v.copy(c).addScaledVector(_t1, px * s * 0.5).addScaledVector(_t2, py * s * 0.5);
      this.P.push(_v.x, _v.y, _v.z); this.N.push(sn.x, sn.y, sn.z); this.U.push(u0 + u * 0.5, v);
      this.C.push(ao, ao, ao * 0.97);
    }
    this.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  core(geo, shade) { // solid inner mass, sampling the opaque patch of the atlas
    const g = geo.index ? geo.toNonIndexed() : geo; const p = g.attributes.position.array, n = g.attributes.normal.array, b = this.P.length / 3;
    for (let i = 0; i < p.length / 3; i++) { this.P.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); this.N.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); this.U.push(CORE_UV[0], CORE_UV[1]); this.C.push(shade, shade, shade); this.I.push(b + i); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// a bush made of a few overlapping lumps; flowers = share of cards using the flower half
function bushGeo(seed, { rx = 0.6, ry = 0.55, lumps = 3, cards = 150, size = 0.36, flowers = 0 }) {
  const r = rng(seed), B = new GeoBuilder(), L = [];
  for (let i = 0; i < lumps; i++) {
    const a = r() * Math.PI * 2, d = i === 0 ? 0 : rx * (0.3 + r() * 0.35);
    const s = i === 0 ? 1 : 0.55 + r() * 0.3;
    L.push({ c: new THREE.Vector3(Math.cos(a) * d, ry * (0.9 + r() * 0.25) * (i ? 0.85 : 1), Math.sin(a) * d), r: new THREE.Vector3(rx * s, ry * s, rx * s * (0.85 + r() * 0.2)) });
  }
  const wsum = L.reduce((s, l) => s + l.r.x * l.r.y, 0);
  for (let i = 0; i < cards; i++) {
    let w = r() * wsum, l = L[0]; for (const k of L) { w -= k.r.x * k.r.y; if (w <= 0) { l = k; break; } }
    let dx, dy, dz; do { dx = r() * 2 - 1; dy = r() * 2 - 1; dz = r() * 2 - 1; } while (dx * dx + dy * dy + dz * dz > 1 || dy < -0.55);
    const len = Math.hypot(dx, dy, dz) || 1; dx /= len; dy /= len; dz /= len;
    const depth = 1 - Math.pow(r(), 2.2) * 0.38;
    const c = new THREE.Vector3(l.c.x + dx * l.r.x * depth, Math.max(0.06, l.c.y + dy * l.r.y * depth), l.c.z + dz * l.r.z * depth);
    const sn = _n.set(dx / l.r.x, dy / l.r.y + 0.25, dz / l.r.z).normalize().clone();
    const cn = sn.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.3)).normalize();
    const ao = (0.42 + 0.58 * THREE.MathUtils.smoothstep(depth, 0.62, 1.0)) * (0.72 + 0.28 * THREE.MathUtils.clamp(c.y / (ry * 2), 0, 1)) * (0.9 + r() * 0.2);
    const fl = r() < flowers && dy > -0.2;
    B.card(c, cn, sn, size * (0.8 + r() * 0.45) * (fl ? 0.9 : 1), r() * 6.28, fl ? 1 : 0, fl ? Math.min(1, ao * 1.15 + 0.1) : ao);
  }
  const core = new THREE.IcosahedronGeometry(1, 1);
  for (const l of L) { const g = core.clone(); g.scale(l.r.x * 0.72, l.r.y * 0.7, l.r.z * 0.72); g.translate(l.c.x, l.c.y, l.c.z); B.core(g, 0.32); }
  return B.geometry();
}

// clipped hedge block (length along x), rounded edges; ends overlap the next block
function hedgeGeo(seed, { len = 2.5, h = 0.95, w = 0.8, cards = 260, size = 0.34, flowers = 0 }) {
  const r = rng(seed), B = new GeoBuilder(), hx = len / 2, hy = h / 2, hz = w / 2;
  const faces = [['top', 2 * hx * 2 * hz], ['+z', 2 * hx * 2 * hy], ['-z', 2 * hx * 2 * hy], ['+x', 2 * hz * 2 * hy * 0.5], ['-x', 2 * hz * 2 * hy * 0.5]];
  const tot = faces.reduce((s, f) => s + f[1], 0);
  for (let i = 0; i < cards; i++) {
    let w0 = r() * tot, f = faces[0][0]; for (const [n, a] of faces) { w0 -= a; if (w0 <= 0) { f = n; break; } }
    let x = (r() * 2 - 1) * hx, y = (r() * 2 - 1) * hy, z = (r() * 2 - 1) * hz;
    const inset = Math.pow(r(), 2) * 0.16 - 0.03;
    if (f === 'top') y = hy - inset; else if (f === '+z') z = hz - inset; else if (f === '-z') z = -hz + inset; else if (f === '+x') x = hx - inset; else x = -hx + inset;
    // rounded block: shading normal from a superellipsoid through the point
    const qx = x / hx, qy = y / hy, qz = z / hz;
    const sn = new THREE.Vector3(Math.sign(qx) * qx ** 4 * 0.6 / hx, Math.sign(qy) * qy ** 4 / hy + 0.15, Math.sign(qz) * qz ** 4 / hz).normalize();
    const cn = sn.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.2)).normalize();
    const ao = (0.5 + 0.5 * THREE.MathUtils.clamp(1 - inset / 0.13, 0, 1)) * (0.62 + 0.38 * THREE.MathUtils.clamp((y + hy) / h, 0, 1)) * (0.9 + r() * 0.2);
    const fl = r() < flowers && f !== '-x' && f !== '+x';
    B.card(new THREE.Vector3(x, y + hy, z), cn, sn, size * (0.8 + r() * 0.45), r() * 6.28, fl ? 1 : 0, ao);
  }
  const core = new THREE.BoxGeometry(len * 0.97, h * 0.86, w * 0.78); core.translate(0, hy * 0.9, 0); B.core(core, 0.3);
  return B.geometry();
}

// ---------- instanced, cell-culled sets ----------
class Scatter {
  constructor(parent, geo, mat, depth, { cell = 36, far = 110, shadow = true } = {}) {
    Object.assign(this, { parent, geo, mat, depth, cell, far, shadow }); this.items = new Map(); this.meshes = [];
  }
  add(m, color) {
    const e = m.elements, k = `${Math.floor(e[12] / this.cell)},${Math.floor(e[14] / this.cell)}`;
    if (!this.items.has(k)) this.items.set(k, []);
    this.items.get(k).push([m.clone(), color]);
  }
  build() {
    for (const list of this.items.values()) {
      const im = new THREE.InstancedMesh(this.geo, this.mat, list.length);
      list.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c); });
      im.castShadow = this.shadow; im.receiveShadow = true; if (this.depth) im.customDepthMaterial = this.depth;
      im.computeBoundingSphere(); this.parent.add(im); this.meshes.push(im);
    }
    this.count = [...this.items.values()].reduce((s, l) => s + l.length, 0);
  }
  update(cam) { for (const m of this.meshes) m.visible = m.boundingSphere.center.distanceTo(cam) - m.boundingSphere.radius < this.far; }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export class Flora {
  constructor(scene, quality) {
    this.q = quality; this.group = new THREE.Group(); this.group.name = 'flora'; scene.add(this.group);
    this.r = rng(4242); this.sets = {}; this.acc = 1;
    const far = quality.treeMid ? Math.max(70, quality.treeMid * 0.75) : 90;
    const atlases = { leaf: paintAtlas('ixora'), bract: paintAtlas('bract'), marigold: paintAtlas('marigold') };
    const mat = (map) => windify(new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.78, alphaToCoverage: true }), true, true);
    const dmat = (map) => windify(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide }), false, false);
    const M = {}; for (const k in atlases) M[k] = [mat(atlases[k]), dmat(atlases[k])];
    const set = (name, geo, k, o) => { this.sets[name] = new Scatter(this.group, geo, M[k][0], M[k][1], { far, ...o }); };
    set('hedge', hedgeGeo(3, {}), 'leaf');
    set('hedgeF', hedgeGeo(5, { flowers: 0.12 }), 'leaf');
    set('bush', bushGeo(7, {}), 'leaf');
    set('bush2', bushGeo(13, { rx: 0.7, ry: 0.5, lumps: 4, cards: 170, flowers: 0.18 }), 'leaf');
    set('bouga', bushGeo(17, { rx: 1.3, ry: 1.15, lumps: 5, cards: 420, size: 0.55, flowers: 0.55 }), 'bract');
    set('mari', hedgeGeo(19, { len: 2.6, h: 0.34, w: 1.0, cards: 240, size: 0.26, flowers: 0.62 }), 'marigold');
    // litter: flat patches, no shadows
    const lt = new THREE.MeshStandardMaterial({ map: paintLitter(), alphaTest: 0.5, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const lg = new THREE.PlaneGeometry(1.6, 1.6); lg.rotateX(-Math.PI / 2); lg.translate(0, 0.075, 0);
    this.sets.litter = new Scatter(this.group, lg, lt, null, { far: Math.min(far, 70), shadow: false });
    // soil for beds + terracotta pots
    this.soil = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 });
    this.brick = new THREE.MeshStandardMaterial({ color: 0xb8b2a6, roughness: 0.9 });
  }

  place(name, x, z, { rotY = 0, s = 1, sy = s, y = 0, tint = null } = {}) {
    const S = this.sets[name], r = this.r;
    _q.setFromAxisAngle(_up, rotY); _p.set(x, y, z); _s.set(s, sy, s); _m.compose(_p, _q, _s);
    const c = tint ? tint.clone() : new THREE.Color().setHSL(0, 0, 1).offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * 0.12);
    S.add(_m, c);
  }
  bush(x, z, s = 1, kind = null) { const r = this.r; this.place(kind || (r() < 0.6 ? 'bush' : 'bush2'), x, z, { rotY: r() * 6.28, s: s * (0.85 + r() * 0.3), sy: s * (0.8 + r() * 0.35) }); }
  bouga(x, z, s = 1) { const r = this.r; this.place('bouga', x, z, { rotY: r() * 6.28, s: s * (0.8 + r() * 0.35), sy: s * (0.85 + r() * 0.4) }); }
  litter(x, z, s = 1) { const r = this.r; this.place('litter', x, z, { rotY: r() * 6.28, s: s * (0.6 + r() * 0.7), tint: new THREE.Color().setHSL(0, 0, 0.85 + r() * 0.3) }); }

  // hedge along a polyline (world xz), in blocks; returns the runs actually planted
  hedge(xz, ok, { flowersEvery = 0 } = {}) {
    const runs = []; let run = null; const step = 2.3;
    for (let s = 0; s < xz.length - 1; s++) {
      const [ax, az] = xz[s], [bx, bz] = xz[s + 1], L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(-(bz - az), bx - ax);
      for (let d = step / 2; d < L; d += step) {
        const x = ax + ((bx - ax) * d) / L, z = az + ((bz - az) * d) / L;
        if (!ok(x, z)) { run = null; continue; }
        const fl = flowersEvery && this.r() < flowersEvery;
        this.place(fl ? 'hedgeF' : 'hedge', x, z, { rotY: rot, s: 1, sy: 0.95 + this.r() * 0.1 });
        if (!run) { run = [[x, z], [x, z]]; runs.push(run); } else run[1] = [x, z];
      }
      run = null;
    }
    return runs;
  }

  // raised marigold bed: soil block + low painted border + flowers
  bed(x, z, rotY, len = 5.2, wid = 1.4) {
    (this.beds ||= []).push({ x, z, rot: rotY, len, wid });
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, wid), this.soil); soil.position.y = 0.09; soil.receiveShadow = true; g.add(soil);
    for (const [sx, sz, lx, lz] of [[0, wid / 2, len + 0.16, 0.08], [0, -wid / 2, len + 0.16, 0.08], [len / 2, 0, 0.08, wid], [-len / 2, 0, 0.08, wid]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.26, lz), this.brick); b.position.set(sx, 0.13, sz); b.castShadow = b.receiveShadow = true; g.add(b);
    }
    this.group.add(g); g.updateMatrixWorld(true);
    const n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i < n; i++) {
      const lx = -len / 2 + (len / n) * (i + 0.5); _v.set(lx, 0, 0).applyMatrix4(g.matrixWorld);
      this.place('mari', _v.x, _v.z, { rotY, s: Math.min(1, (len / n) / 2.6), sy: 1, y: 0.16 });
    }
  }

  build() { for (const s of Object.values(this.sets)) s.build(); this.counts = Object.fromEntries(Object.entries(this.sets).map(([k, s]) => [k, s.count])); }
  update(dt, camPos) {
    this.acc += dt; if (this.acc < 0.3) return; this.acc = 0;
    for (const s of Object.values(this.sets)) s.update(camPos);
  }
}
