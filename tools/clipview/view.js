// Clip viewer for checking retargeted animations: clipview.html?glb=<url>
// window.show(clip, t, yawDeg) poses the character; window.clips lists the clip names.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); document.body.appendChild(r.domElement);
r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd9d4c8);
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 50);
scene.add(new THREE.HemisphereLight(0xffffff, 0x887766, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(2, 4, 3); scene.add(sun);
const grid = new THREE.GridHelper(6, 12, 0x777777, 0xaaaaaa); scene.add(grid);
const url = new URLSearchParams(location.search).get('glb');
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
const holder = new THREE.Group(); holder.add(g.scene); scene.add(holder);
const mixer = new THREE.AnimationMixer(g.scene);
window.clips = g.animations.map((a) => `${a.name}:${a.duration.toFixed(2)}`);
window.show = (name, t, yaw = 90, dist = 4.2) => {
  mixer.stopAllAction();
  const c = g.animations.find((a) => a.name === name); const a = mixer.clipAction(c); a.play(); mixer.setTime(t);
  holder.rotation.y = THREE.MathUtils.degToRad(yaw);
  const box = new THREE.Box3().setFromObject(g.scene), h = box.max.y - box.min.y;
  cam.position.set(0, 0.95, dist); cam.lookAt(0, 0.85, 0);
  r.render(scene, cam); return h;
};
window.ready = true;
