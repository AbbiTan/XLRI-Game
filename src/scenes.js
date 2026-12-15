// Small pieces the indoor scenes share: a cigarette with its smoke and the hand-to-mouth drag (two-bone IK on
// top of whatever seated clip plays), a laptop screen playing a show, and party lights.
import * as THREE from 'three';
import { grasp, fingerAxis } from './ik.js';
export { Smoke } from './vapour.js';

// ---------------- a cigarette between the fingers, and the drag ----------------
let CIG = null;
function cigarette() {
  if (!CIG) CIG = {
    paper: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8 }),
    filt: new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.8 }),
    ember: new THREE.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff5a14, emissiveIntensity: 2.5 }),
  };
  const g = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.062, 8), CIG.paper); paper.position.y = 0.031 + 0.022;
  const filt = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.022, 8), CIG.filt); filt.position.y = 0.011;
  const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0042, 0.006, 8), CIG.ember.clone()); ember.position.y = 0.087;
  g.add(paper, filt, ember); g.userData.ember = ember;
  return g;   // filter at the origin, lit end along +y
}

const breath = { size: .061, grow: .52, life: 3.45, alpha: .128 };
const wisp = { size: .024, grow: .129, life: 2.4, alpha: .15 };
const up = new THREE.Vector3(0, 1, 0), rise = new THREE.Vector3(0, .095, 0);
const lip = new THREE.Vector3(), forward = new THREE.Vector3(), across = new THREE.Vector3();
const pole = new THREE.Vector3(), grip = new THREE.Vector3(), target = new THREE.Vector3();
const along = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion();
const smooth = THREE.MathUtils.smoothstep;

export class Smoker {
  constructor(char, scene, smoke, { every = 9, phase = 0, side = 'Right' } = {}) {
    this.c = char; this.smoke = smoke; this.every = every; this.phase = phase; this.side = side;
    this.cig = cigarette(); scene.add(this.cig);
    this.setVisible(true);
  }

  setVisible(v) {
    if (v === this.on) return;
    this.on = this.cig.visible = v;
    this.t = this.phase;
    this.w = this.trail = this.exhaled = 0;
    this.drew = false;
  }

  // Animate the grip relative to the final, posed face. Both actors use
  // the same filter location and angle at the midpoint of the handoff.
  pose(dt, heading, pass, w) {
    const c = this.c, sign = this.side === 'Right' ? -1 : 1;
    const hand = c.seatPose.bones[this.side + 'Hand'];
    c.face.lips(lip, forward);
    across.set(Math.cos(heading), 0, -Math.sin(heading)).multiplyScalar(sign);
    c.root.localToWorld(pole.set(.38 * sign, .39, -.085));
    c.root.localToWorld(grip.set(.174 * sign, c.seatHeight + .195, .325));
    dir.set(Math.sin(heading), -.12, Math.cos(heading));
    along.copy(dir).addScaledVector(across, -.42);
    if (pass) {
      // Give the two wrists different approach directions.
      target.copy(pass);
      along.lerp(across, w * .84);
    } else {
      dir.lerp(forward, w).addScaledVector(across, .28 * w).normalize();
      target.copy(lip).addScaledVector(dir, .022);
      along.lerp(across.multiplyScalar(-1).addScaledVector(forward, -.28).addScaledVector(up, .53), w);
    }
    grip.lerp(target, w).addScaledVector(up, .21 * w * (1 - w));
    grasp(c, this.side, grip, along.normalize(), pole, this.cig.visible ? 1 : w, .111);
    if (!this.cig.visible) return;
    hand.getWorldPosition(grip);
    fingerAxis(c, this.side, along).applyQuaternion(hand.getWorldQuaternion(q));
    this.cig.position.copy(grip).addScaledVector(along, .111).addScaledVector(dir, -.022);
    this.cig.quaternion.setFromUnitVectors(up, dir.normalize());
    const glow = pass ? 0 : smooth(w, .82, 1);
    this.cig.userData.ember.material.emissiveIntensity = 1.05 + glow * 4.6 + .13 * Math.sin(this.t * 7);
    this.trail += dt;
    target.copy(this.cig.position).addScaledVector(dir, .09);
    while (this.trail >= .05) {
      this.trail -= .05;
      this.smoke.emit(target, rise, wisp, this.trail - dt);
    }
  }

  update(dt, heading) {
    if (!this.on) return;
    // Wait for a gap in the line before bringing a hand up to the mouth.
    const before = this.t % this.every;
    if (!this.c.face.phrase || before > .05 || this.t < 0) this.t += dt;
    const t = this.t % this.every;
    if (t < before) { this.exhaled = 0; this.drew = false; }
    const want = smooth(t, .08, .93) * (1 - smooth(t, 1.87, 2.69));
    this.w = this.c.face.phrase ? Math.max(0, this.w - dt * 2.4) : Math.min(want, this.w + dt * 2.4);
    this.pose(dt, heading, null, this.w);
    if (this.w > .95) this.drew = true;
    if (!this.drew || t < 2.68) return;
    // Emission is per second, independent of the display refresh rate.
    const count = Math.floor(Math.min(1, t - 2.68) * 32);
    while (this.exhaled < count) {
      const f = ++this.exhaled / 32;
      dir.copy(forward).multiplyScalar(.61 - .36 * f).addScaledVector(up, .054);
      this.smoke.emit(lip, dir, breath, Math.min(0, t - 2.68 - f - dt));
    }
  }

  reach(dt, heading, point, w) { this.pose(dt, heading, point, w); }
}

// ---------------- a laptop playing a series ----------------
// A canvas "show" redrawn a few times a second: a night scene, two figures, subtitles, the progress bar.
export class ShowScreen {
  constructor() {
    const c = this.canvas = document.createElement('canvas'); c.width = 512; c.height = 320;
    this.g = c.getContext('2d'); this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.t = 0; this.acc = 1; this.subs = ['Where were you last night?', '...', 'You know where I was.', 'Then why lie to me?', '[ tense music ]', 'Because the truth is worse.', '...', 'Tell me anyway.'];
    this.light = 1;
  }
  update(dt) {
    this.t += dt; this.acc += dt; if (this.acc < 0.12) return; this.acc = 0;
    const g = this.g, t = this.t, shot = Math.floor(t / 6) % 4;
    const hue = [215, 260, 20, 190][shot];
    const sky = g.createLinearGradient(0, 0, 0, 320); sky.addColorStop(0, `hsl(${hue},45%,${16 + shot * 4}%)`); sky.addColorStop(1, `hsl(${hue + 20},35%,6%)`);
    g.fillStyle = sky; g.fillRect(0, 0, 512, 320);
    // city lights or a room, depending on the shot
    g.fillStyle = `hsla(${hue + 160},80%,70%,0.55)`;
    for (let i = 0; i < 26; i++) { const x = (i * 97 + shot * 41) % 512, y = 60 + ((i * 53) % 120); g.fillRect(x, y, 6, 9); }
    // two figures talking: a slow push-in
    const k = 1 + (t % 6) * 0.03, cx = 256;
    g.save(); g.translate(cx, 300); g.scale(k, k); g.translate(-cx, -300);
    for (const [x, tone] of [[170, '#2a2c33'], [340, '#1d1f25']]) { g.fillStyle = tone; g.beginPath(); g.arc(x, 165, 34, 0, 7); g.fill(); g.fillRect(x - 55, 196, 110, 140); }
    g.restore();
    // subtitle
    const s = this.subs[Math.floor(t / 3.2) % this.subs.length];
    g.font = '600 22px "Segoe UI",Arial'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.55)'; const w = g.measureText(s).width; g.fillRect(256 - w / 2 - 8, 262, w + 16, 30);
    g.fillStyle = '#fff'; g.fillText(s, 256, 284);
    // the series' red N, top left, for the first seconds of each shot; the progress bar
    if (t % 6 < 2) { g.fillStyle = '#e50914'; g.font = '900 40px Arial'; g.textAlign = 'left'; g.fillText('N', 14, 46); }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(16, 306, 480, 4); g.fillStyle = '#e50914'; g.fillRect(16, 306, 480 * ((t / 1500) % 1 + 0.38), 4);
    this.tex.needsUpdate = true;
    this.light = [0.8, 1.0, 1.25, 0.9][shot] * (0.9 + 0.1 * Math.sin(t * 2));
  }
}

// ---------------- party lights: coloured lamps that orbit, fairy lights round the walls ----------------
export class PartyLights {
  constructor(group, { cx = 0, cz = 0, y = 2.4, r = 1.1, wall = null }) {
    this.g = group; this.lamps = []; this.t = 0; this.cx = cx; this.cz = cz; this.y = y; this.r = r;
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 5, 7, 1.4); group.add(l); this.lamps.push(l); }
    // a mirror ball
    this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 2), new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 1, roughness: 0.15, flatShading: true, emissive: 0x222222 }));
    this.ball.position.set(cx, y + 0.2, cz); group.add(this.ball);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.5), new THREE.MeshBasicMaterial({ color: 0x333333 })); wire.position.set(cx, y + 0.56, cz); group.add(wire);
    // fairy lights: a string along the top of each wall, small glowing bulbs
    if (wall) {
      const pts = []; const [x0, z0, x1, z1, h] = wall;
      const edge = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 0.16); for (let i = 0; i <= n; i++) { const f = i / n; pts.push([ax + (bx - ax) * f, h - 0.06 - Math.sin(f * Math.PI * Math.max(1, Math.round(L / 1.3))) ** 2 * 0.16, az + (bz - az) * f]); } };
      edge(x0, z0, x1, z0); edge(x1, z0, x1, z1); edge(x1, z1, x0, z1); edge(x0, z1, x0, z0);
      this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), pts.length);
      const m = new THREE.Matrix4(); pts.forEach(([x, y2, z], i) => { m.makeTranslation(x, y2, z); this.bulbs.setMatrixAt(i, m); this.bulbs.setColorAt(i, new THREE.Color(1, 1, 1)); });
      group.add(this.bulbs); this.nb = pts.length;
    }
  }
  update(dt, beat = 0) {
    this.t += dt; const t = this.t;
    this.lamps.forEach((l, i) => {
      const a = t * (0.7 + i * 0.25) + i * 2.1;
      l.position.set(this.cx + Math.cos(a) * this.r, this.y - 0.2 + Math.sin(t * 1.3 + i) * 0.2, this.cz + Math.sin(a) * this.r);
      l.color.setHSL((t * 0.08 + i / 3) % 1, 0.9, 0.55); l.intensity = 3.5 + beat * 3;
    });
    this.ball.rotation.y += dt * 1.2;
    if (this.bulbs) {
      const c = new THREE.Color();
      for (let i = 0; i < this.nb; i++) { c.setHSL(((i % 4) / 4 + Math.floor(t * 2) * 0.25) % 1, 0.85, 0.6 + 0.25 * Math.sin(t * 6 + i)); this.bulbs.setColorAt(i, c); }
      this.bulbs.instanceColor.needsUpdate = true;
    }
  }
}

// ---------------- the phone: a social feed she doomscrolls ----------------
// A tall canvas of posts (avatar, name, picture, likes, caption; some reels) scrolled the way a thumb does it:
// a flick, a pause on a post, another flick, now and then a double-tap like. Plus a fixed status bar and nav.
export function phoneFeed() {
  const W = 360, H = 3600, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const users = ['xlri.memes', 'bishu_da_official', 'jamshedpur.diaries', 'reet.k', 'abhinav_19', 'pgdm.life', 'tata.steel.city', 'ensemble.xlri', 'chai.and.cases', 'campus.cats'];
  const caps = ['when the prof says "quick quiz" #xlri', 'chai > sleep', 'Jubilee Park at golden hour', 'case deadline at 9am, me at 2am', 'new reel just dropped', 'mess food rating: 7/10', 'who else is at Bishu rn', 'monsoon on campus hits different', 'Ensemble prep, day 3', 'this cat runs LC1'];
  const pal = [['#ff9a8b', '#ff6a88'], ['#43cea2', '#185a9d'], ['#f7971e', '#ffd200'], ['#8e2de2', '#4a00e0'], ['#00c6ff', '#0072ff'], ['#f953c6', '#b91d73'], ['#56ab2f', '#a8e063'], ['#e65c00', '#f9d423']];
  g.fillStyle = '#0b0c10'; g.fillRect(0, 0, W, H);
  const stops = []; let y = 70, i = 0;
  while (y < H - 400) {
    const reel = i % 4 === 2, ph = reel ? 440 : 300 + (i * 53) % 90, top = y; stops.push(top - 70);
    // header: avatar, name, the dots
    const [c1, c2] = pal[i % pal.length];
    g.fillStyle = c1; g.beginPath(); g.arc(26, y + 20, 15, 0, 7); g.fill(); g.fillStyle = '#0b0c10'; g.beginPath(); g.arc(26, y + 20, 12, 0, 7); g.fill(); g.fillStyle = c2; g.beginPath(); g.arc(26, y + 20, 10, 0, 7); g.fill();
    g.fillStyle = '#f2f2f2'; g.font = '700 17px Arial'; g.fillText(users[i % users.length], 50, y + 26);
    g.fillStyle = '#9aa0a6'; g.fillText('•••', W - 44, y + 26); y += 44;
    // the picture: a gradient scene with simple shapes (sun, hills, a chai glass, a building, text memes)
    const gr = g.createLinearGradient(0, y, 0, y + ph); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, y, W, ph);
    const kind = i % 5;
    if (kind === 0) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(250, y + 90, 40, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(0, y + ph); g.quadraticCurveTo(120, y + ph * 0.45, 360, y + ph * 0.8); g.lineTo(360, y + ph); g.fill(); }
    if (kind === 1) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(140, y + ph * 0.35, 80, ph * 0.5); g.fillStyle = '#a8692e'; g.fillRect(146, y + ph * 0.5, 68, ph * 0.33); g.fillStyle = '#fff'; g.font = '900 30px Arial'; g.fillText('CHAI O\'CLOCK', 60, y + 60); }
    if (kind === 2) { g.fillStyle = 'rgba(0,0,0,.3)'; for (let k = 0; k < 6; k++) g.fillRect(30 + k * 52, y + ph - 60 - (k * 37) % 120, 40, 60 + (k * 37) % 120); }
    if (kind === 3) { g.fillStyle = '#fff'; g.font = '900 34px Impact,Arial'; g.textAlign = 'center'; g.fillText('ME: one episode', W / 2, y + 60); g.fillText('ALSO ME AT 3AM:', W / 2, y + ph - 30); g.textAlign = 'left'; g.font = '80px Arial'; g.fillText('😵', 140, y + ph / 2 + 30); }
    if (kind === 4) { g.fillStyle = 'rgba(30,30,30,.55)'; g.beginPath(); g.ellipse(180, y + ph * 0.62, 70, 50, 0, 0, 7); g.fill(); g.beginPath(); g.arc(150, y + ph * 0.42, 28, 0, 7); g.arc(210, y + ph * 0.42, 28, 0, 7); g.fill(); }
    if (reel) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(160, y + ph / 2 - 30); g.lineTo(160, y + ph / 2 + 30); g.lineTo(212, y + ph / 2); g.fill(); g.font = '600 15px Arial'; g.fillText('▶ ' + (12 + i * 7) + '.' + (i % 9) + 'K', 14, y + ph - 16); }
    y += ph + 12;
    // actions, likes, caption
    g.strokeStyle = '#f2f2f2'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(26, y + 22); g.bezierCurveTo(10, y + 8, 18, y - 2, 26, y + 8); g.bezierCurveTo(34, y - 2, 42, y + 8, 26, y + 22); g.stroke();
    g.beginPath(); g.arc(70, y + 12, 11, 0.3, 2 * Math.PI - 0.6); g.stroke();
    g.beginPath(); g.moveTo(100, y + 2); g.lineTo(124, y + 12); g.lineTo(100, y + 22); g.closePath(); g.stroke();
    y += 40; g.fillStyle = '#f2f2f2'; g.font = '700 15px Arial'; g.fillText(`${(1 + (i * 137) % 40) * 31} likes`, 14, y);
    y += 22; g.font = '15px Arial'; g.fillStyle = '#e8e8e8'; g.fillText(caps[i % caps.length], 14, y);
    y += 20; g.fillStyle = '#7d8590'; g.font = '13px Arial'; g.fillText(`View all ${3 + (i * 7) % 60} comments`, 14, y);
    y += 40; i++;
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.wrapT = THREE.RepeatWrapping;
  const view = (W * 2.15) / H; tex.repeat.set(1, view);
  // status bar and nav, fixed over the feed
  const ui = document.createElement('canvas'); ui.width = 360; ui.height = 774; const u = ui.getContext('2d');
  u.fillStyle = '#0b0c10'; u.fillRect(0, 0, 360, 34); u.fillStyle = '#fff'; u.font = '600 15px Arial'; u.fillText('11:47', 22, 23); u.fillText('▂▄▆  ⚡ 34%', 236, 23);
  u.fillStyle = '#0b0c10'; u.fillRect(0, 34, 360, 40); u.font = 'italic 700 24px Georgia,serif'; u.fillText('Instagram', 16, 64);
  u.fillStyle = '#0b0c10'; u.fillRect(0, 730, 360, 44); u.fillStyle = '#f2f2f2'; u.font = '22px Arial'; ['⌂', '⌕', '⊕', '▶', '◯'].forEach((s, k) => u.fillText(s, 26 + k * 70, 760));
  const uiTex = new THREE.CanvasTexture(ui); uiTex.colorSpace = THREE.SRGBColorSpace;
  // the thumb: flick to the next post, read for a moment, flick again
  let t = 0, at = 0, from = 0, to = 0, hold = 1.2, k = 0, heart = 0;
  const top = (n) => 1 - view - stops[n % stops.length] / H;   // canvas y -> texture offset (flipY)
  tex.offset.y = top(0);
  return {
    tex, uiTex, get heart() { return heart; },
    update(dt) {
      t += dt; heart = Math.max(0, heart - dt);
      if (at > 0) { at -= dt; const f = 1 - Math.max(0, at) / 0.45, e = 1 - (1 - f) ** 3; tex.offset.y = from + (to - from) * e; if (at <= 0) hold = 0.8 + Math.random() * 2.4; return; }
      hold -= dt; if (hold > 0) return;
      if (Math.random() < 0.15) heart = 0.8;   // a double-tap like before moving on
      k = (k + 1 + (Math.random() < 0.25 ? 1 : 0)) % (stops.length - 1); from = tex.offset.y; to = top(k); if (k === 0) { from = to; }
      at = 0.45;
    },
  };
}
