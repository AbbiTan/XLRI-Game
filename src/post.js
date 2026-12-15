// Frame pipeline for the "heavy browser" look (WebGL2):
//   scene -> HDR target (MSAA, depth)
//   AO      half-res, normals rebuilt from depth (N8AO-style, CC0 ideas), bilateral blur
//   shafts  half-res march through the sun's shadow map -> how much sunlit air each ray crosses
//   lit     colour * AO, then height haze with sun in-scattering (aerial perspective + god rays)
//   bloom   multi-scale down/up chain (Jimenez 2014), Karis average against fireflies
//   final   adaptive detail or painted finish + bloom + grade + tone map
// Notes and sources: research_notes/Graphics upgrade techniques/notes.md
import * as THREE from 'three';

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMMON = /* glsl */`
uniform highp sampler2D tDepth;
uniform mat4 proj, projInv, camWorld;
uniform vec2 fullRes;
uniform float cNear, cFar;
float linZ(float d){ return cNear * cFar / max(cFar - d * (cFar - cNear), 1e-6); }
vec3 vpos(vec2 uv, float d){ vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

const AO_FRAG = /* glsl */`
${COMMON}
uniform float radius, falloffLen;
uniform vec3 kernel[16];
varying vec2 vUv;
vec3 nrm(ivec2 p, vec3 C){
  ivec2 mx = ivec2(fullRes) - 1;
  float c0 = texelFetch(tDepth, p, 0).x;
  float l1 = texelFetch(tDepth, clamp(p - ivec2(1,0), ivec2(0), mx), 0).x, l2 = texelFetch(tDepth, clamp(p - ivec2(2,0), ivec2(0), mx), 0).x;
  float r1 = texelFetch(tDepth, clamp(p + ivec2(1,0), ivec2(0), mx), 0).x, r2 = texelFetch(tDepth, clamp(p + ivec2(2,0), ivec2(0), mx), 0).x;
  float b1 = texelFetch(tDepth, clamp(p - ivec2(0,1), ivec2(0), mx), 0).x, b2 = texelFetch(tDepth, clamp(p - ivec2(0,2), ivec2(0), mx), 0).x;
  float t1 = texelFetch(tDepth, clamp(p + ivec2(0,1), ivec2(0), mx), 0).x, t2 = texelFetch(tDepth, clamp(p + ivec2(0,2), ivec2(0), mx), 0).x;
  vec2 px = 1.0 / fullRes, uv = (vec2(p) + 0.5) * px;
  vec3 dx = abs(2.0*l1 - l2 - c0) < abs(2.0*r1 - r2 - c0) ? C - vpos(uv - vec2(px.x, 0.0), l1) : vpos(uv + vec2(px.x, 0.0), r1) - C;
  vec3 dy = abs(2.0*b1 - b2 - c0) < abs(2.0*t1 - t2 - c0) ? C - vpos(uv - vec2(0.0, px.y), b1) : vpos(uv + vec2(0.0, px.y), t1) - C;
  return normalize(cross(dx, dy) + 1e-6);
}
void main(){
  ivec2 hp = ivec2(gl_FragCoord.xy), p = min(hp * 2 + ivec2((hp.x + hp.y) & 1, 0), ivec2(fullRes) - 1);
  float d = texelFetch(tDepth, p, 0).x;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0, 1e4, 0.5, 0.5); return; }
  vec2 uv = (vec2(p) + 0.5) / fullRes;
  vec3 P = vpos(uv, d), N = nrm(p, P);
  float n = ign(gl_FragCoord.xy), a = n * 6.2831853;
  vec3 T = normalize(cross(abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), N)), B = cross(N, T);
  mat3 tbn = mat3(T * cos(a) + B * sin(a), -T * sin(a) + B * cos(a), N);
  float occ = 0.0, wsum = 0.0, bias = 0.0025 * -P.z + 0.02;
  float rad = radius * (1.0 + 0.012 * -P.z);   // grow a little with distance so far buildings still ground
  for (int i = 0; i < 16; i++) {
    vec3 S = P + tbn * kernel[i] * (rad * (0.25 + 0.75 * fract(n + float(i) / 16.0)));
    vec4 c = proj * vec4(S, 1.0); vec2 suv = c.xy / c.w * 0.5 + 0.5;
    float inside = float(all(greaterThan(suv, vec2(0.0))) && all(lessThan(suv, vec2(1.0))));
    float zs = linZ(textureLod(tDepth, clamp(suv, 0.0, 1.0), 0.0).x);
    float range = smoothstep(0.0, 1.0, falloffLen * (1.0 + 0.012 * -P.z) / max(abs(zs + S.z), 1e-4));
    occ += inside * range * step(zs + bias, -S.z);
    wsum += inside;
  }
  float ao = 1.0 - occ / max(wsum, 1.0);
  ao = mix(ao, 1.0, smoothstep(60.0, 140.0, -P.z));     // fade out with distance (noisy leaves, haze)
  gl_FragColor = vec4(ao, -P.z, N.xy * 0.5 + 0.5);
}`;

// shafts: fraction of each view ray (up to maxDist) that is in sunlight
const VOL_FRAG = /* glsl */`
${COMMON}
uniform highp sampler2DShadow tShadow;
uniform mat4 shadowMatrix;
uniform vec3 camPos;
uniform float steps, maxDist;
varying vec2 vUv;
void main(){
  ivec2 p = min(ivec2(gl_FragCoord.xy) * 2, ivec2(fullRes) - 1); vec2 uv = (vec2(p) + 0.5) / fullRes;
  float d = texelFetch(tDepth, p, 0).x;
  vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w;
  vec3 wp = (camWorld * v).xyz, rd = wp - camPos; float L = length(rd); rd /= max(L, 1e-4);
  L = d >= 0.99999 ? maxDist : min(L, maxDist);
  float j = ign(gl_FragCoord.xy), dt = L / steps, lit = 0.0;
  for (int i = 0; i < 32; i++) {
    if (float(i) >= steps) break;
    vec4 sc = shadowMatrix * vec4(camPos + rd * ((float(i) + j) * dt), 1.0);
    bool inMap = all(greaterThan(sc.xyz, vec3(0.0))) && all(lessThan(sc.xyz, vec3(1.0)));
    lit += inMap ? texture(tShadow, sc.xyz) : 1.0;
  }
  gl_FragColor = vec4(lit / steps, -v.z, 0.5, 0.5);
}`;

const BLUR_FRAG = /* glsl */`
uniform sampler2D tSrc; uniform vec2 dir; uniform float sharp;
varying vec2 vUv;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), mx = textureSize(tSrc, 0) - 1; vec4 c = texelFetch(tSrc, p, 0);
  vec3 n = vec3(c.ba * 2.0 - 1.0, 0.0); n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
  float W[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  float s = c.r * W[0], ws = W[0];
  for (int i = 1; i < 5; i++) for (int k = -1; k <= 1; k += 2) {
    vec4 t = texelFetch(tSrc, clamp(p + ivec2(dir) * i * k, ivec2(0), mx), 0);
    vec3 tn = vec3(t.ba * 2.0 - 1.0, 0.0); tn.z = sqrt(max(0.0, 1.0 - dot(tn.xy, tn.xy)));
    float w = W[i] * exp(-abs(t.g - c.g) / max(c.g, 1e-3) * sharp) * max(dot(n, tn), 0.0);
    s += t.r * w; ws += w;
  }
  gl_FragColor = vec4(s / max(ws, 1e-4), c.gba);
}`;

// colour * AO, then haze with sun in-scattering (shafts from the march)
const LIT_FRAG = /* glsl */`
${COMMON}
uniform sampler2D tColor, tAO, tVol;
uniform vec3 camPos, sunDir, sunCol, hazeCol, extRGB, aoTint;
uniform vec3 hero, companion;
uniform float wetRoads;
float contact(vec3 delta) {
  float height = 1.0 - smoothstep(0.06, 0.26, abs(delta.y));
  float r2 = dot(delta.xz, delta.xz);
  return height * (0.37 * exp(-r2 * 19.0) + 0.21 * exp(-r2 * 3.4));
}
// March only on the damp asphalt mask. Reject occluders in front of the
// road and taper at the screen boundary, revealing the sky probe below.
vec3 roadReflection(vec3 pos, vec3 rd, vec3 base, float mask) {
  vec3 ray = transpose(mat3(camWorld)) * reflect(rd, vec3(0., 1., 0.));
  float previous = 0.0;
  for (int i = 1; i <= 14; i++) {
    float dist = float(i) * (0.16 + 0.14 * float(i));
    vec3 samplePos = pos + ray * dist;
    vec4 clip = proj * vec4(samplePos, 1.);
    if (clip.w < 0.1) break;
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    vec2 edge = min(uv, 1.0 - uv);
    if (min(edge.x, edge.y) < 0.0) break;
    float depth = linZ(textureLod(tDepth, uv, 0.).r);
    float gap = -samplePos.z - depth;
    if (gap > 0.0 && depth > -pos.z + 0.08 && gap < dist - previous + 0.15) {
      float fade = smoothstep(0.0, 0.08, min(edge.x, edge.y));
      float fresnel = pow(1.0 - abs(rd.y), 3.0);
      // The footprint spreads vertically for distant hits on rough asphalt.
      vec2 spread = vec2(0.45, 0.65 + dist * 0.12) / vec2(textureSize(tColor, 0));
      vec3 reflected = 0.5 * textureLod(tColor, uv, 0.).rgb
        + 0.25 * (textureLod(tColor, uv + spread, 0.).rgb + textureLod(tColor, uv - spread, 0.).rgb);
      return mix(base, min(reflected, vec3(2.)), mask * fade * (0.1 + 0.42 * fresnel));
    }
    previous = dist;
  }
  return base;
}
uniform float fogA, fogB, fogStart, mieG, sunScatter, aoIntensity, useAO, useVol, skyHaze;
varying vec2 vUv;
float upsample(sampler2D t, vec2 uv, float zFull){
  vec2 hs = vec2(textureSize(t, 0)); ivec2 b = ivec2(floor(uv * hs - 0.5)); float s = 0.0, w = 0.0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 v = texelFetch(t, clamp(b + ivec2(i, j), ivec2(0), ivec2(hs) - 1), 0).rg;
    float wt = 1.0 / (1e-3 + abs(v.y - zFull) / max(zFull, 1e-3)); s += v.x * wt; w += wt;
  }
  return s / max(w, 1e-6);
}
float hg(float mu, float g){ float g2 = g * g; return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5); }
void main(){
  vec4 source = texture(tColor, vUv);
  vec3 col = source.rgb;
  float d = texture(tDepth, vUv).x;
  vec3 v = vpos(vUv, d); vec3 wp = (camWorld * vec4(v, 1.0)).xyz;
  float zFull = -v.z;
  bool sky = d >= 0.99999;
  if (!sky && useAO > 0.5) {
    float ao = pow(clamp(upsample(tAO, vUv, zFull), 0.0, 1.0), aoIntensity);
    float Lm = dot(col, vec3(0.2126, 0.7152, 0.0722));
    ao = mix(1.0, ao, mix(1.0, 0.45, smoothstep(0.6, 3.0, Lm)));
    col *= mix(vec3(1.0), aoTint, 1.0 - ao);
  }
  vec3 rd = wp - camPos; float t = length(rd); rd /= max(t, 1e-4);
  float wet = (1.0 - source.a) * wetRoads;
  if (wet > 0.025 && t < 38.0 && wp.y > 0.02 && wp.y < 0.11 && rd.y < 0.0) {
    col = roadReflection(v, rd, col, wet * (1.0 - smoothstep(24.0, 38.0, t)));
  }
  col *= 1.0 - max(contact(wp - hero), contact(wp - companion));
  if (sky) t = 900.0;
  float lit = useVol > 0.5 ? clamp(upsample(tVol, vUv, sky ? 1e4 : zFull), 0.0, 1.0) : 1.0;
  float tt = max(t - fogStart, 0.0);
  float ry = abs(rd.y) < 1e-3 ? (rd.y < 0.0 ? -1e-3 : 1e-3) : rd.y;
  float od = (fogA / fogB) * exp(-camPos.y * fogB) * (1.0 - exp(-tt * ry * fogB)) / ry;
  vec3 Tr = exp(-max(od, 0.0) * extRGB);
  float mu = dot(rd, sunDir);
  vec3 ins = hazeCol + sunCol * sunScatter * hg(mu, mieG) * mix(0.25, 1.0, lit);
  if (sky) col = mix(col, col * Tr + ins * (1.0 - Tr), skyHaze);
  else col = col * Tr + ins * (1.0 - Tr);
  // near-field shafts: lit air between camera and surface glows toward the sun
  float near = 1.0 - exp(-min(t, 120.0) * fogA * 0.9);
  col += sunCol * sunScatter * 0.2 * hg(mu, 0.6) * lit * near;
  vec3 cc = max(col, 0.0); cc /= 1.0 + cc;   // compressed: bilinear taps then average what the Kuwahara compares
  float y = dot(cc, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(cc, y * y);
}`;

const DOWN_FRAG = /* glsl */`
uniform sampler2D src; uniform vec2 texel; uniform float karis; varying vec2 vUv;
vec3 T(float x, float y){ vec3 c = texture(src, vUv + vec2(x, y) * texel).rgb; return karis > 0.5 ? c / max(1.0 - c, vec3(1.0 / 13.0)) : c; }   // first pass reads the compressed lit target
float kw(vec3 c){ return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))); }
void main(){
  vec3 a=T(-2.,2.), b=T(0.,2.), c=T(2.,2.), d=T(-2.,0.), e=T(0.,0.), f=T(2.,0.), g=T(-2.,-2.), h=T(0.,-2.), i=T(2.,-2.), j=T(-1.,1.), k=T(1.,1.), l=T(-1.,-1.), m=T(1.,-1.);
  vec3 o;
  if (karis > 0.5) { vec3 g0=(a+b+d+e)*.25, g1=(b+c+e+f)*.25, g2=(d+e+g+h)*.25, g3=(e+f+h+i)*.25, g4=(j+k+l+m)*.25;
    float w0=kw(g0)*.125, w1=kw(g1)*.125, w2=kw(g2)*.125, w3=kw(g3)*.125, w4=kw(g4)*.5;
    o = (g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
  } else o = e*.125 + (a+c+g+i)*.03125 + (b+d+f+h)*.0625 + (j+k+l+m)*.125;
  gl_FragColor = vec4(min(max(o, 0.0), vec3(karis > 0.5 ? 12.0 : 6e4)), 1.0);   // the sun disc would flood the bloom
}`;
const UP_FRAG = /* glsl */`
uniform sampler2D src; uniform vec2 r; varying vec2 vUv;
void main(){
  vec3 s = texture(src, vUv).rgb * 4.0;
  s += (texture(src, vUv + vec2(-r.x, 0.0)).rgb + texture(src, vUv + vec2(r.x, 0.0)).rgb + texture(src, vUv + vec2(0.0, r.y)).rgb + texture(src, vUv + vec2(0.0, -r.y)).rgb) * 2.0;
  s += texture(src, vUv + vec2(-r.x, r.y)).rgb + texture(src, vUv + vec2(r.x, r.y)).rgb + texture(src, vUv + vec2(-r.x, -r.y)).rgb + texture(src, vUv + vec2(r.x, -r.y)).rgb;
  gl_FragColor = vec4(s / 16.0, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
#include <common>
uniform sampler2D tLit, tBloom;
uniform highp sampler2D tDepth;
uniform vec2 res;
uniform sampler2D tNoise;
uniform float kStep;
uniform float cNear, cFar, radius, inkStrength, paperStrength, wobble, vignette, bloomStrength, bloomLevels, contrast, sat, splitAmt;
uniform vec3 wb, inkColor, paperColor, shadowTone, highTone;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float linDepth(vec2 uv) { float d = texture2D(tDepth, uv).x; return cNear * cFar / max(cFar - d * (cFar - cNear), 1e-6); }
vec3 expand(vec3 c){ return c / max(vec3(1e-4), 1.0 - c); }
// Kuwahara over four 3x3 quadrants, each read as four bilinear taps (tent weights): 16 taps instead of 25,
// variance on luma (alpha holds luma^2), on the compressed colour the lit pass wrote
vec3 kuwahara(vec2 uv) {
  vec2 px = 1.0 / res; float a = 0.5, b = 0.5 + kStep;
  float best = 1e9; vec3 o = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    vec2 sg = vec2(k == 1 || k == 3 ? 1.0 : -1.0, k >= 2 ? 1.0 : -1.0) * px;
    vec4 m = (texture2D(tLit, uv + vec2(a, a) * sg) + texture2D(tLit, uv + vec2(b, a) * sg) + texture2D(tLit, uv + vec2(a, b) * sg) + texture2D(tLit, uv + vec2(b, b) * sg)) * 0.25;
    float mu = dot(m.rgb, vec3(0.2126, 0.7152, 0.0722)); float v = m.a - mu * mu;
    if (v < best) { best = v; o = m.rgb; }
  }
  return expand(o);
}
// Local, range-limited detail recovery before grading. Keep thin branches
// and the edges of high-contrast signs free of bright sharpening halos.
vec3 detail(vec2 uv, vec2 px) {
  vec3 c = texture2D(tLit, uv).rgb;
  vec3 a = texture2D(tLit, uv + vec2(px.x, 0.)).rgb;
  vec3 b = texture2D(tLit, uv - vec2(px.x, 0.)).rgb;
  vec3 d = texture2D(tLit, uv + vec2(0., px.y)).rgb;
  vec3 e = texture2D(tLit, uv - vec2(0., px.y)).rgb;
  vec3 lo = min(min(a, b), min(d, e)), hi = max(max(a, b), max(d, e));
  vec3 gain = 0.44 * (1.0 - smoothstep(vec3(0.08), vec3(0.45), hi - lo));
  return expand(clamp(c + gain * (c - (a+b+d+e) * 0.25), min(c,lo), max(c,hi)));
}
vec3 softLight(vec3 b, vec3 s){ vec3 r1 = 2.0*b*s + b*b*(1.0 - 2.0*s), r2 = sqrt(max(b, 0.0))*(2.0*s - 1.0) + 2.0*b*(1.0 - s); return mix(r1, r2, step(0.5, s)); }
void main() {
  vec2 px = 1.0 / res;
  vec4 nz = radius > 0.5 ? texture2D(tNoise, vUv) : vec4(0.5);   // baked once per resize: wobble xy, grain, blotch
  vec2 w = (nz.xy - 0.5) * wobble * px * 2.0;
  vec2 uv = vUv + w;
  vec3 col = radius > 0.5 ? kuwahara(uv) : detail(uv, px);
  // ink: depth discontinuities, thin and broken, fading with distance
  float edge = 0.0;
  if (inkStrength > 0.0) {
  float d0 = linDepth(uv);
  vec2 o = px * mix(1.4, 0.8, smoothstep(4.0, 40.0, d0));
  float dl = linDepth(uv - vec2(o.x, 0.0)), dr = linDepth(uv + vec2(o.x, 0.0)), du = linDepth(uv + vec2(0.0, o.y)), dd = linDepth(uv - vec2(0.0, o.y));
  float lap = abs(dl + dr + du + dd - 4.0 * d0) / max(d0, 0.5);
  edge = smoothstep(0.04, 0.14, lap) * mix(0.55, 1.0, vnoise(gl_FragCoord.xy * 0.35)) * (1.0 - smoothstep(40.0, 160.0, d0));
  }
  // The additive mip pyramid contributes one copy of the image energy per level.
  col = mix(col, texture2D(tBloom, vUv).rgb / bloomLevels, bloomStrength);
  // grade in linear: white balance, log contrast around mid grey, saturation
  col *= wb;
  vec3 lg = log2(max(col, vec3(1e-6)));
  col = exp2((lg - log2(0.18)) * contrast + log2(0.18));
  float Y = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = max(mix(vec3(Y), col, sat), 0.0);
  col = mix(col, inkColor * (0.5 + 0.5 * min(Y, 1.0)), edge * inkStrength);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0);
  // split toning: cool shadows, amber highlights
  float tl = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  c = mix(c, softLight(c, mix(vec3(0.5), shadowTone, 1.0 - tl)), splitAmt);
  c = mix(c, softLight(c, mix(vec3(0.5), highTone, tl)), splitAmt);
  // paper and vignette
  float grain = nz.z, blotch = nz.w;
  c *= mix(1.0, 0.93 + 0.1 * grain, paperStrength);
  c = mix(c, c * paperColor, paperStrength * (0.5 + 0.5 * blotch));
  vec2 q = vUv - 0.5;
  c *= 1.0 - vignette * smoothstep(0.3, 0.9, length(q * vec2(1.1, 1.0)));
  gl_FragColor = vec4(c, 1.0);
}`;

// the paper and brush-wobble noise never changes for a given screen size, so it is drawn once into a texture
const NOISE_FRAG = /* glsl */`
uniform vec2 res; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec2 fc = vUv * res;
  gl_FragColor = vec4(fbm(vUv * 9.0 + 3.1), fbm(vUv * 9.0 - 7.7),
    fbm(fc * 0.45) * 0.6 + fbm(fc * vec2(0.04, 0.9)) * 0.4, fbm(vUv * vec2(3.0, 2.0) + 11.0));
}`;

export const LOOKS = {
  // painted finish strength; lighting is the same for all
  real: { radius: 0, inkStrength: 0.0, paperStrength: 0.0, wobble: 0.0, vignette: 0.22 },
  subtle: { radius: 2, inkStrength: 0.3, paperStrength: 0.22, wobble: 0.5, vignette: 0.25 },
  ink: { radius: 3, inkStrength: 0.75, paperStrength: 0.7, wobble: 1.0, vignette: 0.32 },
};

function rt(w, h, o = {}) {
  return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
}

export class Post {
  constructor(renderer, look = 'real', q = {}) {
    this.r = renderer; this.q = q;
    this.useAO = q.ao !== false; this.useVol = q.shafts !== false && renderer.shadowMap.enabled;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.scene = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q.msaa ?? 4 });
    this.scene.depthTexture = new THREE.DepthTexture(size.x, size.y); this.scene.depthTexture.type = THREE.UnsignedIntType;
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.ao = rt(1, 1, near); this.ao2 = rt(1, 1, near); this.vol = rt(1, 1, near); this.vol2 = rt(1, 1, near);
    this.lit = rt(1, 1);
    this.noise = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mips = []; for (let i = 0; i < (this.useAO ? 6 : 4); i++) this.mips.push(rt(1, 1, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }));

    const cam = { proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() },
      fullRes: { value: size.clone() }, cNear: { value: 0.1 }, cFar: { value: 1000 }, tDepth: { value: this.scene.depthTexture } };
    this.cam = cam;
    const kernel = [...Array(16)].map((_, k) => { const th = 2.399963 * k, r = Math.sqrt(k + 0.5) / 4; const x = r * Math.cos(th), y = r * Math.sin(th); return new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))); });
    const M = (frag, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false, ...o });
    this.mAO = M(AO_FRAG, { ...cam, radius: { value: 1.1 }, falloffLen: { value: 0.35 }, kernel: { value: kernel } });
    this.mBlur = M(BLUR_FRAG, { tSrc: { value: null }, dir: { value: new THREE.Vector2(1, 0) }, sharp: { value: 18 } });
    if (this.useVol) this.mVol = M(VOL_FRAG, { ...cam, tShadow: { value: null }, shadowMatrix: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() }, steps: { value: q.shaftSteps ?? 24 }, maxDist: { value: 110 } });
    this.mLit = M(LIT_FRAG, { ...cam, tColor: { value: this.scene.texture }, tAO: { value: this.ao.texture }, tVol: { value: this.vol.texture },
      hero: { value: new THREE.Vector3() }, companion: { value: new THREE.Vector3() }, wetRoads: { value: 0 },
      camPos: { value: new THREE.Vector3() }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunCol: { value: new THREE.Vector3(1.0, 0.64, 0.34) }, hazeCol: { value: new THREE.Vector3(0.66, 0.63, 0.6) }, extRGB: { value: new THREE.Vector3(0.85, 0.95, 1.1) },
      aoTint: { value: new THREE.Vector3(0.42, 0.40, 0.48) },
      fogA: { value: 0.0028 }, fogB: { value: 0.03 }, fogStart: { value: 10 }, mieG: { value: 0.76 }, sunScatter: { value: 0.24 },
      aoIntensity: { value: 1.6 }, useAO: { value: this.useAO ? 1 : 0 }, useVol: { value: this.useVol ? 1 : 0 }, skyHaze: { value: 0.35 } });
    this.mDown = M(DOWN_FRAG, { src: { value: null }, texel: { value: new THREE.Vector2() }, karis: { value: 0 } });
    this.mUp = M(UP_FRAG, { src: { value: null }, r: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    const L = LOOKS[look] || LOOKS.real;
    this.mNoise = M(NOISE_FRAG, { res: { value: size.clone() } });
    this.mFinal = M(FINAL_FRAG, { tLit: { value: this.lit.texture }, tNoise: { value: this.noise.texture }, kStep: { value: Math.max(1, L.radius - 1) }, tBloom: { value: this.mips[0].texture }, tDepth: { value: this.scene.depthTexture },
      res: { value: size.clone() }, cNear: cam.cNear, cFar: cam.cFar,
      radius: { value: L.radius }, inkStrength: { value: L.inkStrength }, paperStrength: { value: L.paperStrength }, wobble: { value: L.wobble }, vignette: { value: L.vignette },
      bloomLevels: { value: this.mips.length }, bloomStrength: { value: 0.03 }, contrast: { value: 1.045 }, sat: { value: 1.07 }, splitAmt: { value: 0.36 },
      wb: { value: new THREE.Vector3(1.05, 1.0, 0.92) }, inkColor: { value: new THREE.Color('#2a2630') }, paperColor: { value: new THREE.Color('#fbf3e4') },
      shadowTone: { value: new THREE.Vector3(0.42, 0.5, 0.62) }, highTone: { value: new THREE.Vector3(0.68, 0.56, 0.42) } }, { toneMapped: true });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mFinal); this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad);
    this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.setSize();
  }

  setSun(light, dir) { this.sun = light; this.sunDir = dir; }

  setLook(name) {
    const look = LOOKS[name] || LOOKS.real;
    const uniforms = this.mFinal.uniforms;
    for (const [key, value] of Object.entries(look)) uniforms[key].value = value;
    uniforms.kStep.value = Math.max(1, look.radius - 1);
    this.noiseDirty = look.radius > 0;
    if (this.noiseDirty) this.noise.setSize(this.scene.width, this.scene.height);
  }

  setNight(on, sunset = false) {
    const u = this.mLit.uniforms;
    u.hazeCol.value.set(...(on ? [0.037, 0.065, 0.13] : sunset ? [0.72, 0.49, 0.36] : [0.56, 0.69, 0.82]));
    u.fogA.value = on ? 0.004 : sunset ? 0.0045 : 0.0025;
    u.sunScatter.value = on ? 0.0 : sunset ? 0.35 : 0.18;
    this.mFinal.uniforms.wb.value.set(...(on ? [0.96, 1, 1.08] : [1.02, 1, 0.98]));
    this.mFinal.uniforms.bloomStrength.value = on ? 0.17 : sunset ? 0.125 : 0.075;   // lamps and lit windows glow at night
  }

  // indoors: no sun, no sky haze or shafts, a little warm air in the room; restored on the way out
  setIndoor(on) {
    const u = this.mLit.uniforms, f = this.mFinal.uniforms;
    if (on) {
      this.saved = { sun: this.sun, haze: u.hazeCol.value.clone(), scatter: u.sunScatter.value, fogA: u.fogA.value, wb: f.wb.value.clone(), bloom: f.bloomStrength.value };
      this.sun = null; u.hazeCol.value.set(0.07, 0.05, 0.04); u.sunScatter.value = 0; u.fogA.value = 0.004;
      f.wb.value.set(1.03, 1.0, 0.95); f.bloomStrength.value = 0.06;
    } else if (this.saved) {
      const v = this.saved; this.sun = v.sun; u.hazeCol.value.copy(v.haze); u.sunScatter.value = v.scatter; u.fogA.value = v.fogA;
      f.wb.value.copy(v.wb); f.bloomStrength.value = v.bloom; this.saved = null;
    }
  }

  setSize() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2());
    const hw = Math.ceil(s.x / 2), hh = Math.ceil(s.y / 2);
    this.scene.setSize(s.x, s.y);
    if (this.useAO) { this.ao.setSize(hw, hh); this.ao2.setSize(hw, hh); }
    if (this.useVol) { this.vol.setSize(hw, hh); this.vol2.setSize(hw, hh); }
    this.lit.setSize(s.x, s.y);
    let w = s.x, h = s.y; for (const m of this.mips) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); m.setSize(w, h); }
    this.cam.fullRes.value.copy(s); this.mFinal.uniforms.res.value.copy(s);
    this.mNoise.uniforms.res.value.copy(s); this.noiseDirty = this.mFinal.uniforms.radius.value > 0;
    if (this.noiseDirty) this.noise.setSize(s.x, s.y);
  }

  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qScene, this.qCam); }

  blur(src, tmp) {
    const u = this.mBlur.uniforms;
    u.tSrc.value = src.texture; u.dir.value.set(1, 0); this.pass(this.mBlur, tmp);
    u.tSrc.value = tmp.texture; u.dir.value.set(0, 1); this.pass(this.mBlur, src);
  }

  render(scene, camera, player, side) {
    // Reconstruct from the very same camera transform as the beauty pass.
    camera.updateMatrixWorld();
    const uLit = this.mLit.uniforms;
    uLit.hero.value.copy(player.root.position);
    const other = side?.c?.root;
    if (other?.visible && other.parent === scene) uLit.companion.value.copy(other.position);
    else uLit.companion.value.set(0, -100, 0);
    const r = this.r, c = this.cam;
    c.proj.value.copy(camera.projectionMatrix); c.projInv.value.copy(camera.projectionMatrixInverse); c.camWorld.value.copy(camera.matrixWorld);
    c.cNear.value = camera.near; c.cFar.value = camera.far;
    const prevAuto = r.autoClear;
    if (this.noiseDirty) { this.pass(this.mNoise, this.noise); this.noiseDirty = false; }
    r.setRenderTarget(this.scene); r.render(scene, camera);
    if (this.useAO) { this.pass(this.mAO, this.ao); this.blur(this.ao, this.ao2); }
    if (this.useVol && this.sun?.shadow?.map?.depthTexture) {
      const u = this.mVol.uniforms; u.tShadow.value = this.sun.shadow.map.depthTexture; u.shadowMatrix.value.copy(this.sun.shadow.matrix); u.camPos.value.copy(camera.position);
      this.pass(this.mVol, this.vol); this.blur(this.vol, this.vol2);
      this.mLit.uniforms.useVol.value = 1;
    } else this.mLit.uniforms.useVol.value = 0;
    const ul = this.mLit.uniforms; ul.camPos.value.copy(camera.position); if (this.sunDir) ul.sunDir.value.copy(this.sunDir);
    this.pass(this.mLit, this.lit);
    // bloom chain
    const d = this.mDown.uniforms; let src = this.lit;
    this.mips.forEach((m, i) => { d.src.value = src.texture; d.texel.value.set(1 / src.width, 1 / src.height); d.karis.value = i === 0 ? 1 : 0; this.pass(this.mDown, m); src = m; });
    const u = this.mUp.uniforms;
    for (let i = this.mips.length - 2; i >= 0; i--) { const s = this.mips[i + 1]; u.src.value = s.texture; u.r.value.set(1.5 / s.width, 1.5 / s.height); r.autoClear = false; this.pass(this.mUp, this.mips[i]); r.autoClear = prevAuto; }
    this.pass(this.mFinal, null);
  }
}
