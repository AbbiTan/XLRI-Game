// Automated playtest. Loads the game in headless Chromium (software WebGL), drives it through
// window.__XLRI__ with a fixed seed and fixed time steps, and checks what a human tester would:
// no errors, she walks when W is held and stops when released, feet stay on the ground, the
// story starts and its first stop triggers, and the frame stays inside the render budget.
// Screenshots of named viewpoints go to work/playtest/.  Usage:
//   node tools/playtest.cjs [baseURL=http://localhost:8765/] [quality=medium] [--fast]
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.argv[2] || 'http://localhost:8765/', q = process.argv[3] || 'medium';
// In fast mode render every budget view, then step unobserved game frames
// without drawing. Keep all gameplay assertions, input and simulation ticks.
const fast = process.argv.includes('--fast');
const OUT = 'work/playtest'; fs.mkdirSync(OUT, { recursive: true });
// medium was 650 until the entrances for every building landed (+~10 calls at the gate, after merging their materials)
const BUDGET = { medium: { calls: 680, tris: 2.6e6 }, high: { calls: 800, tris: 3.5e6 }, ultra: { calls: 1000, tris: 5e6 }, low: { calls: 450, tris: 1.5e6 } }[q];
const results = []; let failed = 0;
const check = (name, ok, info = '') => { results.push({ name, ok, info }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const t0 = Date.now();
  await p.goto(`${base}?free=1&seed=7&q=${q}`);
  await p.waitForFunction(() => window.__XLRI__?.state().state === 'play', null, { timeout: 300000 });
  check('loads into free roam', true, `${((Date.now() - t0) / 1000).toFixed(1)} s (software GPU)`);
  await p.addStyleTag({ content: '#clickhint{display:none!important}' });
  const X = (fn, ...a) => p.evaluate(fn, ...a);
  await X(() => __XLRI__.hold(true));

  // 1. viewpoints + render budget
  const views = await X(() => __XLRI__.views);
  let worst = { calls: 0, tris: 0 };
  for (const v of views) {
    await X((v) => { __XLRI__.view(v); __XLRI__.advance(1.2); }, v);
    const st = await X(() => __XLRI__.stats());
    if (st.calls > worst.calls) worst = { ...st, view: v };
    if (!fast) await p.screenshot({ path: `${OUT}/${v}.png` });
  }
  check('render budget', worst.calls <= BUDGET.calls && worst.tris <= BUDGET.tris, `worst ${worst.view}: ${worst.calls} calls, ${(worst.tris / 1e6).toFixed(2)}M tris (budget ${BUDGET.calls} / ${BUDGET.tris / 1e6}M)`);

  if (fast) await X(() => {
    const advance = __XLRI__.advance.bind(__XLRI__);
    __XLRI__.advance = (seconds, input) => advance(seconds, input, false);
  });

  // 2. locomotion through the bot input
  await X(() => { __XLRI__.view('avenue'); __XLRI__.advance(0.5); });
  const d0 = (await X(() => __XLRI__.state())).distance;
  const mv = await X(() => __XLRI__.advance(2, { fx: 1 }));
  check('walks forward when told to', mv.distance - d0 > 2 && /Walk|Jog|Run/.test(mv.anim), `${(mv.distance - d0).toFixed(1)} m, anim ${mv.anim}`);
  const st = await X(() => __XLRI__.advance(1.5, { fx: 0 }));
  check('stops and idles when released', st.speed < 0.2 && /Idle/.test(st.anim), `speed ${st.speed}, anim ${st.anim}`);
  const feet = await X(() => __XLRI__.feet());
  check('feet on the ground while standing', feet > 0.005 && feet < 0.08, `ankle ${feet} m`);
  if (!fast) await p.screenshot({ path: `${OUT}/standing.png` });

  // 3. real keyboard path (what a player does): a real key press, game clock stepped while held
  //    (the software GPU here renders ~2 fps, so real time would barely move her)
  await p.mouse.click(640, 360);
  const k0 = (await X(() => __XLRI__.state())).distance;
  await p.keyboard.down('KeyW'); const k1 = (await X(() => __XLRI__.advance(1.5))).distance; await p.keyboard.up('KeyW');
  check('keyboard W moves her', k1 - k0 > 1.5, `${(k1 - k0).toFixed(1)} m in 1.5 s game time`);
  // cycle: F next to a parked one gets on, riding goes faster than walking, F again gets off
  await X(() => { __XLRI__.teleport(26.5, -312.6, 0); __XLRI__.advance(0.3); });
  await p.keyboard.press('KeyF');
  const r0 = await X(() => __XLRI__.state());
  const r1 = await X(() => __XLRI__.advance(3, { fx: 1 }));
  await X(() => __XLRI__.advance(2.5, { fx: 0 })); await p.keyboard.press('KeyF');
  const r2 = await X(() => __XLRI__.advance(0.3));
  check('rides a parked cycle', r0.anim === 'Ride' && r1.distance - r0.distance > 7 && r2.anim !== 'Ride', `${r0.anim}, ${(r1.distance - r0.distance).toFixed(1)} m in 3 s, then ${r2.anim}`);
  await X(() => __XLRI__.advance(0.5));

  // the Tata Auditorium: E at the doors goes in, E by a seat sits her down, E at the exit comes back out
  await X(() => { __XLRI__.teleport(92.3, -289.9, 352); __XLRI__.advance(0.4); });
  await p.keyboard.press('KeyE'); await p.waitForFunction(() => __XLRI__.hallState().inside, null, { timeout: 60000 }); await p.waitForTimeout(800);
  const h0 = await X(() => __XLRI__.advance(0.5));
  await X(() => { __XLRI__.hallTeleport(-5.25, 0.1, 0); __XLRI__.advance(0.4); });
  await p.keyboard.press('KeyE'); await p.waitForTimeout(800);
  for (let i = 0; i < 6; i++) await X(() => __XLRI__.advance(0.5));
  const h1 = await X(() => ({ ...__XLRI__.hallState(), anim: __XLRI__.state().anim }));
  if (!fast) await p.screenshot({ path: `${OUT}/hall_seated.png` });
  await p.keyboard.press('KeyE'); for (let i = 0; i < 4; i++) { await p.waitForTimeout(400); await X(() => __XLRI__.advance(0.3)); }
  await p.waitForTimeout(1000);
  const h2 = await X(() => __XLRI__.hallState());
  await X(() => { __XLRI__.hallTeleport(0, 17.6, 180); __XLRI__.advance(0.3); });
  await p.keyboard.press('KeyE'); await p.waitForFunction(() => !__XLRI__.hallState().inside, null, { timeout: 30000 }); await p.waitForTimeout(800);
  const h3 = await X(() => __XLRI__.advance(0.3));
  check('auditorium: enter, sit, stand, leave', h0.anim && h1.seated && /Sit/.test(h1.anim) && !h2.seated && h2.inside && h3.state === 'play',
    `${h1.people} people, seated anim ${h1.anim}, back out at [${h3.at}]`);
  // Bishu: sit on a free bench for a chai, then get up
  const fb = (await X(() => __XLRI__.benches())).find((q) => !q.taken);
  await X((f) => { __XLRI__.teleport(f.at[0] + 0.3, f.at[1] + (f.at[1] > -262 ? 0.9 : -0.9), 180); __XLRI__.advance(0.4); }, fb);
  await p.keyboard.press('KeyE'); for (let i = 0; i < 8; i++) { await p.waitForTimeout(300); await X(() => __XLRI__.advance(0.4)); }
  const b1 = await X(() => __XLRI__.state());
  await p.keyboard.press('KeyE'); for (let i = 0; i < 5; i++) { await p.waitForTimeout(400); await X(() => __XLRI__.advance(0.3)); }
  await p.waitForTimeout(800); const b2 = await X(() => __XLRI__.advance(0.2));
  check('sits on a Bishu bench with chai', b1.anim === 'SitTea' && b2.anim === 'Idle' && !b2.busy, `${b1.anim}, then ${b2.anim}`);
  // hostel room scenes: the night in (sit beside Abhinav, the intro lines start) and the party (dance), then out
  await X(() => __XLRI__.hall(true, 'hostel')); await p.waitForFunction(() => __XLRI__.hallState().inside, null, { timeout: 30000 });
  await X(() => __XLRI__.roomMode('chill')); await p.waitForTimeout(300);
  await X(() => { __XLRI__.hallTeleport(-0.6, -0.95, 270); __XLRI__.advance(0.2); __XLRI__.sit(); });
  await p.waitForFunction(() => __XLRI__.hallState().seated);
  for (let i = 0; i < 16; i++) await X(() => __XLRI__.advance(0.25));
  const hs1 = await X(() => ({ s: __XLRI__.hallState(), chat: __XLRI__.chat(), anim: __XLRI__.state().anim }));
  await X(() => __XLRI__.roomMode('party')); await p.waitForTimeout(300);
  await X(() => { __XLRI__.dance(true); for (let i = 0; i < 4; i++) __XLRI__.advance(0.25); });
  const hs2 = await X(() => __XLRI__.state());
  await X(() => __XLRI__.hall(false)); await p.waitForFunction(() => !__XLRI__.hallState().inside, null, { timeout: 30000 }); await p.waitForTimeout(500);
  const hs3 = await X(() => __XLRI__.advance(0.2));
  check('hostel scenes: night in with Abhinav, party, leave', hs1.s.seated && !!hs1.chat && hs2.anim === 'Dance' && hs3.state === 'play' && !hs3.busy,
    `seated ${hs1.anim}, line "${hs1.chat?.line?.[1] || ''}", party anim ${hs2.anim}`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const paused = (await X(() => __XLRI__.state())).state;
  check('Esc pauses', paused === 'paused', paused);

  // 4. story: chapter 1 starts and its first stop triggers on arrival
  await X(() => __XLRI__.chapter(0)); await p.waitForTimeout(3500);
  const ob = await X(() => __XLRI__.objective());
  check('chapter 1 gives an objective', !!ob, ob ? ob.name : 'none');
  if (ob) {
    await X((ob) => { __XLRI__.hold(true); __XLRI__.teleport(ob.at[0], ob.at[1] - Math.min(2, ob.r * 0.5), 0); __XLRI__.advance(0.3); __XLRI__.hold(false); }, ob);
    await p.waitForTimeout(1500);
    const s2 = await X(() => __XLRI__.state());
    check('arriving at the first stop triggers it', s2.busy || s2.stop > 0 || s2.state === 'cutscene', `state ${s2.state}, busy ${s2.busy}, stop ${s2.stop}`);
  }

  // Finish the actual clip and both guard lines before switching modes.
  // Media playback and dialogue timers use wall time even with the game
  // clock held. Forcing free roam in the middle leaves movement locked.
  await X(() => __XLRI__.hold(true));
  for (let i = 0; i < 40 && await X(() => __XLRI__.state().busy); i++) {
    await p.keyboard.press('Enter');
    await p.waitForTimeout(250);
  }
  check('gate conversation releases controls', await X(() => !__XLRI__.state().busy && !GAME.player.locked));

  // 5. walkers: navmesh crowd is live, people actually move, nobody walks into a building
  await X(() => { __XLRI__.hold(true); __XLRI__.free(); __XLRI__.view('avenue'); __XLRI__.advance(1); });
  const w0 = await X(() => __XLRI__.walkers());
  const w1 = await X(() => { __XLRI__.advance(6); return __XLRI__.walkers(); });
  let moved = 0; for (let i = 0; i < Math.min(w0.at.length, w1.at.length); i++) if (Math.hypot(w0.at[i][0] - w1.at[i][0], w0.at[i][1] - w1.at[i][1]) > 2) moved++;
  check('walkers use the navmesh and move', w1.navmesh && w1.count >= 8 && moved >= w1.count * 0.5, `${w1.count} walkers, ${moved} moved >2 m in 6 s`);
  check('no walker inside a building', w1.inBuilding === 0, `${w1.inBuilding} inside`);

  // Abhinav: follows her trail, then rides on her cycle's carrier (in free roam, once the story scene above is over)
  await X(() => { __XLRI__.bike(false); __XLRI__.teleport(24, -300, 0); __XLRI__.sidekick(true); __XLRI__.input({ fx: 1 }); __XLRI__.advance(3); });
  const ab1 = await X(() => __XLRI__.sidekick());
  await X(() => { __XLRI__.input({ fx: 0 }); __XLRI__.advance(2); __XLRI__.bike(true); __XLRI__.advance(3); });
  const ab2 = await X(() => __XLRI__.sidekick());
  await X(() => { __XLRI__.bike(false); __XLRI__.advance(0.5); });
  const ab3 = await X(() => __XLRI__.sidekick());
  check('Abhinav follows and rides pillion', ab1.anim === 'Walk' && ab1.gap < 4 && ab2.mode === 'bike' && ab2.anim === 'SitIdle' && ab2.gap < 1.2 && ab3.mode === 'follow',
    `walking ${ab1.gap} m behind, then ${ab2.mode}/${ab2.anim}, then ${ab3.mode}`);
  // typed chat: Abhinav answers what she types (scripted), and "wait here" makes him stay
  const t1 = await X(() => __XLRI__.talkReply('what year are you in?')), t2 = await X(() => __XLRI__.talkReply('hey abhinav, chai at bishu?')), t3 = await X(() => __XLRI__.talkReply('wait here'));
  check('typed chat with Abhinav', /first year/i.test(t1.text) && !!t2.text && t3.act === 'wait', `"${t1.text}" / "${t2.text}" / act ${t3.act}`);

  // cycle: back from a stop rolls it backwards (no U-turn); Space at speed skids it; it cannot ride up steps
  const cy = await X(() => {
    __XLRI__.sidekick(false); __XLRI__.bike(false); __XLRI__.teleport(24, -305, 0); __XLRI__.bike(true);
    const P = GAME.player, h0 = P.heading, z0 = P.pos.z;
    __XLRI__.input({ fx: -1 }); __XLRI__.advance(2.5); const back = { dz: P.pos.z - z0, dh: Math.abs(P.heading - h0), v: P.speed };
    __XLRI__.input({ fx: 1, sprint: true }); __XLRI__.advance(4); const v0 = P.speed;
    __XLRI__.input({ fx: 1, sprint: true, jump: true }); __XLRI__.advance(0.05); const sk = !!P.skid; __XLRI__.input({ fx: 0, sprint: false, jump: false }); __XLRI__.advance(2.5);
    const s = GAME.world.steps.find((q) => q.top >= 0.14 && q.top < 0.6), T = GAME.THREE, m = s.inv.clone().invert();
    const out = new T.Vector3(s.cx, 0, s.cz + s.hd + 5).applyMatrix4(m), c = new T.Vector3(s.cx, 0, s.cz).applyMatrix4(m);
    P.pos.set(out.x, 0, out.z); P.heading = Math.atan2(c.x - out.x, c.z - out.z); P.speed = 0; P.y = 0; let maxY = 0;
    for (let k = 0; k < 80; k++) { const dx = c.x - P.pos.x, dz = c.z - P.pos.z, l = Math.hypot(dx, dz) || 1; P.update(0.05, { mx: dx / l, mz: dz / l }); maxY = Math.max(maxY, P.y); }
    __XLRI__.bike(false); return { back, v0, sk, after: P.speed, maxY, ground: GAME.world.stepAt(P.pos.x, P.pos.z) };
  });
  check('cycle reverses, skids, stays off steps', cy.back.v < -0.5 && cy.back.dh < 0.05 && Math.abs(cy.back.dz) > 0.3 && cy.sk && cy.v0 > 5 && cy.maxY < 0.01 && cy.ground < 0.01,
    `back ${cy.back.v.toFixed(2)} m/s (turned ${cy.back.dh.toFixed(2)}), skid ${cy.sk} from ${cy.v0.toFixed(1)} m/s, on steps y ${cy.maxY}`);

  // the mess: Abhinav's table, sit across from him, the intro lines start; the MDP guest room opens
  await X(() => __XLRI__.hall(true, 'mess')); await p.waitForFunction(() => __XLRI__.hallState().inside, null, { timeout: 30000 });
  await X(() => { __XLRI__.hallTeleport(-5.9, -2.62, 90); __XLRI__.advance(0.2); __XLRI__.sit(); });
  await p.waitForFunction(() => __XLRI__.hallState().seated);
  for (let i = 0; i < 16; i++) await X(() => __XLRI__.advance(0.25));
  const ms = await X(() => ({ s: __XLRI__.hallState(), chat: __XLRI__.chat(), anim: __XLRI__.state().anim }));
  await X(() => __XLRI__.hall(false)); await p.waitForFunction(() => !__XLRI__.hallState().inside, null, { timeout: 30000 }); await p.waitForTimeout(400);
  await X(() => __XLRI__.hall(true, 'hotel')); await p.waitForFunction(() => __XLRI__.hallState().inside, null, { timeout: 30000 });
  const ht = await X(() => __XLRI__.hallState());
  await X(() => __XLRI__.hall(false)); await p.waitForFunction(() => !__XLRI__.hallState().inside, null, { timeout: 30000 }); await p.waitForTimeout(400);
  check('mess lunch with Abhinav, MDP guest room', ms.s.seated && ms.s.place === 'mess' && /Sit/.test(ms.anim) && !!ms.chat && ht.seats === 3,
    `seated ${ms.anim}, line "${ms.chat?.line?.[1] || ''}", guest room seats ${ht.seats}`);

  check('no console or page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify({ quality: q, when: new Date().toISOString(), worst, results, errors: errs }, null, 2));
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  await b.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
