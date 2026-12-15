// The player: a student in a grey blazer with a brown shoulder bag (as in the clips).
import * as THREE from 'three';
import { Character } from './chars.js';
import { LookAt, grasp, fingerAxis } from './ik.js';
import { phoneFeed } from './scenes.js';
import { Smoke } from './vapour.js';
import { notes } from './notes.js';
import { RideRig } from './bike.js';

const chaiWisp = { size: .018, grow: .12, life: 1.32, alpha: .128 };
const steamUp = new THREE.Vector3(0, .135, 0);
const center = new THREE.Vector3(), fingers = new THREE.Vector3(), grip = new THREE.Vector3(), pole = new THREE.Vector3();
const SPEED = { walk: 2.15, jog: 3.9, sprint: 6.0, ride: 6.2, rideFast: 9.2 };
// natural ground speed of each clip at timeScale 1: measured from the motion capture by tools/retarget_mocap.py
const CLIP_SPEED = { Walk: 1.52, Jog: 2.96, Sprint: 3.68 };
const GRAVITY = 15, JUMP_V = 4.9, RADIUS = 0.33;

export class Player {
  constructor(scene, world) {
    this.world = world;
    this.col = world.col;        // swapped for the auditorium's own walls indoors
    this.groundAt = null;        // floor height function indoors (raked seating, stage); flat ground outside
    this.floor = 0; this.seat = null; this.seatLift = 0;
    // AI-generated hero (Canva concept sheet -> Tripo model + rig); she carries her own bag
    this.char = new Character('Hero_Girl', { height: 1.62 });
    this.root = this.char.root; scene.add(this.root);
    this.pos = new THREE.Vector3(); this.vy = 0; this.y = 0; this.onGround = true;
    this.heading = 0; this.speed = 0; this.runMode = false; this.locked = false; // walking is the default; Shift runs, C makes running the default
    this.jumpBuffer = 0; this.distance = 0; this.jumps = 0;
    this.stepPhase = 0; this.onStep = null;
    // (old code-made shoulder bag, only for the placeholder character)
    this.hasBag = !this.char.clips;
    const leather = new THREE.MeshStandardMaterial({ color: 0x8a4a22, roughness: 0.6 });
    this.bag = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.3), leather); body.castShadow = true; this.bag.add(body);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.31), new THREE.MeshStandardMaterial({ color: 0x74391a, roughness: 0.6 })); flap.position.y = 0.09; this.bag.add(flap);
    this.strap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), leather);
    if (this.hasBag) { this.root.add(this.bag); this.root.add(this.strap); }
    this.char.play('Idle');
    this.look = new LookAt(this.char, { maxYaw: 1.25, maxPitch: 0.45 });
    this.lookTarget = null; // a world point a scene wants her to look at (cutscenes, greetings)
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion();
    this.bike = null; this.rig = new RideRig(this.char); this.lean = 0; this.turn = 0;
  }

  // get on a parked cycle: it becomes part of her (rider-local frame), she takes its heading
  mount(bike) {
    this.bike = bike; this.pos.set(bike.root.position.x, 0, bike.root.position.z); this.heading = bike.root.rotation.y;
    bike.root.removeFromParent(); bike.root.position.set(0, 0, 0); bike.root.rotation.set(0, 0, 0); this.root.add(bike.root);
    this.speed = 0; this.root.position.copy(this.pos); this.root.rotation.set(0, this.heading, 0);
    this.char.play('Ride', { fade: 0.2, speed: 0.3 });
  }

  // get off: leave the cycle standing where it is and step off to its left
  dismount(scene) {
    const b = this.bike; if (!b) return null;
    this.rig.apply(b, 0);
    this.bike = null; this.skid = null; this.turn = 0; this.lean = 0; this.root.rotation.z = 0; b.steer.rotation.y = 0; b.steerA = 0;
    b.root.removeFromParent(); b.root.position.copy(this.pos); b.root.rotation.set(0, this.heading, 0); scene.add(b.root);
    const lx = Math.cos(this.heading), lz = -Math.sin(this.heading);
    const [nx, nz] = this.col.resolve(this.pos.x + lx * 0.55, this.pos.z + lz * 0.55, RADIUS);
    this.pos.set(nx, 0, nz); this.root.position.copy(this.pos); this.speed = 0;
    this.char.play('Idle', { fade: 0.3 });
    return b;
  }

  place(x, z, headingDeg = 0) { // headingDeg: compass bearing, 0 = north
    this.floor = this.groundAt ? this.groundAt(x, z) : 0;
    this.jumpBuffer = 0; this.speed = 0; this.skid = null; this.turn = 0; this.lean = 0;
    this.pos.set(x, 0, z); this.y = this.floor; this.vy = 0; this.onGround = true;
    this.heading = Math.PI - THREE.MathUtils.degToRad(headingDeg); // compass bearing -> heading
    this.root.position.set(x, this.y, z); this.root.rotation.y = this.heading;
  }

  // input: {mx, mz} world-space move direction (unnormalised, length 0..1), sprint, jump
  update(dt, input) {
    const len = Math.min(1, Math.hypot(input.mx, input.mz));
    let target = 0, mode = 'idle';
    if (this.bike) return this.ride(dt, input, len);
    if (this.seat) { // seated (auditorium): a scene drives the clips; lift eases the hips onto the cushion
      this.y = this.floor = this.seat.y;
      this.root.position.set(this.pos.x, this.seat.y + this.seatLift, this.pos.z); this.root.rotation.y = this.heading;
      this.speed = 0; this.char.seatLift = this.seatLift; this.char.update(dt); this.mode = 'seated';
      this.phoneIK(dt);
      if (this.prop !== 'chai' && this.prop !== 'roti') this.updateProp(dt);
      return;
    }
    if (!this.locked && len > 0.08) {
      // Shift runs at full speed; C makes full-speed running the default (then Shift eases to a jog)
      const run = this.runMode ? !input.sprint : input.sprint, jogOnly = this.runMode && input.sprint;
      if (input.analog && !this.runMode) { target = len < 0.55 ? SPEED.walk : input.sprint || len > 0.85 ? SPEED.sprint : SPEED.jog; mode = target === SPEED.sprint ? 'sprint' : target === SPEED.jog ? 'jog' : 'walk'; }
      else if (run && len >= 0.55) { target = SPEED.sprint; mode = 'sprint'; }
      else if (jogOnly && len >= 0.55) { target = SPEED.jog; mode = 'jog'; }
      else { target = SPEED.walk; mode = 'walk'; }
      const want = Math.atan2(input.mx, input.mz);
      let d = want - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      const rate = this.onGround ? 16 : 5;
      this.heading += d * (1 - Math.exp(-rate * dt));
      // Plant a foot on a sharp reversal instead of running a semicircle.
      if (this.onGround && Math.abs(d) > 1.65) {
        this.speed *= Math.exp(-22 * dt);
        target *= 0.2;
      }
    }
    const acc = target > this.speed ? 11 : 15;
    this.speed = THREE.MathUtils.damp(this.speed, target, acc, dt);
    if (this.speed < 0.05 && target === 0) this.speed = 0;

    // jump: a small natural hop
    this.jumpBuffer = input.jump && !this.locked ? 0.13 : Math.max(0, this.jumpBuffer - dt);
    if (this.jumpBuffer > 0 && this.onGround && !this.locked) { this.jumpBuffer = 0; this.vy = JUMP_V; this.onGround = false; this.jumps++; this.airMode = mode; }
    if (!this.onGround) {
      this.vy -= GRAVITY * dt; this.y += this.vy * dt;
      if (this.y <= this.floor) { this.y = this.floor; this.vy = 0; this.onGround = true; this.landTimer = 0; this.landed = 0.18; }
    }

    // move + collide
    const sx = Math.sin(this.heading) * this.speed * dt, sz = Math.cos(this.heading) * this.speed * dt;
    const [nx, nz] = this.col.resolve(this.pos.x + sx, this.pos.z + sz, RADIUS);
    this.distance += Math.hypot(nx - this.pos.x, nz - this.pos.z);
    this.pos.x = nx; this.pos.z = nz;
    if (this.groundAt) { this.floor = this.groundAt(nx, nz); if (this.onGround) this.y = this.floor; else if (this.y < this.floor) { this.y = this.floor; this.vy = 0; this.onGround = true; } }
    this.root.position.set(nx, this.y, nz);
    this.root.rotation.y = this.heading;

    // animation
    const c = this.char;
    if (!this.onGround) {
      if (this.speed > 1) { if (c.current) c.current.timeScale = 0.35; } // keep the running pose: natural hop
      else c.play('JumpAir', { fade: 0.15 });
    } else if (this.speed > 0.15) {
      const clipName = this.speed > (SPEED.jog + SPEED.sprint) / 2 ? 'Sprint' : this.speed > (SPEED.walk + SPEED.jog) / 2 ? 'Jog' : 'Walk';
      c.play(clipName, { fade: 0.22, speed: Math.max(0.5, this.speed / CLIP_SPEED[clipName]) });
      // footsteps
      const cadence = clipName === 'Walk' ? 1.82 : clipName === 'Jog' ? 2.5 : 2.74; // steps per second at clip speed (2 per cycle)
      this.stepPhase += dt * cadence * Math.max(0.6, this.speed / CLIP_SPEED[clipName]);
      if (this.stepPhase >= 1) { this.stepPhase -= 1; this.onStep?.(clipName); }
    } else if (!this.locked || !this.lockAnim) {
      c.play(this.idleAnim || 'Idle', { fade: this.landed > 0 ? 0.25 : 0.3 });
    }
    if (this.landed > 0) this.landed -= dt;
    c.update(dt); c.fixGait();
    this.mode = mode;
    if (this.hasBag) this.attachBag();
  }

  // where the back tyre touches the ground (for skid marks)
  rearWorld(s) {
    const h = this.heading + (s ? s.yaw : 0);
    return { x: this.pos.x - Math.sin(h) * 0.34, y: this.y, z: this.pos.z - Math.cos(h) * 0.34 };
  }

  ride(dt, input, len) {
    let target = 0, turn = 0, steer = 0;
    const sk = this.skid;
    // Space at speed: lock the back wheel and slide the tail out
    if (input.jump && !sk && this.speed > 2.2 && !this.locked) {
      const dir = Math.abs(this.turn) > 0.15 ? -Math.sign(this.turn) : (Math.random() < 0.5 ? -1 : 1);
      this.skid = { travel: this.heading, yaw: 0, dir, t: 0, mark: 0 }; this.onSkid?.('start');
    }
    if (this.skid) {
      const s = this.skid; s.t += dt;
      this.speed = Math.max(0, this.speed - 6.5 * dt);                               // locked wheel: hard stop
      s.yaw += (s.dir * Math.min(0.95, 0.35 + this.speed * 0.07) - s.yaw) * Math.min(1, dt * 5);  // tail swings out
      s.travel += (this.heading - s.travel) * Math.min(1, dt * 0.8);                 // momentum keeps the old line
      s.mark -= dt; if (s.mark <= 0 && this.speed > 0.4) { s.mark = 0.035; this.onSkidMark?.(this.rearWorld(s), this.heading + s.yaw, this.speed); }
      if (this.speed < 0.35 || (s.t > 0.25 && !input.jump && this.speed < 1.2)) {  // done: she faces where the bike ended up
        this.heading += s.yaw; this.skid = null; this.speed = Math.min(this.speed, 0.3); this.onSkid?.('end');
      }
    } else if (!this.locked && len > 0.08 && input.throttle != null) {
      // Steer relative to the front wheel, independent of where the camera looks.
      if (input.throttle < -0.08) target = this.speed > 0.55 ? 0 : -1.4;
      else if (input.throttle > 0.08) target = (input.sprint || this.runMode ? SPEED.rideFast : SPEED.ride) * input.throttle;
      else target = this.speed * 0.5;
      const rate = THREE.MathUtils.lerp(2.55, 1.32, THREE.MathUtils.smoothstep(Math.abs(this.speed), 1, 9));
      steer = -input.steer * rate;
    } else if (!this.locked && len > 0.08) {
      const want = Math.atan2(input.mx, input.mz);
      let d = want - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > 2.0 && this.speed < 0.6) {
        // back: push the cycle backwards with her feet, the tail swinging toward where she points
        let r = want - (this.heading + Math.PI); r = Math.atan2(Math.sin(r), Math.cos(r));
        target = -1.4; turn = THREE.MathUtils.clamp(r * 2, -0.9, 0.9) * Math.min(1, -this.speed / 0.6 + 0.2); steer = -turn;
      } else if (Math.abs(d) > 2.0) target = 0;                       // back while rolling forward: brake first
      else {
        target = input.sprint || this.runMode ? SPEED.rideFast : SPEED.ride;
        const rate = Math.min(3, 1.15 + 2.6 / Math.max(1, this.speed)); // tighter turns when slow
        turn = THREE.MathUtils.clamp(d * 5, -rate, rate) * Math.min(1, Math.max(0.3, this.speed / 1.2));
        target *= 1 - 0.32 * THREE.MathUtils.smoothstep(Math.abs(d), 0.5, 1.7);
        steer = turn;
      }
    }
    this.turn = THREE.MathUtils.damp(this.turn, steer, 12, dt);
    const steering = input.throttle != null && !this.skid && !this.locked;
    this.heading += dt * (steering ? this.turn * THREE.MathUtils.clamp(this.speed / 1.4, -1, 1) : turn);
    if (!this.skid) {
      // Releasing the pedals coasts. Opposite input actively brakes.
      const coasting = len <= 0.08 && !this.locked;
      const response = coasting ? 1.55 : target === 0 || target * this.speed < 0 ? 5 : 1.95;
      this.speed = THREE.MathUtils.damp(this.speed, target, response, dt);
    }
    if (Math.abs(this.speed) < 0.05 && target === 0) this.speed = 0;
    const mv = this.skid ? this.skid.travel : this.heading;
    const sx = Math.sin(mv) * this.speed * dt, sz = Math.cos(mv) * this.speed * dt;
    let [nx, nz] = this.col.resolve(this.pos.x + sx, this.pos.z + sz, RADIUS);
    // steps and plinths: a cycle cannot ride up stairs, so a rise is a wall (it can roll off an edge)
    if (this.groundAt) {
      const g0 = this.groundAt(this.pos.x, this.pos.z), lead = Math.sign(this.speed) * 0.75;
      const ax = nx + Math.sin(mv) * lead, az = nz + Math.cos(mv) * lead;
      if (this.groundAt(nx, nz) > g0 + 0.06 || this.groundAt(ax, az) > g0 + 0.06) {
        // slide along the step edge if only one axis climbs
        if (this.groundAt(nx, this.pos.z) <= g0 + 0.06 && this.groundAt(nx + Math.sin(mv) * lead, this.pos.z) <= g0 + 0.06) nz = this.pos.z;
        else if (this.groundAt(this.pos.x, nz) <= g0 + 0.06 && this.groundAt(this.pos.x, nz + Math.cos(mv) * lead) <= g0 + 0.06) nx = this.pos.x;
        else { nx = this.pos.x; nz = this.pos.z; this.speed *= 0.2; }
      }
      const g = this.groundAt(nx, nz);
      this.y = g >= this.y ? g : Math.max(g, this.y - dt * 3.5);   // a drop off a kerb settles quickly
    } else this.y = 0;
    const moved = Math.hypot(nx - this.pos.x, nz - this.pos.z);
    if (moved < Math.abs(this.speed) * dt * 0.3 && Math.abs(this.speed) > 1) this.speed *= 0.5;   // ran into something
    this.distance += moved; this.pos.x = nx; this.pos.z = nz;
    // lean into turns (centripetal: speed x turn rate), steer the bars a little; in a skid lean against the slide
    const lean = this.skid ? this.skid.dir * 0.16 * Math.min(1, this.speed / 3) : THREE.MathUtils.clamp(-this.turn * Math.max(0, this.speed) * 0.075, -0.32, 0.32);
    this.lean += (lean - this.lean) * Math.min(1, dt * 4);
    this.root.position.set(nx, this.y, nz); this.root.rotation.set(0, this.heading + (this.skid ? this.skid.yaw : 0), this.lean);
    const b = this.bike, sa = this.skid ? -this.skid.dir * 0.35 : THREE.MathUtils.clamp(this.turn * 0.22 / Math.max(1, Math.abs(this.speed) * 0.6), -0.5, 0.5);
    b.steerA += (sa - b.steerA) * Math.min(1, dt * 6);
    b.steer.rotation.y = b.steerA; b.roll(this.skid ? 0 : moved * Math.sign(this.speed || 1));
    const c = this.char; c.play('Ride', { fade: 0.25, speed: 0.3 });
    c.update(dt);
    this.rig.apply(b, 1);
    this.mode = 'ride';
  }

  // something in her hands while seated: a glass of chai (right palm, kept upright) or a book (between her hands, facing her)
  holdProp(kind) {
    if (!this.props) {
      this.props = {};
      this.props.notes = notes();
      const chai = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.09, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xdfe8e6, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide }));
      const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.025, 0.07, 14), new THREE.MeshStandardMaterial({ color: 0xa8692e, roughness: 0.4 }));
      tea.position.y = -0.008; chai.add(glass, tea); this.props.chai = chai;
      const book = new THREE.Group();
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.025), new THREE.MeshStandardMaterial({ color: 0x8b1e3f, roughness: 0.7 }));
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.21, 0.027), new THREE.MeshStandardMaterial({ color: 0xf3eee0, roughness: 0.9 })); pages.position.z = 0.002;
      book.add(cover, pages); this.props.book = book;
      // a torn piece of roti between her fingers (mess meals)
      const roti = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14, 0, Math.PI * 1.3), new THREE.MeshStandardMaterial({ color: 0xc89a5a, roughness: 0.9, side: THREE.DoubleSide }));
      roti.geometry.rotateX(-Math.PI / 2); const rg = new THREE.Group(); rg.add(roti); this.props.roti = rg;
      // a phone with a feed she doomscrolls (scenes.js phoneFeed), a fixed status bar over it, a heart on a double-tap
      const feed = phoneFeed();
      const phone = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.152, 0.009), new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.35, metalness: 0.4 }));
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.142), new THREE.MeshBasicMaterial({ map: feed.tex, toneMapped: false }));
      const ui = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.142), new THREE.MeshBasicMaterial({ map: feed.uiTex, transparent: true, toneMapped: false, alphaTest: 0.01 })); ui.position.z = 0.0053;
      const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hg = hc.getContext('2d'); hg.fillStyle = '#ffffff'; hg.font = '56px Arial'; hg.textAlign = 'center'; hg.fillText('♥', 32, 52);
      const heart = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, toneMapped: false, depthWrite: false })); heart.position.z = 0.0056; heart.visible = false; this.phoneHeart = heart;
      phone.add(ui, heart);
      screen.position.z = 0.0051; phone.add(body, screen); this.props.phone = phone; this.feed = feed;
    }
    for (const [k, m] of Object.entries(this.props)) { m.visible = k === kind; if (m.visible && m.parent !== this.root.parent) this.root.parent?.add(m); }
    this.prop = kind || null;
    if (this.cupSteam && kind !== 'chai') this.cupSteam.clear();
    if (kind === 'chai' && this.root.parent) {
      this.cupSteam ||= new Smoke(this.root.parent, 32);
      if (this.cupSteam.points.parent !== this.root.parent) this.root.parent.add(this.cupSteam.points);
      this.steamTime = 0;
    }
  }
  updateProp(dt = 1 / 60) {
    if (!this.prop) return;
    const b = (n) => this.char.bones['mixamorig' + n] || this.char.bones[n];
    const r = b('RightHand'), l = b('LeftHand'), hd = b('Head'); if (!r || !l) return;
    this.root.updateMatrixWorld(true);
    if (this.prop === 'notes') return this.props.notes.userData.write(this.char, this.seat);
    if (this.prop === 'roti') {
      const m = this.props.roti; r.getWorldPosition(this._v); this._v.add(fingerAxis(this.char, 'Right', this._f ||= new THREE.Vector3()).applyQuaternion(r.getWorldQuaternion(this._q)).multiplyScalar(0.08));
      m.position.copy(this._v); m.quaternion.copy(this._q);
    } else if (this.prop === 'chai') {
      const m = this.props.chai; r.getWorldPosition(this._v); this._v.add(fingerAxis(this.char, 'Right', this._f ||= new THREE.Vector3()).applyQuaternion(r.getWorldQuaternion(this._q)).multiplyScalar(0.075));
      m.position.copy(this._v); m.position.y -= 0.01;
    } else if (this.prop === 'phone') {
      const m = this.props.phone;
      m.position.copy(this.phoneCenter);
      m.lookAt(hd.getWorldPosition(this._v));
      this.feed.update(dt); this.phoneHeart.visible = this.feed.heart > 0; this.phoneHeart.scale.setScalar(0.6 + Math.min(1, (0.8 - this.feed.heart) * 6) * 0.5);
    } else if (this.prop === 'book') {
      const m = this.props.book, a = r.getWorldPosition(new THREE.Vector3()), c = l.getWorldPosition(new THREE.Vector3());
      m.position.copy(a).add(c).multiplyScalar(0.5); m.lookAt(hd.getWorldPosition(this._v));
    }
  }

  afterPose(dt = 1 / 60) {
    if (this.prop !== 'chai' && this.prop !== 'roti') return;
    const sip = this.char.seatPose.drink(this.char, this.prop);
    this.updateProp();
    if (this.prop === 'chai') {
      const cup = this.props.chai;
      cup.rotation.set(-sip * .49, this.heading, 0, 'YXZ');
      if (this.cupSteam) {
        this.steamTime += dt;
        while (this.steamTime >= .06) {
          this.steamTime -= .06;
          this.cupSteam.emit(cup.localToWorld(this._v.set(0, .039, 0)), steamUp, chaiWisp, this.steamTime - dt);
        }
        this.cupSteam.update(dt);
      }
    }
  }

  // phone in both hands in front of her chest, elbows down: two-bone IK on top of whatever seated clip plays
  setPhone(on) {
    if (on === !!this.phoneOn) return;
    this.phoneOn = on; this.phoneW = this.phoneW || 0;
    if (on) { this.prePhoneProp = this.prop; this.holdProp('phone'); } else this.holdProp(this.prePhoneProp === 'phone' ? null : this.prePhoneProp);
  }
  phoneIK(dt) {
    this.phoneW = THREE.MathUtils.clamp((this.phoneW || 0) + (this.phoneOn ? dt : -dt) * 2.5, 0, 1);
    if (this.phoneW <= 0) { if (this.phoneLook) { this.lookTarget = null; this.phoneLook = false; } return; }
    const root = this.root, b = this.char.seatPose.bones;
    const w = THREE.MathUtils.smoothstep(this.phoneW, 0, 1);
    // Move the phone in an arc from the lap. Position the fingers round
    // the edges rather than attaching the screen between two wrists.
    b.Spine2.getWorldPosition(center);
    center.add(fingers.set(0, .098, .346).transformDirection(root.matrixWorld).multiplyScalar(.36));
    this.phoneCenter ||= new THREE.Vector3();
    root.localToWorld(this.phoneCenter.set(-.05, .56, .245)).lerp(center, w);
    for (const [side, sign] of [['Right', -1], ['Left', 1]]) {
      root.localToWorld(pole.set(sign * .37, .41, .02));
      fingers.set(-sign * .55, .53, .66).transformDirection(root.matrixWorld);
      grip.set(sign * .043, -.026, .012).applyQuaternion(root.quaternion).add(this.phoneCenter);
      grasp(this.char, side, grip, fingers, pole, w);
    }
    this.phoneLook = true; this.lookTarget = this.phoneCenter;
  }

  attachBag() {
    const torso = this.char.bones.Torso || this.char.bones.Body; if (!torso) return;
    this.root.updateMatrixWorld(true);
    torso.getWorldPosition(this._v); this.root.worldToLocal(this._v);
    // hang at the right hip, behind the arm
    this.bag.position.set(this._v.x - 0.2, this._v.y - 0.36, this._v.z - 0.02);
    this.bag.rotation.set(0, 0, 0.08);
    // strap from left shoulder to bag
    const sh = new THREE.Vector3(this._v.x + 0.13, this._v.y + 0.2, this._v.z);
    const mid = sh.clone().add(this.bag.position).multiplyScalar(0.5);
    const L = sh.distanceTo(this.bag.position);
    this.strap.position.copy(mid); this.strap.scale.set(1, L, 1);
    this.strap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sh.clone().sub(this.bag.position).normalize());
    // nudge strap forward over the chest
    this.strap.position.z += 0.11;
  }
}
