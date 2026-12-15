// The two scanned characters have no facial joints. Work in metres in the
// neutral pose, before skinning, so the shading follows every head turn.
import * as T from 'three';

const vertex = `
  vNeutral = (neutralFromMesh * vec4(position, 1.)).xyz;
  vec3 lip = vNeutral - mouth;
  float jaw = smoothstep(-.05, .0, lip.z) * (1. - smoothstep(.018, .073, abs(lip.x)))
            * (1. - smoothstep(-.007, .010, lip.y)) * smoothstep(-.086, -.04, lip.y);
  transformed.y -= jaw * expression.x * .009 / neutralFromMesh[1].y;
`;

const fragment = `
  vec3 p = vNeutral - mouth;
  float edge = max(.0006, fwidth(p.y) * .75);
  // Hair detail stays in the neutral frame. Fade fine strands when their
  // projected spacing falls below a pixel to prevent shimmer on the move.
  float closeUp = 1. - smoothstep(.0008, .003, edge);
  if (p.y > -.02 && closeUp > .0 && diffuseColor.r < .08) {
    float hair = (1. - smoothstep(.017, .08, diffuseColor.r)) *
                 max(smoothstep(.089, .122, p.y), smoothstep(.06, .084, abs(p.x)));
    float part = p.x + .044 * sin(p.y * 14. + p.z * 5.) + .002 * sin(p.x * 153. + p.y * 53.);
    float strand = .6*sin(part*740. + p.z*115.) + .4*sin(part*1313. + p.y*49.);
    float sheen = pow(max(0., 1.-abs(p.y-.173)*12.), 2.);
    diffuseColor.rgb += hair * closeUp * (.57 + strand*.43) * (.003 + .011 * sheen) * vec3(1.,.87,.75);
  }
  if (abs(p.x) < .085 && p.z > -.06 && p.y < .106 && p.y > -.036) {
    vec2 eye = vec2(abs(p.x) - eyeSpacing, p.y - eyeHeight);
    float skin = smoothstep(-.06, -.026, p.z);
    // Soften the warm scan tint under the campus sun.
    float cheek = skin * smoothstep(.10, .4, diffuseColor.r);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.94,.99,1.06), cheek);
    float width = eye.x / .017;
    float arc = max(0., 1. - width * width);
    float lid = .0053 * arc * (1. - expression.y);
    float y = eye.y - .0012 * width - .00095 * arc + .0025 * expression.y;
    // Shade the eye socket softly, then draw both eyelids over the same
    // iris. At distance the highlights disappear before the eyes alias.
    float nearFace = 1. - smoothstep(.0018, .006, edge);
    float socketMask = 1. - smoothstep(.65, 1.18, length(eye / vec2(.024, .014)));
    vec3 shadow = mix(vec3(.29,.113,.048), vec3(.41,.184,.087), smoothstep(-.004, .010, -y));
    vec3 eyeColor = mix(diffuseColor.rgb, shadow, socketMask * .94);
    float line = 1. - smoothstep(.016, .018, abs(eye.x));
    vec2 gaze = vec2(eye.x + .001 + expression.z * sign(p.x) * .0024, y - .0006);
    float iris = length(gaze);
    float fibres = .95 + .1 * sin(atan(gaze.y,gaze.x+.00001)*27.) * closeUp;
    vec3 brown = mix(vec3(.008,.004,.003), vec3(.101,.039,.014)*fibres, smoothstep(.002,.0037,iris));
    brown *= 1. - .66 * smoothstep(.0041,.006,iris);
    vec3 white = vec3(.49,.414,.375) * (.74 - .33 * width * width);
    vec3 globe = mix(brown, white, smoothstep(.0062-edge,.0062+edge,iris));
    globe *= 1.0 - .32*smoothstep(-.0008, .004, y);
    // Pin the small catchlight to the same side of both pupils.
    vec2 glint = gaze - vec2(.0016*sign(p.x), .0016);
    globe += .64*closeUp*(1. - smoothstep(.0003, .00104 + edge, length(glint)));
    eyeColor += vec3(.048,.021,.012)*arc*closeUp*(1.-smoothstep(.0002,.0016,abs(y+lid+.0013)));
    eyeColor = mix(eyeColor, globe, line * (1. - smoothstep(lid-edge, lid+edge,abs(y))) * (1. - expression.y));
    eyeColor = mix(eyeColor, vec3(.026,.011,.007), .95 * line * (1. - smoothstep(.0005,.00165+edge,abs(y - lid))));
    diffuseColor.rgb = mix(diffuseColor.rgb, eyeColor, skin * nearFace);
    // Inner lip shadow widens with the jaw. A small strip of upper teeth
    // is visible only on the most open vowels.
    float open = expression.x;
    float span = .021 - .006*expression.w;
    float curve = 1. - pow(min(1., abs(p.x)/span), 2.);
    float gap = (.004 + .001*expression.w) * open * curve;
    float lipY = p.y + .0014 * curve;
    vec3 inside = mix(vec3(.034,.004,.004), vec3(.51,.365,.267),
      smoothstep(.55,.93,open) * smoothstep(.0004,.002,lipY));
    float aperture = (1. - smoothstep(gap-edge,gap+edge,abs(lipY))) * smoothstep(.0,.28,curve);
    diffuseColor.rgb = mix(diffuseColor.rgb, inside, skin * aperture * smoothstep(.0,.23,open));
  }
`;

const front = new T.Vector3(), orientation = new T.Quaternion();
export class Expression {
  constructor(c) {
    const reet = c.model === 'Hero_Girl';
    this.head = c.seatPose.bones.Head;
    this.inverseBind = c.seatPose.bind.Head.clone().invert();
    this.mouth = reet ? new T.Vector3(-.021,.079,.125) : new T.Vector3(-.038,.119,.134);
    this.expression = new T.Vector4(0,0,0,0);
    this.gazePhase = reet ? 0 : 1.96;
    this.clock = 0;
    this.nextBlink = reet ? 2.3 : 3.65;
    this.phrase = '';
    const origin = this.head.getWorldPosition(new T.Vector3());
    c.mesh.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const src = o.material, mat = o.material = src.clone();
      const neutral = o.matrixWorld.clone();
      neutral.setPosition(new T.Vector3().setFromMatrixPosition(neutral).sub(origin));
      mat.normalScale.multiplyScalar(.46);
      mat.onBeforeCompile = shader => {
        src.onBeforeCompile(shader);
        Object.assign(shader.uniforms, {
          neutralFromMesh: { value: neutral }, mouth: { value: this.mouth },
          expression: { value: this.expression }, eyeHeight: { value: reet ? .059 : .077 },
          eyeSpacing: { value: reet ? .030 : .038 },
        });
        const shared = 'varying vec3 vNeutral; uniform vec3 mouth; uniform vec4 expression;\n';
        shader.vertexShader = shared + 'uniform mat4 neutralFromMesh;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex);
        shader.fragmentShader = shared + 'uniform float eyeSpacing, eyeHeight;\n' +
          shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + fragment);
      };
      mat.customProgramCacheKey = () => 'campus-expression';
    });
  }

  lips(point, forward = front) {
    this.head.getWorldQuaternion(orientation).multiply(this.inverseBind);
    this.head.getWorldPosition(point);
    point.add(forward.copy(this.mouth).applyQuaternion(orientation));
    forward.set(0,0,1).applyQuaternion(orientation);
    return point;
  }

  speak(text, seconds) {
    this.phrase = text || '';
    this.elapsed = 0;
    this.duration = seconds;
  }

  update(dt) {
    this.clock += dt;
    const t = this.clock - this.nextBlink;
    this.expression.y = T.MathUtils.smoothstep(t, 0, .071) * (1 - T.MathUtils.smoothstep(t, .08, .19));
    if (t > .19) this.nextBlink += 3.6 + Math.sin(this.clock * .63) * 1.24;
    const beat = this.clock + this.gazePhase;
    this.expression.z = .24 * Math.sin(beat * 1.1) + .36 * Math.tanh(Math.sin(beat * 1.64) * 8);
    let open = 0, round = 0;
    if (this.phrase) {
      this.elapsed += dt;
      const progress = this.elapsed / this.duration;
      const ch = this.phrase[Math.floor(progress * this.phrase.length)];
      if (progress >= 1) this.phrase = '';
      else if (/[aeiou]/i.test(ch)) {
        open = /[ao]/i.test(ch) ? 1 : .68;
        round = /[ou]/i.test(ch) ? 1 : 0;
      }
      else if (ch && !/[bmp\s.,!?…]/i.test(ch)) open = .32;
    }
    this.expression.x = T.MathUtils.damp(this.expression.x, open, 24, dt);
    this.expression.w = T.MathUtils.damp(this.expression.w, round, 20, dt);
  }
}
