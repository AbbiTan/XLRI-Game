// A case-discussion classroom in the Learning Centre: four tiers of long desks with name cards facing a
// lecture floor, a whiteboard and a projector screen, a professor mid-session and students in their seats.
// Same interface as the auditorium (hall.js), so main.js swaps it in the same way.
// The scene: Abhinav has kept her a seat in the second row; the professor moves between the lectern, the
// class and the whiteboard (and writes the session's frame up as he goes), and the class plays out in lines.
// Room frame: x across, z from the front wall (-z) to the back wall with the door (+z), y up, metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Collision } from './collision.js';
import { Character, MODELS } from './chars.js';
import { worldUV, boxAt, carpetTexture } from './hall.js';
import * as TX from './textures.js';
import { windowMaterial } from './interiors.js';

const HW = 9, FRONT = -7, BACK = 9, CEIL = 4.6;
const TIERS = 4, T0 = -1.5, TD = 2.2, RISE = 0.32;   // tier i spans z T0+i*TD .. +TD, floor i*RISE
const DX = 7;                                          // desks span x -DX..DX; side aisles beyond
const TOP = TIERS * RISE;
const SEAT_DX = 0.9;
const STUDENTS = MODELS.filter((m) => !/Chef|Worker|Doctor|OldClassy/.test(m));
const NAMES = ['Aarav', 'Ananya', 'Rohan', 'Ishita', 'Kabir', 'Meera', 'Vikram', 'Sneha', 'Arjun', 'Priya', 'Siddharth', 'Nandini', 'Karan', 'Tanvi', 'Rahul', 'Diya'];

const tierOf = (z) => THREE.MathUtils.clamp(Math.floor((z - T0) / TD), 0, TIERS);
export function classGround(x, z) {
  if (z < T0) return 0;
  if (Math.abs(x) > DX) return THREE.MathUtils.clamp(((z - T0) / TD - 0.5) * RISE, 0, TOP);   // aisles: a smooth ramp
  return Math.min(tierOf(z), TIERS) * RISE;                                                    // rows: flat tiers
}

function nameAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, 512, 512);
  NAMES.forEach((n, i) => {
    const x = (i % 4) * 128, y = Math.floor(i / 4) * 128;
    g.fillStyle = '#1d3f8c'; g.fillRect(x, y + 6, 128, 10);
    g.fillStyle = '#1b1b1f'; g.font = '700 30px "Segoe UI",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 64, y + 64, 120);
    g.font = '500 16px "Segoe UI",Arial'; g.fillStyle = '#555'; g.fillText('PGDM (BM)', x + 64, y + 98);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Classroom {
  constructor(quality) {
    this.q = quality;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0d0c0b);
    this.col = new Collision(); this.camCol = new Collision();
    this.groundAt = classGround;
    this.door = { x: 7.9, z: BACK - 0.8 };                 // stand here (inside) to leave
    this.entry = { x: 7.9, z: BACK - 2.0, bearing: 0 };
    this.title = 'LH1, Learning Centre 1'; this.sub = 'Class is on. Abhinav kept you a seat in the second row, middle. Or press E at the door to leave.';
    this.exitLabel = 'leave the classroom';
    this.seats = []; this.people = []; this.t = 0; this.takesSidekick = true;
    this.build();
  }

  build() {
    const S = this.scene, mtx = new THREE.Matrix4();
    const wood = TX.photo('Wood049_Color'), woodN = TX.photo('Wood049_NormalGL', { srgb: false });
    const M = {
      carpet: new THREE.MeshStandardMaterial({ map: carpetTexture(), color: 0x6f7fa0, roughness: 1 }),   // blue-grey carpet
      desk: new THREE.MeshStandardMaterial({ map: wood, normalMap: woodN, color: 0xc89a66, roughness: 0.45 }),
      panel: new THREE.MeshStandardMaterial({ map: wood, color: 0x7a5236, roughness: 0.6 }),
      wall: new THREE.MeshStandardMaterial({ map: TX.photo('Plaster001_Color'), color: 0xe9e3d6, roughness: 0.95 }),
      ceil: new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 1 }),
      chair: new THREE.MeshStandardMaterial({ color: 0x1f2a3d, roughness: 0.8 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: 0.35, metalness: 0.8 }),
      board: new THREE.MeshStandardMaterial({ color: 0xf4f5f2, roughness: 0.25 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 1.8 }),
      view: windowMaterial('10_scholar_and_east_road', 0.52, 0.03, 0.46, 0.45, 1),
      dark: new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.8 }),
    };
    this.M = M;
    const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; S.add(m); return m; };

    // floor: lecture floor, four tiers, rear landing
    const fl = [boxAt(2 * HW, 0.02, T0 - FRONT, 0, -0.01, (FRONT + T0) / 2)];
    for (let i = 1; i <= TIERS; i++) { const z0 = T0 + i * TD, z1 = i === TIERS ? BACK : z0 + TD; fl.push(boxAt(2 * HW, i * RISE, z1 - z0, 0, i * RISE / 2, (z0 + z1) / 2)); }
    fl.push(boxAt(2 * HW, 0.02, TD, 0, -0.01, T0 + TD / 2));
    add(worldUV(mergeGeometries(fl), 0.3), M.carpet, false);

    // desks: a long counter at the front of each tier, a wooden modesty panel down to the floor
    const desks = [], panels = [];
    for (let i = 0; i < TIERS; i++) {
      const y = i * RISE, z0 = T0 + i * TD;
      desks.push(boxAt(2 * DX, 0.05, 0.62, 0, y + 0.76, z0 + 0.36));
      panels.push(boxAt(2 * DX, 0.74, 0.04, 0, y + 0.37, z0 + 0.07));
      for (let k = 0; k < 15; k++) {
        const x = -6.3 + k * SEAT_DX;
        this.seats.push({ x, y, z: z0 + 1.2, row: i, taken: false, heading: Math.PI, hip: 0.53, clip: 'SitWrite' });
      }
    }
    add(worldUV(mergeGeometries(desks), 0.6), M.desk); add(worldUV(mergeGeometries(panels), 0.6), M.panel);
    // swivel chairs (instanced): seat, back, gas column, star base
    const chairG = mergeGeometries([boxAt(0.5, 0.08, 0.48, 0, 0.47, 0), boxAt(0.48, 0.55, 0.07, 0, 0.82, 0.25, 0.12)]);
    const baseG = mergeGeometries([new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8).translate(0, 0.25, 0), boxAt(0.56, 0.04, 0.06, 0, 0.05, 0), boxAt(0.06, 0.04, 0.56, 0, 0.05, 0)]);
    const ch = new THREE.InstancedMesh(chairG, M.chair, this.seats.length), cb = new THREE.InstancedMesh(baseG, M.metal, this.seats.length);
    this.seats.forEach((s, i) => { mtx.makeTranslation(s.x, s.y, s.z + 0.05); ch.setMatrixAt(i, mtx); cb.setMatrixAt(i, mtx); });
    for (const m of [ch, cb]) { m.castShadow = m.receiveShadow = true; S.add(m); }

    // walls, ceiling with light panels, windows down the right-hand wall
    for (const s of [-1, 1]) { const w = add(new THREE.PlaneGeometry(BACK - FRONT, CEIL), M.wall, false); w.position.set(s * HW, CEIL / 2, (BACK + FRONT) / 2); w.rotation.y = -s * Math.PI / 2; }
    const fw = add(new THREE.PlaneGeometry(2 * HW, CEIL), M.wall, false); fw.position.set(0, CEIL / 2, FRONT);
    const bw = add(new THREE.PlaneGeometry(2 * HW, CEIL), M.wall, false); bw.position.set(0, CEIL / 2, BACK); bw.rotation.y = Math.PI;
    const ce = add(new THREE.PlaneGeometry(2 * HW, BACK - FRONT), M.ceil, false); ce.rotation.x = Math.PI / 2; ce.position.set(0, CEIL, (BACK + FRONT) / 2);
    const lamps = []; for (let x = -6; x <= 6; x += 4) for (let z = -5; z <= 7; z += 3) lamps.push(boxAt(1.2, 0.04, 0.6, x, CEIL - 0.03, z));
    add(mergeGeometries(lamps), M.lamp, false);
    const wins = [], frames = [];
    for (let z = -5; z <= 7; z += 3) { wins.push(boxAt(0.02, 1.7, 2.2, HW - 0.02, 2.4, z)); frames.push(boxAt(0.08, 1.85, 0.08, HW - 0.05, 2.4, z - 1.12), boxAt(0.08, 0.08, 2.3, HW - 0.05, 1.5, z), boxAt(0.08, 0.08, 2.3, HW - 0.05, 3.3, z)); }
    add(mergeGeometries(wins), M.view, false); add(mergeGeometries(frames), M.metal);
    // The opaque parts of the window wall block the sun and project bands across the desks.
    const reveals = [boxAt(0.14, 1.55, BACK - FRONT, HW + 0.09, 0.775, (BACK + FRONT) / 2),
      boxAt(0.14, CEIL - 3.25, BACK - FRONT, HW + 0.09, (CEIL + 3.25) / 2, (BACK + FRONT) / 2)];
    for (let z = -3.5; z < 7; z += 3) reveals.push(boxAt(0.14, 1.7, 0.8, HW + 0.09, 2.4, z));
    add(mergeGeometries(reveals), M.wall);
    // wood dado round the room
    add(worldUV(mergeGeometries([boxAt(0.04, 1.0, BACK - FRONT, -HW + 0.02, 0.5, (BACK + FRONT) / 2), boxAt(2 * HW, 1.0, 0.04, 0, 0.5, FRONT + 0.02)]), 0.6), M.panel, false);

    // the right-hand board: the professor writes on it during the session (redrawn as he writes)
    this.wbc = document.createElement('canvas'); this.wbc.width = 1024; this.wbc.height = 320;
    this.wbTex = new THREE.CanvasTexture(this.wbc); this.wbTex.colorSpace = THREE.SRGBColorSpace; this.wbTex.anisotropy = 8;
    this.wbLines = ['S: who buys? (segments)', 'T: which ones do we serve?', 'P: why us, every single day', 'Bishu Da = cheap + quick + near LC'];
    this.wbDone = 0; this.wbProg = 0; this.drawBoard();
    // front: whiteboards either side, projector screen in the middle, lectern, a table
    for (const x of [-5.6, 5.6]) { add(boxAt(4.2, 1.3, 0.04, x, 1.75, FRONT + 0.04), M.board); add(boxAt(4.3, 0.05, 0.1, x, 1.07, FRONT + 0.08), M.metal); }
    const wb = TX.signTexture([
      { text: 'Marketing Management I', font: '700 54px "Comic Sans MS","Segoe Print",cursive', color: '#1d3f8c' },
      { text: 'STP  →  4Ps  →  value', font: '600 46px "Comic Sans MS","Segoe Print",cursive', color: '#b3261e' },
      { text: 'Case: a chai brand goes national', font: '500 40px "Comic Sans MS","Segoe Print",cursive', color: '#1b1b1f' },
    ], { bg: null, w: 1024, h: 320 }).texture;
    const wbt = add(new THREE.PlaneGeometry(4.0, 1.25), new THREE.MeshStandardMaterial({ map: wb, transparent: true, roughness: 0.3 }), false); wbt.position.set(-5.6, 1.75, FRONT + 0.065);
    const wbr = add(new THREE.PlaneGeometry(4.0, 1.25), new THREE.MeshStandardMaterial({ map: this.wbTex, transparent: true, roughness: 0.3 }), false); wbr.position.set(5.6, 1.75, FRONT + 0.065);
    const scr = TX.signTexture([
      { text: 'XLRI', font: '900 120px Georgia,serif', color: '#1d3f8c' },
      { text: 'PGDM · Marketing Management I', font: '700 52px "Segoe UI",Arial', color: '#1b1b1f' },
      { text: 'Session 1: Understanding markets', font: '500 44px "Segoe UI",Arial', color: '#333' },
    ], { bg: '#ffffff', w: 1024, h: 576 }).texture;
    const sc = add(new THREE.PlaneGeometry(4.2, 2.36), new THREE.MeshStandardMaterial({ map: scr, emissiveMap: scr, emissive: 0xffffff, emissiveIntensity: 0.7 }), false); sc.position.set(0, 2.5, FRONT + 0.05);
    add(boxAt(4.4, 0.08, 0.08, 0, 3.72, FRONT + 0.08), M.dark);
    const lect = add(boxAt(0.8, 1.1, 0.55, 3.0, 0.55, -4.8), M.panel); void lect;
    add(boxAt(1.8, 0.05, 0.8, -2.5, 0.75, -4.6), M.desk); add(boxAt(1.7, 0.7, 0.04, -2.5, 0.37, -4.25), M.panel);
    const lap = add(boxAt(0.36, 0.02, 0.26, 3.0, 1.12, -4.85), M.dark); lap.rotation.y = 0.2;
    // the door at the back right, a clock
    add(boxAt(1.1, 2.2, 0.06, 7.9, TOP + 1.1, BACK - 0.04), M.panel);
    add(boxAt(0.05, 0.05, 0.05, 7.5, TOP + 1.05, BACK - 0.1), M.metal);
    const exitT = TX.signTexture([{ text: 'EXIT', font: '900 150px "Segoe UI",Arial', color: '#eaffea' }], { bg: '#0f7a35', w: 512, h: 200 }).texture;
    const ex = add(new THREE.PlaneGeometry(0.6, 0.24), new THREE.MeshStandardMaterial({ map: exitT, emissiveMap: exitT, emissive: 0xffffff, emissiveIntensity: 1.2 }), false); ex.position.set(7.9, TOP + 2.45, BACK - 0.03); ex.rotation.y = Math.PI;
    const clk = add(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 24), M.board, false); clk.rotation.x = Math.PI / 2; clk.position.set(0, CEIL - 0.6, BACK - 0.04);

    // light: bright and even, daylight from the windows
    this.hemi = new THREE.HemisphereLight(0xfff8ee, 0x5a5048, 1.4);
    S.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff0dc, 1.6); sun.position.set(14, 8, 2); sun.target.position.set(0, 0, 1);
    if (this.q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; }
    S.add(sun, sun.target); this.sun = sun;
    for (const [x, z] of [[-4, -3], [4, -3], [-4, 4], [4, 4]]) { const p = new THREE.PointLight(0xfff4e6, 9, 12, 1.4); p.position.set(x, CEIL - 0.4, z); S.add(p); }

    // collision: room walls for both; desks and the lecture furniture for her
    const outline = [[-HW, FRONT], [HW, FRONT], [HW, BACK], [-HW, BACK]];
    for (const c of [this.col, this.camCol]) c.addPolygon(outline, { solid: false });
    for (let i = 0; i < TIERS; i++) { const z0 = T0 + i * TD; this.col.addPolygon([[-DX, z0], [DX, z0], [DX, z0 + 0.68], [-DX, z0 + 0.68]]); }
    // tier edges inside the rows: she uses the side aisles to change rows
    for (let i = 1; i <= TIERS; i++) this.col.addSegment([-DX, T0 + i * TD], [DX, T0 + i * TD]);
    this.col.addCircle(3.0, -4.8, 0.5); this.col.addPolygon([[-3.4, -5.0], [-1.6, -5.0], [-1.6, -4.2], [-3.4, -4.2]]);
  }

  drawBoard() {
    const g = this.wbc.getContext('2d'); g.clearRect(0, 0, 1024, 320);
    g.font = '600 50px "Comic Sans MS","Segoe Print",cursive'; g.textBaseline = 'top';
    const cols = ['#1d3f8c', '#1d3f8c', '#1d3f8c', '#b3261e'];
    for (let i = 0; i <= Math.min(this.wbDone, this.wbLines.length - 1); i++) {
      g.save();
      if (i === this.wbDone) { g.beginPath(); g.rect(0, 0, 40 + 960 * this.wbProg, 320); g.clip(); }
      g.fillStyle = cols[i]; g.fillText(this.wbLines[i], 40, 20 + i * 74); g.restore();
    }
    this.wbTex.needsUpdate = true;
  }

  populate(n = 34) {
    const S = this.scene, pick = (a) => a[Math.floor(Math.random() * a.length)];
    const cards = [];
    // Abhinav, second row, middle; the seat on his left is kept for her
    const ab = this.seats.find((q) => q.row === 1 && Math.abs(q.x) < 0.05), mine = this.seats.find((q) => q.row === 1 && Math.abs(q.x + 0.9) < 0.05);
    ab.taken = true; Object.assign(mine, { label: 'sit beside Abhinav', scene: 'class' });
    this.abhinav = new Character('Hero_Arjun', { height: 1.76 }); this.abhinav.root.position.set(ab.x, ab.y + 0.02, ab.z); this.abhinav.root.rotation.y = Math.PI; S.add(this.abhinav.root);
    this.abhinav.play('SitIdle'); this.people.push(this.abhinav); this.abSeat = ab; this.mySeat = mine;
    ab.sideAt = { x: ab.x, y: ab.y + 0.02, z: ab.z, h: Math.PI }; ab.sideClip = 'SitIdle';
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.22), new THREE.MeshStandardMaterial({ color: 0x2b4a7a, roughness: 0.8 })); bag.position.set(ab.x + 0.05, ab.y + 0.795, ab.z - 0.8); S.add(bag);   // his notebook
    const free = this.seats.filter((q) => q !== mine && !q.taken);
    for (let i = 0; i < n && free.length; i++) {
      const s = free.splice(Math.floor(Math.random() * free.length), 1)[0]; s.taken = true;
      const c = new Character(pick(STUDENTS)); c.root.position.set(s.x, s.y + 0.04, s.z); c.root.rotation.y = Math.PI; S.add(c.root);
      const a = c.play(Math.random() < 0.35 ? 'SitTalk' : 'SitIdle'); if (a) a.time = Math.random() * a.getClip().duration;
      c.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      this.people.push(c);
      // a name card on the desk in front of each student, facing the professor
      const k = i % NAMES.length, u = (k % 4) / 4, v = 1 - (Math.floor(k / 4) + 1) / 4;
      const g = new THREE.PlaneGeometry(0.24, 0.24 * 0.6); const uv = g.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setXY(j, u + uv.getX(j) * 0.25, v + 0.05 + uv.getY(j) * 0.15);
      g.rotateY(Math.PI); g.rotateX(0.25); g.translate(s.x, s.y + 0.86, s.z - 0.98); cards.push(g);
    }
    const nm = new THREE.Mesh(mergeGeometries(cards), new THREE.MeshStandardMaterial({ map: nameAtlas(), roughness: 0.7, side: THREE.DoubleSide })); S.add(nm);
    // the professor at the lectern, mid-sentence
    this.prof = new Character('OldClassy_Male'); this.prof.root.position.set(2.2, 0, -5.0); this.prof.root.rotation.y = -0.35; S.add(this.prof.root); this.prof.play('Talk');
    this.people.push(this.prof);
    // his session: talk at the lectern, come forward to the class, write the next line on the board, back to the class
    this.plan = [{ x: 2.2, z: -5.0, face: -0.35, act: 'Talk', dur: 9 }, { x: 0.4, z: -3.9, face: 0, act: 'Talk', dur: 11 },
      { x: 4.4, z: -6.4, face: Math.PI, act: 'Interact', dur: 7, write: true }, { x: -0.6, z: -4.1, face: 0.15, act: 'Talk', dur: 10 }];
    this.pi = 0; this.pt = 0; this.pwalk = false;
  }
  updateProf(dt) {
    const p = this.prof, st = this.plan[this.pi], q = p.root.position;
    if (this.pwalk) {
      const dx = st.x - q.x, dz = st.z - q.z, d = Math.hypot(dx, dz);
      if (d < 0.05) { this.pwalk = false; this.pt = 0; p.play(st.act, { fade: 0.4 }); return; }
      const v = Math.min(d, dt * 1.05); q.x += dx / d * v; q.z += dz / d * v;
      let h = Math.atan2(dx, dz) - p.root.rotation.y; h = Math.atan2(Math.sin(h), Math.cos(h)); p.root.rotation.y += h * Math.min(1, dt * 6);
      return;
    }
    let h = st.face - p.root.rotation.y; h = Math.atan2(Math.sin(h), Math.cos(h)); p.root.rotation.y += h * Math.min(1, dt * 4);
    this.pt += dt;
    if (st.write && this.wbDone < this.wbLines.length) {   // the line appears as he writes it
      this.wbProg = Math.min(1, Math.max(0, (this.pt - 0.8) / (st.dur - 1.6))); this.wbAcc = (this.wbAcc || 0) + dt;
      if (this.wbAcc > 0.1) { this.wbAcc = 0; this.drawBoard(); }
    }
    if (this.pt >= st.dur) {
      if (st.write && this.wbDone < this.wbLines.length) { this.wbProg = 1; this.drawBoard(); this.wbDone++; this.wbProg = 0; }
      this.pi = (this.pi + 1) % this.plan.length; this.pwalk = true; p.play('Walk', { fade: 0.35, speed: 0.85 });
    }
  }
  // the scene's lines: once she sits beside Abhinav (intro), then the lecture going on (ambient)
  lines(kind) {
    const beside = this.player?.seat === this.mySeat;
    if (kind === 'intro') return [
      ['Abhinav', '(whispers) You made it. He has not taken attendance yet.'], ['You', '(whispers) Phew. What did I miss?'], ['Abhinav', '(whispers) STP. Ten minutes on segmentation.'],
      ['Professor', 'Ah, Ms. Reet. Since you have just joined us: who buys chai at Bishu Da?'], ['You', 'Students between classes, sir. Cheap, quick, two minutes from LC.'],
      ['Professor', 'Exactly. That is a segment. Everyone, write that down.'], ['Abhinav', '(whispers) Nice save. Bishu after this?'], ['You', '(whispers) Obviously.']];
    const L = [['Professor', 'A market is not everyone. It is the people you choose to serve.'], ['Professor', 'Segment, target, position. In that order, always.'],
      ['Professor', 'Why would a student walk past three stalls to reach one? Think about it.'], ['Professor', 'Price is a signal. Ten rupees says something forty rupees does not.'],
      ['Abhinav', '(whispers) Is this coming in the quiz?'], ['You', '(whispers) Everything comes in the quiz.'],
      ['Professor', 'Read the case tonight. Cold calls start Monday.'], ['Professor', 'Positioning is a promise you can keep every single day.']];
    return beside ? L : L.filter(([sp]) => sp === 'Professor');
  }
  speak(name, on) {
    if (name === 'Abhinav') this.abPlay(on ? 'SitTalk' : 'SitIdle');
  }
  // while the intro plays: the two of them from the front, across the desk
  introView(seat) {
    if (seat.scene !== 'class') return null;
    return { pos: new THREE.Vector3(seat.x - 1.25, seat.y + 1.6, seat.z - 1.65), at: new THREE.Vector3(seat.x + 0.45, seat.y + 0.95, seat.z), k: 2.4 };
  }

  seatView(seat) { return { pos: new THREE.Vector3(seat.x + 0.55, seat.y + 1.9, seat.z + 1.5), at: new THREE.Vector3(seat.x * 0.3, 1.8, FRONT), k: 2.2 }; }
  clearView(pos, r = 1.3) { for (const c of this.people) { const q = c.root.position; c.root.visible = (c === this.prof || Math.hypot(q.x - pos.x, q.z - pos.z) > r) && !(c === this.abhinav && this.sideC); } }
  showAll() { for (const c of this.people) c.root.visible = !(c === this.abhinav && this.sideC); }
  // the seat he takes: his own beside her place, else the free one next to hers in the row
  seatBeside(seat) {
    const at = (s) => { s.sideAt = { x: s.x, y: s.y + 0.02, z: s.z, h: s.heading }; s.sideClip = 'SitIdle'; return s; };
    if (seat === this.mySeat && !this.abSeat.taken) return this.abSeat;
    for (const dx of [SEAT_DX, -SEAT_DX]) { const s = this.seats.find((q) => !q.taken && q.row === seat.row && Math.abs(q.x - seat.x - dx) < 0.05); if (s) return at(s); }
    return null;
  }
  // Abhinav comes in with her (main.js hands over the sidekick): the Abhinav already sitting here steps out and
  // the one who walked in takes his place; lines and gestures then go to him
  get ab() { return this.sideC || this.abhinav; }
  abPlay(name) { if (this.sideC) this.side.play(name); else this.abhinav.play(name, { fade: 0.35 }); }
  sidekickIn(on, side) {
    this.side = on ? side : null; this.sideC = on ? side?.c : null;
    if (this.abhinav) this.abhinav.root.visible = !on;
    if (this.abSeat) this.abSeat.taken = !on;
  }

  nearestSeat(x, z, maxD = 1.5) {
    let best = null, bd = maxD;
    for (const s of this.seats) { if (s.taken || Math.abs(this.groundAt(x, z) - s.y) > 0.1) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  aisleBeside(seat) { return { x: seat.x, z: seat.z + 0.35 }; }   // step back from the desk into the row
  update(dt, near, player) {
    this.t += dt; this.player = player; if (this.prof) this.updateProf(dt);
    // beside Abhinav she follows the professor round the room
    if (player && this.prof) { const on = player.seat === this.mySeat && !player.phoneOn; this.profHead ||= new THREE.Vector3();
      if (on) { player.lookTarget = this.profHead.copy(this.prof.root.position).setY(1.55); this.looking = true; } else if (this.looking) { if (player.lookTarget === this.profHead) player.lookTarget = null; this.looking = false; } } for (const c of this.people) c.update(dt); return null; }
}
