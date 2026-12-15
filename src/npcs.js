// Story characters, walking pedestrians and groups of students around campus.
import * as THREE from 'three';
import { Character, randomLook } from './chars.js';
import { W } from './world.js';

export const bearingToHeading = (deg) => Math.PI - THREE.MathUtils.degToRad(deg);

const STUDENT_M = ['Casual_Male', 'Casual2_Male', 'Casual3_Male', 'Casual_Bald'];
const STUDENT_F = ['Casual_Female', 'Casual2_Female', 'Casual3_Female'];
const ANY = [...STUDENT_M, ...STUDENT_F, ...STUDENT_M, ...STUDENT_F, 'Suit_Male', 'OldClassy_Male', 'Doctor_Female_Young'];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const GUARD_LOOK = { skin: '#7a4b31', Shirt: '#2c3440', Vest: '#232a33', Pants: '#232a33', Hat: '#1d2129' };

// Gathering spots from the owner's notes on the campus vlogs: [E, N, count, kind]
export const GROUPS = [
  [-88, -236, 3, 'talk'], [-72, -250, 3, 'talk'], [-66, -225, 2, 'talk'], // LC1 steps and garden
  [10, 292, 4, 'talk'], [18, 288, 3, 'talk'], [36, 280, 3, 'talk'],          // LC2 forecourt, kerb
  [47.5, -253.5, 2, 'talk'],                          // Bishu / Nescafe
  [55, 115, 2, 'talk'], [62, 150, 1, 'talk'],                                 // GMP lawns
  [86, 338, 2, 'talk'], [80, 345, 2, 'talk'],                                // IC steps / forecourt
  [-28, -232, 2, 'talk'],                                                    // Admin corridor
  [108, -350, 3, 'cricket'], [114, -346, 2, 'cricket'],                      // practice on the ground
  [13, -296, 2, 'talk'], [9, -210, 2, 'talk'],                               // main avenue
];

export class NPCs {
  // walkers step up onto entrance steps and porches (eased, so a riser reads as a step, not a pop)
  stepY(c, x, z, dt) { const t = this.world.stepAt(x, z), y = c.root.position.y; return Math.abs(t - y) < 0.005 ? t : y + (t - y) * Math.min(1, dt * 14); }

  constructor(scene, world, nav, quality) {
    this.scene = scene; this.world = world; this.nav = nav; this.q = quality;
    this.story = []; this.peds = []; this.groups = [];
    this.cam = null; this._v = new THREE.Vector3();
    this.crowd = null; // CampusCrowd (Recast/Detour), set by main.js when the navmesh loads
  }

  build() {
    // gate guards in dark uniform
    for (const [e, n, b] of [[17.2, -307.5, 90], [28.5, -306.5, 270], [31, 392, 200]]) {
      const c = new Character('Worker_Male', { look: GUARD_LOOK });
      const [x, z] = W(e, n); c.root.position.set(x, 0, z); c.root.rotation.y = bearingToHeading(b);
      c.play('Idle'); c.mixer.setTime(Math.random() * 3); this.scene.add(c.root);
      this.groups.push({ c, x, z, kind: 'guard' }); this.world.col.addCircle(x, z, 0.35);
    }
    for (const [e, n, cnt, kind] of GROUPS) {
      const [cx, cz] = W(e, n);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + Math.random() * 0.4, r = cnt === 1 ? 0 : 0.75 + Math.random() * 0.2;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        const c = new Character(kind === 'cricket' ? rnd(STUDENT_M) : rnd(ANY));
        c.root.position.set(x, kind === 'sit' ? 0 : 0, z);
        c.root.rotation.y = Math.atan2(cx - x, cz - z) + (cnt === 1 ? Math.random() * 6 : 0);
        const anim = kind === 'sit' ? (i % 2 ? 'SitTalk' : 'SitIdle') : kind === 'cricket' ? (i % 3 === 0 ? 'PickUp' : 'Idle') : (i % 2 ? 'Talk' : 'Idle');
        c.play(anim); c.mixer.setTime(Math.random() * 4);
        if (kind === 'sit') c.root.position.y = -0.02;
        this.scene.add(c.root); this.groups.push({ c, x, z, kind });
        if (kind !== 'sit') this.world.col.addCircle(x, z, 0.3);
      }
    }
    // people seated at Bishu's tables (pergola centred on landm.bishuTables)
    const [be, bn] = this.world.data.landm.bishuTables;
    const seats = [[-2.4, -1.6, 1], [-2.0, -1.6, -1], [2.4, 1.6, 1], [2.8, 1.6, -1], [-2.4, 1.6, -1], [2.4, -1.6, 1]];
    for (const [lx, lz, side] of seats) {
      const x = be + lx, z = -bn + lz + side * 0.62;
      const c = new Character(rnd(ANY));
      c.root.position.set(x, 0.0, z); c.root.rotation.y = side > 0 ? Math.PI : 0;
      c.play(Math.random() < 0.5 ? 'SitTalk' : 'SitIdle'); c.mixer.setTime(Math.random() * 4);
      this.scene.add(c.root); this.groups.push({ c, x, z, kind: 'sit' });
    }
    const N = this.q.peds;
    for (let i = 0; i < N; i++) this.spawnPed(null, true);
  }

  // story NPC for a mission stop
  addStory(stop) {
    const npc = stop.npc; if (!npc) return null;
    const look = npc.role === 'guard' ? GUARD_LOOK : npc.role === 'professor' ? { skin: '#8d5a3b', hair: '#3b3b3b', Black: '#2b3346', Shirt: '#e8eef5' } : null;
    const c = new Character(npc.model, { ...(look ? { look } : {}), ...(npc.height ? { height: npc.height } : {}) });
    const [x, z] = W(...npc.at);
    c.root.position.set(x, this.world.stepAt(x, z), z); c.root.rotation.y = bearingToHeading(npc.face || 0);   // on a porch or step, stand on it
    c.play(npc.anim || 'Idle'); this.scene.add(c.root);
    const s = { c, x, z, stop, base: c.root.rotation.y, anim: npc.anim || 'Idle' };
    this.story.push(s); this.world.col.addCircle(x, z, 0.35);
    return s;
  }

  clearStory() { for (const s of this.story) this.scene.remove(s.c.root); this.story = []; }

  // ---- walkers on the navmesh (preferred) ----
  pickGoal(from) {
    const nodes = this.nav.nodes;
    for (let k = 0; k < 10; k++) {
      let gx, gz; const r = Math.random();
      if (r < 0.6) { const n = nodes[Math.floor(Math.random() * nodes.length)]; const o = (Math.random() < 0.5 ? -1 : 1) * Math.max(0.6, n.w / 2 - 0.9); gx = n.x + o * 0.7; gz = n.z + o * 0.7; }
      else if (r < 0.85) { const g = GROUPS[Math.floor(Math.random() * GROUPS.length)]; const [x, z] = W(g[0], g[1]); const a = Math.random() * 6.28; gx = x + Math.cos(a) * 2.6; gz = z + Math.sin(a) * 2.6; }
      else { gx = from.x + (Math.random() - 0.5) * 140; gz = from.z + (Math.random() - 0.5) * 140; }
      const d = Math.hypot(gx - from.x, gz - from.z);
      if (d < 25 || d > 240 || !this.world.insideCampus(gx, gz, 2)) continue;
      const t = this.crowd.reachable(from, gx, gz); if (t) return t;
    }
    return null;
  }

  spawnWalker(near) {
    const nodes = this.nav.nodes; let at = null;
    for (let tries = 0; tries < 40 && !at; tries++) {
      const n = nodes[Math.floor(Math.random() * nodes.length)];
      if (near) { const d = Math.hypot(n.x - near.x, n.z - near.z); if (d < 45 || d > 110) continue; }
      if (!this.world.insideCampus(n.x, n.z, 2)) continue;
      const o = (Math.random() < 0.5 ? -1 : 1) * Math.max(0.6, n.w / 2 - 0.9) * 0.7;
      at = this.crowd.snap(n.x + o, n.z + o);
    }
    if (!at) return;
    const goal = this.pickGoal(at); if (!goal) return;
    const speed = 1.1 + Math.random() * 0.4, members = [];
    for (let m = 0; m < (Math.random() < 0.45 ? 2 : 1); m++) {
      const agent = this.crowd.add(at.x + m * 0.7, at.z, speed + (m ? 0.05 : 0)); if (!agent) continue;
      agent.requestMoveTarget(goal);
      const c = new Character(rnd(ANY), { look: randomLook() });
      c.play('Walk', { speed: 0.95 }); c.mixer.setTime(Math.random());
      c.root.position.set(at.x, 0, at.z); this.scene.add(c.root);
      members.push({ c, agent, still: 0 });
    }
    if (members.length) this.peds.push({ crowd: true, members, goal, wait: 0 });
  }

  retarget(p) {
    const lead = p.members[0].agent.position();
    const goal = this.pickGoal(lead); if (!goal) return false;
    p.goal = goal; for (const m of p.members) { m.agent.requestMoveTarget(goal); m.still = 0; }
    return true;
  }

  updateWalkers(dt, px, pz) {
    this.crowd.update(dt, px, pz);
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i]; if (!p.crowd) continue;
      const lp = p.members[0].agent.position();
      if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) this.retarget(p); }
      else if (Math.hypot(lp.x - p.goal.x, lp.z - p.goal.z) < 1.8) {
        if (Math.random() < 0.4) { p.wait = 2 + Math.random() * 5; for (const m of p.members) m.agent.requestMoveVelocity({ x: 0, y: 0, z: 0 }); }
        else this.retarget(p);
      }
      for (const m of p.members) {
        const pos = m.agent.position(), v = m.agent.velocity(), sp = Math.hypot(v.x, v.z), c = m.c;
        c.root.position.set(pos.x, this.stepY(c, pos.x, pos.z, dt), pos.z);
        if (sp > 0.12) { let d = Math.atan2(v.x, v.z) - c.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); c.root.rotation.y += d * Math.min(1, dt * 5); }
        if (sp > 0.25) c.play('Walk', { speed: Math.min(1.35, Math.max(0.6, sp / 1.35)), fade: 0.35 });
        else c.play('Idle', { fade: 0.45 });
        // stuck (blocked doorway, crowd jam): give up on this goal
        if (p.wait <= 0 && sp < 0.08) { m.still += dt; if (m.still > 5) this.retarget(p); } else m.still = 0;
        const dist = Math.hypot(pos.x - px, pos.z - pz);
        this.vis(c, dist);
        if (dist < 70) c.update(dt); else if (dist < 140) c.update(dt * (Math.random() < 0.25 ? 4 : 0));
      }
      if (Math.hypot(lp.x - px, lp.z - pz) > 170) {
        for (const m of p.members) { this.scene.remove(m.c.root); this.crowd.remove(m.agent); }
        this.peds.splice(i, 1); this.spawnWalker({ x: px, z: pz });
      }
    }
  }

  spawnPed(near, initial = false) {
    if (this.crowd) return this.spawnWalker(near);
    const nodes = this.nav.nodes; let id = -1;
    for (let tries = 0; tries < 30 && id < 0; tries++) {
      const k = Math.floor(Math.random() * nodes.length); const n = nodes[k];
      if (near) {
        const d = Math.hypot(n.x - near.x, n.z - near.z);
        if (d < 45 || d > 110) continue;
      }
      if (!this.world.insideCampus(n.x, n.z, 1)) continue;
      id = k;
    }
    if (id < 0) return;
    const n = nodes[id];
    const pair = Math.random() < 0.45;
    const members = [];
    for (let m = 0; m < (pair ? 2 : 1); m++) {
      const c = new Character(rnd(ANY), { look: randomLook() });
      c.play('Walk', { speed: 0.95 }); c.mixer.setTime(Math.random());
      this.scene.add(c.root); members.push(c);
    }
    const side = Math.random() < 0.5 ? -1 : 1;
    const p = { members, from: id, to: rnd(n.edges.length ? n.edges : [id]), t: Math.random(), speed: 1.15 + Math.random() * 0.35, side, lane: Math.max(0.6, n.w / 2 - 0.8 - Math.random() * 0.6), wait: 0 };
    if (initial) p.t = Math.random();
    this.peds.push(p);
  }

  // draw people only within npcFar, and let only the near ones cast shadows
  vis(c, d) {
    const v = d < (this.q.npcFar ?? 100); c.root.visible = v;
    const sh = v && d < 40;
    if (c._sh !== sh) { c._sh = sh; c.root.traverse((o) => { if (o.isMesh) o.castShadow = sh; }); }
  }

  update(dt, player, camera) {
    // standing and sitting groups, guards and story NPCs stand on porches and steps (the steps exist once the landmarks are built)
    if (!this.grounded && this.world.steps?.length) {
      this.grounded = true;
      for (const g of this.groups) g.c.root.position.y = this.world.stepAt(g.x, g.z) + (g.kind === 'sit' ? -0.02 : 0);
      for (const s of this.story) s.c.root.position.y = this.world.stepAt(s.x, s.z);
    }
    const px = player.pos.x, pz = player.pos.z;
    const nodes = this.nav.nodes;
    if (this.crowd) this.updateWalkers(dt, px, pz);
    // fallback: pedestrians walk the road graph, keeping to one side of the road
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i]; if (p.crowd) continue;
      const a = nodes[p.from], b = nodes[p.to];
      const L = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z));
      const lead = p.members[0];
      const dPlayer = Math.hypot(lead.root.position.x - px, lead.root.position.z - pz);
      // step aside for the player
      let slow = 1; if (dPlayer < 1.6) slow = 0.3;
      p.t += (p.speed * slow * dt) / L;
      if (p.t >= 1) {
        p.t = 0; const prev = p.from; p.from = p.to;
        const opts = nodes[p.from].edges.filter((e) => e !== prev);
        p.to = opts.length ? rnd(opts) : prev;
      }
      const a2 = nodes[p.from], b2 = nodes[p.to];
      const dx = b2.x - a2.x, dz = b2.z - a2.z, l2 = Math.hypot(dx, dz) || 1;
      const nx = -dz / l2, nz = dx / l2, hd = Math.atan2(dx, dz);
      p.members.forEach((c, m) => {
        const off = p.side * (p.lane + m * 0.75);
        const x = a2.x + dx * p.t + nx * off, z = a2.z + dz * p.t + nz * off;
        c.root.position.set(x, this.stepY(c, x, z, dt), z);
        let d = hd - c.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        c.root.rotation.y += d * Math.min(1, dt * 6);
        const dist = Math.hypot(x - px, z - pz);
        this.vis(c, dist);
        if (dist < 70) c.update(dt); else if (dist < 140) c.update(dt * (Math.random() < 0.25 ? 4 : 0));
      });
      if (dPlayer > 160) { p.members.forEach((c) => this.scene.remove(c.root)); this.peds.splice(i, 1); this.spawnPed(player.pos); }
    }
    for (const g of this.groups) {
      const d = Math.hypot(g.x - px, g.z - pz);
      this.vis(g.c, d);
      if (d < 60) g.c.update(dt);
    }
    // story NPCs turn to face the player when near
    for (const s of this.story) {
      const d = Math.hypot(s.x - px, s.z - pz);
      const want = d < 7 ? Math.atan2(px - s.x, pz - s.z) : s.base;
      if (s.scripted) { if (d < 90) s.c.update(dt); continue; }
      let dd = want - s.c.root.rotation.y; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      s.c.root.rotation.y += dd * Math.min(1, dt * 4);
      if (d < 90) s.c.update(dt);
    }
    void camera;
  }
}
