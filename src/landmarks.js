// Hand-built landmarks that make the campus recognisable: the Main Gate, the
// XLRI letters at the sign plaza, the Admin clock tower, the Tata and LC2 fronts,
// Bishu's pergola and the Nescafe kiosk. Shapes follow the owner's photos and clips.
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import fontData from '../assets/fonts/xl_font.json';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { W } from './world.js';

// identical materials are shared, so static batching can merge the meshes that use them
const matCache = new Map();
const mat = (color, o = {}) => {
  const key = color + JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v));
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }));
  return matCache.get(key);
};
const CREAM = mat(0xeadcbf, { map: TX.photo('Plaster001_Color') });
const TAN = mat(0xc8a06a, { map: TX.photo('Plaster001_Color') });
const WHITE = mat(0xf2efe8, { roughness: 0.6 });
const GRANITE = mat(0x0c0c0d, { roughness: 0.3, metalness: 0.0, envMapIntensity: 0.6 });
const GREEN_STEEL = mat(0x1f4d33, { roughness: 0.6, metalness: 0.1 });
const GLASS = mat(0x3d4f5c, { roughness: 0.06, metalness: 0.7 });
const counter = TX.counterTexture();
const COUNTER = mat(0xba9982, { map: counter, emissive: 0xffcf9a, emissiveIntensity: 0.67, emissiveMap: counter });
const MARBLE = mat(0xf4f2ee, { roughness: 0.45 });
// entrance doors (Tata, LC2, the hostel) share these, so they add no draw calls of their own
const TEAK = mat(0x5a3520, { map: TX.photo('Wood049_Color'), roughness: 0.5 }), BRASS = mat(0xc09a52, { roughness: 0.35, metalness: 0.7 });

function box(w, h, d, m, x, y, z, parent) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b;
}
function cyl(r, h, m, x, y, z, parent, seg = 16) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; parent.add(c); return c;
}
function plane(w, h, m, x, y, z, parent, ry = 0) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  p.position.set(x, y, z); p.rotation.y = ry; parent.add(p); return p;
}
// signs on the new entrances share one texture: queue them while building, pack them into an atlas after
const SIGNS = [];
function signPlane(w, h, lines, opts, x, y, z, parent, ry = 0, far = false) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), SIGN_MAT); void far;
  p.position.set(x, y, z); p.rotation.y = ry; parent.add(p);
  SIGNS.push({ mesh: p, canvas: TX.signTexture(lines, opts).texture.image });
  return p;
}
const SIGN_MAT = new THREE.MeshStandardMaterial({ roughness: 0.6 });
function packSigns() {
  if (!SIGNS.length) return;
  const W0 = 1024, rows = SIGNS.map((s) => Math.max(8, Math.round((s.canvas.height / s.canvas.width) * W0)));
  const H = rows.reduce((a, b) => a + b + 4, 0), c = document.createElement('canvas'); c.width = W0; c.height = Math.min(8192, H);
  const g = c.getContext('2d'); let y = 0;
  SIGNS.forEach((s, i) => {
    const h = rows[i]; g.drawImage(s.canvas, 0, y, W0, h);
    const uv = s.mesh.geometry.attributes.uv, v0 = 1 - (y + h) / c.height, v1 = 1 - y / c.height;
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) > 0.5 ? v1 : v0);
    uv.needsUpdate = true; y += h + 4;
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; SIGN_MAT.map = t; SIGN_MAT.needsUpdate = true;
  SIGNS.length = 0;
}
// the many small parts of the entrances, stands and desks: their colour moves into the vertices and they share
// one material, which static batching merges campus-wide into a single draw call
const VC = { matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }) };
const cached = new Set();
function flatten(objs) {
  cached.clear(); for (const m of matCache.values()) cached.add(m);
  for (const root of objs) root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !cached.has(m) || m.transparent || m.emissive?.getHex() || m.side !== THREE.FrontSide) return;
    const c = m.color.clone().multiplyScalar(m.map ? 0.82 : 1), g = o.geometry, n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.material = VC.matte; o.castShadow = o.receiveShadow = true;
  });
}
function signMat(lines, opts) { const { texture } = TX.signTexture(lines, opts); return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }); }

// a group placed at campus point [e,n], with local +z facing world direction (fx, fz)
function anchor(parent, e, n, fx, fz) {
  const g = new THREE.Group(); const [x, z] = W(e, n);
  g.position.set(x, 0, z); g.rotation.y = Math.atan2(fx, fz); parent.add(g); return g;
}
// local box footprint -> world collision polygon
function solid(world, g, cx, cz, w, d) {
  g.updateMatrixWorld(true);
  const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => {
    const v = new THREE.Vector3(cx + a, 0, cz + b).applyMatrix4(g.matrixWorld); return [v.x, v.z];
  });
  world.col.addPolygon(pts);
}

export class Landmarks {
  // small entrance details and signs: batched campus-wide, one draw call per material
  static detailMats = new Set([VC.matte, SIGN_MAT]);
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.data = world.data;
    this.group = new THREE.Group(); scene.add(this.group);
    this.flags = [];
    this.font = new FontLoader().parse(fontData);
  }

  build() {
    this.mainGate(); this.marineGate(); this.plaza(); this.clockTower(); this.tataFront(); this.lc2Front();
    this.bishu(); this.lc1Crest(); this.pools(); this.utilities(); this.pond(); this.tataPots();
    const n0 = this.group.children.length;
    this.entrances(); this.gateDesk(); this.libraryCorridor(); this.anniversaryWall(); this.gymStair();
    flatten(this.group.children.slice(n0));
    this.placeProps();
    this.bodhiPlatform();
    packSigns();
  }

  // ---------------- entrances on building faces ----------------
  // a, b: [E, N] corners of the face; t: where along it (0..1). The build faces away from the building.
  // kinds: door (frame, leaves, small hood, step), porch (canopy on columns), grand (tall porch, wide steps), window (serving counter)
  entrance(a, b, t, o = {}) {
    const { kind = 'door', w = 2.4, depth = kind === 'grand' ? 5 : 3.2, h = kind === 'grand' ? 5.2 : 3.4, sign = null, signBg = '#efe6d2', signFg = '#1d3f8c', cols = kind === 'grand' ? 4 : 2, arch = false, plinth = 0 } = o;
    const pe = a[0] + (b[0] - a[0]) * t, pn = a[1] + (b[1] - a[1]) * t, dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn);
    let ne = dn / L, nn = -dx / L;   // a face normal in campus E, N; flip it if it points into the building
    { const [x, z] = W(pe + ne * 1.2, pn + nn * 1.2); if (this.world.inBuilding(x, z)) { ne = -ne; nn = -nn; } }
    const g = anchor(this.group, pe, pn, ne, -nn);
    const y0 = plinth;
    if (kind === 'window') {
      box(w + 0.3, 1.35, 0.12, mat(0x2a2522), 0, 1.7, 0.03, g);
      plane(w, 1.1, COUNTER, 0, 1.72, 0.1, g);
      for (const side of [-1, 1]) {
        box(0.05, 1.22, 0.05, GRANITE, side * w * 0.157, 1.72, 0.13, g);
        for (let i = 0; i < 3; i++) cyl(0.05, 0.13, WHITE, side * (0.45 + i * 0.12), 1.115, 0.38, g, 10);
      }
      box(w + 0.4, 0.06, 0.5, mat(0xd8d2c4, { roughness: 0.5 }), 0, 1.02, 0.25, g);
      const aw = box(w + 0.6, 0.05, 0.9, o.awning ? mat(o.awning) : GREEN_STEEL, 0, 2.55, 0.42, g); aw.rotation.x = 0.18;
      if (sign) signPlane(Math.max(w, 1.6), 0.42, [{ text: sign, font: '800 92px "Segoe UI",Arial', color: signFg }], { bg: signBg, w: 1024, h: 230 }, 0, 2.98, 0.08, g);
      solid(this.world, g, 0, 0.3, w + 0.4, 0.5);
      return g;
    }
    // doors in a granite frame
    const dh = Math.min(2.8, h - 0.5);
    box(w + 0.36, dh + 0.3, 0.1, GRANITE, 0, y0 + (dh + 0.3) / 2, 0.05, g);
    for (const s of [-1, 1]) { box(w / 2 - 0.05, dh, 0.08, TEAK, s * w / 4, y0 + dh / 2, 0.12, g); box(w / 2 - 0.45, dh * 0.55, 0.02, GLASS, s * w / 4, y0 + dh * 0.6, 0.17, g); box(0.04, 0.6, 0.05, BRASS, s * 0.12, y0 + 1.1, 0.2, g); }
    const stepM = mat(0xd9d2c6, { map: TX.photo('Concrete034_Color') });
    if (kind === 'door') {
      box(w + 1.2, 0.12, 1.5, CREAM, 0, y0 + dh + 0.45, 0.75, g);
      box(w + 1.0, 0.15, 1.2, stepM, 0, 0.075 + y0, 0.6, g); this.world.addStep(g.matrixWorld, 0, 0.6, w + 1.0, 1.2, 0.15 + y0);
      if (sign) signPlane(Math.max(w + 0.6, 2.4), 0.32, [{ text: sign, font: '800 80px "Segoe UI",Arial', color: signFg }], { bg: signBg, w: 1536, h: 170 }, 0, y0 + dh + 0.78, 0.04, g);
    } else {
      const pw = Math.max(w + 2.4, o.pw || 0);
      // steps up to the porch floor, then the floor slab
      const nSteps = kind === 'grand' ? 3 : 2, rise = 0.15;
      const land = o.landing ?? depth;   // a porch that spans a road keeps its floor short of the road
      box(pw, nSteps * rise, land, stepM, 0, (nSteps * rise) / 2, land / 2, g); g.updateMatrixWorld(true);
      this.world.addStep(g.matrixWorld, 0, land / 2, pw, land, nSteps * rise);
      for (let i = 0; i < nSteps; i++) { box(pw + 0.6, (i + 1) * rise, 0.35, stepM, 0, ((i + 1) * rise) / 2, land + 0.35 * (nSteps - i) - 0.17, g); this.world.addStep(g.matrixWorld, 0, land + 0.35 * (nSteps - i) - 0.17, pw + 0.6, 0.35, (i + 1) * rise); }
      // canopy and columns
      box(pw + 0.4, 0.4, depth + 0.3, o.roofMat ? mat(o.roofMat) : WHITE, 0, h, (depth + 0.3) / 2, g);
      if (arch) { const ar = new THREE.Mesh(new THREE.CylinderGeometry(pw / 2, pw / 2, depth + 0.3, 24, 1, true, -Math.PI / 2, Math.PI), mat(0x8d8f91, { side: THREE.DoubleSide })); ar.rotation.x = Math.PI / 2; ar.position.set(0, h + 0.2, (depth + 0.3) / 2); ar.castShadow = true; g.add(ar); }
      const cx = (pw / 2) - 0.35, colR = kind === 'grand' ? 0.3 : 0.18;
      const xs = cols >= 4 ? [-cx, -cx / 3, cx / 3, cx] : [-cx, cx];
      for (const x of xs) { cyl(colR, h - nSteps * rise, WHITE, x, nSteps * rise + (h - nSteps * rise) / 2, depth - 0.25, g, 14); g.updateMatrixWorld(true); const v = new THREE.Vector3(x, 0, depth - 0.25).applyMatrix4(g.matrixWorld); this.world.col.addCircle(v.x, v.z, colR + 0.05); }
      if (sign) signPlane(Math.min(pw - 0.4, sign.length * 0.42 + 1), 0.36, [{ text: sign, font: '800 84px "Segoe UI",Arial', color: signFg }], { bg: signBg, w: 2048, h: 180 }, 0, h, depth + 0.31, g);
    }
    g.updateMatrixWorld(true);
    const dd = new THREE.Vector3(0, 0, 1.4).applyMatrix4(g.matrixWorld), out = new THREE.Vector3(0, 0, (o.landing ?? depth) + 2.4).applyMatrix4(g.matrixWorld);
    g.userData.door = { x: dd.x, z: dd.z, out: [out.x, out.z, ((Math.PI - Math.atan2(out.x - dd.x, out.z - dd.z)) * 180 / Math.PI + 360) % 360] };
    return g;
  }

  entrances() {
    const B = Object.fromEntries(this.data.buildings.map((b) => [b.id, b.pts]));
    const face = (id, i, j = i + 1) => [B[id][i], B[id][j % B[id].length]];
    // MDP Residence: the white MDP RECEPTION porch spans the road; it is also the way up to her room
    const A = this.anchors = {};
    const rec = A.mdp = this.entrance(...face('mdp_road_wing', 3, 0), 0.55, { kind: 'porch', w: 2.6, pw: 6.5, depth: 15.4, landing: 3.2, h: 4.6, cols: 2, sign: 'MDP RECEPTION', signFg: '#8a2a3a', signBg: '#ffffff' });
    { // columns on the far side of the road too, and the name on both sides for traffic
      for (const sx of [-1, 1]) signPlane(6, 0.36, [{ text: 'MDP RECEPTION', font: '800 84px "Segoe UI",Arial', color: '#8a2a3a' }], { bg: '#ffffff', w: 2048, h: 180 }, sx * 3.46, 4.6, 8, rec, sx * Math.PI / 2);
      for (const x of [-2.9, 2.9]) { cyl(0.18, 4.4, WHITE, x, 2.2, 7.0, rec, 14); }
    }
    this.mdpDoor = rec.userData.door;
    this.entrance(...face('mdp_east_wing', 3, 0), 0.5, { kind: 'door', w: 2.0, sign: 'MDP RESIDENCE · BLOCK B', signFg: '#8a2a3a', signBg: '#ffffff' });
    this.entrance(...face('mdp_east_wing', 1, 2), 0.45, { kind: 'door', w: 2.0 });
    this.entrance(...face('xceed', 4, 5), 0.5, { kind: 'porch', w: 2.4, pw: 5.6, depth: 3.4, h: 3.8, arch: true, sign: 'CENTRE FOR SMALL ENTERPRISES', signBg: '#f2efe8', signFg: '#3a3f47' });
    // old campus
    this.entrance(...face('orient_medical', 3, 0), 0.5, { kind: 'door', w: 1.8, sign: 'ORIENT MEDICAL & COSMETICS', signBg: '#c62828', signFg: '#ffffff' });
    this.entrance(...face('orient_medical', 0, 1), 0.55, { kind: 'window', w: 2.2, sign: 'THYROCARE', signBg: '#2e7d32', signFg: '#ffffff', awning: 0x2e7d32 });
    A.enright = this.entrance([-11.6, -264.0], [-10.7, -283.6], 0.99, { kind: 'porch', w: 2.6, pw: 5.6, depth: 3.6, h: 3.6, sign: 'FR ENRIGHT RESIDENCE', signFg: '#7a1f1f' });
    A.nilima = this.entrance(...face('nilima', 3, 0), 0.5, { kind: 'porch', w: 2.2, pw: 5, depth: 3, h: 3.4, sign: 'NILIMA ACHARJEE RESIDENCE', signFg: '#7a1f1f' });
    this.entrance(...face('infirmary', 0, 1), 0.3, { kind: 'porch', w: 2.4, pw: 5, depth: 3.4, h: 3.5, sign: 'INFIRMARY', signFg: '#b3261e', signBg: '#ffffff' });
    A.teresa = this.entrance(...face('mother_teresa', 0, 1), 0.5, { kind: 'porch', w: 2.6, pw: 6, depth: 3.6, h: 3.8, cols: 2, sign: 'MOTHER TERESA RESIDENCE', signFg: '#7a1f1f' });
    A.thomas = this.entrance([-129.7, -313.0], [-131.4, -297.2], 0.47, { kind: 'grand', w: 3.0, pw: 8, depth: 5, h: 6.4, sign: 'ST. THOMAS RESIDENCE', signFg: '#1d3f8c' });
    this.entrance(...face('gymnasium', 4, 5), 0.38, { kind: 'porch', w: 2.8, pw: 5.6, depth: 3, h: 3.6, sign: 'BADMINTON COURTS', signFg: '#1d3f8c', signBg: '#ffffff' });
    // LC1: the grand front between the two statues, and the covered back path from the hostel road
    A.lc1 = this.entrance([-80.6, -244.6], [-83.1, -227.1], 0.14, { kind: 'grand', w: 3.2, pw: 6.6, depth: 4.6, h: 6.0, cols: 4, sign: 'LEARNING CENTRE 1', signFg: '#2f3a4d', signBg: '#ecebe6' });
    this.lc1Door = A.lc1.userData.door; this.hostelDoor = A.teresa.userData.door; this.messDoor = A.enright.userData.door;
    this.coveredWalk([-95, -289.0], [-95, -271.6], 3.0);
    this.entrance([-105.0, -273.4], [-83.7, -268.8], 0.47, { kind: 'door', w: 2.4 });
    // eateries: order at the windows
    A.bishu = this.entrance(...face('bishu', 3, 0), 0.5, { kind: 'window', w: 2.6, sign: 'BISHU DA', signBg: '#b3261e', signFg: '#ffffff', awning: 0x2f5d3a });
    this.entrance(...face('jampot', 3, 0), 0.5, { kind: 'window', w: 2.4, sign: 'CAFE JAMPOT', signBg: '#141414', signFg: '#f5c400', awning: 0x3a2a1a });
    this.entrance(...face('ayyers', 2, 3), 0.5, { kind: 'porch', w: 2.4, pw: 5, depth: 2.6, h: 3.4, roofMat: 0x1f5fbf, sign: "AIYER'S CAFE", signBg: '#1f5fbf', signFg: '#ffffff' });
    this.cycleStand(17.0, -220.5, 0, 9);     // cycles and bikes by the Faculty Offices road, opposite Aiyer's
  }

  // a stone path under a flat canopy on posts (LC1's back way in)
  coveredWalk(a, b, w) {
    const [ax, az] = W(...a), [bx, bz] = W(...b), L = Math.hypot(bx - ax, bz - az);
    const g = new THREE.Group(); g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.rotation.y = Math.atan2(bx - ax, bz - az); this.group.add(g);
    box(w + 0.6, 0.12, L, mat(0xe8e4dc), 0, 3.0, 0, g);
    box(w + 0.7, 0.25, 0.1, GREEN_STEEL, 0, 2.88, -L / 2, g);
    for (let z = -L / 2 + 0.4; z <= L / 2; z += 3.2) for (const s of [-1, 1]) { box(0.12, 2.95, 0.12, GREEN_STEEL, s * (w / 2 + 0.15), 1.47, z, g); g.updateMatrixWorld(true); const v = new THREE.Vector3(s * (w / 2 + 0.15), 0, z).applyMatrix4(g.matrixWorld); this.world.col.addCircle(v.x, v.z, 0.1); }
  }

  // a row stand of parked cycles / bikes: [E, N] start, direction (radians from east), count; the cycles are vehicles.js instances
  cycleStand(e, n, dir, count, kind = 'cycle') {
    const g = anchor(this.group, e, n, Math.sin(dir + Math.PI / 2), Math.cos(dir + Math.PI / 2));
    const rail = mat(0x9a9da2, { metalness: 0.8, roughness: 0.35 });
    box(count * 0.75, 0.05, 0.05, rail, count * 0.75 / 2, 0.55, 0, g);
    for (let i = 0; i <= count; i += 3) box(0.05, 0.55, 0.05, rail, i * 0.75, 0.27, 0, g);
    void kind;
  }

  // the security office window and the biometric attendance scanner on the gate's guard room
  gateDesk() {
    const g = anchor(this.group, 22.2, -311.7, 0, 1);
    // the guard room's east face (towards the road, local +x of the gate frame at x = -4)
    const f = new THREE.Group(); f.position.set(-4.0, 0, -0.6); f.rotation.y = Math.PI / 2; g.add(f);
    box(2.2, 1.3, 0.08, mat(0x2a2522), 0, 1.7, 0.02, f);
    plane(2.0, 1.1, GLASS, 0, 1.72, 0.07, f);
    box(2.4, 0.07, 0.45, mat(0xd8d2c4), 0, 1.02, 0.22, f);
    signPlane(1.9, 0.32, [{ text: 'SECURITY OFFICE', font: '800 86px "Segoe UI",Arial', color: '#ffffff' }], { bg: '#1d3f8c', w: 1024, h: 170 }, 0, 2.6, 0.05, f);
    // biometric scanner on a steel post, its screen glowing
    box(0.1, 1.2, 0.1, mat(0x9a9da2, { metalness: 0.8 }), 1.75, 0.6, 0.6, f);
    box(0.26, 0.34, 0.14, mat(0x1c1c20, { roughness: 0.3 }), 1.75, 1.33, 0.6, f);
    plane(0.16, 0.12, mat(0x3fa9f5, { emissive: 0x3fa9f5, emissiveIntensity: 1.2 }), 1.75, 1.39, 0.675, f);
    plane(0.1, 0.06, mat(0xff4444, { emissive: 0xff4444, emissiveIntensity: 0.8 }), 1.75, 1.24, 0.675, f);
    signPlane(0.9, 0.22, [{ text: 'BIOMETRIC', font: '700 80px "Segoe UI",Arial', color: '#1d3f8c' }], { bg: '#ffffff', w: 512, h: 120 }, 1.75, 1.75, 0.04, f);
    solid(this.world, f, 1.75, 0.6, 0.3, 0.3);
  }

  // open corridor between the library (left) and the Prof Mukherjee building (right), with the mural of two children studying
  libraryCorridor() {
    const g = anchor(this.group, 55.2, -180.5, -1, 0.15);   // facing the lawn (west)
    box(5.4, 0.3, 23, mat(0xf2efe8), 0, 4.3, 0, g);
    for (let z = -10.5; z <= 10.5; z += 3.5) for (const s of [-1, 1]) { cyl(0.16, 4.2, WHITE, s * 2.4, 2.1, z, g, 12); g.updateMatrixWorld(true); const v = new THREE.Vector3(s * 2.4, 0, z).applyMatrix4(g.matrixWorld); this.world.col.addCircle(v.x, v.z, 0.2); }
    const floor = box(5.2, 0.06, 23, mat(0xbfb6a8, { map: TX.photo('Concrete034_Color') }), 0, 0.03, 0, g); floor.castShadow = false;
    // the mural: a back wall in the middle of the corridor
    box(0.3, 3.6, 6.2, WHITE, -2.75, 1.8, 0, g);
    const mural = plane(5.8, 3.2, new THREE.MeshStandardMaterial({ map: muralTexture(), roughness: 0.8 }), -2.58, 1.85, 0, g, Math.PI / 2);
    void mural; solid(this.world, g, -2.75, 0, 0.3, 6.2);
    // door signs at either end
    signPlane(2.4, 0.34, [{ text: 'LIBRARY →', font: '800 86px "Segoe UI",Arial', color: '#1d3f8c' }], { bg: '#ffffff', w: 1024, h: 150 }, 0, 3.85, -11.4, g);
    signPlane(3.2, 0.34, [{ text: '← PROF. MUKHERJEE BUILDING', font: '800 80px "Segoe UI",Arial', color: '#1d3f8c' }], { bg: '#ffffff', w: 1536, h: 150 }, 0, 3.85, 11.4, g, Math.PI);
  }

  // across the avenue from the sign plaza: "XLRI Celebrating 75 Years of Excellence" over the ESTD-1949 wall
  anniversaryWall() {
    const g = anchor(this.group, 0.6, -181, 1, 0.08);   // faces the avenue (east)
    box(7, 1.5, 0.45, WHITE, 0, 0.75, 0, g);
    signPlane(2.6, 0.5, [{ text: 'XLRI  ESTD-1949', font: '800 90px "Segoe UI",Arial', color: '#ffffff' }], { bg: '#111111', w: 1024, h: 180 }, 0, 0.8, 0.24, g);
    for (const x of [-3, 3]) box(0.14, 3.8, 0.14, mat(0x222222), x, 1.9, -0.05, g);
    box(6.4, 1.6, 0.12, mat(0x0c0c0d), 0, 3.0, -0.05, g);
    signPlane(6.2, 1.45, [{ text: 'XLRI', font: '900 120px Georgia,serif', color: '#f5c400' }, { text: 'Celebrating 75 Years of Excellence', font: '600 62px Georgia,serif', color: '#ffffff' }], { bg: '#0c0c0d', w: 2048, h: 480 }, 0, 3.0, 0.02, g);
    solid(this.world, g, 0, 0, 7, 0.5);
  }

  // S.C. Sarkar Gymnasium: a spiral stair outside its north-east corner, up to the roof
  gymStair() {
    const [x, z] = W(-96.3, -306.6), H = 10.6, n = 44, R = 1.45;
    const stepM = mat(0x8e9296, { metalness: 0.5, roughness: 0.5 }), geos = [];
    for (let i = 0; i < n; i++) { const a = i * 0.42, b = new THREE.BoxGeometry(R, 0.06, 0.42); b.translate(R / 2 + 0.12, 0, 0); b.rotateY(a); b.translate(0, (i + 1) * (H / n), 0); geos.push(b); }
    const rail = []; for (let i = 0; i < n * 2; i++) { const a = i * 0.21, y = (i / 2 + 1) * (H / n) + 0.9; const p = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4); p.rotateZ(Math.PI / 2); p.rotateY(a + Math.PI / 2); p.translate(Math.cos(a) * (R + 0.1), y, -Math.sin(a) * (R + 0.1)); rail.push(p); }
    const m = new THREE.Mesh(mergeGeometries([...geos, ...rail]), stepM); m.position.set(x, 0, z); m.castShadow = true; this.group.add(m);
    cyl(0.12, H + 1, stepM, x, (H + 1) / 2, z, this.group, 10); this.world.col.addCircle(x, z, R + 0.15);
  }

  // the Bodhi tree's round brick platform
  bodhiPlatform() {
    const p = this.data.landm.bodhi; if (!p) return; const [x, z] = W(...p);
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.7, 0.55, 32), mat(0xa8553c, { map: TX.photo('Bricks076A_Color') }));
    plat.position.set(x, 0.27, z); plat.castShadow = true; plat.receiveShadow = true; this.group.add(plat);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.65, 0.06, 32), mat(0xd9d2c6)); top.position.set(x, 0.57, z); this.group.add(top);
    this.world.col.addCircle(x, z, 2.7);
  }

  // ---------------- Main Gate (Circuit House Gate) ----------------
  mainGate() {
    const g = anchor(this.group, 22.2, -311.7, 0, 1); // outer face looks south
    // left block (guard room, emblem) and right pillar
    box(5, 7, 5, TAN, -6.5, 3.5, 0, g);
    box(1.3, 7.2, 1.3, WHITE, 4.65, 3.6, 0, g);
    // beam across the road: light tan stone, like the photos
    const STONE = mat(0xe6cfa0, { map: TX.photo('Plaster001_Color') });
    box(9.6, 1.6, 5, STONE, 0.4, 6.4, 0, g);
    box(15, 0.35, 5.4, TAN, -1.8, 7.37, 0, g);
    const ceil = box(8, 0.05, 4.9, mat(0xd8d4cc), 0, 5.58, 0, g); ceil.castShadow = false;
    // outer face: raised brushed-steel XLRI letters, then the name painted in dark grey with a steel rule
    const STEEL = mat(0xd9dce0, { roughness: 0.3, metalness: 0.85 });
    const xg = new TextGeometry('XLRI', { font: this.font, size: 0.95, depth: 0.12, curveSegments: 4, bevelEnabled: false });
    xg.computeBoundingBox(); const xb = xg.boundingBox; xg.translate(-(xb.max.x + xb.min.x) / 2, -(xb.max.y + xb.min.y) / 2, 0);
    const xl = new THREE.Mesh(xg, STEEL); xl.scale.set(1.15, 1, 1); xl.position.set(-2.35, 6.45, 2.5); xl.castShadow = true; g.add(xl);
    const { texture: nameTex } = TX.signTexture([{ text: 'Xavier School of Management', font: '600 150px "Segoe UI",Arial,sans-serif', color: '#4a4f57' }], { bg: null, w: 2048, h: 220 });
    const nameMat = new THREE.MeshStandardMaterial({ map: nameTex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
    plane(5.9, 0.64, nameMat, 2.3, 6.6, 2.51, g);
    box(5.4, 0.05, 0.04, STEEL, 2.35, 6.22, 2.52, g);
    signPlane(9.4, 1.0, [{ text: 'NURTURING RESPONSIBLE GLOBAL LEADERS', font: '700 84px "Segoe UI",Arial', color: '#2f3a4d' }], { bg: '#ecdcbc', w: 2048, h: 180 }, 0.4, 6.42, -2.51, g, Math.PI, true);
    // emblem panel and guard room glass on the left block's front
    plane(3.4, 3.0, new THREE.MeshStandardMaterial({ map: emblemTexture(), roughness: 0.5 }), -6.5, 5.1, 2.51, g);
    const glass = plane(4.4, 2.6, GLASS, -6.5, 1.6, 2.52, g); glass.receiveShadow = true;
    box(4.8, 0.12, 1.2, mat(0xe8e6e0), -6.5, 3.1, 3.0, g);
    // Recessed glazing, stone plinths and brushed horizontal trim.
    for (let i = -2; i <= 2; i++) box(0.065, 2.68, 0.09, STEEL, -6.5 + i * 1.1, 1.6, 2.57, g);
    for (const y of [0.31, 1.12, 2.41, 2.91]) box(4.48, 0.07, 0.09, STEEL, -6.5, y, 2.57, g);
    box(5.1, 0.28, 5.2, GRANITE, -6.5, 0.14, 0, g);
    box(1.44, 0.45, 1.44, GRANITE, 4.65, 0.225, 0, g);
    for (let y = 0.5; y < 5.5; y += 0.74) box(1.31, 0.025, 1.31, STEEL, 4.65, y, 0, g);
    for (const x of [-2.7, 0, 2.7]) for (const z of [-1.4, 1.4]) {
      cyl(0.17, 0.04, GRANITE, x, 5.53, z, g);
      cyl(0.13, 0.025, mat(0xffebc2, { emissive: 0xffdda1, emissiveIntensity: 2 }), x, 5.51, z, g);
    }
    // red gates, swung open inward
    const gm = new THREE.MeshStandardMaterial({ map: gateTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 });
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group(); hinge.position.set(s * 4, 0, -2.4); hinge.rotation.y = s * -1.35; g.add(hinge);
      const leaf = plane(3.9, 2.7, gm, s * -1.95, 1.4, 0, hinge); leaf.castShadow = true;
    }
    solid(this.world, g, -6.5, 0, 5, 5); solid(this.world, g, 4.65, 0, 1.3, 1.3);
    // campus board: just inside the gate on the west side (white frame, green map, yellow index)
    const b = anchor(this.group, 13.5, -303.5, 1, 0.2);
    box(0.14, 2.6, 0.14, WHITE, -1.9, 1.3, 0, b); box(0.14, 2.6, 0.14, WHITE, 1.9, 1.3, 0, b);
    box(4, 2, 0.12, new THREE.MeshStandardMaterial({ map: campusBoardTexture(), roughness: 0.6 }), 0, 2.3, 0, b);
    solid(this.world, b, 0, 0, 4, 0.4);
  }

  marineGate() {
    // approach road runs (33,388) -> (42,411); outer face looks along it
    const g = anchor(this.group, 37, 398.2, 9 / 24.7, -23 / 24.7);
    for (const s of [-1, 1]) box(1.4, 6, 1.4, CREAM, s * 6.3, 3, 0, g);
    box(14, 1.2, 1.6, TAN, 0, 6.2, 0, g);
    for (const [z, r] of [[0.81, 0], [-0.81, Math.PI]]) signPlane(12.5, 1.0, [{ text: 'XLRI  ·  MARINE DRIVE GATE', font: '700 86px "Segoe UI",Arial', color: '#2f3a4d' }], { bg: '#ecdcbc', w: 2048, h: 160 }, 0, 6.2, z, g, r, true);
    for (const s of [-1, 1]) solid(this.world, g, s * 6.3, 0, 1.4, 1.4);
  }

  // ---------------- XLRI sign plaza ----------------
  plaza() {
    const [e0, n0] = this.data.landm.xl; const e = e0 + 4, n = n0 + 1; // nudged off the avenue's kerb
    // letters face the visitor coming up the avenue (towards the plaza stop)
    const g = anchor(this.group, e, n, -5.5, 6); // facing south-west in world (x-, z+)
    // paving disc
    const pav = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48), new THREE.MeshStandardMaterial({ color: 0xd9cbb8, map: TX.photo('PavingStones131_Color'), normalMap: TX.photo('PavingStones131_NormalGL', { srgb: false }), roughness: 0.9 }));
    pav.geometry.rotateX(-Math.PI / 2); scaleUV(pav.geometry, 6); pav.position.set(0, 0.075, 2.5); pav.receiveShadow = true; g.add(pav);
    // base and 3D letters
    box(13, 0.55, 2.4, GRANITE, 0, 0.275, 0, g);
    const tg = new TextGeometry('XLRI', { font: this.font, size: 2.3, depth: 0.75, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
    tg.computeBoundingBox(); const bb = tg.boundingBox;
    tg.translate(-(bb.max.x + bb.min.x) / 2, 0, -0.375);
    const letters = new THREE.Mesh(tg, GRANITE); letters.scale.set(1.3, 1, 1); letters.position.set(0, 0.55, 0); letters.castShadow = true; letters.receiveShadow = true; g.add(letters);
    solid(this.world, g, 0, 0, 13, 2.4);
    // bust on a black plinth (left of the letters as you face them)
    box(1.3, 2.3, 1.3, GRANITE, -6.6, 1.15, 0.6, g);
    const plaque = plane(0.7, 0.9, mat(0x8a7a52, { metalness: 0.6, roughness: 0.4 }), -6.6, 1.3, 1.26, g);
    void plaque;
    const bust = makeBust(); bust.position.set(-6.6, 2.3, 0.6); g.add(bust);
    solid(this.world, g, -6.6, 0.6, 1.3, 1.3);

    // boards behind
    const b1 = signMat([{ text: 'XLRI', font: '900 150px Georgia,serif', color: '#1d3f8c' }, { text: 'Xavier School of Management', font: '600 56px Georgia,serif', color: '#1d3f8c' }, { text: 'For the greater good', font: 'italic 500 46px Georgia,serif', color: '#ffffff' }], { bg: '#ffffff', w: 1024, h: 460 });
    const brd = (x, w, h, m) => { box(0.1, 4.2, 0.1, mat(0x777777, { metalness: 0.6 }), x - w / 2 + 0.2, 2.1, -5, g); box(0.1, 4.2, 0.1, mat(0x777777, { metalness: 0.6 }), x + w / 2 - 0.2, 2.1, -5, g); box(w, h, 0.08, m, x, 4.2 - h / 2 - 0.05, -5, g); };
    brd(3.2, 4.6, 2.0, b1);
    const b2 = signMat([{ text: '75', font: '900 200px Georgia,serif', color: '#1d3f8c' }, { text: 'ASPIRE BEYOND', font: '700 60px "Segoe UI",Arial', color: '#1d3f8c' }], { bg: '#ffffff', w: 512, h: 512 });
    brd(-4.4, 1.8, 1.8, b2);
    // flags
    const cols = ['#f5c400', '#d62828', '#9be22d', '#ff8c1a', '#d6248f', '#ffffff', '#f5c400'];
    this.data.landm.flags.forEach(([fe, fn], i) => { const [x, z] = this.world.offRoad(...W(fe, fn), 0.9); this.flag(x, -z, cols[i % cols.length]); });
  }

  flag(e, n, color) {
    const [x, z] = W(e, n);
    cyl(0.045, 5.5, mat(0xc9ccd0, { metalness: 0.7, roughness: 0.35 }), x, 2.75, z, this.group, 8);
    const geo = new THREE.PlaneGeometry(1.4, 0.9, 10, 4); geo.translate(0.7, 0, 0);
    const m = color === 'india'
      ? new THREE.MeshStandardMaterial({ map: indiaFlag(), side: THREE.DoubleSide, roughness: 0.8 })
      : new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 });
    const f = new THREE.Mesh(geo, m); f.position.set(x, 4.9, z); f.rotation.y = 0.6; f.castShadow = true; this.group.add(f);
    f.userData.base = geo.attributes.position.array.slice(); f.userData.ph = Math.random() * 6;
    this.flags.push(f);
  }

  // ---------------- Admin clock tower ----------------
  clockTower() {
    const [e, n] = this.data.landm.clock;
    const g = anchor(this.group, e, n, 0, 1);
    const blue = mat(0x8fc3e6, { map: TX.photo('Plaster001_Color') });
    box(3.4, 16, 3.4, CREAM, 0, 8, 0, g);
    for (const s of [-1, 1]) { box(0.5, 16, 3.5, blue, s * 1.2, 8, 0, g); }
    box(4, 3.4, 4, blue, 0, 17.6, 0, g);
    box(4.4, 0.3, 4.4, CREAM, 0, 19.45, 0, g);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.2, 4), mat(0x9a4d3a)); roof.rotation.y = Math.PI / 4; roof.position.set(0, 20.7, 0); roof.castShadow = true; g.add(roof);
    const cm = new THREE.MeshStandardMaterial({ map: clockTexture(), roughness: 0.5 });
    for (let i = 0; i < 4; i++) { const p = plane(2.6, 2.6, cm, 0, 0, 0, g); const a = (i * Math.PI) / 2; p.position.set(Math.sin(a) * 2.02, 17.6, Math.cos(a) * 2.02); p.rotation.y = a; }
    solid(this.world, g, 0, 0, 3.4, 3.4);
  }

  // ---------------- Tata Auditorium south front ----------------
  tataFront() {
    // south edge (78,-289) -> (106,-285); outward normal points south
    const a = [78, -289], b = [106, -285];
    const mx = (a[0] + b[0]) / 2, mn = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn);
    // outward (south) in campus coords is (dn, -dx)/L; world z = -n
    const g = anchor(this.group, mx, mn, dn / L, dx / L);
    const steps = mat(0xd9d2c6, { map: TX.photo('Concrete034_Color') });
    for (let i = 0; i < 3; i++) box(20 - i * 0.6, 0.17 * (i + 1), 1.1, steps, 0, 0.085 * (i + 1), 1.2 - i * 0.9 + 1.1, g);
    box(19.4, 0.5, 2.0, steps, 0, 0.25, 0.4, g);
    g.updateMatrixWorld(true);
    for (let i = 0; i < 3; i++) this.world.addStep(g.matrixWorld, 0, 2.3 - i * 0.9, 20 - i * 0.6, 1.1, 0.17 * (i + 1));
    this.world.addStep(g.matrixWorld, 0, 0.4, 19.4, 2.0, 0.5);
    // paved forecourt from the steps to the (now wider, further) road
    const fc = plane(24, 5.2, mat(0xcfc8bc, { map: TX.photo('Concrete034_Color') }), 0, 0.055, 5.4, g); fc.rotation.x = -Math.PI / 2; fc.receiveShadow = true;
    box(20, 0.45, 6.4, CREAM, 0, 5.2, 3.0, g);
    for (const s of [-8.5, -3, 3, 8.5]) cyl(0.28, 5, WHITE, s, 2.5, 5.8, g, 12);
    signPlane(13, 0.9, [{ text: 'TATA AUDITORIUM - XLRI', font: '800 96px "Segoe UI",Arial', color: '#7a1f1f' }], { bg: '#efe6d2', w: 2048, h: 150 }, 0, 5.2, 6.21, g, 0, true);
    // entrance doors (the middle pair leads inside: see hall.js): teak leaves with glass panes in dark granite frames
    for (const [x, w] of [[0, 3.0], [-5.7, 2.4], [5.7, 2.4]]) {
      const h = 2.9, y0 = 0.5;
      box(w + 0.36, h + 0.3, 0.1, GRANITE, x, y0 + (h + 0.3) / 2, 0.05, g);
      for (const s of [-1, 1]) {
        box(w / 2 - 0.05, h, 0.08, TEAK, x + s * w / 4, y0 + h / 2, 0.12, g);
        box(w / 2 - 0.45, h * 0.55, 0.02, GLASS, x + s * w / 4, y0 + h * 0.6, 0.17, g);
        box(0.04, 0.6, 0.05, BRASS, x + s * 0.12, y0 + 1.1, 0.2, g);
      }
    }
    for (const s of [-8.5, -3, 3, 8.5]) { g.updateMatrixWorld(true); const v = new THREE.Vector3(s, 0, 5.8).applyMatrix4(g.matrixWorld); this.world.col.addCircle(v.x, v.z, 0.32); }
  }

  // ---------------- Fr Enright Residence: the east entrance to her hostel block ----------------
  hostelEntrance() {
    const a = [12.56, -294.19], b = [9.86, -280.4];   // east face, walked so that the outward normal points east
    const mx = (a[0] + b[0]) / 2, mn = (a[1] + b[1]) / 2, dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn);
    const g = anchor(this.group, mx, mn, dn / L, dx / L);
    const steps = mat(0xd9d2c6, { map: TX.photo('Concrete034_Color') });
    box(3.4, 0.16, 1.4, steps, 0, 0.08, 0.7, g);
    box(2.0, 2.5, 0.1, GRANITE, 0, 1.25, 0.05, g);
    for (const s of [-1, 1]) box(0.92, 2.3, 0.05, TEAK, s * 0.47, 1.2, 0.12, g);
    box(3.2, 0.12, 1.6, CREAM, 0, 2.85, 0.8, g);
    const sm = signMat([{ text: 'FR ENRIGHT RESIDENCE', font: '800 80px "Segoe UI",Arial', color: '#7a1f1f' }], { bg: '#efe6d2', w: 1536, h: 150 });
    plane(2.6, 0.26, sm, 0, 3.15, 0.06, g);
    g.updateMatrixWorld(true);
    const d = new THREE.Vector3(0, 0, 1.4).applyMatrix4(g.matrixWorld), o = new THREE.Vector3(0, 0, 3.6).applyMatrix4(g.matrixWorld);
    this.hostelDoor = { x: d.x, z: d.z, out: [o.x, o.z, ((Math.PI - Math.atan2(o.x - d.x, o.z - d.z)) * 180 / Math.PI + 360) % 360] };
  }

  // ---------------- LC2 north front: columns, glass atrium ----------------
  lc2Front() {
    const a = [42, 277], b = [-22, 291];
    const mx = (a[0] + b[0]) / 2, mn = (a[1] + b[1]) / 2, dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn);
    const g = anchor(this.group, mx, mn, dn / L, dx / L);
    // check the outward side: it must point away from the LC2 centre (5, 249)
    const cen = W(5, 249); g.updateMatrixWorld(true);
    const f = new THREE.Vector3(0, 0, 5).applyMatrix4(g.matrixWorld);
    if (Math.hypot(f.x - cen[0], f.z - cen[1]) < Math.hypot(g.position.x - cen[0], g.position.z - cen[1])) g.rotation.y += Math.PI;
    const glassM = new THREE.MeshStandardMaterial({ color: 0x9cc3d6, roughness: 0.05, metalness: 0.75 });
    const atrium = plane(18, 11, glassM, 0, 5.5, 0.2, g); atrium.receiveShadow = true;
    // mullions
    for (let x = -9; x <= 9; x += 2.25) box(0.08, 11, 0.12, mat(0xdedede, { metalness: 0.5 }), x, 5.5, 0.25, g);
    for (let y = 2.75; y < 11; y += 2.75) box(18, 0.08, 0.12, mat(0xdedede, { metalness: 0.5 }), 0, y, 0.25, g);
    for (const s of [-9, -3, 3, 9]) cyl(0.45, 11.6, WHITE, s, 5.8, 4.2, g, 20);
    box(22, 1.4, 5.4, WHITE, 0, 12.3, 2.6, g);
    signPlane(4.2, 1.25, [{ text: 'XLRI', font: '900 110px Georgia,serif', color: '#1d3f8c' }, { text: 'LEARNING CENTRE', font: '700 64px "Segoe UI",Arial', color: '#1d3f8c' }], { bg: '#f6f4ee', w: 1024, h: 300 }, 0, 12.3, 5.31, g, 0, true);
    box(18, 0.5, 2.6, mat(0xd9d2c6, { map: TX.photo('Concrete034_Color') }), 0, 0.25, 1.6, g);
    g.updateMatrixWorld(true); this.world.addStep(g.matrixWorld, 0, 1.6, 18, 2.6, 0.5);
    // glass entrance doors in the middle of the atrium (they lead to a classroom: classroom.js)
    box(3.6, 3.0, 0.12, GRANITE, 0, 0.5 + 1.5, 0.3, g);
    for (const s of [-1, 1]) { box(1.6, 2.8, 0.05, GLASS, s * 0.85, 0.5 + 1.42, 0.38, g); box(0.04, 0.9, 0.06, BRASS, s * 0.15, 0.5 + 1.1, 0.44, g); }
    g.updateMatrixWorld(true);
    for (const s of [-9, -3, 3, 9]) { const v = new THREE.Vector3(s, 0, 4.2).applyMatrix4(g.matrixWorld); this.world.col.addCircle(v.x, v.z, 0.5); }
    // where to stand to go in, and where she comes back out (world x, z, and the compass bearing facing away)
    const d = new THREE.Vector3(0, 0, 1.6).applyMatrix4(g.matrixWorld), o = new THREE.Vector3(0, 0, 5.6).applyMatrix4(g.matrixWorld);
    this.lc2Door = { x: d.x, z: d.z, out: [o.x, o.z, ((Math.PI - Math.atan2(o.x - d.x, o.z - d.z)) * 180 / Math.PI + 360) % 360] };
  }

  // ---------------- image-to-3D props (src/props.js) on entrance frames: x along the face, z out, y up ----------------
  prop(kind, g, x, y, z, ry = 0, solidToo = true) {
    const P = Landmarks.props?.[kind]; if (!P || !g) return null;
    const m = new THREE.Mesh(P.geo, P.mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m);
    if (solidToo) { const b = P.geo.boundingBox; solid(this.world, m, 0, 0, b.max.x - b.min.x, b.max.z - b.min.z); }
    return m;
  }

  placeProps() {
    const A = this.anchors || {};
    // Bishu da: the chai kettle on its stove at the serving window, steaming; a water cooler beside the window
    const k = this.prop('kettle', A.bishu, -0.8, 1.05, 0.25, 0, false);
    if (k) { k.updateMatrixWorld(true); (this.steamSpots ||= []).unshift(k.localToWorld(new THREE.Vector3(0, 0.42, 0))); }
    this.prop('cooler', A.bishu, 2.05, 0, 0.33);
    // drinking water and a notice board at the hostel and LC1 doors (porch floors: 0.3 m, grand: 0.45 m)
    this.prop('cooler', A.mdp, -2.4, 0.3, 0.4); this.prop('board', A.mdp, 2.35, 0.3, 0.28);
    this.prop('cooler', A.lc1, -2.5, 0.45, 0.4); this.prop('board', A.lc1, 2.55, 0.45, 0.28);
    this.prop('cooler', A.enright, -2.2, 0.3, 0.4);
    this.prop('cooler', A.nilima, -1.9, 0.3, 0.4);
    this.prop('cooler', A.teresa, -2.3, 0.3, 0.4); this.prop('board', A.teresa, 2.4, 0.3, 0.28);
    this.prop('cooler', A.thomas, -2.6, 0.45, 0.4); this.prop('board', A.thomas, 2.9, 0.45, 0.28);
  }

  // ---------------- Bishu canteen pergola + Nescafe kiosk ----------------
  bishu() {
    const [e, n] = this.data.landm.bishuTables;
    const g = anchor(this.group, e, n, 0, 1);
    const pad = plane(11, 10, mat(0xdfb89b, {
      map: TX.photo('PavingStones070_Color'),
      normalMap: TX.photo('PavingStones070_NormalGL', { srgb: false }),
    }), 0, 0.035, 0, g);
    pad.rotation.x = -Math.PI / 2; pad.receiveShadow = true;
    const uv = pad.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5.5, uv.getY(i) * 5);
    this.world.canteenPad = [e - 5.5, -n - 5, 11, 10];
    for (const [x, z] of [[-4.5, -3.5], [4.5, -3.5], [4.5, 3.5], [-4.5, 3.5], [0, -3.5], [0, 3.5]]) { box(0.14, 3, 0.14, GREEN_STEEL, x, 1.5, z, g); g.updateMatrixWorld(true); const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); this.world.col.addCircle(v.x, v.z, 0.15); }
    for (let z = -3.6; z <= 3.6; z += 0.6) box(9.4, 0.08, 0.18, GREEN_STEEL, 0, 3.05, z, g);
    for (const x of [-4.5, 0, 4.5]) box(0.16, 0.2, 7.4, GREEN_STEEL, x, 2.95, 0, g);
    const sheet = plane(9.2, 7.2, mat(0xf0efe9, { side: THREE.DoubleSide }), 0, 2.9, 0, g); sheet.rotation.x = Math.PI / 2;
    for (const x of [-2.4, 2.4]) { const fan = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.12), mat(0x8a8a8a)); fan.position.set(x, 2.6, 0); fan.rotation.y = 0.6; g.add(fan); this.fans = (this.fans || []).concat(fan); }
    const wood = mat(0x8a6a48, { map: TX.photo('Wood049_Color') });
    for (const [x, z] of [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]]) {
      box(1.6, 0.06, 0.8, wood, x, 0.76, z, g); box(0.08, 0.74, 0.08, wood, x, 0.37, z, g);
      g.updateMatrixWorld(true); (this.steamSpots ||= []).push(g.localToWorld(new THREE.Vector3(x + 0.35, 0.894, z - 0.12)));   // a chai glass on each table
      cyl(0.048, 0.1, MARBLE, x + 0.35, 0.84, z - 0.12, g, 12);
      cyl(0.04, 0.005, TEAK, x + 0.35, 0.89, z - 0.12, g, 12);
      for (const s of [-1, 1]) {
        box(1.5, 0.05, 0.3, wood, x, 0.45, z + s * 0.65, g);
        box(0.07, 0.72, 0.07, GREEN_STEEL, x + s * 0.56, 0.38, z, g);
        box(0.07, 0.07, 1.56, GREEN_STEEL, x + s * 0.56, 0.07, z, g);
        for (const dz of [-0.65, 0.65]) box(0.06, 0.36, 0.06, GREEN_STEEL, x + s * 0.56, 0.25, z + dz, g);
      }
    }
    // Nescafe kiosk
    const [ke, kn] = this.data.landm.nescafe;
    const k = anchor(this.group, ke - 1.5, kn, -1, 0);
    box(2.2, 2.3, 1.6, mat(0xb71c1c, { roughness: 0.5 }), 0, 1.15, 0, k);
    box(2.5, 0.12, 2.0, mat(0x8e1515), 0, 2.36, 0.15, k);
    signPlane(2.1, 0.45, [{ text: 'NESCAFÉ', font: '800 110px Georgia,serif', color: '#ffffff' }], { bg: '#c62828', w: 1024, h: 220 }, 0, 2.0, 0.81, k, 0, true);
    box(1.8, 0.06, 0.5, mat(0xeeeeee), 0, 1.05, 1.0, k);
    // display windows on its other red walls (it is a kiosk you order at, not a room you walk into)
    plane(1.77, 0.68, COUNTER, 0, 1.44, 0.81, k);
    for (const [x, z, ry, ww] of [[0, -0.81, Math.PI, 1.6], [1.11, 0, Math.PI / 2, 1.1], [-1.11, 0, -Math.PI / 2, 1.1]]) {
      plane(ww + 0.12, 0.92, mat(0x5a0d0d), x * 1.0, 1.5, z * 1.0, k, ry);
      plane(ww, 0.8, COUNTER, x * 1.005, 1.5, z * 1.005, k, ry);
    }
    solid(this.world, k, 0, 0, 2.2, 1.6);
  }

  // red raised fire pipes, blue cooling drums at the AC plant
  utilities() {
    const red = mat(0xb3261e, { roughness: 0.5, metalness: 0.2 });
    for (const [[e1, n1], [e2, n2]] of this.data.landm.firepipes || []) {
      const [x1, z1] = W(e1, n1), [x2, z2] = W(e2, n2); const L = Math.hypot(x2 - x1, z2 - z1);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, L, 8), red);
      pipe.rotation.z = Math.PI / 2; pipe.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      pipe.position.set((x1 + x2) / 2, 0.5, (z1 + z2) / 2); pipe.castShadow = true; this.group.add(pipe);
      for (let t = 0; t <= L; t += 4) box(0.06, 0.45, 0.06, mat(0x555555), x1 + ((x2 - x1) * t) / L, 0.22, z1 + ((z2 - z1) * t) / L, this.group);
    }
    const blue = mat(0x1f6fd1, { roughness: 0.5 });
    for (const [e, n] of this.data.landm.cooling || []) { const [x, z] = W(e, n); cyl(2.1, 4.2, blue, x, 2.1, z, this.group, 24); this.world.col.addCircle(x, z, 2.2); }
  }

  // XCEED cooling pond with the steel dandelion fountain
  pond() {
    const p = this.data.landm.pond; if (!p) return;
    const g = anchor(this.group, p[0], p[1], 0, 1); g.scale.setScalar(1.4);
    const maroon = mat(0x6e2a2a, { map: TX.photo('Plaster001_Color') });
    box(10, 1, 0.4, maroon, 0, 0.5, 3.8, g); box(10, 1, 0.4, maroon, 0, 0.5, -3.8, g); box(0.4, 1, 8, maroon, 4.8, 0.5, 0, g); box(0.4, 1, 8, maroon, -4.8, 0.5, 0, g);
    const w = plane(9.4, 7.4, mat(0x3f6b4a, { roughness: 0.08, metalness: 0.5 }), 0, 0.8, 0, g); w.rotation.x = -Math.PI / 2;
    cyl(0.08, 3, mat(0xc0c4c8, { metalness: 0.9, roughness: 0.3 }), 0, 2.3, 0, g, 8);
    const ball = new THREE.Group(); ball.position.set(0, 4.2, 0); g.add(ball);
    const spike = new THREE.CylinderGeometry(0.012, 0.012, 1, 4); spike.translate(0, 0.5, 0);
    const sm = mat(0xd9dde0, { metalness: 0.9, roughness: 0.25 });
    for (let i = 0; i < 90; i++) { const sp = new THREE.Mesh(spike, sm); const u = Math.acos(1 - 2 * ((i + 0.5) / 90)), v = i * 2.39996; sp.lookAt(Math.sin(u) * Math.cos(v), Math.cos(u), Math.sin(u) * Math.sin(v)); sp.rotateX(Math.PI / 2); ball.add(sp); }
    solid(this.world, g, 0, 0, 10, 8);
    // working fountain: water thrown from the steel ball and from jets round the rim, falling back into the pool
    const N = 2600, pos = new Float32Array(N * 3), seed = new Float32Array(N * 4);
    // jets: 0 spray thrown off the ball, 1 the tall plume above it, 2 the twelve rim jets
    for (let i = 0; i < N; i++) { const jet = [0, 1, 2, 2, 0][i % 5], a = Math.random() * Math.PI * 2; seed.set([jet, a, Math.random(), 0.8 + Math.random() * 0.4], i * 4); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = TX.blobTexture('255,255,255');
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.24, map: dot, color: 0xe4f2fa, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true }));
    pts.frustumCulled = false; g.add(pts); this.fountain = { pts, seed, N };
  }

  // red pots with clipped shrubs at the Tata steps; the white cat on the steps
  tataPots() {
    const pot = mat(0x9c4a30, { roughness: 0.85 });
    // terracotta pot: lathe profile with a rolled rim; the clipped shrub inside comes from flora.js
    const prof = [[0, 0], [0.2, 0], [0.22, 0.04], [0.3, 0.44], [0.36, 0.46], [0.37, 0.52], [0.33, 0.55], [0.3, 0.5], [0, 0.5]].map(([a, b]) => new THREE.Vector2(a, b));
    const potGeo = new THREE.LatheGeometry(prof, 20);
    this.world.potSpots = [];
    for (const [e, n] of [[80.5, -291.5], [82, -291.7], [102, -288.4], [103.5, -288.2], [79, -291.3], [105, -288]]) {
      const [x, z] = W(e, n);
      const p = new THREE.Mesh(potGeo, pot); p.position.set(x, 0, z); p.castShadow = p.receiveShadow = true; this.group.add(p);
      this.world.potSpots.push([x, z, 0.42]);
    }
    const c = this.data.landm.cat;
    if (c) {
      const [x, z] = W(90, -287.6); const cat = new THREE.Group(); const fur = mat(0xf2f0ea), patch = mat(0x7d7468);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), fur); body.scale.set(1, 1.2, 1.5); body.position.y = 0.14; cat.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), patch); head.position.set(0, 0.32, 0.12); cat.add(head);
      for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), patch); ear.position.set(s * 0.045, 0.4, 0.12); cat.add(ear); }
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.3, 5), patch); tail.rotation.x = 1.3; tail.position.set(0, 0.06, -0.25); cat.add(tail);
      cat.position.set(x, 0.51, z); cat.rotation.y = 0.3; this.group.add(cat);
    }
  }

  lc1Crest() {
    const [e, n] = this.data.landm.lc1crest;
    const g = anchor(this.group, e + 0.3, n, 1, 0);
    const p = plane(2.4, 2.4, new THREE.MeshStandardMaterial({ map: emblemTexture(), roughness: 0.5 }), 0, 6.5, 0.05, g); void p;
  }

  pools() {
    const water = new THREE.MeshStandardMaterial({ color: 0x3f7f95, roughness: 0.05, metalness: 0.6 });
    for (const [e, n, r] of this.data.landm.pools || []) {
      const [x, z] = W(e, n);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.3, r + 0.3, 0.45, 32), mat(0xd9d2c6)); rim.position.set(x, 0.22, z); rim.receiveShadow = true; this.group.add(rim);
      const w = new THREE.Mesh(new THREE.CircleGeometry(r, 32), water); w.rotation.x = -Math.PI / 2; w.position.set(x, 0.46, z); this.group.add(w);
      this.world.col.addCircle(x, z, r + 0.3);
    }
  }

  // White garden statues at the LC1 steps: classical women with flower baskets on their heads.
  // Painted tribal dancers group by the Admin building (4 dancers, 2 drummers).
  addStatues(makeCharacter) {
    (this.data.landm.statues || []).forEach(([e, n], i) => {
      const [x, z] = W(e, n);
      box(1.1, 1.2, 1.1, mat(0x6f6f6c, { map: TX.photo('Concrete034_Color') }), x, 0.6, z, this.group);
      const c = makeCharacter(i ? 'Casual2_Female' : 'Casual_Female', 'Idle', 0.3 + i * 0.6);
      if (!c) return;
      c.traverse((o) => { if (o.isMesh) { o.material = MARBLE; o.castShadow = true; } });
      c.position.set(x, 1.2, z); c.rotation.y = Math.PI / 2;
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.22, 14), MARBLE);
      basket.position.set(x, 1.2 + c.userData.height + 0.08, z); basket.castShadow = true; this.group.add(basket);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), MARBLE);
      fl.position.copy(basket.position).y += 0.1; this.group.add(fl);
      this.group.add(c);
      this.world.col.addCircle(x, z, 0.8);
    });
    const d = this.data.landm.dancers;
    if (d) {
      const g = anchor(this.group, d[0], d[1], 0, 1);
      box(5.2, 0.7, 2.2, mat(0x8c8174, { map: TX.photo('Bricks076A_Color') }), 0, 0.35, 0, g);
      const sari = [0x2f8f4a, 0xf2f2ea]; const people = [['Casual_Female', -2, 0.3], ['Casual2_Female', -1, -0.2], ['Casual3_Female', 0, 0.3], ['Casual_Female', 1, -0.2], ['Casual_Male', 1.9, 0.5], ['Casual2_Male', -2.0, -0.6]];
      people.forEach(([m, x, zz], i) => {
        const c = makeCharacter(m, i < 4 ? 'Dance' : 'Idle', 0.25 * i + 0.1);
        if (!c) return;
        const body = new THREE.MeshStandardMaterial({ color: i < 4 ? sari[i % 2] : 0xf4f1e6, roughness: 0.7 });
        const skin = new THREE.MeshStandardMaterial({ color: 0x6b4630, roughness: 0.7 });
        c.traverse((o) => { if (o.isMesh) { const n = (o.material?.name || '').toLowerCase(); o.material = n.includes('skin') || n.includes('face') ? skin : body; o.castShadow = true; } });
        c.position.set(x, 0.7, zz); c.rotation.y = (i % 2 ? 0.4 : -0.4); g.add(c);
        if (i >= 4) { const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 14), mat(0x8a4b2a)); drum.rotation.z = Math.PI / 2; drum.position.set(x, 0.7 + 0.95, zz + 0.3); g.add(drum); }
      });
      solid(this.world, g, 0, 0, 5.2, 2.2);
    }
  }

  update(t) {
    for (const f of this.fans || []) f.rotation.y = t * 9;
    const F = this.fountain;
    if (F) { // parabolic arcs in the pool's frame (it is scaled 1.4): ball jets go out and down, rim jets arch inward
      const p = F.pts.geometry.attributes.position.array, s = F.seed;
      for (let i = 0; i < F.N; i++) {
        const jet = s[i * 4], a = s[i * 4 + 1], ph = (t * 0.55 * s[i * 4 + 3] + s[i * 4 + 2]) % 1;
        let x, y, z;
        if (jet === 0) { const T = ph * 1.4, v = 3.0; x = Math.cos(a) * v * T; z = Math.sin(a) * v * T * 0.85; y = 4.3 + 2.2 * T - 4.9 * T * T * 0.9; }
        else if (jet === 1) { const T = ph * 1.75, sp = 0.35 * T * s[i * 4 + 2]; x = Math.cos(a) * sp; z = Math.sin(a) * sp; y = 5.0 + 6.2 * T - 4.9 * T * T * 0.75; }
        else { const ra = (Math.round(a / (Math.PI / 6)) * Math.PI) / 6, T = ph * 1.1; const r = 4.3 - 3.2 * T; x = Math.cos(ra) * r; z = Math.sin(ra) * r * 0.78; y = 0.9 + 3.6 * T - 4.9 * T * T * 0.95; }
        if (y < 0.82) y = 0.82;
        p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
      }
      F.pts.geometry.attributes.position.needsUpdate = true;
    }
    for (const f of this.flags) {
      const p = f.geometry.attributes.position, b = f.userData.base;
      for (let i = 0; i < p.count; i++) {
        const x = b[i * 3], y = b[i * 3 + 1];
        p.setZ(i, Math.sin(x * 2.2 - t * 5 + f.userData.ph) * 0.12 * (x / 1.4) + Math.sin(y * 3 + t * 3) * 0.02 * x);
      }
      p.needsUpdate = true; f.geometry.computeVertexNormals();
    }
  }
}

// ---------- textures ----------
// the corridor mural: two children sitting on the ground, studying from one book
function muralTexture() {
  const [c, g] = cnv(1024, 560);
  const sky = g.createLinearGradient(0, 0, 0, 560); sky.addColorStop(0, '#f3e3c3'); sky.addColorStop(1, '#e7c98f'); g.fillStyle = sky; g.fillRect(0, 0, 1024, 560);
  g.fillStyle = '#d98b3a'; g.beginPath(); g.arc(820, 120, 70, 0, 7); g.fill();
  g.fillStyle = '#6b8e4e'; g.fillRect(0, 430, 1024, 130);
  const kid = (x, flip, shirt) => {
    g.save(); g.translate(x, 0); g.scale(flip, 1);
    g.fillStyle = '#7a4a2a'; g.beginPath(); g.arc(0, 255, 38, 0, 7); g.fill();                      // head
    g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(0, 240, 40, Math.PI, 0); g.fill();                 // hair
    g.fillStyle = shirt; g.beginPath(); g.moveTo(-45, 300); g.lineTo(45, 300); g.lineTo(55, 410); g.lineTo(-55, 410); g.closePath(); g.fill();
    g.fillStyle = '#2f3b5c'; g.fillRect(-60, 400, 150, 40);                                         // folded legs
    g.strokeStyle = '#7a4a2a'; g.lineWidth = 16; g.beginPath(); g.moveTo(35, 320); g.lineTo(95, 360); g.stroke();
    g.restore();
  };
  kid(400, 1, '#c0392b'); kid(620, -1, '#2e86c1');
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(470, 350); g.lineTo(510, 365); g.lineTo(550, 350); g.lineTo(550, 395); g.lineTo(510, 410); g.lineTo(470, 395); g.closePath(); g.fill();
  g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath(); g.moveTo(510, 365); g.lineTo(510, 410); g.stroke();
  g.fillStyle = '#4a3020'; g.font = 'italic 700 40px Georgia'; g.textAlign = 'center'; g.fillText('Learning is for everyone', 512, 520);
  return tex(c);
}
function scaleUV(g, s) { const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / s, p.getZ(i) / s); }

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

function emblemTexture() {
  const [c, g] = cnv(512, 452);
  g.fillStyle = '#ecdcbc'; g.fillRect(0, 0, 512, 452);
  g.fillStyle = '#1f4fa0'; g.fillRect(56, 10, 400, 330);
  g.strokeStyle = '#c9d6f0'; g.lineWidth = 6; g.strokeRect(70, 24, 372, 302);
  // stylised cross with rays
  g.fillStyle = '#e8edf7';
  g.save(); g.translate(256, 150);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillRect(-3, 40, 6, 70); }
  g.restore();
  g.fillRect(238, 60, 36, 200); g.fillRect(176, 112, 160, 34);
  g.font = '700 46px Georgia,serif'; g.textAlign = 'center'; g.fillText('1949', 256, 310);
  g.fillStyle = '#1f3f80'; g.font = '800 40px "Segoe UI",Arial'; g.fillText('EXCELLENCE & INTEGRITY', 256, 400);
  return tex(c);
}

function gateTexture() {
  const [c, g] = cnv(512, 352);
  g.clearRect(0, 0, 512, 352);
  g.fillStyle = '#c1121f';
  g.fillRect(0, 40, 512, 18); g.fillRect(0, 334, 512, 18); g.fillRect(0, 190, 512, 14);
  g.fillRect(0, 40, 16, 312); g.fillRect(496, 40, 16, 312);
  g.fillStyle = '#16181c'; g.fillRect(16, 214, 480, 46);
  for (let x = 30; x < 500; x += 22) {
    g.fillStyle = '#20232a'; g.fillRect(x, 50, 7, 290);
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(x - 4, 50); g.lineTo(x + 3.5, 18); g.lineTo(x + 11, 50); g.fill();
  }
  const t = tex(c); return t;
}

function clockTexture() {
  const [c, g] = cnv(256, 256);
  g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.fill();
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 8; g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 4 : 9; g.beginPath(); g.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); g.lineTo(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); g.stroke(); }
  g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50, 128 - 22); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 12, 128 - 82); g.stroke();
  return tex(c);
}

function campusBoardTexture() {
  const [c, g] = cnv(800, 400);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 800, 400);
  g.fillStyle = '#4c8a3c'; g.fillRect(18, 60, 520, 322);
  g.strokeStyle = '#e9f0d8'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(270, 382); g.lineTo(250, 260); g.lineTo(235, 130); g.lineTo(220, 60); g.moveTo(250, 260); g.lineTo(120, 250); g.moveTo(240, 180); g.lineTo(420, 175); g.lineTo(440, 330); g.stroke();
  g.fillStyle = '#d9c38a'; for (const [x, y, w, h] of [[90, 270, 60, 40], [150, 160, 70, 50], [300, 120, 80, 40], [330, 220, 70, 60], [460, 190, 50, 90], [60, 140, 50, 70]]) g.fillRect(x, y, w, h);
  g.fillStyle = '#f2c200'; g.fillRect(552, 60, 230, 322);
  g.fillStyle = '#1b1b1b'; g.font = '700 22px Arial';
  ['1 Admin Block', '2 Learning Centre', '3 Tata Auditorium', '4 Library', '5 Fr Enright Res.', '6 MDP Centre', '7 LC 2', '8 Intl. Centre', '9 New Hostel'].forEach((t, i) => g.fillText(t, 566, 96 + i * 32));
  g.fillStyle = '#1d3f8c'; g.font = '900 38px Georgia,serif'; g.fillText('XLRI CAMPUS MAP', 22, 44);
  return tex(c);
}

function indiaFlag() {
  const [c, g] = cnv(270, 180);
  g.fillStyle = '#ff9933'; g.fillRect(0, 0, 270, 60); g.fillStyle = '#ffffff'; g.fillRect(0, 60, 270, 60); g.fillStyle = '#138808'; g.fillRect(0, 120, 270, 60);
  g.strokeStyle = '#000080'; g.lineWidth = 3; g.beginPath(); g.arc(135, 90, 26, 0, 7); g.stroke();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(135, 90); g.lineTo(135 + Math.cos(a) * 26, 90 + Math.sin(a) * 26); g.lineWidth = 1.2; g.stroke(); }
  return tex(c);
}

function makeBust() {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.42, 0], [0.44, 0.08], [0.36, 0.14], [0.4, 0.3], [0.42, 0.5], [0.3, 0.62], [0.12, 0.68], [0.1, 0.78], [0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), MARBLE); torso.scale.set(1.35, 1, 0.75); g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), MARBLE); head.scale.set(0.95, 1.15, 1.05); head.position.y = 0.98; g.add(head);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
