import * as THREE from 'three';
import campus from './data/campus.json';

// Read the existing road centrelines. The overlays never write to the map.
// Campus metres, east and north. The first point is the start line.
const road = name => campus.roads.find(r => r.name === name).pts;
const avenue = road('Main avenue');
const library = road('Library drive loop');
const tata = road('Tata south road');
const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const COURSES = [
  {
    id: 'library', name: 'Library loop', ride: true, poster: 'c2_01_library_road',
    points: [...avenue.slice(0, 5), ...library, ...avenue.slice(0, 3).reverse()],
  },
  {
    id: 'tata', name: 'Tata sprint', ride: false, poster: 'c1_08_tata_auditorium',
    points: [tata[0], midpoint(tata[0], tata[1]), tata[1], tata[2], midpoint(tata[2], tata[3])],
  },
];

export function elapsedTime(seconds) {
  const ticks = Math.round(seconds * 100);
  const min = Math.floor(ticks / 6000);
  const sec = String(Math.floor(ticks / 100) % 60).padStart(2, '0');
  return `${min}:${sec}.${String(ticks % 100).padStart(2, '0')}`;
}

export function courseLength(course) {
  let total = 0;
  for (let i = 1; i < course.points.length; i++) {
    const [x, y] = course.points[i], [px, py] = course.points[i - 1];
    total += Math.hypot(x - px, y - py);
  }
  return Math.round(total);
}

// One translucent beacon moves along the route. Its radius is also the
// arrival radius, so passing through the visible edge always counts.
const RADIUS = 3.6;
export class Trial {
  constructor(scene, hud, audio, store) {
    this.hud = hud;
    this.audio = audio;
    this.store = store;
    this.course = null;
    this.timer = document.getElementById('trial-time');
    this.gate = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, 2.4, 56, 1, true),
      new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 vUv;
          void main(){
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying vec2 vUv;
          void main(){
            float band = 1.0 - smoothstep(0.025, 0.045, vUv.y);
            float ticks = step(0.9, fract(vUv.x * 40.0)) * (1.0 - smoothstep(0.08, 0.18, vUv.y));
            float glow = 0.36 * pow(1.0 - vUv.y, 4.0);
            gl_FragColor = vec4(vec3(1.8, 0.81, 0.11), band + ticks + glow);
          }`,
      }));
    this.gate.visible = false;
    scene.add(this.gate);
  }

  start(course) {
    this.course = course;
    this.index = 1;
    this.elapsed = 0;
    this.running = false;
    this.gate.visible = true;
    this.timer.hidden = false;
    this.timer.textContent = elapsedTime(0);
    this.target();
  }

  target() {
    const { name, points } = this.course;
    const [x, north] = points[this.index];
    this.gate.position.set(x, 1.29, -north);
    this.hud.chapter(name, `${this.index - 1} / ${points.length - 1}`);
    this.hud.setBlip(x, -north);
    this.hud.setRoute(points.slice(this.index - 1).map(([e, n]) => [e, -n]));
  }

  update(dt, player) {
    if (!this.running && Math.abs(player.speed) < 0.1) return;
    if (!this.running) this.hud.objective(null);
    this.running = true;
    this.elapsed += dt;
    this.timer.textContent = elapsedTime(this.elapsed);
    const pos = this.gate.position;
    if (Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z) > RADIUS) return;
    this.index++;
    if (this.index < this.course.points.length) {
      this.audio.checkpoint();
      this.target();
      return;
    }

    const key = 'trial.' + this.course.id;
    const best = this.store.get(key, Infinity);
    const record = this.elapsed < best;
    if (record) this.store.set(key, this.elapsed);
    this.audio.complete();
    this.hud.banner(record ? 'Personal best' : 'Finish', this.course.name,
      elapsedTime(this.elapsed) + (record ? '' : ' · Best ' + elapsedTime(best)), 5500);
    this.stop();
  }

  stop() {
    this.course = null;
    this.timer.hidden = true;
    this.gate.visible = false;
    this.hud.setRoute(null);
    this.hud.setBlip(null);
    this.hud.chapter('Free roam', '');
    this.hud.objective(null);
  }
}
