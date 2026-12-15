// Particle effects with three.quarks (one batched renderer, a few draw calls in all):
//  - dust kicked up by her feet when she runs, or walks on bare soil
//  - leaves drifting down near trees
//  - steam over the chai glasses at Bishu
//  - confetti when a chapter is complete
import * as THREE from 'three';
import {
  BatchedRenderer, ParticleSystem, RenderMode, ConstantValue, IntervalValue, ConstantColor, RandomColor, Vector4, Vector3 as QV3,
  SphereEmitter, ConeEmitter, PointEmitter, SizeOverLife, ColorOverLife, RotationOverLife, ApplyForce, Noise,
  PiecewiseBezier, Bezier, Gradient,
} from 'three.quarks';

function sprite(draw, size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const PUFF = () => sprite((g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
// a dry leaf: pointed tip, round base, darker rim and a midrib with a few veins (tinted per particle)
const LEAF = () => sprite((g, s) => {
  g.translate(s / 2, s / 2); g.rotate(0.5);
  const L = s * 0.44, W = s * 0.2;
  const path = () => { g.beginPath(); g.moveTo(0, -L); g.bezierCurveTo(W * 1.25, -L * 0.45, W * 1.1, L * 0.55, 0, L * 0.82); g.bezierCurveTo(-W * 1.1, L * 0.55, -W * 1.25, -L * 0.45, 0, -L); };
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, L); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e6e1d6'); gr.addColorStop(1, '#a89f8c');
  path(); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(90,80,60,0.55)'; g.lineWidth = s * 0.025; g.beginPath(); g.moveTo(0, -L * 0.92); g.lineTo(0, L); g.stroke();
  g.lineWidth = s * 0.012; for (let i = -3; i <= 3; i++) { const y = i * L * 0.2; g.beginPath(); g.moveTo(0, y); g.lineTo(W * 0.75, y - L * 0.14); g.moveTo(0, y); g.lineTo(-W * 0.75, y - L * 0.14); g.stroke(); }
}, 128);
const PAPER = () => sprite((g, s) => { g.fillStyle = '#fff'; g.fillRect(s * 0.2, s * 0.3, s * 0.6, s * 0.4); }, 16);

const fade = (a0, a1, a2) => new Gradient([[new QV3(1, 1, 1), 0], [new QV3(1, 1, 1), 1]], [[a0, 0], [a1, 0.3], [a2, 1]]);
const grow = (a, b) => new PiecewiseBezier([[new Bezier(a, a + (b - a) / 3, a + (b - a) * 2 / 3, b), 0]]);
const mat = (map, blending = THREE.NormalBlending) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide });

export class Effects {
  constructor(scene, world, marks, quality) {
    this.world = world; this.scene = scene;
    this.batch = new BatchedRenderer(); this.batch.renderOrder = 5; scene.add(this.batch);
    const low = !quality.grass;   // the Low tier has no grass either: fewer particles there

    // footstep dust: emitted by hand, a few puffs per footfall
    this.dust = this.add({
      duration: 1, looping: true, worldSpace: true, startLife: new IntervalValue(0.7, 1.3), startSpeed: new IntervalValue(0.25, 0.7),
      startSize: new IntervalValue(0.35, 0.6), startRotation: new IntervalValue(0, 6.28),
      startColor: new ConstantColor(new Vector4(0.8, 0.64, 0.48, 0.6)), emissionOverTime: new ConstantValue(0),
      shape: new ConeEmitter({ radius: 0.12, angle: 1.2, thickness: 1 }), material: mat(PUFF()), renderMode: RenderMode.BillBoard,
    }, [new SizeOverLife(grow(0.6, 2.4)), new ColorOverLife(fade(0.0, 0.8, 0)), new ApplyForce(new QV3(0, 1, 0), new ConstantValue(0.25))]);
    this.dust.emitter.rotation.x = -Math.PI / 2;   // cone axis (local +z) points up
    this.dustT = 0;

    // leaves: a slab of air above her that sheds leaves when there are trees around
    this.leaves = this.add({
      duration: 4, looping: true, worldSpace: true, startLife: new IntervalValue(8, 12), startSpeed: new IntervalValue(0.6, 1.0),
      startSize: new IntervalValue(0.09, 0.15), startRotation: new IntervalValue(0, 6.28),
      startColor: new RandomColor(new Vector4(0.66, 0.52, 0.24, 1), new Vector4(0.42, 0.3, 0.14, 1)), emissionOverTime: new ConstantValue(0),
      shape: new ConeEmitter({ radius: 14, angle: 0.08, thickness: 1 }), material: mat(LEAF()), renderMode: RenderMode.BillBoard,
    }, [new ApplyForce(new QV3(0.8, 0, 0.35), new ConstantValue(0.06)),
      new Noise(new ConstantValue(0.6), new ConstantValue(0.9), new ConstantValue(0.3), new ConstantValue(1.2)),
      new RotationOverLife(new IntervalValue(-3, 3)), new ColorOverLife(fade(0, 1, 0.9))]);
    this.leaves.emitter.rotation.x = Math.PI / 2;    // a flat disc above her, shedding downward
    this.leafRate = low ? 8 : 18;

    // chai steam over each glass at Bishu
    this.steam = [];
    for (const p of (marks?.steamSpots || []).slice(0, low ? 2 : 4)) {
      const s = this.add({
        duration: 2, looping: true, worldSpace: true, startLife: new IntervalValue(1.6, 2.6), startSpeed: new IntervalValue(0.12, 0.25),
        startSize: new IntervalValue(0.06, 0.1), startRotation: new IntervalValue(0, 6.28),
        startColor: new ConstantColor(new Vector4(1, 1, 1, 0.45)), emissionOverTime: new ConstantValue(6),
        shape: new PointEmitter(), material: mat(PUFF()), renderMode: RenderMode.BillBoard,
      }, [new SizeOverLife(grow(0.7, 3.2)), new ColorOverLife(fade(0, 0.8, 0)), new ApplyForce(new QV3(0, 1, 0), new ConstantValue(0.18)),
        new Noise(new ConstantValue(1.5), new ConstantValue(0.25))]);
      s.emitter.position.copy(p); s.emitter.rotation.x = -Math.PI / 2; this.steam.push(s);
    }

    // confetti, one burst per celebration
    this.confetti = this.add({
      duration: 3, looping: false, worldSpace: true, autoDestroy: false, startLife: new IntervalValue(3, 4.5), startSpeed: new IntervalValue(3, 5.5),
      startSize: new IntervalValue(0.1, 0.16), startRotation: new IntervalValue(0, 6.28),
      startColor: new RandomColor(new Vector4(1, 0.2, 0.3, 1), new Vector4(0.2, 0.8, 1, 1)), emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(low ? 90 : 180), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.4, angle: 0.8, thickness: 1 }), material: mat(PAPER()), renderMode: RenderMode.BillBoard,
    }, [new ApplyForce(new QV3(0, -1, 0), new ConstantValue(3.2)), new Noise(new ConstantValue(1.2), new ConstantValue(1.6), new ConstantValue(0), new ConstantValue(2)),
      new RotationOverLife(new IntervalValue(-8, 8)), new ColorOverLife(fade(1, 1, 0))]);
    this.confetti.emitter.rotation.x = -Math.PI / 2; this.confetti.pause();
  }

  add(params, behaviors) {
    const ps = new ParticleSystem(params); behaviors.forEach((b) => ps.addBehavior(b));
    this.batch.addSystem(ps); this.scene.add(ps.emitter); return ps;
  }

  // a footfall: a puff of dust when running, or when walking on worn soil / the dusty roadside
  step(player) {
    const sp = player.speed || 0, x = player.pos.x, z = player.pos.z;
    if (this.world.onRoad?.(x, z, -1, -0.15)) return; // asphalt and paved paths: no dust
    const soil = this.world.soilAt?.(x, z) || 0;
    const amount = Math.max(sp > 3.4 ? 0.45 + (sp - 3.4) * 0.2 : 0, soil * (0.35 + sp * 0.15));
    if (amount < 0.1) return;
    this.dust.emitter.position.set(x, 0.05, z); this.dustT = 0.08; this.dustRate = 110 * amount;
  }

  // cycle skid: a dark rubber streak under the back tyre and a spray of dust
  skidMark(p, heading, speed) {
    if (!this.marks) {
      const N = 600, geo = new THREE.PlaneGeometry(0.05, 0.16); geo.rotateX(-Math.PI / 2);
      const m = new THREE.MeshBasicMaterial({ color: 0x15130f, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      this.marks = new THREE.InstancedMesh(geo, m, N); this.marks.count = 0; this.marks.frustumCulled = false; this.marks.renderOrder = 2;
      this.marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.markI = 0; this.scene.add(this.marks);
      this._mo = new THREE.Object3D();
    }
    const o = this._mo; o.position.set(p.x, p.y + 0.012, p.z); o.rotation.set(0, heading, 0); o.updateMatrix();
    this.marks.setMatrixAt(this.markI, o.matrix); this.markI = (this.markI + 1) % 600;
    this.marks.count = Math.max(this.marks.count, this.markI === 0 ? 600 : this.markI); this.marks.instanceMatrix.needsUpdate = true;
    this.dust.emitter.position.set(p.x, p.y + 0.05, p.z); this.dustT = 0.06; this.dustRate = 40 + speed * 22;
  }

  celebrate(pos) {
    this.confetti.emitter.position.set(pos.x, 1.2, pos.z); this.confetti.restart(); this.confetti.play();
  }

  update(dt, playerPos, night) {
    this.dustT -= dt; this.dust.emissionOverTime = new ConstantValue(this.dustT > 0 ? this.dustRate : 0);
    // leaves fall where trees are: count canopies within 22 m
    let near = 0; const T = this.world.treeSpots || [];
    if (playerPos && (this._lc = (this._lc || 0) + 1) % 15 === 0) {
      for (const t of T) if (Math.abs(t[0] - playerPos.x) < 22 && Math.abs(t[1] - playerPos.z) < 22) near++;
      for (const t of this.world.avenueTrees || []) if (Math.abs(t[0] - playerPos.x) < 22 && Math.abs(t[1] - playerPos.z) < 22) near++;
      this.leaves.emissionOverTime = new ConstantValue(Math.min(1, near / 4) * this.leafRate);
    }
    if (playerPos) this.leaves.emitter.position.set(playerPos.x, 8, playerPos.z);
    for (const s of this.steam) s.emitter.visible = !!playerPos && s.emitter.position.distanceToSquared(playerPos) < 60 * 60;
    this.batch.update(Math.min(dt, 0.05));
  }
}
