// Her hostel room in MDP Residence: a single room with a bed by the window, a counter desk built into the
// right-hand wall, an almirah built into the left wall, a ceiling fan and a few posters. She can lie on the bed and read, or sit at the table and write.
// Same interface as the auditorium (hall.js). Room frame: x across, z from the window (-z) to the door (+z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Collision } from './collision.js';
import { worldUV, boxAt } from './hall.js';
import * as TX from './textures.js';

const HX = 1.9, ZW = -2.6, ZD = 2.6, CEIL = 3.1;

function windowView() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#9cc4e6'); sky.addColorStop(1, '#e8eef0'); g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#c9b89a'; g.fillRect(40, 210, 200, 150); g.fillStyle = '#9fb3c2'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.fillRect(55 + i * 46, 225 + j * 44, 28, 26);   // the next block
  for (let i = 0; i < 26; i++) { const x = Math.random() * 512, y = 250 + Math.random() * 120, r = 40 + Math.random() * 60; g.fillStyle = ['#3f6b35', '#4f7d3b', '#355a2c', '#5d8a45'][i % 4]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = '#6f8f4a'; g.fillRect(0, 400, 512, 112);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class HostelRoom {
  constructor(quality) {
    this.q = quality;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0d0c0b);
    this.col = new Collision(); this.camCol = new Collision();
    this.groundAt = () => 0;
    this.door = { x: 1.2, z: ZD - 0.55 }; this.entry = { x: 1.2, z: ZD - 0.9, bearing: 0 };
    this.title = 'Your room, MDP Residence'; this.sub = 'Lie down with a book, or sit at the table and write. Press E at the door to leave.';
    this.exitLabel = 'leave your room'; this.camDist = 2.0;
    this.people = []; this.t = 0;
    // the bed: lie along it, head to the window; the study chair faces the table on the right-hand wall
    this.seats = [
      { x: -1.33, y: 0, z: -1.25, heading: 0, hip: 0.6, clip: 'LieRead', direct: true, label: 'lie down and read', prop: 'book', taken: false },
      { x: 0.95, y: 0, z: -1.75, heading: Math.PI / 2, hip: 0.53, clip: 'SitWrite', label: 'sit at the study table', taken: false },
    ];
    this.build();
  }

  build() {
    const S = this.scene;
    const wood = TX.photo('Wood049_Color');
    const M = {
      floor: new THREE.MeshStandardMaterial({ map: TX.photo('Tiles074_Color'), color: 0xd8d0c0, roughness: 0.4 }),
      wall: new THREE.MeshStandardMaterial({ map: TX.photo('Plaster001_Color'), color: 0xdfe6cf, roughness: 0.95 }),
      ceil: new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 1 }),
      wood: new THREE.MeshStandardMaterial({ map: wood, color: 0xa87a50, roughness: 0.55 }),
      dark: new THREE.MeshStandardMaterial({ map: wood, color: 0x5a3a24, roughness: 0.55 }),
      sheet: new THREE.MeshStandardMaterial({ color: 0x3e6fa8, roughness: 0.95 }),
      pillow: new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.95 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x9a9da2, roughness: 0.35, metalness: 0.8 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 2.0 }),
      view: new THREE.MeshStandardMaterial({ map: windowView(), emissiveMap: windowView(), emissive: 0xffffff, emissiveIntensity: 0.9 }),
      black: new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.4 }),
    };
    const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; S.add(m); return m; };

    const fl = add(worldUV(boxAt(2 * HX, 0.02, ZD - ZW, 0, -0.01, 0), 0.8), M.floor, false); void fl;
    for (const s of [-1, 1]) { const w = add(new THREE.PlaneGeometry(ZD - ZW, CEIL), M.wall, false); w.position.set(s * HX, CEIL / 2, 0); w.rotation.y = -s * Math.PI / 2; }
    const back = add(new THREE.PlaneGeometry(2 * HX, CEIL), M.wall, false); back.position.set(0, CEIL / 2, ZD); back.rotation.y = Math.PI;
    // window wall: wall around a 1.6 x 1.4 opening, the view beyond, a frame and bars
    const ww = [boxAt(2 * HX, 0.9, 0.1, 0, 0.45, ZW - 0.05), boxAt(2 * HX, CEIL - 2.3, 0.1, 0, (CEIL + 2.3) / 2, ZW - 0.05), boxAt(HX - 0.8, 1.4, 0.1, -(HX + 0.8) / 2, 1.6, ZW - 0.05), boxAt(HX - 0.8, 1.4, 0.1, (HX + 0.8) / 2, 1.6, ZW - 0.05)];
    add(worldUV(mergeGeometries(ww), 0.6), M.wall, false);
    const view = add(new THREE.PlaneGeometry(1.6, 1.4), M.view, false); view.position.set(0, 1.6, ZW - 0.3);
    const bars = []; for (let x = -0.6; x <= 0.6; x += 0.3) bars.push(boxAt(0.02, 1.4, 0.02, x, 1.6, ZW - 0.06));
    bars.push(boxAt(1.7, 0.06, 0.08, 0, 0.9, ZW - 0.02), boxAt(1.7, 0.06, 0.08, 0, 2.3, ZW - 0.02), boxAt(0.06, 1.46, 0.08, -0.82, 1.6, ZW - 0.02), boxAt(0.06, 1.46, 0.08, 0.82, 1.6, ZW - 0.02));
    add(mergeGeometries(bars), M.metal, false);
    const ce = add(new THREE.PlaneGeometry(2 * HX, ZD - ZW), M.ceil, false); ce.rotation.x = Math.PI / 2; ce.position.y = CEIL;

    // bed: wooden frame, mattress, sheet, pillow by the window
    add(mergeGeometries([boxAt(0.95, 0.32, 2.05, -1.38, 0.16, -1.4), boxAt(0.95, 0.5, 0.06, -1.38, 0.55, -2.44)]), M.dark);
    add(boxAt(0.9, 0.16, 1.95, -1.38, 0.4, -1.4), M.pillow);
    add(boxAt(0.92, 0.03, 1.3, -1.38, 0.49, -1.0), M.sheet);
    add(boxAt(0.6, 0.1, 0.35, -1.38, 0.53, -2.15), M.pillow);
    // study table, chair, laptop, books, a lamp; wardrobe; a shelf of books; posters
    // the desk is a counter built into the right-hand wall: a thick slab on a closed plinth, an open shelf above
    add(mergeGeometries([boxAt(0.58, 0.05, 2.25, HX - 0.29, 0.76, -1.33), boxAt(0.04, 0.12, 2.25, HX - 0.56, 0.69, -1.33), boxAt(0.58, 0.03, 2.25, HX - 0.29, 1.62, -1.33), boxAt(0.04, 0.3, 2.25, HX - 0.02, 1.47, -1.33)]), M.wood);
    add(boxAt(0.5, 0.62, 0.04, HX - 0.27, 0.31, -2.43), M.wall, false); add(boxAt(0.5, 0.62, 0.04, HX - 0.27, 0.31, -0.23), M.wall, false);
    add(mergeGeometries([boxAt(0.44, 0.05, 0.42, 0.95, 0.47, -1.75), boxAt(0.05, 0.5, 0.42, 0.75, 0.75, -1.75), boxAt(0.04, 0.45, 0.04, 1.13, 0.23, -1.94), boxAt(0.04, 0.45, 0.04, 1.13, 0.23, -1.56), boxAt(0.04, 0.45, 0.04, 0.77, 0.23, -1.94), boxAt(0.04, 0.45, 0.04, 0.77, 0.23, -1.56)]), M.dark);
    const lap = add(boxAt(0.3, 0.02, 0.22, 1.55, 0.78, -1.95), M.black); lap.rotation.y = 0.2;
    const scr = add(boxAt(0.3, 0.2, 0.01, 1.66, 0.88, -1.97), M.black); scr.rotation.set(0, Math.PI / 2 + 0.2, -0.3);
    const cols = [0xb3261e, 0x1d3f8c, 0x2e6b46, 0xe0a030, 0x5b2a86];
    for (let i = 0; i < 5; i++) add(boxAt(0.17, 0.03, 0.24, 1.6, 0.785 + i * 0.03, -1.35 + (i % 2) * 0.02), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.7 }));
    // almirah built into the left wall: flush teak doors in a frame, a loft cupboard above, steel handles
    add(mergeGeometries([boxAt(0.06, 2.3, 0.06, -HX + 0.03, 1.15, 0.2), boxAt(0.06, 2.3, 0.06, -HX + 0.03, 1.15, 2.05), boxAt(0.06, 0.06, 1.91, -HX + 0.03, 2.3, 1.125), boxAt(0.06, 0.06, 1.91, -HX + 0.03, 2.92, 1.125), boxAt(0.06, 0.06, 1.91, -HX + 0.03, 0.03, 1.125)]), M.dark);
    add(mergeGeometries([boxAt(0.03, 2.22, 0.88, -HX + 0.02, 1.15, 0.67), boxAt(0.03, 2.22, 0.88, -HX + 0.02, 1.15, 1.58), boxAt(0.03, 0.54, 0.88, -HX + 0.02, 2.61, 0.67), boxAt(0.03, 0.54, 0.88, -HX + 0.02, 2.61, 1.58)]), M.wood);
    add(mergeGeometries([boxAt(0.04, 0.32, 0.02, -HX + 0.05, 1.15, 1.08), boxAt(0.04, 0.32, 0.02, -HX + 0.05, 1.15, 1.17), boxAt(0.04, 0.02, 0.16, -HX + 0.05, 2.45, 0.67), boxAt(0.04, 0.02, 0.16, -HX + 0.05, 2.45, 1.58)]), M.metal);
    add(boxAt(0.25, 0.03, 0.9, -HX + 0.13, 1.9, -1.45), M.wood);   // a shelf over the bed
    for (let i = 0; i < 9; i++) add(boxAt(0.17, 0.22 + (i % 2) * 0.04, 0.04 + (i % 3) * 0.01, -HX + 0.12, 2.03, -1.82 + i * 0.075), new THREE.MeshStandardMaterial({ color: cols[i % 5], roughness: 0.7 }));
    const poster = (lines, bg, w, h, x, y, z, ry) => { const t = TX.signTexture(lines, { bg, w: 512, h: Math.round(512 * h / w) }).texture; const p = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), false); p.position.set(x, y, z); p.rotation.y = ry; };
    poster([{ text: 'ENSEMBLE', font: '900 92px "Segoe UI",Arial', color: '#ffd166' }, { text: 'XLRI cultural fest', font: '600 40px "Segoe UI",Arial', color: '#ffffff' }], '#5b2a86', 0.6, 0.8, -HX + 0.01, 1.7, -0.4, Math.PI / 2);
    poster([{ text: 'Week 1', font: '800 60px Georgia,serif', color: '#1b1b1f' }, { text: 'Marketing: case 1', font: '500 34px Georgia,serif', color: '#333' }, { text: 'Stats: quiz Fri', font: '500 34px Georgia,serif', color: '#333' }, { text: 'Chai with Abhinav', font: 'italic 500 34px Georgia,serif', color: '#b3261e' }], '#fbf7ea', 0.5, 0.6, HX - 0.01, 1.45, 0.35, -Math.PI / 2);
    // door, a mirror on the wardrobe side, the fan and the tube light
    add(boxAt(0.95, 2.1, 0.05, 1.2, 1.05, ZD - 0.03), M.dark);
    add(boxAt(0.03, 0.05, 0.12, 0.8, 1.0, ZD - 0.08), M.metal);
    this.fan = new THREE.Group(); this.fan.position.set(0, CEIL - 0.35, -0.2); S.add(this.fan);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3), M.metal); rod.position.y = 0.2; this.fan.add(rod);
    this.fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 16), M.pillow));
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.01, 0.11), M.pillow); b.position.x = 0.36; const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3; arm.add(b); b.rotation.x = 0.08; this.fan.add(arm); }
    add(boxAt(1.2, 0.05, 0.06, 0, CEIL - 0.04, 1.4), M.lamp, false);

    // light: late-afternoon sun through the window, the tube light, soft fill
    S.add(new THREE.HemisphereLight(0xfff3e2, 0x6a5a48, 1.1));
    const sun = new THREE.DirectionalLight(0xffd9a8, 2.2); sun.position.set(-1.5, 4.5, -8); sun.target.position.set(0, 0, 0);
    if (this.q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; }
    S.add(sun, sun.target);
    const tl = new THREE.PointLight(0xfff4e6, 6, 8, 1.3); tl.position.set(0, CEIL - 0.3, 1.0); S.add(tl);

    // collision
    const outline = [[-HX, ZW], [HX, ZW], [HX, ZD], [-HX, ZD]];
    for (const c of [this.col, this.camCol]) c.addPolygon(outline, { solid: false });
    this.col.addPolygon([[-HX, -2.45], [-0.9, -2.45], [-0.9, -0.37], [-HX, -0.37]]);    // bed
    this.col.addPolygon([[HX - 0.58, -2.45], [HX, -2.45], [HX, -0.21], [HX - 0.58, -0.21]]);   // counter desk
    this.col.addPolygon([[0.7, -2.0], [1.2, -2.0], [1.2, -1.5], [0.7, -1.5]]);          // chair

  }

  populate() {}
  seatView(seat) {
    return seat.clip === 'LieRead' ? { pos: new THREE.Vector3(0.7, 1.75, 0.6), at: new THREE.Vector3(-1.35, 0.6, -1.7), k: 2.2 }
      : { pos: new THREE.Vector3(-0.6, 1.65, -0.4), at: new THREE.Vector3(1.6, 0.85, -1.9), k: 2.2 };
  }
  clearView() {} showAll() {}
  nearestSeat(x, z, maxD = 1.3) {
    let best = null, bd = maxD;
    for (const s of this.seats) { if (s.taken) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  aisleBeside(seat) { return seat.clip === 'LieRead' ? { x: -0.45, z: -1.2 } : { x: 0.35, z: -1.3 }; }
  update(dt) { this.t += dt; this.fan.rotation.y += dt * 9; return null; }
}
