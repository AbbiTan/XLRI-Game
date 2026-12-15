// Grass blades around the player, generated entirely on the GPU (after SimonDev's Quick_Grass):
//  - blades sit on a lattice that wraps around the camera: no per-blade CPU work, ever
//  - a top-down mask (painted from the campus map) says where grass grows: not on roads,
//    paths, courts, beds or under buildings; maintained lawns are shorter than rough ground
//  - each blade takes its root colour from the same ground texture underneath, so blades
//    melt into the terrain; tips are lighter and glow when the sun is behind them
//  - travelling gusts bend the field; two rings: dense near blades, sparse wide clumps further out
import * as THREE from 'three';
import * as TX from './textures.js';
import paving from './data/paving.json';
import { treeUniforms } from './trees.js';

const X0 = -460, Z0 = -680, MW = 920, MH = 1360, RES = 0.5; // mask covers the whole map at 0.5 m

function buildMask(world) {
  const c = document.createElement('canvas'); c.width = MW / RES; c.height = MH / RES;
  const g = c.getContext('2d');
  const P = (x, z) => [(x - X0) / RES, (z - Z0) / RES];
  const poly = (xz) => { g.beginPath(); xz.forEach(([x, z], i) => { const [u, v] = P(x, z); if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.closePath(); };
  const line = (xz, w) => { g.lineWidth = w / RES; g.lineJoin = g.lineCap = 'round'; g.beginPath(); xz.forEach(([x, z], i) => { const [u, v] = P(x, z); if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.stroke(); };
  g.fillStyle = 'rgb(255,0,0)'; g.fillRect(0, 0, c.width, c.height);            // R: grass may grow; G=0: rough ground
  g.fillStyle = 'rgb(255,255,0)';                                                // maintained lawns
  for (const a of world.areaPolys) if (!a.court) { poly(a.xz); g.fill(); }
  g.fillRect(...P(18.5, 176), 28 / RES, 14 / RES); // library lawn
  g.fillStyle = g.strokeStyle = 'rgb(0,0,0)';                                    // no grass here
  for (const a of world.areaPolys) if (a.court) { poly(a.xz); g.fill(); }
  // Clear even the flared corners outside the centreline stroke.
  for (const rings of paving.roads) {
    g.beginPath();
    for (const ring of rings) {
      ring.forEach(([x, z], i) => i ? g.lineTo(...P(x,z)) : g.moveTo(...P(x,z)));
      g.closePath();
    }
    g.fill('evenodd');
  }
  for (const footprint of world.paved || []) { poly(footprint); g.fill(); }
  for (const r of world.roadLines) line(r.xz, r.w + (r.kind === 'road' ? 0.9 : 0.4));
  for (const b of world.buildings) { poly(b.xz); g.fill(); g.lineWidth = 0.6 / RES; g.stroke(); }
  if (world.boundary) { line([...world.boundary, world.boundary[0]], 0.9); }
  if (world.canteenPad) {
    const [x, z, width, length] = world.canteenPad;
    g.fillRect(...P(x, z), width / RES, length / RES);
  }
  for (const b of world.flora?.beds || []) {
    const ca = Math.cos(b.rot), sa = Math.sin(b.rot), hx = b.len / 2 + 0.15, hz = b.wid / 2 + 0.15;
    poly([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [b.x + u * ca + v * sa, b.z - u * sa + v * ca]));
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter;
  return t;
}

function bladeGeometry(segs) {
  const pos = [], idx = [];
  for (let i = 0; i < segs; i++) { const t = i / segs; pos.push(-1, t, 0, 1, t, 0); }
  pos.push(0, 1, 0);
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    if (i < segs - 1) idx.push(a, b, c, c, b, d); else idx.push(a, b, c);
  }
  return { pos, idx };
}

const NORMAL_BEGIN = THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''); // blades are lit like the ground on both sides

export class Grass {
  constructor(scene, world, quality) {
    this.q = quality; this.world = world; this.layers = [];
    if (!quality.grass) return;
    this.mask = buildMask(world);
    const ground = TX.photo('Grass004_Color'), macro = TX.macroNoise();
    this.uniforms = {
      uCam: { value: new THREE.Vector3() }, uPlayer: { value: new THREE.Vector3(1e5, 0, 1e5) }, uMask: { value: this.mask }, uMaskXf: { value: new THREE.Vector4(X0, Z0, 1 / MW, 1 / MH) },
      // the ground blend map: no blades on worn soil, sparse ones through leaf litter
      uSplat: { value: world.splat?.tex || new THREE.DataTexture(new Uint8Array(4), 1, 1) }, uSplatBox: { value: world.splat?.box || new THREE.Vector4(0, 0, 1, 1) },
      uGround: { value: ground }, uMacro: { value: macro }, uTime: treeUniforms.uTime, uSunDirV: treeUniforms.uSunDirV, uTransCol: treeUniforms.uTransCol,
    };
    const G = quality.grass;
    this.add(scene, { outer: G.near, density: G.nearDensity, segs: 3, h: 0.12, w: 0.011, inner: 0, bend: 1 });
    this.add(scene, { outer: G.far, density: G.farDensity, segs: 1, h: 0.13, w: 0.03, inner: G.near * 0.82, bend: 0.8 });
  }

  add(scene, o) {
    const S = o.outer * 2, n = Math.round(S * S * o.density), side = Math.ceil(Math.sqrt(n)), cell = S / side;
    const off = new Float32Array(side * side * 2); let k = 0, seed = 12345;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) { off[k++] = (i + rnd()) * cell; off[k++] = (j + rnd()) * cell; } // jittered grid
    const { pos, idx } = bladeGeometry(o.segs);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map(() => 0), 3));
    geo.setIndex(idx);
    geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2));
    geo.instanceCount = side * side;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
    const U = { ...this.uniforms, uS: { value: S }, uInner: { value: o.inner }, uOuter: { value: o.outer }, uH: { value: o.h }, uW: { value: o.w }, uBend: { value: o.bend } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aOff;
        uniform vec3 uCam, uPlayer; uniform float uS, uTime, uInner, uOuter, uH, uW, uBend;
        uniform sampler2D uMask, uSplat; uniform vec4 uMaskXf, uSplatBox;
        varying float vT; varying vec2 vRoot; varying float vLawn; varying float vVar;
        float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <beginnormal_vertex>', `
        vec2 wp = aOff + uS * floor((uCam.xz - aOff) / uS + 0.5);   // nearest copy of this blade to the camera
        float r1 = gh(wp), r2 = gh(wp + 17.3), r3 = gh(wp - 9.1);
        float dist = length(wp - uCam.xz);
        float fade = (1.0 - smoothstep(uOuter * 0.72, uOuter, dist)) * smoothstep(uInner, uInner + 3.0, dist);
        vec4 mk = texture2D(uMask, (wp - uMaskXf.xy) * uMaskXf.zw);
        float clump = gn(wp * 0.35) * 0.7 + gn(wp * 1.9) * 0.3;
        float h = uH * mix(1.9, 1.0, mk.g) * (0.55 + 0.6 * r1) * (0.55 + 0.9 * clump) * fade * smoothstep(0.35, 0.65, mk.r);
        vec4 sp = texture2D(uSplat, (wp - uSplatBox.xy) * uSplatBox.zw);
        h *= (1.0 - smoothstep(0.3, 0.6, sp.r + (r2 - 0.5) * 0.3)) * (1.0 - 0.8 * smoothstep(0.35, 0.75, sp.b + (r3 - 0.5) * 0.4));
        float t = position.y;
        float yaw = r2 * 6.2832;
        vec2 dir = vec2(cos(yaw), sin(yaw)), fwd = vec2(-dir.y, dir.x);
        float gust = gn(wp * 0.07 + vec2(uTime * 0.31, uTime * 0.11));
        float wind = (sin(uTime * 2.3 + wp.x * 0.37 + wp.y * 0.21) * 0.18 + gust * gust * 1.1) * uBend;
        float lean = (r3 - 0.35) * 0.55;
        vec2 bendDir = normalize(fwd * lean + vec2(0.8, 0.35) * wind + 1e-4);
        float bendAmt = abs(lean) + wind;
        // trampled around the player's feet: shorter and pushed outward, so shoes stay visible
        vec2 away = wp - uPlayer.xz; float pd = length(away);
        float press = 1.0 - smoothstep(0.22, 0.75, pd);
        h *= 1.0 - 0.7 * press;
        bendDir = normalize(mix(bendDir, away / (pd + 1e-3), press));
        bendAmt = mix(bendAmt, 1.3, press);
        vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) * 0.8 + vec3(fwd.x, 0.0, fwd.y) * 0.25 + vec3(dir.x, 0.0, dir.y) * position.x * 0.45);
        vT = t; vRoot = wp; vLawn = mk.g; vVar = r1;`)
        .replace('#include <begin_vertex>', `
        float wdt = uW * (0.7 + 0.6 * r3) * (1.0 - pow(t, 1.6));
        vec3 transformed = vec3(wp.x, 0.0, wp.y);
        transformed.xz += dir * position.x * wdt;
        transformed.xz += bendDir * bendAmt * t * t * h * 0.8;
        transformed.y = t * h * (1.0 - 0.3 * bendAmt * bendAmt * t);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uGround, uMacro; uniform vec3 uSunDirV, uTransCol;
        varying float vT; varying vec2 vRoot; varying float vLawn; varying float vVar;`)
        .replace('#include <color_fragment>', `
        { // the ground's own colour at the root (same texture, tint and macro variation as the terrain)
          float sc = mix(1.0 / 3.2, 1.0 / 2.6, vLawn);
          vec3 base = texture2D(uGround, vRoot * sc).rgb * mix(vec3(1.0, 1.06, 0.6), vec3(1.05, 1.12, 0.6), vLawn);
          float f1 = mix(0.028, 0.05, vLawn), amt = mix(0.55, 0.4, vLawn);
          float mN = texture2D(uMacro, vRoot * f1).r * 0.6 + texture2D(uMacro, vRoot * f1 * 0.23).r * 0.4;
          base *= mix(1.0, 0.55 + mN * 0.9, amt);
          vec3 tip = base * vec3(1.25, 1.22, 1.0) + vec3(0.03, 0.03, 0.0);
          diffuseColor.rgb = mix(base * 0.62, tip, smoothstep(0.0, 1.0, vT)) * (0.9 + 0.2 * vVar);
        }`)
        .replace('#include <normal_fragment_begin>', NORMAL_BEGIN)
        .replace('#include <opaque_fragment>', `
        outgoingLight += diffuseColor.rgb * uTransCol * pow(max(dot(-normalize(vViewPosition), uSunDirV), 0.0), 4.0) * 0.6 * vT;
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'grass' + o.segs;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'grass';
    scene.add(mesh); this.layers.push(mesh);
  }

  // centre the field a little ahead of the camera: blades behind it would be wasted
  update(camera, playerPos) {
    if (!this.uniforms) return;
    if (playerPos) this.uniforms.uPlayer.value.copy(playerPos);
    const f = this._f || (this._f = new THREE.Vector3());
    camera.getWorldDirection(f); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
    this.uniforms.uCam.value.copy(camera.position).addScaledVector(f, this.q.grass.near * 0.45);
  }
}
