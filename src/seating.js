import * as T from 'three';
import { twoBoneIK, grasp } from './ik.js';

const seated = ['SitIdle', 'SitTalk', 'SitWrite', 'SitTea', 'SitClap'];

// The source clips come from different chairs. Give every seated action the
// same pelvis and legs, so even a partial crossfade stays on the cushion.
export function alignSeats(clips) {
  const idle = clips.find(c => c.name === 'SitIdle');
  if (!idle) return;
  const base = new Map();
  for (const track of idle.tracks) {
    if (/Hips\.|(Left|Right)(UpLeg|Leg|Foot|ToeBase)\./.test(track.name))
      base.set(track.name, track.values.slice(0, track.getValueSize()));
  }
  for (const clip of clips) for (const track of clip.tracks) {
    const anchor = base.get(track.name);
    if (!anchor) continue;
    const v = track.values;
    if (seated.includes(clip.name)) {
      for (let i = 0; i < v.length; i += anchor.length) v.set(anchor, i);
    } else if (track.name.endsWith('Hips.position') && ['SitDown', 'StandUp'].includes(clip.name)) {
      // Root motion is relative to the seat throughout, including the blend.
      const down = clip.name === 'SitDown';
      const delta = new T.Vector3().fromArray(anchor).sub(new T.Vector3().fromArray(v, down ? v.length - 3 : 0));
      const p = new T.Vector3();
      track.times.forEach((t, i) => {
        p.fromArray(v, i * 3).addScaledVector(delta, down ? 1 : 1 - T.MathUtils.smoothstep(t, 0, .8)).toArray(v, i * 3);
      });
    }
  }
}

const spine = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
const sides = [['Left', 1], ['Right', -1]];
const x = new T.Vector3(1, 0, 0), goal = new T.Vector3(), pole = new T.Vector3();
const along = new T.Vector3(), mouth = new T.Vector3(), forward = new T.Vector3();
const rootQ = new T.Quaternion(), desired = new T.Quaternion(), local = new T.Quaternion();
const weight = (c, name) => c.actions[name]?.isScheduled() ? c.actions[name].getEffectiveWeight() : 0;

export class SeatPose {
  constructor(c) {
    this.time = 0;
    this.bones = {};
    this.bind = {};
    for (const [name, bone] of Object.entries(c.bones)) {
      const key = name.replace(/^mixamorig:?/, '');
      this.bones[key] = bone;
      if (spine.includes(key) || key.endsWith('Foot')) this.bind[key] = bone.getWorldQuaternion(new T.Quaternion());
    }
  }

  orient(key, pitch, w) {
    const bone = this.bones[key];
    desired.setFromAxisAngle(x, pitch).premultiply(rootQ).multiply(this.bind[key]);
    bone.quaternion.slerp(bone.parent.getWorldQuaternion(local).invert().multiply(desired), w);
  }

  // Called after gaze, so turning her head moves the rim as well.
  drink(c, prop) {
    const w = weight(c, 'SitTea');
    if (!w) return 0;
    const t = c.actions.SitTea.time;
    const sip = T.MathUtils.smoothstep(t, .42, 1.46) * (1 - T.MathUtils.smoothstep(t, 2.07, 3.27));
    c.face.lips(mouth, forward);
    const food = prop === 'roti';
    mouth.addScaledVector(forward, food ? .025 : .036);
    mouth.y -= food ? .012 : .035;
    c.root.localToWorld(goal.set(-.128, .865 - c.seatLift, .371));
    goal.lerp(mouth, sip);
    goal.y += .245 * sip * (1 - sip);
    c.root.localToWorld(pole.set(-.41, .39, .018));
    along.set(.54, .19 + .41 * sip, .84 - .81 * sip).normalize().transformDirection(c.root.matrixWorld);
    grasp(c, 'Right', goal, along, pole, w, food ? .08 : .075);
    return sip;
  }

  update(c, dt) {
    this.time += dt;
    let w = 0;
    for (const name of seated) w += weight(c, name);
    if (w < .001) return;
    w = Math.min(1, w);
    const write = weight(c, 'SitWrite'), tea = weight(c, 'SitTea'), talk = weight(c, 'SitTalk');
    const root = c.root, b = this.bones;
    root.getWorldQuaternion(rootQ);
    const lean = (c.model === 'Hero_Girl' ? .25 : .19) + .33 * write + .08 * tea + .04 * talk
      + (this.onCarrier ? .22 : 0) + .008 * Math.sin(this.time * 1.79);
    for (const name of spine) {
      const head = name === 'Head' || name === 'Neck';
      this.orient(name, head ? .045 + write * .45 + tea * .10 : lean, w);
    }
    const rest = weight(c, 'SitIdle') + .43 * talk;
    for (const [side, sign] of sides) {
      const foot = side + 'Foot';
      // A raised auditorium row changes world Y, but not the distance
      // between cushion and floor. On the cycle the legs hang freely.
      root.localToWorld(goal.set(sign * .126, c.footRest - (c.seatLift ?? .05), sign > 0 ? .34 : .305));
      root.localToWorld(pole.set(sign * .19, .52, 1));
      twoBoneIK(b[side + 'UpLeg'], b[side + 'Leg'], b[foot], goal, pole, w);
      this.orient(foot, 0, w);
      root.localToWorld(pole.set(sign * .37, .38, -.15));
      if (rest > .001) {
        root.localToWorld(goal.set(sign * .147, c.seatHeight + .109, .215));
        twoBoneIK(b[side + 'Arm'], b[side + 'ForeArm'], b[side + 'Hand'], goal, pole, Math.min(1, rest));
      }
      if (write > .001) {
        const t = c.actions.SitWrite.time * Math.PI * 2 / c.actions.SitWrite.getClip().duration;
        const stroke = sign < 0 ? .021 * Math.sin(t) + .004 * Math.sin(t * 11) : 0;
        root.localToWorld(goal.set(sign * .122 + stroke, (sign > 0 ? .813 : .84) - (c.seatLift ?? .109), .60 + stroke * .3));
        along.set(-sign * .32, -.26, .94).normalize().applyQuaternion(rootQ);
        grasp(c, side, goal, along, pole, write);
      }
      if (tea > .001 && sign > 0) {
        root.localToWorld(goal.set(.166, .81 - (c.seatLift ?? .099), .405));
        along.set(-.36, -.19, .92).normalize().applyQuaternion(rootQ);
        grasp(c, side, goal, along, pole, tea);
      }
    }
  }
}
