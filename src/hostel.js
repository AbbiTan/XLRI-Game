// Her hostel room in Mother Teresa Residence: a single room with a bed by the window, a counter desk built into the
// right-hand wall, an almirah built into the left wall, a ceiling fan and a few posters. She can lie on the bed and read, or sit at the table and write.
// Same interface as the auditorium (hall.js). Room frame: x across, z from the window (-z) to the door (+z).
// Three scenes in one room (setMode): her room by day ('solo'); a night in with Abhinav, a series on the
// laptop, chatting and smoking ('chill', from the laptop); and the gang crammed in for a party ('party', from the speaker).
import * as THREE from 'three';
import { Character, MODELS } from './chars.js';
import { Smoke, Smoker, ShowScreen, PartyLights } from './scenes.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Collision } from './collision.js';
import { worldUV, boxAt } from './hall.js';
import * as TX from './textures.js';

const HX = 1.9, ZW = -2.6, ZD = 2.6, CEIL = 3.1;

function nightView() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, '#0b1426'); sky.addColorStop(1, '#1b2740'); g.fillStyle = sky; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#141a22'; g.fillRect(20, 105, 100, 75); g.fillStyle = '#f2c97a'; for (const [i, j] of [[0, 0], [2, 1], [1, 2], [3, 0], [0, 2]]) g.fillRect(28 + i * 23, 113 + j * 22, 14, 13);   // the next block, a few rooms still up
  g.fillStyle = '#0c120e'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc((i * 37) % 256, 140 + (i * 23) % 50, 22 + (i % 3) * 10, 0, 7); g.fill(); }
  g.fillStyle = '#0a0d0a'; g.fillRect(0, 200, 256, 56);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const BASE_SEATS = () => [
  { x: -1.33, y: 0, z: -1.25, heading: 0, hip: 0.6, clip: 'LieRead', direct: true, label: 'lie down and read', prop: 'book', taken: false },
  { x: 0.95, y: 0, z: -1.75, heading: Math.PI / 2, hip: 0.53, clip: 'SitWrite', label: 'sit at the study table', taken: false },
];
const FRIENDS = MODELS.filter((m) => /Casual/.test(m));
const NAMES = ['Kabir', 'Ishita', 'Rohan', 'Meera', 'Tanvi', 'Sid'];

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
    this.title = 'Your room, Mother Teresa Residence'; this.sub = 'Lie down with a book, or sit at the table and write. Press E at the door to leave.';
    this.exitLabel = 'leave your room'; this.camDist = 2.0;
    this.people = []; this.t = 0; this.mode = 'solo';
    // the bed: lie along it, head to the window; the study chair faces the table on the right-hand wall
    this.seats = BASE_SEATS();
    this.build();
    this.cols = { solo: this.col }; this.camColBase = this.camCol;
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
    this.M = M; this.add = add; M.dayView = M.view.map; M.nightView = nightView();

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
    // her laptop at the near end of the desk (the night in starts here), a party speaker on the floor by the bed
    this.deskLap = new THREE.Group(); this.deskLap.position.set(1.58, 0.79, -0.62); this.deskLap.rotation.y = -Math.PI / 2 - 0.15; S.add(this.deskLap);
    { const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.22), M.black), sc = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.012), M.black);
      sc.position.set(0, 0.1, -0.115); sc.rotation.x = -0.22; this.deskLap.add(b, sc); for (const m of [b, sc]) m.castShadow = true; }
    this.speaker = new THREE.Group(); this.speaker.position.set(-1.62, 0, -0.1); S.add(this.speaker);
    { const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.26), M.black); box.position.y = 0.275; box.castShadow = true;
      const cone = new THREE.MeshStandardMaterial({ color: 0x2a2b30, roughness: 0.6, metalness: 0.3 }), ring = new THREE.MeshStandardMaterial({ color: 0x40e0ff, emissive: 0x40e0ff, emissiveIntensity: 0.6 });
      this.speakerRing = ring;
      for (const [y, r] of [[0.16, 0.085], [0.38, 0.06]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 20), cone); c.rotation.z = Math.PI / 2; c.position.set(0.14, y, 0); const rg = new THREE.Mesh(new THREE.TorusGeometry(r + 0.008, 0.006, 6, 24), ring); rg.rotation.y = Math.PI / 2; rg.position.set(0.15, y, 0); this.speaker.add(c, rg); }
      this.speaker.add(box); }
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
    this.hemi = new THREE.HemisphereLight(0xfff3e2, 0x6a5a48, 1.1); S.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffd9a8, 2.2); sun.position.set(-1.5, 4.5, -8); sun.target.position.set(0, 0, 0);
    if (this.q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; }
    S.add(sun, sun.target); this.sun = sun;
    const tl = new THREE.PointLight(0xfff4e6, 6, 8, 1.3); tl.position.set(0, CEIL - 0.3, 1.0); S.add(tl); this.tube = tl;

    // collision
    this.camCol.addPolygon([[-HX, ZW], [HX, ZW], [HX, ZD], [-HX, ZD]], { solid: false });
    this.baseCol(this.col);
  }
  baseCol(c) {
    c.addPolygon([[-HX, ZW], [HX, ZW], [HX, ZD], [-HX, ZD]], { solid: false });
    c.addPolygon([[-HX, -2.45], [-0.9, -2.45], [-0.9, -0.37], [-HX, -0.37]]);    // bed
    c.addPolygon([[HX - 0.58, -2.45], [HX, -2.45], [HX, -0.21], [HX - 0.58, -0.21]]);   // counter desk
    c.addPolygon([[0.7, -2.0], [1.2, -2.0], [1.2, -1.5], [0.7, -1.5]]);          // chair
    c.addPolygon([[-HX, -0.25], [-1.45, -0.25], [-1.45, 0.05], [-HX, 0.05]]);     // speaker
    return c;

  }

  populate() {}

  // ---------------- the scenes ----------------
  // what she can do here besides the seats: start or end a scene (prompt label and the mode it leads to)
  actionAt(x, z) {
    const near = (px, pz, r = 0.65) => Math.hypot(x - px, z - pz) < r;
    if (this.mode === 'solo' && near(1.05, -0.62)) return { label: 'open the laptop: Netflix with Abhinav', mode: 'chill' };
    if (this.mode === 'chill' && near(0.25, -1.3, 0.7)) return { label: 'close the laptop (end the night in)', mode: 'solo' };
    if (this.mode !== 'party' && near(-1.05, -0.05)) return { label: 'call the gang over: party!', mode: 'party' };
    if (this.mode === 'party' && near(-1.05, -0.05)) return { label: 'turn the music off (end the party)', mode: 'solo' };
    if (this.mode === 'party' && x > -1.3 && x < 1.0 && z > 0.1 && z < 2.2) return { label: 'dance', dance: true };
    return null;
  }
  // where she stands once the scene is set
  modeEntry(m) { return m === 'chill' ? { x: -0.45, z: -0.7, bearing: 230 } : m === 'party' ? { x: -0.35, z: 1.1, bearing: 90 } : { x: -0.7, z: 0.05, bearing: 90 }; }

  buildScenes() {
    if (this.built) return; this.built = true;
    const S = this.scene, M = this.M;
    this.smoke = new Smoke(S);
    // Abhinav, shared by both scenes
    this.abhinav = new Character('Hero_Arjun', { height: 1.76 }); this.abhinav.root.visible = false; S.add(this.abhinav.root);
    this.abhSmoke = new Smoker(this.abhinav, S, this.smoke, { every: 7, phase: 3 }); this.abhSmoke.setVisible(false);
    // ---- the night in: a stool in front of the bed, the laptop on it facing the bed, an ashtray, chips ----
    const ch = this.chill = new THREE.Group(); ch.visible = false; S.add(ch);
    const red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 });
    const stool = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.17, 0.2, 0.04, 20).translate(0, 0.43, 0), new THREE.CylinderGeometry(0.15, 0.2, 0.41, 20, 1, true).translate(0, 0.205, 0)]), red);
    stool.position.set(-0.25, 0, -1.35); stool.castShadow = true; ch.add(stool);
    this.show = new ShowScreen();
    const lap = new THREE.Group(); lap.position.set(-0.22, 0.46, -1.35); lap.rotation.y = -Math.PI / 2; lap.scale.setScalar(1.15); ch.add(lap);
    lap.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.22), M.black));
    const lid = new THREE.Group(); lid.position.set(0, 0.009, -0.11); lid.rotation.x = -0.25; lap.add(lid);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.01), M.black); back.position.set(0, 0.1, -0.006); lid.add(back);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.185), new THREE.MeshBasicMaterial({ map: this.show.tex, toneMapped: false })); scr.position.set(0, 0.1, 0.0); lid.add(scr);
    this.screenPos = new THREE.Vector3(-0.22, 0.6, -1.35);
    this.glow = new THREE.PointLight(0x9fb8ff, 1.5, 3.2, 1.6); this.glow.position.set(-0.4, 0.62, -1.35); ch.add(this.glow);
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.025, 14), new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.3, metalness: 0.6 })); ash.position.set(-0.32, 0.46, -1.2); ch.add(ash);
    const chips = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.06), new THREE.MeshStandardMaterial({ color: 0xf2b134, roughness: 0.5 })); chips.position.set(-1.62, 0.52, -1.25); chips.rotation.set(-Math.PI / 2, 0, 0.5); ch.add(chips);
    this.lamp2 = new THREE.PointLight(0xffb070, 0.9, 3, 1.8); this.lamp2.position.set(1.5, 1.2, -1.2); ch.add(this.lamp2);   // the desk lamp, turned to the wall
    this.reetSmoke = null;   // made on first use (needs her character)
    // ---- the party: the gang, drinks and snacks, lights, music ----
    const pa = this.party = new THREE.Group(); pa.visible = false; S.add(pa);
    this.lights = new PartyLights(pa, { cx: 0, cz: 0.9, y: 2.45, r: 1.0, wall: [-HX + 0.03, ZW + 0.05, HX - 0.03, ZD - 0.05, CEIL] });
    const cans = []; const cc = [0xc0392b, 0x2e8b57, 0x1f5fbf, 0xd4a017];
    for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 12), new THREE.MeshStandardMaterial({ color: cc[i % 4], roughness: 0.3, metalness: 0.7 })); c.position.set(HX - 0.3 + (i % 2) * 0.12, 0.845, -2.2 + i * 0.22); pa.add(c); cans.push(c); }
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.36), new THREE.MeshStandardMaterial({ color: 0xc8a46a, roughness: 0.9 })); box.position.set(-1.38, 0.5, -0.75); box.rotation.y = 0.2; pa.add(box);
    const slice = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.012, 3), new THREE.MeshStandardMaterial({ color: 0xe8a33c, roughness: 0.7 })); slice.position.set(-1.25, 0.53, -0.62); pa.add(slice);
    this.friends = [];
    const spots = [[-0.6, 0.4], [0.65, 0.45], [-1.2, 1.4], [-0.5, 1.95], [0.3, 1.95]];
    spots.forEach(([x, z], i) => {
      const c = new Character(FRIENDS[i % FRIENDS.length]); c.root.position.set(x, 0, z); c.root.rotation.y = Math.atan2(0 - x, 1.1 - z); pa.add(c.root);
      const a = c.play('Dance', { speed: 0.9 + Math.random() * 0.2 }); if (a) a.time = Math.random() * a.getClip().duration;
      c.name = NAMES[i]; this.friends.push(c);
    });
    for (const [i, z] of [[5, -1.0], [4, -1.75]]) {   // two on the bed, talking over the music
      const c = new Character(FRIENDS[i % FRIENDS.length]); c.root.position.set(-1.12, 0.1, z); c.root.rotation.y = Math.PI / 2; pa.add(c.root);
      const a = c.play('SitTalk'); if (a) a.time = Math.random() * 3; c.name = NAMES[i]; this.friends.push(c);
    }
    this.friends[6].name = 'Ananya';
    // collisions for each scene
    this.cols.chill = this.baseCol(new Collision()); this.cols.chill.addCircle(-0.25, -1.35, 0.25);
    this.cols.party = this.baseCol(new Collision()); for (const [x, z] of spots) this.cols.party.addCircle(x, z, 0.24);
  }

  setMode(m, player) {
    this.buildScenes();
    this.mode = m; const night = m !== 'solo';
    this.chill.visible = m === 'chill'; this.party.visible = m === 'party'; this.deskLap.visible = m !== 'chill';
    this.col = this.cols[m] || this.cols.solo;
    // lights: day with the tube light, or night (the laptop / party lights)
    this.M.view.map = this.M.view.emissiveMap = night ? this.M.nightView : this.M.dayView; this.M.view.emissiveIntensity = night ? 0.5 : 0.9; this.M.view.needsUpdate = true;
    this.sun.intensity = night ? 0.12 : 2.2; this.sun.color.set(night ? 0x8fa6d8 : 0xffd9a8);
    this.hemi.intensity = m === 'chill' ? 0.22 : m === 'party' ? 0.3 : 1.1;
    this.tube.intensity = night ? 0 : 6; this.M.lamp.emissiveIntensity = night ? 0 : 2.0;
    this.speakerRing.emissiveIntensity = m === 'party' ? 3 : 0.6;
    // Abhinav: on the bed beside her seat, or dancing in the middle
    const a = this.abhinav; a.root.visible = night;
    if (m === 'chill') { a.root.position.set(-1.12, 0.08, -1.72); a.root.rotation.y = Math.PI / 2; a.play('SitIdle', { fade: 0 }); }
    if (m === 'party') { a.root.position.set(0.35, 0, 1.15); a.root.rotation.y = -Math.PI / 2; a.play('Dance', { fade: 0, speed: 1.05 }); }
    this.abhSmoke.setVisible(m === 'chill');
    // seats: her own room's, the bed beside Abhinav for the night in, none at the party
    this.seats = m === 'solo' ? BASE_SEATS() : m === 'chill' ? [{ x: -1.12, y: 0, z: -0.98, heading: Math.PI / 2, hip: 0.53, clip: 'SitIdle', label: 'sit beside Abhinav and watch', scene: 'chill', aisle: { x: -0.5, z: -0.9 }, taken: false }] : [];
    this.player = player; this.reetSmoke?.setVisible(false); this.holder = 'a'; this.pass = null;
    this.talkers = { Abhinav: a }; for (const f of this.friends) this.talkers[f.name] = f;
    return this.modeEntry(m);
  }
  // one cigarette between the two of them: whoever has it takes 2-3 drags, then hands it across
  // (both reach to a point between them, it changes hands halfway). With her away or on her phone he keeps it.
  shareSmoke(dt, player, share) {
    const A = this.abhSmoke;
    if (share && !this.reetSmoke) { this.reetSmoke = new Smoker(player.char, this.scene, this.smoke, { every: 6, side: 'Left', up: 0.06, fwd: 0.14 }); this.reetSmoke.setVisible(false); }
    const R = this.reetSmoke, hA = this.abhinav.root.rotation.y, hR = player?.heading ?? 0;
    if (!share) {
      if (this.holder === 'r' || this.pass) { this.pass = null; this.holder = 'a'; A.setVisible(true); A.t = -1; }
      R?.setVisible(false); this.holder = 'a'; A.update(dt, hA); return;
    }
    this.holder ||= 'a'; this.puffN ||= 2 + (Math.random() < 0.5 ? 1 : 0);
    if (!this.pass) {
      const S = this.holder === 'a' ? A : R; if (!S.on) S.setVisible(true);
      (this.holder === 'a' ? R : A).setVisible(false);
      S.update(dt, this.holder === 'a' ? hA : hR);
      if (S.t >= (this.puffN - 1) * S.every + 4.0) this.pass = { t: 0, from: this.holder };   // last drag done and exhaled: hand it over
      return;
    }
    // the hand-over: 1.8 s, the cigarette moves to the other hand at the midpoint
    const p = this.pass; p.t += dt; const u = Math.min(1, p.t / 1.8);
    const G = p.from === 'a' ? A : R, Rc = p.from === 'a' ? R : A;
    const ss = THREE.MathUtils.smoothstep;
    const wG = u < 0.65 ? ss(u, 0, 0.35) : 1 - ss(u, 0.65, 0.95), wR = u < 0.7 ? ss(u, 0.15, 0.45) : 1 - ss(u, 0.7, 1);
    const pa = this.abhinav.root.position, pr = player.root.position;
    const mid = this.passMid ||= new THREE.Vector3(); mid.set((pa.x + pr.x) / 2 + Math.sin(hA) * 0.3, 0.82, (pa.z + pr.z) / 2 + Math.cos(hA) * 0.3);
    if (u >= 0.5 && G.cig.visible) { G.cig.visible = false; Rc.setVisible(true); Rc.t = -1.2; }   // changes hands
    G.reach(dt, G === A ? hA : hR, mid, wG); Rc.reach(dt, Rc === A ? hA : hR, mid, wR);
    if (u >= 1) { G.setVisible(false); this.holder = p.from === 'a' ? 'r' : 'a'; this.pass = null; this.puffN = 2 + (Math.random() < 0.5 ? 1 : 0); }
  }

  // the scene's lines: once when she settles in (intro), then now and then (ambient)
  lines(kind) {
    if (this.mode === 'chill' && kind === 'intro') return [
      ['Abhinav', 'Finally. I paused it for you, sit sit.'], ['You', 'Okay, one episode. Case is due at nine.'], ['Abhinav', 'One episode. Promise.'],
      ['Abhinav', '(lights up) Want one?'], ['You', 'Pass it.'], ['Abhinav', 'Watch, this is where it gets crazy.']];
    if (this.mode === 'chill' && this.player?.seat?.scene !== 'chill') return [['Abhinav', 'Come sit, you are missing the best part.'], ['Abhinav', 'Grab the chips on your way.'], ['Abhinav', 'Reet! It is starting again.']];
    if (this.mode === 'chill') return [
      ['You', 'Wait, why did she lie to him?'], ['Abhinav', 'Because the truth is worse. Obviously.'], ['You', 'You said one episode three episodes ago.'], ['Abhinav', 'This is the one where it all makes sense.'],
      ['Abhinav', 'Bishu at seven tomorrow? We can finish the case there.'], ['You', 'Only if you buy the chai.'], ['Abhinav', '...I did not see that coming.'], ['You', 'Told you. Next episode?'], ['Abhinav', 'Next episode.'], ['Abhinav', 'Here, your turn. Do not finish it.'], ['You', 'Two drags and it is yours again.']];
    if (this.mode === 'party') return [
      ['Kabir', 'Who is on aux? Play something Punjabi!'], ['Ishita', 'Reet! Come dance!'], ['Rohan', 'Warden does rounds at one, keep it down!'], ['Abhinav', 'Best room in Teresa, I am telling you.'],
      ['Meera', 'Somebody order Maggi from the night canteen.'], ['Tanvi', 'Abhinav, show them the step from Ensemble.'], ['Ananya', 'Is that my charger? That is my charger.'], ['Kabir', 'One more song! One more!']];
    return null;
  }
  // a speaker's body language while their line is up
  speak(name, on) {
    const c = this.talkers?.[name]; if (!c || !c.root.visible) return;
    if (this.mode === 'chill' && c === this.abhinav) c.play(on ? 'SitTalk' : 'SitIdle', { fade: 0.35 });
  }
  seatView(seat) {
    if (seat.scene === 'chill') return { pos: new THREE.Vector3(-1.4, 1.7, 0.3), at: new THREE.Vector3(-0.25, 0.55, -1.45), k: 2.2 };
    return seat.clip === 'LieRead' ? { pos: new THREE.Vector3(0.7, 1.75, 0.6), at: new THREE.Vector3(-1.35, 0.6, -1.7), k: 2.2 }
      : { pos: new THREE.Vector3(-0.6, 1.65, -0.4), at: new THREE.Vector3(1.6, 0.85, -1.9), k: 2.2 };
  }
  // the two-shot while the intro plays: from beside the laptop, both of them on the bed in its light
  introView(seat) { return seat.scene === 'chill' ? { pos: new THREE.Vector3(0.05, 1.05, -1.0), at: new THREE.Vector3(-1.1, 0.95, -1.38), k: 2.4 } : null; }
  clearView() {} showAll() {}
  nearestSeat(x, z, maxD = 1.3) {
    let best = null, bd = maxD;
    for (const s of this.seats) { if (s.taken) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  aisleBeside(seat) { return seat.aisle || (seat.clip === 'LieRead' ? { x: -0.45, z: -1.2 } : { x: 0.35, z: -1.3 }); }
  update(dt, near, player) {
    this.t += dt; this.fan.rotation.y += dt * 9;
    if (this.mode === 'solo' || !this.built) return null;
    this.abhinav.update(dt);
    if (this.mode === 'chill') {
      this.show.update(dt); this.glow.intensity = 1.6 * this.show.light;
      const seated = player?.seat?.scene === 'chill';
      // seated, she watches the screen (unless she is on her phone)
      if (seated && !player.phoneOn) { player.lookTarget = this.screenPos; this.looking = true; } else if (this.looking) { if (player.lookTarget === this.screenPos) player.lookTarget = null; this.looking = false; }
      this.shareSmoke(dt, player, seated && !player.phoneOn);
    }
    if (this.mode === 'party') {
      const beat = Math.max(0, Math.cos(this.t * Math.PI * 2 * 2)) ** 8;   // 120 bpm
      this.lights.update(dt, beat); this.speakerRing.emissiveIntensity = 2 + beat * 4;
      for (const f of this.friends) f.update(dt);
    }
    this.smoke.update(dt, this.t);
    return null;
  }
}
