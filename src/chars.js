// Character loading, recolouring and animation (Quaternius CC0 characters with
// clips retargeted from the Universal Animation Library; see tools/retarget.py).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // GLBs are packed by tools/pack.mjs
const templates = new Map();
let clips = [];

export const MODELS = ['Suit_Female', 'Suit_Male', 'Worker_Male', 'Chef_Male', 'Casual_Male', 'Casual2_Male', 'Casual3_Male',
  'Casual_Female', 'Casual2_Female', 'Casual3_Female', 'Casual_Bald', 'OldClassy_Male', 'Doctor_Female_Young'];

// Hero characters: AI-generated (concept sheet -> Tripo -> auto-rig), carrying their own
// textures and their own retargeted clips (tools/retarget_mixamo.py).
export const HEROES = ['Hero_Girl', 'Hero_Arjun'];

export async function loadCharacters(onProgress = () => {}) {
  const files = [...MODELS, ...HEROES, 'anims']; let done = 0;
  await Promise.all(files.map(async (name) => {
    const g = await loader.loadAsync(`assets/characters/${name}.glb`);
    if (name === 'anims') { clips = g.animations; holdTracks(clips); }
    else {
      const hero = HEROES.includes(name); if (hero) holdTracks(g.animations);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        if (hero) {
          // Keep the authored variation on hair, cloth and skin, but constrain
          // the glossy values in the packed map to a matte dielectric range.
          const m = o.material;
          m.metalness = 0; m.metalnessMap = null;
          m.envMapIntensity = 0.55;
          m.roughness = m.roughnessMap ? 1 : 0.73;
          if (m.roughnessMap) m.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
              #include <roughnessmap_fragment>
              roughnessFactor = mix(0.51, 0.94, roughnessFactor);
            `);
          };
          m.needsUpdate = true;
        }
      });
      const box = new THREE.Box3().setFromObject(g.scene);
      templates.set(name, { scene: g.scene, height: box.max.y - box.min.y, clips: hero ? g.animations : null, hero });
    }
    onProgress(++done / files.length);
  }));
}

// A track with a single key (a bone the clip holds still, like the retargeted collarbones) is not written by
// the mixer, so that bone kept whatever pose the last code left it in and every clip's arms hung off the wrong
// shoulder. Give such tracks a second key at the clip's end so they are applied like any other.
function holdTracks(list) {
  for (const c of list || []) for (const t of c.tracks) {
    if (t.times.length !== 1) continue;
    const n = t.values.length, v = new t.values.constructor(n * 2); v.set(t.values); v.set(t.values, n);
    t.times = new t.times.constructor([0, Math.max(c.duration, 1e-3)]); t.values = v;
  }
}

export function clip(name) { return clips.find((c) => c.name === name); }

// Skin tones and clothing palettes seen around campus (from the owner's notes)
const SKIN = ['#8d5a3b', '#a8724f', '#c08a64', '#7a4b31', '#b57b55', '#94603f'];
const HAIR = ['#120d0a', '#1b1410', '#2a1d14', '#0d0d0d'];
const TOPS = ['#1c2a48', '#121417', '#2b3b5c', '#5b2a86', '#c0392b', '#e67e22', '#d6578a', '#f0ece2', '#2e6b46', '#6d6f73', '#3a4d7a', '#8b1e3f'];
const BOTTOMS = ['#1d2026', '#23324d', '#3b3f45', '#4a3b2e', '#2a2c30', '#5a5f66'];
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];

function lin(hex) { return new THREE.Color(hex); }

// Recolour a cloned character. look: {skin, hair, top, bottom, ...overrides by material name}
function recolour(root, look) {
  const cache = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      const n = m.name;
      if (cache.has(n)) return cache.get(n);
      const c = m.clone(); c.roughness = 0.82; c.metalness = 0;
      let col = look[n];
      if (!col) {
        if (n === 'Skin') col = look.skin;
        else if (n === 'Hair') col = look.hair;
        else if (['Shirt', 'Clothes', 'Main'].includes(n)) col = look.top;
        else if (['Pants', 'Black', 'DarkClothes'].includes(n)) col = look.bottom;
      }
      if (col) c.color = lin(col);
      if (n === 'Face') { c.color = lin('#f4efe6'); c.roughness = 0.4; }
      cache.set(n, c); return c;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}

// One draw call per person instead of one per material: the (untextured) parts share a
// skeleton, so their geometry is merged and each part's colour moves into vertex colours.
const PEOPLE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
function mergeParts(root) {
  const parts = []; root.traverse((o) => { if (o.isSkinnedMesh && !Array.isArray(o.material) && !o.material.map) parts.push(o); });
  const sameBones = (a, b) => a.bones.length === b.bones.length && a.bones.every((x, i) => x === b.bones[i]);
  if (parts.length < 2 || parts.some((p) => !sameBones(p.skeleton, parts[0].skeleton) || p.parent !== parts[0].parent || !p.bindMatrix.equals(parts[0].bindMatrix))) return;
  const keep = ['position', 'normal', 'skinIndex', 'skinWeight'];
  const geos = parts.map((p) => {
    const g = new THREE.BufferGeometry();
    for (const k of keep) g.setAttribute(k, p.geometry.attributes[k]);
    if (p.geometry.index) g.setIndex(p.geometry.index);
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = p.material.color;
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  const merged = mergeGeometries(geos); if (!merged) return;
  const p0 = parts[0], sm = new THREE.SkinnedMesh(merged, PEOPLE_MAT);
  sm.position.copy(p0.position); sm.quaternion.copy(p0.quaternion); sm.scale.copy(p0.scale);
  sm.castShadow = p0.castShadow; sm.receiveShadow = p0.receiveShadow;
  p0.parent.add(sm); sm.bind(p0.skeleton, p0.bindMatrix);
  for (const p of parts) p.parent.remove(p);
}

const ARM_TUCK = -0.16, _fwd = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qd = new THREE.Quaternion();
const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _pc = new THREE.Vector3();
const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _vd = new THREE.Vector3();
const _qg1 = new THREE.Quaternion(), _qg2 = new THREE.Quaternion(), _qs1 = new THREE.Quaternion(), _qs2 = new THREE.Quaternion();
const STEADY = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'], STEADY_HEAD = ['Neck', 'Head'], LEAN_IN = new Set(['SitWrite', 'SitTea']), SITS = new Set(['SitIdle', 'SitTalk', 'SitWrite', 'SitTea', 'SitClap']);
const RELAX = [['LeftUpLeg', 0.8], ['RightUpLeg', 0.8], ['LeftLeg', 0.85], ['RightLeg', 0.85], ['LeftFoot', 0.7], ['RightFoot', 0.7],
  ['Hips', 0.5], ['Spine', 0.6], ['Spine1', 0.6], ['Spine2', 0.5], ['Neck', 0.4], ['LeftForeArm', 0.45], ['RightForeArm', 0.45]];

export function randomLook(r = Math.random, female = false) {
  return { skin: pick(SKIN, r), hair: pick(HAIR, r), top: pick(TOPS, r), bottom: pick(BOTTOMS, r), Belt: '#2a1d14', female };
}

// A posable, animatable character instance.
const GAITS = new Set(['Walk', 'WalkBrisk', 'WalkFormal', 'Jog', 'Sprint']);
const GAIT_DROP = { Walk: 0.083, WalkBrisk: 0.083 };   // metres the walk floats above the ground (measured: lowest ankle 0.10 vs 0.02 standing)
export class Character {
  constructor(model, { height = null, look = null, merge = true } = {}) {
    const t = templates.get(model);
    if (!t) throw new Error('model not loaded: ' + model);
    this.model = model;
    this.root = new THREE.Group();
    this.mesh = skClone(t.scene);
    const female = /Female/.test(model);
    const H = height || (female ? 1.6 : 1.71);
    this.mesh.scale.setScalar(H / t.height);
    this.root.add(this.mesh);
    this.root.userData.height = H;
    this.clips = t.clips;
    if (!t.hero) { recolour(this.mesh, look || randomLook(Math.random, female)); if (merge) mergeParts(this.mesh); }
    this.mixer = new THREE.AnimationMixer(this.mesh);
    this.actions = {}; this.current = null; this.currentName = '';
    this.bones = {};
    this.mesh.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    // bind pose, used to tidy the standing idle (see relaxIdle)
    this.rest = {}; for (const [n, b] of Object.entries(this.bones)) this.rest[n] = { q: b.quaternion.clone(), p: b.position.clone() };
    this.footRest = null; this.measureFeet();
    // the stock students and staff have cartoon-sized heads next to the heroes: shrink the head (the clips key
    // bone scale, so update() re-applies it after the mixer)
    // heroes sit still and upright (see steadySit): the spine chain's bind-pose rotation relative to the root
    if (t.hero) { this.steady = true; this.snap = Object.values(this.bones).map((b) => [b, b.quaternion.clone(), b.position.clone()]); this.root.updateMatrixWorld(true); this.restRel = {};
      for (const n of STEADY) { const b = this.bones[n] || this.bones['mixamorig' + n]; if (b) this.restRel[n] = b.getWorldQuaternion(new THREE.Quaternion()); } }
    if (!t.hero) { this.head = this.bones.Head || this.bones.mixamorigHead || this.bones['mixamorig:Head']; if (this.head) { this.headK = 0.64; this.head.scale.setScalar(this.headK); } }
  }

  // The library idle is a wide, slightly crouched stance; on a slim figure it reads as hunched.
  // Pull legs, spine and elbows towards the bind pose (straight legs under the hips, upright back),
  // scaled by how much the idle clip is currently playing, so walking is never affected.
  relaxIdle(name = 'Idle') {
    const a = this.actions[name]; if (!a) return;
    const w = a.getEffectiveWeight(); if (w < 0.01) return;
    const bone = (n) => this.bones[n] || this.bones['mixamorig' + n] || this.bones['mixamorig:' + n];
    for (const [n, k] of RELAX) {
      const b = bone(n), r = b && this.rest[b.name]; if (!r) continue;
      b.quaternion.slerp(r.q, k * w);
    }
    // tuck the upper arms in a little (rotate about the body's forward axis, in each arm's parent space)
    this.root.updateMatrixWorld(true);
    for (const [n, sgn] of [['LeftArm', 1], ['RightArm', -1]]) {
      const b = bone(n); if (!b || !b.parent) continue;
      _fwd.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_qa));
      b.parent.getWorldQuaternion(_qb).invert(); _fwd.applyQuaternion(_qb).normalize();
      b.quaternion.premultiply(_qd.setFromAxisAngle(_fwd, sgn * ARM_TUCK * w));
    }
    const hips = bone('Hips'), rh = hips && this.rest[hips.name];
    if (rh) hips.position.y += (rh.p.y - hips.position.y) * 0.85 * w;
    // Straightening the legs moves the feet; pin the lowest ankle back to its bind-pose height above the
    // ground so she never sinks into (or floats above) the floor while standing.
    if (hips && hips.parent && this.footRest != null) {
      this.root.updateMatrixWorld(true);
      const lf = bone('LeftFoot'), rf = bone('RightFoot'); if (!lf || !rf) return;
      const low = Math.min(lf.getWorldPosition(_pa).y, rf.getWorldPosition(_pb).y);
      const dy = (this.root.getWorldPosition(_pc).y + this.footRest - low) * w;
      if (Math.abs(dy) > 1e-4) {
        hips.getWorldPosition(_pa); _pa.y += dy; hips.parent.worldToLocal(_pa); hips.position.copy(_pa);
      }
    }
  }

  // The retargeted locomotion clips carry two faults: the walk floats (ankles never come below ~10 cm, so she
  // walks on air and the body jumps up when she sets off), and every gait lifts the collarbones (a shrug).
  // After the mixer has posed her: ease the collarbones back to the bind pose and drop the hips by the
  // walk's float, both scaled by how much those clips are playing, so the idle -> walk blend stays level.
  fixGait(drop = GAIT_DROP, shrug = 1) {
    let d = 0, w = 0, idle = 0;
    for (const [n, a] of Object.entries(this.actions)) { const e = a.getEffectiveWeight(); if (e < 0.005) continue; if (drop[n]) d += drop[n] * e; if (GAITS.has(n)) w += e; if (n === 'Idle') idle = e; }
    const bone = (n) => this.bones[n] || this.bones['mixamorig' + n] || this.bones['mixamorig:' + n];
    // the collarbones' pose while standing is the target (sampled the first time she stands fully in Idle)
    if (!this.calmShoulders && idle > 0.99) this.calmShoulders = ['LeftShoulder', 'RightShoulder'].map((n) => bone(n)?.quaternion.clone());
    if (w < 0.01 && d < 1e-4) return;
    // lower the collarbones, but keep each upper arm's animated world rotation: the swing stays as the clip has it
    // (re-parenting the arm onto a rotated collarbone is what pulled the arms stiffly behind her)
    if (shrug > 0 && w > 0.01) {
      this.root.updateMatrixWorld(true);
      ['Left', 'Right'].forEach((side, i) => {
        const sh = bone(side + 'Shoulder'), arm = bone(side + 'Arm'), q = this.calmShoulders?.[i] || (sh && this.rest[sh.name]?.q);
        if (!sh || !arm || !q) return;
        arm.getWorldQuaternion(_qg1); const fore = bone(side + 'ForeArm'); fore?.getWorldPosition(_pb);
        // only take the lift out: swing the collarbone so the shoulder joint sits at the standing height, keeping
        // the clip's forward/back set (a full return to the standing pose pinched the arms in behind her back)
        const v = _va.copy(arm.position).applyQuaternion(sh.quaternion), vc = _vb.copy(arm.position).applyQuaternion(q);
        sh.parent.getWorldQuaternion(_qg2).invert(); const up = _vc.set(0, 1, 0).applyQuaternion(_qg2);
        const L = v.length(), t = _vd.copy(v).addScaledVector(up, vc.dot(up) - v.dot(up)).setLength(L);
        _qg2.setFromUnitVectors(v.normalize(), t.normalize());
        sh.quaternion.premultiply(_qs1.identity().slerp(_qg2, shrug * Math.min(1, w))); sh.updateMatrixWorld(true);
        sh.getWorldQuaternion(_qg2).invert(); arm.quaternion.copy(_qg2.multiply(_qg1));
        // and aim the upper arm back at the elbow the clip had, so the arm swings out a little from the lowered
        // shoulder instead of dropping into her side (and the bag)
        if (fore) {
          arm.updateMatrixWorld(true); arm.getWorldPosition(_pa); fore.getWorldPosition(_pc);
          const d1 = _va.copy(_pc).sub(_pa).normalize(), d2 = _vb.copy(_pb).sub(_pa).normalize();
          _qg2.setFromUnitVectors(d1, d2).multiply(arm.getWorldQuaternion(_qs1));
          sh.getWorldQuaternion(_qs1).invert(); arm.quaternion.copy(_qs1.multiply(_qg2));
        }
      });
    }
    const hips = bone('Hips');
    if (d > 1e-4 && hips?.parent) { this.root.updateMatrixWorld(true); hips.getWorldPosition(_pa); _pa.y -= d; hips.parent.worldToLocal(_pa); hips.position.copy(_pa); }
  }

  // ankle height above the character's origin in the bind pose (feet flat on the ground)
  measureFeet() {
    const bone = (n) => this.bones[n] || this.bones['mixamorig' + n] || this.bones['mixamorig:' + n];
    const lf = bone('LeftFoot'), rf = bone('RightFoot'); if (!lf || !rf) return;
    this.root.updateMatrixWorld(true);
    this.footRest = Math.min(lf.getWorldPosition(_pa).y, rf.getWorldPosition(_pb).y) - this.root.getWorldPosition(_pc).y;
  }

  action(name) {
    if (!this.actions[name]) {
      const c = (this.clips && this.clips.find((k) => k.name === name)) || clip(name); if (!c) return null;
      this.actions[name] = this.mixer.clipAction(c);
    }
    return this.actions[name];
  }

  // crossfade to a looping or one-shot clip
  play(name, { fade = 0.25, once = false, speed = 1, clamp = true } = {}) {
    if (this.currentName === name && !once) { if (this.current) this.current.timeScale = speed; return this.current; }
    const a = this.action(name); if (!a) return null;
    a.reset(); a.timeScale = speed; a.enabled = true;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = clamp;
    if (this.current && this.current !== a) { a.crossFadeFrom(this.current, fade, true); }
    a.play();
    this.current = a; this.currentName = name;
    return a;
  }

  // freeze in a pose (used for statues)
  pose(name, t = 0.3) {
    const a = this.action(name); if (!a) return;
    a.play(); this.mixer.setTime(a.getClip().duration * t);
  }

  // The mixer only writes a bone when its animated value changes, so a bone a clip holds still (collarbones in
  // the walk, arms in a seated pose) keeps any correction or IK laid on it afterwards, frame after frame, and
  // the next clip's arms then hang off the wrong collarbone. For the heroes (who get those corrections) put
  // every bone back to what the mixer last gave it before it runs again.
  update(dt) {
    const snap = this.snap;
    if (snap) for (const e of snap) { e[0].quaternion.copy(e[1]); e[0].position.copy(e[2]); }
    this.mixer.update(dt);
    if (snap) for (const e of snap) { e[1].copy(e[0].quaternion); e[2].copy(e[0].position); }
    if (this.headK) this.head.scale.setScalar(this.headK); if (this.steady) this.steadySit();
  }

  // The seated clips rock the hips back and forth and let the back and head slump. Once a seated clip is fully
  // in: hold the hips where they were when it settled, and stand the spine, neck and head up as in the bind
  // pose (in world terms, relative to the character), so she sits still with a straight back; arms keep the clip.
  steadySit() {
    const a = this.current, n = this.currentName;
    if (!a || !SITS.has(n) || a.getEffectiveWeight() < 0.98 || this.noSteady) { this.sitHold = null; return; }
    const bone = (k) => this.bones[k] || this.bones['mixamorig' + k];
    const hips = bone('Hips'); if (!hips) return;
    if (!this.sitHold || this.sitHold.name !== n) this.sitHold = { name: n, q: hips.quaternion.clone(), p: hips.position.clone() };
    hips.quaternion.copy(this.sitHold.q); hips.position.copy(this.sitHold.p);
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(_qs2);
    const rootQ = _qs2.clone();
    // the writing and tea poses lean in over a desk or a table with the forearms on it: keep that lean (standing
    // the back up lifts her hands off the table and up past her head) and only hold the neck and head steady
    for (const k of LEAN_IN.has(n) ? STEADY_HEAD : STEADY) {
      const b = bone(k), r = this.restRel[k]; if (!b || !r || !b.parent) continue;
      b.parent.getWorldQuaternion(_qs1).invert(); b.quaternion.copy(_qs1.multiply(_qs2.copy(rootQ).multiply(r))); b.updateMatrixWorld(true);
    }
  }
}

// Factory used by landmarks for statues: returns a posed, static Object3D
export function statue(model, clipName, t) {
  try {
    const c = new Character(model, { merge: false }); // landmarks re-skin statue parts by material name
    c.pose(clipName, t);
    c.root.userData.height = c.root.userData.height || 1.6;
    return c.root;
  } catch (e) { console.warn(e); return null; }
}
