// Walking students driven by Recast/Detour: a navmesh baked from the campus obstacles
// (tools/bake_nav.cjs) plus a crowd simulation, so people follow real walkable routes, steer
// around one another, slow down and side-step the player, and pause now and then.
import { init, importNavMesh, NavMeshQuery, Crowd } from 'recast-navigation';

export class CampusCrowd {
  static async create(world, maxAgents = 96) {
    await init();
    const buf = new Uint8Array(await (await fetch('assets/nav/campus.bin')).arrayBuffer());
    const { navMesh } = importNavMesh(buf);
    return new CampusCrowd(world, navMesh, maxAgents);
  }

  constructor(world, navMesh, maxAgents) {
    this.world = world; this.navMesh = navMesh;
    this.query = new NavMeshQuery(navMesh);
    this.crowd = new Crowd(navMesh, { maxAgents: maxAgents + 1, maxAgentRadius: 0.6 });
    this.half = { x: 2, y: 2, z: 2 };
    // the player is an agent too, moved by the game each frame, so walkers avoid her
    this.player = this.crowd.addAgent({ x: 0, y: 0, z: 0 }, { radius: 0.45, height: 1.7, maxAcceleration: 20, maxSpeed: 8, separationWeight: 0, updateFlags: 0 });
    this._pp = null;
  }

  snap(x, z) {
    const r = this.query.findClosestPoint({ x, y: 0, z }, { halfExtents: this.half });
    return r.success && r.point ? r.point : null;
  }

  // a target the walker can actually reach (Detour returns partial paths without complaint)
  reachable(from, x, z) {
    const to = this.snap(x, z); if (!to) return null;
    const r = this.query.computePath(from, to, { halfExtents: this.half });
    if (!r.success || !r.path?.length) return null;
    const end = r.path[r.path.length - 1];
    return Math.hypot(end.x - to.x, end.z - to.z) < 1.5 ? to : null;
  }

  add(x, z, speed) {
    const p = this.snap(x, z); if (!p) return null;
    return this.crowd.addAgent(p, { radius: 0.32, height: 1.7, maxAcceleration: 3.5, maxSpeed: speed,
      collisionQueryRange: 3, pathOptimizationRange: 12, separationWeight: 1.6, obstacleAvoidanceType: 2 });
  }

  remove(agent) { this.crowd.removeAgent(agent); }

  update(dt, px, pz) {
    // feed the player's real motion in as a velocity, then put her back where the game says she is
    if (this._pp) {
      const vx = (px - this._pp[0]) / Math.max(dt, 1e-3), vz = (pz - this._pp[1]) / Math.max(dt, 1e-3);
      this.player.teleport({ x: px, y: 0, z: pz }); this.player.requestMoveVelocity({ x: vx, y: 0, z: vz });
    } else this.player.teleport({ x: px, y: 0, z: pz });
    this._pp = [px, pz];
    this.crowd.update(Math.min(dt, 0.1));
  }
}
