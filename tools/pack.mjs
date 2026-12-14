// Compresses source GLBs (assets/source/characters) into the shipped folder (assets/characters)
// with meshoptimizer's gltfpack: quantised + meshopt-compressed geometry (-cc), material and
// node names kept (-km -kn: the game re-colours NPCs by material name and finds bones by name).
// anims.glb keeps every keyframe (-ac) because its clips are retargeted across characters.
import { execFileSync } from 'node:child_process';
import { readdirSync, mkdirSync, statSync } from 'node:fs';
const SRC = 'assets/source/characters', OUT = 'assets/characters';
mkdirSync(OUT, { recursive: true });
let a = 0, b = 0;
for (const f of readdirSync(SRC).filter((f) => f.endsWith('.glb'))) {
  const args = ['-i', `${SRC}/${f}`, '-o', `${OUT}/${f}`, '-cc', '-km', '-kn'];
  if (f === 'anims.glb') args.push('-ac');
  execFileSync('node_modules/.bin/gltfpack', args, { stdio: 'pipe' });
  const s = statSync(`${SRC}/${f}`).size, o = statSync(`${OUT}/${f}`).size; a += s; b += o;
  console.log(f.padEnd(28), (s / 1024).toFixed(0).padStart(6), 'KB ->', (o / 1024).toFixed(0).padStart(5), 'KB');
}
console.log('total', (a / 1048576).toFixed(2), 'MB ->', (b / 1048576).toFixed(2), 'MB');
