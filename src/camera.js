// Over-the-shoulder chase camera with mouse look, auto re-centring and
// collision against buildings.
import * as THREE from 'three';

export class ChaseCam {
  constructor(camera, world) {
    this.cam = camera; this.world = world; this.col = world.col; this.groundAt = null; // both swapped indoors
    this.yaw = Math.PI; this.pitch = 0.16; this.dist = 4.2; this.curDist = 4.2;
    this.idle = 10; this.sens = 0.0024; this.invertY = false;
    this.target = new THREE.Vector3(); this.pos = new THREE.Vector3();
    this.shake = 0; this.cine = null;
  }

  look(dx, dy) {
    if (this.cine?.free) { // seated: turn the view from where the camera sits
      const c = this.cine; c.dyaw = (c.dyaw || 0) - dx * this.sens; c.dpitch = THREE.MathUtils.clamp((c.dpitch || 0) - (this.invertY ? -dy : dy) * this.sens, -1.1, 1.2); return;
    }
    this.yaw -= dx * this.sens; this.pitch += (this.invertY ? -dy : dy) * this.sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.55, 1.15);
    this.idle = 0;
  }

  snapBehind(player) { this.yaw = player.heading + Math.PI; this.pitch = 0.16; this.target.set(player.pos.x, player.y + 1.45, player.pos.z); this.curDist = this.dist; this.idle = 10; }

  // the camera's forward direction on the ground, for movement input
  forward() { return [-Math.sin(this.yaw), -Math.cos(this.yaw)]; }

  update(dt, player) {
    if (this.cine) { // scripted shot: glide to a fixed position, look at a point
      const c = this.cine, k = Math.min(1, dt * (c.k || 2.5));
      if (c.follow) c.follow(c);   // a shot that moves with someone (her eyes on her phone)
      if (!c.started) { c.started = true; c.look = this.cam.position.clone().add(this.cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(4)); }
      this.cam.position.lerp(c.pos, k); c.look.lerp(c.at, k);
      const near = c.near || 0.25; if (this.cam.near !== near) this.cam.near = near;
      this.cam.fov += ((c.fov || 50) - this.cam.fov) * k; this.cam.updateProjectionMatrix();
      if (c.dyaw || c.dpitch) { // free look: rotate the aim about the camera
        const d = c.look.clone().sub(this.cam.position), L = d.length();
        const yaw = Math.atan2(d.x, d.z) + (c.dyaw || 0), pitch = THREE.MathUtils.clamp(Math.asin(d.y / L) + (c.dpitch || 0), -1.45, 1.45);
        this.cam.lookAt(this.cam.position.x + Math.sin(yaw) * Math.cos(pitch) * L, this.cam.position.y + Math.sin(pitch) * L, this.cam.position.z + Math.cos(yaw) * Math.cos(pitch) * L);
      } else this.cam.lookAt(c.look);
      this.pos.copy(this.cam.position);
      return;
    }
    if (this.cam.near !== 0.25) { this.cam.near = 0.25; this.cam.updateProjectionMatrix(); }
    this.idle += dt;
    // after a moment without mouse input, swing behind the player while moving
    if (this.idle > 1.6 && player.speed > 0.6) {
      const want = player.heading + Math.PI;
      let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 1.6 * Math.min(1, player.speed / 3));
      this.pitch += (0.16 - this.pitch) * Math.min(1, dt * 1.2);
    }
    const sprint = player.speed > 4.8;
    const wantDist = this.dist + (sprint ? 0.7 : 0);
    const fov = 58 + (sprint ? 8 : 0) + (player.speed > 2 ? 2 : 0);
    this.cam.fov += (fov - this.cam.fov) * Math.min(1, dt * 3); this.cam.updateProjectionMatrix();

    const fl = player.floor || 0, tgt = new THREE.Vector3(player.pos.x, fl + (player.y - fl) * 0.6 + (player.seat ? 1.05 : 1.45), player.pos.z);
    this.target.lerp(tgt, Math.min(1, dt * 12));
    // shoulder offset to the right
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const pivot = this.target.clone().addScaledVector(right, 0.42);
    const cp = Math.cos(this.pitch);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    // collision: pull in when a wall is between player and camera
    const far = pivot.clone().addScaledVector(dir, wantDist + 0.4);
    const t = this.col.firstHit(pivot.x, pivot.z, far.x, far.z);
    const allowed = Math.max(0.9, t * (wantDist + 0.4) - 0.4);
    this.curDist += (allowed - this.curDist) * Math.min(1, dt * (allowed < this.curDist ? 18 : 3));
    this.pos.copy(pivot).addScaledVector(dir, this.curDist);
    const gy = this.groundAt ? this.groundAt(this.pos.x, this.pos.z) : 0; if (this.pos.y < gy + 0.35) this.pos.y = gy + 0.35;
    const cy = this.ceilAt ? this.ceilAt(this.pos.x, this.pos.z) : Infinity; if (this.pos.y > cy) this.pos.y = cy;
    this.cam.position.copy(this.pos);
    if (this.shake > 0) { this.shake -= dt; this.cam.position.y += Math.sin(performance.now() * 0.05) * 0.01; }
    this.cam.lookAt(pivot.x, pivot.y + 0.05, pivot.z);
  }
}
