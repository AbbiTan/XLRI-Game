// Run against the local asset server, with Playwright installed as for playtest.cjs.
// Exercise the actual GLBs and mixer in isolation, without loading the campus.
const { chromium } = require('playwright');
const { build } = require('esbuild');
const assert = require('node:assert/strict');

async function main() {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/');
    await page.route(base.href, route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }));
    await page.goto(base.href);
    const { outputFiles } = await build({
      stdin: { contents: `
        export * from './src/chars.js';
        export * from './src/scenes.js';
        export * from './src/vapour.js';
        export { HostelRoom } from './src/hostel.js';
        export { Bike } from './src/bike.js';
        export { ChaseCam } from './src/camera.js';
        export { fingerAxis } from './src/ik.js';
        export { Player } from './src/player.js';
        export { Sidekick } from './src/sidekick.js';
        export * as T from 'three';
      `, resolveDir: process.cwd() }, bundle: true, globalName: 'Rig', write: false,
    });
    await page.addScriptTag({ content: outputFiles[0].text });
    await page.evaluate(() => Rig.loadCharacters());
    for (const fps of [30, 60, 120]) {
      const result = await page.evaluate(fps => {
        const { T, Character, Player, Smoke, Smoker, Steam, Sidekick, HostelRoom } = Rig;
        const dt = 1 / fps, point = new T.Vector3();
        const scene = new T.Scene(), smoke = new Smoke(scene);
        const player = new Player(scene, { col: null });
        const side = new Sidekick(scene);
        side.attach(new Character('Hero_Arjun', { height: 1.76 }));
        side.takeSeat({ x: 1.1, y: 2.4, z: -1.9, hip: .49, heading: 1.2, sideClip: 'SitIdle' });
        let drift = 0, lipError = 0, blinks = 0, jaw = 0;
        for (const c of [player.char, side.c]) {
          const b = c.seatPose.bones;
          c.play('SitIdle', { fade: 0 });
          for (let i = 0; i < fps; i++) c.update(dt);
          const joints = [b.Hips, b.LeftFoot, b.RightFoot];
          const rest = joints.map(j => j.getWorldPosition(new T.Vector3()));
          c.face.speak('A word, a pause.', 1.45);
          for (const clip of ['SitTalk', 'SitClap', 'SitTea', 'SitWrite', 'SitIdle']) {
            if (!c.clips.some(a => a.name === clip)) continue;
            c.play(clip, { fade: .35 });
            for (let i = 0; i < 2 * fps; i++) {
              c.update(dt);
              joints.forEach((j, k) => { drift = Math.max(drift, j.getWorldPosition(point).distanceTo(rest[k])); });
              if (c.face.expression.y > .8) blinks++;
              jaw = Math.max(jaw, c.face.expression.x);
            }
          }
          const smoking = new Smoker(c, scene, smoke, { side: c === player.char ? 'Left' : 'Right' });
          for (let i = 0; i < 4 * fps; i++) {
            c.update(dt);
            c.gaze.update(dt, c.root.localToWorld(point.set(.6, 1.11, 1)), .75);
            smoking.update(dt, c.root.rotation.y);
            smoke.update(dt);
            if (smoking.w > .99) lipError = Math.max(lipError, c.face.lips(point).distanceTo(smoking.cig.position));
          }
          smoking.setVisible(false);
        }
        const seatError = side.c.seatPose.bones.Hips.getWorldPosition(point).distanceTo(new T.Vector3(1.1, 2.89, -1.9));
        const steam = new Steam(scene, [new T.Vector3(), new T.Vector3(.8,0,0)], fps === 30);
        for (let i = 0; i < 2 * fps; i++) steam.update(dt, new T.Vector3());
        const room = Object.create(HostelRoom.prototype);
        Object.assign(room, { scene, smoke, abhinav: side.c, holder: 'a', puffN: 2 });
        const a = room.abhSmoke = new Smoker(side.c, scene, smoke, { every: 7 });
        a.t = 10.95;
        side.c.root.position.set(-1.12, .08, -1.72);
        side.c.root.rotation.y = player.heading = player.root.rotation.y = Math.PI / 2;
        player.root.position.set(-1.12, .109, -.98);
        let holders = 0, discontinuity = 0, prior;
        for (let i = 0; i < 2 * fps; i++) {
          side.c.update(dt); player.char.update(dt);
          room.shareSmoke(dt, player, true);
          const visible = [a, room.reetSmoke].filter(s => s.cig.visible);
          if (visible.length !== 1) holders++;
          const current = visible[0].cig.position;
          if (prior && room.pass?.t >= .9 && room.pass.t < .9 + dt) discontinuity = current.distanceTo(prior);
          prior = current.clone();
        }
        const holder = room.holder;
        room.shareSmoke(dt, player, false);
        return { fps, drift, seatError, lipError, blinks, jaw, holders, holder, discontinuity, reset: room.holder,
          steam: steam.smoke.n, emissions: smoke.next };
      }, fps);
      console.log(result);
      assert(result.drift < .001 && result.seatError < .015, 'seat or foot drift');
      assert(result.blinks > 0 && result.jaw > .45, 'expression cues');
      assert(result.lipError < .012, 'lip contact');
      assert(result.holders === 0 && result.holder === 'r' && result.reset === 'a', 'handoff and phone interruption');
      assert(result.discontinuity < .015, 'handoff continuity');
      assert(result.steam > 30 && result.emissions > 0, 'vapour active');
    }
    // Both steering and lean change the target in 3D. Compare the palm
    // against the moving handlebar, then verify dismount releases the grip.
    const ride = await page.evaluate(() => {
      const { T, Player, Bike, ChaseCam, Sidekick, fingerAxis } = Rig;
      const scene = new T.Scene(), player = new Player(scene, { col: { resolve: (x,z) => [x,z] } });
      const bike = new Bike(), v = new T.Vector3(), q = new T.Quaternion(), grip = new T.Vector3();
      scene.add(bike.root); player.mount(bike);
      let maxGap = 0, pedalTilt = 0;
      for (const fps of [30,60,120]) for (let i = 0; i < fps*3; i++) {
        player.update(1/fps, { mx:0, mz:1, throttle:1, steer:Math.sin(i*2/fps) });
        if (i < fps/2) continue;
        for (const side of ['Left','Right']) {
          const hand = player.char.seatPose.bones[side+'Hand'];
          const palm = hand.getWorldPosition(new T.Vector3());
          palm.addScaledVector(fingerAxis(player.char,side,v).applyQuaternion(hand.getWorldQuaternion(q)), .069);
          bike.gripWorld(side === 'Left' ? 1 : -1, grip);
          grip.addScaledVector(v.set(0,1,0).transformDirection(bike.steer.matrixWorld), .029);
          maxGap = Math.max(maxGap, palm.distanceTo(grip));
        }
        for (const pedal of bike.pedals) pedalTilt = Math.max(pedalTilt, Math.abs(pedal.rotation.x+bike.crank.rotation.x));
      }
      const curled = player.rig.grips.some(mesh => mesh.morphTargetInfluences[0] === 1);
      const side = new Sidekick(scene);
      side.spawn(player); side.takeBike(bike);
      const camera = new T.PerspectiveCamera(54,16/9,.12,250);
      const chase = new ChaseCam(camera, { col: { firstHit: () => 1 } });
      chase.dist = 5.2; chase.snapBehind(player);
      for (let i = 0; i < 120; i++) {
        player.update(1/60, { mx:0, mz:1, throttle:1, steer:0 });
        side.update(1/60, player); chase.update(1/60, player);
      }
      camera.updateMatrixWorld();
      const screen = c => c.face.head.getWorldPosition(new T.Vector3()).project(camera);
      const gap = Math.abs(screen(player.char).x-screen(side.c).x);
      const visible = gap > .02 && chase.offset === 0 && chase.pitch > .28;
      player.dismount(scene); side.update(1/60,player);
      const passenger = visible && !bike.passenger && !side.c.seatPose.onCarrier && side.mode === 'follow';
      return { maxGap, pedalTilt, curled, passenger, released: player.rig.grips.every(mesh => mesh.morphTargetInfluences[0] === 0) };
    });
    console.log(ride);
    assert(ride.maxGap < .005 && ride.pedalTilt < .001 && ride.curled && ride.released && ride.passenger, 'cycling contact');
    // A seated player can put the phone away and resume any activity
    // without losing the prop, moving the seat or leaving effects behind.
    const checks = await page.evaluate(() => {
      const { T, Player } = Rig;
      const scene = new T.Scene(), player = new Player(scene, { col: null });
      const dt = 1 / 60, input = { mx: 0, mz: 0 };
      const results = {};
      function step(frames) {
        for (let i = 0; i < frames; i++) {
          player.update(dt, input);
          player.look.update(dt, player.lookTarget, .9);
          player.afterPose(dt);
        }
      }
      for (const [clip, prop] of [['SitTea', 'chai'], ['SitWrite', 'notes'], ['SitTea', 'roti']]) {
        player.seat = { x: 1, y: 2.4, z: -2, heading: Math.PI, hip: .53, clip, prop };
        player.pos.set(1, 0, -2);
        player.heading = Math.PI;
        player.seatLift = player.seat.hip - player.char.seatHeight;
        player.char.play(clip);
        player.holdProp(prop);
        step(90);
        const hips = player.char.seatPose.bones.Hips;
        const old = hips.getWorldPosition(new T.Vector3());
        if (prop === 'chai') results.steam = player.cupSteam.n > 0;
        if (prop === 'notes') {
          const pen = player.props.notes.children[2];
          results.writing = pen.visible && Math.abs(pen.position.x) < .089 && Math.abs(pen.position.z) < .118;
        }
        player.setPhone(true); step(40);
        const phone = player.props.phone;
        const holding = phone.visible && !player.props[prop].visible && player.phoneLook && !player.cupSteam.n;
        player.setPhone(false); step(40);
        results[prop] = holding && !phone.visible && player.props[prop].visible && !player.phoneLook &&
          old.distanceTo(hips.getWorldPosition(new T.Vector3())) < .001;
      }
      return results;
    });
    console.log(checks);
    assert(Object.values(checks).every(Boolean), 'prop contact and phone interruptions');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
