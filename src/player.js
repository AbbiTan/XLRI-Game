// The player: a student in a grey blazer with a brown shoulder bag (as in the clips).
import * as THREE from 'three';
import { Character } from './chars.js';
import { LookAt } from './ik.js';

const SPEED = { walk: 1.45, jog: 3.0, sprint: 4.6 };
// natural ground speed of each clip at timeScale 1: measured from the motion capture by tools/retarget_mocap.py
const CLIP_SPEED = { Walk: 1.52, Jog: 2.96, Sprint: 3.68 };
const GRAVITY = 15, JUMP_V = 3.7, RADIUS = 0.33;

export class Player {
  constructor(scene, world) {
    this.world = world;
    // AI-generated hero (Canva concept sheet -> Tripo model + rig); she carries her own bag
    this.char = new Character('Hero_Girl', { height: 1.62 });
    this.root = this.char.root; scene.add(this.root);
    this.pos = new THREE.Vector3(); this.vy = 0; this.y = 0; this.onGround = true;
    this.heading = 0; this.speed = 0; this.runMode = false; // walking is the default; Shift runs, C makes running the default this.locked = false;
    this.landTimer = 0; this.distance = 0; this.jumps = 0;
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
  }

  place(x, z, headingDeg = 0) { // headingDeg: compass bearing, 0 = north
    this.pos.set(x, 0, z); this.y = 0; this.vy = 0;
    this.heading = Math.PI - THREE.MathUtils.degToRad(headingDeg); // compass bearing -> heading
    this.root.position.copy(this.pos); this.root.rotation.y = this.heading;
  }

  // input: {mx, mz} world-space move direction (unnormalised, length 0..1), sprint, jump
  update(dt, input) {
    const len = Math.min(1, Math.hypot(input.mx, input.mz));
    let target = 0, mode = 'idle';
    if (!this.locked && len > 0.08) {
      const fast = this.runMode || (input.analog && len > 0.85);
      if (input.sprint) { target = fast ? SPEED.sprint : SPEED.jog; mode = fast ? 'sprint' : 'jog'; }
      else if (!fast || len < 0.55) { target = SPEED.walk; mode = 'walk'; }
      else { target = SPEED.jog; mode = 'jog'; }
      const want = Math.atan2(input.mx, input.mz);
      let d = want - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      const rate = this.onGround ? 11 : 4;
      this.heading += d * Math.min(1, rate * dt);
    }
    const acc = target > this.speed ? 9 : 12;
    this.speed += (target - this.speed) * Math.min(1, acc * dt);
    if (this.speed < 0.05 && target === 0) this.speed = 0;

    // jump: a small natural hop
    if (input.jump && this.onGround && !this.locked) { this.vy = JUMP_V; this.onGround = false; this.jumps++; this.airMode = mode; }
    if (!this.onGround) {
      this.vy -= GRAVITY * dt; this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.onGround = true; this.landTimer = this.speed < 0.5 ? 0.28 : 0; }
    }

    // move + collide
    const sx = Math.sin(this.heading) * this.speed * dt, sz = Math.cos(this.heading) * this.speed * dt;
    const [nx, nz] = this.world.col.resolve(this.pos.x + sx, this.pos.z + sz, RADIUS);
    this.distance += Math.hypot(nx - this.pos.x, nz - this.pos.z);
    this.pos.x = nx; this.pos.z = nz;
    this.root.position.set(nx, this.y, nz);
    this.root.rotation.y = this.heading;

    // animation
    const c = this.char;
    if (!this.onGround) {
      if (this.speed > 1) { if (c.current) c.current.timeScale = 0.35; } // keep the running pose: natural hop
      else c.play('JumpAir', { fade: 0.12 });
    } else if (this.landTimer > 0) {
      this.landTimer -= dt; c.play('JumpLand', { fade: 0.08, once: true });
    } else if (this.speed > 0.15) {
      const clipName = this.speed > (SPEED.jog + SPEED.sprint) / 2 ? 'Sprint' : this.speed > (SPEED.walk + SPEED.jog) / 2 ? 'Jog' : 'Walk';
      c.play(clipName, { fade: 0.22, speed: Math.max(0.5, this.speed / CLIP_SPEED[clipName]) });
      // footsteps
      const cadence = clipName === 'Walk' ? 1.82 : clipName === 'Jog' ? 2.5 : 2.74; // steps per second at clip speed (2 per cycle)
      this.stepPhase += dt * cadence * Math.max(0.6, this.speed / CLIP_SPEED[clipName]);
      if (this.stepPhase >= 1) { this.stepPhase -= 1; this.onStep?.(clipName); }
    } else if (!this.locked || !this.lockAnim) {
      c.play(this.idleAnim || 'Idle', { fade: 0.3 });
    }
    c.update(dt);
    this.mode = mode;
    if (this.hasBag) this.attachBag();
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
