// A plain city bicycle (the kind parked in rows outside every hostel), built from primitives so
// its geometry matches her riding pose exactly, plus the riding rig: the Ride clip
// (Tencent HY-Motion) supplies the upper body; the hips are pinned to the saddle, the hands to
// the grips and the feet to pedals that turn with road speed, all with two-bone IK.
// Coordinates are the rider's local frame: x = her left, y up, z forward, metres.
import * as THREE from 'three';
import { twoBoneIK, grasp, fingerAxis } from './ik.js';

const WHEEL_R = 0.33, GEAR = 2.3, CRANK = 0.165;
const BB = new THREE.Vector3(0, 0.3, 0.1), REAR = new THREE.Vector3(0, WHEEL_R, -0.34), FRONT = new THREE.Vector3(0, WHEEL_R, 0.72);
const SADDLE = new THREE.Vector3(0, 0.9, -0.05), HEAD_T = new THREE.Vector3(0, 0.96, 0.52), HEAD_B = new THREE.Vector3(0, 0.78, 0.565);
const GRIP_L = new THREE.Vector3(0.25, 1.06, 0.57), GRIP_R = new THREE.Vector3(-0.25, 1.06, 0.57);
const HIPS_AT = new THREE.Vector3(0, 0.95, 0.0);   // where her hips bone sits while riding

const findBone = (bones, n) => bones[n] || bones['mixamorig' + n] || bones['mixamorig:' + n];

function tube(a, b, r, mat) {
  const len = a.distanceTo(b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true; return m;
}

function wheel(mat, tyre, spokeMat) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.018, 0.02, 8, 36), tyre); t.rotation.y = Math.PI / 2; t.castShadow = true; g.add(t);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.04, 0.008, 6, 36), mat); rim.rotation.y = Math.PI / 2; g.add(rim);
  const pos = [];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, s = i % 2 ? 0.025 : -0.025; pos.push(s, 0, 0, 0, Math.sin(a) * (WHEEL_R - 0.045), Math.cos(a) * (WHEEL_R - 0.045)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.add(new THREE.LineSegments(sg, spokeMat));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 10), mat); hub.rotation.z = Math.PI / 2; g.add(hub);
  return g;
}

export class Bike {
  constructor(color = 0x1d1f24) {
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.35, metalness: 0.8 });
    const black = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85 });
    const spokes = new THREE.LineBasicMaterial({ color: 0x8d9096 });
    this.root = new THREE.Group();
    const R = this.root;
    this.rear = wheel(steel, black, spokes); this.rear.position.copy(REAR); R.add(this.rear);
    this.steer = new THREE.Group(); this.steer.position.copy(HEAD_B); R.add(this.steer); // fork, front wheel and bars turn together
    this.front = wheel(steel, black, spokes); this.front.position.copy(FRONT).sub(HEAD_B); this.steer.add(this.front);
    const fl = (v) => v.clone().sub(HEAD_B);
    for (const s of [-1, 1]) this.steer.add(tube(fl(HEAD_B).setX(s * 0.04), fl(FRONT).setX(s * 0.05), 0.011, paint));
    this.steer.add(tube(fl(HEAD_B), fl(HEAD_T).add(new THREE.Vector3(0, 0.08, 0)), 0.014, steel));
    const bar = [new THREE.Vector3(0.3, 1.06, 0.57), new THREE.Vector3(0.14, 1.06, 0.56), new THREE.Vector3(0, 1.05, 0.55), new THREE.Vector3(-0.14, 1.06, 0.56), new THREE.Vector3(-0.3, 1.06, 0.57)].map(fl);
    for (let i = 0; i < bar.length - 1; i++) this.steer.add(tube(bar[i], bar[i + 1], 0.011, steel));
    for (const g of [GRIP_L, GRIP_R]) { const m = tube(fl(g).setX(g.x * 0.86).setY(1.06 - HEAD_B.y), fl(g).setX(g.x * 1.22).setY(1.06 - HEAD_B.y), 0.016, black); this.steer.add(m); }
    // frame (diamond), mudguards, rear carrier
    const seatTop = new THREE.Vector3(0, 0.8, -0.03);
    for (const [a, b, r] of [[BB, seatTop, 0.016], [seatTop, HEAD_T, 0.015], [BB, HEAD_B, 0.018], [HEAD_B, HEAD_T, 0.02]]) R.add(tube(a, b, r, paint));
    for (const s of [-1, 1]) { R.add(tube(BB.clone().setX(s * 0.03), REAR.clone().setX(s * 0.055), 0.009, paint)); R.add(tube(seatTop.clone().setX(s * 0.02), REAR.clone().setX(s * 0.055), 0.008, paint)); }
    R.add(tube(seatTop, SADDLE.clone().add(new THREE.Vector3(0, -0.04, 0)), 0.012, steel));
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.26), black); saddle.position.copy(SADDLE).add(new THREE.Vector3(0, -0.02, 0)); saddle.castShadow = true; R.add(saddle);
    const guard = (c, a0, a1) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R + 0.03, WHEEL_R + 0.03, 0.05, 20, 1, true, a0, a1), paint); m.rotation.z = Math.PI / 2; m.position.copy(c); return m; };
    R.add(guard(REAR, 0.2, 2.0)); this.steer.add(guard(fl(FRONT), 3.6, 1.8));
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.015, 0.32), steel); rack.position.set(0, 0.74, -0.34); R.add(rack);
    // Rear carrier stays and its reflector.
    for (const s of [-1,1]) {
      R.add(tube(new THREE.Vector3(s*.06,.74,-.48), REAR.clone().setX(s*.065), .007, steel));
      R.add(tube(new THREE.Vector3(s*.06,.74,-.18), new THREE.Vector3(s*.02,.74,-.023), .006, steel));
    }
    const reflector = new THREE.Mesh(new THREE.BoxGeometry(.093,.044,.02), new THREE.MeshStandardMaterial({color:0x8e1512,emissive:0x5e0b09}));
    reflector.position.set(0,.72,-.503); R.add(reflector);
    // drive: chainring, cranks, pedals
    this.crank = new THREE.Group(); this.crank.position.copy(BB); R.add(this.crank);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 24), steel); ring.rotation.y = Math.PI / 2; ring.position.x = -0.06; this.crank.add(ring);
    this.pedals = [];
    for (const s of [1, -1]) { // s = +1 her left
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, CRANK, 0.025), steel); arm.position.set(s * 0.085, -s * CRANK / 2, 0); this.crank.add(arm);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.06), black); ped.position.set(s * 0.13, -s * CRANK, 0); this.crank.add(ped);
      this.pedals.push(ped);
    }
    this.crank.rotation.x = 0.7; this.roll(0);
    const chain = tube(BB.clone().setX(-0.06).setY(BB.y + 0.09), REAR.clone().setX(-0.06).setY(REAR.y + 0.04), 0.004, black); R.add(chain);
    this.lean = 0; this.steerA = 0;
  }

  // roll the wheels and pedals forward by distance d (m)
  roll(d) {
    this.rear.rotation.x += d / WHEEL_R; this.front.rotation.x += d / WHEEL_R;
    this.crank.rotation.x += d / (WHEEL_R * GEAR);
    for (const pedal of this.pedals) pedal.rotation.x = -this.crank.rotation.x;
  }

  // world position of a pedal (s = +1 her left) and a grip
  gripWorld(s, out) {
    return this.steer.localToWorld(out.copy(s > 0 ? GRIP_L : GRIP_R).sub(HEAD_B));
  }
  pedalWorld(s, out) { const p = this.pedals[s > 0 ? 0 : 1]; return p.getWorldPosition(out); }
}

// parked cycles around campus (campus [E, N], bearing the bike faces)
export const PARKED = [[26.5, -311, 0], [40.5, -255.5, 300], [-108, -292, 90], [-70, -280, 0], [13, 341, 160]];

// Reet has wrist joints but no individual finger joints. Build one local
// grip morph from the two hand skin weights while the mesh is in bind pose.
// The two palm normals are measured in the exported wrist frames.
function gripMorph(c) {
  if (c.model !== 'Hero_Girl') return [];
  const targets = [];
  c.root.updateMatrixWorld(true);
  c.mesh.traverse(mesh => {
    if (!mesh.isSkinnedMesh || mesh.geometry.morphAttributes.position) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const delta = new Float32Array(position.count*3);
    const local = mesh.matrixWorld.clone().invert();
    const v = new THREE.Vector3(), bend = new THREE.Vector3();
    for (const side of ['Left','Right']) {
      const hand = c.seatPose.bones[side+'Hand'], index = mesh.skeleton.bones.indexOf(hand);
      if (index < 0) continue;
      const q = hand.getWorldQuaternion(new THREE.Quaternion()), origin = hand.getWorldPosition(new THREE.Vector3());
      const axis = fingerAxis(c, side, new THREE.Vector3()).applyQuaternion(q);
      const down = (side === 'Left' ? new THREE.Vector3(-.261,.122,.958) : new THREE.Vector3(.859,.173,.481)).normalize().applyQuaternion(q);
      for (let i = 0; i < position.count; i++) {
        let weight = 0;
        for (let j = 0; j < 4; j++) if (skinIndex.getComponent(i,j) === index) weight += skinWeight.getComponent(i,j);
        if (!weight) continue;
        v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).sub(origin);
        const length = v.dot(axis)-.068;
        if (length <= 0) continue;
        const angle = length/.037, radius = .037-v.dot(down);
        bend.copy(axis).multiplyScalar(radius*Math.sin(angle)-length).addScaledVector(down, radius*(1-Math.cos(angle)));
        v.add(origin).addScaledVector(bend,weight).applyMatrix4(local);
        v.sub(bend.fromBufferAttribute(position,i)).toArray(delta,i*3);
      }
    }
    // Other players and story actors share the source geometry.
    const geometry = mesh.geometry = mesh.geometry.clone();
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [new THREE.BufferAttribute(delta,3)];
    mesh.updateMorphTargets();
    targets.push(mesh);
  });
  return targets;
}

// Pose her on the bike: call after her animation mixer has run.
export class RideRig {
  constructor(char) {
    this.c = char; const b = (n) => findBone(char.bones, n);
    this.hips = b('Hips');
    this.grips = gripMorph(char);
    this.legs = [[b('LeftUpLeg'), b('LeftLeg'), b('LeftFoot'), 1], [b('RightUpLeg'), b('RightLeg'), b('RightFoot'), -1]];
    this.arms = [['Left', 1], ['Right', -1]];
    this._sole = new THREE.Quaternion(); this._local = new THREE.Quaternion();
    this.ok = !!this.hips && this.legs.every((l) => l[2]) && this.c.seatPose && this.arms.every(([side]) => b(side+'Hand'));
    this._v = new THREE.Vector3(); this._t = new THREE.Vector3(); this._p = new THREE.Vector3();
  }

  apply(bike, w = 1) {
    for (const mesh of this.grips) mesh.morphTargetInfluences[0] = w;
    if (!this.ok || w <= 0) return;
    const root = this.c.root; root.updateMatrixWorld(true);
    // hips onto the saddle (local -> world -> hips parent space)
    const want = root.localToWorld(this._t.copy(HIPS_AT)), cur = this.hips.getWorldPosition(this._v);
    cur.lerp(want, w); this.hips.parent.worldToLocal(cur); this.hips.position.copy(cur); this.hips.updateMatrixWorld(true);
    // feet on the pedals (ankle a little above the pedal), knees forward and slightly out
    bike.root.updateMatrixWorld(true);
    for (const [up, lo, ft, s] of this.legs) {
      // Rest the ball of the shoe on the pedal, keeping the sole level in
      // the bicycle frame even when the crank turns or the bike leans.
      const pedal = bike.pedals[s > 0 ? 0 : 1];
      pedal.localToWorld(this._t.set(0, this.c.footRest + 0.012, -0.078));
      const pole = root.localToWorld(this._p.set(s * 0.22, 0.75, 0.9));
      twoBoneIK(up, lo, ft, this._t, pole, w);
      const bind = this.c.seatPose.bind[s > 0 ? 'LeftFoot' : 'RightFoot'];
      root.getWorldQuaternion(this._sole).multiply(bind);
      ft.quaternion.slerp(ft.parent.getWorldQuaternion(this._local).invert().multiply(this._sole), w);
    }
    // Target the palm on the actual turning handlebar. The wrist is behind
    // and above the contact point, leaving space for the fingers to curl.
    for (const [side, s] of this.arms) {
      bike.gripWorld(s, this._t);
      this._t.addScaledVector(this._v.set(0,1,0).transformDirection(bike.steer.matrixWorld), .029);
      const along = this._v.set(-s*.08, -.27, 1).transformDirection(bike.steer.matrixWorld);
      const pole = root.localToWorld(this._p.set(s*.51, .78, .18));
      grasp(this.c, side, this._t, along, pole, w, .069);
    }
  }
}
