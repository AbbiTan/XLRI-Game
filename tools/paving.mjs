// Build the surface from the survey in millimetres. Offset each carriageway,
// merge the junctions, then inset to give the inside kerbs a turning radius.
// This runs during bundling so no polygon library is shipped to the browser.
import C from 'clipper-lib';
import { readFileSync, writeFileSync } from 'node:fs';

const campus = JSON.parse(readFileSync('src/data/campus.json'));
const scale = 1000;
const pt = ([x, z]) => ({ X: Math.round(x * scale), Y: Math.round(z * scale) });
const xz = ({ X, Y }) => [X / scale, Y / scale];
const line = r => r.pts.map(([e, n]) => [e, -n]);
function offset(paths, metres, closed) {
  const op = new C.ClipperOffset(2, 0.012 * scale);
  op.AddPaths(paths, C.JoinType.jtRound, closed ? C.EndType.etClosedPolygon : C.EndType.etOpenRound);
  const out = [];
  op.Execute(out, Math.round(metres * scale));
  return out;
}
function combine(paths, cut = []) {
  const op = new C.Clipper();
  op.AddPaths(paths, C.PolyType.ptSubject, true);
  op.AddPaths(cut, C.PolyType.ptClip, true);
  const tree = new C.PolyTree(), fill = C.PolyFillType.pftNonZero;
  op.Execute(cut.length ? C.ClipType.ctDifference : C.ClipType.ctUnion, tree, fill, fill);
  return tree;
}
function polygons(tree) {
  const result = [];
  for (let node = tree.GetFirst(); node; node = node.GetNext()) {
    if (!node.IsHole()) result.push([node, ...node.Childs()].map(r => r.Contour().map(xz)));
  }
  return result;
}

// Ease individual bends, preserving through junctions and all branch endpoints.
const ends = campus.roads.flatMap(r => [line(r)[0], line(r).at(-1)]);
function bends(r) {
  const pts = line(r);
  return pts.flatMap(([x, z], i) => {
    const keep = [[x, z]];
    if (!i || i === pts.length - 1 || ends.some(([a, b]) => Math.hypot(x-a, z-b) < 1.5)) return keep;
    const unit = ([a, b]) => {
      const d = Math.hypot(a-x, b-z);
      return [(a-x)/d, (b-z)/d, d];
    };
    const [ax, az, a] = unit(pts[i-1]), [bx, bz, b] = unit(pts[i+1]);
    if (ax*bx + az*bz < -0.97) return keep;
    const d = Math.min(0.4*a, 0.4*b, 1.35*r.w);
    return Array.from({ length: 11 }, (_, j) => {
      const t = j/10, u = d*(1-t)**2, v = d*t*t;
      return xz(pt([x+u*ax+v*bx, z+u*az+v*bz]));
    });
  });
}
const lines = campus.roads.map(bends);
const radius = 2.15;
const wide = combine(campus.roads.flatMap((r, i) => offset([lines[i].map(pt)], r.w/2 + radius)));
const asphalt = offset(C.Clipper.PolyTreeToPaths(wide), -radius, true);
const roads = polygons(combine(asphalt));
const paths = polygons(combine(campus.paths.flatMap(r => offset([line(r).map(pt)], r.w/2)), asphalt));
writeFileSync('src/data/paving.json', JSON.stringify({ lines, roads, paths }) + '\n');
