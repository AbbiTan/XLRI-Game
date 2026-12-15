// Exercise the actual controls, interaction distances and collision in free roam.
// Run against a local server with the same Playwright setup as playtest.cjs.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto((process.argv[2] || 'http://localhost:8765/') + '?free=1&seed=7&q=low');
  await page.waitForFunction(() => window.__XLRI__?.state().state === 'play', null, { timeout: 300000 });
  await page.evaluate(() => { __XLRI__.hold(); __XLRI__.sidekick(false); });
  const results = await page.evaluate(() => {
    const api = __XLRI__, { player, camera, cam, world, marks } = GAME;
    const tick = (time, fx = 0, sx = 0, sprint = false) => api.advance(time, { fx, sx, sprint }, false);
    const error = () => Math.abs(Math.atan2(Math.sin(cam.yaw-player.heading-Math.PI), Math.cos(cam.yaw-player.heading-Math.PI)));
    const checks = [];
    const test = (name, pass, value) => checks.push([name, pass, value]);
    const rack = world.vehicles.cycles.filter(([x,z]) => x < 5 && z > 194 && z < 199);
    test('16 stand cycles on the Admin verge', rack.length === 16 && rack.every(([x,z]) => !world.nearRoad(x, z, 0.9)), rack.length);
    api.teleport(0.4, -194.95); tick(0.2);
    const bikeKey = () => {
      dispatchEvent(new KeyboardEvent('keydown', {code:'KeyF'}));
      dispatchEvent(new KeyboardEvent('keyup', {code:'KeyF'}));
    };
    bikeKey(); tick(1);
    test('mount from stand, centred behind Reet', !!player.bike && cam.offset < 0.001 && error() < 0.01, cam.offset);
    tick(1.15, 1); tick(0.53, 1, 1);
    camera.updateMatrixWorld();
    const bikeTurn = error();
    test('riding through a turn, level horizon', player.pos.z < 191 && bikeTurn < 0.3 && Math.abs(camera.matrix.elements[1]) < 0.001, bikeTurn);
    // The bicycle can still turn as the handlebar settles, so verify the
    // mouse rotation in world space independently of the rider heading.
    const manual = cam.yaw - 230 * cam.sens;
    cam.look(230, -12); tick(0.2, 1);
    test('mouse override while cycling', Math.abs(cam.yaw-manual) < 1e-6, cam.yaw-manual);
    tick(0.85, 1);
    test('bike recentres after mouse release', error() < 0.02, error());
    bikeKey();
    for (const run of [false, true]) {
      api.teleport(-35,-272,0);
      tick(1.8, 0, 1, run);
      const expected = run ? 10 : 3;
      test((run ? 'run' : 'walk') + ' 90 degrees without orbiting', error() < 0.01 && Math.abs(player.pos.z-272) < 0.6 && player.pos.x > -35+expected, api.state().at);
      if (run) test('gentle sprint framing', cam.offset < 0.15 && camera.fov > 58 && camera.fov < 63, camera.fov);
    }
    api.teleport(-32,-270,0); tick(1.8,-1);
    test('on-foot reversal', error() < 0.01 && player.pos.z > 273, api.state().at);
    api.teleport(53.92,-171.5,173.27); tick(3.7,1,0,true);
    test('walkable library to Mukherjee corridor', player.pos.z > 192 && player.floor > 0.09, api.state().at);
    for (const [name, door, height] of [['LC1',marks.lc1Door,0.45], ['LC2',marks.lc2Door,1.56]]) {
      const [x,z,b] = door.out;
      api.teleport(x,-z,b+180); tick(2.4,1);
      const gap = Math.hypot(player.pos.x-door.x, player.pos.z-door.z);
      test(name+' stair approach', gap < 1.2 && Math.abs(player.floor-height)<0.01, {gap, floor: player.floor});
    }
    return checks;
  });
  for (const [name, ok, value] of results) console.log(ok ? 'PASS' : 'FAIL', name, value);
  assert.deepEqual(errors, []);
  assert.ok(results.every(([, ok]) => ok));
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try { await check(b); } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
