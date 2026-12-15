// A guest room in MDP Residence, done up like a hotel room: carpet, a queen bed against an upholstered
// headboard, bedside lamps, a desk, a TV on a console, an armchair by curtained glass, a wardrobe, warm downlights.
// Same frame and interface as her hostel room (hostel.js): x across, z from the window (-z) to the door (+z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HostelRoom } from './hostel.js';
import { worldUV, boxAt } from './hall.js';
import * as TX from './textures.js';

const HX = 1.9, ZW = -2.6, ZD = 2.6, CEIL = 3.0;

const SEATS = () => [
  { x: -0.8, y: 0, z: -0.62, heading: Math.PI / 2, hip: 0.62, clip: 'LieRead', direct: true, label: 'stretch out on the bed with a book', prop: 'book', taken: false },
  { x: 1.12, y: 0, z: -1.7, heading: Math.PI / 2, hip: 0.53, clip: 'SitWrite', label: 'sit at the desk', taken: false },
  { x: -0.25, y: 0, z: -2.05, heading: 0, hip: 0.47, clip: 'SitTea', label: 'sit in the armchair with a tea', taken: false },
];

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// a low-pile hotel carpet: a muted diamond lattice
const carpet = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#6b5a4a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '40,30,24' : '140,120,96'},${0.08 + Math.random() * 0.1})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = 'rgba(200,170,120,0.35)'; g.lineWidth = 3;
  for (let i = -1; i <= 2; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128 + 256, 256); g.stroke(); g.beginPath(); g.moveTo(i * 128 + 256, 0); g.lineTo(i * 128, 256); g.stroke(); }
}, [3, 4]);
const wallpaper = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e9dfcc'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? 'rgba(180,160,120,0.10)' : 'rgba(255,255,255,0.18)'; g.fillRect(x, 0, 8, h); }
}, [3, 2]);
const view = () => canvasTex(512, 512, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#8fbbe0'); sky.addColorStop(1, '#eef1ee'); g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#d8cbb0'; g.fillRect(260, 180, 220, 170); g.fillStyle = '#93a9b8'; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) g.fillRect(272 + i * 42, 192 + j * 38, 26, 24);
  for (let i = 0; i < 30; i++) { const x = Math.random() * 512, y = 270 + Math.random() * 110, r = 36 + Math.random() * 60; g.fillStyle = ['#3f6b35', '#4f7d3b', '#355a2c', '#5d8a45'][i % 4]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = '#7a9a52'; g.fillRect(0, 410, 512, 102);
});
const tvScreen = () => canvasTex(512, 288, (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#102a43'); bg.addColorStop(1, '#3a1f4d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '600 26px "Segoe UI",Arial'; g.fillText('Welcome to', w / 2, 100);
  g.font = '800 44px "Segoe UI",Arial'; g.fillText('XLRI MDP Centre', w / 2, 152);
  g.font = '400 20px "Segoe UI",Arial'; g.fillStyle = '#c9d6e3'; g.fillText('Wi-Fi: XLRI-Guest  ·  Room service: 9', w / 2, 200);
});
const art = (hue) => canvasTex(256, 320, (g, w, h) => {
  g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 7; i++) { g.fillStyle = `hsla(${hue + i * 12},45%,${40 + i * 6}%,0.75)`; g.beginPath(); g.ellipse(w / 2 + Math.sin(i) * 50, 80 + i * 30, 90 - i * 8, 26, i * 0.3, 0, 7); g.fill(); }
});

export class HotelRoom extends HostelRoom {
  constructor(quality) {
    super(quality);
    this.title = 'Guest room, MDP Residence'; this.sub = 'A proper hotel room for visiting faculty and MDP guests. Lie down, sit at the desk, or have a tea by the window. E at the door to leave.';
    this.exitLabel = 'leave the room'; this.seats = SEATS(); this.takesSidekick = true;
    this.sub = 'A proper hotel room for visiting faculty and MDP guests. Abhinav tags along. Lie down, sit at the desk, or have a tea by the window. E at the door to leave.';
  }

  build() {
    const S = this.scene;
    const wood = TX.photo('Wood049_Color');
    const M = {
      floor: new THREE.MeshStandardMaterial({ map: carpet(), roughness: 1 }),
      wall: new THREE.MeshStandardMaterial({ map: wallpaper(), roughness: 0.9 }),
      ceil: new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 1 }),
      wood: new THREE.MeshStandardMaterial({ map: wood, color: 0x8a5a36, roughness: 0.45 }),
      dark: new THREE.MeshStandardMaterial({ map: wood, color: 0x4a2e1c, roughness: 0.45 }),
      head: new THREE.MeshStandardMaterial({ color: 0x7c6650, roughness: 0.95 }),
      linen: new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.9 }),
      runner: new THREE.MeshStandardMaterial({ color: 0x7a1f2b, roughness: 0.8 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 0.3, metalness: 0.8 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0x3f5a6e, roughness: 0.95 }),
      drape: new THREE.MeshStandardMaterial({ color: 0xb59a76, roughness: 1, side: THREE.DoubleSide }),
      sheer: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
      shade: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.2, roughness: 0.9, side: THREE.DoubleSide }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: 2.0 }),
      view: new THREE.MeshStandardMaterial({ map: view(), emissiveMap: view(), emissive: 0xffffff, emissiveIntensity: 0.95 }),
      black: new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.3 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x9a9da2, roughness: 0.35, metalness: 0.8 }),
      tv: new THREE.MeshBasicMaterial({ map: tvScreen(), toneMapped: false }),
    };
    const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; S.add(m); return m; };
    this.M = M; this.add = add; M.dayView = M.nightView = M.view.map;

    // shell
    const fl = add(new THREE.PlaneGeometry(2 * HX, ZD - ZW), M.floor, false); fl.rotation.x = -Math.PI / 2;
    for (const s of [-1, 1]) { const w = add(new THREE.PlaneGeometry(ZD - ZW, CEIL), M.wall, false); w.position.set(s * HX, CEIL / 2, 0); w.rotation.y = -s * Math.PI / 2; }
    const back = add(new THREE.PlaneGeometry(2 * HX, CEIL), M.wall, false); back.position.set(0, CEIL / 2, ZD); back.rotation.y = Math.PI;
    // window wall: a wide glass opening, sheers and drapes
    add(mergeGeometries([boxAt(2 * HX, 0.5, 0.1, 0, 0.25, ZW - 0.05), boxAt(2 * HX, CEIL - 2.6, 0.1, 0, (CEIL + 2.6) / 2, ZW - 0.05), boxAt(0.35, 2.1, 0.1, -HX + 0.175, 1.55, ZW - 0.05), boxAt(0.35, 2.1, 0.1, HX - 0.175, 1.55, ZW - 0.05)]), M.wall, false);
    const v = add(new THREE.PlaneGeometry(3.2, 2.1), M.view, false); v.position.set(0, 1.55, ZW - 0.3);
    add(mergeGeometries([boxAt(3.24, 0.05, 0.08, 0, 0.5, ZW - 0.02), boxAt(3.24, 0.05, 0.08, 0, 2.6, ZW - 0.02), boxAt(0.05, 2.1, 0.08, 0, 1.55, ZW - 0.02)]), M.black, false);
    add(boxAt(3.7, 0.04, 0.04, 0, 2.75, ZW + 0.18), M.gold, false);   // curtain rod
    const pleat = (w, h) => { const g = new THREE.PlaneGeometry(w, h, 16, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / w * 16 * Math.PI) * 0.035); g.computeVertexNormals(); return g; };
    for (const s of [-1, 1]) { const d = add(pleat(0.62, 2.6), M.drape); d.position.set(s * 1.55, 1.42, ZW + 0.16); const sh = add(pleat(0.9, 2.5), M.sheer, false); sh.position.set(s * 0.95, 1.42, ZW + 0.1); }
    const ce = add(new THREE.PlaneGeometry(2 * HX, ZD - ZW), M.ceil, false); ce.rotation.x = Math.PI / 2; ce.position.y = CEIL;
    add(boxAt(2 * HX, 0.08, 0.02, 0, 0.04, ZD - 0.01), M.dark, false);   // skirting
    add(mergeGeometries([boxAt(0.02, 0.08, ZD - ZW, -HX + 0.01, 0.04, 0), boxAt(0.02, 0.08, ZD - ZW, HX - 0.01, 0.04, 0)]), M.dark, false);

    // the bed: headboard on the left wall, a queen bed running across the room
    add(boxAt(0.08, 1.25, 2.4, -HX + 0.04, 0.95, -0.5), M.head);   // upholstered panel
    for (let i = 0; i < 6; i++) add(boxAt(0.02, 1.15, 0.015, -HX + 0.09, 0.95, -1.62 + i * 0.45), M.dark, false);   // channel seams
    add(mergeGeometries([boxAt(2.0, 0.3, 1.62, -0.9, 0.15, -0.5)]), M.dark);
    add(boxAt(1.96, 0.2, 1.58, -0.9, 0.4, -0.5), M.linen);
    add(boxAt(1.3, 0.05, 1.66, -0.45, 0.5, -0.5), M.linen);   // duvet, turned down
    add(boxAt(0.4, 0.02, 1.68, -0.05, 0.53, -0.5), M.runner);  // bed runner
    for (const z of [-0.95, -0.5, -0.05]) { const p = add(new THREE.SphereGeometry(0.2, 12, 8).scale(0.6, 0.45, 1.05), M.linen); p.position.set(-1.62, 0.6, z); }
    // bedside tables and lamps
    for (const z of [-1.62, 0.62]) {
      add(boxAt(0.45, 0.5, 0.45, -HX + 0.3, 0.25, z), M.wood);
      add(boxAt(0.4, 0.02, 0.01, -HX + 0.3, 0.32, z + 0.226), M.gold, false);
      add(new THREE.CylinderGeometry(0.03, 0.06, 0.28, 12).translate(-HX + 0.3, 0.64, z), M.gold);
      add(new THREE.CylinderGeometry(0.11, 0.15, 0.2, 20, 1, true).translate(-HX + 0.3, 0.86, z), M.shade, false);
      const l = new THREE.PointLight(0xffd29a, 1.6, 3.2, 1.8); l.position.set(-HX + 0.3, 0.86, z); S.add(l);
    }
    // art over the bed, a mirror by the door
    for (const [i, z] of [[0, -1.0], [1, 0.0]]) { const a = add(new THREE.PlaneGeometry(0.5, 0.62), new THREE.MeshStandardMaterial({ map: art(20 + i * 160), roughness: 0.8 }), false); a.position.set(-HX + 0.11, 2.05, z); a.rotation.y = Math.PI / 2; add(boxAt(0.03, 0.66, 0.54, -HX + 0.08, 2.05, z), M.gold, false); }
    // desk on the right wall by the window, a chair; TV on a long console further in
    add(mergeGeometries([boxAt(0.55, 0.04, 1.4, HX - 0.28, 0.75, -1.75), boxAt(0.5, 0.73, 0.04, HX - 0.28, 0.37, -2.43), boxAt(0.5, 0.73, 0.04, HX - 0.28, 0.37, -1.07)]), M.wood);
    add(mergeGeometries([boxAt(0.44, 0.06, 0.44, 0.95, 0.46, -1.7), boxAt(0.06, 0.5, 0.44, 0.74, 0.74, -1.7), boxAt(0.04, 0.44, 0.04, 1.13, 0.22, -1.88), boxAt(0.04, 0.44, 0.04, 1.13, 0.22, -1.52), boxAt(0.04, 0.44, 0.04, 0.77, 0.22, -1.88), boxAt(0.04, 0.44, 0.04, 0.77, 0.22, -1.52)]), M.fabric);
    add(new THREE.CylinderGeometry(0.02, 0.07, 0.04, 12).translate(HX - 0.25, 0.79, -2.25), M.black); add(new THREE.CylinderGeometry(0.008, 0.008, 0.35, 6).translate(HX - 0.25, 0.97, -2.25), M.metal);
    add(new THREE.ConeGeometry(0.08, 0.1, 14, 1, true).translate(HX - 0.32, 1.14, -2.25), M.shade, false);
    add(boxAt(0.2, 0.01, 0.28, HX - 0.35, 0.775, -1.55), M.linen, false);   // notepad
    add(mergeGeometries([boxAt(0.45, 0.5, 1.5, HX - 0.23, 0.25, 0.35)]), M.dark);   // console
    add(boxAt(0.04, 0.62, 1.08, HX - 0.03, 1.35, 0.35), M.black); const tv = add(new THREE.PlaneGeometry(1.02, 0.57), M.tv, false); tv.position.set(HX - 0.055, 1.35, 0.35); tv.rotation.y = -Math.PI / 2;
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 12).translate(HX - 0.25, 0.62, -0.15), new THREE.MeshStandardMaterial({ color: 0x2e6b9f, roughness: 0.2 }));   // water bottles
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 12).translate(HX - 0.17, 0.62, -0.1), new THREE.MeshStandardMaterial({ color: 0x2e6b9f, roughness: 0.2 }));
    add(boxAt(0.3, 0.12, 0.22, HX - 0.25, 0.56, 0.75), M.metal);   // kettle tray
    // armchair by the window, a little round table with a tea set
    add(mergeGeometries([boxAt(0.72, 0.42, 0.7, -0.25, 0.21, -2.12), boxAt(0.72, 0.5, 0.14, -0.25, 0.66, -2.43), boxAt(0.12, 0.22, 0.7, -0.55, 0.53, -2.12), boxAt(0.12, 0.22, 0.7, 0.05, 0.53, -2.12)]), M.fabric);
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 24).translate(0.55, 0.58, -2.15), M.wood); add(new THREE.CylinderGeometry(0.03, 0.05, 0.57, 10).translate(0.55, 0.28, -2.15), M.gold);
    add(new THREE.CylinderGeometry(0.04, 0.035, 0.07, 14).translate(0.5, 0.63, -2.1), M.linen);
    // wardrobe with sliding doors beside the entry, a luggage rack
    add(mergeGeometries([boxAt(0.62, 2.4, 1.3, -HX + 0.31, 1.2, 1.8)]), M.wood);
    add(mergeGeometries([boxAt(0.02, 2.3, 0.62, -HX + 0.63, 1.2, 1.48), boxAt(0.02, 2.3, 0.62, -HX + 0.635, 1.2, 2.12)]), M.dark);
    add(boxAt(0.01, 1.9, 0.5, -HX + 0.645, 1.25, 2.12), new THREE.MeshStandardMaterial({ color: 0xc8d4dc, roughness: 0.05, metalness: 0.9 }), false);   // mirror door
    add(mergeGeometries([boxAt(0.5, 0.04, 0.8, -1.05, 0.48, 1.85), boxAt(0.04, 0.46, 0.04, -1.25, 0.23, 1.5), boxAt(0.04, 0.46, 0.04, -0.85, 0.23, 1.5), boxAt(0.04, 0.46, 0.04, -1.25, 0.23, 2.2), boxAt(0.04, 0.46, 0.04, -0.85, 0.23, 2.2)]), M.dark);
    add(boxAt(0.42, 0.26, 0.62, -1.05, 0.63, 1.85), new THREE.MeshStandardMaterial({ color: 0x7a2030, roughness: 0.6 }));   // a suitcase
    // door with a key-card slot
    add(boxAt(0.95, 2.1, 0.05, 1.2, 1.05, ZD - 0.03), M.dark);
    add(boxAt(0.03, 0.05, 0.14, 0.8, 1.0, ZD - 0.08), M.gold); add(boxAt(0.08, 0.12, 0.02, 0.55, 1.3, ZD - 0.02), M.black, false);
    // downlights (no fan: the base update spins an empty group)
    this.fan = new THREE.Group(); S.add(this.fan);
    for (const [x, z] of [[-0.9, -0.5], [0.9, -1.6], [0.6, 1.5], [-0.6, 1.5], [0.9, 0.3]]) { const d = add(new THREE.CircleGeometry(0.07, 16), M.lamp, false); d.rotation.x = Math.PI / 2; d.position.set(x, CEIL - 0.005, z); }
    add(boxAt(2 * HX - 0.1, 0.04, 0.12, 0, CEIL - 0.25, ZW + 0.3), M.ceil, false);   // pelmet

    // light: afternoon sun through the glass, warm downlights and lamps
    this.hemi = new THREE.HemisphereLight(0xfff0dc, 0x5a4636, 0.9); S.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffdcae, 2.0); sun.position.set(-1.2, 4.5, -8); sun.target.position.set(0, 0, 0);
    if (this.q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; }
    S.add(sun, sun.target); this.sun = sun;
    const tl = new THREE.PointLight(0xffe6c8, 4.5, 8, 1.4); tl.position.set(0, CEIL - 0.3, 0.6); S.add(tl); this.tube = tl;

    this.camCol.addPolygon([[-HX, ZW], [HX, ZW], [HX, ZD], [-HX, ZD]], { solid: false });
    this.baseCol(this.col);
  }
  baseCol(c) {
    c.addPolygon([[-HX, ZW], [HX, ZW], [HX, ZD], [-HX, ZD]], { solid: false });
    c.addPolygon([[-HX, -1.88], [0.1, -1.88], [0.1, 0.88], [-HX, 0.88]]);          // bed and bedside tables
    c.addPolygon([[HX - 0.56, -2.45], [HX, -2.45], [HX, -1.05], [HX - 0.56, -1.05]]);  // desk
    c.addPolygon([[0.72, -1.93], [1.17, -1.93], [1.17, -1.47], [0.72, -1.47]]);       // desk chair
    c.addPolygon([[HX - 0.46, -0.4], [HX, -0.4], [HX, 1.1], [HX - 0.46, 1.1]]);       // console
    c.addPolygon([[-0.62, -2.5], [0.12, -2.5], [0.12, -1.75], [-0.62, -1.75]]);       // armchair
    c.addCircle(0.55, -2.15, 0.27);                                                  // tea table
    c.addPolygon([[-HX, 1.14], [-HX + 0.64, 1.14], [-HX + 0.64, 2.46], [-HX, 2.46]]); // wardrobe
    c.addPolygon([[-1.3, 1.44], [-0.8, 1.44], [-0.8, 2.26], [-1.3, 2.26]]);           // luggage rack
    return c;
  }
  actionAt() { return null; }
  lines() { return null; }
  seatView(seat) {
    if (seat.clip === 'LieRead') return { pos: new THREE.Vector3(0.9, 1.7, 0.9), at: new THREE.Vector3(-1.2, 0.6, -0.6), k: 2.2 };
    if (seat.clip === 'SitTea') return { pos: new THREE.Vector3(0.3, 1.5, -0.2), at: new THREE.Vector3(-0.3, 0.8, -2.2), k: 2.2 };
    return { pos: new THREE.Vector3(-0.3, 1.6, -0.6), at: new THREE.Vector3(1.6, 0.85, -1.9), k: 2.2 };
  }
  introView() { return null; }
  aisleBeside(seat) { return seat.clip === 'LieRead' ? { x: 0.45, z: -0.5 } : seat.clip === 'SitTea' ? { x: -0.25, z: -1.35 } : { x: 0.35, z: -1.4 }; }
  // Abhinav came up with her: he takes whichever of the armchair and the desk chair she is not in
  sidekickIn(on, side) { this.sideIn = on; this.side = on ? side : null; }
  seatBeside(seat) {
    for (const s of [this.seats[2], this.seats[1]]) if (s !== seat && !s.taken) { s.sideClip = s.clip === 'SitWrite' ? 'SitIdle' : 'SitTalk'; return s; }
    return null;
  }
  // and the two of them talk a little while she sits or lies there
  lines() {
    if (!this.sideIn) return null;
    return [['Abhinav', 'So this is how MDP people live. Carpet. A TV. A kettle.'], ['You', 'And room service on 9. We are in the wrong programme.'],
      ['Abhinav', 'The armchair alone is nicer than my whole room in hostel.'], ['You', 'Do not get comfortable. They check out guests, not freeloaders.'],
      ['Abhinav', 'Five more minutes. Then chai.'], ['You', 'You and chai. Fine.']];
  }
  speak(name, on) { if (name === 'Abhinav' && this.side?.mode === 'seat') this.side.play(on ? 'SitTalk' : 'SitIdle'); }
  update(dt) { this.t += dt; return null; }
}
