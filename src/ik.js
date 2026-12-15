// Small procedural layers applied after the animation mixer (ideas from ozz-animation's IK samples):
//   LookAt     - neck and head turn toward a point, with yaw/pitch limits, smoothed, spread over two bones
//   twoBoneIK  - analytic arm/leg IK (shoulder-elbow-wrist) toward a target, elbow toward a pole
//   GroundFeet - keeps the lowest foot from sinking below the floor on uneven ground
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _f = new THREE.Vector3();
const findBone = (bones, n) => bones[n] || bones['mixamorig' + n] || bones['mixamorig:' + n];

// rotate bone b by world-space rotation dq (premultiplied), keeping its parent
function rotateWorld(b, dq) {
  b.getWorldQuaternion(_q2);
  _q2.premultiply(dq);
  b.parent.getWorldQuaternion(_qp).invert();
  b.quaternion.copy(_qp.multiply(_q2));
  b.updateMatrixWorld(true);
}

export class LookAt {
  constructor(char, { maxYaw = 1.2, maxPitch = 0.5, speed = 5 } = {}) {
    this.c = char; this.neck = findBone(char.bones, 'Neck'); this.head = findBone(char.bones, 'Head');
    this.ok = !!(this.neck && this.head);
    this.maxYaw = maxYaw; this.maxPitch = maxPitch; this.speed = speed;
    this.dir = new THREE.Vector3(0, 0, 1);   // smoothed look direction in the character's local frame
    this.weight = 0; this.targetWeight = 0;
    if (!this.ok) return;
    // the face's forward axis in head-bone space, from the bind pose (character faces +Z)
    char.root.updateMatrixWorld(true);
    const hq = char.seatPose?.bind.Head || this.head.getWorldQuaternion(new THREE.Quaternion());
    this.faceLocal = new THREE.Vector3(0, 0, 1).applyQuaternion(hq.clone().invert()).normalize();
  }

  // target: world point or null (look straight ahead); call after the mixer update
  update(dt, target, weight = 1) {
    if (!this.ok) return;
    this.targetWeight = target ? weight : 0;
    this.weight += (this.targetWeight - this.weight) * Math.min(1, dt * 4);
    const root = this.c.root; root.updateMatrixWorld(true);
    const rq = root.getWorldQuaternion(_q).clone(), rqi = rq.clone().invert();
    const headPos = this.head.getWorldPosition(_v);
    // desired direction in character space, clamped to what a neck can do
    let want = _f.set(0, 0, 1);
    if (target) {
      want = _v2.copy(target).sub(headPos).applyQuaternion(rqi).normalize();
      let yaw = Math.atan2(want.x, want.z), pitch = Math.asin(THREE.MathUtils.clamp(want.y, -1, 1));
      if (Math.abs(yaw) > 2.4) { yaw = 0; pitch = 0; this.targetWeight = 0; }   // behind her: don't twist round
      yaw = THREE.MathUtils.clamp(yaw, -this.maxYaw, this.maxYaw); pitch = THREE.MathUtils.clamp(pitch, -this.maxPitch, this.maxPitch);
      want = _f.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    }
    this.dir.lerp(want, Math.min(1, dt * this.speed)).normalize();
    if (this.weight < 0.01) return;
    // current face direction (world) -> desired (world)
    const face = _v3.copy(this.faceLocal).applyQuaternion(this.head.getWorldQuaternion(_q2)).normalize();
    // compare in the horizontal-ish sense: keep the animation's own nods by aiming relative to the body
    const desired = _v2.copy(this.dir).applyQuaternion(rq).normalize();
    const full = new THREE.Quaternion().setFromUnitVectors(face, desired);
    const part = new THREE.Quaternion().slerp(full, 0.4 * this.weight);
    rotateWorld(this.neck, part);
    const face2 = _v3.copy(this.faceLocal).applyQuaternion(this.head.getWorldQuaternion(_q2)).normalize();
    const rest = new THREE.Quaternion().setFromUnitVectors(face2, desired);
    rotateWorld(this.head, new THREE.Quaternion().slerp(rest, this.weight));
  }
}

// Analytic two-bone IK: a (upper) -> b (lower) -> c (end) reaches toward target; the middle joint
// bends toward pole. 1) bend the middle joint in the chain's own plane to get the right reach,
// 2) swing the upper bone so the end lands on the target, 3) twist the chain about the
// shoulder-target axis so the elbow (or knee) points at the pole.
const _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _tc = new THREE.Vector3(), _tt = new THREE.Vector3();
const _u = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3(), _iq = new THREE.Quaternion();
export function twoBoneIK(a, b, c, target, pole, weight = 1) {
  if (weight <= 0) return;
  const pa = a.getWorldPosition(_ta), pb = b.getWorldPosition(_tb), pc = c.getWorldPosition(_tc);
  const lab = pa.distanceTo(pb), lbc = pb.distanceTo(pc);
  const t = _tt.lerpVectors(pc, target, weight);
  const lat = THREE.MathUtils.clamp(pa.distanceTo(t), Math.abs(lab - lbc) + 1e-3, lab + lbc - 1e-3);
  // 1. bend
  _u.subVectors(pa, pb).normalize(); _w.subVectors(pc, pb).normalize();
  const cur = Math.acos(THREE.MathUtils.clamp(_u.dot(_w), -1, 1));
  const want = Math.acos(THREE.MathUtils.clamp((lab * lab + lbc * lbc - lat * lat) / (2 * lab * lbc), -1, 1));
  _n.crossVectors(_u, _w);
  if (_n.lengthSq() < 1e-8 && pole) _n.crossVectors(_u, _w.subVectors(pole, pb));
  if (_n.lengthSq() < 1e-8) return;
  rotateWorld(b, _iq.setFromAxisAngle(_n.normalize(), want - cur));
  // 2. swing
  a.getWorldPosition(pa); c.getWorldPosition(pc);
  rotateWorld(a, _iq.setFromUnitVectors(_u.subVectors(pc, pa).normalize(), _w.subVectors(t, pa).normalize()));
  // 3. twist the elbow toward the pole
  if (!pole) return;
  const axis = _n.subVectors(t, pa).normalize();
  b.getWorldPosition(pb);
  _u.subVectors(pb, pa); _u.addScaledVector(axis, -_u.dot(axis));
  _w.subVectors(pole, pa); _w.addScaledVector(axis, -_w.dot(axis));
  if (_u.lengthSq() < 1e-8 || _w.lengthSq() < 1e-8) return;
  _u.normalize(); _w.normalize();
  const ang = Math.atan2(_v.crossVectors(_u, _w).dot(axis), _u.dot(_w));
  rotateWorld(a, _iq.setFromAxisAngle(axis, ang * weight));
}

// Uneven ground: lift the hips if a foot would go below the floor height under it.
export class GroundFeet {
  constructor(char, heightAt) { this.c = char; this.h = heightAt; this.l = findBone(char.bones, 'LeftFoot'); this.r = findBone(char.bones, 'RightFoot'); this.hips = findBone(char.bones, 'Hips'); }
  update() {
    if (!this.l || !this.r || !this.hips || !this.h) return;
    const pl = this.l.getWorldPosition(_v), pr = this.r.getWorldPosition(_v2);
    const sink = Math.max(this.h(pl.x, pl.z) + 0.06 - pl.y, this.h(pr.x, pr.z) + 0.06 - pr.y, 0);
    if (sink > 1e-3) { this.hips.getWorldPosition(_v3); _v3.y += sink; this.hips.parent.worldToLocal(_v3); this.hips.position.copy(_v3); }
  }
}

// A grasp is a point along the fingers, not the wrist joint. Move the
// elbow first, then aim the fingers while preserving the captured roll.
const handAxis = new THREE.Vector3(), wrist = new THREE.Vector3(), handQ = new THREE.Quaternion();
export function fingerAxis(char, side, out) {
  const reet = char.model === 'Hero_Girl';
  const depth = side === 'Right' ? (reet ? .28 : .22) : .14;
  return out.set(reet ? -.045 : -.075, 1, -depth).normalize();
}
export function grasp(char, side, grip, along, pole, weight, length = .078) {
  if (weight <= 0) return;
  const b = char.seatPose.bones, hand = b[side + 'Hand'];
  wrist.copy(grip).addScaledVector(along, -length);
  twoBoneIK(b[side + 'Arm'], b[side + 'ForeArm'], hand, wrist, pole, weight);
  fingerAxis(char, side, handAxis).applyQuaternion(hand.getWorldQuaternion(handQ));
  handQ.setFromUnitVectors(handAxis, along);
  rotateWorld(hand, _q.identity().slerp(handQ, weight));
}
