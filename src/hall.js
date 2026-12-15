// Tata Auditorium, inside: a raked hall of about a thousand seats, a stage with a podium, and an
// induction talk in progress with the audience seated. It is a scene of its own; main.js swaps it in
// when she walks through the auditorium doors, and hands the player and camera this hall's collision
// and floor height (the seating rises towards the back, so the floor is not flat).
// Hall frame: x across (east), z from the stage (-z) to the rear doors (+z), y up, metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Collision } from './collision.js';
import { Character, MODELS } from './chars.js';

const AUDIENCE = MODELS.filter((m) => !/Chef|Worker|Doctor/.test(m));   // no uniforms or hats in the stalls
import * as TX from './textures.js';

const HW = 15;                    // half width of the hall
const ROWS = 23, RISE = 0.17;     // seat rows (1 m each) and the step between rows
const ROW0 = -8.5;                // front edge of the first row
const BACK = 19;                  // rear wall with the entrance doors
const STAGE_Z = -11, STAGE_Y = 1.1, PROS = -12.5, STAGE_BACK = -21;
const STAIR_D = 1.8, STAIRS = [[-12.6, -10.6], [10.6, 12.6]];   // steps up to the stage at both ends
const BLOCKS = [[-13.5, -6], [-4.5, 4.5], [6, 13.5]];            // seat blocks; aisles between and at the walls
const AISLES = [-14.25, -5.25, 5.25, 14.25];
const SEAT_W = 0.55, CEIL = 11.5;
const TOP = ROWS * RISE;          // height of the rear landing
export const HALL_DOOR = { x: 0, z: BACK - 0.9 };   // stand here (inside) to leave
// the balcony, as in the old single-screen halls: raked rows over the back of the stalls, reached by its own stairs
// (doors at the back of the stalls lead up; the doors at the back of the balcony lead down)
const BF = 7, B0 = 7.2, BR = 0.28, BROWS = 8, BZ0 = 8;   // parapet z, front aisle floor, rise per row, rows, first row z
const BTOP = B0 + BROWS * BR;                                // the rear walkway behind the last row
const BDOORS = [-11, 11];                                     // stair doors, x, on the rear wall (both levels)
export function balconyAt(x, z) { void x; return B0 + THREE.MathUtils.clamp((z - BZ0 + 0.5) * BR, 0, BROWS * BR); }

// floor height anywhere in the hall: flat stalls, a smooth ramp up the rows, the stage and its steps
export function groundAt(x, z) {
  if (z < STAGE_Z) return STAGE_Y;
  if (z < STAGE_Z + STAIR_D) for (const [a, b] of STAIRS) if (x > a && x < b) return STAGE_Y * (STAGE_Z + STAIR_D - z) / STAIR_D;
  return THREE.MathUtils.clamp((z - ROW0 - 0.5) * RISE, 0, TOP);
}

// world-space UVs so one texture tiles evenly over boxes of any size
export function worldUV(geo, s = 0.5) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [u, v] = ay > 0.5 ? [x, z] : ax > 0.5 ? [z, y] : [x, y];
    uv[i * 2] = u * s; uv[i * 2 + 1] = v * s;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
export const boxAt = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };

export function carpetTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#4a1c22'; g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 26; d[i] += n; d[i + 1] += n * 0.6; d[i + 2] += n * 0.6; }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(190,140,70,0.18)'; g.lineWidth = 3;   // a faint woven diamond pattern
  for (let k = -256; k < 512; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 256, 256); g.stroke(); g.beginPath(); g.moveTo(k + 256, 0); g.lineTo(k, 256); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// a curtain: a strip of vertical folds
function curtainGeo(w, h, fold = 0.42, depth = 0.13) {
  const g = new THREE.PlaneGeometry(w, h, Math.max(8, Math.round(w / fold * 6)), 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / fold * Math.PI * 2) * depth);
  g.computeVertexNormals(); return g;
}

export class Hall {
  constructor(quality) {
    this.q = quality;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0908);
    this.col = new Collision(); this.camCol = new Collision();
    this.level = 'stalls'; this.colS = this.col; this.colB = new Collision();
    this.groundAt = (x, z) => (this.level === 'balcony' ? balconyAt(x, z) : groundAt(x, z));
    // the camera stays under the balcony's soffit at the back of the stalls (2.8 m above the rear landing), and under the roof
    this.ceilAt = (x, z) => (this.level !== 'balcony' && z > BF - 0.3 ? B0 - 0.8 : CEIL - 0.3);
    this.door = HALL_DOOR; this.entry = { x: HALL_DOOR.x, z: HALL_DOOR.z - 2.4, bearing: 0 };
    this.title = 'Tata Auditorium'; this.sub = 'The induction talk has started. Find a seat, or press E at the doors to leave.';
    this.exitLabel = 'leave the auditorium';
    this.seats = []; this.people = []; this.mixers = []; this.takesSidekick = true;   // Abhinav walks in with her
    this.t = 0; this.phase = 'talk'; this.next = 14 + Math.random() * 8;
    this.build();
  }

  build() {
    const S = this.scene;
    const wood = TX.photo('Wood049_Color'), woodN = TX.photo('Wood049_NormalGL', { srgb: false });
    const M = {
      carpet: new THREE.MeshStandardMaterial({ map: carpetTexture(), roughness: 1 }),
      wood: new THREE.MeshStandardMaterial({ map: wood, normalMap: woodN, color: 0xd6a878, roughness: 0.55 }),
      stage: new THREE.MeshStandardMaterial({ map: wood, normalMap: woodN, color: 0x8a5e3c, roughness: 0.55 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x1b1615, roughness: 0.9 }),
      wall: new THREE.MeshStandardMaterial({ color: 0x3a2b24, roughness: 0.95 }),
      plaster: new THREE.MeshStandardMaterial({ map: TX.photo('Plaster001_Color'), color: 0xcfc4b2, roughness: 0.95 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0x8a1b28, roughness: 0.95 }),
      frame: new THREE.MeshStandardMaterial({ color: 0x2a2422, roughness: 0.55, metalness: 0.2 }),
      curtain: new THREE.MeshStandardMaterial({ color: 0x8c0f1d, roughness: 0.8, side: THREE.DoubleSide }),
      backdrop: new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: 1, side: THREE.DoubleSide }),
      gold: new THREE.MeshStandardMaterial({ color: 0xc09a52, roughness: 0.35, metalness: 0.7 }),
      cloth: new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.9 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffe2b0, emissiveIntensity: 2.2 }),
      step: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffc070, emissiveIntensity: 1.6 }),
    };
    for (const k of ['carpet']) M[k].map.repeat.set(1, 1);
    this.M = M;
    const add = (geo, mat, { shadow = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = receive; S.add(m); return m; };

    // ---- floor: stalls, one tier per row, rear landing ----
    const tiers = [boxAt(2 * HW, 0.02, ROW0 - STAGE_Z + 1, 0, -0.01, (STAGE_Z + ROW0 + 1) / 2)];
    for (let i = 1; i <= ROWS; i++) {
      const z0 = ROW0 + i, z1 = i === ROWS ? BACK : z0 + 1, h = i * RISE;
      tiers.push(boxAt(2 * HW, h, z1 - z0, 0, h / 2, (z0 + z1) / 2));
    }
    add(worldUV(mergeGeometries(tiers), 0.25), M.carpet, { shadow: false });
    // aisle step lights on every riser
    const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.035, 0.012), M.step, AISLES.length * ROWS); let k = 0;
    const mtx = new THREE.Matrix4();
    for (const ax of AISLES) for (let i = 1; i <= ROWS; i++) lights.setMatrixAt(k++, mtx.makeTranslation(ax, i * RISE - 0.07, ROW0 + i - 0.007));
    S.add(lights);

    // ---- seats: about a thousand, instanced (fabric + frame), all facing the stage ----
    const fab = mergeGeometries([boxAt(0.46, 0.09, 0.44, 0, 0.4, -0.02), boxAt(0.47, 0.58, 0.07, 0, 0.75, 0.22, 0.16)]);
    const frm = mergeGeometries([boxAt(0.05, 0.62, 0.5, 0.265, 0.31, 0.04), boxAt(0.05, 0.62, 0.5, -0.265, 0.31, 0.04),
      boxAt(0.07, 0.04, 0.5, 0.265, 0.64, 0.02), boxAt(0.07, 0.04, 0.5, -0.265, 0.64, 0.02), boxAt(0.48, 0.6, 0.025, 0, 0.74, 0.27, 0.16)]);
    for (let i = 0; i < ROWS; i++) {
      const y = i * RISE, z = ROW0 + i + 0.58;
      for (const [a, b] of BLOCKS) {
        const n = Math.floor((b - a) / SEAT_W), x0 = (a + b) / 2 - (n - 1) * SEAT_W / 2;
        for (let j = 0; j < n; j++) this.seats.push({ x: x0 + j * SEAT_W, y, z, row: i, taken: false, heading: Math.PI, hip: 0.49, clip: 'SitIdle' });
      }
    }
    for (let i = 0; i < BROWS; i++) {
      const y = B0 + (i + 1) * BR, z = BZ0 + i + 0.58;
      for (const [a, b] of BLOCKS) {
        const n = Math.floor((b - a) / SEAT_W), x0 = (a + b) / 2 - (n - 1) * SEAT_W / 2;
        for (let j = 0; j < n; j++) this.seats.push({ x: x0 + j * SEAT_W, y, z, row: 100 + i, level: 'balcony', taken: false, heading: Math.PI, hip: 0.49, clip: 'SitIdle' });
      }
    }
    const fabM = new THREE.InstancedMesh(fab, M.fabric, this.seats.length), frmM = new THREE.InstancedMesh(frm, M.frame, this.seats.length);
    this.seats.forEach((s, i) => { mtx.makeTranslation(s.x, s.y, s.z); fabM.setMatrixAt(i, mtx); frmM.setMatrixAt(i, mtx); });
    for (const m of [fabM, frmM]) { m.castShadow = m.receiveShadow = true; S.add(m); }

    // ---- walls: dark acoustic panels behind warm wooden fins, the rear wall with the doors ----
    const len = BACK - PROS;
    for (const s of [-1, 1]) {
      const w = add(new THREE.PlaneGeometry(len, CEIL), M.wall, { shadow: false });
      w.position.set(s * HW, CEIL / 2, (BACK + PROS) / 2); w.rotation.y = -s * Math.PI / 2;
    }
    const fins = []; for (const s of [-1, 1]) for (let z = PROS + 0.6; z < BACK - 0.3; z += 0.8) {
      const y0 = groundAt(s * HW * 0.99, z) + 0.9; fins.push(boxAt(0.12, CEIL - 1.6 - y0, 0.26, s * (HW - 0.13), (y0 + CEIL - 1.6) / 2, z));
    }
    // wainscot: a wooden dado along both walls, stepping up with the rows
    for (const s of [-1, 1]) for (let z = PROS; z < BACK; z += 1) { const y0 = groundAt(s * HW * 0.99, z + 0.5); fins.push(boxAt(0.08, 0.9, 1.0, s * (HW - 0.04), y0 + 0.45, z + 0.5)); }
    add(worldUV(mergeGeometries(fins), 0.5), M.wood);
    const rear = add(new THREE.PlaneGeometry(2 * HW, CEIL), M.wood, { shadow: false }); rear.position.set(0, CEIL / 2, BACK); rear.rotation.y = Math.PI;
    rear.geometry = worldUV(rear.geometry.rotateY(Math.PI).translate(0, CEIL / 2, BACK), 0.5); rear.position.set(0, 0, 0); rear.rotation.y = 0;
    // doors, push bars and the exit sign
    const doorMat = new THREE.MeshStandardMaterial({ map: wood, color: 0x5a3622, roughness: 0.5 });
    for (const s of [-1, 1]) {
      const d = add(new THREE.BoxGeometry(1.15, 2.4, 0.08), doorMat); d.position.set(s * 0.6, TOP + 1.2, BACK - 0.05);
      const bar = add(new THREE.BoxGeometry(0.8, 0.05, 0.05), M.gold); bar.position.set(s * 0.6, TOP + 1.05, BACK - 0.12);
    }
    const frameD = add(mergeGeometries([boxAt(2.6, 0.14, 0.16, 0, TOP + 2.47, BACK - 0.06), boxAt(0.14, 2.5, 0.16, -1.23, TOP + 1.25, BACK - 0.06), boxAt(0.14, 2.5, 0.16, 1.23, TOP + 1.25, BACK - 0.06)]), M.dark);
    void frameD;
    const exitT = TX.signTexture([{ text: 'EXIT', font: '900 150px "Segoe UI",Arial', color: '#eaffea' }], { bg: '#0f7a35', w: 512, h: 200 }).texture;
    const exitS = add(new THREE.PlaneGeometry(0.9, 0.35), new THREE.MeshStandardMaterial({ map: exitT, emissiveMap: exitT, emissive: 0xffffff, emissiveIntensity: 1.4 }), { shadow: false });
    exitS.position.set(0, TOP + 2.85, BACK - 0.1); exitS.rotation.y = Math.PI;
    // projection booth window
    const booth = add(new THREE.PlaneGeometry(4, 0.9), new THREE.MeshStandardMaterial({ color: 0x0c0d10, emissive: 0x3a4a66, emissiveIntensity: 0.6, roughness: 0.1 }), { shadow: false });
    booth.position.set(0, 11.0, BACK - 0.02); booth.rotation.y = Math.PI;

    this.balcony(M, add, mtx);

    // ---- ceiling: dark deck with pale acoustic clouds and rows of downlights ----
    const ceil = add(new THREE.PlaneGeometry(2 * HW, BACK - STAGE_BACK), M.dark, { shadow: false }); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, CEIL, (BACK + STAGE_BACK) / 2);
    const clouds = [], downs = [];
    for (let c = 0; c < 6; c++) {
      const z = -9 + c * 4.6, y = 9.4 + c * 0.22;
      clouds.push(boxAt(2 * HW - 2.4, 0.18, 3.6, 0, y, z, -0.08));
      for (let i = 0; i < 12; i++) downs.push([-12.1 + i * 2.2, y - 0.17, z + (i % 2 ? 0.9 : -0.9)]);
    }
    add(mergeGeometries(clouds), M.plaster, { shadow: false });
    const dl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14), M.lamp, downs.length);
    downs.forEach((p, i) => dl.setMatrixAt(i, mtx.makeTranslation(...p))); S.add(dl);
    // wall washers
    const wash = []; for (const s of [-1, 1]) for (let z = -7; z < BACK; z += 5.6) wash.push(boxAt(0.1, 0.5, 0.9, s * (HW - 0.3), CEIL - 1.3, z));
    add(mergeGeometries(wash), M.lamp, { shadow: false });

    // ---- stage, apron, steps, proscenium, curtains, screen ----
    add(worldUV(boxAt(26, STAGE_Y, STAGE_BACK * -1 + PROS, 0, STAGE_Y / 2, (STAGE_BACK + PROS) / 2), 0.35), M.stage);
    add(worldUV(boxAt(2 * HW, STAGE_Y, PROS * -1 + STAGE_Z, 0, STAGE_Y / 2, (PROS + STAGE_Z) / 2), 0.35), M.stage);
    add(boxAt(2 * HW + 0.02, STAGE_Y - 0.06, 0.04, 0, (STAGE_Y - 0.06) / 2, STAGE_Z + 0.02), M.dark);   // dark apron face
    const steps = []; for (const [a, b] of STAIRS) for (let i = 0; i < 6; i++) { const h = STAGE_Y * (i + 1) / 6; steps.push(boxAt(b - a, h, STAIR_D / 6, (a + b) / 2, h / 2, STAGE_Z + STAIR_D - (i + 0.5) * STAIR_D / 6)); }
    add(worldUV(mergeGeometries(steps), 0.35), M.stage);
    const pros = [boxAt(HW - 11, CEIL, 0.6, -(HW + 11) / 2, CEIL / 2, PROS), boxAt(HW - 11, CEIL, 0.6, (HW + 11) / 2, CEIL / 2, PROS), boxAt(22, CEIL - 8, 0.6, 0, (CEIL + 8) / 2, PROS)];
    add(worldUV(mergeGeometries(pros), 0.5), M.wood);
    add(mergeGeometries([boxAt(22.6, 0.25, 0.7, 0, 8, PROS + 0.05), boxAt(0.25, 8 - STAGE_Y, 0.7, -11.2, (8 + STAGE_Y) / 2, PROS + 0.05), boxAt(0.25, 8 - STAGE_Y, 0.7, 11.2, (8 + STAGE_Y) / 2, PROS + 0.05)]), M.gold);
    for (const s of [-1, 1]) { const c = add(curtainGeo(3.2, 8 - STAGE_Y), M.curtain); c.position.set(s * 9.35, (8 + STAGE_Y) / 2, PROS - 0.45); }
    const val = add(curtainGeo(22, 1.3, 0.55, 0.1), M.curtain); val.position.set(0, 7.3, PROS - 0.4);
    const back = add(curtainGeo(26, CEIL - STAGE_Y, 0.6, 0.12), M.backdrop); back.position.set(0, (CEIL + STAGE_Y) / 2, STAGE_BACK + 0.4);
    for (const s of [-1, 1]) for (const z of [-15, -18]) { const leg = add(curtainGeo(2.2, 8, 0.5, 0.1), M.backdrop); leg.position.set(s * 11.6, 4 + STAGE_Y, z); }
    const scr = TX.signTexture([
      { text: 'XLRI', font: '900 230px Georgia,serif', color: '#ffffff' },
      { text: 'Xavier School of Management, Jamshedpur', font: '600 66px Georgia,serif', color: '#e9d7a8' },
      { text: 'INDUCTION PROGRAMME', font: '700 92px "Segoe UI",Arial', color: '#ffffff' },
      { text: 'For the greater good', font: 'italic 500 60px Georgia,serif', color: '#c9d6ff' },
    ], { bg: '#132a5c', w: 1600, h: 900 }).texture;
    const screen = add(new THREE.PlaneGeometry(12, 6.75), new THREE.MeshStandardMaterial({ map: scr, emissiveMap: scr, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.9 }), { shadow: false });
    screen.position.set(0, STAGE_Y + 2.3 + 3.375, STAGE_BACK + 0.9);
    // podium, panel table, chairs, flowers
    const pod = new THREE.Group(); pod.position.set(7.2, STAGE_Y, -14.2); pod.rotation.y = -0.25; S.add(pod);
    const podT = TX.signTexture([{ text: 'XLRI', font: '900 120px Georgia,serif', color: '#e9d7a8' }], { bg: '#4a2a18', w: 512, h: 256 }).texture;
    const pb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.6), M.wood); pb.position.y = 0.575; pb.castShadow = true; pod.add(pb);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshStandardMaterial({ map: podT, roughness: 0.5 })); pl.position.set(0, 0.75, 0.305); pod.add(pl);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4), M.frame); mic.position.set(0.2, 1.3, 0.1); mic.rotation.x = 0.5; pod.add(mic);
    add(boxAt(5.2, 0.76, 0.9, -3, STAGE_Y + 0.38, -16.4), M.cloth);
    for (const s of [-1, 1]) {
      const pot = add(new THREE.CylinderGeometry(0.32, 0.25, 0.5, 14), M.gold); pot.position.set(s * 10.2, STAGE_Y + 0.25, -11.9);
      const bush = add(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: 0.9, flatShading: true })); bush.position.set(s * 10.2, STAGE_Y + 0.95, -11.9);
      for (let i = 0; i < 9; i++) { const f = add(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({ color: 0xf29a1c, roughness: 0.7 })); const a = i * 2.4; f.position.set(s * 10.2 + Math.cos(a) * 0.45, STAGE_Y + 1.0 + Math.sin(i) * 0.3, -11.9 + Math.sin(a) * 0.45); }
    }
    this.stageChairs = [-4.8, -3.6, -2.4, -1.2].map((x) => {
      add(mergeGeometries([boxAt(0.5, 0.1, 0.5, x, STAGE_Y + 0.45, -17.2), boxAt(0.5, 0.75, 0.08, x, STAGE_Y + 0.85, -17.47)]), M.fabric);
      return { x, y: STAGE_Y, z: -17.2 };
    });

    // ---- light: house lights at about two thirds, a warm stage wash, the screen's glow ----
    S.add(new THREE.HemisphereLight(0xffe2c0, 0x3a2420, 0.9));
    const spot = (x, y, z, tx, ty, tz, I, shadow) => {
      const l = new THREE.SpotLight(0xfff0dc, I, 45, 0.42, 0.7, 1.5); l.position.set(x, y, z); l.target.position.set(tx, ty, tz);
      if (shadow && this.q.shadows) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.03; }
      S.add(l); S.add(l.target); return l;
    };
    spot(0, 10.5, -3, 0, STAGE_Y, -15, 340, true);
    spot(-8, 10.5, -4, -4, STAGE_Y, -16, 300); spot(8, 10.5, -4, 6, STAGE_Y, -14, 340);
    for (const [x, z] of [[-8, -2], [8, -2], [-8, 9], [8, 9], [0, 15]]) { const p = new THREE.PointLight(0xffd6a0, 55, 30, 1.2); p.position.set(x, 9.2, z); S.add(p); }
    const glow = new THREE.PointLight(0x8aa4ff, 12, 18, 1.5); glow.position.set(0, 5, -18.5); S.add(glow);

    // ---- collision: walls for the camera; walls, stage edge and seat blocks for her ----
    const outline = [[-HW, BACK], [HW, BACK], [HW, PROS], [13, PROS], [13, STAGE_BACK], [-13, STAGE_BACK], [-13, PROS], [-HW, PROS]];
    for (const c of [this.col, this.camCol]) { c.addPolygon(outline, { solid: false }); for (const g of [-1, 1]) c.addPolygon([[g * 11, PROS - 0.3], [g * HW, PROS - 0.3], [g * HW, PROS + 0.3], [g * 11, PROS + 0.3]]); }   // the arch's side walls
    const C = this.col;
    C.addSegment([STAIRS[0][1], STAGE_Z], [STAIRS[1][0], STAGE_Z]); C.addSegment([-HW, STAGE_Z], [STAIRS[0][0], STAGE_Z]); C.addSegment([STAIRS[1][1], STAGE_Z], [HW, STAGE_Z]);
    for (const [a, b] of STAIRS) for (const x of [a, b]) C.addSegment([x, STAGE_Z], [x, STAGE_Z + STAIR_D]);
    for (const [a, b] of BLOCKS) C.addPolygon([[a, ROW0], [b, ROW0], [b, ROW0 + ROWS], [a, ROW0 + ROWS]]);
    C.addCircle(7.2, -14.2, 0.6); C.addPolygon([[-5.7, -15.9], [-0.3, -15.9], [-0.3, -17.6], [-5.7, -17.6]]);
    for (const s of [-1, 1]) C.addCircle(s * 10.2, -11.9, 0.45);
  }

  // ---- the balcony: tiers on a deep deck, a plaster parapet with a brass rail and a gilded fascia, lamps underneath ----
  balcony(M, add, mtx) {
    const tiers = [boxAt(2 * HW, 0.45, BZ0 - BF, 0, B0 - 0.225, (BF + BZ0) / 2)];
    for (let i = 0; i < BROWS; i++) { const top = B0 + (i + 1) * BR, bot = B0 - 0.45 + i * BR * 0.6; tiers.push(boxAt(2 * HW, top - bot, 1, 0, (top + bot) / 2, BZ0 + i + 0.5)); }
    tiers.push(boxAt(2 * HW, BTOP - (B0 - 0.45 + BROWS * BR * 0.6), BACK - BZ0 - BROWS, 0, (BTOP + B0 - 0.45 + BROWS * BR * 0.6) / 2, (BZ0 + BROWS + BACK) / 2));
    add(worldUV(mergeGeometries(tiers), 0.25), M.carpet, { shadow: false });
    add(boxAt(2 * HW, 0.06, BACK - BF, 0, B0 - 0.48, (BF + BACK) / 2), M.plaster, { shadow: false });   // soffit
    // parapet, rail, fascia with a gold band
    add(worldUV(boxAt(2 * HW, 0.95, 0.22, 0, B0 + 0.475, BF + 0.11), 0.5), M.plaster);
    add(boxAt(2 * HW, 0.07, 0.3, 0, B0 + 0.98, BF + 0.11), M.gold);
    add(worldUV(boxAt(2 * HW, 0.75, 0.16, 0, B0 - 0.6, BF + 0.02), 0.5), M.wood);
    add(boxAt(2 * HW, 0.08, 0.18, 0, B0 - 0.25, BF + 0.01), M.gold);
    // lamps under the deck, for the rear stalls
    const under = []; for (let z = BF + 1.5; z < BACK - 1; z += 3) for (let x = -12; x <= 12; x += 4) under.push([x, B0 - 0.52, z]);
    const ul = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), M.lamp, under.length);
    under.forEach((p, i) => ul.setMatrixAt(i, mtx.makeTranslation(...p))); this.scene.add(ul);
    // aisle step lights on the balcony risers
    const steps = []; for (const ax of AISLES) for (let i = 0; i < BROWS; i++) steps.push([ax, B0 + (i + 1) * BR - 0.07, BZ0 + i - 0.007]);
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.035, 0.012), M.step, steps.length);
    steps.forEach((p, i) => sl.setMatrixAt(i, mtx.makeTranslation(...p))); this.scene.add(sl);
    // stair doors: up from the back of the stalls, down from the back of the balcony
    const doorMat = new THREE.MeshStandardMaterial({ map: M.wood.map, color: 0x5a3622, roughness: 0.5 });
    const sign = (text, x, y) => {
      const t = TX.signTexture([{ text, font: '900 120px "Segoe UI",Arial', color: '#eaffea' }], { bg: '#0f7a35', w: 640, h: 200 }).texture;
      const m = add(new THREE.PlaneGeometry(1.3, 0.4), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.3 }), { shadow: false }); m.position.set(x, y, BACK - 0.1); m.rotation.y = Math.PI;
    };
    for (const x of BDOORS) for (const [y0, text] of [[TOP, 'BALCONY ↑'], [BTOP, 'STALLS ↓']]) {
      add(boxAt(1.2, 2.3, 0.08, x, y0 + 1.15, BACK - 0.05), doorMat);
      add(mergeGeometries([boxAt(1.5, 0.12, 0.14, x, y0 + 2.36, BACK - 0.06), boxAt(0.12, 2.36, 0.14, x - 0.69, y0 + 1.18, BACK - 0.06), boxAt(0.12, 2.36, 0.14, x + 0.69, y0 + 1.18, BACK - 0.06)]), M.dark);
      sign(text, x, y0 + 2.75);
    }
    // the balcony level's collision: the walls, the parapet, its seat blocks
    const C = this.colB;
    C.addPolygon([[-HW, BACK], [HW, BACK], [HW, BF + 0.25], [-HW, BF + 0.25]], { solid: false });
    for (const [a, b] of BLOCKS) C.addPolygon([[a, BZ0], [b, BZ0], [b, BZ0 + BROWS], [a, BZ0 + BROWS]]);
  }

  // which level she is on: the player's collision follows (this.col is read each step through the getter below)
  setLevel(l) { this.level = l; }
  get col() { return this.level === 'balcony' ? this.colB : this.colS; }
  set col(c) { this.colS = c; }
  // a stair door within reach: where it leads
  levelDoorAt(x, z) {
    if (z < BACK - 1.6) return null;
    for (const dx of BDOORS) if (Math.abs(x - dx) < 1.1) {
      const up = this.level !== 'balcony';
      return { label: up ? 'go up to the balcony' : 'go down to the stalls', to: up ? 'balcony' : 'stalls', x: dx * 0.8, z: BACK - 2.2, bearing: 180 };
    }
    return null;
  }

  // the audience, a speaker at the podium and the panel on stage (after characters have loaded)
  populate(n = 48) {
    const S = this.scene, pick = (a) => a[Math.floor(Math.random() * a.length)];
    const person = (model, x, y, z, rot, clip, opts, shadow = true) => {
      const c = new Character(model, opts); c.root.position.set(x, y, z); c.root.rotation.y = rot; S.add(c.root);
      if (!shadow) c.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      const a = c.play(clip); if (a) a.time = Math.random() * a.getClip().duration;
      this.people.push(c); return c;
    };
    // fill the front and middle rows more than the back, the centre block more than the sides
    for (const s of this.seats.filter((q) => q.level === 'balcony' && Math.random() < 0.05 + n / 2600)) { s.taken = true; person(pick(AUDIENCE), s.x, s.y, s.z, Math.PI, Math.random() < 0.3 ? 'SitTalk' : 'SitIdle', undefined, false); }
    const free = this.seats.filter((s) => s.row < 100);
    for (let i = 0; i < n && free.length; i++) {
      let s; for (let tries = 0; tries < 20; tries++) { s = free[Math.floor(Math.random() * free.length)]; if (Math.random() < 1.25 - s.row / 30 - Math.abs(s.x) / 34) break; }
      if (s.taken) { i--; free.splice(free.indexOf(s), 1); continue; }
      s.taken = true; free.splice(free.indexOf(s), 1);
      person(pick(AUDIENCE), s.x, s.y, s.z, Math.PI, Math.random() < 0.3 ? 'SitTalk' : 'SitIdle', undefined, false);
    }
    // Arjun found a seat in the centre block, sixth row
    const aj = this.seats.find((s) => s.row === 5 && Math.abs(s.x - 0.275) < 0.1) || this.seats[200];
    aj.taken = true; this.ajSeat = aj; this.arjun = person('Hero_Arjun', aj.x, aj.y + 0.06, aj.z, Math.PI, 'SitIdle', { height: 1.76 }, false);
    this.speaker = person('Suit_Male', 7.0, STAGE_Y, -14.85, -0.25, 'Talk');
    for (const [i, ch] of this.stageChairs.entries()) if (i !== 2) person(i % 2 ? 'Suit_Female' : 'OldClassy_Male', ch.x, ch.y, ch.z + 0.02, 0, 'SitIdle');
  }

  // when Abhinav comes in with her, the Abhinav who was already seated in row 6 is not needed
  sidekickIn(on) { if (!this.arjun) return; this.arjun.root.visible = !on; this.ajSeat.taken = !on; this.arjunAway = on; }
  // the free seat next to hers (same row, same block), his clip there
  seatBeside(seat) {
    for (const dx of [SEAT_W, -SEAT_W]) {
      const s = this.seats.find((q) => !q.taken && q.row === seat.row && Math.abs(q.x - seat.x - dx) < 0.05);
      if (s) { s.sideClip = 'SitIdle'; return s; }
    }
    return null;
  }

  // the seated view: over her right shoulder, towards the stage
  seatView(seat) {
    return { pos: new THREE.Vector3(seat.x + 0.6, seat.y + 2.25, seat.z + 2.0), at: new THREE.Vector3(seat.x * 0.35, STAGE_Y + 2.4, -15.5), k: 2.2 };
  }

  // people whose heads would fill the seated view (the row behind her) step out of shot while she sits
  clearView(pos, r = 1.6) { for (const c of this.people) { const q = c.root.position; c.root.visible = Math.hypot(q.x - pos.x, q.z - pos.z) > r && !(c === this.arjun && this.arjunAway); } }
  showAll() { for (const c of this.people) c.root.visible = !(c === this.arjun && this.arjunAway); }

  nearestSeat(x, z, maxD = 1.7) {
    let best = null, bd = maxD;
    for (const s of this.seats) { if (s.taken || (s.level === 'balcony') !== (this.level === 'balcony')) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  aisleBeside(seat) {
    const ax = AISLES.reduce((a, b) => (Math.abs(b - seat.x) < Math.abs(a - seat.x) ? b : a));
    return { x: ax, z: seat.z - 0.08 };
  }

  // talk, then applause; returns 'applause' on the frame the audience starts clapping
  update(dt, near) {
    this.t += dt; let ev = null;
    if (this.t > this.next) {
      if (this.phase === 'talk') {
        this.phase = 'applause'; this.next = this.t + 4.5; ev = 'applause';
        this.speaker?.play('Idle', { fade: 0.5 }); this.arjun?.play('SitClap', { fade: 0.4 });
        this.arjun?.root.position.setY(this.arjun.root.position.y - 0.13);
      } else {
        this.phase = 'talk'; this.next = this.t + 22 + Math.random() * 14;
        this.speaker?.play('Talk', { fade: 0.5 }); this.arjun?.play('SitIdle', { fade: 0.5 });
        this.arjun?.root.position.setY(this.arjun.root.position.y + 0.13);
      }
    }
    // full-rate animation close by, every other frame further away
    this.frame = (this.frame || 0) + 1;
    for (let i = 0; i < this.people.length; i++) {
      const c = this.people[i]; const d = near ? c.root.position.distanceToSquared(near) : 0;
      if (d < 400 || (i + this.frame) % 2 === 0) c.update(d < 400 ? dt : dt * 2);
    }
    return ev;
  }
}
