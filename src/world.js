// Builds the campus from the user's campus model data (src/data/campus.json).
// Campus coordinates are [E, N] metres; world is x = E, z = -N, y up.
import * as THREE from 'three';
import paving from './data/paving.json';
import { Forest, treeUniforms } from './trees.js';
import { Flora } from './flora.js';
import { Vehicles } from './vehicles.js';
import { facadeShader, tagWalls, FacadeDetail, facadeUniforms } from './facade.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';
import * as TX from './textures.js';
import { Collision } from './collision.js';

export const W = (e, n) => [e, -n];
export const V3 = (e, n, y = 0) => new THREE.Vector3(e, y, -n);

const rand = mulberry(1949);
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = (a, b) => a + rand() * (b - a);
const MOON_DIR = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(130));

// Facade styles per building id, from the reference photos.
const STYLE = {
  enright: { style: 'fins' }, enright_mess: { style: 'fins', glass: '#3a2f28' }, library_west: { style: 'fins' },
  library_east_traced: { style: 'fins' }, tata_traced: { style: 'fins', glass: '#29453c', win: true },
  ic: { style: 'wide', glass: '#4f727a' }, lc2: { style: 'wide', glass: '#5f8796' }, lc1: { style: 'wide', glass: '#2a3238' },
  new_hostel: { style: 'band' }, scholar: { style: 'band' }, scholar_ext: { style: 'band' }, faculty_offices: { style: 'fins' },
  admin: { style: 'band', glass: '#33424d' }, xceed: { style: 'wide', glass: '#30383d' },
};
// Buildings that get a name plate on the side facing the nearest road.
const SIGNS = {
  enright: 'FR. ENRIGHT RESIDENCE', mother_teresa: 'MOTHER TERESA RESIDENCE', st_thomas: 'ST. THOMAS RESIDENCE',
  admin: 'XLRI ADMINISTRATIVE BLOCK',
  ic: 'INTERNATIONAL CENTRE',
  new_hostel: 'FR. ABRAHAM RESIDENCE', fr_tome: 'FR. TOME JESUIT RESIDENCE', mdp_road_wing: 'M D P  RECEPTION',
  xceed: 'CENTRE FOR SMALL ENTERPRISES', gymnasium: 'S.C. SARKAR GYMNASIUM', infirmary: 'INFIRMARY',
  nilima: 'NILIMA ACHARJEE RESIDENCE', guidera: 'FR. GUIDERA RESIDENCE', bishu: 'BISHU CANTEEN', jampot: 'CAFE JAMPOT',
  dadoos: "DADOO'S", nescafe_north: 'NESCAFE', ayyers: "AIYER'S", gmp_g2: 'SBI ATM',
};
const SKIP_BUILD = new Set(['gate_circuit_house', 'gate_marine_e', 'guard_old']);
// Openings in the boundary wall: [E, N, half width]
const CLEAR = [[18, -181, 11], [22, -311, 9], [-80, -242, 7], [-81.7, -283.5, 6], [92, -292, 9], [10, 287, 14], [44, -258, 8], [-35, -245, 5], [136, -212, 11], [-2.5, -258, 6], [119, -170, 6], [45, -180.5, 5, 1], [55, -180.5, 5, 1], [65, -180.5, 5, 1]];   // 4th: palms too   // ... the library corridor
// avenue rows: species cycle, spacing, offset behind the kerb, height and crown radius ranges
const AVENUES = {
  'Main avenue': { sp: ['neem', 'mango'], every: 11, off: 3.6, h: [14, 17], r: [7, 8.5] },
  'Tata south road': { sp: ['neem', 'neem', 'mango'], every: 12, off: 3.8, h: [15, 18], r: [7.5, 9] },
};
let TANK_GEO = null, TANK_MAT = null;
const KERB_GAPS = [[16, -184, 7], [10, 287, 6], [15, -251, 2.2]];  // [E, N, r]: kerbs open where a path crosses
export const GATES = [[22.2, -311.7, 4.2], [37, 398.2, 6]];

export class World {
  constructor(scene, data, quality, renderer = null) {
    this.renderer = renderer; this.scene = scene; this.data = data; this.q = quality;
    this.col = new Collision();
    this.group = new THREE.Group(); scene.add(this.group);
    this.nightMats = []; this.lampLights = []; this.lampHeads = [];
    this.buildingMeshes = [];
  }

  build(onProgress = () => {}) {
    const steps = [
      ['sky', () => this.buildSky()], ['ground', () => this.buildGround()], ['roads', () => this.buildRoads()],
      ['areas', () => this.buildAreas()], ['buildings', () => this.buildBuildings()], ['boundary', () => this.buildBoundary()],
      ['trees', () => this.buildTrees()], ['splat', () => this.paintSplat()], ['props', () => this.buildProps()], ['vehicles', () => this.buildVehicles()],
    ];
    steps.forEach(([n, f], i) => { f(); onProgress((i + 1) / steps.length, n); });
  }

  // ---------- sky, sun, fog ----------
  buildSky() {
    const sky = new Sky(); sky.scale.setScalar(4000); this.scene.add(sky); this.sky = sky;
    const u = sky.material.uniforms;
    u.turbidity.value = 5; u.rayleigh.value = 2.8; u.mieCoefficient.value = 0.005;
    u.cloudCoverage.value = 0.54;
    u.cloudDensity.value = 0.55;
    u.cloudScale.value = 0.00032; u.mieDirectionalG.value = 0.9;
    this.sunDir = new THREE.Vector3();
    this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(51), THREE.MathUtils.degToRad(-55));
    u.sunPosition.value.copy(this.sunDir);

    this.hemi = new THREE.HemisphereLight(0xc9d5e8, 0x6b5a3e, 0.85); this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffd3a1, 4.0);
    sun.castShadow = this.q.shadows > 0;
    const S = this.q.shadows || 1024;
    sun.shadow.mapSize.set(S, S);
    const ext = this.q.shadowExtent;
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 400 });
    sun.shadow.camera.updateProjectionMatrix(); // the default +-5 m box would otherwise stay in use
    sun.shadow.bias = -0.00009;
    sun.shadow.normalBias = 0.024;
    sun.shadow.radius = S > 2048 ? 2.1 : 1.45;
    this.scene.add(sun); this.scene.add(sun.target); this.sun = sun;
    this.scene.fog = new THREE.Fog(0xe2d6bd, 60, this.q.far * 0.95);
  }

  // image-based lighting from the sky so glass and metal reflect something
  updateEnv() {
    if (!this.renderer) return;
    const pm = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene(); const sky = new Sky(); sky.scale.setScalar(1000);
    for (const k in this.sky.material.uniforms) { const v = this.sky.material.uniforms[k].value; sky.material.uniforms[k].value = v?.clone ? v.clone() : v; }
    // no sun disc in the lighting copy: its huge radiance blurs into an ambient glow
    // that washes out colours and fills in every shadow
    if (sky.material.uniforms.showSunDisc) sky.material.uniforms.showSunDisc.value = 0;
    envScene.add(sky);
    this.environmentTarget?.dispose();
    this.environmentTarget = pm.fromScene(envScene, 0, 1, 2000);
    this.env = this.environmentTarget.texture;
    pm.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
    // diffuse sky light stays low so sun shadows read; glass and metal get their own,
    // stronger copy of the sky (scene.environmentIntensity would otherwise override it)
    this.scene.environment = this.env; this.scene.environmentIntensity = this.night ? 0.12 : 0.075;
    this.applyReflections();
  }

  applyReflections() {
    if (!this.env) return;
    const k = this.night ? 0.3 : 0.9;
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || !m.isMeshStandardMaterial || m.metalness < 0.4 || m.userData.ownEnv) continue;
        if (!m.envMap) m.needsUpdate = true;
        m.envMap = this.env; m.envMapIntensity = k;
      }
    });
  }

  // keep the shadow camera centred on the player
  followSun(p) {
    const snap = 2;
    const cx = Math.round(p.x / snap) * snap, cz = Math.round(p.z / snap) * snap;
    const t = this.sun.target.position;
    if (Math.abs(cx - t.x) > 6 || Math.abs(cz - t.z) > 6) this.shadowJump = true;   // teleport or cut: redraw the shadow map this frame
    t.set(cx, 0, cz);
    const L = this.night ? MOON_DIR : this.sunDir;
    this.lightDir = L;
    this.sun.position.set(cx + L.x * 150, L.y * 150, cz + L.z * 150);
  }

  setNight(on, sunset = false) {
    const period = on ? 'night' : sunset ? 'sunset' : 'day';
    const changed = this.period !== period;
    this.period = period;
    treeUniforms.uTransCol.value.set(on ? 0x303c67 : sunset ? 0xffa455 : 0xffdf83);
    facadeUniforms.uNight.value = on ? 1 : 0;
    this.night = on;
    const u = this.sky.material.uniforms;
    // a clear moonlit night: blue moonlight with soft shadows, a starry sky dome, warm pools under
    // every street lamp and real lights on the lamps nearest the player
    this.sky.visible = !on; this.nightSky.visible = on;
    if (on) {
      u.rayleigh.value = 0.2; u.turbidity.value = 1; u.sunPosition.value.set(0, -0.2, -1);
      this.sun.intensity = 0.85; this.sun.color.set(0x91bfff); this.hemi.intensity = 1.15; this.hemi.color.set(0x758dbd); this.hemi.groundColor.set(0x2c2a30);
      this.scene.fog.color.set(0x141c2e);
    } else {
      this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(sunset ? 78 : 51), THREE.MathUtils.degToRad(sunset ? -112 : -55));
      u.rayleigh.value = sunset ? 2 : 2.8;
      u.turbidity.value = sunset ? 8 : 5;
      u.sunPosition.value.copy(this.sunDir);
      this.sun.intensity = sunset ? 5.6 : 4.35;
      this.sun.color.set(sunset ? 0xffa05c : 0xffdfb4);
      this.hemi.intensity = sunset ? 1.22 : 1.18;
      this.hemi.color.set(sunset ? 0xa9b6ed : 0xc1dafb);
      this.hemi.groundColor.set(sunset ? 0x85564c : 0x947559);
      this.scene.fog.color.set(sunset ? 0xe8b796 : 0xc8deed);
    }
    if (this.renderer) this.renderer.toneMappingExposure = on ? 1.46 : sunset ? 1.03 : 0.93;
    for (const m of this.nightMats) m.emissiveIntensity = on ? 3 : 0;
    this.lampGlow.visible = on;
    for (const l of this.lampLights) l.visible = on;
    this.shadowJump = true;
    this.post?.setNight(on, sunset);
    if (changed) this.updateEnv();
  }

  // ---------- night: lamp pools, light cones, nearest real lights, starry sky ----------
  buildNightLights() {
    const heads = this.lampHeads, n = heads.length;
    this.lampGlow = new THREE.Group(); this.lampGlow.visible = false; this.group.add(this.lampGlow);
    // warm pool on the ground under each lamp (additive, no lighting cost)
    const pool = new THREE.PlaneGeometry(1, 1); pool.rotateX(-Math.PI / 2);
    const poolMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { col: { value: new THREE.Color(1.0, 0.72, 0.38) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 col; varying vec2 vUv; void main(){ float r = length(vUv - 0.5) * 2.0; float a = pow(max(1.0 - r, 0.0), 2.2); gl_FragColor = vec4(col * a * 0.55, 1.0); }',
    });
    const pools = new THREE.InstancedMesh(pool, poolMat, n);
    // faint cone of light in the air below each lamp head
    const cone = new THREE.CylinderGeometry(0.18, 2.4, 6.1, 20, 1, true); cone.translate(0, -3.05, 0);
    const coneMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { col: { value: new THREE.Color(1.0, 0.8, 0.5) } },
      vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: 'uniform vec3 col; varying float vY; varying vec3 vN, vV; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); gl_FragColor = vec4(col * edge * vY * vY * 0.11, 1.0); }',
    });
    const cones = new THREE.InstancedMesh(cone, coneMat, n);
    const o = new THREE.Object3D();
    heads.forEach((h, i) => {
      o.position.set(h.x, 0.07, h.z); o.rotation.set(0, 0, 0); o.scale.set(13, 1, 13); o.updateMatrix(); pools.setMatrixAt(i, o.matrix);
      o.position.copy(h); o.scale.set(1, 1, 1); o.updateMatrix(); cones.setMatrixAt(i, o.matrix);
    });
    pools.frustumCulled = cones.frustumCulled = false; pools.renderOrder = 1; cones.renderOrder = 2;
    this.lampGlow.add(pools, cones);
    // a few real lights follow the lamps nearest the player, so people and walls are lit too
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PointLight(0xffc27a, 0, 24, 1.6); l.visible = false; this.scene.add(l); this.lampLights.push(l);
    }
    // night sky dome: deep blue gradient, stars and the moon
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { moon: { value: MOON_DIR } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 900.0, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 moon; varying vec3 vD;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0);
          vec3 c = mix(vec3(0.075, 0.11, 0.2), vec3(0.012, 0.022, 0.06), pow(y, 0.55));
          c += vec3(0.16, 0.12, 0.08) * pow(1.0 - y, 10.0);                       // town glow on the horizon
          vec3 g = floor(d * 380.0); float s = h(g); c += step(0.9975, s) * smoothstep(0.08, 0.3, y) * (0.5 + 2.0 * h(g + 3.1)) * vec3(0.9, 0.95, 1.0);
          float md = dot(d, normalize(moon)); c += vec3(1.0, 0.97, 0.9) * (smoothstep(0.99955, 0.99975, md) * 6.0 + pow(max(md, 0.0), 300.0) * 0.35);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    dome.frustumCulled = false; dome.renderOrder = -1; dome.visible = false; this.scene.add(dome); this.nightSky = dome;
  }

  // night only: move the pooled real lights onto the lamps nearest (x, z)
  updateLamps(x, z) {
    if (!this.night || !this.lampLights.length) return;
    const near = this.lampHeads.map((h, i) => [(h.x - x) ** 2 + (h.z - z) ** 2, i]).sort((a, b) => a[0] - b[0]);
    this.lampLights.forEach((l, k) => { const h = this.lampHeads[near[k][1]]; l.position.set(h.x, h.y - 0.3, h.z); l.intensity = 50; });
  }

  // the blend map: R = worn soil, B = leaf litter, over the box SPLAT.uSplatBox (0.83 m per pixel)
  paintSplat() {
    const Wd = 820, Hd = 1376, [x0, z0] = [-340, -570], sx = Wd / 680, sz = Hd / 1140;
    const c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, Wd, Hd);
    const P = (x, z) => [(x - x0) * sx, (z - z0) * sz];
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    // soil: a worn margin along every road and path edge (wider and stronger beside roads)
    g.filter = 'blur(3px)';
    for (const r of this.roadLines || []) {
      g.strokeStyle = r.kind === 'road' ? 'rgb(190,0,0)' : 'rgb(120,0,0)'; g.lineWidth = (r.w + (r.kind === 'road' ? 3.2 : 1.8)) * sx;
      g.beginPath(); r.xz.forEach(([x, z], i) => { const [u, v] = P(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke();
    }
    // bare patches where people cut across lawns, and around bench/lamp feet
    for (const [, e, n] of this.data.lamps) { const [u, v] = P(...W(e, n)); g.fillStyle = 'rgb(140,0,0)'; g.beginPath(); g.arc(u, v, 1.3 * sx, 0, 7); g.fill(); }
    // leaf litter under every canopy
    g.filter = 'none';
    for (const t of [...(this.treeSpots || []), ...(this.avenueTrees || [])]) {
      const [x, z, , r] = t; const [u, v] = P(x, z); const rr = Math.max(2.5, r * 1.1) * sx;
      const gr = g.createRadialGradient(u, v, 0, u, v, rr);
      gr.addColorStop(0, 'rgba(0,0,235,1)'); gr.addColorStop(0.5, 'rgba(0,0,170,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(u - rr, v - rr, rr * 2, rr * 2);
    }
    g.filter = 'none';
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    SPLAT.uSplat.value = t; this.splat = { tex: t, box: SPLAT.uSplatBox.value };
    const px = g.getImageData(0, 0, Wd, Hd).data;
    // how worn the ground is here (0 = lawn, 1 = bare soil): footstep dust uses it
    this.soilAt = (x, z) => { const u = Math.round((x - x0) * sx), v = Math.round((z - z0) * sz); return u < 0 || v < 0 || u >= Wd || v >= Hd ? 0 : px[(v * Wd + u) * 4] / 255; };
  }

  // ---------- ground ----------
  buildGround() {
    const size = 1800;
    const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xcfd296, map: TX.photo('Grass004_Color'), normalMap: TX.photo('Grass004_NormalGL', { srgb: false }), roughness: 1 });
    worldUV(g, 3.2);
    mat.color.setRGB(1.0, 1.06, 0.6);
    groundSplat(mat, 0.028, 0.55);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.position.z = 0; this.group.add(m);
  }

  // ---------- roads, paths, kerbs ----------
  buildRoads() {
    const roads = this.data.roads.map((r, i) => ({ ...r, xz: paving.lines[i], kind: 'road' }));
    const paths = this.data.paths.map((r) => ({ ...r, xz: r.pts.map(([e, n]) => W(e, n)), kind: 'path' }));
    this.roadLines = [...roads, ...paths];
    // The two surfaces share a boundary. Paths are cut out at the asphalt
    // perimeter rather than stacked on top at slightly different heights.
    const rg = paving.roads.map(([outer, ...holes]) => flatPoly(outer, 0.06, holes));
    const pg = paving.paths.map(([outer, ...holes]) => flatPoly(outer, 0.06, holes, 2.2));
    const asphalt = new THREE.MeshStandardMaterial({ color: 0xffffff, map: TX.photo('Asphalt012_Color'), normalMap: TX.photo('Asphalt012_NormalGL', { srgb: false }), roughnessMap: TX.photo('Asphalt012_Roughness', { srgb: false }), roughness: 1 });
    asphalt.color.setRGB(2.1, 2.18, 2.28);
    this.wetness = { value: 0 };
    roadSurface(asphalt, this.wetness);
    const paver = new THREE.MeshStandardMaterial({ color: 0xc6857a, map: TX.photo('PavingStones070_Color'), normalMap: TX.photo('PavingStones070_NormalGL', { srgb: false }), roughness: 0.95 });
    const rm = new THREE.Mesh(mergeGeometries(rg), asphalt); rm.receiveShadow = true; this.group.add(rm);
    const pm = new THREE.Mesh(mergeGeometries(pg), paver); pm.receiveShadow = true; this.group.add(pm);

    // kerbs (black/white stones) along road edges, removed where another road crosses
    const kerbGeo = [];
    // Follow the same curved outlines through intersections. Leave open ends
    // at driveways and footpaths. Clipper orients holes in reverse.
    for (const ring of paving.roads.flat()) {
      let run = [];
      const flush = () => { if (run.length > 1) kerbGeo.push(kerbStrip(run)); run = []; };
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        const n = Math.ceil(len);
        for (let k = 0; k < n; k++) {
          const x = ax + dx * k / n + dz * 0.1 / len, z = az + dz * k / n - dx * 0.1 / len;
          const crossing = paths.some(r => r.xz.some((b, j) => j && distSeg(x, z, r.xz[j-1], b) < r.w / 2 + 0.2));
          if (crossing || KERB_GAPS.some(([e, north, radius]) => Math.hypot(x-e, z+north) < radius)) flush();
          else run.push([x, z]);
        }
      });
      if (run.length) {
        const [x, z] = ring[0];
        if (Math.hypot(run.at(-1)[0]-x, run.at(-1)[1]-z) < 1.1) run.push([x,z]);
      }
      flush();
    }
    const km = new THREE.MeshStandardMaterial({ map: TX.kerbTexture(), roughness: 0.8 });
    if (kerbGeo.length) { const k = new THREE.Mesh(mergeGeometries(kerbGeo), km); k.castShadow = false; k.receiveShadow = true; this.group.add(k); }

    // zebra crossings on the main avenue (seen in the videos)
    const zebra = TX.signTexture([''], { bg: null, w: 64, h: 64 });
    const zc = document.createElement('canvas'); zc.width = 256; zc.height = 64; const zg = zc.getContext('2d');
    for (let i = 0; i < 8; i++) { zg.fillStyle = 'rgba(240,240,235,0.92)'; zg.fillRect(i * 32 + 4, 0, 18, 64); }
    const zt = new THREE.CanvasTexture(zc); zt.colorSpace = THREE.SRGBColorSpace;
    for (const [e, n, rot] of [[19, -290, 0.12], [13.5, -235, 0.1], [7, -168, 0.1]]) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.6), new THREE.MeshStandardMaterial({ map: zt, transparent: true, depthWrite: false }));
      pl.rotation.x = -Math.PI / 2; pl.rotation.z = rot; pl.position.set(e, 0.09, -n); this.group.add(pl);
    }
    void zebra;
  }

  kerbside(x, z, rot) {
    let best = null;
    for (const r of this.roadLines) {
      if (r.kind !== 'road') continue;
      for (let s = 0; s < r.xz.length - 1; s++) { const d = distSeg(x, z, r.xz[s], r.xz[s + 1]); if (d < r.w / 2 + 1.05 && (!best || d - r.w / 2 < best.d - best.r.w / 2)) best = { r, a: r.xz[s], b: r.xz[s + 1], d }; }
    }
    if (!best) return [x, z, rot];
    const { a, b, r } = best, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    const t = Math.max(0, Math.min(L, (x - a[0]) * ux + (z - a[1]) * uz)), px = a[0] + ux * t, pz = a[1] + uz * t;
    let nx = -uz, nz = ux; if ((x - px) * nx + (z - pz) * nz < 0) { nx = -nx; nz = -nz; }   // the side the car was already on
    const off = r.w / 2 + 1.25;
    // that side must have room (no building, no other road under the car), else the other side, else no car here
    const fits = (sx, sz) => { const cx = px + sx * off, cz = pz + sz * off; return [[0, 0], [1.1, 2.3], [-1.1, 2.3], [1.1, -2.3], [-1.1, -2.3]].every(([a, b]) => { const qx = cx + a * sz + b * ux, qz = cz - a * sx + b * uz; return !this.inBuilding(qx, qz) && !this.onRoad(qx, qz, -1, -0.2); }); };
    if (!fits(nx, nz)) { if (fits(-nx, -nz)) { nx = -nx; nz = -nz; } else return null; }
    const par = Math.atan2(ux, uz);   // the car's long axis is (sin rot, cos rot): line it up with the road
    return [px + nx * off, pz + nz * off, par];
  }
  onRoad(x, z, skip = -1, margin = 0) {
    for (let i = 0; i < this.roadLines.length; i++) {
      if (i === skip) continue; const r = this.roadLines[i];
      if (r.kind !== 'road' && skip >= 0) continue;
      for (let s = 0; s < r.xz.length - 1; s++) if (distSeg(x, z, r.xz[s], r.xz[s + 1]) < r.w / 2 + margin) return true;
    }
    return false;
  }
  nearOtherRoad(x, z, margin, not) {
    for (const r of this.roadLines) if (r !== not) for (let s = 0; s < r.xz.length - 1; s++) if (distSeg(x, z, r.xz[s], r.xz[s + 1]) < r.w / 2 + margin) return true;
    return false;
  }
  nearRoad(x, z, margin) {
    for (const r of this.roadLines) for (let s = 0; s < r.xz.length - 1; s++) if (distSeg(x, z, r.xz[s], r.xz[s + 1]) < r.w / 2 + margin) return true;
    return false;
  }

  // ---------- lawns, courts ----------
  buildAreas() {
    const grass = new THREE.MeshStandardMaterial({ color: 0xc9d585, map: TX.photo('Grass004_Color'), normalMap: TX.photo('Grass004_NormalGL', { srgb: false }), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
    grass.color.setRGB(1.05, 1.12, 0.6);
    groundSplat(grass, 0.05, 0.4);
    const dirt = new THREE.MeshStandardMaterial({ color: 0xc8a27a, map: TX.photo('Ground037_Color'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
    const courtG = new THREE.MeshStandardMaterial({ color: 0x2f7f62, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 });
    const courtR = new THREE.MeshStandardMaterial({ color: 0xb4584a, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 });
    const buckets = new Map();
    this.areaPolys = [];
    for (const a of this.data.areas) {
      const n = a.name.toLowerCase();
      let m = grass;
      if (n.includes('volley') || n.includes('earth')) m = dirt;
      else if (n.includes('basketball') || n.includes('badminton')) m = courtR;
      else if (n.includes('tennis') || n.includes('futsal')) m = courtG;
      const xz = a.pts.map(([e, nn]) => W(e, nn));
      this.areaPolys.push({ name: a.name, xz, court: m !== grass });
      const geo = flatPoly(xz, m === grass ? 0.02 : 0.03); worldUV(geo, m === grass ? 2.6 : 6);
      if (!buckets.has(m)) buckets.set(m, []); buckets.get(m).push(geo);
      if (m === courtG || m === courtR) this.fence(xz, 3.2);
    }
    for (const [m, gs] of buckets) { const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.receiveShadow = true; this.group.add(mesh); }
    // the jogging / walking track: a laterite loop just inside the football ground's edge
    const fg = this.areaPolys.find((a) => a.name.startsWith('Football ground (open'));
    if (fg) {
      const c = fg.xz.reduce((a, p) => [a[0] + p[0] / fg.xz.length, a[1] + p[1] / fg.xz.length], [0, 0]);
      let loop = fg.xz.map(([x, z]) => { const dx = c[0] - x, dz = c[1] - z, L = Math.hypot(dx, dz); return [x + (dx / L) * 4.5, z + (dz / L) * 4.5]; });
      for (let k = 0; k < 3; k++) { const o = []; for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } loop = o; }
      loop.push(loop[0], loop[1]);
      const track = new THREE.MeshStandardMaterial({ color: 0xb06a4a, map: TX.photo('Ground037_Color'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
      const tm = new THREE.Mesh(ribbon(loop, 3.2, 0.045, 3), track); tm.receiveShadow = true; this.group.add(tm);
      this.trackLoop = loop;
    }
  }

  // push a point off every road and path (trees, lamps, poles): to the verge, `clear` metres past the edge
  offRoad(x, z, clear = 0.8) {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const r of this.roadLines) for (let s = 0; s < r.xz.length - 1; s++) {
        const a = r.xz[s], b = r.xz[s + 1], want = r.w / 2 + clear, d = distSeg(x, z, a, b);
        if (d >= want) continue;
        const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
        const px = a[0] + dx * t, pz = a[1] + dz * t; let nx = x - px, nz = z - pz, L = Math.hypot(nx, nz);
        if (L < 1e-3) { nx = -dz; nz = dx; L = Math.hypot(nx, nz); }
        x = px + (nx / L) * want; z = pz + (nz / L) * want; moved = true;
      }
      if (!moved) break;
    }
    return [x, z];
  }

  // raised ground outside (entrance steps, plinths): oriented boxes with a top height; the player and camera stand on them
  addStep(matrixWorld, cx, cz, w, d, top) {
    const inv = new THREE.Matrix4().copy(matrixWorld).invert(), c = new THREE.Vector3(cx, 0, cz).applyMatrix4(matrixWorld);
    (this.steps ||= []).push({ inv, cx, cz, hw: w / 2, hd: d / 2, top, x: c.x, z: c.z, r: Math.hypot(w, d) / 2 + 0.5 });
  }
  stepAt = (x, z) => {
    let h = 0; if (!this.steps) return 0; const v = this._sv ||= new THREE.Vector3();
    for (const s of this.steps) {
      if (Math.abs(x - s.x) > s.r || Math.abs(z - s.z) > s.r || s.top <= h) continue;
      v.set(x, 0, z).applyMatrix4(s.inv);
      if (Math.abs(v.x - s.cx) <= s.hw && Math.abs(v.z - s.cz) <= s.hd) h = s.top;
    }
    return h;
  };

  fence(xz, h) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    g.strokeStyle = 'rgba(40,90,60,0.9)'; g.lineWidth = 2;
    for (let i = -64; i < 128; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 });
    const geos = [];
    for (let i = 0; i < xz.length; i++) {
      const a = xz[i], b = xz[(i + 1) % xz.length];
      geos.push(wallQuad(a, b, 0, h, 0.6, 0.6));
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos), m); this.group.add(mesh);
  }

  // ---------- buildings ----------
  buildBuildings() {
    const byMat = new Map(); const roofs = new Map(); const parapets = new Map();
    const getMat = (b) => {
      const st = STYLE[b.id] || {}; const win = st.win ?? b.win;
      const key = `${b.wall}|${b.trim}|${win}|${st.style || 'band'}|${st.glass || ''}`;
      if (!byMat.has(key)) {
        const map = TX.facadeTexture(b.wall, b.trim, { win, style: st.style, glass: st.glass });
        const m = new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0, emissive: 0xffd9a0, emissiveMap: TX.facadeEmissive(win), emissiveIntensity: 0 });
        facadeShader(m, { style: st.style || 'band', win, trim: b.trim, glass: st.glass || '#2c3b45' });
        this.nightMats.push(m);
        byMat.set(key, { mat: m, geos: [] });
      }
      return byMat.get(key);
    };
    this.buildings = []; const details = [];
    for (const b of this.data.buildings) {
      const xz = b.pts.map(([e, n]) => W(e, n));
      if (SKIP_BUILD.has(b.id)) continue;
      const floors = b.lv, fh = b.fh, top = Math.min(b.h, floors * fh) || b.h;
      const body = getMat(b);
      const bay = (STYLE[b.id]?.style === 'wide') ? 4.2 : 3.4;
      body.geos.push(tagWalls(extrudeWalls(xz, 0, top, bay, fh), bay, fh));
      details.push([xz, top, fh, bay, STYLE[b.id]?.style || 'band', b.trim, b.wall, STYLE[b.id]?.win ?? b.win]);
      // parapet + roof
      const pk = b.trim; if (!parapets.has(pk)) parapets.set(pk, []);
      const ph = Math.max(0.6, b.h - top);
      parapets.get(pk).push(extrudeWalls(xz, top, top + ph, 2, 1));
      const rk = b.roof; if (!roofs.has(rk)) roofs.set(rk, []);
      roofs.get(rk).push(flatPoly(xz, top + 0.25));
      this.col.addPolygon(xz);
      this.buildings.push({ ...b, xz, top: top + ph });
      // rooftop water tanks (black Sintex tanks are everywhere on campus)
      if (floors >= 2 && rand() < 0.7) {
        const [cx, cz] = centroid(xz);
        const tank = new THREE.Mesh(TANK_GEO ||= new THREE.CylinderGeometry(0.8, 0.8, 1.4, 12), TANK_MAT ||= new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.6 }));
        tank.position.set(cx + R(-3, 3), top + 0.95, cz + R(-3, 3)); tank.castShadow = true; this.group.add(tank);
      }
    }
    for (const { mat, geos } of byMat.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat); mesh.castShadow = true; mesh.receiveShadow = true; this.group.add(mesh); this.buildingMeshes.push(mesh);
    }
    // one material each for all parapets / all roofs: the paint colour rides in vertex colours
    const tinted = (byColor) => mergeGeometries([...byColor].map(([c, geos]) => {
      const g = mergeGeometries(geos), col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
    }));
    const par = new THREE.Mesh(tinted(parapets), new THREE.MeshStandardMaterial({ vertexColors: true, map: TX.photo('Plaster001_Color'), roughness: 0.9 }));
    worldUV(par.geometry, 3, true); par.castShadow = true; par.receiveShadow = true; this.group.add(par);
    const roof = new THREE.Mesh(tinted(roofs), new THREE.MeshStandardMaterial({ vertexColors: true, map: TX.photo('Concrete034_Color'), roughness: 0.95 }));
    worldUV(roof.geometry, 6); roof.receiveShadow = true; this.group.add(roof);
    // sunshades, sills, fins, AC units and pipes: real geometry so the low sun can cast shadows from them
    const FD = (this.facadeDetail = new FacadeDetail(this.group, this.q));
    for (const [xz, top, fh, bay, style, trim, wall, win] of details) FD.building(xz, top, fh, bay, style, trim, wall, Collision.inside, win);
    FD.build();
    this.buildSigns();
  }

  buildSigns() {
    for (const b of this.buildings) {
      const text = SIGNS[b.id]; if (!text) continue;
      // edge facing the nearest road
      let best = null;
      for (let i = 0; i < b.xz.length; i++) {
        const a = b.xz[i], c = b.xz[(i + 1) % b.xz.length];
        const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 4) continue;
        const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
        let nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L;
        if (Collision.inside(b.xz, mx + nx * 0.2, mz + nz * 0.2)) { nx = -nx; nz = -nz; }
        let d = 1e9;
        for (const r of this.roadLines) for (let s = 0; s < r.xz.length - 1; s++) d = Math.min(d, distSeg(mx + nx * 6, mz + nz * 6, r.xz[s], r.xz[s + 1]));
        if (!best || d < best.d) best = { d, mx, mz, nx, nz, L };
      }
      if (!best) continue;
      const { texture, aspect } = TX.signTexture(text, { bg: '#f4f1e8', fg: '#1d3f8c', font: '800 70px "Segoe UI",Arial', w: 1280, h: 160 });
      const w = Math.min(best.L * 0.7, 9), h = w / aspect;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
      m.position.set(best.mx + best.nx * 0.12, Math.min(3.6, b.top - 0.6), best.mz + best.nz * 0.12);
      m.lookAt(m.position.x + best.nx, m.position.y, m.position.z + best.nz);
      this.group.add(m);
    }
  }

  // ---------- boundary wall ----------
  buildBoundary() {
    const xz = this.data.boundary.map(([e, n]) => W(e, n));
    this.boundary = xz;
    const pieces = [];
    for (let i = 0; i < xz.length; i++) {
      const a = xz[i], b = xz[(i + 1) % xz.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      // cut openings where the gates are
      let cuts = [];
      for (const [ge, gn, half] of GATES) {
        const [gx, gz] = W(ge, gn);
        const t = ((gx - a[0]) * dx + (gz - a[1]) * dz) / (L * L);
        if (t < 0 || t > 1 || distSeg(gx, gz, a, b) > 3) continue;
        cuts.push([t - half / L, t + half / L]);
      }
      cuts.sort((p, q) => p[0] - q[0]);
      let t0 = 0;
      for (const [c0, c1] of cuts) { if (c0 > t0) pieces.push([t0, c0, a, dx, dz]); t0 = Math.max(t0, c1); }
      if (t0 < 1) pieces.push([t0, 1, a, dx, dz]);
    }
    const geos = [];
    for (const [t0, t1, a, dx, dz] of pieces) {
      const p0 = [a[0] + dx * t0, a[1] + dz * t0], p1 = [a[0] + dx * t1, a[1] + dz * t1];
      geos.push(wallQuad(p0, p1, 0, 2.2, 3, 2.2, 0, null, true));
      geos.push(boxAt(0.25, 0.12, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), 0, 0, 0).rotateY(Math.atan2(p1[0] - p0[0], p1[1] - p0[1])).translate((p0[0] + p1[0]) / 2, 2.26, (p0[1] + p1[1]) / 2));
      this.col.addSegment(p0, p1);
    }
    const m = new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshStandardMaterial({ color: 0xe6dccb, map: TX.photo('Plaster001_Color'), roughness: 0.95, side: THREE.DoubleSide }));
    worldUV(m.geometry, 3, true);
    m.castShadow = true; m.receiveShadow = true; this.group.add(m);
    // the edge of the world: an invisible fence well into the forest
    const E = [[-330, -560], [330, -560], [330, 560], [-330, 560]];
    for (let i = 0; i < 4; i++) this.col.addSegment(E[i], E[(i + 1) % 4]);
  }

  // ---------- trees ----------
  async buildTrees() {
    const shade = [], palm = [], narrow = [];
    for (const [type, e, n, h, r] of this.data.trees) {
      const [x, z] = W(e, n);
      if (this.inClear(x, z, type === 'palm')) continue;
      const [ox, oz] = this.offRoad(x, z, Math.max(0.8, r * 0.08));   // rows of trunks run beside the road, never in it
      (type === 'palm' ? palm : type === 'conifer' ? narrow : shade).push([ox, oz, h, r]);
    }
    if (this.data.landm.bodhi) { const [bx, bz] = W(...this.data.landm.bodhi); this.bodhi = [bx, bz]; }
    const free = (x, z, m) => !this.nearRoad(x, z, m) && !this.inBuilding(x, z, 4) && !this.inCourt(x, z) && !this.inClear(x, z);
    // avenue trees along roads (the campus is very green)
    // the two avenues of the first walk get regular rows of big trees leaning over the road
    const avenue = [];
    for (const r of this.roadLines) {
      if (!AVENUES[r.name]) continue;
      const A = AVENUES[r.name]; let k = 0;
      for (let s = 0; s < r.xz.length - 1; s++) {
        const [ax, az] = r.xz[s], [bx, bz] = r.xz[s + 1]; const L = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let d = A.every * 0.5; d < L; d += A.every / Math.max(0.6, this.q.trees)) for (const side of [-1, 1]) {
          const off = r.w / 2 + A.off + R(-0.3, 0.3);
          const x = ax + ((bx - ax) * d) / L + nx * side * off, z = az + ((bz - az) * d) / L + nz * side * off;
          if (this.nearOtherRoad(x, z, 1.6, r) || this.inBuilding(x, z, 3.5) || this.inCourt(x, z) || this.inClear(x, z) || !this.insideCampus(x, z, 2)) continue;
          avenue.push([x, z, R(A.h[0], A.h[1]), R(A.r[0], A.r[1]), A.sp[k++ % A.sp.length], R(0.1, 0.19), -nx * side, -nz * side]);
        }
      }
    }
    this.avenueTrees = avenue;
    for (const r of this.roadLines) {
      if (r.kind !== 'road' || AVENUES[r.name]) continue;
      for (let s = 0; s < r.xz.length - 1; s++) {
        const [ax, az] = r.xz[s], [bx, bz] = r.xz[s + 1]; const L = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let d = R(2, 8); d < L; d += R(9, 15) / this.q.trees) for (const side of [-1, 1]) {
          if (rand() < 0.3) continue;
          const off = r.w / 2 + R(2.2, 4.5);
          const x = ax + ((bx - ax) * d) / L + nx * side * off, z = az + ((bz - az) * d) / L + nz * side * off;
          if (free(x, z, 1.6) && this.insideCampus(x, z, 2)) (rand() < 0.12 ? palm : shade).push([x, z, R(11, 17), R(4.5, 7)]);
        }
      }
    }
    // fill empty campus land
    const n = Math.round(900 * this.q.trees);
    for (let i = 0; i < n; i++) {
      const x = R(-200, 200), z = R(-440, 440);
      if (this.insideCampus(x, z, 3) && free(x, z, 3) && !this.inArea(x, z)) shade.push([x, z, R(9, 18), R(4, 7.5)]);
    }
    // forest outside the boundary wall, so the world doesn't end in a void
    const m = Math.round(1400 * this.q.trees);
    for (let i = 0; i < m; i++) {
      const x = R(-420, 420), z = R(-640, 640);
      if (!this.insideCampus(x, z, -4)) shade.push([x, z, R(12, 22), R(5, 9)]);
    }
    this.treeCount = shade.length + palm.length + narrow.length;
    // real trees (src/trees.js): neem-like, mango-like and eucalyptus-like, with LOD + impostors
    // Parallel avenues frame the open sightline from XL to the jali arcade.
    for (let i = 0; i < 6; i++) {
      const x = 21+i*5;
      palm.push([x, 177.1-i*0.1, 12.5+Math.sin(i), 3], [x, 189.1-i*0.5, 13+Math.cos(i), 3]);
    }
    for (let i = 0; i < 6; i++) palm.push([-35+i*3.7, 283.5-i*0.5, 3.9+0.4*Math.sin(i), 1.6]);
    shade.push([-105, 301.8, 7.2, 3.25], [-49, 262.5, 15, 7], [-50, 280, 17, 8]);
    this.treeSpots = [...shade, ...palm, ...narrow];   // for the leaf litter in the ground blend map
    this.forest = new Forest(this.scene, this.q); this.forest.prepare();
    this.sun.shadow.camera.layers.enable(1); // shadow-only proxies (near trees) live on layer 1
    await this.forest.ready();
    if (this.renderer) this.forest.bakeImpostors(this.renderer);
    const pick = (x, z) => { const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; return h < 0.55 ? 'neem' : h < 0.88 ? 'mango' : 'euca'; };
    // keep generic trees off the avenue rows
    const clearOfAvenue = ([x, z]) => !avenue.some((a) => Math.hypot(a[0] - x, a[1] - z) < 6);
    const bodhi = this.bodhi ? [[this.bodhi[0], this.bodhi[1], 17, 10, 'mango']] : [];   // the Bodhi tree between Fr Enright and Admin: broad and old
    this.forest.plant([...avenue, ...bodhi, ...shade.filter(clearOfAvenue).map(([x, z, h, r]) => [x, z, h, r, pick(x, z)]), ...narrow.map(([x, z, h, r]) => [x, z, h * 1.3, r, 'euca'])]);
    if (this.bodhi) this.col.addCircle(this.bodhi[0], this.bodhi[1], 0.7);
    this.addPalms(palm);
    for (const [x, z, , r] of [...avenue, ...shade, ...palm, ...narrow]) if (this.insideCampus(x, z, -2)) this.col.addCircle(x, z, Math.max(0.3, r * 0.06));
  }

  // ---------- shrubs, hedges, flower beds, leaf litter (after landmarks: uses their pot spots) ----------
  buildFlora(npcSpots = []) {
    const F = (this.flora = new Flora(this.scene, this.q)), r = this.flora.r, dens = this.q.trees;
    // things a hedge or bush must not grow through: parked vehicles, lamp posts, people standing about
    const taken = [...this.data.cars.map(([e, n]) => [e, n, 3]), ...this.data.twow.map(([e, n]) => [e, n, 1.4]), ...this.data.cyc.map(([e, n]) => [e, n, 1.3]),
      ...this.data.lamps.map(([, e, n]) => [e, n, 0.9]), ...npcSpots.map(([e, n]) => [e, n, 2.5])].map(([e, n, rr]) => [...W(e, n), rr]);
    const free = (x, z) => !this.inClear(x, z) && !taken.some(([tx, tz, rr]) => Math.abs(tx - x) < rr && Math.abs(tz - z) < rr && Math.hypot(tx - x, tz - z) < rr);
    const gate = W(GATES[0][0], GATES[0][1]);
    const fromGate = (x, z) => Math.hypot(x - gate[0], z - gate[1]);
    const lawnOK = (x, z, road, m = 1.2) => free(x, z) && this.insideCampus(x, z, 1.2) && !this.nearOtherRoad(x, z, m, road) && !this.inBuilding(x, z, 2.2) && !this.inCourt(x, z) && !this.inClear(x, z)
      && !(this.avenueTrees || []).some((a) => Math.hypot(a[0] - x, a[1] - z) < 1.1);
    const offsetLine = (xz, off) => xz.map((p, i) => {
      const a = xz[Math.max(0, i - 1)], b = xz[Math.min(xz.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / L) * off, p[1] + ((b[0] - a[0]) / L) * off];
    });
    for (const road of this.roadLines) {
      if (!AVENUES[road.name]) continue;
      for (const side of [-1, 1]) {
        // clipped hedge on the lawn side, with a gap every ~20 m so people can cross
        let blk = 0;
        const runs = F.hedge(offsetLine(road.xz, side * (road.w / 2 + 1.5)), (x, z) => fromGate(x, z) > 17 && lawnOK(x, z, road) && (++blk % 9 !== 0), { flowersEvery: 0.25 });
        for (const [a, b] of runs) {
          const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, ex = (dx / L) * 1.2, ez = (dz / L) * 1.2, nx = (-dz / L) * 0.4, nz = (dx / L) * 0.4;
          for (const k of [-1, 1]) this.col.addSegment([a[0] - ex + nx * k, a[1] - ez + nz * k], [b[0] + ex + nx * k, b[1] + ez + nz * k]);
        }
        // marigold beds just inside the gate
        const line = offsetLine(road.xz, side * (road.w / 2 + 1.7));
        for (let i = 0; i < line.length - 1; i++) {
          const [ax, az] = line[i], [bx, bz] = line[i + 1], L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(-(bz - az), bx - ax);
          for (let d = 3; d < L - 3; d += 7) {
            const x = ax + ((bx - ax) * d) / L, z = az + ((bz - az) * d) / L, g = fromGate(x, z);
            if (g > 9 && g < 17 && lawnOK(x, z, road, 0.8)) F.bed(x, z, rot, 5.2, 1.3);
          }
        }
        // leaf litter drifts along the kerb
        const kerb = offsetLine(road.xz, side * (road.w / 2 - 0.5));
        for (let i = 0; i < kerb.length - 1; i++) {
          const [ax, az] = kerb[i], [bx, bz] = kerb[i + 1], L = Math.hypot(bx - ax, bz - az);
          for (let d = r() * 3; d < L; d += 2.2 + r() * 3) if (r() < 0.7) F.litter(ax + ((bx - ax) * d) / L, az + ((bz - az) * d) / L, 0.9);
        }
      }
    }
    // LC1: a long stretch of marigolds between the stone path and the building, broken only where the
    // walk from the grand entrance meets the path
    {
      const [ax, az] = W(-71, -198), [bx, bz] = W(-63, -262.01), L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const nx = uz, nz = -ux, off = -3.2, rot = Math.atan2(-uz, ux);   // (nx, nz) points east: off < 0 is the LC1 side
      for (let d = 6; d < L - 4; d += 5.6) {
        const x = ax + ux * d + nx * off, z = az + uz * d + nz * off, n = -z;
        if (n < -236 && n > -248.5) continue;   // the porch walk
        if (this.inBuilding(x, z, 0.5) || this.nearRoad(x, z, 1.2)) continue;
        F.bed(x, z, rot, 5.2, 1.5);
      }
    }
    // litter under every avenue tree, spilling onto the road
    for (const [x, z, , cr] of this.avenueTrees || []) for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * cr * 0.8; F.litter(x + Math.cos(a) * d, z + Math.sin(a) * d); }
    // bougainvillea against the boundary wall near the main gate
    const b = this.boundary;
    for (let i = 0; i < b.length; i++) {
      const a0 = b[i], a1 = b[(i + 1) % b.length], L = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
      const nx = -(a1[1] - a0[1]) / L, nz = (a1[0] - a0[0]) / L;
      for (let d = 1.5; d < L; d += 3.2 + r() * 2) {
        let x = a0[0] + ((a1[0] - a0[0]) * d) / L, z = a0[1] + ((a1[1] - a0[1]) * d) / L;
        const inward = Collision.inside(b, x + nx * 1.5, z + nz * 1.5) ? 1 : -1; x += nx * 1.5 * inward; z += nz * 1.5 * inward;
        const g = fromGate(x, z);
        if (g > 6 && g < 60 && r() < 0.8 && free(x, z) && !this.nearRoad(x, z, 0.8) && !this.inBuilding(x, z, 1) && !this.inCourt(x, z)) F.bouga(x, z, 0.9 + r() * 0.3);
      }
    }
    // foundation planting: shrubs along building walls (buildings no longer sit on bare lawn)
    for (const bl of this.buildings) {
      const c = bl.xz.reduce((s, p) => [s[0] + p[0] / bl.xz.length, s[1] + p[1] / bl.xz.length], [0, 0]);
      if (!this.insideCampus(c[0], c[1], 0)) continue;
      for (let i = 0; i < bl.xz.length; i++) {
        const a0 = bl.xz[i], a1 = bl.xz[(i + 1) % bl.xz.length], L = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
        if (L < 3) continue;
        const nx = -(a1[1] - a0[1]) / L, nz = (a1[0] - a0[0]) / L;
        for (let d = 1.2; d < L - 1; d += 2.4) {
          if (r() > 0.55 * dens + 0.1) continue;
          let x = a0[0] + ((a1[0] - a0[0]) * d) / L, z = a0[1] + ((a1[1] - a0[1]) * d) / L;
          const out = Collision.inside(bl.xz, x + nx * 0.5, z + nz * 0.5) ? -1 : 1; x += nx * 1.0 * out; z += nz * 1.0 * out;
          if (!free(x, z) || this.nearRoad(x, z, 0.6) || this.inBuilding(x, z, 0.4) || this.inClear(x, z) || this.inCourt(x, z) || !this.insideCampus(x, z, 0.5)) continue;
          F.bush(x, z, 0.8 + r() * 0.5);
        }
      }
    }
    // shrubs in the clipped pots (landmarks register these)
    for (const [x, z, y] of this.potSpots || []) F.place('bush', x, z, { rotY: r() * 6.28, s: 0.62, sy: 0.7, y });
    // Marigolds flanking the approach to the Circuit House Gate.
    for (const x of [17.8, 27.6]) F.bed(x, 318.5, 1.46, 5.2, 1.22);
    for (const [x, z, rotY] of this.signHedge || []) F.place('hedge', x, z, { rotY, s: 0.64, sy: 0.76 });
    for (const bed of this.flowerBeds || []) F.bed(...bed);
    F.bed(-40.25, 272.35, 1.23, 3.85, 1.56);
    for (let k = 0; k < 9; k++) {
      const a = k*2*Math.PI/9;
      F.place(k%3 ? 'bush' : 'bouga', -105+1.45*Math.cos(a), 301.8+1.45*Math.sin(a), { y: 0.28, rotY: a, s: 0.69, sy: 0.82 });
    }
    F.build();
  }

  inBuilding(x, z, m = 0) {
    for (const b of this.buildings) {
      if (Collision.inside(b.xz, x, z)) return true;
      if (m > 0) for (let i = 0; i < b.xz.length; i++) if (distSeg(x, z, b.xz[i], b.xz[(i + 1) % b.xz.length]) < m) return true;
    }
    return false;
  }
  // open spaces kept free of big trees (landmark fronts)
  inClear(x, z, palm = false) {
    if (x > 10 && x < 59 && z > 168 && z < 194) return true;
    if (x > -3 && x < 6 && z > 179 && z < 199) return true;
    if (x > -51 && x < -13 && z > 260 && z < 284) return true;
    if (x > -110 && x < -99 && z > 300 && z < 310) return true;
    for (const [e, n, r, all] of CLEAR) if ((!palm || all) && Math.hypot(x - e, z + n) < r) return true;
    return false;
  }
  inArea(x, z) { return this.areaPolys.some((a) => Collision.inside(a.xz, x, z)); }
  inCourt(x, z) { return this.areaPolys.some((a) => a.court && Collision.inside(a.xz, x, z)); }
  insideCampus(x, z, margin = 0) {
    // margin > 0: inside and at least `margin` from the wall; margin < 0: inside or within -margin outside it
    const inside = Collision.inside(this.boundary, x, z);
    if (margin >= 0) return inside && (margin === 0 || !this._nearBoundary(x, z, margin));
    return inside || this._nearBoundary(x, z, -margin);
  }
  _nearBoundary(x, z, m) { const b = this.boundary; for (let i = 0; i < b.length; i++) if (distSeg(x, z, b[i], b[(i + 1) % b.length]) < m) return true; return false; }

  addPalms(list) {
    if (!list.length) return;
    const fronds = palmCrownGeometry();
    const trunk = new THREE.CylinderGeometry(0.19, 0.31, 1, 9, 4); trunk.translate(0, 0.5, 0);
    const mF = new THREE.MeshStandardMaterial({ map: TX.frondTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
    const mT = new THREE.MeshStandardMaterial({ color: 0x9c9183, roughness: 1, map: TX.barkTexture() });
    const iF = new THREE.InstancedMesh(fronds, mF, list.length), iT = new THREE.InstancedMesh(trunk, mT, list.length);
    const o = new THREE.Object3D();
    list.forEach(([x, z, h], i) => {
      o.position.set(x, 0, z); o.rotation.set(R(-0.04, 0.04), R(0, 6.28), R(-0.04, 0.04)); const taper = Math.min(1, h / 9);
      o.scale.set(taper, h, taper); o.updateMatrix(); iT.setMatrixAt(i, o.matrix);
      o.position.set(0, 1, 0).applyMatrix4(o.matrix); o.scale.setScalar(Math.max(0.49, h / 13)); o.updateMatrix(); iF.setMatrixAt(i, o.matrix);
    });
    iF.castShadow = iT.castShadow = true; this.group.add(iF, iT);
  }

  // ---------- lamps, benches, gazebos ----------
  buildProps() {
    const lamps = this.data.lamps;
    const pole = new THREE.CylinderGeometry(0.07, 0.1, 6.5, 6); pole.translate(0, 3.25, 0);
    const arm = new THREE.BoxGeometry(1.4, 0.08, 0.08); arm.translate(0.6, 6.4, 0);
    const poleGeo = mergeGeometries([pole, arm]);
    const head = new THREE.BoxGeometry(0.55, 0.14, 0.28); head.translate(1.25, 6.3, 0);
    const mP = new THREE.MeshStandardMaterial({ color: 0x5c6460, roughness: 0.6, metalness: 0.4 });
    const mH = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xffe2a8, emissiveIntensity: 0 });
    this.nightMats.push(mH);
    const iP = new THREE.InstancedMesh(poleGeo, mP, lamps.length), iH = new THREE.InstancedMesh(head, mH, lamps.length);
    const o = new THREE.Object3D();
    lamps.forEach(([, e, n, side], i) => {
      const [x, z] = this.offRoad(...W(e, n), 0.6);   // no pole left standing in a road
      // point the arm toward the nearest road
      let ang = 0, best = 1e9;
      for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2; const dx = Math.cos(t) * 4, dz = -Math.sin(t) * 4; if (this.nearRoad(x + dx, z + dz, 0) && 1 < best) { best = 1; ang = t; } }
      o.position.set(x, 0, z); o.rotation.set(0, ang + (side < 0 ? 0 : 0), 0); o.scale.set(1, 1, 1); o.updateMatrix();
      iP.setMatrixAt(i, o.matrix); iH.setMatrixAt(i, o.matrix);
      this.lampHeads.push(new THREE.Vector3(1.25, 6.2, 0).applyMatrix4(o.matrix));
      this.col.addCircle(x, z, 0.15);
    });
    iP.castShadow = true; this.group.add(iP, iH);
    this.buildNightLights();
    // vertical banners on most street lamps
    const bc = document.createElement('canvas'); bc.width = 192; bc.height = 192; const bg = bc.getContext('2d');
    const styles = [['#ffffff', '#1d3f8c'], ['#5b2a86', '#ffffff'], ['#1f5fbf', '#ffffff']];
    styles.forEach(([b, f], i) => {
      const x0 = i * 64; const gr = bg.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, b); gr.addColorStop(1, i === 2 ? '#0d2c66' : b);
      bg.fillStyle = gr; bg.fillRect(x0 + 2, 0, 60, 192); bg.fillStyle = f; bg.beginPath(); bg.arc(x0 + 32, 60, 16, 0, 7); bg.fill();
      bg.font = '900 15px Georgia'; bg.textAlign = 'center'; bg.fillText('XLRI', x0 + 32, 110); bg.font = '600 9px Arial'; bg.fillText('SINCE 1949', x0 + 32, 128);
    });
    const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
    const ban = new THREE.PlaneGeometry(0.6, 1.9); ban.translate(0.36, 4.2, 0);
    const banGeos = [0, 1, 2].map((k) => { const g = ban.clone(); const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (k + uv.getX(j)) / 3); return g; });
    const banIdx = lamps.map(() => Math.floor(rand() * 3));
    banGeos.forEach((geo, k) => {
      const ids = lamps.map((l, i) => i).filter((i) => banIdx[i] === k && rand() < 0.85);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: bt, side: THREE.DoubleSide, roughness: 0.8 }), ids.length);
      ids.forEach((i, j) => { const m = new THREE.Matrix4(); iP.getMatrixAt(i, m); im.setMatrixAt(j, m); });
      im.castShadow = true; this.group.add(im);
    });

    // benches
    const bench = mergeGeometries([boxAt(1.8, 0.08, 0.45, 0, 0.45, 0), boxAt(1.8, 0.4, 0.06, 0, 0.75, -0.2), boxAt(0.08, 0.45, 0.4, -0.8, 0.22, 0), boxAt(0.08, 0.45, 0.4, 0.8, 0.22, 0)]);
    const mB = new THREE.MeshStandardMaterial({ color: 0x2f6a45, roughness: 0.7 });
    // JLT has its own slatted benches and covered seating in Landmarks.
    const B = (this.data.landm.benches || []).filter(([e, n]) => !(e < 0 && n < -260 && n >= -290));
    const ib = new THREE.InstancedMesh(bench, mB, B.length);
    B.forEach(([e, n], i) => { o.position.set(...[e, 0, -n]); o.rotation.set(0, Math.PI / 2, 0); o.updateMatrix(); ib.setMatrixAt(i, o.matrix); });
    ib.castShadow = true; this.group.add(ib);

    // green steel gazebos / pergolas
    for (const [e, n] of this.data.landm.gazebos || []) if (e !== -38 || n !== -262) this.group.add(gazebo(e, n));
  }

  // ---------- parked vehicles ----------
  buildVehicles() {
    const V = (this.vehicles = new Vehicles(this.group, this.nightMats)), lists = { hatch: [], sedan: [], suv: [], scooter: [], moto: [], cycle: [] };
    // Indian campus mix: mostly hatchbacks, some sedans and SUVs
    this.data.cars.forEach(([e, n, rot, c], i) => {
      let [x, z] = W(e, n);
      // a car whose footprint lies on a carriageway is moved to the kerb beside it, parallel to the road
      const k = this.kerbside(x, z, rot); if (!k) return; [x, z, rot] = k;
      lists[i % 5 === 0 ? 'suv' : i % 3 === 0 ? 'sedan' : 'hatch'].push([x, z, rot, c]);
      this.col.addPolygon(rectXZ(x, z, 1.9, 4.3, rot));
    });
    // two-wheelers lean on their side stands; three in four are scooters
    this.data.twow.forEach(([e, n, rot, c], i) => { const [x, z] = W(e, n); lists[i % 4 === 3 ? 'moto' : 'scooter'].push([x, z, rot + Math.PI / 2, c, 0.13]); });
    this.data.cyc.forEach(([e, n, rot, c]) => { const [x, z] = W(e, n); lists.cycle.push([x, z, rot, c, 0.1]); });
    V.cycles = lists.cycle;
    for (const k in lists) V.place(k, lists[k]);
  }
}

// ================= geometry helpers =================
function centroid(xz) { let x = 0, z = 0; for (const p of xz) { x += p[0]; z += p[1]; } return [x / xz.length, z / xz.length]; }
export function distSeg(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
  let t = L ? ((x - a[0]) * dx + (z - a[1]) * dz) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

// planar world UVs (top-down) or, if sides=true, a box-ish projection
function worldUV(geo, scale, sides = false) {
  const p = geo.attributes.position, n = geo.attributes.normal; const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (sides && n && Math.abs(n.getY(i)) < 0.5) { const s = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? z : x; uv[i * 2] = s / scale; uv[i * 2 + 1] = y / scale; }
    else { uv[i * 2] = x / scale; uv[i * 2 + 1] = z / scale; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// add large-scale brightness variation so tiled textures don't repeat visibly
function roadSurface(mat, wetness) {
  const macro = TX.macroNoise();
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMacro = { value: macro };
    sh.uniforms.uWetness = wetness;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos;
      uniform sampler2D uMacro;
      uniform float uWetness;
    `).replace('#include <map_fragment>', `#include <map_fragment>
      // World-space aggregate, tar patches and wet pockets cross ribbon seams.
      vec2 p = vWPos.xz;
      float large = texture2D(uMacro, p * 0.038).r;
      float small = texture2D(uMacro, p * 0.22).r;
      vec3 detail = texture2D(map, mat2(0.39, -0.28, 0.28, 0.39) * p).rgb * diffuse;
      vec3 stone = mix(diffuseColor.rgb, detail, smoothstep(0.40, 0.64, large) * 0.68);
      float lum = dot(stone, vec3(0.3, 0.59, 0.11));
      // Preserve fine aggregate under the broad tar variation.
      float grain = texture2D(uMacro, p * 1.7).r - .5;
      float asphalt = .71 + .39 * large + .19 * small + grain * .28;
      float puddle = uWetness * smoothstep(.546, .646, large * .66 + small * .34 - lum * .1 - grain * .08);
      diffuseColor.rgb = mix(stone, vec3(lum) * vec3(.99, .98, .97), .68)
        * asphalt * (1.0 - uWetness * .10 - puddle * .29);
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(clamp(.68 + .26 * roughnessFactor + .11 * grain, .8, .98), .41, puddle);
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, .57 * puddle));
    `).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      // The opaque HDR buffer's spare alpha channel marks reflective asphalt.
      gl_FragColor.a = 1.0 - puddle;
    `);
  };
  mat.customProgramCacheKey = () => 'roadSurface';
}

// ---------- ground blending (after Terrain3D's ideas) ----------
// A blend map painted over the campus (soil along road edges, leaf litter under trees) picks between grass,
// laterite soil and leaf litter; the textures blend by their own height (brighter = higher) so grass
// tufts poke through soil instead of cross-fading; every layer is de-tiled with a second, rotated sample.
const SPLAT = { uSplat: { value: null }, uSplatBox: { value: new THREE.Vector4(-340, -570, 1 / 680, 1 / 1140) }, uSoil: { value: null }, uLitter: { value: null } };
function groundSplat(mat, freq = 0.05, amount = 0.4, soilScale = 0.32) {
  const macro = TX.macroNoise();
  SPLAT.uSoil.value = TX.photo('Ground077_Color'); SPLAT.uLitter.value = TX.photo('Ground078_Color');
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMacro = { value: macro }; Object.assign(sh.uniforms, SPLAT);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; uniform sampler2D uMacro, uSplat, uSoil, uLitter; uniform vec4 uSplatBox;
      float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
      // two samples, the second rotated and rescaled, mixed by a slow noise: no visible tiling
      vec3 detile(sampler2D t, vec2 uv, float n){ vec3 a = texture2D(t, uv).rgb; vec3 b = texture2D(t, mat2(0.81, -0.59, 0.59, 0.81) * uv * 0.77 + 0.37).rgb; return mix(a, b, smoothstep(0.38, 0.62, n)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 wp = vWPos.xz;
        float n1 = texture2D(uMacro, wp * 0.021).r, n2 = texture2D(uMacro, wp * 0.13 + 0.5).r;
        #ifdef USE_MAP
          vec3 g2 = texture2D(map, mat2(0.81, -0.59, 0.59, 0.81) * vMapUv * 0.71 + 0.31).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * g2, smoothstep(0.4, 0.6, n1));
        #endif
        float mN = texture2D(uMacro, wp * ${freq.toFixed(4)}).r * 0.6 + texture2D(uMacro, wp * ${(freq * 0.23).toFixed(4)}).r * 0.4;
        diffuseColor.rgb *= mix(1.0, 0.55 + mN * 0.9, ${amount.toFixed(2)});
        // sun-dried patches
        float dry = smoothstep(0.52, 0.72, texture2D(uMacro, wp * 0.0071 + 0.2).r + (n2 - 0.5) * 0.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.08, 0.58) + vec3(0.03, 0.02, 0.0), dry * 0.75);
        vec4 sp = texture2D(uSplat, (wp - uSplatBox.xy) * uSplatBox.zw);
        float hg = lum(diffuseColor.rgb);
        vec3 soil = detile(uSoil, wp * ${soilScale.toFixed(3)}, n1); soil = mix(soil, vec3(lum(soil)), 0.3) * vec3(0.9, 0.78, 0.7);
        vec3 lit = detile(uLitter, wp * 0.42, n2) * vec3(0.95, 0.9, 0.82);
        float aS = clamp(sp.r * 1.5 - 0.25 + (lum(soil) - hg) * 1.2 + (n2 - 0.5) * 0.6, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, soil, smoothstep(0.35, 0.65, aS));
        float aL = clamp(sp.b * 1.35 - 0.2 + (lum(lit) - lum(diffuseColor.rgb)) * 1.0 + (n1 - 0.5) * 0.7, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, lit, smoothstep(0.4, 0.62, aL) * 0.9);`);
  };
  mat.customProgramCacheKey = () => 'splat' + freq + amount + soilScale;
}

function ribbon(xz, w, y, tile) {
  const pos = [], uv = [], idx = []; let along = 0;
  for (let i = 0; i < xz.length; i++) {
    const p = xz[i], prev = xz[Math.max(0, i - 1)], next = xz[Math.min(xz.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    let nx = -dz, nz = dx;
    // mitre
    let k = 1;
    if (i > 0 && i < xz.length - 1) {
      const ax = p[0] - prev[0], az = p[1] - prev[1], la = Math.hypot(ax, az) || 1;
      const cos = (-az / la) * nx + (ax / la) * nz; k = 1 / Math.max(0.5, cos);
    }
    if (i > 0) along += Math.hypot(p[0] - xz[i - 1][0], p[1] - xz[i - 1][1]);
    const h = (w / 2) * k;
    pos.push(p[0] + nx * h, y, p[1] + nz * h, p[0] - nx * h, y, p[1] - nz * h);
    uv.push(0, along / tile, w / tile, along / tile);
    if (i > 0) { const b = (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  // extend the ends a little so junctions overlap
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); fixUp(g); g.computeVertexNormals();
  // round caps at each end to close T-junction gaps
  const caps = [xz[0], xz[xz.length - 1]].map((p) => { const c = new THREE.CircleGeometry(w / 2, 16); c.rotateX(-Math.PI / 2); c.translate(p[0], y - 0.0005, p[1]); worldUV(c, tile); return c; });
  return mergeGeometries([g.toNonIndexed(), ...caps.map((c) => c.toNonIndexed())]);
}

// make all triangles face up
function fixUp(g) {
  const p = g.attributes.position, idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const ux = p.getX(b) - p.getX(a), uz = p.getZ(b) - p.getZ(a), vx = p.getX(c) - p.getX(a), vz = p.getZ(c) - p.getZ(a);
    if (uz * vx - ux * vz < 0) { idx[i + 1] = c; idx[i + 2] = b; }
  }
}

function kerbStrip(pts) {
  const geos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
    const g = new THREE.BoxGeometry(0.24, 0.18, L * 0.98); const ang = Math.atan2(bx - ax, bz - az);
    // u along the strip -> stripes every 1 m
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 0.5 + (i % 2) * 0.5);
    g.rotateY(ang); g.translate((ax + bx) / 2, 0.09, (az + bz) / 2); geos.push(g);
  }
  return mergeGeometries(geos);
}

function flatPoly(outer, y, holes = [], tile = 4) {
  const vectors = ring => ring.map(([x, z]) => new THREE.Vector2(x, z));
  const faces = THREE.ShapeUtils.triangulateShape(vectors(outer), holes.map(vectors));
  const xz = outer.concat(...holes);
  const pos = [], idx = [];
  xz.forEach(([x, z]) => pos.push(x, y, z));
  for (const [a, b, c] of faces) {
    const ux = xz[b][0] - xz[a][0], uz = xz[b][1] - xz[a][1], vx = xz[c][0] - xz[a][0], vz = xz[c][1] - xz[a][1];
    if (uz * vx - ux * vz < 0) idx.push(a, c, b); else idx.push(a, b, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals(); worldUV(g, tile);
  return g.toNonIndexed();
}

// vertical walls around a polygon with facade UVs (u = metres / bay, v = height / floor)
function extrudeWalls(xz, y0, y1, bay, fh, both = false) {
  const geos = []; let run = 0;
  for (let i = 0; i < xz.length; i++) {
    const a = xz[i], b = xz[(i + 1) % xz.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.01) continue;
    const g = wallQuad(a, b, y0, y1, bay, fh, run, xz, both); run += L; geos.push(g);
  }
  return mergeGeometries(geos);
}

function wallQuad(a, b, y0, y1, bay, fh, u0 = 0, poly = null, both = false) {
  let A = a, B = b;
  if (poly) {
    // outward normal (-dz, dx) for order A->B; flip if it points inside
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const mx = (a[0] + b[0]) / 2 - (dz / L) * 0.05, mz = (a[1] + b[1]) / 2 + (dx / L) * 0.05;
    if (Collision.inside(poly, mx, mz)) { A = b; B = a; }
  }
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const pos = [A[0], y0, A[1], B[0], y0, B[1], B[0], y1, B[1], A[0], y1, A[1]];
  const uv = [u0 / bay, y0 / fh, (u0 + L) / bay, y0 / fh, (u0 + L) / bay, y1 / fh, u0 / bay, y1 / fh];
  const idx = both ? [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g.toNonIndexed();
}

function palmCrownGeometry() {
  const geos = [];
  for (let i = 0; i < 13; i++) {
    const g = new THREE.PlaneGeometry(1.1, 4.2, 1, 6); g.translate(0, 2.1, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, -0.09 * y * y); }
    g.rotateX(-R(0.4, 1.1) - (i % 3) * 0.29); g.rotateY((i / 13) * Math.PI * 2 + R(-0.2, 0.2));
    g.computeVertexNormals(); geos.push(g);
  }
  return mergeGeometries(geos);
}

// parked car: extruded side profile (sedan / suv / hatch) with glass cabin, wheels and lights

function boxAt(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function rectXZ(x, z, w, l, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
}

function gazebo(e, n) {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x2e6b46, roughness: 0.6, metalness: 0.3 });
  for (const [x, z] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), m); p.position.set(x, 1.3, z); g.add(p); }
  for (let i = -2; i <= 2; i += 0.4) { const s = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.06, 0.12), m); s.position.set(0, 2.65, i); g.add(s); }
  g.position.set(e, 0, -n); g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
