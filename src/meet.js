// Scripted meeting at a story stop (chapter 1: she meets Arjun outside the Tata Auditorium).
// He notices her, walks up, they shake hands, then talk. A cinematic camera frames the two of them,
// both heads turn to each other (LookAt), and during the handshake two-bone IK brings both right
// hands to the same point, with a small up-and-down pump.
import * as THREE from 'three';
import { LookAt, twoBoneIK } from './ik.js';

const GAP = 0.8;                       // distance between them when shaking hands (m): arms must reach the middle
const WALK = 1.25;                     // his walking speed (m/s)
const findBone = (bones, n) => bones[n] || bones['mixamorig' + n] || bones['mixamorig:' + n];
const smooth = (a, b, t) => { const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

export class Meeting {
  constructor({ player, npc, cam }) {
    this.p = player; this.n = npc; this.cam = cam;
    this.look = new LookAt(npc.c, { maxYaw: 1.0, maxPitch: 0.4 });
    this.phase = 'approach'; this.t = 0; this.ik = 0; this.done = false;
    this.arm = (c) => ({ a: findBone(c.bones, 'RightArm'), b: findBone(c.bones, 'RightForeArm'), c: findBone(c.bones, 'RightHand') });
    this.pArm = this.arm(player.char); this.nArm = this.arm(npc.c);
    this._m = new THREE.Vector3(); this._d = new THREE.Vector3(); this._r = new THREE.Vector3();
    this._t = new THREE.Vector3(); this._pole = new THREE.Vector3(); this._head = new THREE.Vector3();
    npc.scripted = true; npc.c.play('Wave', { once: true, fade: 0.2 });
    this.waveT = 1.4; // a wave first, then he walks over
    this.shot();
  }

  // midpoint, facing direction (her -> him) and her right-hand side
  frame() {
    const P = this.p.pos, N = this.n.c.root.position;
    this._d.set(N.x - P.x, 0, N.z - P.z); const dist = this._d.length(); this._d.divideScalar(dist || 1);
    this._m.set((P.x + N.x) / 2, 0, (P.z + N.z) / 2);
    this._r.set(-this._d.z, 0, this._d.x); // her right, looking from her towards him
    return dist;
  }

  // camera: over her shoulder while he approaches, then a side two-shot
  shot() {
    this.frame();
    const two = this.phase !== 'approach';
    const pos = two ? this._m.clone().addScaledVector(this._r, 2.7).addScaledVector(this._d, 0.45).setY(1.45)
      : this.p.pos.clone().addScaledVector(this._d, -2.3).addScaledVector(this._r, 0.75).setY(1.65);
    const at = two ? this._m.clone().setY(1.22) : this.n.c.root.position.clone().setY(1.35);
    this.cam.cine = { pos, at, k: two ? 2.2 : 3 };
  }

  // call every frame after the animation mixers have run
  update(dt) {
    if (this.done) return;
    this.t += dt;
    const p = this.p, n = this.n, dist = this.frame();
    // she turns to face him
    const want = Math.atan2(this._d.x, this._d.z);
    let dd = want - p.heading; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); p.heading += dd * Math.min(1, dt * 6);
    p.root.rotation.y = p.heading;
    // he faces her
    const nw = Math.atan2(-this._d.x, -this._d.z); let nd = nw - n.c.root.rotation.y; nd = Math.atan2(Math.sin(nd), Math.cos(nd));
    n.c.root.rotation.y += nd * Math.min(1, dt * 6);

    if (this.phase === 'approach') {
      if (this.waveT > 0) { this.waveT -= dt; if (this.waveT <= 0 && dist > GAP + 0.05) n.c.play('Walk', { fade: 0.3 }); }
      else if (dist > GAP + 0.02) {
        const step = Math.min(WALK * dt, dist - GAP);
        n.c.root.position.addScaledVector(this._d, -step); n.x = n.c.root.position.x; n.z = n.c.root.position.z;
      } else {
        this.phase = 'shake'; this.t = 0;
        n.c.play('Handshake', { once: true, fade: 0.25 }); p.lockAnim = true; p.char.play('Handshake', { once: true, fade: 0.25 });
        this.shot();
      }
      if (this.t > 9) { this.phase = 'shake'; this.t = 0; this.shot(); } // safety
    } else if (this.phase === 'shake') {
      // IK in from 0.25 s, hold, out by 1.45 s; hands meet at waist height between them, pumping a little
      this.ik = smooth(0.2, 0.5, this.t) * (1 - smooth(1.15, 1.45, this.t));
      if (this.ik > 0) {
        const pump = Math.sin(Math.max(0, this.t - 0.5) * 13) * 0.035 * smooth(0.5, 0.6, this.t) * (1 - smooth(1.0, 1.15, this.t));
        const y = 1.0 + pump;
        this.reach(p.char, this.pArm, this._t.copy(this._m).addScaledVector(this._d, -0.05).setY(y), -1);
        this.reach(n.c, this.nArm, this._t.copy(this._m).addScaledVector(this._d, 0.05).setY(y), 1);
        const hp = this.pArm.c.getWorldPosition(new THREE.Vector3()), hn = this.nArm.c.getWorldPosition(new THREE.Vector3());
        this.dbg = { hands: +hp.distanceTo(hn).toFixed(3), py: +hp.y.toFixed(2), ny: +hn.y.toFixed(2), tgt: +this._t.y.toFixed(2),
          names: [this.pArm.a.name, this.pArm.c.name, this.nArm.a.name, this.nArm.c.name] };
      }
      if (this.t > 1.6) { this.phase = 'talk'; this.t = 0; p.lockAnim = false; }
    }
    // heads turn to each other the whole time
    n.c.root.updateMatrixWorld(true);
    const ph = findBone(p.char.bones, 'Head'), nh = findBone(n.c.bones, 'Head');
    if (nh) { p.lookTarget = nh.getWorldPosition(this._head).clone(); }
    if (ph) this.look.update(dt, ph.getWorldPosition(this._head), 1);
  }

  // bend one right arm toward the target, elbow down and outward
  reach(c, arm, target, side) {
    if (!arm.a || !arm.b || !arm.c) return;
    c.root.updateMatrixWorld(true);
    const sh = arm.a.getWorldPosition(this._pole);
    this._pole.copy(sh).addScaledVector(this._r, 0.35 * side).setY(sh.y - 0.6);
    twoBoneIK(arm.a, arm.b, arm.c, target, this._pole, this.ik);
  }

  end() {
    this.done = true; this.cam.cine = null; this.p.lookTarget = null; this.p.lockAnim = false;
    this.n.scripted = false; this.n.base = this.n.c.root.rotation.y; this.n.c.play('Idle', { fade: 0.4 });
  }
}
