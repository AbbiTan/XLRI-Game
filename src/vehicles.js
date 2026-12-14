// Parked vehicles, modelled in code: hatchbacks, sedans and SUVs of Indian roads, Activa-style
// scooters, commuter motorcycles and bicycles.
// Each vehicle type is merged into three instanced meshes (body+trim, glass, lamps). Body
// panels take the per-vehicle paint colour; trim parts keep their own colour, roughness and
// metalness through vertex attributes, so one material covers paint, rubber, chrome and plastic.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

class Parts {
  constructor() { this.g = { main: [], glass: [], light: [] }; }
  // geo in vehicle space (x forward, y up, z right); paint=1 takes the instance colour
  add(geo, { color = 0xffffff, paint = 0, rough = 0.5, metal = 0, kind = 'main' } = {}, matrix = null) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, c = new THREE.Color(color);
    const col = new Float32Array(n * 3), pm = new Float32Array(n), rm = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; pm[i] = paint; rm[i * 2] = rough; rm[i * 2 + 1] = metal; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPaint', new THREE.BufferAttribute(pm, 1)); g.setAttribute('aRM', new THREE.BufferAttribute(rm, 2));
    g.morphAttributes = {}; g.groups = [];
    this.g[kind].push(g); return g;
  }
  at(x, y, z, ry = 0, rx = 0, rz = 0) { return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), _s.set(1, 1, 1)); }
  // built facing +x; the campus data expects vehicles facing +z
  done() { const o = {}; for (const k in this.g) { o[k] = this.g[k].length ? mergeGeometries(this.g[k]) : null; o[k]?.rotateY(-Math.PI / 2); } return o; }
}

// a cylinder between two points
function tube(a, b, r, segs = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, segs, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
// side-profile extrusion (profile in x,y), centred on z, with rounded edges
function extrudeProfile(pts, width, bevel = 0.05, smooth = false, segs = 5) {
  const s = new THREE.Shape();
  if (smooth) { s.moveTo(pts[0][0], pts[0][1]); s.splineThru(pts.slice(1).map(([x, y]) => new THREE.Vector2(x, y))); s.closePath(); }
  else pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const d = Math.max(0.01, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 2, curveSegments: segs });
  g.translate(0, 0, -d / 2); return g;
}
function wheel(P, x, y, z, r, w, rimCol = 0xb9bcc0, spokes = 0) {
  const side = Math.sign(z) || 1;
  if (spokes) P.add(new THREE.TorusGeometry(r - w * 0.5, w * 0.5, 4, 20), { color: 0x161617, rough: 0.92 }, P.at(x, y, z)); // open ring tyre
  else {
    const tyre = new THREE.CylinderGeometry(r, r, w, r > 0.28 ? 20 : 14, 1); tyre.rotateX(Math.PI / 2);
    P.add(tyre, { color: 0x161617, rough: 0.92 }, P.at(x, y, z));
    const wall = new THREE.TorusGeometry(r - w * 0.28, w * 0.36, 4, r > 0.28 ? 20 : 14); P.add(wall, { color: 0x1d1d1f, rough: 0.9 }, P.at(x, y, z));
  }
  if (spokes) { // wire-spoke wheel: thin rim, hub, spokes
    const rim = new THREE.TorusGeometry(r * 0.8, 0.012, 3, 18); P.add(rim, { color: rimCol, rough: 0.3, metal: 0.9 }, P.at(x, y, z));
    for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2; P.add(tube([x, y, z - 0.03], [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, z + (i % 2 ? 0.02 : -0.02)], 0.004, 3), { color: rimCol, rough: 0.35, metal: 0.8 }); }
    const hub = new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10); hub.rotateX(Math.PI / 2); P.add(hub, { color: 0x8a8d90, rough: 0.4, metal: 0.7 }, P.at(x, y, z));
  } else { // pressed alloy disc with five spokes
    const disc = new THREE.CylinderGeometry(r * 0.66, r * 0.66, w * 0.5, 18); disc.rotateX(Math.PI / 2);
    P.add(disc, { color: 0x3a3c40, rough: 0.6, metal: 0.4 }, P.at(x, y, z + side * w * 0.3));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const sp = new THREE.BoxGeometry(r * 0.56, 0.05, 0.03); sp.translate(r * 0.3, 0, 0); sp.rotateZ(a); P.add(sp, { color: rimCol, rough: 0.3, metal: 0.85 }, P.at(x, y, z + side * w * 0.52)); }
    const ring = new THREE.TorusGeometry(r * 0.64, 0.022, 5, 22); P.add(ring, { color: rimCol, rough: 0.3, metal: 0.85 }, P.at(x, y, z + side * w * 0.52));
  }
}

// ---------- cars ----------
const CARS = {
  hatch: { L: 3.85, W: 1.70, wb: 2.45, r: 0.3, belt: 0.98, prof: { nb: [1.92, 0.34], nt: [1.96, 0.62], hf: [1.82, 0.8], cowl: [0.72, 0.98], rf: [-0.05, 1.47], rb: [-1.2, 1.5], tt: [-1.72, 1.36], tl: [-1.93, 0.95], rbm: [-1.92, 0.34] } },
  sedan: { L: 4.45, W: 1.70, wb: 2.6, r: 0.3, belt: 0.95, prof: { nb: [2.22, 0.34], nt: [2.26, 0.6], hf: [2.1, 0.78], cowl: [0.88, 0.94], rf: [0.08, 1.44], rb: [-1.05, 1.45], tt: [-1.72, 1.06], tl: [-2.22, 0.98], rbm: [-2.22, 0.36] } },
  suv: { L: 4.4, W: 1.82, wb: 2.68, r: 0.36, belt: 1.18, prof: { nb: [2.18, 0.42], nt: [2.22, 0.82], hf: [2.08, 1.02], cowl: [1.0, 1.16], rf: [0.42, 1.78], rb: [-1.98, 1.8], tt: [-2.12, 1.66], tl: [-2.2, 1.12], rbm: [-2.2, 0.42] } },
};

function carParts(type) {
  const BS = 0.07; // ExtrudeGeometry's bevel grows the side outline by this much
  const C = CARS[type], p = C.prof, P = new Parts(), hw = C.W / 2, axY = C.r, ra = C.r + 0.06 + BS, xf = C.wb / 2, xr = -C.wb / 2;
  const roofY = Math.max(p.rf[1], p.rb[1]) + BS;
  // body: side profile with wheel arches, extruded across the width
  const s = new THREE.Shape();
  s.moveTo(...p.rbm); s.lineTo(...p.tl); s.lineTo(...p.tt); s.lineTo(...p.rb); s.lineTo(...p.rf); s.lineTo(...p.cowl); s.lineTo(...p.hf); s.lineTo(...p.nt); s.lineTo(...p.nb);
  s.lineTo(xf + ra, axY); s.absarc(xf, axY, ra, 0, Math.PI, false); s.lineTo(xr + ra, axY); s.absarc(xr, axY, ra, 0, Math.PI, false); s.lineTo(p.rbm[0], axY); s.closePath();
  const bev = 0.08, d = C.W - bev * 2;
  const body = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: BS, bevelSegments: 3, curveSegments: 10 });
  body.translate(0, 0, -d / 2);
  const tumble = (y) => 1 - 0.17 * THREE.MathUtils.smoothstep(y, C.belt, roofY);
  const plan = (x) => 1 - 0.07 * THREE.MathUtils.smoothstep(Math.abs(x), C.L / 2 - 0.55, C.L / 2);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setZ(i, pos.getZ(i) * tumble(y) * plan(x)); }
  body.computeVertexNormals();
  P.add(body, { paint: 1, rough: 0.32, metal: 0.22 });
  const halfAt = (x, y) => hw * tumble(y) * plan(x);
  // glass: windscreen, rear glass and side windows, a hair proud of the body
  const quad = (a, b, inset, out) => {
    const za = halfAt(a[0], a[1]) * inset, zb = halfAt(b[0], b[1]) * inset;
    const g = new THREE.BufferGeometry(); const v = [a[0], a[1], -za, a[0], a[1], za, b[0], b[1], zb, a[0], a[1], -za, b[0], b[1], zb, b[0], b[1], -zb];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    const n = new THREE.Vector3(-(b[1] - a[1]), b[0] - a[0], 0).normalize().multiplyScalar(out); g.translate(n.x, n.y, 0); return g;
  };
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  P.add(quad(lerp2(p.cowl, p.rf, 0.04), lerp2(p.cowl, p.rf, 0.95), 0.86, -(BS + 0.012)), { kind: 'glass' });
  P.add(quad(lerp2(p.rb, p.tt, 0.06), lerp2(p.rb, p.tt, 0.94), 0.84, -(BS + 0.012)), { kind: 'glass' });
  const win = [lerp2(p.cowl, p.rf, 0.1), lerp2(p.cowl, p.rf, 0.86), lerp2(p.rb, p.tt, 0.12), lerp2(p.rb, p.tt, 0.88)];
  win[1][1] -= 0.05; win[2][1] -= 0.05; win[0] = [win[0][0] - 0.12, C.belt + 0.05]; win[3] = [win[3][0] + 0.1, C.belt + 0.05];
  for (const side of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(...win[0]); sh.lineTo(...win[1]); sh.lineTo(...win[2]); sh.lineTo(...win[3]); sh.closePath();
    const g = new THREE.ShapeGeometry(sh, 2); const gp = g.attributes.position;
    for (let i = 0; i < gp.count; i++) gp.setZ(i, side * (halfAt(gp.getX(i), gp.getY(i)) + 0.014));
    if (side < 0) g.index.array.reverse(); g.computeVertexNormals(); P.add(g, { kind: 'glass' });
    // black B-pillar strip over the glass
    const bx = (win[1][0] + win[2][0]) / 2 + (win[0][0] - win[3][0]) * 0.04;
    const bp = new THREE.BoxGeometry(0.09, roofY - C.belt - 0.08, 0.02); bp.rotateX(side * 0.17 * 0.6);
    P.add(bp, { color: 0x101012, rough: 0.35 }, P.at(bx, (roofY + C.belt) / 2 - 0.03, side * (halfAt(bx, (roofY + C.belt) / 2) + 0.02)));
    // mirror, door handle, side skirt shadow line
    const mir = new THREE.BoxGeometry(0.14, 0.1, 0.16); P.add(mir, { paint: 1, rough: 0.34, metal: 0.25 }, P.at(p.cowl[0] - 0.08, C.belt + 0.08, side * (halfAt(p.cowl[0], C.belt) + 0.1)));
    for (const hx of [p.cowl[0] - 0.55, (p.rf[0] + p.rb[0]) / 2 - 0.25]) P.add(new THREE.BoxGeometry(0.16, 0.03, 0.02), { color: 0x222224, rough: 0.4, metal: 0.4 }, P.at(hx, C.belt - 0.08, side * (halfAt(hx, C.belt - 0.08) + 0.012)));
    const sill = new THREE.BoxGeometry(xf - xr - ra * 2 - 0.05, 0.06, 0.02); P.add(sill, { color: 0x151517, rough: 0.6 }, P.at((xf + xr) / 2, axY + 0.04, side * (halfAt(0, axY) + 0.01)));
    // wheels
    for (const wx of [xf, xr]) wheel(P, wx, C.r, side * (hw - 0.17), C.r, 0.2);
  }
  // face: grille, bumper lip, number plates; lamps
  const nx = p.nt[0] + BS, ny = (p.nb[1] + p.nt[1]) / 2, tx = p.tl[0] - BS;
  P.add(new THREE.BoxGeometry(0.04, (p.nt[1] - p.nb[1]) * 0.45, C.W * 0.5), { color: 0x0e0e10, rough: 0.5, metal: 0.3 }, P.at(nx + 0.005, ny + 0.03, 0));
  P.add(new THREE.BoxGeometry(0.05, 0.07, C.W * 0.8), { color: 0x141416, rough: 0.7 }, P.at(p.nb[0] + BS, p.nb[1] - 0.02, 0));
  P.add(new THREE.BoxGeometry(0.02, 0.12, 0.5), { color: 0xf2f2ec, rough: 0.5 }, P.at(nx + 0.035, p.nb[1] + 0.12, 0));
  P.add(new THREE.BoxGeometry(0.02, 0.12, 0.5), { color: 0xf2f2ec, rough: 0.5 }, P.at(tx - 0.01, (p.tl[1] + p.rbm[1]) / 2, 0));
  for (const side of [-1, 1]) {
    const hl = new THREE.SphereGeometry(0.1, 10, 6); hl.scale(0.5, 0.6, 1.6);
    P.add(hl, { kind: 'light', color: 0xf8f6ee }, P.at((p.hf[0] + p.nt[0]) / 2 + BS, (p.hf[1] + p.nt[1]) / 2, side * hw * 0.68));
    const tlg = new THREE.BoxGeometry(0.05, 0.16, 0.28);
    P.add(tlg, { color: 0x8c0d0d, rough: 0.25 }, P.at(tx + 0.005, p.tl[1] - 0.02, side * hw * 0.72));
  }
  return P.done();
}

// ---------- two-wheelers ----------
function scooterParts() {
  const P = new Parts(), r = 0.25;
  P.add(extrudeProfile([[-0.78, 0.46], [-0.82, 0.62], [-0.66, 0.76], [-0.3, 0.78], [-0.02, 0.74], [0.06, 0.56], [0.02, 0.38], [-0.32, 0.32], [-0.62, 0.36]], 0.4, 0.06, true), { paint: 1, rough: 0.34, metal: 0.25 });
  P.add(extrudeProfile([[-0.7, 0.76], [-0.68, 0.84], [-0.45, 0.88], [-0.06, 0.86], [0.03, 0.79], [-0.02, 0.75]], 0.3, 0.035, true), { color: 0x141414, rough: 0.75 });
  P.add(new THREE.BoxGeometry(0.42, 0.07, 0.34), { color: 0x2a2a2c, rough: 0.8 }, P.at(0.24, 0.33, 0));
  P.add(extrudeProfile([[0.42, 0.3], [0.52, 0.3], [0.64, 0.56], [0.68, 0.86], [0.62, 1.0], [0.53, 1.02], [0.5, 0.86], [0.45, 0.56]], 0.46, 0.045, true), { paint: 1, rough: 0.34, metal: 0.25 });
  P.add(extrudeProfile([[0.46, 0.98], [0.64, 0.98], [0.7, 1.06], [0.62, 1.13], [0.48, 1.12], [0.44, 1.05]], 0.5, 0.04, true), { paint: 1, rough: 0.34, metal: 0.25 });
  P.add(tube([0.55, 1.1, -0.36], [0.55, 1.1, 0.36], 0.016, 6), { color: 0x1a1a1a, rough: 0.6, metal: 0.3 });
  for (const s of [-1, 1]) {
    P.add(tube([0.55, 1.1, s * 0.27], [0.55, 1.1, s * 0.38], 0.022, 8), { color: 0x101010, rough: 0.9 });
    P.add(tube([0.52, 1.1, s * 0.2], [0.48, 1.3, s * 0.27], 0.007, 4), { color: 0x222222, rough: 0.4, metal: 0.6 });
    const m = new THREE.SphereGeometry(0.05, 8, 6); m.scale(0.5, 0.75, 1.2); P.add(m, { color: 0x1a1a1a, rough: 0.4 }, P.at(0.48, 1.31, s * 0.28));
  }
  P.add(tube([0.62, r, 0], [0.56, 1.0, 0], 0.03, 8), { color: 0x2b2b2d, rough: 0.5, metal: 0.5 });
  const mg = new THREE.TorusGeometry(r + 0.04, 0.05, 6, 14, Math.PI * 0.8); mg.scale(1, 1, 0.9); P.add(mg, { paint: 1, rough: 0.34, metal: 0.25 }, P.at(0.62, r, 0, 0, 0, Math.PI * 0.1));
  wheel(P, 0.62, r, 0, r, 0.09); wheel(P, -0.58, r, 0, r, 0.1);
  P.add(tube([-0.2, 0.3, 0.18], [-0.72, 0.36, 0.2], 0.045, 8), { color: 0x2a2b2d, rough: 0.45, metal: 0.7 });
  const hl = new THREE.SphereGeometry(0.07, 10, 6); hl.scale(0.5, 0.8, 1.3); P.add(hl, { kind: 'light' }, P.at(0.7, 0.92, 0));
  P.add(new THREE.BoxGeometry(0.04, 0.06, 0.18), { color: 0x8c0d0d, rough: 0.25 }, P.at(-0.82, 0.62, 0));
  P.add(new THREE.BoxGeometry(0.015, 0.1, 0.2), { color: 0xf2f2ec, rough: 0.5 }, P.at(-0.83, 0.48, 0));
  return P.done();
}

function motorcycleParts() {
  const P = new Parts(), r = 0.31;
  const tank = new THREE.SphereGeometry(0.2, 14, 10); tank.scale(1.35, 0.8, 0.85); P.add(tank, { paint: 1, rough: 0.3, metal: 0.3 }, P.at(0.22, 0.86, 0));
  P.add(extrudeProfile([[-0.62, 0.8], [-0.6, 0.86], [-0.2, 0.88], [0.05, 0.86], [0.08, 0.8], [-0.55, 0.77]], 0.27, 0.035, true), { color: 0x121212, rough: 0.75 });
  P.add(extrudeProfile([[-0.5, 0.62], [-0.15, 0.78], [0.0, 0.62], [-0.2, 0.55]], 0.32, 0.03), { paint: 1, rough: 0.34, metal: 0.25 });
  P.add(new THREE.BoxGeometry(0.34, 0.3, 0.26), { color: 0x3b3c3f, rough: 0.5, metal: 0.6 }, P.at(0.12, 0.46, 0));
  for (let i = 0; i < 4; i++) P.add(new THREE.BoxGeometry(0.2, 0.012, 0.3), { color: 0x6c6e72, rough: 0.4, metal: 0.8 }, P.at(0.2, 0.56 + i * 0.035, 0));
  P.add(tube([0.12, 0.34, 0.16], [-0.78, 0.46, 0.18], 0.04, 10), { color: 0x9da1a6, rough: 0.2, metal: 0.95 });
  P.add(tube([0.4, 0.9, 0], [0.12, 0.4, 0], 0.025), { color: 0x2a2a2a, rough: 0.5, metal: 0.4 });
  P.add(tube([-0.5, 0.78, 0], [-0.62, r, 0.0], 0.02), { color: 0x2a2a2a, rough: 0.5, metal: 0.4 });
  for (const s of [-1, 1]) {
    P.add(tube([0.74, r, s * 0.07], [0.55, 0.98, s * 0.09], 0.022, 8), { color: 0xa9adb2, rough: 0.2, metal: 0.95 });
    P.add(tube([-0.6, r, s * 0.11], [-0.35, 0.78, s * 0.13], 0.022, 8), { color: 0x1d1d1f, rough: 0.5, metal: 0.4 });
  }
  P.add(tube([0.53, 1.04, -0.36], [0.53, 1.04, 0.36], 0.014, 6), { color: 0x8f9398, rough: 0.25, metal: 0.9 });
  for (const s of [-1, 1]) P.add(tube([0.53, 1.04, s * 0.28], [0.53, 1.04, s * 0.38], 0.02, 8), { color: 0x101010, rough: 0.9 });
  const hl = new THREE.CylinderGeometry(0.085, 0.08, 0.08, 14); hl.rotateZ(Math.PI / 2); P.add(hl, { color: 0x1a1a1a, rough: 0.4, metal: 0.5 }, P.at(0.68, 0.96, 0));
  const lens = new THREE.CircleGeometry(0.075, 14); lens.rotateY(Math.PI / 2); P.add(lens, { kind: 'light' }, P.at(0.725, 0.96, 0));
  const ff = new THREE.TorusGeometry(r + 0.03, 0.04, 5, 12, Math.PI * 0.55); ff.scale(1, 1, 1.2); P.add(ff, { paint: 1, rough: 0.34, metal: 0.25 }, P.at(0.74, r, 0, 0, 0, Math.PI * 0.2));
  const rf = new THREE.TorusGeometry(r + 0.04, 0.05, 5, 12, Math.PI * 0.6); rf.scale(1, 1, 1.4); P.add(rf, { color: 0x151515, rough: 0.5 }, P.at(-0.62, r, 0, 0, 0, Math.PI * 0.35));
  P.add(new THREE.BoxGeometry(0.05, 0.05, 0.12), { color: 0x8c0d0d, rough: 0.25 }, P.at(-0.92, 0.72, 0));
  wheel(P, 0.74, r, 0, r, 0.08, 0xb9bcc0, 14); wheel(P, -0.62, r, 0, r, 0.09, 0xb9bcc0, 14);
  return P.done();
}

function bicycleParts() {
  const P = new Parts(), r = 0.34, bb = [0, 0.32, 0], st = [-0.13, 0.86, 0], ht = [0.44, 0.84, 0], hb = [0.47, 0.72, 0], ra = [-0.43, r, 0], fa = [0.58, r, 0];
  const frame = { paint: 1, rough: 0.35, metal: 0.5 };
  P.add(tube(bb, st, 0.017), frame); P.add(tube(st, ht, 0.016), frame); P.add(tube(bb, hb, 0.019), frame);
  for (const s of [-1, 1]) { P.add(tube(bb, [ra[0], ra[1], s * 0.05], 0.011), frame); P.add(tube(st, [ra[0], ra[1], s * 0.05], 0.01), frame); P.add(tube([hb[0], hb[1], s * 0.03], [fa[0], fa[1], s * 0.05], 0.012), frame); }
  P.add(tube(hb, [0.47, 0.98, 0], 0.02), frame);
  P.add(tube([0.43, 1.02, -0.29], [0.43, 1.02, 0.29], 0.012), { color: 0x9a9da2, rough: 0.25, metal: 0.9 });
  P.add(tube([0.47, 0.98, 0], [0.43, 1.02, 0], 0.012), { color: 0x9a9da2, rough: 0.25, metal: 0.9 });
  for (const s of [-1, 1]) P.add(tube([0.43, 1.02, s * 0.2], [0.43, 1.02, s * 0.3], 0.018), { color: 0x111111, rough: 0.9 });
  P.add(tube(st, [-0.17, 0.98, 0], 0.012), { color: 0x9a9da2, rough: 0.25, metal: 0.9 });
  const sad = new THREE.SphereGeometry(0.1, 10, 6); sad.scale(1.3, 0.35, 0.65); P.add(sad, { color: 0x151515, rough: 0.6 }, P.at(-0.15, 1.0, 0));
  P.add(new THREE.TorusGeometry(0.09, 0.008, 4, 14), { color: 0x6b6e72, rough: 0.4, metal: 0.8 }, P.at(0, 0.32, 0.06));
  P.add(tube([0, 0.32, 0.07], [0.12, 0.2, 0.09], 0.01), { color: 0x2a2a2a, rough: 0.5, metal: 0.5 });
  P.add(new THREE.BoxGeometry(0.1, 0.02, 0.08), { color: 0x1a1a1a, rough: 0.8 }, P.at(0.12, 0.2, 0.13));
  for (const w of [ra, fa]) wheel(P, w[0], w[1], 0, r, 0.035, 0xa8acb0, 12);
  return P.done();
}

// one material for paint + trim: roughness/metalness per vertex, instance colour only where aPaint=1
function trimMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPaint;\nattribute vec2 aRM;\nvarying vec2 vRM;')
      .replace('#include <color_vertex>', `vColor = vec4(color, 1.0);
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aPaint);
        #endif
        vRM = aRM;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vRM.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vRM.y;');
  };
  m.customProgramCacheKey = () => 'vehtrim';
  return m;
}

export class Vehicles {
  constructor(group, nightMats) {
    this.group = group; this.meshes = [];
    this.mat = { main: trimMaterial(), glass: new THREE.MeshStandardMaterial({ color: 0x1b242b, roughness: 0.05, metalness: 0.75, side: THREE.DoubleSide }),
      light: new THREE.MeshStandardMaterial({ color: 0xf2efe4, emissive: 0xfff1c0, emissiveIntensity: 0, roughness: 0.25 }) };
    nightMats.push(this.mat.light);
    this.kinds = { hatch: carParts('hatch'), sedan: carParts('sedan'), suv: carParts('suv'), scooter: scooterParts(), moto: motorcycleParts(), cycle: bicycleParts() };
  }
  // list of [x, z, rotY, colour, tilt]; split into spatial cells so off-screen / far cells are skipped
  place(kind, list, cell = 48) {
    const cells = new Map();
    for (const v of list) { const k = `${Math.floor(v[0] / cell)},${Math.floor(v[1] / cell)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(v); }
    for (const sub of cells.values()) this.placeCell(kind, sub);
  }
  placeCell(kind, list) {
    const K = this.kinds[kind], col = new THREE.Color(), q2 = new THREE.Quaternion(), ax = new THREE.Vector3();
    for (const part of ['main', 'glass', 'light']) {
      if (!K[part]) continue;
      const im = new THREE.InstancedMesh(K[part], this.mat[part], list.length);
      list.forEach(([x, z, rot, c, tilt = 0], i) => {
        _q.setFromAxisAngle(_up, rot);
        if (tilt) { ax.set(0, 0, 1).applyQuaternion(_q); q2.setFromAxisAngle(ax, tilt); _q.premultiply(q2); } // leaning on the side stand
        _m.compose(_p.set(x, tilt ? Math.abs(Math.sin(tilt)) * 0.02 : 0, z), _q, _s.set(1, 1, 1)); im.setMatrixAt(i, _m);
        if (part === 'main') im.setColorAt(i, col.set(c));
      });
      if (kind === 'cycle') list.forEach((v, i) => { (v.parts ||= []).push([im, i]); });
      im.castShadow = part === 'main'; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'veh-' + kind + '-' + part;
      im.userData.far = kind === 'cycle' || kind === 'scooter' || kind === 'moto' ? 70 : part === 'main' ? 140 : 80;   // glass and lamps: too small to see past 80 m
      this.group.add(im); this.meshes.push(im);
    }
  }
  // any parked cycle can be ridden: hand back the nearest one within maxD and hide its instance (a real Bike takes its place)
  takeCycle(x, z, maxD = 1.6, peek = false) {
    let best = null, bd = maxD;
    for (const v of this.cycles || []) { if (v.gone) continue; const d = Math.hypot(v[0] - x, v[1] - z); if (d < bd) { bd = d; best = v; } }
    if (!best || peek) return best;
    best.gone = true;
    for (const [im, i] of best.parts || []) { im.getMatrixAt(i, _m); _m.scale(_s.set(0, 0, 0)); im.setMatrixAt(i, _m); im.instanceMatrix.needsUpdate = true; }
    return best;
  }
  update(dt, cam) {
    this.acc = (this.acc || 0) + dt; if (this.acc < 0.3) return; this.acc = 0;
    for (const m of this.meshes) m.visible = m.boundingSphere.center.distanceTo(cam) - m.boundingSphere.radius < m.userData.far;
  }
}
