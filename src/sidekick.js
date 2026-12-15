// Abhinav, once they have met: he keeps to Reet's side wherever she goes.
// He walks the trail she left (so he never cuts through walls or hedges), picks walk / jog / sprint by how far
// behind he is, hops on her cycle's rear carrier (she always rides, he sits side-saddle), sits on the bench
// next to hers when there is one, and waits outside while she is indoors.
import * as THREE from 'three';
import { Character } from './chars.js';

const GAP = 1.9;          // how far behind her he likes to be (metres, straight line)
const CRUMB = 0.35;       // trail spacing
const rot = (h, lx, lz) => [lx * Math.cos(h) + lz * Math.sin(h), -lx * Math.sin(h) + lz * Math.cos(h)];

export class Sidekick {
  constructor(scene, { groundAt = () => 0, seatNear = () => null } = {}) {
    this.scene = scene; this.groundAt = groundAt; this.seatNear = seatNear;
    this.c = null; this.trail = []; this.mode = 'off'; this.speed = 0; this.anim = ''; this.heading = 0;
    this.pos = new THREE.Vector3(); this.seat = null; this.bike = null;
  }
  get active() { return !!this.c && this.mode !== 'off'; }

  // take over the character from the meeting scene, or make him fresh
  attach(c) { this.c = c; this.pos.copy(c.root.position); this.heading = c.root.rotation.y; this.mode = 'follow'; this.trail = []; this.anim = ''; if (!c.root.parent) this.scene.add(c.root); }
  spawn(player) {
    if (!this.c) this.c = new Character('Hero_Arjun', { height: 1.76 });
    if (!this.c.root.parent) this.scene.add(this.c.root);
    this.mode = 'follow'; this.snap(player);
  }
  // move him into another space (an interior that takes him along, or back out to the campus)
  setWorld(scene, { groundAt, seatNear } = {}) {
    this.scene = scene; if (groundAt) this.groundAt = groundAt; if (seatNear) this.seatNear = seatNear;
    if (this.c) { this.leaveBike(); this.leaveSeat(); scene.add(this.c.root); }
    this.trail = []; this.hidden = false;
  }
  // beside her at her left shoulder (walking in through a door together)
  snapBeside(player) {
    if (!this.c || this.mode === 'off') return;
    this.leaveBike(); this.leaveSeat();
    this.wait = false; const [ox, oz] = rot(player.heading, 0.75, -0.3);
    this.pos.set(player.pos.x + ox, 0, player.pos.z + oz); this.heading = player.heading; this.trail = []; this.speed = 0;
    this.c.root.visible = true; this.place(); this.play('Idle');
  }
  remove() { if (this.c) { this.leaveBike(); this.leaveSeat(); this.c.root.removeFromParent(); } this.mode = 'off'; this.trail = []; }

  // put him just behind her (after a teleport, a chapter start, leaving a building)
  snap(player) {
    if (!this.c || this.mode === 'off') return;
    this.leaveBike(); this.leaveSeat();
    this.wait = false; const h = player.heading, [ox, oz] = rot(h, 1.08, -0.85);
    this.pos.set(player.pos.x + ox, 0, player.pos.z + oz); this.heading = h; this.trail = []; this.speed = 0;
    this.c.root.visible = true; this.place(); this.play('Idle');
  }

  play(name, speed = 1) { if (this.anim !== name) { this.c.play(name, { fade: 0.25 }); this.anim = name; } const a = this.c.action?.(name); if (a) a.timeScale = speed; }
  place() { this.c.root.position.set(this.pos.x, this.groundAt(this.pos.x, this.pos.z), this.pos.z); this.c.root.rotation.set(0, this.heading, 0); }

  // ---- the cycle: Reet rides, he sits sideways on the carrier, facing her left ----
  takeBike(bike) {
    this.leaveSeat(); this.bike = bike; this.mode = 'bike';
    bike.passenger = this.c.seatPose.onCarrier = true;
    const r = this.c.root; r.removeFromParent(); bike.root.add(r);
    // his hips sit over the carrier (0.75 m up, 0.34 behind the saddle post); the clip's hips are `hip` above its root
    r.position.set(0.085, 0.75 + 0.05 - this.c.seatHeight, -0.36); r.rotation.set(0, Math.PI / 2, 0); r.visible = true;
    this.play('SitIdle'); this.trail = [];
  }
  leaveBike() {
    if (!this.bike) return;
    const r = this.c.root, w = new THREE.Vector3(); r.getWorldPosition(w);
    this.bike.passenger = this.c.seatPose.onCarrier = false;
    const bh = this.bike.root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(bh), left = new THREE.Vector3(1, 0, 0).applyQuaternion(bh);
    r.removeFromParent(); this.scene.add(r); this.bike = null; this.mode = 'follow';
    this.pos.set(w.x + left.x * 0.5, 0, w.z + left.z * 0.5); this.heading = Math.atan2(fwd.x, fwd.z); this.place(); this.play('Idle');
  }

  // ---- benches: the free seat beside hers ----
  takeSeat(seat) {
    this.seat = seat; seat.taken = true; this.mode = 'seat';
    const at = seat.sideAt;   // an interior can say exactly where he sits (as its own seated people are placed)
    if (at) { this.pos.set(at.x, 0, at.z); this.heading = at.h; this.c.root.position.set(at.x, at.y, at.z); this.c.root.rotation.set(0, at.h, 0); }
    else {
      this.pos.set(seat.x, 0, seat.z); this.heading = seat.heading;
      this.c.root.position.set(this.pos.x, (seat.y || 0) + seat.hip - this.c.seatHeight, this.pos.z); this.c.root.rotation.set(0, seat.heading, 0);
    }
    this.c.seatLift = this.c.root.position.y - (seat.y || 0);
    this.play(seat.sideClip || 'SitIdle');
  }
  leaveSeat() {
    const s = this.seat; if (!s) return; s.taken = false; this.c.seatLift = null; this.seat = null; this.mode = 'follow';
    const a = s.exit || this.aisle?.(s); if (a) this.pos.set(a.x, 0, a.z); else this.pos.set(s.x - Math.sin(s.heading) * 0.8, 0, s.z - Math.cos(s.heading) * 0.8);
    this.place(); this.play('Idle');
  }

  update(dt, player, { inside = false, busy = false } = {}) {
    if (!this.c || this.mode === 'off') return;
    // indoors (the auditorium, her room): he waits outside, out of sight
    if (inside) { if (this.c.root.visible) { this.leaveBike(); this.leaveSeat(); this.c.root.visible = false; } this.hidden = true; return; }
    if (this.hidden) { this.hidden = false; this.snap(player); }
    this.c.update(dt); if (this.mode === 'follow') this.c.fixGait();
    if (this.mode === 'bike') { if (player.bike !== this.bike) this.leaveBike(); return; }
    if (this.mode === 'seat') { if (!player.seat) this.leaveSeat(); else if (this.talkT > 0) { this.talkT -= dt; if (this.anim !== 'SitTalk' && this.anim !== 'SitClap') this.play('SitTalk'); if (this.talkT <= 0) this.play(this.seat?.sideClip || 'SitIdle'); } return; }

    const px = player.pos.x, pz = player.pos.z, lag = Math.hypot(px - this.pos.x, pz - this.pos.z);
    // she got on a cycle: he jogs straight over and hops on behind (from far off, he catches up off-screen)
    const toBike = player.bike && !busy;
    if (toBike && (lag < 1.6 || lag > 12)) { if (lag > 12) this.snap(player); return this.takeBike(player.bike); }
    if (toBike) this.trail = [[px, pz]];
    // she sat down: the seat beside hers, if one is free
    if (player.seat && (!player.seat.direct || this.indoors) && lag < 6 && !busy) { const s = this.seatNear(player.seat); if (s) return this.takeSeat(s); }
    if (lag > 45 && !this.wait) return this.snap(player);   // left far behind (a long sprint): catch up off-screen
    if (this.talkT > 0) this.talkT -= dt;
    // told to wait: he stays where he is, turns to watch her, chats if she is close
    if (this.wait) { this.trail = []; this.speed = 0; if (lag < 25) this.turnTo(Math.atan2(px - this.pos.x, pz - this.pos.z), dt, 2.5); this.place(); this.play(this.talkT > 0 ? 'Talk' : 'Idle'); return; }

    // her trail
    const last = this.trail[this.trail.length - 1];
    if (!toBike && (!last || Math.hypot(px - last[0], pz - last[1]) > CRUMB)) { this.trail.push([px, pz]); if (this.trail.length > 400) this.trail.shift(); }
    while (this.trail.length && Math.hypot(this.trail[0][0] - this.pos.x, this.trail[0][1] - this.pos.z) < 0.3) this.trail.shift();

    let want = 0;
    if (toBike) want = 4;
    else if (lag > GAP + 0.25 && this.trail.length) want = lag < 4 ? Math.max(1.4, Math.min(player.speed, 2.2)) : lag < 9 ? Math.max(3.6, player.speed) : Math.max(5.8, player.speed * 1.05);
    this.speed += (want - this.speed) * Math.min(1, dt * (want > this.speed ? 4 : 6));
    // she walks into him (just after the handshake he faces her): he steps aside and falls in at her left shoulder
    const ahead = lag < 1.4 && player.speed > 0.3 && Math.cos(Math.atan2(this.pos.x - px, this.pos.z - pz) - player.heading) > 0.2;
    if (ahead) {
      const [ox, oz] = rot(player.heading, 1.1, -0.5), dx = px + ox - this.pos.x, dz = pz + oz - this.pos.z, d = Math.hypot(dx, dz) || 1;
      this.speed = Math.max(1.6, player.speed * 1.15); const step = Math.min(d, this.speed * dt);
      this.pos.x += (dx / d) * step; this.pos.z += (dz / d) * step; this.turnTo(player.heading, dt, 6); this.trail = [];
    } else if (this.speed > 0.05 && this.trail.length) {
      const [tx, tz] = this.trail[0], dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz) || 1;
      const step = Math.min(d, this.speed * dt); this.pos.x += (dx / d) * step; this.pos.z += (dz / d) * step;
      this.turnTo(Math.atan2(dx, dz), dt, 8);
    } else if (lag < 6) this.turnTo(Math.atan2(px - this.pos.x, pz - this.pos.z), dt, 2.5);   // idle: face her
    // keep a polite distance from her
    if (lag < 0.9 && !toBike && !ahead) { const k = (0.9 - lag) / (lag || 1); this.pos.x -= (px - this.pos.x) * k; this.pos.z -= (pz - this.pos.z) * k; }
    this.place();
    const v = this.speed;
    // no seat free beside her: he stands and chats
    if (v < 0.15) this.play((player.seat && lag < 3.5) || this.talkT > 0 ? 'Talk' : 'Idle'); else if (v < 2.6) this.play('Walk', v / 1.45); else if (v < 4.8) this.play('Jog', v / 3.6); else this.play('Sprint', v / 6);
  }
  turnTo(h, dt, rate) { let dd = h - this.heading; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); this.heading += dd * Math.min(1, dt * rate); }
}
