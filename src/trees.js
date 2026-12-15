// Real trees: branching trunks and leaf-card canopies grown with the EZ-Tree generator
// (MIT, vendored in src/vendor/ez-tree), then made game-ready here:
//  - normalised to unit height so one geometry serves every tree of that variant
//  - canopy normals "spherized" so the crown shades like one soft volume (painted look)
//  - canopy depth baked into vertex colour (inner leaves darker = cheap self-occlusion)
//  - sunlight shining through leaves when you look towards the sun (translucency)
//  - wind sway on GPU, alpha-tested leaf shadows -> dappled light on the ground
//  - three levels of detail, re-assigned by distance a few times a second
import * as THREE from 'three';
import { Tree } from './vendor/ez-tree/tree.js';
import { loadPreset } from './vendor/ez-tree/presets/index.js';

const TEX = 'assets/trees/';
const loader = new THREE.TextureLoader();
const texCache = new Map();
const pending = [];
function tex(file, srgb = true, repeat = null) {
  const key = file + (repeat ? repeat.join(',') : '');
  if (texCache.has(key)) return texCache.get(key);
  let t;
  pending.push(new Promise((res) => { t = loader.load(TEX + file, () => res(), undefined, () => { console.warn('tree texture failed', file); res(); }); }));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  texCache.set(key, t); return t;
}

// campus species: neem-like (pinnate leaves, spreading), mango-like (dense, round),
// eucalyptus-like (tall, pale bark, light crown)
const SPECIES = {
  neem: {
    preset: 'Ash Large', leaf: 'ash_color.png', bark: 'oak', leafTint: 0xc8d6a0, barkTint: 0x9d9284,
    o: { branch: { angle: { 1: 52, 2: 42, 3: 48 }, start: { 1: 0.3 }, force: { strength: -0.018 } }, leaves: { count: 14, size: 7.2, sizeVariance: 0.45, angle: 34 } },
  },
  mango: {
    preset: 'Oak Large', leaf: 'oak_color.png', bark: 'oak', leafTint: 0xa9bf86, barkTint: 0x8a7f72,
    o: { branch: { angle: { 1: 58 } }, leaves: { count: 14, size: 7.0, sizeVariance: 0.45 } },
  },
  euca: {
    preset: 'Aspen Large', leaf: 'aspen_color.png', bark: 'birch', leafTint: 0xc4d3a0, barkTint: 0xd9d2c4,
    o: { leaves: { count: 22, size: 5.0, tint: 0xffffff } },
  },
};
const VARIANTS = 3;

function merge(dst, src) {
  for (const k in src) {
    if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
    else dst[k] = src[k];
  }
  return dst;
}

function grow(sp, seed, lod) {
  const json = merge(loadPreset(sp.preset), sp.o);
  json.seed = seed; json.bark.textured = false; json.leaves.billboard = 'double';
  if (lod === 2) { // far: drop the finest twigs, fewer and bigger leaf cards
    json.branch.levels = Math.max(1, json.branch.levels - 1);
    for (const k in json.branch.segments) json.branch.segments[k] = Math.max(3, Math.round(json.branch.segments[k] * 0.5));
    for (const k in json.branch.sections) json.branch.sections[k] = Math.max(2, Math.round(json.branch.sections[k] * 0.5));
    json.leaves.count = Math.max(4, Math.round(json.leaves.count * 0.9)); json.leaves.size *= 2.6;
  }
  const t = new Tree(); t.loadFromJson(json);
  return { branches: t.branchesMesh.geometry, leaves: t.leavesMesh.geometry };
}

// keep every k-th leaf (8 vertices = two crossed cards) and enlarge it around its base
function thinLeaves(g, k, grow) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array;
  const per = 8, n = P.length / 3 / per;
  const p = [], nn = [], uv = [], idx = [];
  for (let l = 0; l < n; l += k) {
    const b = l * per; let cx = 0, cy = 0, cz = 0;
    for (let v = 0; v < per; v++) { cx += P[(b + v) * 3]; cy += P[(b + v) * 3 + 1]; cz += P[(b + v) * 3 + 2]; }
    cx /= per; cy /= per; cz /= per;
    const base = p.length / 3;
    for (let v = 0; v < per; v++) {
      const i = (b + v) * 3;
      p.push(cx + (P[i] - cx) * grow, cy + (P[i + 1] - cy) * grow, cz + (P[i + 2] - cz) * grow);
      nn.push(N[i], N[i + 1], N[i + 2]); uv.push(U[(b + v) * 2], U[(b + v) * 2 + 1]);
    }
    for (const q of [0, 4]) idx.push(base + q, base + q + 1, base + q + 2, base + q, base + q + 2, base + q + 3);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  o.setIndex(idx); return o;
}

// unit height, spherized normals, baked canopy occlusion + slight per-cluster colour noise
function finish(geo, s, leaves, crown) {
  geo.scale(s, s, s);
  if (!leaves) { geo.computeBoundingSphere(); return geo; }
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, n = P.length / 3;
  const { c, r } = crown;
  const col = new Float32Array(n * 3);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let tint = 1;
  for (let i = 0; i < n; i++) {
    if (i % 8 === 0) tint = 0.88 + rnd() * 0.24;
    const dx = (P[i * 3] - c.x) / r.x, dy = (P[i * 3 + 1] - c.y) / r.y, dz = (P[i * 3 + 2] - c.z) / r.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    // 85% sphere normal, 15% card normal (keeps a little leafy sparkle)
    let nx = (dx / d) * 0.85 + N[i * 3] * 0.15, ny = (dy / d) * 0.85 + N[i * 3 + 1] * 0.15 + 0.15, nz = (dz / d) * 0.85 + N[i * 3 + 2] * 0.15;
    const L = Math.hypot(nx, ny, nz) || 1; N[i * 3] = nx / L; N[i * 3 + 1] = ny / L; N[i * 3 + 2] = nz / L;
    const outer = THREE.MathUtils.smoothstep(d, 0.15, 1.0);
    const up = THREE.MathUtils.clamp(0.5 + dy * 0.5, 0, 1);
    const ao = (0.42 + 0.58 * outer) * (0.78 + 0.22 * up) * tint;
    col[i * 3] = ao; col[i * 3 + 1] = ao; col[i * 3 + 2] = ao * (0.96 + 0.08 * up);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

function crownOf(g) {
  const P = g.attributes.position.array, n = P.length / 3;
  const mn = new THREE.Vector3(Infinity, Infinity, Infinity), mx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < n; i++) { mn.x = Math.min(mn.x, P[i * 3]); mn.y = Math.min(mn.y, P[i * 3 + 1]); mn.z = Math.min(mn.z, P[i * 3 + 2]); mx.x = Math.max(mx.x, P[i * 3]); mx.y = Math.max(mx.y, P[i * 3 + 1]); mx.z = Math.max(mx.z, P[i * 3 + 2]); }
  const c = mn.clone().add(mx).multiplyScalar(0.5), r = mx.clone().sub(mn).multiplyScalar(0.5);
  return { c, r, mn, mx };
}

// shared GPU code: wind sway (in unit-height space, so tall trees bend more at the top)
const WIND = /* glsl */`
  #ifdef USE_INSTANCING
    vec2 ip = instanceMatrix[3].xz;
  #else
    vec2 ip = vec2(0.0);
  #endif
  float hh = max(transformed.y, 0.0); hh *= hh;
  float ph = dot(ip, vec2(0.071, 0.113));
  float sw = sin(uTime * 0.8 + ph) * 0.010 + sin(uTime * 1.9 + ph * 1.7 + transformed.x * 4.0) * 0.004;
  transformed.x += sw * hh; transformed.z += sw * 0.6 * hh;
  #ifdef LEAF_FLUTTER
    transformed += normal * sin(uTime * 6.0 + ph + transformed.y * 37.0) * 0.0025;
  #endif
`;
export const treeUniforms = { uTime: { value: 0 }, uSunDirV: { value: new THREE.Vector3(0, 1, 0) }, uTransCol: { value: new THREE.Color(0xffc37a).multiplyScalar(1.1) } };

// near: leaves and bark close to the camera dissolve (screen-door dither, gone inside 1.2 m, solid past 3.5 m), so a
// camera pushed into a canopy or behind a trunk still sees her. Colour materials only: the shadow pass keeps them whole.
const NEAR_FADE = `
  { float camD = length(vViewPosition), fk = clamp((camD - 1.2) / 2.3, 0.0, 1.0);
    float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (fk < 1.0 && dz > fk) discard; }`;
export function windify(mat, flutter, translucent, near = false) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, treeUniforms);
    sh.vertexShader = 'uniform float uTime;\n' + (flutter ? '#define LEAF_FLUTTER\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WIND);
    if (near) sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + NEAR_FADE);
    if (translucent) {
      sh.fragmentShader = 'uniform vec3 uSunDirV;\nuniform vec3 uTransCol;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
        { // light through the leaves when looking towards the sun
          float bl = pow(max(dot(-normalize(vViewPosition), uSunDirV), 0.0), 3.0);
          outgoingLight += diffuseColor.rgb * uTransCol * bl * 0.9;
        }
        #include <opaque_fragment>`);
    }
  };
  mat.customProgramCacheKey = () => 'tree' + (flutter ? 'f' : '') + (translucent ? 't' : '') + (near ? 'n' : '');
  return mat;
}

export class Forest {
  constructor(scene, quality) {
    this.scene = scene; this.q = quality;
    this.group = new THREE.Group(); scene.add(this.group);
    this.trees = []; this.kinds = []; this.last = new THREE.Vector3(1e9, 0, 0); this.acc = 0;
    this._pm = new THREE.Matrix4(); this._fr = new THREE.Frustum(); this._sp = new THREE.Sphere();
    // distances where detail drops (metres)
    this.d0 = quality.treeNear ?? 45; this.d1 = quality.treeMid ?? 130; this.d2 = quality.treeFar ?? 210;
  }

  // build geometry + materials for every species/variant/LOD
  prepare() {
    for (const [name, sp] of Object.entries(SPECIES)) {
      const leafMap = tex(sp.leaf);
      const barkMap = tex(`${sp.bark}_color_1k.jpg`, true, [1, 4]), barkN = tex(`${sp.bark}_normal_1k.jpg`, false, [1, 4]);
      const mLeaf = windify(new THREE.MeshStandardMaterial({ map: leafMap, color: sp.leafTint, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, alphaToCoverage: true }), true, true, true);
      const mBark = windify(new THREE.MeshStandardMaterial({ map: barkMap, normalMap: barkN, color: sp.barkTint, roughness: 1 }), false, false, true);
      const dLeaf = windify(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: 0.5, side: THREE.DoubleSide }), false, false);
      const dBark = windify(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false, false);
      for (let v = 0; v < VARIANTS; v++) {
        const seed = 1000 + v * 7919 + name.length * 131;
        const hi = grow(sp, seed, 0), far = grow(sp, seed, 2);
        const cr = crownOf(hi.leaves);
        const top = Math.max(cr.mx.y, hi.branches.boundingSphere ? 0 : 0);
        const s = 1 / top;
        const crownN = { c: cr.c.clone().multiplyScalar(s), r: cr.r.clone().multiplyScalar(s) };
        const mid = thinLeaves(hi.leaves, 3, 1.45);
        const lods = [
          { b: finish(hi.branches, s, false), l: finish(hi.leaves, s, true, crownN) },
          { b: null, l: finish(mid, s, true, crownN) }, // twigs are invisible at this range: reuse the far branches
          { b: finish(far.branches, s, false), l: finish(far.leaves, s, true, crownN) },
        ];
        lods[1].b = lods[2].b;
        const kind = { name, v, width: Math.max(crownN.r.x, crownN.r.z), lods: [], members: [] };
        lods.forEach((L, li) => {
          const ib = new THREE.InstancedMesh(L.b, mBark, 1), il = new THREE.InstancedMesh(L.l, mLeaf, 1);
          for (const m of [ib, il]) { m.frustumCulled = false; m.count = 0; m.castShadow = li === 1; m.receiveShadow = true; }
          ib.customDepthMaterial = dBark; il.customDepthMaterial = dLeaf;
          this.group.add(ib, il);
          kind.lods.push({ ib, il, tris: (L.b.index.count + L.l.index.count) / 3 });
        });
        // near trees cast their shadow with the lighter LOD1 mesh: same instances, drawn only
        // by the shadow camera (layer 1), so the full-detail canopy isn't rendered twice
        const pb = new THREE.InstancedMesh(lods[1].b, mBark, 1), pl = new THREE.InstancedMesh(lods[1].l, mLeaf, 1);
        for (const m of [pb, pl]) { m.frustumCulled = false; m.count = 0; m.castShadow = true; m.layers.set(1); }
        pb.customDepthMaterial = dBark; pl.customDepthMaterial = dLeaf;
        this.group.add(pb, pl); kind.proxy = { pb, pl };
        this.kinds.push(kind);
      }
    }
  }

  // textures must be loaded before the impostor bake
  async ready() { await Promise.all(pending); }

  // distant trees: render each variant once into an atlas, then draw camera-facing cards
  bakeImpostors(renderer) {
    const N = this.kinds.length, cols = Math.ceil(Math.sqrt(N)), cell = this.q.aa ? 256 : 128;
    const rt = new THREE.WebGLRenderTarget(cols * cell, cols * cell, { samples: Math.min(4, this.q.msaa ?? 4) });
    rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xdfe6ee, 0x5d5140, 1.1));
    const dl = new THREE.DirectionalLight(0xffdcb4, 2.4); dl.position.set(-0.5, 0.7, 1); sc.add(dl);
    const cam = new THREE.OrthographicCamera(-0.5, 0.5, 1.02, 0, 0.01, 10);
    const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
    const prevSM = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
    this.kinds.forEach((k, i) => {
      const L = k.lods[2], w = Math.min(1.4, k.width * 2.1);
      const b = new THREE.Mesh(L.ib.geometry, L.ib.material), l = new THREE.Mesh(L.il.geometry, L.il.material);
      sc.add(b, l);
      cam.left = -w / 2; cam.right = w / 2; cam.position.set(0, 0, 5); cam.updateProjectionMatrix();
      const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
      rt.viewport.set(x, y, cell, cell); rt.scissor.set(x, y, cell, cell); rt.scissorTest = true;
      // The whole atlas is allocated above. Generate its mip chain only once,
      // after the last cell has been drawn, instead of after every tree.
      rt.texture.generateMipmaps = i === N - 1;
      renderer.setRenderTarget(rt); renderer.render(sc, cam);
      sc.remove(b, l);
      k.imp = { w, u: x / (cols * cell), v: y / (cols * cell), s: cell / (cols * cell) };
    });
    rt.scissorTest = false; rt.viewport.set(0, 0, cols * cell, cols * cell);
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevA); renderer.shadowMap.enabled = prevSM;
    this.impRT = rt;
    for (const k of this.kinds) {
      const m = new THREE.MeshBasicMaterial({ map: rt.texture, alphaTest: 0.45, side: THREE.DoubleSide });
      const cellU = new THREE.Vector3(k.imp.u, k.imp.v, k.imp.s);
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uCell = { value: cellU };
        sh.vertexShader = 'uniform vec3 uCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = uv * uCell.z + uCell.xy;').replace('#include <project_vertex>', `
          vec3 ic = instanceMatrix[3].xyz;
          float sxI = length(instanceMatrix[0].xyz), syI = length(instanceMatrix[1].xyz);
          vec3 toC = cameraPosition - ic; toC.y = 0.0; toC = normalize(toC + vec3(1e-4, 0.0, 0.0));
          vec3 rightI = vec3(toC.z, 0.0, -toC.x);
          vec3 wp = ic + rightI * position.x * sxI + vec3(0.0, position.y * syI, 0.0);
          vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mvPosition;`);
      };
      const g = new THREE.PlaneGeometry(k.imp.w, 1.02); g.translate(0, 0.51, 0);
      const im = new THREE.InstancedMesh(g, m, Math.max(1, k.members.length));
      im.frustumCulled = false; im.count = 0;
      this.group.add(im); k.impMesh = im; this.sizeImpostor(k);
    }
    this.last.set(1e9, 0, 0);
  }

  // list of [x, z, height, canopyRadius, species]
  plant(list) {
    const o = new THREE.Object3D(), col = new THREE.Color();
    const bySp = {};
    for (const k of this.kinds) (bySp[k.name] ||= []).push(k);
    let i = 0;
    const qY = new THREE.Quaternion(), qL = new THREE.Quaternion(), ax = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    // optional lean (radians) towards (dx, dz): avenue trees reach over the road
    for (const [x, z, h, r, spName, lean = 0, dx = 0, dz = 0] of list) {
      const ks = bySp[spName] || bySp.neem; const kind = ks[(i++ * 2654435761 >>> 0) % ks.length];
      const want = r / h, has = kind.width;
      const sx = h * THREE.MathUtils.clamp(want / has, 0.8, 1.45);
      qY.setFromAxisAngle(Y, (i * 2.399) % (Math.PI * 2));
      if (lean) { qL.setFromAxisAngle(ax.set(dz, 0, -dx).normalize(), lean); qY.premultiply(qL); }
      o.position.set(x, -0.05, z); o.quaternion.copy(qY); o.scale.set(sx, h, sx); o.updateMatrix();
      col.setHSL(0, 0, 1).offsetHSL(((i * 0.618) % 1 - 0.5) * 0.04, 0, ((i * 0.381) % 1 - 0.5) * 0.12);
      const t = { x, z, m: o.matrix.toArray(), c: [col.r, col.g, col.b], kind };
      kind.members.push(t); this.trees.push(t);
    }
    for (const k of this.kinds) for (const L of k.lods) {
      const cap = Math.max(1, k.members.length);
      for (const m of [L.ib, L.il]) {
        m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count = 0;
      }
      L.il.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    }
    for (const k of this.kinds) {
      k.proxy.pb.instanceMatrix = k.lods[0].ib.instanceMatrix; k.proxy.pl.instanceMatrix = k.lods[0].il.instanceMatrix;
      if (k.impMesh) this.sizeImpostor(k);
    }
    this.last.set(1e9, 0, 0);
  }

  sizeImpostor(k) {
    const cap = Math.max(1, k.members.length), im = k.impMesh;
    im.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0;
  }

  // every frame: pick each tree's detail level by distance and drop trees outside the view
  // (a ring around the camera is always kept, so trees just off-screen still cast shadows into it)
  update(dt, t, camPos, camera, sunDir) {
    treeUniforms.uTime.value = t;
    if (camera) {
      camera.updateMatrixWorld();
      treeUniforms.uSunDirV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this._fr.setFromProjectionMatrix(this._pm);
    }
    const d0 = this.d0 * this.d0, d1 = this.d1 * this.d1, d2 = this.d2 * this.d2, keep = 42 * 42, fr = this._fr, sp = this._sp;
    this.tris = 0;
    for (const k of this.kinds) {
      for (const L of k.lods) { L.ib.count = 0; L.il.count = 0; }
      const im = k.impMesh; if (im) im.count = 0;
      for (const tr of k.members) {
        const dx = tr.x - camPos.x, dz = tr.z - camPos.z, dd = dx * dx + dz * dz;
        if (camera && dd > keep) { const h = tr.m[5]; sp.center.set(tr.x, h * 0.5, tr.z); sp.radius = h * 0.75 + 4; if (!fr.intersectsSphere(sp)) continue; }
        if (im && dd >= d2) { im.instanceMatrix.array.set(tr.m, im.count++ * 16); continue; }
        const L = k.lods[dd < d0 ? 0 : dd < d1 ? 1 : 2];
        const n = L.ib.count++; L.il.count++;
        L.ib.instanceMatrix.array.set(tr.m, n * 16); L.il.instanceMatrix.array.set(tr.m, n * 16);
        L.il.instanceColor.array.set(tr.c, n * 3);
        this.tris += L.tris;
      }
      for (const L of k.lods) {
        L.ib.visible = L.il.visible = L.il.count > 0;
        for (const a of [L.ib.instanceMatrix, L.il.instanceMatrix]) { a.clearUpdateRanges(); a.addUpdateRange(0, L.il.count * 16); a.needsUpdate = true; }
        L.il.instanceColor.clearUpdateRanges(); L.il.instanceColor.addUpdateRange(0, L.il.count * 3); L.il.instanceColor.needsUpdate = true;
      }
      k.proxy.pb.count = k.proxy.pl.count = k.lods[0].il.count; k.proxy.pb.visible = k.proxy.pl.visible = k.lods[0].il.count > 0;
      if (im) { im.visible = im.count > 0; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, im.count * 16); im.instanceMatrix.needsUpdate = true; }
    }
  }
}
