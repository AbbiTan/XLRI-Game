// Character loading, recolouring and animation (Quaternius CC0 characters with
// clips retargeted from the Universal Animation Library; see tools/retarget.py).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader();
const templates = new Map();
let clips = [];

export const MODELS = ['Suit_Female', 'Suit_Male', 'Worker_Male', 'Chef_Male', 'Casual_Male', 'Casual2_Male', 'Casual3_Male',
  'Casual_Female', 'Casual2_Female', 'Casual3_Female', 'Casual_Bald', 'OldClassy_Male', 'Doctor_Female_Young'];

// Hero characters: AI-generated (concept sheet -> Tripo -> auto-rig), carrying their own
// textures and their own retargeted clips (tools/retarget_mixamo.py).
export const HEROES = ['Hero_Girl'];

export async function loadCharacters(onProgress = () => {}) {
  const files = [...MODELS, ...HEROES, 'anims']; let done = 0;
  await Promise.all(files.map(async (name) => {
    const g = await loader.loadAsync(`assets/characters/${name}.glb`);
    if (name === 'anims') clips = g.animations;
    else {
      const hero = HEROES.includes(name);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.frustumCulled = false;
        if (hero) { // AI PBR maps come out glossy; keep the cloth matte for the painted look
          const m = o.material; m.metalness = 0; m.metalnessMap = null; m.roughnessMap = null; m.roughness = 0.92;
          m.envMapIntensity = 0.55; m.needsUpdate = true;
        }
      });
      const box = new THREE.Box3().setFromObject(g.scene);
      templates.set(name, { scene: g.scene, height: box.max.y - box.min.y, clips: hero ? g.animations : null, hero });
    }
    onProgress(++done / files.length);
  }));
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

export function randomLook(r = Math.random, female = false) {
  return { skin: pick(SKIN, r), hair: pick(HAIR, r), top: pick(TOPS, r), bottom: pick(BOTTOMS, r), Belt: '#2a1d14', female };
}

// A posable, animatable character instance.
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

  update(dt) { this.mixer.update(dt); }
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
