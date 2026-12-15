// 2D collision on the ground plane: polygons (building footprints, walls) and circles
// (tree trunks, poles). World coordinates x (east), z (= -north).

const CELL = 8;

export class Collision {
  constructor() { this.segs = []; this.circles = []; this.polys = []; this.grid = new Map(); this.items = []; }

  _key(ix, iz) { return ix * 100003 + iz; }
  _add(item, minx, minz, maxx, maxz) {
    this.items.push(item); // flat list, used to bake the navmesh (tools/bake_nav.cjs)
    for (let ix = Math.floor(minx / CELL); ix <= Math.floor(maxx / CELL); ix++)
      for (let iz = Math.floor(minz / CELL); iz <= Math.floor(maxz / CELL); iz++) {
        const k = this._key(ix, iz); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(item);
      }
  }

  // pts: [[x,z],...] closed polygon. solid: also blocks if fully inside.
  addPolygon(pts, { solid = true, height = Infinity } = {}) {
    const poly = { pts, solid, height };
    let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9;
    for (const [x, z] of pts) { minx = Math.min(minx, x); minz = Math.min(minz, z); maxx = Math.max(maxx, x); maxz = Math.max(maxz, z); }
    poly.box = [minx, minz, maxx, maxz];
    this.polys.push(poly);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const s = { t: 's', ax: a[0], az: a[1], bx: b[0], bz: b[1], poly };
      this._add(s, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
    }
    if (solid) this._add({ t: 'p', poly }, minx, minz, maxx, maxz);
  }

  // open polyline wall (e.g. campus boundary)
  addWall(pts) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const s = { t: 's', ax: a[0], az: a[1], bx: b[0], bz: b[1] };
      this._add(s, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
    }
  }

  addSegment(a, b) {
    const s = { t: 's', ax: a[0], az: a[1], bx: b[0], bz: b[1] };
    this._add(s, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
  }

  addCircle(x, z, r) { this._add({ t: 'c', x, z, r }, x - r, z - r, x + r, z + r); }

  _near(x, z, r) {
    const out = new Set();
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++)
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
        const a = this.grid.get(this._key(ix, iz)); if (a) for (const it of a) out.add(it);
      }
    return out;
  }

  // Static obstacles as plain data for the navmesh baker: solid polygons, loose wall segments
  // and circles (trunks, lamps, bollards). upTo: item count before moving things were added.
  dump(upTo = this.items.length) {
    const polys = new Set(), segs = [], circles = [];
    for (const it of this.items.slice(0, upTo)) {
      if (it.t === 'c') circles.push([it.x, it.z, it.r]);
      else if (it.t === 's' && !it.poly) segs.push([it.ax, it.az, it.bx, it.bz]);
      else if (it.t === 's' && it.poly) polys.add(it.poly);
    }
    return { polys: [...polys].map((p) => ({ pts: p.pts, solid: p.solid })), segs, circles };
  }

  static inside(pts, x, z) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, zi] = pts[i], [xj, zj] = pts[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  }

  // Push a circle (x,z,r) out of everything. Returns corrected [x,z].
  resolve(x, z, r) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const it of this._near(x, z, r + 1)) {
        if (it.t === 's') {
          const dx = it.bx - it.ax, dz = it.bz - it.az, L = dx * dx + dz * dz;
          let t = L ? ((x - it.ax) * dx + (z - it.az) * dz) / L : 0; t = Math.max(0, Math.min(1, t));
          const px = it.ax + t * dx, pz = it.az + t * dz;
          const ex = x - px, ez = z - pz, d = Math.hypot(ex, ez);
          if (d < r && d > 1e-6) { const k = (r - d) / d; x += ex * k; z += ez * k; moved = true; }
        } else if (it.t === 'c') {
          const ex = x - it.x, ez = z - it.z, d = Math.hypot(ex, ez), m = r + it.r;
          if (d < m && d > 1e-6) { const k = (m - d) / d; x += ex * k; z += ez * k; moved = true; }
        } else if (it.t === 'p') {
          const b = it.poly.box;
          if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && Collision.inside(it.poly.pts, x, z)) {
            // deep inside: push to nearest edge
            let best = null; const P = it.poly.pts;
            for (let i = 0; i < P.length; i++) {
              const a = P[i], c = P[(i + 1) % P.length]; const dx = c[0] - a[0], dz = c[1] - a[1], L = dx * dx + dz * dz;
              let t = L ? ((x - a[0]) * dx + (z - a[1]) * dz) / L : 0; t = Math.max(0, Math.min(1, t));
              const px = a[0] + t * dx, pz = a[1] + t * dz, d = Math.hypot(x - px, z - pz);
              if (!best || d < best[0]) best = [d, px, pz];
            }
            const ex = best[1] - x, ez = best[2] - z, d = Math.hypot(ex, ez) || 1;
            x = best[1] + (ex / d) * r * 1.05; z = best[2] + (ez / d) * r * 1.05; moved = true;
          }
        }
      }
      if (!moved) break;
    }
    return [x, z];
  }

  // Is the straight line from a to b blocked by a building? (used for camera)
  blocked(ax, az, bx, bz) {
    const r = Math.hypot(bx - ax, bz - az);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2;
    for (const it of this._near(cx, cz, r / 2 + 1)) {
      if (it.t !== 's' || !it.poly) continue;
      if (segX(ax, az, bx, bz, it.ax, it.az, it.bx, it.bz)) return true;
    }
    return false;
  }

  // distance along a->b before first building hit (0..1), 1 if clear
  firstHit(ax, az, bx, bz, minY = 0) {
    const r = Math.hypot(bx - ax, bz - az);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2;
    let best = 1;
    for (const it of this._near(cx, cz, r / 2 + 1)) {
      if (it.t !== 's' || !it.poly || minY > it.poly.height) continue;
      const t = segT(ax, az, bx, bz, it.ax, it.az, it.bx, it.bz);
      if (t !== null && t < best) best = t;
    }
    return best;
  }
}

function segT(ax, az, bx, bz, cx, cz, dx, dz) {
  const rX = bx - ax, rZ = bz - az, sX = dx - cx, sZ = dz - cz;
  const den = rX * sZ - rZ * sX; if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sZ - (cz - az) * sX) / den, u = ((cx - ax) * rZ - (cz - az) * rX) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}
function segX(...a) { return segT(...a) !== null; }
