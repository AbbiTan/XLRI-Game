// Over-the-shoulder chase camera with mouse look, auto re-centring and
// collision against buildings.
import * as THREE from 'three';

export class ChaseCam {
  constructor(camera, world) {
    this.cam = camera; this.world = world; this.col = world.col; this.groundAt = null; // both swapped indoors
    this.yaw = Math.PI; this.pitch = 0.115; this.dist = 4.2; this.curDist = 4.2;
    this.idle = 10; this.sens = 0.0024; this.invertY = false;
    this.target = new THREE.Vector3(); this.pos = new THREE.Vector3();
    this.offset = 0.48;
    this.right = new THREE.Vector3();
    this.pivot = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.endpoint = new THREE.Vector3();
    this.runBlend = 0;
    this.steerYaw = null;
    this.motion = 1;
    this.framing = 'follow';
    this.shake = 0; this.cine = null;
  }

  look(dx, dy) {
    if (this.cine?.free) { // seated: turn the view from where the camera sits
      const c = this.cine; c.dyaw = (c.dyaw || 0) - dx * this.sens; c.dpitch = THREE.MathUtils.clamp((c.dpitch || 0) - (this.invertY ? -dy : dy) * this.sens, -1.1, 1.2); return;
    }
    if (!dx && !dy) return;
    this.steerYaw = null;
    this.yaw -= dx * this.sens; this.pitch += (this.invertY ? -dy : dy) * this.sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.55, 1.15);
    this.idle = 0;
  }

  snapBehind(player) { this.yaw = player.heading + Math.PI; this.pitch = 0.115; this.steerYaw = null; this.runBlend = 0; this.target.set(player.pos.x, player.y + 1.45, player.pos.z); this.curDist = this.dist; this.idle = 10; }

  // the camera's forward direction on the ground, for movement input
  forward() { return [-Math.sin(this.yaw), -Math.cos(this.yaw)]; }

  // A held direction stays on its original compass bearing while the view
  // catches up. Feeding the camera's own rotation back into A/D causes orbits.
  movement(fx, sx, riding) {
    if (riding || this.cine || Math.hypot(fx, sx) <= 0.08) {
      this.steerYaw = null;
      return this.forward();
    }
    if (this.steerYaw == null || Math.abs(sx) < 0.06 && fx > 0) this.steerYaw = this.yaw;
    return [-Math.sin(this.steerYaw), -Math.cos(this.steerYaw)];
  }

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
    const riding = !!player.bike;
    const speed = Math.abs(player.speed);
    const pace = THREE.MathUtils.smoothstep(speed, 1.8, riding ? 9.2 : 6);
    const damp = THREE.MathUtils.damp;
    this.idle += dt;

    // Mouse and touch get priority. Use shortest-arc yaw even on a U-turn.
    // Finish settling as the rider coasts to a stop or mounts a parked bike.
    if (this.idle > 0.38 && !player.seat && !player.locked && (riding || speed > 0.12)) {
      const delta = player.heading + Math.PI - this.yaw;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      const follow = riding ? 9 : 5.4;
      this.yaw += turn * (1 - Math.exp(-follow * dt));
      // See over the passenger without tilting the horizon or shifting sideways.
      const pitch = player.bike?.passenger ? 0.30 : riding ? 0.195 : 0.115;
      this.pitch = damp(this.pitch, pitch, 2, dt);
    }

    const close = this.framing === 'close';
    const wide = this.framing === 'wide';
    const indoors = this.col !== this.world.col;
    // Gradually move in from the walking shoulder when breaking into a run.
    this.runBlend = damp(this.runBlend, !riding && !indoors ? pace * this.motion : 0, 4, dt);
    const base = indoors ? this.dist : this.dist * (close ? 0.62 : wide ? 1.18 : 0.84);
    const wantDist = base + pace * (riding ? 0.8 : 0.48) * this.motion;
    const desiredFov = (indoors ? 62 : wide ? 62 : 54) + pace * (riding ? 13 : 7) * this.motion;
    this.cam.fov = damp(this.cam.fov, desiredFov, 4.2, dt);
    this.cam.near = 0.12;
    this.cam.updateProjectionMatrix();

    const floor = player.floor || 0;
    const height = player.seat ? 1.05 : riding ? 1.3 : close && !indoors ? 1.47 : 1.32;
    const y = floor + (player.y - floor) * 0.52 + height;
    this.target.x = damp(this.target.x, player.pos.x, 16, dt);
    this.target.z = damp(this.target.z, player.pos.z, 16, dt);
    this.target.y = damp(this.target.y, y, 9, dt);

    // Move the shoulder clear of the wall before sweeping both edges of the lens.
    const right = this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const shoulder = riding ? 0 : indoors ? 0.29 : (wide ? 0.34 : 0.53) * (1 - 0.8 * this.runBlend);
    const end = this.endpoint.copy(this.target).addScaledVector(right, shoulder + 0.16);
    const space = this.col.firstHit(this.target.x, this.target.z, end.x, end.z, this.target.y - .14);
    const limit = Math.max(0, space * (shoulder + 0.16) - 0.16);
    this.offset = Math.min(limit, damp(this.offset, shoulder, 6, dt));
    const pivot = this.pivot.copy(this.target).addScaledVector(right, this.offset);
    const cp = Math.cos(this.pitch);
    const dir = this.direction.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    const far = this.endpoint.copy(pivot).addScaledVector(dir, wantDist + 0.22);
    const width = Math.min(0.28, this.cam.aspect * 0.085);
    let hit = 1;
    for (const edge of [-width, 0, width]) {
      const dx = right.x * edge, dz = right.z * edge;
      hit = Math.min(hit, this.col.firstHit(pivot.x + dx, pivot.z + dz, far.x + dx, far.z + dz, Math.min(pivot.y, far.y) - .14));
    }
    const allowed = Math.max(0.35, hit * (wantDist + 0.22) - 0.22);
    this.curDist = Math.min(allowed, damp(this.curDist, allowed, 5, dt));
    this.pos.copy(pivot).addScaledVector(dir, this.curDist);
    const ground = this.groundAt?.(this.pos.x, this.pos.z) ?? 0;
    const ceiling = this.ceilAt?.(this.pos.x, this.pos.z) ?? Infinity;
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, ground + 0.28, ceiling);
    this.cam.position.copy(this.pos);
    if (this.shake > 0) {
      this.shake -= dt;
      this.cam.position.y += Math.sin(performance.now() * 0.05) * 0.01 * this.motion;
    }
    this.cam.lookAt(pivot.x, pivot.y + 0.045, pivot.z);
  }
}
