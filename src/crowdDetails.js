// The campus extras share a compact rig. Build small accessories once per
// source mesh, using the same packed attributes and skeleton as its clothes.
import * as T from 'three';

const cache = new WeakMap();
const sphere = new T.SphereGeometry(1, 8, 5);
const point = new T.Vector3();
export const studentHeadScale = .54;

export function details(parts) {
  const p = parts.find(o => o.material.name === 'Skin');
  if (!p) return [];
  if (cache.has(p.geometry)) return cache.get(p.geometry);
  const out = [], bones = p.skeleton.bones;
  const inverse = p.matrixWorld.clone().invert();
  const size = bones.find(b => b.name === 'Head')?.getWorldPosition(point).y / 1.147;
  if (!size) return [];
  function oval(joint, x, y, z, rx, ry, rz, color) {
    const index = bones.findIndex(b => b.name === joint);
    if (index < 0) return;
    const origin = bones[index].getWorldPosition(new T.Vector3());
    const scale = size / (joint === 'Head' ? studentHeadScale : 1);
    const geo = sphere.clone().scale(rx * scale, ry * scale, rz * scale);
    geo.translate(origin.x + x * scale, origin.y + y * scale, origin.z + z * scale);
    const a = geo.attributes, n = a.position.count;
    const g = new T.BufferGeometry(), col = new T.Color(color);
    for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) {
      const ref = p.geometry.attributes[name];
      g.setAttribute(name, new T.BufferAttribute(new ref.array.constructor(n * ref.itemSize), ref.itemSize, ref.normalized));
      g.attributes[name].gpuType = ref.gpuType;
    }
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < n; i++) {
      point.fromBufferAttribute(a.position, i).applyMatrix4(inverse);
      g.attributes.position.setXYZ(i, point.x, Math.max(0, point.y), point.z);
      point.fromBufferAttribute(a.normal, i).transformDirection(inverse);
      g.attributes.normal.setXYZ(i, point.x, point.y, point.z);
      g.attributes.skinIndex.setX(i, index);
      g.attributes.skinWeight.setX(i, 1);
      g.attributes.color.setXYZ(i, col.r, col.g, col.b);
    }
    g.setIndex(geo.index);
    out.push(g);
  }
  for (const foot of ['FootL', 'FootR']) {
    oval(foot, 0, .039, .044, .078, .05, .126, '#28232a');
    oval(foot, 0, -.009, .045, .079, .012, .128, '#938879');
  }
  if (parts.some(o => o.material.name === 'Face')) {
    oval('Head', 0, .057, .141, .034, .005, .006, '#562e24');
  }
  cache.set(p.geometry, out);
  return out;
}
