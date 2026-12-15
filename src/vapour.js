// One draw per room for both wisps and denser clouds. Keep a fixed pool,
// with motion evaluated from birth time so the same drift survives low fps.
import * as T from 'three';

const viewport = new T.Vector4();
const vertexShader = `
  attribute vec3 shape;
  varying vec2 density;
  uniform float scalePx;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    density = shape.yz;
    gl_PointSize = clamp(shape.x * scalePx * projectionMatrix[1].y / max(.05, -p.z), 1., 180.);
    gl_Position = projectionMatrix * p;
  }`;
const fragmentShader = `
  varying vec2 density;
  void main() {
    vec2 q = gl_PointCoord * 2. - 1.;
    float t = density.y;
    q.x += .17 * sin(q.y * 4. + t) + .08 * sin(q.y * 9. - t);
    float edge = length(q * vec2(1.36, 1.));
    float core = 1. - smoothstep(.03, .95, edge);
    float fold = .69 + .31 * sin(9. * q.x + 2. * sin(q.y * 4. + t) + t);
    float a = density.x * core * fold;
    if (a < .002) discard;
    gl_FragColor = vec4(vec3(.83,.855,.90), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Smoke {
  constructor(scene, max = 160) {
    this.pool = Array.from({ length: max }, () => ({ at: new T.Vector3(), v: new T.Vector3(), life: 0 }));
    this.next = this.n = this.time = 0;
    const g = new T.BufferGeometry();
    for (const key of ['position', 'shape']) g.setAttribute(key,
      new T.BufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage));
    const scalePx = { value: 360 };
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { scalePx }, vertexShader, fragmentShader });
    this.points = new T.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 5;
    this.points.onBeforeRender = r => { scalePx.value = r.getCurrentViewport(viewport).w * .5; };
    scene.add(this.points);
  }

  emit(at, v, style, age = 0) {
    const p = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    p.at.copy(at); p.v.copy(v);
    p.style = style;
    p.age = age;
    p.life = style.life * (.92 + .16 * Math.random());
    p.phase = this.time * 2.1 + at.x * 7 + at.z * 3 + Math.random() * .32;
  }

  clear() {
    for (const p of this.pool) p.life = 0;
    this.points.visible = false;
    this.n = 0;
  }

  update(dt) {
    this.time += dt;
    const g = this.points.geometry;
    const { position, shape } = g.attributes;
    let n = 0;
    for (const p of this.pool) {
      if (!p.life || p.age >= p.life) continue;
      const t = p.age += dt;
      if (t >= p.life) continue;
      const f = t / p.life, k = (1 - Math.exp(-1.55 * t)) / 1.55;
      const phase = p.phase + t * 4.5, curl = f * (.036 + p.style.grow * .17);
      position.setXYZ(n, p.at.x + k * p.v.x + curl * (Math.sin(phase) + .52),
        p.at.y + k * p.v.y + (t - k) * .178,
        p.at.z + k * p.v.z + curl * Math.cos(phase * .83));
      const alpha = p.style.alpha * Math.min(1, t * 12) * (1 - f) ** 1.55;
      shape.setXYZ(n++, p.style.size + p.style.grow * f, alpha, phase * .64);
    }
    this.n = n;
    g.setDrawRange(0, n);
    this.points.visible = n > 0;
    if (n) position.needsUpdate = shape.needsUpdate = true;
  }
}

const kettle = { size: .064, grow: .31, life: 2.7, alpha: .22 };
const glass = { size: .026, grow: .128, life: 1.62, alpha: .18 };
const up = new T.Vector3(0, .17, 0);
export class Steam {
  constructor(scene, spots, low) {
    this.smoke = new Smoke(scene, low ? 140 : 240);
    this.sources = spots.map((at, i) => ({
      at, style: i ? glass : kettle, period: (low ? 1.5 : 1) / (i ? 19 : 29), elapsed: 0,
    }));
  }
  update(dt, viewer) {
    let active = false;
    for (const s of this.sources) {
      if (!viewer || s.at.distanceToSquared(viewer) > 30 ** 2) continue;
      active = true;
      s.elapsed += dt;
      while (s.elapsed >= s.period) {
        s.elapsed -= s.period;
        this.smoke.emit(s.at, up, s.style, s.elapsed - dt);
      }
    }
    if (active || this.smoke.n) this.smoke.update(dt);
  }
}
