// Lighting and surface detail shared by the campus interiors.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as TX from './textures.js';

let probe;

// Use one of the outdoor frames from the campus contact sheets for each room.
// Keep a little margin on all sides so mip filtering never samples another frame.
export function windowMaterial(sheet, left, bottom, width, height, side = 0) {
  const map = TX.texLoader.load(`assets/views/${sheet}.jpg`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.offset.set(left, bottom);
  map.repeat.set(width, height);
  const glass = new THREE.MeshBasicMaterial({ map });
  if (side) {
    // A single distant view spans the whole bank of classroom / mess windows.
    // Sample by sightline so the same tree does not repeat in every pane.
    glass.onBeforeCompile = shader => {
      shader.uniforms.windowSide = { value: side };
      shader.vertexShader = 'varying vec3 through;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        through = (modelMatrix * vec4(transformed, 1.)).xyz - cameraPosition;
      `);
      shader.fragmentShader = 'varying vec3 through; uniform float windowSide; uniform mat3 mapTransform;\n'
        + shader.fragmentShader.replace('#include <map_fragment>', `
          vec3 gaze = normalize(through);
          float azimuth = atan(gaze.z * windowSide, max(0.001, gaze.x * windowSide));
          vec2 uvGlass = vec2(0.5 + azimuth / PI, 0.45 + asin(clamp(gaze.y, -1., 1.)) / 1.9);
          vec2 photoUV = (mapTransform * vec3(clamp(uvGlass, 0.01, 0.99), 1.)).xy;
          vec3 outside = texture2D(map, photoUV).rgb;
          float grazing = pow(1.0 - abs(gaze.x), 4.);
          diffuseColor.rgb *= mix(outside, vec3(0.68, 0.72, 0.78), 0.24 * grazing);
        `);
    };
  }
  return glass;
}

export function prepareInterior(room, renderer) {
  if (!probe) {
    const studio = new RoomEnvironment();
    const generator = new THREE.PMREMGenerator(renderer);
    probe = generator.fromScene(studio, 0.04);
    generator.dispose();
    studio.dispose();
  }
  room.scene.environment = probe.texture;
  const M = room.M;
  for (const m of Object.values(M)) {
    if (!m?.isMeshStandardMaterial || !m.map) continue;
    const name = m.map.name.split('_')[0];
    if (['Wood049', 'Tiles074', 'Plaster001'].includes(name)) {
      m.normalMap = TX.photo(name + '_NormalGL', { srgb: false });
      m.normalScale.setScalar(name === 'Tiles074' ? 0.78 : 0.46);
      m.roughnessMap = TX.photo(name + '_Roughness', { srgb: false });
      m.roughness = Math.min(1, m.roughness * 1.35);
    }
  }
  // Soft fabric highlights at grazing angles on seats, linen and curtains.
  for (const key of ['fabric', 'curtain', 'chair', 'sheet', 'pillow', 'runner', 'linen', 'drape', 'head']) {
    const cloth = M[key];
    if (!cloth) continue;
    cloth.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float velvet = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight *= 1.0 + 0.65 * velvet;
        outgoingLight += 0.035 * velvet * sqrt(diffuseColor.rgb);
        #include <opaque_fragment>
      `);
    };
  }
  if (room.sun) {
    room.sun.shadow.camera.updateProjectionMatrix();
    room.sun.shadow.radius = 2.4;
  }
}

export function lightInterior(room, period) {
  const scripted = room.mode === 'chill' || room.mode === 'party';
  const night = scripted || period === 'night';
  const sunset = period === 'sunset';
  room.scene.environmentIntensity = scripted ? 0.012 : night || !room.sun ? 0.09 : 0.18;
  if (!room.sun) return;
  const window = room.M.view;
  window.color.set(night ? 0x496799 : sunset ? 0xffc796 : 0xfffaff);
  window.color.multiplyScalar(night ? 0.46 : sunset ? 1.6 : 2.2);
  if (scripted) return;
  const small = !!room.tube;
  room.sun.color.set(night ? 0x91afff : sunset ? 0xffa455 : 0xffdfac);
  room.sun.intensity = night ? 0.18 : small ? 3.15 : 2.25;
  room.hemi.color.set(night ? 0xbcc7ea : 0xdbe8ff);
  room.hemi.intensity = night ? 0.64 : small ? 0.9 : 1.04;
}
