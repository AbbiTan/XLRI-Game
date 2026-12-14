// Static batching: merge every non-moving mesh that shares a material (and shadow flags)
// into one mesh per spatial cell. Hundreds of draw calls become a few dozen, in both the
// camera pass and the shadow pass, while frustum culling still works cell by cell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// cellFor(material): optional per-material cell size (e.g. one campus-wide mesh for small shared-material details)
export function batchStatic(root, { exclude = [], cell = 90, cellFor = null } = {}) {
  root.updateMatrixWorld(true);
  const skip = new Set(exclude), buckets = new Map(), inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), c = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.userData.dynamic || o.morphTargetInfluences) return;
    for (let p = o; p; p = p.parent) if (skip.has(p) || !p.visible) return;
    const g = o.geometry;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
    const sig = Object.entries(g.attributes).map(([k, a]) => `${k}${a.itemSize}${a.normalized ? 'n' : ''}${a.array.constructor.name}`).sort().join(',') + (g.index ? 'I' : 'N');
    if (!g.boundingSphere) g.computeBoundingSphere();
    c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const cs = cellFor?.(o.material) || cell;
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}|${sig}|${Math.floor(c.x / cs)},${Math.floor(c.z / cs)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  let before = 0, after = 0;
  for (const list of buckets.values()) {
    before += list.length;
    if (list.length < 2) { after++; continue; }
    const geos = list.map((o) => { const g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); g.groups.length = 0; return g; });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) { after += list.length; continue; }
    const o0 = list[0], m = new THREE.Mesh(merged, o0.material);
    m.castShadow = o0.castShadow; m.receiveShadow = o0.receiveShadow; m.renderOrder = o0.renderOrder; m.name = 'batched';
    merged.computeBoundingSphere(); merged.computeBoundingBox();
    root.add(m); after++;
    for (const o of list) o.parent.remove(o);
  }
  return { before, after };
}
