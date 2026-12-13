// Road/path graph for the GPS route and for pedestrians.
import { distSeg } from './world.js';

export class Nav {
  constructor(world) {
    this.nodes = []; // {x, z, w, edges: [idx]}
    const STEP = 8;
    const grid = new Map(); const key = (x, z) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
    for (const r of world.roadLines) {
      let prev = -1;
      for (let s = 0; s < r.xz.length - 1; s++) {
        const [ax, az] = r.xz[s], [bx, bz] = r.xz[s + 1]; const L = Math.hypot(bx - ax, bz - az);
        const n = Math.max(1, Math.round(L / STEP));
        for (let i = s === 0 ? 0 : 1; i <= n; i++) {
          const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
          const id = this.nodes.length; this.nodes.push({ x, z, w: r.w, road: r.kind === 'road', edges: [] });
          if (prev >= 0) this.link(prev, id);
          prev = id;
          const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(id);
        }
      }
    }
    // join lines where they meet
    this.grid = grid; this.key = key;
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i];
      for (const j of this.near(a.x, a.z, 7)) {
        if (j <= i || a.edges.includes(j)) continue;
        const b = this.nodes[j]; if (Math.hypot(a.x - b.x, a.z - b.z) < (a.w + b.w) / 2 + 1.5) this.link(i, j);
      }
    }
    void distSeg;
  }

  link(a, b) { this.nodes[a].edges.push(b); this.nodes[b].edges.push(a); }

  near(x, z, r) {
    const out = [];
    for (let ix = Math.floor((x - r) / 10); ix <= Math.floor((x + r) / 10); ix++)
      for (let iz = Math.floor((z - r) / 10); iz <= Math.floor((z + r) / 10); iz++) {
        const a = this.grid.get(`${ix},${iz}`); if (a) out.push(...a);
      }
    return out;
  }

  nearest(x, z) {
    let best = -1, bd = 1e9;
    for (let r = 12; r < 400 && best < 0; r *= 2) for (const i of this.near(x, z, r)) {
      const n = this.nodes[i], d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // A* from world point to world point. Returns [[x,z],...]
  route(ax, az, bx, bz) {
    const s = this.nearest(ax, az), t = this.nearest(bx, bz);
    if (s < 0 || t < 0) return [[ax, az], [bx, bz]];
    const N = this.nodes, g = new Map([[s, 0]]), from = new Map(), open = new Set([s]);
    const h = (i) => Math.hypot(N[i].x - N[t].x, N[i].z - N[t].z);
    const f = new Map([[s, h(s)]]);
    let guard = 0;
    while (open.size && guard++ < 20000) {
      let cur = -1, cf = 1e18; for (const i of open) { const v = f.get(i); if (v < cf) { cf = v; cur = i; } }
      if (cur === t) break;
      open.delete(cur);
      for (const nb of N[cur].edges) {
        const ng = g.get(cur) + Math.hypot(N[cur].x - N[nb].x, N[cur].z - N[nb].z);
        if (ng < (g.get(nb) ?? 1e18)) { g.set(nb, ng); from.set(nb, cur); f.set(nb, ng + h(nb)); open.add(nb); }
      }
    }
    const path = [[bx, bz]]; let c = t;
    if (!from.has(t) && s !== t) return [[ax, az], [bx, bz]];
    while (c !== undefined) { path.push([N[c].x, N[c].z]); if (c === s) break; c = from.get(c); }
    path.push([ax, az]);
    return path.reverse();
  }

  routeLength(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
}
