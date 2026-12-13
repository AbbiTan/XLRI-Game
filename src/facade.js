// Building facades that read as real buildings:
//  1. a facade shader on the painted wall texture: windows are recessed (parallax), and behind
//     each pane there is a room (interior mapping: walls, floor, ceiling, furniture, curtains),
//     with a sky reflection that grows at grazing angles (Fresnel) and glossy glass that
//     catches the sun. At night a random share of rooms is lit.
//  2. real geometry where the sun can cast shadows: concrete sunshades (chajjas) over
//     windows, sills, vertical fins, split-AC units and drain pipes. Merged per area.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';

// window rectangle inside one bay (u) × one floor (v) of the facade texture
export const WIN_RECT = { band: [62 / 256, 1 - 178 / 256, 194 / 256, 1 - 58 / 256], wide: [22 / 256, 1 - 178 / 256, 234 / 256, 1 - 58 / 256] };
export const facadeUniforms = {
  uNight: { value: 0 },
  uSkyTop: { value: new THREE.Color(0.16, 0.26, 0.42) }, uSkyHor: { value: new THREE.Color(0.62, 0.66, 0.7) },
};

export function facadeShader(mat, { style = 'band', win = true, trim = '#888888', glass = '#2c3b45' } = {}) {
  const r = WIN_RECT[style === 'wide' ? 'wide' : 'band'];
  const U = { uWin: { value: new THREE.Vector4(...(win ? r : [0, 0, 0, 0])) }, uFrame: { value: new THREE.Color(trim).lerp(new THREE.Color(1, 1, 1), 0.1) }, uGlassT: { value: new THREE.Color(glass).lerp(new THREE.Color(1, 1, 1), 0.55) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, facadeUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aBF;\nvarying vec2 vBF;\nvarying vec3 vWPosF;\nvarying vec3 vNW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPosF = (modelMatrix * vec4(transformed, 1.0)).xyz; vNW = normalize(mat3(modelMatrix) * objectNormal); vBF = aBF;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec4 uWin; uniform vec3 uFrame, uGlassT, uSkyTop, uSkyHor; uniform float uNight;
      varying vec2 vBF; varying vec3 vWPosF; varying vec3 vNW;
      float fhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float isWin = 0.0, inRect = 0.0; vec3 glassEmit = vec3(0.0);
      {
        vec2 cellId = floor(vMapUv), f = fract(vMapUv);
        if (uWin.z > 0.0 && f.x > uWin.x && f.x < uWin.z && f.y > uWin.y && f.y < uWin.w) {
          inRect = 1.0;
          vec3 N = normalize(vNW), T = vec3(N.z, 0.0, -N.x), V = normalize(vWPosF - cameraPosition);
          vec3 d = vec3(dot(V, T) / vBF.x, V.y / vBF.y, dot(V, N) / vBF.x);       // view ray in bay units
          float rec = 0.16 / vBF.x;                                               // glass set back 16 cm
          vec2 g = f + d.xy * (rec / max(-d.z, 1e-3));
          if (g.x > uWin.x && g.x < uWin.z && g.y > uWin.y && g.y < uWin.w) {
            isWin = 1.0;
            float rnd = fhash(cellId), rnd2 = fhash(cellId + 7.31), rnd3 = fhash(cellId + 3.17);
            float depth = 1.0 + rnd2 * 0.4;
            vec3 o = vec3(g, 0.0);
            float tX = ((d.x > 0.0 ? 1.0 : 0.0) - o.x) / (abs(d.x) > 1e-4 ? d.x : 1e-4);
            float tY = ((d.y > 0.0 ? 0.97 : 0.1) - o.y) / (abs(d.y) > 1e-4 ? d.y : 1e-4);
            float tZ = -depth / min(d.z, -1e-4);
            float t = min(min(tX, tY), tZ); vec3 h = o + d * t;
            vec3 wallC = mix(vec3(0.78, 0.74, 0.66), vec3(0.6, 0.68, 0.7), step(0.6, rnd2));
            vec3 col;
            if (t == tZ) col = wallC * (0.95 - 0.5 * step(h.y, 0.36) * step(0.35, rnd));            // back wall, desk/cupboard band
            else if (t == tX) col = wallC * 0.72;                                                // side walls
            else if (d.y < 0.0) col = mix(vec3(0.36, 0.3, 0.24), vec3(0.5, 0.5, 0.48), step(0.5, rnd3)); // floor: wood or stone
            else col = vec3(0.86, 0.85, 0.8);                                                    // ceiling
            col *= mix(1.0, 0.4, clamp(-h.z / depth, 0.0, 1.0));                                 // daylight falls off inside
            // curtains drawn across part of some windows
            float side = step(0.5, rnd3);
            float cur = step(0.58, rnd) * step(mix(g.x, 1.0 - g.x, side), mix(uWin.x, 1.0 - uWin.z, side) + (uWin.z - uWin.x) * (0.25 + 0.4 * rnd2));
            col = mix(col, mix(vec3(0.75, 0.62, 0.42), vec3(0.45, 0.5, 0.62), step(0.8, rnd)) * 0.8, cur);
            float lit = step(0.42, fhash(cellId + 1.7));
            vec3 interior = col * (0.2 * (1.0 - uNight) + uNight * lit * 2.2 * vec3(1.0, 0.8, 0.55) + uNight * 0.02);
            vec3 Rv = reflect(V, N);
            vec3 sky = mix(uSkyHor, uSkyTop, clamp(Rv.y * 1.6, 0.0, 1.0)) * mix(1.0, 0.06, uNight);
            float cosT = clamp(-dot(V, N), 0.0, 1.0), F = 0.08 + 0.72 * pow(1.0 - cosT, 4.0);
            glassEmit = mix(interior * uGlassT, sky, F);
            // window frame bars (mullion + transom) on the glass plane
            float bars = step(abs(g.x - (uWin.x + uWin.z) * 0.5), 0.008) + step(abs(g.y - mix(uWin.y, uWin.w, 0.62)), 0.008);
            glassEmit = mix(glassEmit, uFrame * 0.5 * (1.0 - uNight * 0.9), clamp(bars, 0.0, 1.0));
            diffuseColor.rgb = mix(vec3(0.015), uFrame, clamp(bars, 0.0, 1.0));
          } else {
            diffuseColor.rgb = uFrame * (g.y > uWin.w ? 0.5 : g.y < uWin.y ? 0.95 : 0.75);       // reveal: lintel in shade
          }
        }
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05, isWin);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance * (1.0 - inRect), glassEmit, isWin);');
  };
  mat.customProgramCacheKey = () => 'facade';
  return mat;
}

// tag every vertex of a wall geometry with its bay width and floor height
export function tagWalls(geo, bay, fh) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { a[i * 2] = bay; a[i * 2 + 1] = fh; }
  geo.setAttribute('aBF', new THREE.BufferAttribute(a, 2)); return geo;
}

// ---------- geometry details ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

function acUnit() { // split-AC outdoor unit: body, dark fan grille, bracket
  const parts = [];
  const add = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, cc = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  const body = new THREE.BoxGeometry(0.8, 0.55, 0.28); body.translate(0, 0, 0.14); add(body, 0xdcdcd6);
  const fan = new THREE.CircleGeometry(0.2, 16); fan.translate(-0.12, 0, 0.281); add(fan, 0x3a3c3e);
  for (let i = -3; i <= 3; i++) { const b = new THREE.BoxGeometry(0.4, 0.012, 0.01); b.translate(-0.12, i * 0.05, 0.286); add(b, 0xb8b8b2); }
  const br = new THREE.BoxGeometry(0.75, 0.04, 0.32); br.translate(0, -0.3, 0.16); add(br, 0x4a4c4e);
  return mergeGeometries(parts);
}

export class FacadeDetail {
  constructor(group, quality) {
    this.group = group; this.q = quality; this.cells = new Map(); this.cell = 60;
    this.box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); this.box.deleteAttribute('uv');
    this.ac = acUnit();
    this.pipe = new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true).toNonIndexed(); this.pipe.deleteAttribute('uv');
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(777);
  }
  push(geo, color, x, y, z, rotY, sx, sy, sz) {
    const g = geo.clone();
    _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_up, rotY), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
    if (!g.attributes.color) {
      const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    const k = `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`;
    if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(g);
  }
  // one building: xz polygon, wall top, floor height, bay width, style, trim colour
  building(xz, top, fh, bay, style, trim, wall, inside, win = true) {
    const r = this.rnd, rect = WIN_RECT[style === 'wide' ? 'wide' : 'band'];
    const trimC = new THREE.Color(trim).lerp(new THREE.Color(wall), 0.35).getHex(), wallC = new THREE.Color(wall).multiplyScalar(0.96).getHex();
    const floors = Math.max(1, Math.round(top / fh));
    let run = 0;
    for (let i = 0; i < xz.length; i++) {
      let a = xz[i], b = xz[(i + 1) % xz.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
      const u0 = run; run += L;
      // same orientation rule as the wall quads: outward normal, u grows from A to B
      let dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      if (inside(xz, (a[0] + b[0]) / 2 - dz * 0.05, (a[1] + b[1]) / 2 + dx * 0.05)) { [a, b] = [b, a]; dx = -dx; dz = -dz; }
      const nx = -dz, nz = dx, rot = Math.atan2(-dz, dx); // box local x along the wall, local z outward
      const at = (s, out) => [a[0] + dx * s + nx * out, a[1] + dz * s + nz * out];
      const k0 = Math.ceil(u0 / bay), k1 = win ? Math.floor((u0 + L) / bay) : k0;
      for (let k = k0; k < k1; k++) {
        const s = (k + 0.5) * bay - u0; // window centre along this wall
        if (style === 'fins') {
          for (let fpos = 0; fpos < 4; fpos++) { const sf = (k + (fpos * 64 + 6) / 256) * bay - u0; const [x, z] = at(sf, 0.18); this.push(this.box, wallC, x, top / 2, z, rot, 0.14, top - 0.05, 0.36); }
        }
        for (let f = 0; f < floors; f++) {
          const yTop = (f + rect[3]) * fh, yBot = (f + rect[1]) * fh, w = (rect[2] - rect[0]) * bay;
          if (style !== 'wide') { const [x, z] = at(s, 0.26); this.push(this.box, trimC, x, yTop + 0.13, z, rot, w + 0.42, 0.08, 0.52); } // chajja
          { const [x, z] = at(s, 0.06); this.push(this.box, trimC, x, yBot - 0.05, z, rot, w + 0.16, 0.06, 0.13); }                     // sill
          if (f > 0 && style !== 'fins' && r() < 0.14) { const side = r() < 0.5 ? -1 : 1; const [x, z] = at(s + side * w * 0.3, 0.02); this.push(this.ac, 0, x, yBot - 0.5, z, rot, 1, 1, 1); }
        }
      }
      // a rain-water pipe at some corners
      if (r() < 0.45) { const [x, z] = at(0.25, 0.1); this.push(this.pipe, 0x5d5f60, x, top / 2, z, 0, 1, top, 1); }
    }
  }
  build() {
    let n = 0;
    for (const list of this.cells.values()) {
      const g = mergeGeometries(list); n += list.length;
      const m = new THREE.Mesh(g, this.mat); m.castShadow = true; m.receiveShadow = true; m.name = 'facade-detail';
      this.group.add(m);
    }
    this.count = n;
  }
}
