// Bakes the campus navmesh (assets/nav/campus.bin) for walking NPCs.
// The obstacles come from the running game itself (window.__XLRI__.collisionDump: buildings,
// boundary wall, hedges, trunks, lamps, bollards, parked cars), so the navmesh always matches
// what the player collides with. Student groups standing at fixed spots are baked in too.
// Usage: node tools/bake_nav.cjs [baseURL=http://localhost:8765/]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const base = process.argv[2] || 'http://localhost:8765/';

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto(`${base}?free=1&seed=7&q=low`);
  await p.waitForFunction(() => window.__XLRI__?.state().state === 'play', null, { timeout: 300000 });
  const dump = await p.evaluate(() => ({ ...__XLRI__.collisionDump(), boundary: GAME.world.data.boundary.map(([e, n]) => [e, -n]), groups: GAME.npcs.groups.filter((g) => g.kind !== 'sit').map((g) => [g.x, g.z]) }));
  await b.close();

  const { init, exportNavMesh, NavMeshQuery } = await import('recast-navigation');
  const { generateTiledNavMesh } = await import('recast-navigation/generators');
  await init();
  const pos = [], idx = [];
  const quad = (a, b, c, d) => { const o = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const prism = (pts, h) => { // closed vertical prism over a 2D outline (walls + top)
    for (let i = 0; i < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length]; quad([ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az]); quad([ax, h, az], [bx, h, bz], [bx, 0, bz], [ax, 0, az]); }
    const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    for (let i = 0; i < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length]; const o = pos.length / 3; pos.push(cx, h, cz, ax, h, az, bx, h, bz); idx.push(o, o + 1, o + 2, o, o + 2, o + 1); }
  };
  const circle = (x, z, r, h = 1.6) => prism(Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * Math.PI / 4) * r, z + Math.sin(i * Math.PI / 4) * r]), h);
  const seg = (ax, az, bx, bz, t = 0.12, h = 1.6) => { const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L * t, nz = (bx - ax) / L * t; prism([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], h); };
  // ground: the campus bounding box (outside the boundary wall is never reachable from inside)
  let mnx = 1e9, mnz = 1e9, mxx = -1e9, mxz = -1e9;
  for (const [x, z] of dump.boundary) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mnz = Math.min(mnz, z); mxz = Math.max(mxz, z); }
  quad([mnx - 5, 0, mnz - 5], [mnx - 5, 0, mxz + 5], [mxx + 5, 0, mxz + 5], [mxx + 5, 0, mnz - 5]);
  for (const pl of dump.polys) prism(pl.pts, pl.solid ? 4 : 1.6);
  for (const [ax, az, bx, bz] of dump.segs) seg(ax, az, bx, bz);
  for (const [x, z, r] of dump.circles) circle(x, z, Math.max(r, 0.2));
  for (const [x, z] of dump.groups) circle(x, z, 0.45);
  console.log(`obstacles: ${dump.polys.length} polygons, ${dump.segs.length} wall segments, ${dump.circles.length} posts/trunks, ${dump.groups.length} standing people; ${idx.length / 3} triangles`);

  const cs = 0.25, ch = 0.1;
  const cfg = { cs, ch, tileSize: 96, walkableHeight: Math.ceil(1.7 / ch), walkableClimb: Math.ceil(0.3 / ch), walkableRadius: Math.ceil(0.3 / cs),
    walkableSlopeAngle: 45, maxEdgeLen: 12 / cs, maxSimplificationError: 1.2, minRegionArea: 12, mergeRegionArea: 24, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1 };
  const t0 = Date.now();
  const r = generateTiledNavMesh(pos, idx, cfg);
  if (!r.success) throw new Error('navmesh failed: ' + r.error);
  const bin = exportNavMesh(r.navMesh);
  const out = path.join(__dirname, '../assets/nav/campus.bin'); fs.writeFileSync(out, bin);
  // sanity: gate -> LC2 forecourt
  const q = new NavMeshQuery(r.navMesh);
  const pth = q.computePath({ x: 22, y: 0, z: 300 }, { x: 10, y: 0, z: -288 });
  let L = 0; for (let i = 1; i < (pth.path || []).length; i++) L += Math.hypot(pth.path[i].x - pth.path[i - 1].x, pth.path[i].z - pth.path[i - 1].z);
  console.log(`baked in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out} (${(bin.length / 1024).toFixed(0)} KB); gate->LC2 path ${pth.success ? L.toFixed(0) + ' m' : 'FAILED'}`);
})().catch((e) => { console.error(e); process.exit(1); });
