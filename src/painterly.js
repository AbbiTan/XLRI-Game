// Subtle painterly look: one full-screen pass over the rendered frame.
//  - Kuwahara filter (flattens surfaces into brush-like patches of colour)
//  - ink outlines from depth discontinuities (thicker up close, fading with distance)
//  - slight hand-drawn wobble, paper grain, cool shadows / warm highlights, vignette
// The scene is rendered linear (HDR) into a target; tone mapping + sRGB happen here.
import * as THREE from 'three';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */`
#include <common>
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 res;
uniform float near, far, time;
uniform float radius, inkStrength, paperStrength, wobble, grade, vignette;
uniform vec3 inkColor, shadowTint, lightTint, paperColor;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }

float linDepth(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  float z = d * 2.0 - 1.0;
  return (2.0 * near * far) / (far + near - z * (far - near));
}

// 4-sector Kuwahara: pick the mean of the least-varied quadrant
vec3 kuwahara(vec2 uv) {
  vec2 px = 1.0 / res;
  vec3 m[4]; vec3 s[4];
  for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s[k] = vec3(0.0); }
  int R = int(radius);
  float n = float((R + 1) * (R + 1));
  for (int j = -4; j <= 4; j++) {
    if (abs(j) > R) continue;
    for (int i = -4; i <= 4; i++) {
      if (abs(i) > R) continue;
      vec3 c = texture2D(tColor, uv + vec2(float(i), float(j)) * px).rgb;
      c = c / (1.0 + c);               // compress HDR so bright sky does not dominate variance
      vec3 c2 = c * c;
      if (i <= 0 && j <= 0) { m[0] += c; s[0] += c2; }
      if (i >= 0 && j <= 0) { m[1] += c; s[1] += c2; }
      if (i <= 0 && j >= 0) { m[2] += c; s[2] += c2; }
      if (i >= 0 && j >= 0) { m[3] += c; s[3] += c2; }
    }
  }
  float best = 1e9; vec3 outc = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    vec3 mu = m[k] / n; vec3 v = abs(s[k] / n - mu * mu);
    float sv = v.r + v.g + v.b;
    if (sv < best) { best = sv; outc = mu; }
  }
  return outc / max(vec3(1e-4), 1.0 - outc);  // expand back to HDR
}

void main() {
  vec2 px = 1.0 / res;
  // hand-drawn wobble: offset lookups by low-frequency noise
  vec2 w = (vec2(fbm(vUv * 9.0 + 3.1), fbm(vUv * 9.0 - 7.7)) - 0.5) * wobble * px * 2.0;
  vec2 uv = vUv + w;

  vec3 col = radius > 0.5 ? kuwahara(uv) : texture2D(tColor, uv).rgb;

  // ---- ink lines from depth ----
  float d0 = linDepth(uv);
  float t = mix(1.6, 0.8, smoothstep(4.0, 40.0, d0));       // thicker lines up close
  vec2 o = px * t;
  float dl = linDepth(uv - vec2(o.x, 0.0)), dr = linDepth(uv + vec2(o.x, 0.0));
  float du = linDepth(uv + vec2(0.0, o.y)), dd = linDepth(uv - vec2(0.0, o.y));
  float lap = abs(dl + dr + du + dd - 4.0 * d0) / max(d0, 0.5);
  float edge = smoothstep(0.035, 0.12, lap);
  // broken, brushy line: modulate by noise along the stroke
  edge *= mix(0.55, 1.0, vnoise(gl_FragCoord.xy * 0.35));
  edge *= 1.0 - smoothstep(60.0, 220.0, d0);                // fade lines into the distance
  // ink pools in creases (cheap cavity term)
  float cav = clamp((dl + dr + du + dd) * 0.25 - d0, 0.0, 0.6) / max(d0, 1.0);
  col *= 1.0 - clamp(cav * 6.0, 0.0, 0.25);

  // ---- grade: cool shadows, warm lights, a little extra colour ----
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 gray = vec3(l);
  col = max(vec3(0.0), mix(gray, col, 1.0 + 0.14 * grade));
  float sh = 1.0 - smoothstep(0.02, 0.35, l);
  col = mix(col, col * shadowTint * 1.25 + shadowTint * 0.015, sh * 0.55 * grade);
  col *= mix(vec3(1.0), lightTint, smoothstep(0.3, 1.2, l) * grade);
  col *= mix(vec3(1.0), vec3(1.05, 1.0, 0.9), 0.6 * grade);   // late-afternoon warmth

  col = mix(col, inkColor * (0.6 + 0.4 * l), edge * inkStrength);

  // tone map + output colour space (uses the renderer's settings)
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>

  // ---- paper (applied in display space) ----
  float grain = fbm(gl_FragCoord.xy * 0.45) * 0.6 + fbm(gl_FragCoord.xy * vec2(0.04, 0.9)) * 0.4; // speckle + fibres
  float blotch = fbm(vUv * vec2(3.0, 2.0) + 11.0);                                                   // uneven wash
  vec3 c = gl_FragColor.rgb;
  c *= mix(1.0, 0.9 + 0.14 * grain, paperStrength);
  c = mix(c, c * paperColor, paperStrength * (0.55 + 0.45 * blotch));
  vec2 q = vUv - 0.5;
  c *= 1.0 - vignette * smoothstep(0.25, 0.85, length(q * vec2(1.1, 1.0)));
  gl_FragColor.rgb = c;
}`;

export const LOOKS = {
  // "subtle": what the user asked for. "ink": stronger, closer to Sumiro.
  subtle: { radius: 2, inkStrength: 0.6, paperStrength: 0.4, wobble: 0.7, grade: 1, vignette: 0.28 },
  ink: { radius: 3, inkStrength: 0.85, paperStrength: 0.85, wobble: 1.1, grade: 1.2, vignette: 0.35 },
};

export class Painterly {
  constructor(renderer, look = 'subtle') {
    this.renderer = renderer;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 0 });
    this.rt.depthTexture = new THREE.DepthTexture(size.x, size.y);
    this.rt.depthTexture.type = THREE.UnsignedIntType;
    const L = LOOKS[look] || LOOKS.subtle;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: true,
      uniforms: {
        tColor: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture },
        res: { value: size.clone() }, near: { value: 0.1 }, far: { value: 1000 }, time: { value: 0 },
        radius: { value: L.radius }, inkStrength: { value: L.inkStrength }, paperStrength: { value: L.paperStrength },
        wobble: { value: L.wobble }, grade: { value: L.grade }, vignette: { value: L.vignette },
        inkColor: { value: new THREE.Color('#25232c') },
        shadowTint: { value: new THREE.Color('#5a6e94') },
        lightTint: { value: new THREE.Color('#ffe4bf') },
        paperColor: { value: new THREE.Color('#f6ecd9') },
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad);
    this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  setSize() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.rt.setSize(size.x, size.y); this.mat.uniforms.res.value.copy(size);
  }

  render(scene, camera, t = 0) {
    const r = this.renderer, u = this.mat.uniforms;
    u.near.value = camera.near; u.far.value = camera.far; u.time.value = t;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    r.setRenderTarget(null); r.render(this.qScene, this.qCam);
  }
}
