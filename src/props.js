// Small props made with image-to-3D (Tripo), cleaned and resized in Blender, packed with gltfpack
// (assets/source/props -> assets/props). Each GLB is one mesh with origin at its base centre and its front
// facing +Z. Geometry is de-quantised to floats here so static batching can transform it freely.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const PROP_NAMES = ['cooler', 'kettle', 'board'];
// Tripo marks every material fully metallic (metalness 1, scaled by its map). Only the steel ones stay metal,
// and they keep a modest reflection of their own: the world's strong sky reflection for metals turned them white.
const LOOK = { cooler: { metal: 1, env: 0.35, tint: 0.7 }, kettle: { metal: 1, env: 0.45, tint: 0.9 }, board: { metal: 0, env: 0, tint: 0.9 } };

function floatGeometry(mesh) {
  const src = mesh.geometry, geo = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) {
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    geo.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) geo.setIndex(Array.from(src.index.array));
  mesh.updateWorldMatrix(true, false);
  geo.applyMatrix4(mesh.matrixWorld);   // gltfpack puts the de-quantising scale on the node
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

export async function loadProps() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), out = {};
  await Promise.all(PROP_NAMES.map(async (n) => {
    try {
      const g = await loader.loadAsync(`assets/props/${n}.glb`);
      let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
      const mat = mesh.material;
      const L = LOOK[n];
      mat.metalness = L.metal; if (!L.metal) mat.metalnessMap = null;
      mat.envMapIntensity = L.env; mat.userData.ownEnv = true; mat.color.multiplyScalar(L.tint);
      out[n] = { geo: floatGeometry(mesh), mat };
    } catch (e) { console.warn('prop not loaded', n, e); }
  }));
  return out;
}
