// End-to-end coverage for time trials. Requires the same Playwright setup as playtest.cjs.
// Run with node tools/trials.cjs http://localhost:8765/ [low|medium|high]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

async function test(browser) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.setDefaultTimeout(240000);
  const dir = 'work/trials';
  fs.mkdirSync(dir, { recursive: true });
  const capture = name => page.screenshot({ path: dir + '/' + name + '.png' });
  await page.goto((process.argv[2] || 'http://localhost:8765/') + '?seed=7&q=' + (process.argv[3] || 'low'));
  await page.waitForFunction(() => window.__XLRI__?.state().state === 'title');
  const before = await page.evaluate(() => { __XLRI__.hold(); return __XLRI__.save(); });
  await page.evaluate(() => document.fonts.ready);
  await capture('title');
  console.log('PASS  title loaded');
  await page.click('#titlemenu [data-act=trials]');
  await capture('courses');
  await page.click('[data-go=library]');
  const start = await page.evaluate(() => {
    __XLRI__.advance(1);
    return [__XLRI__.state().anim, document.getElementById('trial-time').textContent];
  });
  assert.deepEqual(start, ['Ride', '0:00.00']);
  await capture('library');
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  const turn = await page.evaluate(() => {
    const b = __XLRI__.state().bearing;
    const state = __XLRI__.advance(0.45, {}, false);
    return (state.bearing - b + 360) % 360;
  });
  await page.keyboard.up('d');
  await page.keyboard.up('w');
  assert.ok(turn > 5 && turn < 90, 'D steers to the right');
  await page.keyboard.press('p');
  const paused = await page.evaluate(() => {
    const timer = document.getElementById('trial-time'), time = timer.textContent;
    __XLRI__.advance(2, {}, false);
    return time === timer.textContent && time !== '0:00.00';
  });
  assert.ok(paused, 'pause must freeze a running timer');
  await page.click('#pausemenu [data-act=retry]');
  assert.equal(await page.textContent('#trial-time'), '0:00.00');
  console.log('PASS  bike steering, clock, pause and restart');

  for (const id of ['library', 'tata']) {
    if (id === 'tata') {
      await page.keyboard.press('p');
      await page.click('#pausemenu [data-act=trials]');
      await page.click('[data-go=tata]');
    }
    // Steer continuously toward the active marker. The simulation includes
    // the real player, camera, crowds, collision geometry and game clock.
    const result = await page.evaluate(id => {
      const timer = document.getElementById('trial-time');
      const { hud, player, cam } = GAME;
      const log = [];
      let last;
      for (let i = 0; i < 1200 && !timer.hidden; i++) {
        const dest = hud.blip;
        if (dest !== last) { log.push(dest); last = dest; }
        const dx = dest[0] - player.pos.x, dz = dest[1] - player.pos.z;
        const a = Math.atan2(dx, dz) - player.heading;
        const delta = Math.atan2(Math.sin(a), Math.cos(a));
        const forward = cam.forward();
        const d = Math.max(0.01, Math.hypot(dx, dz));
        const input = player.bike
          ? { fx: Math.abs(delta) > 0.45 ? 0.4 : 1, sx: Math.max(-1, Math.min(1, -delta * 2)), sprint: d > 8 }
          : { fx: (dx * forward[0] + dz * forward[1]) / d, sx: (dz * forward[0] - dx * forward[1]) / d, sprint: true };
        __XLRI__.advance(0.1, input, false);
      }
      __XLRI__.advance(0.1, { fx: 0, sx: 0, sprint: false });
      return { log, state: __XLRI__.state(), finished: timer.hidden, best: localStorage.getItem('xlri.trial.' + id) };
    }, id);
    console.log(id, result);
    assert.ok(result.finished && result.state.free && Number(result.best) > 0);
    assert.equal(result.log.length, id === 'tata' ? 4 : 12);
    await capture(id + '-finish');
  }
  assert.deepEqual(await page.evaluate(() => __XLRI__.save()), before);
  assert.deepEqual(errors, []);
  console.log('PASS  both routes completed, best times saved, story progress unchanged, no browser errors');
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { await test(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
