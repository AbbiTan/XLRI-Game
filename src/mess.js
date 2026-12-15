// The student mess behind the Fr Enright Residence entrance: long steel-topped tables with benches, steel
// thalis (rice, dal, sabzi, roti), the serving counter with big steel vessels and the mess staff, a menu board,
// ceiling fans, a water cooler, and students eating. Abhinav has a table by the window with two thalis on it:
// she sits across from him, they eat and talk, and now and then one of them passes the other something to try.
// Same interface as the other interiors (hall.js). Room frame: x across, z from the counter (-z) to the door (+z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Collision } from './collision.js';
import { grasp } from './ik.js';
import { Character, MODELS } from './chars.js';
import { worldUV, boxAt } from './hall.js';
import * as TX from './textures.js';
import { windowMaterial } from './interiors.js';

const HW = 7.5, FRONT = -8, BACK = 8, CEIL = 3.8;
const TX_ = [-4.6, 0, 4.6], TZ = [-2.2, 3.4], TL = 3.8, TWD = 0.9, BENCH = 0.72;   // table centres, length (z), width (x), bench offset
const STUDENTS = MODELS.filter((m) => !/Chef|Worker|Doctor|OldClassy/.test(m));

const menuTex = () => TX.signTexture([
  { text: 'MESS MENU · TODAY', font: '800 64px "Segoe UI",Arial', color: '#7a1f1f' },
  { text: 'Breakfast  Poha · Jalebi · Chai', font: '500 40px "Segoe UI",Arial', color: '#1b1b1f' },
  { text: 'Lunch  Rice · Dal tadka · Aloo gobi · Roti', font: '500 40px "Segoe UI",Arial', color: '#1b1b1f' },
  { text: 'Snacks  Samosa · Chai', font: '500 40px "Segoe UI",Arial', color: '#1b1b1f' },
  { text: 'Dinner  Paneer butter masala · Jeera rice', font: '500 40px "Segoe UI",Arial', color: '#1b1b1f' },
  { text: 'Sunday special: Gulab jamun', font: 'italic 600 40px Georgia,serif', color: '#b3261e' },
], { bg: '#fbf6e6', w: 1024, h: 640 }).texture;

export class Mess {
  constructor(quality) {
    this.q = quality;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0d0c0b);
    this.col = new Collision(); this.camCol = new Collision();
    this.groundAt = () => 0;
    this.door = { x: 5.8, z: BACK - 0.6 }; this.entry = { x: 5.8, z: BACK - 1.6, bearing: 0 };
    this.title = 'Student Mess'; this.sub = 'Lunch is on. Abhinav has a table by the window with a thali waiting for you. E at the door to leave.';
    this.exitLabel = 'leave the mess'; this.camDist = 3.2;
    this.seats = []; this.people = []; this.t = 0; this.takesSidekick = true;
    this.build();
  }

  build() {
    const S = this.scene;
    const M = {
      floor: new THREE.MeshStandardMaterial({ map: TX.photo('Tiles074_Color'), color: 0xcfc6b4, roughness: 0.35 }),
      wall: new THREE.MeshStandardMaterial({ map: TX.photo('Plaster001_Color'), color: 0xf0e6c8, roughness: 0.95 }),
      dado: new THREE.MeshStandardMaterial({ color: 0x5f7f6a, roughness: 0.6 }),
      ceil: new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 1 }),
      top: new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.25, metalness: 0.85 }),
      leg: new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.5, metalness: 0.6 }),
      bench: new THREE.MeshStandardMaterial({ map: TX.photo('Wood049_Color'), color: 0x9a6a40, roughness: 0.55 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xd6d9dd, roughness: 0.18, metalness: 0.95 }),
      rice: new THREE.MeshStandardMaterial({ color: 0xf6f2e6, roughness: 0.9 }),
      dal: new THREE.MeshStandardMaterial({ color: 0xe0a628, roughness: 0.5 }),
      sabzi: new THREE.MeshStandardMaterial({ color: 0xc8742a, roughness: 0.7 }),
      green: new THREE.MeshStandardMaterial({ color: 0x5f8a2e, roughness: 0.7 }),
      roti: new THREE.MeshStandardMaterial({ color: 0xc89a5a, roughness: 0.9 }),
      jamun: new THREE.MeshStandardMaterial({ color: 0x5a2410, roughness: 0.35 }),
      counter: new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.3, metalness: 0.7 }),
      tile: new THREE.MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.2 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8ee, emissiveIntensity: 1.8 }),
      view: windowMaterial('10_scholar_and_east_road', 0.02, 0.54, 0.45, 0.43, -1),
      white: new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.6 }),
      blue: new THREE.MeshStandardMaterial({ color: 0x2a5d9f, roughness: 0.4 }),
    };
    this.M = M;
    const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; S.add(m); return m; };

    // shell: tiled floor, cream walls over a green oil-paint dado, windows down the left wall
    const fl = add(worldUV(boxAt(2 * HW, 0.02, BACK - FRONT, 0, -0.01, 0), 0.45), M.floor, false); void fl;
    for (const s of [-1, 1]) { const w = add(new THREE.PlaneGeometry(BACK - FRONT, CEIL), M.wall, false); w.position.set(s * HW, CEIL / 2, 0); w.rotation.y = -s * Math.PI / 2; }
    const fw = add(new THREE.PlaneGeometry(2 * HW, CEIL), M.wall, false); fw.position.set(0, CEIL / 2, FRONT);
    const bw = add(new THREE.PlaneGeometry(2 * HW, CEIL), M.wall, false); bw.position.set(0, CEIL / 2, BACK); bw.rotation.y = Math.PI;
    const ce = add(new THREE.PlaneGeometry(2 * HW, BACK - FRONT), M.ceil, false); ce.rotation.x = Math.PI / 2; ce.position.y = CEIL;
    add(mergeGeometries([boxAt(0.03, 1.1, BACK - FRONT, -HW + 0.015, 0.55, 0), boxAt(0.03, 1.1, BACK - FRONT, HW - 0.015, 0.55, 0), boxAt(2 * HW, 1.1, 0.03, 0, 0.55, BACK - 0.015)]), M.dado, false);
    const wins = [], frames = [];
    for (let z = -5; z <= 6; z += 2.8) { wins.push(boxAt(0.02, 1.4, 1.8, -HW + 0.02, 2.0, z)); frames.push(boxAt(0.06, 1.5, 0.06, -HW + 0.05, 2.0, z), boxAt(0.06, 0.06, 1.9, -HW + 0.05, 1.3, z), boxAt(0.06, 0.06, 1.9, -HW + 0.05, 2.7, z)); }
    add(mergeGeometries(wins), M.view, false); add(mergeGeometries(frames), M.leg);
    const reveals = [boxAt(0.14, 1.3, BACK - FRONT, -HW - 0.09, 0.65, 0),
      boxAt(0.14, CEIL - 2.7, BACK - FRONT, -HW - 0.09, (CEIL + 2.7) / 2, 0)];
    for (let z = -3.6; z < 6; z += 2.8) reveals.push(boxAt(0.14, 1.4, 1, -HW - 0.09, 2, z));
    add(mergeGeometries(reveals), M.wall);
    const tubes = []; for (let x = -5; x <= 5; x += 5) for (let z = -6; z <= 6; z += 3) tubes.push(boxAt(1.2, 0.05, 0.08, x, CEIL - 0.04, z));
    add(mergeGeometries(tubes), M.lamp, false);
    // ceiling fans
    this.fans = [];
    for (const [x, z] of [[-4.6, -2.2], [0, -2.2], [4.6, -2.2], [-4.6, 3.4], [0, 3.4], [4.6, 3.4]]) {
      const f = new THREE.Group(); f.position.set(x, CEIL - 0.5, z); S.add(f);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45), M.leg); rod.position.y = 0.25; f.add(rod);
      f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 14), M.white));
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.012, 0.12), M.white); b.position.x = 0.4; b.rotation.x = 0.08; const a = new THREE.Group(); a.rotation.y = i * Math.PI * 2 / 3; a.add(b); f.add(a); }
      this.fans.push(f);
    }

    // tables: steel tops on dark legs, a bench down each long side; seats every 0.62 m along the benches
    const tops = [], legs = [], benches = [];
    for (const tx of TX_) for (const tz of TZ) {
      tops.push(boxAt(TWD, 0.04, TL, tx, 0.75, tz));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(boxAt(0.05, 0.73, 0.05, tx + sx * (TWD / 2 - 0.08), 0.365, tz + sz * (TL / 2 - 0.15)));
      for (const s of [-1, 1]) {
        benches.push(boxAt(0.32, 0.05, TL, tx + s * BENCH, 0.45, tz), boxAt(0.04, 0.43, TL - 0.3, tx + s * BENCH, 0.215, tz));
        for (let k = 0; k < 6; k++) {
          const z = tz - TL / 2 + 0.32 + k * 0.63;
          this.seats.push({ x: tx + s * (BENCH - 0.02), y: 0, z, heading: s < 0 ? Math.PI / 2 : -Math.PI / 2, hip: 0.47, clip: 'SitIdle', side: s, tx, taken: false });
        }
      }
    }
    add(mergeGeometries(tops), M.top); add(mergeGeometries(legs), M.leg); add(worldUV(mergeGeometries(benches), 0.6), M.bench);

    // the serving counter across the front: a steel-topped counter on tiles, vessels with lids, a stack of thalis
    add(mergeGeometries([boxAt(10, 0.9, 0.8, 0, 0.45, FRONT + 1.6)]), M.tile);
    add(boxAt(10.1, 0.05, 0.9, 0, 0.92, FRONT + 1.6), M.counter);
    for (let i = 0; i < 6; i++) {
      const x = -4 + i * 1.6, h = 0.32 + (i % 2) * 0.1;
      add(new THREE.CylinderGeometry(0.28, 0.25, h, 22).translate(x, 0.95 + h / 2, FRONT + 1.6), M.steel);
      const fill = [M.rice, M.dal, M.sabzi, M.green, M.dal, M.roti][i];
      add(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 22).translate(x, 0.95 + h - 0.03, FRONT + 1.6), fill, false);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6).translate(x + 0.15, 0.95 + h, FRONT + 1.55).rotateZ(0), M.steel);   // ladle
    }
    for (let i = 0; i < 14; i++) add(new THREE.CylinderGeometry(0.17, 0.15, 0.012, 22).translate(4.6, 0.96 + i * 0.013, FRONT + 1.45), M.steel, false);
    const mt = menuTex(); const menu = add(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.8 }), false); menu.position.set(0, 2.4, FRONT + 0.02);
    add(boxAt(2.5, 1.6, 0.03, 0, 2.4, FRONT + 0.005), M.bench, false);
    const sign = TX.signTexture([{ text: 'FR ENRIGHT MESS', font: '800 90px "Segoe UI",Arial', color: '#ffffff' }], { bg: '#7a1f1f', w: 1024, h: 150 }).texture;
    const sg = add(new THREE.PlaneGeometry(3.6, 0.5), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 }), false); sg.position.set(0, 3.45, FRONT + 0.02);
    // water cooler and a hand-wash basin by the door, a door on the back wall
    add(boxAt(0.6, 1.3, 0.55, HW - 0.4, 0.65, 1.0), M.steel); add(boxAt(0.5, 0.25, 0.3, HW - 0.42, 0.9, 1.3), M.blue);
    add(boxAt(0.9, 0.12, 0.5, HW - 0.3, 0.85, 3.4), M.white); add(boxAt(0.08, 0.6, 0.4, HW - 0.25, 0.5, 3.4), M.white);
    add(boxAt(1.4, 2.4, 0.06, 5.8, 1.2, BACK - 0.03), M.bench);
    const exitT = TX.signTexture([{ text: 'EXIT', font: '900 150px "Segoe UI",Arial', color: '#eaffea' }], { bg: '#0f7a35', w: 512, h: 200 }).texture;
    const ex = add(new THREE.PlaneGeometry(0.6, 0.24), new THREE.MeshStandardMaterial({ map: exitT, emissiveMap: exitT, emissive: 0xffffff, emissiveIntensity: 1.2 }), false); ex.position.set(5.8, 2.65, BACK - 0.04); ex.rotation.y = Math.PI;

    // thali geometry (merged per seat later): a steel plate, three katoris, a mound of rice, two rotis
    this.thaliParts = {
      plate: new THREE.CylinderGeometry(0.17, 0.15, 0.014, 22), kat: new THREE.CylinderGeometry(0.045, 0.035, 0.035, 14, 1, true),
      fill: new THREE.CylinderGeometry(0.042, 0.042, 0.008, 14), rice: new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), roti: new THREE.CylinderGeometry(0.075, 0.075, 0.006, 16),
      glass: new THREE.CylinderGeometry(0.035, 0.028, 0.1, 14, 1, true),
    };

    // light: bright tube lights, daylight through the windows
    this.hemi = new THREE.HemisphereLight(0xfff8ec, 0x5a5044, 1.3);
    S.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff0d8, 1.5); sun.position.set(-14, 9, 2); sun.target.position.set(0, 0, 0);
    if (this.q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; }
    S.add(sun, sun.target); this.sun = sun;
    for (const [x, z] of [[-4, -3], [4, -3], [-4, 4], [4, 4]]) { const p = new THREE.PointLight(0xfff4e6, 7, 11, 1.4); p.position.set(x, CEIL - 0.4, z); S.add(p); }

    // collision: walls; tables, benches and the counter block her
    const outline = [[-HW, FRONT], [HW, FRONT], [HW, BACK], [-HW, BACK]];
    for (const c of [this.col, this.camCol]) c.addPolygon(outline, { solid: false });
    for (const tx of TX_) for (const tz of TZ) this.col.addPolygon([[tx - BENCH - 0.18, tz - TL / 2], [tx + BENCH + 0.18, tz - TL / 2], [tx + BENCH + 0.18, tz + TL / 2], [tx - BENCH - 0.18, tz + TL / 2]]);
    this.col.addPolygon([[-5.1, FRONT + 1.15], [5.1, FRONT + 1.15], [5.1, FRONT + 2.05], [-5.1, FRONT + 2.05]]);
    this.col.addPolygon([[HW - 0.75, 0.7], [HW, 0.7], [HW, 3.7], [HW - 0.75, 3.7]]);
  }

  // a thali in front of a seat: x/z of the seat, which way the diner faces (side), optional sweet
  thali(seat, extra) {
    const P = this.thaliParts, M = this.M, cx = seat.tx + seat.side * 0.2, cz = seat.z, y = 0.77, g = new THREE.Group();
    const m = (geo, mat, x, yy, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, yy, z); o.castShadow = false; o.receiveShadow = true; g.add(o); return o; };
    m(P.plate, M.steel, cx, y + 0.007, cz);
    const ks = [[0.07, -0.08, M.dal], [0.07, 0.0, M.sabzi], [0.07, 0.08, extra ? M.jamun : M.green]];
    for (const [dx, dz, f] of ks) { const x = cx - seat.side * dx, z = cz + dz; m(P.kat, M.steel, x, y + 0.03, z); m(P.fill, f, x, y + 0.04, z); }
    m(P.rice, M.rice, cx + seat.side * 0.05, y + 0.012, cz - 0.04).scale.set(1, 0.6, 1);
    const r = m(P.roti, M.roti, cx + seat.side * 0.04, y + 0.02, cz + 0.07); r.rotation.z = 0.06;
    m(P.glass, new THREE.MeshStandardMaterial({ color: 0xdfe8e6, transparent: true, opacity: 0.4, roughness: 0.05, side: THREE.DoubleSide }), cx - seat.side * 0.02, y + 0.05, cz + 0.22);
    this.scene.add(g); return g;
  }

  populate(n = 24) {
    const S = this.scene, pick = (a) => a[Math.floor(Math.random() * a.length)];
    // Abhinav by the window (the left table, near end), her place across from him
    const ab = this.seats.find((s) => s.tx === TX_[0] && s.side > 0 && Math.abs(s.z - (TZ[0] - TL / 2 + 0.32 + 2 * 0.63)) < 0.01);
    const mine = this.seats.find((s) => s.tx === TX_[0] && s.side < 0 && Math.abs(s.z - ab.z) < 0.01);
    ab.taken = true; Object.assign(mine, { label: 'sit across from Abhinav and eat', scene: 'mess', clip: 'SitTea', prop: 'roti', hip: 0.47 });
    this.abSeat = ab; this.mySeat = mine; ab.sideAt = { x: ab.x, y: 0.05, z: ab.z, h: ab.heading }; ab.sideClip = 'SitIdle';
    this.abhinav = new Character('Hero_Arjun', { height: 1.76 }); this.abhinav.root.position.set(ab.x, 0.05, ab.z); this.abhinav.root.rotation.y = ab.heading; S.add(this.abhinav.root);
    this.abhinav.play('SitIdle'); this.people.push(this.abhinav);
    this.thali(ab, true); this.thali(mine, false);
    // the thing they pass across: a katori of gulab jamun (his), later a roti (hers)
    const kat = new THREE.Group(); const P = this.thaliParts;
    const k1 = new THREE.Mesh(P.kat, this.M.steel), k2 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), this.M.jamun); k2.position.y = 0.012; k1.position.y = 0; kat.add(k1, k2);
    const k3 = k2.clone(); k3.position.set(0.018, 0.012, 0.01); kat.add(k3); kat.visible = false; S.add(kat); this.passK = kat;
    const rt = new THREE.Mesh(P.roti, this.M.roti); rt.visible = false; S.add(rt); this.passR = rt;
    this.passT = 9; this.pass = null; this.passN = 0;
    // students eating at the other places
    const free = this.seats.filter((s) => !s.taken && s !== mine && !(s.tx === TX_[0] && Math.abs(s.z - ab.z) < 0.7));
    for (let i = 0; i < n && free.length; i++) {
      const s = free.splice(Math.floor(Math.random() * free.length), 1)[0]; s.taken = true;
      const c = new Character(pick(STUDENTS)); c.root.position.set(s.x, 0.05, s.z); c.root.rotation.y = s.heading; S.add(c.root);
      const a = c.play(Math.random() < 0.4 ? 'SitTalk' : 'SitIdle'); if (a) a.time = Math.random() * a.getClip().duration;
      c.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      this.people.push(c); this.thali(s, Math.random() < 0.2);
    }
    // the mess staff behind the counter, and one walking round with a jug
    for (const x of [-2.4, 1.8]) { const c = new Character(Math.random() < 0.5 ? 'Chef_Male' : 'Worker_Male'); c.root.position.set(x, 0, FRONT + 0.75); S.add(c.root); c.play(x < 0 ? 'Interact' : 'Idle'); this.people.push(c); }
    this.server = new Character('Worker_Male'); this.server.root.position.set(2.3, 0, 0.6); S.add(this.server.root); this.server.play('Walk', { speed: 0.8 }); this.people.push(this.server);
    this.route = [[2.3, 0.6], [2.3, 6.5], [-2.3, 6.5], [-2.3, 0.6], [-2.3, -5.3], [2.3, -5.3]]; this.ri = 1;
    // a queue at the counter
    for (let i = 0; i < 3; i++) { const c = new Character(pick(STUDENTS)); c.root.position.set(-0.6 + i * 0.1, 0, FRONT + 2.6 + i * 0.75); c.root.rotation.y = Math.PI; S.add(c.root); c.play(i ? 'Idle' : 'Interact'); this.people.push(c); }
  }

  // the scene's lines: once she sits down across from him (intro), then lunch going on (ambient)
  lines(kind) {
    const at = this.player?.seat === this.mySeat;
    if (kind === 'intro') return [
      ['Abhinav', 'Finally! I took a thali for you before the paneer ran out.'], ['You', 'You are a lifesaver. I am starving.'],
      ['Abhinav', 'Careful, the dal is lethal today. In a good way.'], ['You', 'Mess dal on day three and I already love it. Is that normal?'],
      ['Abhinav', 'Wait till Sunday. Gulab jamun. People queue at noon.'], ['You', 'Then we come at eleven fifty.']];
    if (!at) return [['Abhinav', 'Reet! Over here, by the window.'], ['Abhinav', 'Your thali is getting cold!']];
    return [
      ['Abhinav', 'Here, try this. The gulab jamun, I got two.'], ['You', 'Okay, that is unfair. Why is mess food this good?'],
      ['You', 'Have my roti, I took one too many.'], ['Abhinav', 'You are sharing food with me already? This is serious.'],
      ['Abhinav', 'So, how was the first class? Honestly.'], ['You', 'Scary. Fun. Mostly scary.'],
      ['Abhinav', 'My roommate eats four rotis and then says he is on a diet.'], ['You', 'Haha. Mine sleeps through every alarm.'],
      ['Abhinav', 'Chai at Bishu after this?'], ['You', 'You and chai. Fine. Yes.'], ['Abhinav', 'One more jamun? Last one, I promise.']];
  }
  speak(name, on) { if (name === 'Abhinav' && !this.pass) this.abPlay(on ? 'SitTalk' : 'SitIdle'); }
  introView(seat) {
    if (seat.scene !== 'mess') return null;
    return { pos: new THREE.Vector3(seat.tx, 1.55, seat.z + 1.9), at: new THREE.Vector3(seat.tx, 0.95, seat.z), k: 2.4 };
  }
  seatView(seat) {
    if (seat.scene === 'mess') return { pos: new THREE.Vector3(seat.x - 1.1, 1.75, seat.z + 1.1), at: new THREE.Vector3(seat.tx + 0.9, 0.95, seat.z - 0.2), k: 2.2 };
    return { pos: new THREE.Vector3(seat.x - seat.side * 1.6, 1.85, seat.z + 1.2), at: new THREE.Vector3(seat.tx, 0.8, seat.z), k: 2.2 };
  }
  clearView(pos, r = 1.2) { for (const c of this.people) { const q = c.root.position; c.root.visible = c === this.abhinav ? !this.sideC : Math.hypot(q.x - pos.x, q.z - pos.z) > r; } }
  showAll() { for (const c of this.people) c.root.visible = !(c === this.abhinav && this.sideC); }
  // the seat he takes: his own across from her place, else the one across the table from hers, else beside her
  seatBeside(seat) {
    const at = (s) => { s.sideAt = { x: s.x, y: 0.05, z: s.z, h: s.heading }; s.sideClip = 'SitIdle'; return s; };
    if (seat === this.mySeat && !this.abSeat.taken) return this.abSeat;
    const across = this.seats.find((q) => !q.taken && q.tx === seat.tx && q.side === -seat.side && Math.abs(q.z - seat.z) < 0.05);
    if (across) return at(across);
    const next = this.seats.filter((q) => !q.taken && q.tx === seat.tx && q.side === seat.side && Math.abs(Math.abs(q.z - seat.z) - 0.63) < 0.05)[0];
    return next ? at(next) : null;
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

  nearestSeat(x, z, maxD = 1.3) {
    let best = null, bd = maxD;
    for (const s of this.seats) { if (s.taken) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  aisleBeside(seat) { return { x: seat.tx + seat.side * (BENCH + 0.55), z: seat.z }; }

  // passing food across the table: an arc from one plate to the other, then it sits by the new owner's thali
  updatePass(dt, seated) {
    if (!seated) {
      if (this.pass) {
        if (this.pass.his && this.ab.currentName === 'SitTalk') this.abPlay('SitIdle');
        this.pass.o.position.copy(this.pass.to); this.pass = null; this.passT = 9;
      }
      return;
    }
    if (!this.pass) {
      this.passT -= dt; if (this.passT > 0) return;
      const his = this.passN % 2 === 0, o = his ? this.passK : this.passR;
      const a = his ? this.abSeat : this.mySeat, b = his ? this.mySeat : this.abSeat;
      this.pass = { o, t: 0, dur: 2.05, from: new THREE.Vector3(a.tx + a.side * 0.12, 0.8, a.z - 0.2), to: new THREE.Vector3(b.tx + b.side * 0.24, 0.8, b.z - 0.21), his };
      o.visible = true; o.position.copy(this.pass.from); this.passN++;
      if (his) this.abPlay('SitTalk');
      return;
    }
    const p = this.pass; p.t += dt; const u = Math.min(1, p.t / p.dur), e = THREE.MathUtils.smoothstep(u, .2, .8);
    p.o.position.lerpVectors(p.from, p.to, e); p.o.position.y = 0.8 + Math.sin(Math.PI * e) * 0.038;
    if (u >= 1) { if (p.his) this.abPlay('SitIdle'); this.pass = null; this.passT = 11 + Math.random() * 8; }
  }

  afterPose(dt, player) {
    if (!this.pass) return;
    const p = this.pass, u = p.t / p.dur;
    // Reach from either side of the table, with a short overlap.
    for (const mine of [false, true]) {
      const c = mine ? player.char : this.ab;
      const t = mine === p.his ? 1 - u : u;
      const w = THREE.MathUtils.smoothstep(t, 0, .2) * (1 - THREE.MathUtils.smoothstep(t, .42, .65));
      if (!w) continue;
      const sign = -(mine ? this.mySeat : this.abSeat).side;
      const pole = this.elbow ||= new THREE.Vector3();
      const along = this.fingers ||= new THREE.Vector3();
      c.root.localToWorld(pole.set(sign * .38, .5, .1));
      along.set(-sign * .32, -.15, 1).transformDirection(c.root.matrixWorld);
      grasp(c, sign > 0 ? 'Left' : 'Right', p.o.position, along, pole, w);
    }
  }

  update(dt, near, player) {
    this.t += dt; this.player = player;
    for (const f of this.fans) f.rotation.y += dt * 8;
    // the server walks his round with a jug of water
    if (this.server) {
      const q = this.server.root.position, [tx, tz] = this.route[this.ri], dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz);
      if (d < 0.1) this.ri = (this.ri + 1) % this.route.length; else { const v = Math.min(d, dt * 1.0); q.x += dx / d * v; q.z += dz / d * v; this.server.root.rotation.y = Math.atan2(dx, dz); }
    }
    const seated = player?.seat === this.mySeat;
    this.updatePass(dt, seated && !player.phoneOn && player.char.currentName === 'SitTea');
    // across from him she looks at Abhinav while they talk (not while on her phone)
    if (player) {
      this.abHead ||= new THREE.Vector3();
      if (seated && !player.phoneOn) { player.lookTarget = this.abHead.copy(this.ab.root.position).setY(1.25); this.looking = true; }
      else if (this.looking) { if (player.lookTarget === this.abHead) player.lookTarget = null; this.looking = false; }
    }
    for (const c of this.people) c.update(dt);
    return null;
  }
}
