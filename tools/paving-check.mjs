// Run with node tools/paving-check.mjs after building. Check both the clipped
// rings and their Three.js triangulation (including the library lawn hole).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import C from 'clipper-lib';
import { ShapeUtils, Vector2 } from 'three';

const read = file => JSON.parse(fs.readFileSync(file));
const campus = read('src/data/campus.json');
const data = read('src/data/paving.json');
const ring = r => r.map(([x, z]) => ({ X: Math.round(x*1000), Y: Math.round(z*1000) }));
for (const surface of [data.roads, data.paths]) {
  for (const polygon of surface) {
    const rings = polygon.map(r => r.map(([x,z]) => new Vector2(x,z)));
    const flat = rings.flat(), tris = ShapeUtils.triangulateShape(rings[0], rings.slice(1));
    const area = rings.reduce((a,r) => a+ShapeUtils.area(r), 0);
    const sum = tris.reduce((a,t) => a+Math.abs(ShapeUtils.area(t.map(i => flat[i]))), 0);
    assert.ok(Math.abs(sum-area) < 0.01, 'triangulated area differs from the surface');
  }
}
const op = new C.Clipper(), overlap = [];
const roads = data.roads.flat().map(ring);
op.AddPaths(roads, C.PolyType.ptSubject, true);
op.AddPaths(data.paths.flat().map(ring), C.PolyType.ptClip, true);
op.Execute(C.ClipType.ctIntersection, overlap, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
assert.equal(overlap.length, 0, 'a paved path overlaps asphalt');
assert.equal(data.lines.length, campus.roads.length);
for (const [i,r] of campus.roads.entries()) {
  for (const [x,n] of r.pts) {
    const inside = roads.filter(row => C.Clipper.PointInPolygon({ X: x*1000, Y: -n*1000 }, row));
    assert.equal(inside.length % 2, 1, r.name + ' misses a survey point');
  }
  for (const k of [0,-1]) {
    const [x, n] = r.pts.at(k);
    assert.deepEqual(data.lines[i].at(k), [x,-n], r.name + ' endpoint moved');
  }
}
console.log('PASS  Survey points, endpoints, triangulation, and separation of asphalt and stone');
