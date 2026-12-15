// XLRI: Campus Days. Entry point: renderer, loading, menus, story and game loop.
import { SEED, reseed } from './rng.js'; // must stay the first import (seeds Math.random for tests)
import * as THREE from 'three';
import data from './data/campus.json';
import { CHAPTERS } from './data/missions.js';
import { World, W } from './world.js';
import { Landmarks } from './landmarks.js';
import { loadProps } from './props.js';
import { Coop, LOOKS } from './coop.js';
import { AbhinavTalk } from './talk.js';
import { batchStatic } from './batch.js';
import { Grass } from './grass.js';
import { Effects } from './fx.js';
import { Meeting } from './meet.js';
import { Bike, PARKED } from './bike.js';
import { Hall } from './hall.js';
import { prepareInterior, lightInterior } from './interiors.js';
import { Classroom } from './classroom.js';
import { HostelRoom } from './hostel.js';
import { HotelRoom } from './hotel.js';
import { twoBoneIK } from './ik.js';
import { Mess } from './mess.js';
import { loadCharacters, statue } from './chars.js';
import { Player } from './player.js';
import { ChaseCam } from './camera.js';
import { Nav } from './nav.js';
import { NPCs, bearingToHeading, GROUPS as NPC_SPOTS } from './npcs.js';
import { CampusCrowd } from './crowd.js';
import { HUD } from './hud.js';
import { Trial, COURSES, courseLength, elapsedTime } from './trials.js';
import { Audio } from './audio.js';
import * as TX from './textures.js';
import { Post } from './post.js';
import { Character } from './chars.js';
import { Sidekick } from './sidekick.js';

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---------------- settings & progress ----------------
const PRESETS = {
  low: { grass: null, npcFar: 60, shadows: 0, shadowExtent: 50, far: 260, trees: 0.45, peds: 10, pixel: 1, aa: false, msaa: 0, ao: false, shafts: false, treeNear: 18, treeMid: 70, treeFar: 140 },
  medium: { grass: { near: 12, far: 30, nearDensity: 55, farDensity: 7 }, npcFar: 72, shadows: 2048, shadowExtent: 60, far: 380, trees: 0.75, peds: 24, pixel: 1.25, aa: true, msaa: 4, ao: true, shafts: true, shaftSteps: 16, treeNear: 35, treeMid: 110, treeFar: 180 },
  high: { grass: { near: 16, far: 40, nearDensity: 70, farDensity: 9 }, npcFar: 110, shadows: 4096, shadowExtent: 80, far: 520, trees: 1, peds: 40, pixel: 2, aa: true, msaa: 4, ao: true, shafts: true, shaftSteps: 24, treeNear: 50, treeMid: 140, treeFar: 230 },
  // PC-first: desktop GPUs and Apple Silicon. Sharper and longer shadows, denser and wider grass, full-detail
  // trees and people much further out. Shadow size and MSAA are clamped to what the GPU supports below.
  ultra: { grass: { near: 22, far: 58, nearDensity: 82, farDensity: 11 }, npcFar: 150, shadows: 8192, shadowExtent: 110, far: 720, trees: 1, peds: 56, pixel: 2, aa: true, msaa: 8, ao: true, shafts: true, shaftSteps: 32, treeNear: 75, treeMid: 200, treeFar: 330 },
};
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('xlri.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('xlri.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const settings = Object.assign({ quality: IS_TOUCH ? 'low' : 'medium', volume: 0.7, sens: 1, invertY: false, night: false, sunset: false, wet: false, voices: false,
  look: 'real', framing: 'follow', motion: !matchMedia('(prefers-reduced-motion: reduce)').matches }, store.get('settings', {}));
if (Q.get('q')) settings.quality = Q.get('q');
// Save format. v2 adds quest state (flags and counters for objectives) next to chapter progress.
const SAVE_VERSION = 2;
function migrate(p) {
  p = Object.assign({ v: 1, unlocked: 1, done: {}, best: {} }, p);
  if (p.v < 2) { p.quests = {}; p.v = 2; }
  return p;
}
const progress = migrate(store.get('progress', {}));
if (progress.v !== SAVE_VERSION) console.warn('save version', progress.v);
const quality = PRESETS[settings.quality] || PRESETS.medium;

// ---------------- renderer ----------------
const canvas = $('game');
const LOOK = Q.get('look') || settings.look;
// The HDR target already has MSAA. The final fullscreen pass needs no second resolve.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.aa && LOOK === 'raw', powerPreference: 'high-performance' });
const pixelRatio = () => Math.min(devicePixelRatio, quality.pixel, Math.max(1, 1920 / innerWidth)) * resScale;
// Dynamic resolution: hold ~60 fps by trimming the render size in small steps (never below 65%),
// and grow it back when there is headroom. Off for automated runs (?seed) and with ?dynres=0.
// A resize reallocates every render target (one black frame), so it must be rare: shrink only on a clear
// drop, grow only after a long steady stretch, and never grow back soon after shrinking (that flip-flop
// every 1.5 s was the periodic black flicker).
let resScale = 1, resT = 0, resFrames = 0, resGood = 0, resHold = 0;
const DYNRES = !Q.has('seed') && Q.get('dynres') !== '0';
function dynamicResolution(dt) {
  if (!DYNRES) return;
  resT += dt; resFrames++; resHold -= dt;
  if (resT < 2) return;
  const f = resFrames / resT; resT = 0; resFrames = 0;
  const prev = resScale;
  resGood = f > 58 ? resGood + 1 : 0;
  if (f < 48 && resHold <= 0) { resScale = Math.max(0.65, resScale * (f < 36 ? 0.85 : 0.92)); resHold = 6; }
  else if (resGood >= 5 && resScale < 1 && resHold <= -20) { resScale = Math.min(1, resScale * 1.06); resGood = 0; resHold = 0; }
  if (resScale !== prev) { renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post?.setSize(); }
}
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.86;
renderer.info.autoReset = false; // reset once per frame in render(): post passes add up to the frame's real cost
quality.shadows = Math.min(quality.shadows, renderer.capabilities.maxTextureSize);
quality.msaa = Math.min(quality.msaa, renderer.capabilities.maxSamples ?? 4);
renderer.shadowMap.enabled = quality.shadows > 0; renderer.shadowMap.type = THREE.PCFShadowMap;
TX.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene();
let activeScene = scene; // the campus, or the auditorium hall while she is inside
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.25, quality.far + 200);
const post = LOOK === 'raw' ? null : new Post(renderer, LOOK, quality);
const draw = () => (post ? post.render(activeScene, camera, player, side) : renderer.render(activeScene, camera));
addEventListener('resize', () => { renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post?.setSize(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

const audio = new Audio(); audio.setVolume(settings.volume);
let side = null; // Abhinav, once they have met
let world, marks, player, cam, nav, npcs, hud, grass, effects, meeting = null, bikes = [], nearBike = null;
let trial, trialBike;
let hall = null, inside = false, hallNear = null; // Tata Auditorium interior (built on first visit)
// the auditorium doors on campus: stand on the top step to go in; she comes back out a little further south
const TATA_DOOR = [92.23, -288.58], TATA_OUT = [92.71, -291.95, 172];
// interiors: each is its own scene behind a door on campus (doors[] is filled in once the landmarks exist)
const HALL_PEOPLE = { low: 90, medium: 220, high: 330, ultra: 460 }, CLASS_PEOPLE = { low: 16, medium: 30, high: 38, ultra: 42 }, MESS_PEOPLE = { low: 12, medium: 24, high: 34, ultra: 44 };
const INTERIORS = {
  tata: { label: 'go inside the Tata Auditorium', make: () => { const h = new Hall(quality); h.populate(HALL_PEOPLE[settings.quality] ?? 110); return h; } },
  hostel: { label: 'go up to your room', make: () => new HostelRoom(quality) },
  hotel: { label: 'go up to the MDP guest room', make: () => new HotelRoom(quality) },
  mess: { label: 'go inside the mess', make: () => { const m = new Mess(quality); m.populate(MESS_PEOPLE[settings.quality] ?? 24); return m; } },
  lc: { label: 'go into LH1 for class', make: () => { const c = new Classroom(quality); c.populate(CLASS_PEOPLE[settings.quality] ?? 30); return c; } },
};
let doors = [], nearDoorAt = null, curDoor = null, nearSeat = null; const builtInteriors = {};
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// ---------------- loading ----------------
async function load() {
  const bar = $('loadbar'), txt = $('loadtext');
  const set = (f, t) => { bar.style.width = `${Math.round(f * 100)}%`; if (t) txt.textContent = t; };
  const charsP = loadCharacters((f) => { charFrac = f; });
  const propsP = loadProps();
  let charFrac = 0;
  world = new World(scene, data, quality, renderer);
  const steps = [['Sky', 'buildSky'], ['Ground', 'buildGround'], ['Roads', 'buildRoads'], ['Lawns', 'buildAreas'], ['Buildings', 'buildBuildings'],
    ['Boundary wall', 'buildBoundary'], ['Trees', 'buildTrees'], ['Ground wear', 'paintSplat'], ['Lamps and benches', 'buildProps'], ['Parked vehicles', 'buildVehicles']];
  for (let i = 0; i < steps.length; i++) { set(i / (steps.length + 4), `Building the campus: ${steps[i][0].toLowerCase()}…`); await nextFrame(); await world[steps[i][1]](); }
  set(0.72, 'Landmarks…'); await nextFrame();
  Landmarks.props = await propsP;
  marks = new Landmarks(scene, world); marks.build();
  set(0.76, 'Hedges and flower beds…'); await nextFrame();
  world.buildFlora(NPC_SPOTS);
  // merge everything that never moves (fans and flags animate, so they stay separate)
  const b1 = batchStatic(world.group), b2 = batchStatic(marks.group, { cellFor: (m) => (Landmarks.detailMats.has(m) ? 5000 : 0), exclude: [...(marks.fans || []), ...(marks.flags || [])] }), b3 = batchStatic(world.flora.group);
  console.info('static batching', b1, b2, b3);
  world.col.staticCount = world.col.items.length; // everything after this moves or is a person
  grass = new Grass(scene, world, quality);
  effects = new Effects(scene, world, marks, quality);
  set(0.8, 'People…'); await nextFrame();
  while (charFrac < 1) { set(0.8 + charFrac * 0.12, 'People…'); await nextFrame(); }
  await charsP;
  marks.addStatues(statue);
  nav = new Nav(world);
  reseed(7001);
  npcs = new NPCs(scene, world, nav, quality);
  try { npcs.crowd = await CampusCrowd.create(world, quality.peds * 2 + 4); } catch (e) { console.warn('navmesh unavailable, walkers use the road graph', e); }
  npcs.build(); buildBenches();
  { const [tx, tz] = W(...TATA_DOOR), [ox, oz] = W(TATA_OUT[0], TATA_OUT[1]); doors = [{ key: 'tata', x: tx, z: tz, out: [ox, oz, TATA_OUT[2]] }, { key: 'lc', ...marks.lc1Door }, { key: 'hostel', ...marks.hostelDoor }, { key: 'hotel', ...marks.mdpDoor }, { key: 'mess', ...marks.messDoor }]; }
  world.applyReflections(); // landmarks and vehicles exist now
  player = new Player(scene, world);
  side = new Sidekick(scene, {
    groundAt: (x, z) => world.stepAt(x, z),
    seatNear: campusSeatNear,
  });
  bikes = PARKED.map(([e, n, b], i) => { const k = new Bike([0x1d1f24, 0x7a1f24, 0x1f3a5f, 0x2d4a2b, 0x1d1f24][i % 5]); const [x, z] = W(e, n); k.root.position.set(x, 0, z); k.root.rotation.y = Math.PI - b * Math.PI / 180; scene.add(k.root); return k; });
  player.onSkid = (e) => { if (e === 'start') audio.screech(Math.min(1.2, 0.35 + player.speed * 0.1)); };
  player.onSkidMark = (p, h, sp) => effects.skidMark(p, h, sp);
  player.onStep = (k) => { audio.step(k, world.onRoad(player.pos.x, player.pos.z) ? 'road' : 'grass'); effects.step(player); };
  cam = new ChaseCam(camera, world); cam.framing = settings.framing; cam.motion = Number(settings.motion); cam.sens = 0.0024 * settings.sens; cam.invertY = settings.invertY;
  hud = new HUD(world);
  trial = new Trial(scene, hud, audio, store);
  player.groundAt = cam.groundAt = world.stepAt;   // entrance steps and porch floors are walkable
  hud.onPick = (x, z) => { // click the big map: go straight there (the nearest open ground, off roofs)
    if (trial.course || inside || game.busy || player.seat) return;
    let px = x, pz = z;
    search: for (let r = 0; r < 40; r += 1.5) for (let a = 0; a < 6.28; a += r ? 0.5 / r + 0.2 : 7) {
      const qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r;
      if (!world.inBuilding(qx, qz, 0.8) && world.insideCampus(qx, qz, 1)) { px = qx; pz = qz; break search; }
    }
    const b = ((Math.PI - player.heading) * 180 / Math.PI + 360) % 360;
    openMap(false); player.place(px, pz, b); cam.snapBehind(player); cam.update(0.016, player); side?.snap(player);
    world.followSun(player.pos); world.shadowJump = true; audio.ui();
  };
  if (post) { post.setSun(world.sun, world.sunDir); world.post = post; scene.fog.near = 1e4; scene.fog.far = 2e4; }
  setNight(!!settings.night);
  set(0.96, 'Warming up the GPU…'); await nextFrame();
  const s = CHAPTERS[0].start; const [sx, sz] = W(...s.at);
  player.place(sx, sz, s.heading); cam.snapBehind(player); cam.update(0.016, player); world.followSun(player.pos);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  set(1, 'Ready');
  window.GAME = { THREE, Character, post, world, player, cam, npcs, nav, hud, marks, scene, renderer, camera, startChapter, game, get hall() { return hall; }, get effects() { return effects; }, get side() { return side; } };
}

// ---------------- game state ----------------
const game = { state: 'loading', chapter: -1, stop: 0, free: false, t0: 0, dist0: 0, jumps0: 0, busy: false, replay: null };
const keys = new Set();
let mouseLocked = false, jumpPressed = false;

function show(id, on) { $(id).classList.toggle('hidden', !on); }
function fade(on) { $('fade').classList.toggle('on', on); return new Promise((r) => setTimeout(r, 480)); }

function resetOutdoorActivity() {
  cancelTypedTalk();
  if (trial.course) trial.stop();
  if (player.seat) standUp(true);
  if (player.bike) player.dismount(scene);
  trialBike?.root.removeFromParent();
  cam.dist = 4.2;
  nearBike = null;
  hallNear = null;
  game.replay = null;
  hud.blips = [];
  hud.prompt(null);
  hud.setBlip(null);
  hud.setRoute(null);
  hud.objective(null);
}

function toTitle() {
  resetOutdoorActivity();
  game.state = 'title'; show('hud', false); show('pause', false); show('panel', false); show('touch', false); show('title', true);
  const v = $('titlevideo'); if (!v.src) v.src = 'assets/clips/c1_03_xlri_sign_plaza.mp4'; v.play().catch(() => {});
  document.exitPointerLock?.();
}

function enterPlay() {
  $('titlevideo').pause();
  show('title', false); show('panel', false); show('pause', false); show('hud', true); show('touch', IS_TOUCH);
  game.state = 'play';
  audio.init();
}

async function startChapter(ci, opts = {}) {
  await fade(true);
  resetOutdoorActivity();
  const ch = CHAPTERS[ci];
  game.chapter = ci; game.stop = opts.stop || 0; game.free = false;
  npcs.clearStory(); for (const st of ch.stops) npcs.addStory(st);
  const [sx, sz] = W(...ch.start.at);
  player.place(sx, sz, ch.start.heading); player.locked = false; cam.snapBehind(player); placeSidekick();
  game.t0 = performance.now(); game.dist0 = player.distance; game.jumps0 = player.jumps;
  enterPlay();
  await fade(false);
  hud.chapter(`Chapter ${ci + 1} · ${ch.title}`, `0 / ${ch.stops.length}`);
  hud.banner(ch.title, ch.objective, `Chapter ${ci + 1}`, 3800);
  setTimeout(() => setStopObjective(), 2200);
}

function startFree(showHint = true) {
  if (trial.course) trial.stop();
  game.free = true; game.chapter = -1;
  npcs.clearStory();
  hud.chapter('Free roam', ''); hud.setRoute(null); hud.setBlip(null);
  placeSidekick();
  hud.blips = CHAPTERS.flatMap((c) => c.stops.map((s) => { const [x, z] = W(...s.at); return { x, z, color: '#7cc6ff', stop: s }; }));
  enterPlay();
  if (showHint) hud.objective('Visit a <em>blue marker</em> to replay a campus memory.');
}

function trialPanel() {
  const on = {};
  const cards = COURSES.map((course) => {
    on[course.id] = () => startTrial(course);
    const best = store.get('trial.' + course.id, 0);
    return `<button class="course" data-go="${course.id}">
      <img src="assets/clips/${course.poster}.jpg" alt="">
      <span><b>${course.name}</b>${course.ride ? 'Cycle' : 'Run'} · ${courseLength(course)} m · ${course.points.length - 1} checkpoints
      ${best ? '<small>Personal best ' + elapsedTime(best) + '</small>' : ''}</span>
    </button>`;
  }).join('');
  panel(`<h2>Time trials</h2>${cards}<p>Follow the gold markers. The clock starts when you move.</p>
    <div class="menu"><button data-go="back">Back</button></div>`, { on });
}

function startTrial(course) {
  resetOutdoorActivity();
  startFree(false);
  const [[x, n], [nx, nn]] = course.points;
  const bearing = Math.atan2(nx - x, nn - n);
  player.place(x, -n, THREE.MathUtils.radToDeg(bearing));
  if (course.ride) {
    if (!trialBike) {
      trialBike = new Bike(0xf9a82f);
      bikes.push(trialBike);
    }
    trialBike.root.position.copy(player.pos);
    trialBike.root.rotation.set(0, player.heading, 0);
    player.mount(trialBike);
    cam.dist = 5.2;
  }
  side.snap(player);
  cam.snapBehind(player);
  cam.update(0.016, player);
  hud.blips = [];
  trial.start(course);
  hud.objective(IS_TOUCH ? 'Push the stick to start · Hold ' + (course.ride ? 'FAST' : 'RUN') + ' for speed' :
    course.ride ? '<em>W</em> pedal · <em>A / D</em> steer · <em>Shift</em> sprint · <em>S</em> brake' :
    '<em>W</em> move · Hold <em>Shift</em> to sprint');
}

// from the meeting on, Abhinav goes wherever Reet goes
// the free bench beside hers (same side of the table, next place along), else across the table
function campusSeatNear(seat) { let b = null, bd = 3.2; for (const s of benches) { if (s.taken || s === seat || s.center !== seat.center) continue; const d = Math.hypot(s.x - seat.x, s.z - seat.z) + (s.heading !== seat.heading ? 1 : 0); if (d < bd) { bd = d; b = s; } } return b; }
function joinSidekick(sNpc) {
  npcs.story = npcs.story.filter((s) => s !== sNpc);
  for (const it of world.col.items) if (it.t === 'c' && it.x === sNpc.x && it.z === sNpc.z) it.r = 0;   // his standing spot stops blocking
  side.attach(sNpc.c);
  if (!progress.metAbhinav) { progress.metAbhinav = true; store.set('progress', progress); }
}
// at a chapter start / free roam: with her if they have met (chapter 1 introduces him, so not before that scene)
function placeSidekick() {
  const meetsHim = game.chapter >= 0 && CHAPTERS[game.chapter].stops.slice(game.stop).some((s) => s.npc?.role === 'arjun');
  if ((progress.metAbhinav || game.free) && !meetsHim) side.spawn(player); else side.remove();
}

function currentStop() { return game.chapter >= 0 ? CHAPTERS[game.chapter].stops[game.stop] : null; }

function setStopObjective() {
  const st = currentStop(); if (!st) return;
  const [x, z] = W(...st.at);
  hud.setBlip(x, z); routeTimer = 0;
  hud.objective(st.task ? st.task.hint : `Go to <em>${st.name}</em>`);
  hud.chapter(`Chapter ${game.chapter + 1} · ${CHAPTERS[game.chapter].title}`, `${game.stop} / ${CHAPTERS[game.chapter].stops.length}`);
}

let routeTimer = 0;
function updateRoute(dt) {
  routeTimer -= dt; if (routeTimer > 0) return; routeTimer = 0.8;
  const st = currentStop(); if (!st || game.free) { hud.setRoute(null); return; }
  const [x, z] = W(...st.at);
  hud.setRoute(nav.route(player.pos.x, player.pos.z, x, z));
}

// arrival at a stop: greet, cutscene, dialogue
async function arrive(st) {
  document.body.classList.add('story-shot');
  try { await playMemory(st); }
  finally { document.body.classList.remove('story-shot'); }
}

async function playMemory(st) {
  if (player.bike) { player.dismount(scene); cam.dist = 4.2; }
  game.busy = true; player.locked = true; hud.setRoute(null); hud.prompt(null);
  audio.checkpoint();
  if (st.propose) {
    // Sunset at the XL plaza is scripted. Keep the player's own time of day for free roam.
    world.setNight(false, true);
    try { await proposal(st); }
    finally {
      world.setNight(settings.night, settings.sunset);
      player.locked = false; game.busy = false;
    }
    return;
  }
  const sNpc = npcs.story.find((s) => s.stop === st);
  if (sNpc && st.npc.meet) { // scripted meeting: the place's clip first, then he walks up, handshake, talk
    if (st.clip) await cutscene(st.clip, st.name, st.sub);
    meeting = new Meeting({ player, npc: sNpc, cam });
    await new Promise((res) => { const chk = () => (meeting.phase === 'talk' ? res() : setTimeout(chk, 50)); chk(); });
    if (st.dialogue) await dialogue(st.dialogue, sNpc);
    meeting.end(); meeting = null; cam.snapBehind(player);
    if (st.npc.role === 'arjun') joinSidekick(sNpc);
    player.locked = false; game.busy = false; return;
  }
  if (sNpc) {
    // face each other
    player.heading = Math.atan2(sNpc.x - player.pos.x, sNpc.z - player.pos.z);
    const greet = st.npc.greet || (st.npc.anim === 'Wave' ? 'Wave' : null);
    if (greet) { sNpc.c.play(greet, { once: true, fade: 0.2 }); if (greet === 'Handshake') { player.lockAnim = true; player.char.play('Handshake', { once: true, fade: 0.2 }); } else player.char.play('Wave', { once: true, fade: 0.2 }); player.lockAnim = true; await wait(1700); }
    player.lockAnim = false;
  }
  if (st.clip) await cutscene(st.clip, st.name, st.sub);
  if (st.dialogue) await dialogue(st.dialogue, sNpc);
  if (sNpc) sNpc.c.play(sNpc.anim === 'Wave' ? 'Idle' : sNpc.anim, { fade: 0.4 });
  player.locked = !!player.seat; game.busy = false;
}

// ---------------- the finale: Abhinav asks her out ----------------
// He stands in front of her with a rose; she gets Yes / No / Maybe. No and Maybe refuse to be clicked
// (they dodge, shrink, and pop a joke); Yes grows each time. Only Yes ends it.
const NO_JOKES = ['Error 404: “No” not found.', 'This button is under maintenance. Forever.', 'Abhinav’s heart.exe has stopped working. Please choose another button.',
  'Nice try. The No button has gone to Bishu for chai.', 'Access denied. Ask the warden.', 'The No button failed its quiz and left the course.'];
const MAYBE_JOKES = ['Maybe? In this economy? Pick again.', 'The professor says: be decisive. Cold call, Reet.', '“Maybe” is sold out at the mess today.',
  'Maybe is just Yes with stage fright.', 'Abhinav will wait… but this button won’t.'];
function roseFor(c) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0x1f5a1c, roughness: 0.7 })); stem.position.y = 0.15;
  const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshStandardMaterial({ color: 0xb3122a, roughness: 0.5 })); bloom.scale.set(1.15, 1.3, 1.15); bloom.position.y = 0.31;
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), stem.material); leaf.scale.set(1.6, 0.3, 0.7); leaf.position.set(0.02, 0.2, 0);
  g.add(stem, bloom, leaf);
  const hand = c.bones?.mixamorigRightHand || c.bones?.RightHand;
  g.position.y = -0.1; const holder = new THREE.Group(); holder.add(g); scene.add(holder);   // the stem's grip point is the holder's origin
  const bn = (n) => c.bones?.['mixamorig' + n] || c.bones?.[n];
  heldRose = { g: holder, hand, c, arm: bn('RightArm'), fore: bn('RightForeArm'), w: 0, offer: 1 };
  return holder;
}
// the rose stays upright in his fist whatever the hand bone's twist, leaning its bloom toward Reet
let heldRose = null;
const _rq = new THREE.Quaternion(), _rv = new THREE.Vector3(), _ra = new THREE.Vector3();
function updateRose() {
  const r = heldRose; if (!r) return;
  if (!r.g.parent) { heldRose = null; return; }
  r.c.root.updateMatrixWorld(true);
  // his arm brings the rose out in front of his chest, toward her
  r.w += (r.offer - r.w) * Math.min(1, 1 / 60 * 4);
  if (r.arm && r.fore && r.w > 0.01) {
    const root = r.c.root.position, dx = player.pos.x - root.x, dz = player.pos.z - root.z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l, rx = -fz, rz = fx;
    const tgt = new THREE.Vector3(root.x + fx * 0.36 - rx * 0.12, root.y + 1.12, root.z + fz * 0.36 - rz * 0.12);
    const pole = r.arm.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-rx * 0.4 - fx * 0.1, -0.5, -rz * 0.4 - fz * 0.1));
    twoBoneIK(r.arm, r.fore, r.hand, tgt, pole, r.w); r.hand.updateMatrixWorld(true);
  }
  r.hand.getWorldPosition(_rv); r.hand.getWorldQuaternion(_rq);
  _ra.set(0, 1, 0).applyQuaternion(_rq);                       // along the fingers: the fist is ~7 cm out from the wrist
  r.g.position.copy(_rv).addScaledVector(_ra, 0.07);
  const to = _ra.set(player.pos.x - r.g.position.x, 0, player.pos.z - r.g.position.z).normalize();
  const tilt = new THREE.Vector3(to.x * 0.45, 1, to.z * 0.45).normalize();
  r.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tilt);
}
function chooseYes() {
  return new Promise((resolve) => {
    document.exitPointerLock?.(); hud.prompt(null);
    const el = document.createElement('div'); el.id = 'propose';
    el.innerHTML = `<div class="pbox"><div class="pq">Will you be my girlfriend?</div><div class="pbtns"><button data-a="yes" class="yes">Yes</button><button data-a="no" class="no">No</button><button data-a="maybe" class="maybe">Maybe</button></div><div class="pjoke"></div></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('show'));
    const yes = el.querySelector('.yes'), joke = el.querySelector('.pjoke'); let tries = 0, ys = 1;
    const dodge = (b) => { const box = el.querySelector('.pbtns').getBoundingClientRect(); b.style.transform = `translate(${(Math.random() - 0.5) * box.width * 0.8}px, ${(Math.random() - 0.5) * 90}px) scale(${Math.max(0.35, 1 - tries * 0.16)})`; };
    const refuse = (b, kind) => {
      tries++; audio.ui(); const L = kind === 'no' ? NO_JOKES : MAYBE_JOKES; joke.textContent = L[(tries - 1) % L.length];
      joke.classList.remove('pop'); void joke.offsetWidth; joke.classList.add('pop');
      ys = Math.min(2.2, ys + 0.18); yes.style.transform = `scale(${ys})`; dodge(b);
      if (tries >= 5) for (const x of el.querySelectorAll('.no,.maybe')) { x.classList.add('gone'); }
    };
    el.addEventListener('pointerover', (e) => { const b = e.target.closest('.no,.maybe'); if (b && !IS_TOUCH && Math.random() < 0.6) dodge(b); });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'yes') { el.classList.remove('show'); setTimeout(() => el.remove(), 400); resolve(); return; }
      refuse(b, b.dataset.a);
    });
    game.choosing = el;
  }).finally(() => { game.choosing = null; });
}
async function proposal(st) {
  // him: the sidekick if he is with her, else he walks in for the scene
  const usedSide = !!(side?.c && side.mode !== 'off');
  if (!usedSide) side.spawn(player);
  side.leaveBike?.(); side.leaveSeat?.();
  side.wait = true; side.talkT = 0;
  const h = player.heading, fx = Math.sin(h), fz = Math.cos(h);
  side.pos.set(player.pos.x + fx * 1.25, 0, player.pos.z + fz * 1.25); side.heading = h + Math.PI; side.place();
  const rose = roseFor(side.c);
  // two-shot from the side, a little low
  const rx = Math.cos(h), rz = -Math.sin(h), mx = player.pos.x + fx * 0.62, mz = player.pos.z + fz * 0.62;
  cam.cine = { pos: new THREE.Vector3(mx + rx * 2.7, 1.45, mz + rz * 2.7), at: new THREE.Vector3(mx, 1.3, mz), k: 2.2 };
  player.char.play('Idle', { fade: 0.3 });
  if (st.dialogue) await dialogue(st.dialogue, side);
  showLine('Abhinav', 'Reet… will you be my girlfriend?', 3.6, side.c);
  await chooseYes();
  showLine(null);
  audio.complete(); effects.celebrate(player.pos); effects.celebrate(side.c.root.position);
  player.lockAnim = true; player.char.play('Jump', { once: true, fade: 0.15 }); side.c.play('Jump', { once: true, fade: 0.15 }); side.anim = '';
  await wait(1100);
  const end = st.after || [['Abhinav', 'YES?! Wait, really? Okay. Okay okay okay.'], ['You', 'You can breathe now, Abhinav.'], ['Abhinav', 'Chai at Bishu. Every day. Forever. Deal?'], ['You', 'Deal.']];
  player.lockAnim = false; await dialogue(end, side);
  player.char.play('Dance', { fade: 0.3 }); side.c.play('Dance', { fade: 0.3 }); side.anim = 'Dance'; player.lockAnim = true;
  await wait(3200);
  player.lockAnim = false; player.char.play('Idle', { fade: 0.4 });
  rose.removeFromParent(); heldRose = null; side.wait = false; cam.cine = null; cam.snapBehind(player);
}

let reaching = false; // a stop with no dialogue resolves after a microtask: don't count it twice meanwhile
async function reachStop() {
  if (reaching) return;
  const ch = CHAPTERS[game.chapter], st = currentStop();
  reaching = true;
  try { await arrive(st); } finally { reaching = false; }
  game.stop++;
  hud.chapter(`Chapter ${game.chapter + 1} · ${ch.title}`, `${game.stop} / ${ch.stops.length}`);
  if (game.stop >= ch.stops.length) return chapterComplete();
  setStopObjective();
}

function chapterComplete() {
  const ch = CHAPTERS[game.chapter];
  const secs = Math.round((performance.now() - game.t0) / 1000), dist = Math.round(player.distance - game.dist0);
  progress.done[ch.id] = true; progress.unlocked = Math.max(progress.unlocked, Math.min(CHAPTERS.length, game.chapter + 2));
  const best = progress.best[ch.id]; if (!best || secs < best) progress.best[ch.id] = secs;
  store.set('progress', progress);
  audio.complete(); hud.setBlip(null); hud.setRoute(null);
  effects.celebrate(player.pos);
  hud.banner('Chapter complete', ch.outro, `Time ${fmt(secs)} &nbsp;·&nbsp; Walked ${dist} m &nbsp;·&nbsp; Jumps ${player.jumps - game.jumps0}`, 6500);
  const next = game.chapter + 1;
  setTimeout(() => {
    if (game.state !== 'play') return;
    if (next < CHAPTERS.length) panel(`<h2>${ch.title}: done</h2><p>${ch.outro}</p><div class="menu">
      <button data-go="next" class="primary">Next: ${CHAPTERS[next].title}</button><button data-go="free">Keep exploring (free roam)</button><button data-go="title">Title screen</button></div>`, { next });
    else panel(`<h2>The end ♥</h2><p>She said yes (she did not really have a choice). That is where Reet and Abhinav’s story ends, for now. Free roam is open: ride, sit, chat with him (T), and every clip can be replayed from the map spots.</p><div class="menu">
      <button data-go="free" class="primary">Free roam</button><button data-go="title">Title screen</button></div>`);
  }, 6800);
  game.chapter = -1;
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// letterboxed clip from the owner's videos
function cutscene(clipName, title, sub) {
  return new Promise(async (resolve) => {
    const v = $('cutvideo');
    game.state = 'cutscene'; document.exitPointerLock?.();
    await fade(true);
    show('hud', false); show('touch', false); show('cutscene', true);
    $('cut-caption').querySelector('.c1').textContent = sub || 'XLRI Jamshedpur';
    $('cut-caption').querySelector('.c2').textContent = title || '';
    v.src = `assets/clips/${clipName}.mp4`; v.currentTime = 0;
    let done = false;
    const end = async () => {
      if (done) return; done = true; removeEventListener('keydown', onKey); v.removeEventListener('ended', end); $('cutscene').removeEventListener('pointerdown', end);
      await fade(true); v.pause(); show('cutscene', false); show('hud', true); show('touch', IS_TOUCH); game.state = 'play';
      await fade(false); resolve();
    };
    const onKey = (e) => { if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter' || e.code === 'KeyE') end(); };
    v.addEventListener('ended', end); addEventListener('keydown', onKey); $('cutscene').addEventListener('pointerdown', end);
    v.play().catch(() => setTimeout(end, 300));
    await fade(false);
    setTimeout(end, 12000); // safety
  });
}

// Keep captions, face cues and optional speech on one timeline. The
// handshake, phone, bicycle and scripted actions own their own gaze.
let speakerFace = null, partner = null;
const partnerEye = new THREE.Vector3(), reetEye = new THREE.Vector3();
function showLine(name, text, duration, actor) {
  hud.subtitle(name, text);
  speakerFace?.speak('', 0);
  audio.stopLine();
  speakerFace = partner = null;
  if (!text) return;
  const reet = name === 'You' || name === 'Reet';
  if (reet || name === 'Abhinav') {
    partner = actor || (inside ? hall?.ab || hall?.abhinav || hall?.sideC || hall?.side?.c : side?.active && side.c);
    if (!partner?.face || !partner.root.visible) partner = null;
  }
  speakerFace = (reet ? player.char : partner)?.face;
  const spoken = text.replace(/^\(whispers\)\s*/i, '');
  const speechTime = Math.min(duration - .15, .42 + spoken.length * .067);
  speakerFace?.speak(spoken, speechTime);
  if (settings.voices) audio.talk(name, spoken, spoken !== text);
}
function dialogueGaze(dt) {
  if (!partner || meeting || player.phoneOn || player.bike || player.dancing || !partner.root.visible) return null;
  partner.face.head.getWorldPosition(partnerEye);
  player.char.face.head.getWorldPosition(reetEye);
  if (reetEye.distanceToSquared(partnerEye) > 20) return null;
  partnerEye.y += .15;
  reetEye.y += .12;
  partner.gaze.update(dt, reetEye, .83);
  return partnerEye;
}

function dialogue(lines, sNpc) {
  return new Promise((resolve) => {
    let i = -1, timer = null;
    const next = () => {
      clearTimeout(timer); i++;
      if (i >= lines.length) { clearTimeout(listen); removeEventListener('keydown', onKey); removeEventListener('pointerdown', onPtr); showLine(null); hud.prompt(null); resolve(); return; }
      const [sp, text] = lines[i];
      showLine(sp, text, 2.5 + text.length * .045, sNpc?.c);
      if (sNpc) sNpc.c.play(sp === 'You' ? 'Idle' : 'Talk', { fade: 0.3 });
      if (!player.seat) { player.char.play(sp === 'You' ? 'Talk' : 'Idle', { fade: 0.3 }); player.lockAnim = true; }   // seated: keep her pose
      hud.prompt(`<kbd>${IS_TOUCH ? 'TAP' : 'E'}</kbd> continue`);
      timer = setTimeout(next, 2500 + text.length * 45);
    };
    const onKey = (e) => { if (['KeyE', 'Space', 'Enter'].includes(e.code)) next(); };
    const onPtr = (e) => { if (!e.target.closest('#tbtns,#stick')) next(); };
    addEventListener('keydown', onKey);
    const listen = setTimeout(() => addEventListener('pointerdown', onPtr), 200);
    next();
  }).then(() => { if (!player.seat) player.lockAnim = false; });
}

// ---------------- panels ----------------
function panel(html, ctx = {}) {
  const box = $('panelbox'); box.innerHTML = html; show('panel', true); document.exitPointerLock?.();
  const prev = game.state; game.state = game.state === 'title' ? 'title' : 'panel';
  box.onclick = (e) => {
    const b = e.target.closest('[data-go],[data-ch]'); if (!b) return; audio.ui();
    const go = b.dataset.go;
    if (b.dataset.ch) { show('panel', false); show('title', false); startChapter(+b.dataset.ch); return; }
    if (go === 'back') { show('panel', false); game.state = prev === 'panel' ? 'play' : prev; if (game.state === 'paused') show('pause', true); if (game.state === 'play') { show('hud', true); } return; }
    if (go === 'next') { show('panel', false); startChapter(ctx.next); return; }
    if (go === 'free') { show('panel', false); show('title', false); startFree(); return; }
    if (go === 'title') { show('panel', false); toTitle(); return; }
    if (ctx.on?.[go]) ctx.on[go](box);
  };
  box.onchange = (e) => {
    const el = e.target; const k = el.dataset.set; if (!k) return;
    if (k === 'quality') { settings.quality = el.value; store.set('settings', settings); box.querySelector('.note').textContent = 'Reloading to apply…'; setTimeout(() => location.reload(), 400); return; }
    if (k === 'volume') { settings.volume = +el.value; audio.setVolume(settings.volume); }
    if (k === 'sens') { settings.sens = +el.value; cam.sens = 0.0024 * settings.sens; }
    if (k === 'invertY') { settings.invertY = el.checked; cam.invertY = el.checked; }
    if (k === 'period') {
      settings.sunset = el.value === 'sunset';
      setNight(el.value === 'night');
    }
    if (k === 'voices') { settings.voices = el.checked; if (!settings.voices) audio.stopLine(); }
    if (k === 'wet') { settings.wet = el.checked; updateRoads(); }
    if (k === 'look') { settings.look = el.value; post?.setLook(el.value); }
    if (k === 'framing') { settings.framing = cam.framing = el.value; }
    if (k === 'motion') { settings.motion = el.checked; cam.motion = Number(settings.motion); }
    store.set('settings', settings);
  };
  box.oninput = (event) => {
    if (event.target.type === 'range') box.onchange(event);
  };
}

// day / night: on-screen button, N key, settings menu and the test API all come here
function updateRoads() {
  world.wetness.value = settings.wet ? 1 : 0;
  if (post) post.mLit.uniforms.wetRoads.value = settings.wet && quality.ao ? 1 : 0;
}

function setNight(on) {
  settings.night = on; store.set('settings', settings);
  if (inside) post?.setIndoor(false);
  world.setNight(on, settings.sunset);
  updateRoads();
  if (inside) { lightInterior(hall, world.period); post?.setIndoor(true); renderer.toneMappingExposure = 1.0; }
  const b = $('daynight'); if (b) { b.textContent = on ? '☀' : '☾'; b.title = on ? 'Switch to day (N)' : 'Switch to night (N)'; }
}
function toggleNight() { setNight(!settings.night); }
$('daynight').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); toggleNight(); });

function chaptersPanel() {
  const items = CHAPTERS.map((c, i) => {
    const locked = i + 1 > progress.unlocked && !Q.has('unlock');
    const best = progress.best[c.id] ? ` · best ${fmt(progress.best[c.id])}` : '';
    return `<div class="chap ${locked ? 'locked' : ''}" data-ch="${i}"><img src="assets/clips/${c.poster}.jpg" alt=""><div><div class="n">Chapter ${i + 1}${progress.done[c.id] ? ' · done' : ''}${best}</div><div class="t">${c.title}</div><div class="d">${locked ? 'Finish the previous chapter to unlock.' : c.blurb}</div></div></div>`;
  }).join('');
  panel(`<h2>Chapters</h2>${items}<div class="menu"><button data-go="free">Free roam</button><button data-go="back" class="back">Back</button></div>`);
}

function controlsPanel() {
  const rows = IS_TOUCH
    ? [['Move', 'Left stick'], ['Look', 'Drag on the right side'], ['Run / pedal faster', 'Hold RUN or FAST'], ['Jump / skid', 'JUMP or SKID'], ['Cycle controls', 'Push up to pedal, sideways to steer, down to brake'], ['Talk / watch, mount / dismount', 'E or OFF'], ['Menu', '☰']]
    : [['Move', 'W A S D or arrow keys'], ['Look', 'Mouse (click the game first)'], ['Run', 'Hold Shift'], ['Walk / run by default', 'C'], ['Day / night', 'N or the ☾ button'], ['Camera distance', 'V'], ['Jump (on a cycle: skid)', 'Space'], ['Talk / watch / skip', 'E'], ['Type to Abhinav', 'T'], ['Get on / off a cycle', 'F'], ['Cycle controls', 'W to pedal · A/D to steer · S to brake or reverse'], ['Map', 'M'], ['Pause', 'Esc']];
  panel(`<h2>Controls</h2>${rows.map(([a, b]) => `<div class="row"><b>${a}</b><span>${b}</span></div>`).join('')}<div class="menu"><button data-go="back" class="back">Back</button></div>`);
}

function settingsPanel() {
  const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;
  panel(`<h2>Settings</h2>
    <div class="row"><b>Graphics</b><select data-set="quality">${opt('low', 'Low (laptops, phones)', settings.quality)}${opt('medium', 'Medium', settings.quality)}${opt('high', 'High (gaming PC)', settings.quality)}${opt('ultra', 'Ultra (desktop graphics card)', settings.quality)}</select></div>
    <div class="row"><b>Time of day</b><select data-set="period">${opt('day', 'Daylight', world.period)}${opt('sunset', 'Golden hour', world.period)}${opt('night', 'Night', world.period)}</select></div>
    <div class="row"><b>After rain</b><input type="checkbox" ${settings.wet ? 'checked' : ''} data-set="wet"></div>
    <div class="row"><b>Visual style</b><select data-set="look">${opt('real', 'Cinematic', settings.look)}${opt('subtle', 'Painted', settings.look)}${opt('ink', 'Ink', settings.look)}</select></div>
    <div class="row"><b>Outdoor camera</b><select data-set="framing">${opt('close', 'Close', settings.framing)}${opt('follow', 'Follow', settings.framing)}${opt('wide', 'Wide', settings.framing)}</select></div>
    <div class="row"><b>Cinematic speed camera</b><input type="checkbox" ${settings.motion ? 'checked' : ''} data-set="motion"></div>
    <div class="row"><b>Dialogue voices · device English voices only</b><input type="checkbox" ${settings.voices ? 'checked' : ''} data-set="voices"></div>
    <div class="row"><b>Volume</b><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-set="volume"></div>
    <div class="row"><b>Mouse sensitivity</b><input type="range" min="0.3" max="2.5" step="0.1" value="${settings.sens}" data-set="sens"></div>
    <div class="row"><b>Invert look up/down</b><input type="checkbox" ${settings.invertY ? 'checked' : ''} data-set="invertY"></div>
    <p class="note" style="opacity:.7;font-size:13px">Changing graphics reloads the page.</p>
    <div class="menu"><button data-go="back" class="back">Back</button></div>`);
}

// ---------------- play together (co-op) ----------------
const coop = new Coop();
const coopSet = Object.assign({ room: '', name: '', look: 'reet' }, store.get('coop', {}));
if (Q.get('room')) coopSet.room = Q.get('room');
coop.onChange = () => {
  const el = $('coopchip'), n = coop.count;
  el.classList.toggle('on', coop.connected);
  el.textContent = coop.connected ? `Room "${coop.roomName}" · ${n ? n + (n > 1 ? ' friends here' : ' friend here') : 'waiting for friends…'}` : '';
  if (document.querySelector('.coopform')) coopPanel(true);
};
function coopPanel(refresh = false) {
  const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const friends = [...coop.peers.values()].filter((p) => p.s).map((p) => `<div class="row"><b>${esc(p.name)}</b><span>${LOOKS[p.look].label}${p.s.space === 'campus' ? '' : ' · indoors'}</span></div>`).join('');
  const html = `<h2>Play together</h2><div class="coopform">
    <p style="opacity:.8;font-size:14px;margin-top:0">Everyone types the same room name and password. Your game connects straight to theirs (peer to peer); there is no server and nothing is stored.</p>
    <div class="row"><b>Room</b><input data-k="room" maxlength="40" placeholder="e.g. pgdm-batch" value="${esc(coopSet.room)}" ${coop.connected ? 'disabled' : ''}></div>
    <div class="row"><b>Password</b><input data-k="password" type="password" maxlength="64" placeholder="shared secret" ${coop.connected ? 'disabled' : ''}></div>
    <div class="row"><b>Your name</b><input data-k="name" maxlength="18" placeholder="shown above you" value="${esc(coopSet.name)}" ${coop.connected ? 'disabled' : ''}></div>
    <div class="row"><b>Friends see you as</b><select data-k="look" ${coop.connected ? 'disabled' : ''}>${Object.entries(LOOKS).map(([k, v]) => opt(k, v.label, coopSet.look)).join('')}</select></div>
    ${coop.connected ? `<p class="note" style="font-size:14px">In room "${esc(coop.roomName)}". ${friends ? '' : 'Waiting for friends to join…'}</p>${friends}` : '<p class="note" style="font-size:14px;opacity:.7"></p>'}
    </div><div class="menu">${coop.connected ? '<button data-go="coopleave">Leave room</button>' : '<button data-go="coopjoin" class="primary">Join room</button>'}<button data-go="back" class="back">Back</button></div>`;
  if (refresh) { $('panelbox').innerHTML = html; return; }
  panel(html, { on: {
    coopjoin: (box) => {
      const v = (k) => box.querySelector(`[data-k="${k}"]`).value.trim();
      const room = v('room'), password = v('password');
      if (!room || !password) { box.querySelector('.note').textContent = 'Type a room name and a password.'; return; }
      Object.assign(coopSet, { room, name: v('name'), look: v('look') }); store.set('coop', coopSet);
      coop.join({ room, password, name: coopSet.name || 'Friend', look: coopSet.look });
    },
    coopleave: () => coop.leave(),
  } });
}
setInterval(() => { if (coop.connected) coop.onChange(); }, 3000);   // friends' names and places in the menu

function pause(on) {
  if (on && game.state === 'play') {
    audio.stopLine();
    const menu = $('pausemenu');
    menu.querySelector('[data-act=trials]').hidden = !game.free || inside || game.busy || !!trial.course;
    menu.querySelector('[data-act=quit]').hidden = game.busy;
    menu.querySelector('[data-act=retry]').hidden = !trial.course;
    menu.querySelector('[data-act=endtrial]').hidden = !trial.course;
    menu.querySelector('[data-act=chapters]').hidden = inside || game.busy || !!trial.course;
    game.state = 'paused'; show('pause', true); document.exitPointerLock?.(); }
  else if (!on && game.state === 'paused') { game.state = 'play'; show('pause', false); }
}

function openMap(on) {
  if (on) document.querySelector('.bigmap-hint').textContent =
    (trial.course || inside || game.busy || player.seat ? '' : 'Click a spot to go there · ') + 'Drag to pan · Scroll to zoom · M or Esc to close';
  if (on && (game.state === 'play' || game.state === 'paused')) { game.mapFrom = game.state; game.state = 'map'; show('pause', false); show('bigmap', true); hud.openBig(player); document.exitPointerLock?.(); }
  else if (!on && game.state === 'map') { show('bigmap', false); hud.big.open = false; game.state = game.mapFrom === 'paused' ? 'paused' : 'play'; if (game.state === 'paused') show('pause', true); }
}

// ---------------- Tata Auditorium, inside ----------------
async function enterHall(door = doors[0]) {
  if (inside || game.busy) return;
  cancelTypedTalk();
  game.busy = true; player.locked = true; hud.prompt(null); hud.areaTimer = 0; document.getElementById("area")?.classList.remove("show");   // the campus area name does not follow her indoors
  await fade(true);
  if (player.bike) player.dismount(scene);
  if (!builtInteriors[door.key]) {
    const room = INTERIORS[door.key].make();
    prepareInterior(room, renderer);
    builtInteriors[door.key] = room;
  }
  hall = builtInteriors[door.key];
  lightInterior(hall, world.period);
  curDoor = door; hall.setLevel?.('stalls');
  hall.scene.add(player.root);
  player.col = hall.col; player.groundAt = hall.groundAt; cam.col = hall.camCol; cam.groundAt = hall.groundAt; cam.ceilAt = hall.ceilAt || null;
  player.place(hall.entry.x, hall.entry.z, hall.entry.bearing); cam.dist = hall.camDist ?? 3.6; cam.snapBehind(player);
  activeScene = hall.scene; inside = true; nearBike = null; game.replay = null;
  // Abhinav comes in with her where the interior takes him (the auditorium); elsewhere he has his own place in the scene
  if (side?.active && hall.takesSidekick) {
    side.setWorld(hall.scene, { groundAt: hall.groundAt, seatNear: (s) => hall.seatBeside?.(s) }); side.aisle = (s) => hall.aisleBeside(s); side.snapBeside(player); side.indoors = true;
    hall.sidekickIn?.(true, side);
  }
  post?.setIndoor(true); renderer.toneMappingExposure = 1.0; audio.indoor(true);
  $('minimap-wrap').style.visibility = 'hidden';
  cam.update(0.016, player); renderer.compile(hall.scene, camera);
  player.locked = false; game.busy = false;
  await fade(false);
  hud.banner(hall.title, hall.sub, '', 3600);
}
async function leaveHall() {
  if (!inside) return;
  game.busy = true; player.locked = true; hud.prompt(null);
  await fade(true);
  if (player.seat) standUp(true);
  if (player.dancing) stopDance();
  cancelTypedTalk(); stopChat(); if (hall.mode && hall.mode !== 'solo') { hall.setMode('solo', player); audio.party?.(false); }
  scene.add(player.root);
  if (side?.indoors) { side.setWorld(scene, { groundAt: (x, z) => world.stepAt(x, z), seatNear: campusSeatNear }); side.aisle = null; side.indoors = false; hall.sidekickIn?.(false); }
  player.col = world.col; player.groundAt = world.stepAt; player.floor = 0; cam.col = world.col; cam.groundAt = world.stepAt; cam.ceilAt = null;
  activeScene = scene; inside = false; hallNear = null;
  post?.setIndoor(false); setNight(!!settings.night); audio.indoor(false);
  $('minimap-wrap').style.visibility = '';
  const [x, z, b] = curDoor.out; player.place(x, z, b); side?.snap(player); cam.dist = 4.2; cam.snapBehind(player); cam.update(0.016, player);
  world.followSun(player.pos); world.shadowJump = true;
  player.locked = false; game.busy = false;
  await fade(false);
}
// ---------------- sitting (auditorium seats, Bishu benches) ----------------
// Seat hip heights are measured from each room's local floor.
const seatProps = { SitTea: 'chai', SitWrite: 'notes' };
const lift = seat => seat.hip - (seat.clip === 'LieRead' ? .04 : player.char.seatHeight);
let seatAnim = null; // the sit-down / stand-up sequence, advanced by step() on simulation time
async function sitDown(seat) {
  game.busy = true; player.locked = true; player.lockAnim = true; hud.prompt(null);
  await fade(true);
  seat.taken = true; player.seat = seat; player.heading = seat.heading; player.seatLift = 0;
  if (seat.direct) { // lying down: cut straight to the pose behind the fade
    player.pos.set(seat.x, 0, seat.z); player.char.play(seat.clip, { fade: 0 }); player.seatLift = lift(seat); player.holdProp(seat.prop);
    seatAnim = null; game.busy = false;
    setTimeout(() => { if (player.seat) { hud.prompt(`<kbd>E</kbd> get up`); setTimeout(() => { if (player.seat && !game.busy) hud.prompt(null); }, 3000); } }, 500);
  } else {
    player.pos.set(seat.x, 0, seat.z);
    const a = player.char.play('SitDown', { once: true, fade: 0.05 });
    seatAnim = { mode: 'down', t: 0, dur: a ? a.getClip().duration : 2, seat };
  }
  cam.cine = inside ? hall.seatView(seat) : benchView(seat); cam.cine.free = true; if (inside) hall.clearView(cam.cine.pos);
  fade(false);
}
function benchView(seat) {
  const h = seat.heading, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
  if (seat.center) {
    // Keep both people in the frame, even on the sheltered benches.
    const center = seat.center, drift = seat.side * 0.68;
    return { pos: center.clone().add(new THREE.Vector3(fx*2.4 + rx*drift, 1.29, fz*2.4 + rz*drift)),
      at: center.clone().add(new THREE.Vector3(fx*.12, .9, fz*.12)), k: 2.6, fov: 43 };
  }
  return { pos: new THREE.Vector3(seat.x - fx * 1.9 + rx * 0.6, 1.95, seat.z - fz * 1.9 + rz * 0.6), at: new THREE.Vector3(seat.x + fx * 2.5, 0.8, seat.z + fz * 2.5), k: 2.2 };
}
function standUp(instant = false) {
  const seat = player.seat; if (!seat) return;
  cancelTypedTalk();
  if (chat?.seat === seat) stopChat();
  player.setPhone(false); player.phoneW = 0; player.phoneLook = false; cam.prePhone = null; player.lookTarget = null;
  if (instant) { seatAnim = null; return seatDone(seat); }
  game.busy = true; hud.prompt(null);
  if (!seat.direct) player.char.play('StandUp', { once: true, fade: 0.2, speed: 1.55 });
  player.holdProp(null);
  seatAnim = { mode: 'up', t: seat.direct ? 0.78 : 0, seat, from: seat.direct ? 0 : player.seatLift };
}
function seatDone(seat) {
  seat.taken = false; player.seat = null; player.seatLift = 0; player.holdProp(null); player.lockAnim = false; player.locked = false;
  let p;
  if (inside) { p = hall.aisleBeside(seat); hall.showAll(); } else p = seat.exit || { x: seat.x - Math.sin(seat.heading) * 0.8, z: seat.z - Math.cos(seat.heading) * 0.8 };
  player.place(p.x, p.z, ((Math.PI - seat.heading) * 180 / Math.PI + 360) % 360); player.char.play('Idle', { fade: 0.1 }); cam.cine = null; cam.dist = inside ? hall.camDist ?? 3.6 : 4.2; cam.snapBehind(player);
}
function updateSeat(dt) {
  const s = seatAnim; if (!s) return; s.t += dt;
  if (s.mode === 'down') {
    player.seatLift = lift(s.seat) * THREE.MathUtils.smoothstep(s.t / s.dur, 0.4, 1);
    if (s.t >= s.dur) {
      seatAnim = { mode: 'settle', t: 0, seat: s.seat };
      player.char.play(s.seat.clip, { fade: 0.3 });
      player.holdProp(s.seat.prop === undefined ? seatProps[s.seat.clip] || null : s.seat.prop);
      game.busy = false;
      if (inside && s.seat.scene && !s.seat.introDone) { const L = hall.lines?.('intro', s.seat); if (L) { s.seat.introDone = true; startChat(L, { view: hall.introView?.(s.seat), seat: s.seat }); } }
      hud.prompt(`<kbd>E</kbd> stand up &nbsp; <kbd>${IS_TOUCH ? 'PHONE' : 'Q'}</kbd> phone &nbsp; mouse to look around`); setTimeout(() => { if (player.seat && !game.busy) hud.prompt(null); }, 4500);
    }
  } else if (s.mode === 'settle' || s.mode === 'unclap') {
    if (s.t >= 0.35) seatAnim = null;
  } else if (s.mode === 'up') {
    if (!s.seat.direct) player.seatLift = s.from * Math.max(0, 1 - s.t / 0.6);
    if (s.t >= 0.78 && !s.fading) { s.fading = true; fade(true).then(() => { seatAnim = null; seatDone(s.seat); return fade(false); }).then(() => { game.busy = false; }); }
  } else if (s.mode === 'clap') {
    if (s.t >= 4.2) { player.char.play(s.seat.clip, { fade: 0.4 }); seatAnim = { mode: 'unclap', t: 0, seat: s.seat }; }
  }
}
// ---------------- indoor scenes: lines that play out while she carries on, dancing, switching a room's scene ----------------
// chat: [[speaker, text], ...] shown one after another on simulation time; view: a camera shot held while they play
let chat = null, chatWait = 8, chatAmb = 0, sideClap = 0;
function startChat(lines, { view = null, seat = null, ambient = false } = {}) {
  stopChat();
  chat = { lines, i: -1, t: 0, seat, ambient };
  if (view && seat && player.seat === seat) { chat.back = cam.cine; cam.cine = { ...view, free: true }; }
}
function stopChat() {
  if (!chat) return;
  if (chat.cur) hall?.speak?.(chat.cur, false);
  if (chat.back && player.seat === chat.seat && !player.phoneOn) { cam.cine = chat.back; cam.cine.started = false; }
  chat = null; showLine(null); chatWait = 7 + Math.random() * 5;
}
function updateChat(dt) {
  if (!inside || !hall?.lines) { if (chat) stopChat(); return; }
  if (talkQ.length || game.busy) return;
  if (!chat) {
    const amb = hall.lines('ambient'); if (!amb?.length) return;
    chatWait -= dt; if (chatWait > 0) return;
    // two or three lines at a time, carrying on where the last ones stopped
    const n = 2 + (Math.random() < 0.4 ? 1 : 0), pick = []; for (let k = 0; k < n; k++) pick.push(amb[(chatAmb + k) % amb.length]);
    chatAmb = (chatAmb + n) % amb.length; startChat(pick, { ambient: true }); return;
  }
  chat.t -= dt; if (chat.t > 0) return;
  if (chat.cur) hall.speak?.(chat.cur, false);
  chat.i++;
  if (chat.i >= chat.lines.length) return stopChat();
  const [sp, text] = chat.lines[chat.i]; chat.cur = sp; chat.t = 2.4 + text.length * 0.05;
  showLine(sp, text, chat.t); hall.speak?.(sp, true);
}
function startDance() {
  player.dancing = true; player.locked = true; player.lockAnim = true; player.char.play('Dance', { fade: 0.3 }); hallNear = null;
}
function stopDance() {
  if (!player.dancing) return;
  player.dancing = false; player.locked = false; player.lockAnim = false; player.char.play('Idle', { fade: 0.3 }); hallNear = null;
}
const SCENE_TITLES = { chill: ['Night in with Abhinav', 'A series on the laptop, smokes and gossip. Sit on the bed beside him (E).'], party: ['Room party, Mother Teresa', 'The gang is here. E to dance; the speaker by the bed ends it.'], solo: ['Your room, Mother Teresa Residence', 'Back to normal. The laptop and the speaker start a scene again.'] };
async function switchMode(m) {
  if (!hall.setMode || game.busy) return;
  game.busy = true; player.locked = true; hud.prompt(null); hallNear = null;
  await fade(true);
  cancelTypedTalk(); stopChat(); if (player.dancing) stopDance(); if (player.seat) standUp(true);
  const e = hall.setMode(m, player); player.col = hall.col;
  lightInterior(hall, world.period);
  player.place(e.x, e.z, e.bearing); cam.snapBehind(player); cam.update(0.016, player);
  audio.party?.(m === 'party'); chatWait = m === 'party' ? 2 : 6; chatAmb = 0;
  renderer.compile(hall.scene, camera);
  player.locked = false; game.busy = false;
  await fade(false);
  const [title, sub] = SCENE_TITLES[m]; hud.banner(title, sub, '', 3600);
}

// ---------------- talking to Abhinav: she types, he answers (talk.js: a hand-written bank, no AI) ----------------
const talk = new AbhinavTalk();
let talkQ = [];   // timed steps on simulation time: her line, then his answer
// who is "Abhinav" right here: the sidekick if he is close, or the Abhinav that belongs to the interior's scene
function abhinavHere() {
  if (side?.active && side.c.root.visible && (!inside || side.indoors) && side.c.root.getWorldPosition(new THREE.Vector3()).distanceTo(player.root.getWorldPosition(new THREE.Vector3())) < 9) return { kind: 'side' };
  const a = inside && hall?.abhinav; if (a?.root.visible) return { kind: 'scene', c: a };
  return null;
}
function openTalk() {
  const who = abhinavHere();
  if (!who) { hud.prompt('Abhinav is not around'); setTimeout(() => hud.prompt(null), 1400); return; }
  let box = $('talkbox');
  if (!box) {
    box = document.createElement('form'); box.id = 'talkbox';
    box.innerHTML = '<b>Say to Abhinav</b><input maxlength="140" autocomplete="off" placeholder="Type and press Enter (Esc to close)"><button type="submit">Send</button>';
    document.body.appendChild(box);
    const inp = box.querySelector('input');
    box.addEventListener('submit', (e) => { e.preventDefault(); const v = inp.value.trim(); inp.value = ''; if (v) sayToAbhinav(v); });
    inp.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.stopPropagation(); closeTalk(); } });
  }
  box.classList.add('show'); keys.clear(); document.exitPointerLock?.(); setTimeout(() => box.querySelector('input').focus(), 0);
}
function closeTalk() { const box = $('talkbox'); if (box) { box.classList.remove('show'); box.querySelector('input').blur(); } }
function sayToAbhinav(text) {
  const who = abhinavHere(); if (!who) return closeTalk();
  cancelTypedTalk(); stopChat(); chatWait = 25;   // the scene's own lines hold off while they talk
  const replyDelay = Math.min(6, 1.05 + text.length * .046);
  showLine('You', text, replyDelay);
  const ctx = { place: inside ? (hall.title || '') : (hud.areaName || ''), night: !!settings.night, part: settings.night ? 'night' : ['morning', 'afternoon', 'evening'][Math.floor(Math.random() * 3)], riding: !!player.bike, seated: !!player.seat, stop: (!game.free && currentStop()?.name) || '' };
  const r = talk.reply(text, ctx);
  talkQ = [{ t: replyDelay, fn: () => {
    showLine('Abhinav', r.text, 2.6 + r.text.length * .05);
    if (who.kind === 'side') { side.talkT = 2.2 + r.text.length * 0.045; if (r.act === 'wait') side.wait = true; if (r.act === 'follow') side.wait = false; }
    else hall.speak?.('Abhinav', true);
  } }, { t: 2.6 + r.text.length * 0.05, fn: () => { showLine(null); if (who.kind === 'scene') hall.speak?.('Abhinav', false); } }];
}
function cancelTypedTalk() {
  closeTalk();
  if (!talkQ.length) return;
  talkQ.length = 0;
  if (inside) hall.speak?.('Abhinav', false);
  showLine(null);
}
function updateTalk(dt) { if (!talkQ.length) return; talkQ[0].t -= dt; if (talkQ[0].t <= 0) talkQ.shift().fn(); }

// Bishu: the benches either side of each table (the pergola's frame is centred on landm.bishuTables)
let benches = [], nearBench = null;
function buildBenches() {
  const [be, bn] = data.landm.bishuTables;
  for (const [tx, tz] of [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]]) for (const side of [-1, 1]) for (const dx of [-0.4, 0.4]) {
    const x = be + tx + dx, z = -bn + tz + side * 0.65;
    const taken = npcs.groups.some((g) => g.kind === 'sit' && Math.hypot(g.x - x, g.z - z) < 0.5);
    benches.push({ x, y: 0, z, heading: side > 0 ? Math.PI : 0, hip: 0.52, clip: 'SitTea', taken });
  }
  benches.push(...marks.outdoorSeats);
}
function freeBench(x, z, maxD = 1.3) { let b = null, bd = maxD; for (const s of benches) { if (s.taken) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; }
// her own eyes on the phone: the camera sits just in front of her face and looks down at the screen
function phoneView() {
  const eye = new THREE.Vector3(), ph = new THREE.Vector3(), d = new THREE.Vector3();
  const follow = (c) => {
    player.root.updateMatrixWorld(true);
    const hb = player.char.bones.Head || player.char.bones.mixamorigHead, h = player.heading, f = d.set(Math.sin(h), 0, Math.cos(h));
    if (hb) hb.getWorldPosition(eye); else eye.copy(player.root.position).setY(player.root.position.y + 1.2);
    eye.y += 0.09; eye.addScaledVector(f, 0.09);   // the head bone sits at the base of the skull: up and forward to the eyes
    const p = player.props?.phone; if (p?.visible) ph.copy(p.position); else ph.copy(eye).addScaledVector(f, 0.35).setY(eye.y - 0.3);
    c.pos.copy(eye).addScaledVector(d.subVectors(ph, eye).normalize(), 0.02); c.at.copy(ph); c.at.y += 0.015;
  };
  const c = { pos: new THREE.Vector3(), at: new THREE.Vector3(), k: 6, free: true, fov: 47, near: 0.04, follow };
  follow(c); return c;
}
function togglePhone() {
  if (!player.seat || player.seat.direct || seatAnim?.mode === 'down' || seatAnim?.mode === 'up' || game.busy) return;
  player.setPhone(!player.phoneOn); hud.prompt(player.phoneOn ? `<kbd>${IS_TOUCH ? 'PHONE' : 'Q'}</kbd> put the phone away` : null);
  // on the phone: look over her right shoulder at the screen; put away: back to the seat's view
  if (player.phoneOn) { cam.prePhone = cam.cine; cam.cine = phoneView(); if (inside) hall.clearView?.(cam.cine.pos, 1.3); }
  else if (cam.prePhone) { cam.cine = cam.prePhone; cam.prePhone = null; cam.cine.started = false; }
  if (player.phoneOn) setTimeout(() => { if (player.phoneOn) hud.prompt(null); }, 2500);
}
// the auditorium's balcony: its own stairs, behind the doors at the back of each level
async function changeLevel(ld) {
  game.busy = true; player.locked = true; hud.prompt(null); hallNear = null;
  await fade(true);
  hall.setLevel(ld.to); player.col = hall.col;
  player.place(ld.x, ld.z, ld.bearing); cam.snapBehind(player); cam.update(0.016, player);
  player.locked = false; game.busy = false;
  await fade(false);
}
function hallAction() {
  if (!inside || game.state !== 'play' || game.busy) return;
  if (player.seat) { if (seatAnim && seatAnim.mode !== 'down' && seatAnim.mode !== 'up') seatAnim = null; return standUp(); }
  const ld = hall.levelDoorAt?.(player.pos.x, player.pos.z); if (ld) return changeLevel(ld);
  if (hall.level !== 'balcony' && Math.hypot(player.pos.x - hall.door.x, player.pos.z - hall.door.z) < 1.7) return leaveHall();
  if (player.dancing) return stopDance();
  const act = hall.actionAt?.(player.pos.x, player.pos.z);
  if (act) return act.dance ? startDance() : switchMode(act.mode);
  const s = hall.nearestSeat(player.pos.x, player.pos.z); if (s) sitDown(s);
}
// task stops (chapter 4): done once she has settled into the right kind of seat
function seatPlace() { return !player.seat ? null : inside ? curDoor?.key : player.seat.place || 'bench'; }
function taskCheck() {
  const st = currentStop(); if (!st?.task || game.busy || game.free || seatAnim) return;
  if (seatPlace() === st.task.sit && (!st.task.clip || player.seat.clip === st.task.clip)) reachStop();
}
function nearDoor() { return doors.find((d) => Math.hypot(player.pos.x - d.x, player.pos.z - d.z) < 2.6) || null; }

function toggleBike() {
  if (game.state !== 'play' || game.busy || inside || trial.course || player.seat) return;
  if (player.bike) { player.dismount(scene); cam.dist = 4.2; hud.prompt(null); return; }
  if (nearBike && !nearBike.root) { // a stand cycle: swap the parked instance for a rideable one
    const v = world.vehicles.takeCycle(nearBike[0], nearBike[1], 0.01); if (!v) return;
    const k = new Bike(new THREE.Color(v[3]).getHex()); k.root.position.set(v[0], 0, v[1]); k.root.rotation.y = v[2] + Math.PI / 2; scene.add(k.root); bikes.push(k); nearBike = k;
  }
  if (nearBike) { player.mount(nearBike); nearBike = null; cam.dist = 5.2; cam.idle = 1; hud.prompt(`<kbd>${IS_TOUCH ? 'OFF' : 'F'}</kbd> get off`); setTimeout(() => { if (player.bike) hud.prompt(null); }, 2500); }
}

// ---------------- input ----------------
addEventListener('keydown', (e) => {
  if (e.target?.closest?.('input,textarea')) return;   // typing in a box (the chat with Abhinav, the co-op form)
  if (e.code === 'KeyT' && game.state === 'play' && !game.busy && !trial.course) { e.preventDefault(); openTalk(); return; }
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (game.state === 'map') openMap(false); else if (game.state === 'play') pause(true); else if (game.state === 'paused') pause(false); }
  if (e.code === 'KeyM') { if (game.state === 'map') openMap(false); else openMap(true); }
  if (e.code === 'KeyC' && game.state === 'play') { player.runMode = !player.runMode; hud.prompt(player.runMode ? 'Running' : 'Walking'); setTimeout(() => hud.prompt(null), 900); }
  if (e.code === 'KeyN' && (game.state === 'play' || game.state === 'paused')) toggleNight();
  if (e.code === 'KeyV' && game.state === 'play' && !inside && !cam.cine) {
    const views = ['close', 'follow', 'wide'];
    settings.framing = cam.framing = views[(views.indexOf(cam.framing) + 1) % views.length];
    store.set('settings', settings);
  }
  if (e.code === 'Space' && game.state === 'play' && !game.busy) jumpPressed = true;
  if (e.code === 'KeyF') toggleBike();
  if (e.code === 'KeyQ' && game.state === 'play') togglePhone();
  if (e.code === 'KeyE' && game.state === 'play' && !game.busy && !trial.course) {
    if (inside) hallAction();
    else if (player.seat) { if (seatAnim && seatAnim.mode !== 'down' && seatAnim.mode !== 'up') seatAnim = null; standUp(); }
    else if (hallNear === 'door' && nearDoorAt && !player.bike) enterHall(nearDoorAt);
    else if (hallNear === 'bench' && nearBench && !player.bike) sitDown(nearBench);
    else if (game.replay) { const st = game.replay; game.replay = null; arrive(st); }
  }
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && game.state === 'play') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
const releaseAll = () => { keys.clear(); jumpPressed = false; touch.jump = false; touch.sprint = false; touch.mx = touch.my = 0; touch.lookId = null; dragLook = null; };
addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { releaseAll(); if (game.state === 'play') pause(true); audio.ctx?.suspend?.(); }
  else audio.ctx?.resume?.();
});
canvas.addEventListener('click', () => { if (game.state === 'play' && !IS_TOUCH) canvas.requestPointerLock?.(); audio.init(); });
document.addEventListener('pointerlockchange', () => {
  const was = mouseLocked; mouseLocked = document.pointerLockElement === canvas;
  show('clickhint', !mouseLocked && !IS_TOUCH);
  if (was && !mouseLocked && game.state === 'play' && !game.choosing && !$('talkbox')?.classList.contains('show')) pause(true);
});
addEventListener('mousemove', (e) => { if (mouseLocked && game.state === 'play') cam.look(e.movementX, e.movementY); });
// mouse drag look without pointer lock as a fallback
let dragLook = null;
canvas.addEventListener('mousedown', (e) => { if (!mouseLocked) dragLook = [e.clientX, e.clientY]; });
addEventListener('mouseup', () => { dragLook = null; });
addEventListener('mousemove', (e) => { if (dragLook && !mouseLocked && game.state === 'play') { cam.look(e.clientX - dragLook[0], e.clientY - dragLook[1]); dragLook = [e.clientX, e.clientY]; } });

// touch: stick + look + buttons
const touch = { mx: 0, my: 0, sprint: false, jump: false, stickId: null, lookId: null, lx: 0, ly: 0 };
if (IS_TOUCH) {
  document.body.classList.add('touch');
  const stick = $('stick'), knob = $('knob');
  stick.addEventListener('pointerdown', (e) => { touch.stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === touch.stickId) moveStick(e); });
  const endStick = (e) => { if (e.pointerId !== touch.stickId) return; touch.stickId = null; touch.mx = touch.my = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
  function moveStick(e) {
    const r = stick.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const m = r.width / 2, d = Math.hypot(dx, dy); if (d > m) { dx *= m / d; dy *= m / d; }
    touch.mx = dx / m; touch.my = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
  }
  canvas.addEventListener('pointerdown', (e) => { if (e.clientX > innerWidth * 0.35) { touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; } });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerId === touch.lookId && game.state === 'play') { cam.look((e.clientX - touch.lx) * 1.6, (e.clientY - touch.ly) * 1.6); touch.lx = e.clientX; touch.ly = e.clientY; } });
  const endLook = (e) => { if (e.pointerId === touch.lookId) touch.lookId = null; };
  canvas.addEventListener('pointerup', endLook); canvas.addEventListener('pointercancel', endLook); canvas.addEventListener('lostpointercapture', endLook);
  const btn = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); down(); }); if (up) { b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); } };
  btn('t-jump', () => { touch.jump = true; });
  btn('t-sprint', () => { touch.sprint = true; }, () => { touch.sprint = false; });
  btn('t-phone', () => togglePhone());
  btn('t-talk', () => { if (game.state === 'play' && !game.busy) openTalk(); });
  btn('t-act', () => { if (game.state === 'play' && !game.busy && game.replay && !inside && !hallNear && !player.seat) { const st = game.replay; game.replay = null; arrive(st); } else if (player.bike || nearBike) toggleBike(); else dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); });
  btn('t-menu', () => { if (game.state === 'play') pause(true); });
}

// menus
$('titlemenu').addEventListener('click', (e) => {
  const a = e.target.closest('button')?.dataset.act; if (!a) return; audio.init(); audio.ui();
  if (a === 'play') { const ci = Math.min(progress.unlocked - 1, CHAPTERS.length - 1); show('title', false); startChapter(progress.done[CHAPTERS[ci].id] ? 0 : ci); }
  if (a === 'chapters') chaptersPanel();
  if (a === 'trials') trialPanel();
  if (a === 'free') { show('title', false); startFree(); }
  if (a === 'controls') controlsPanel();
  if (a === 'settings') settingsPanel();
});
$('pausemenu').addEventListener('click', async (e) => {
  const a = e.target.closest('button')?.dataset.act; if (!a) return; audio.ui();
  if (a === 'resume') pause(false);
  if (a === 'trials') { show('pause', false); trialPanel(); }
  if (a === 'retry') startTrial(trial.course);
  if (a === 'endtrial') startFree();
  if (a === 'map') openMap(true);
  if (a === 'chapters') { show('pause', false); game.state = 'paused'; chaptersPanel(); }
  if (a === 'controls') { show('pause', false); controlsPanel(); }
  if (a === 'settings') { show('pause', false); settingsPanel(); }
  if (a === 'coop') { show('pause', false); coopPanel(); }
  if (a === 'quit') {
    show('pause', false);
    if (inside) await leaveHall();
    toTitle();
  }
});

// ---------------- loop ----------------
const clock = new THREE.Clock();
let frames = 0, fpsT = 0, fps = 60, simT = 0, held = false;
const botInput = { fx: 0, sx: 0, sprint: false, jump: false };
const cpu = { step: 0, render: 0 };
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  // Menus and the map can use the last composited frame. The test API
  // advances the clock explicitly when held.
  if (!player || held || (game.state !== 'play' && game.state !== 'cutscene')) return;
  const a = performance.now();
  step(dt);
  const b = performance.now(); render(); const c = performance.now();
  cpu.step += (b - a - cpu.step) * 0.05; cpu.render += (c - b - cpu.render) * 0.05; // smoothed ms per frame
  if (game.state === 'play') dynamicResolution(dt);
}
// The sun's shadow map is redrawn every second frame (about 190 draw calls saved on High). It moves with the
// player, but a one-frame-old map with its own matrix is still consistent, so nothing visibly lags.
const SHADOW_EVERY = Math.max(1, +(Q.get('shadowEvery') ?? 2) || 2);
let shadowFrame = 0;
const _look = new THREE.Vector3();
function render() {
  renderer.info.reset();
  if (renderer.shadowMap.enabled) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = shadowFrame++ % SHADOW_EVERY === 0 || !!world?.shadowJump; if (world) world.shadowJump = false; }
  draw();
}
// one simulation step; the real-time loop and the test API both call this
function step(dt) {
  simT += dt; const t = simT;
  const playing = game.state === 'play';
  // input -> world move direction relative to the camera
  let fx = 0, sx = 0;
  if (playing && !game.busy) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) fx += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
    if (IS_TOUCH && (touch.mx || touch.my)) { fx = -touch.my; sx = touch.mx; }
    if (botInput.fx || botInput.sx) { fx = botInput.fx; sx = botInput.sx; }
  }
  const [cfx, cfz] = cam.movement(fx, sx, player.bike); const rx = -cfz, rz = cfx;
  const input = {
    mx: cfx * fx + rx * sx, mz: cfz * fx + rz * sx,
    throttle: fx, steer: sx,
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprint || botInput.sprint,
    jump: playing && !game.busy && (jumpPressed || touch.jump || botInput.jump),
    analog: IS_TOUCH && !!(touch.mx || touch.my),
  };
  jumpPressed = false; touch.jump = false; botInput.jump = false;
  if (Math.hypot(input.mx, input.mz) > 1) { const l = Math.hypot(input.mx, input.mz); input.mx /= l; input.mz /= l; }
  if (playing || game.state === 'cutscene') {
    // Bound movement steps without updating the whole campus multiple times per frame.
    const steps = Math.max(1, Math.ceil(dt * 45));
    for (let i = 0; i < steps; i++) {
      player.update(dt / steps, input);
      input.jump = false;
    }
    side?.update(dt, player, { inside: inside && !side.indoors, busy: game.busy && !player.seat });
    updateRose();
    coop.update(dt, player, inside ? curDoor?.key || 'inside' : 'campus', activeScene);
    if (!inside) { npcs.update(dt, player, camera); meeting?.update(dt); }
    else if (hall.update(dt, player.pos, player) === 'applause') {
      audio.applause(4);
      if (player.seat && !game.busy && !seatAnim) { player.char.play('SitClap', { fade: 0.35 }); seatAnim = { mode: 'clap', t: 0, seat: player.seat }; }
      if (side?.indoors && side.mode === 'seat' && !sideClap) { side.play('SitClap'); sideClap = 4.2; }
    }
    updateSeat(dt); updateChat(dt); updateTalk(dt);
    if (sideClap > 0 && (sideClap -= dt) <= 0) { sideClap = 0; if (side?.mode === 'seat') { side.play('SitIdle'); } }
    if (player.dancing && Math.hypot(input.mx, input.mz) > 0.1) stopDance();
  }
  // she glances where the camera looks (or at whatever a scene points her to), less so when running
  {
    const [lfx, lfz] = cam.forward(); const hp = player.pos;
    const eye = (player.seat ? player.seat.y + 1.15 : player.floor + 1.5);   // her eye level: indoors the floor can be metres up
    const attention = dialogueGaze(dt) || player.lookTarget;
    const tgt = attention || _look.set(hp.x + lfx * 12, eye + Math.max(-0.4, Math.min(0.3, -cam.pitch * 0.6)) * 4, hp.z + lfz * 12);
    player.look.update(dt, attention || (game.state === 'play' && !player.seat ? tgt : null), player.speed > 2.5 ? 0.25 : player.speed > 0.3 ? 0.6 : 0.9);
  }
  if (playing || game.state === 'cutscene') {
    if (player.seat) player.afterPose(dt);
    if (inside) hall.afterPose?.(dt, player);
  }
  cam.update(dt, player);
  if (!inside) {
    marks.update(t);
    world.sky.material.uniforms.time.value = t;
    world.followSun(player.pos); world.updateLamps(player.pos.x, player.pos.z);
    world.forest?.update(dt, t, camera.position, camera, world.lightDir);
    world.flora?.update(dt, camera.position);
    world.vehicles?.update(dt, camera.position);
    grass?.update(camera, player?.pos);
    effects?.update(dt, player?.pos);
  }
  if (playing && inside) {
    // prompts: leave at the doors, sit when a free seat is beside her
    let p = null;
    if (!game.busy && !player.seat) {
      const ld = hall.levelDoorAt?.(player.pos.x, player.pos.z);
      if (ld) p = 'seat:' + ld.label;
      else if (hall.level !== 'balcony' && Math.hypot(player.pos.x - hall.door.x, player.pos.z - hall.door.z) < 1.7) p = 'exit';
      else if (player.dancing) p = 'seat:stop dancing';
      else if (hall.actionAt?.(player.pos.x, player.pos.z)) p = 'seat:' + hall.actionAt(player.pos.x, player.pos.z).label;
      else if ((nearSeat = hall.nearestSeat(player.pos.x, player.pos.z))) p = 'seat:' + (nearSeat.label || 'sit down');
    }
    taskCheck();
    if (p !== hallNear) { hallNear = p; hud.prompt(p === 'exit' ? `<kbd>E</kbd> ${hall.exitLabel}` : p?.startsWith('seat') ? `<kbd>E</kbd> ${p.slice(5)}` : null); }
  }
  if (playing && !inside && trial.course) {
    trial.update(dt, player);
    if (!trial.course) startFree(false);
  }
  if (playing && !inside && !trial.course) {
    hud.area(player, dt);
    updateRoute(dt);
    // mission trigger
    const st = currentStop();
    if (st && !game.busy && !game.free) {
      const [x, z] = W(...st.at);
      if (!st.task && Math.hypot(player.pos.x - x, player.pos.z - z) < st.r) reachStop();
    }
    // indoor entrances and outdoor seats
    if (!game.busy && !player.bike && !player.seat) {
      nearBench = freeBench(player.pos.x, player.pos.z);
      const nd = nearDoor(); const d = nd ? 'door' : nearBench ? 'bench' : null;
      if (d !== hallNear || nd !== nearDoorAt) { nearDoorAt = nd; hallNear = d; if (d) game.replay = null; const k = `<kbd>E</kbd>`; hud.prompt(d === 'door' ? `${k} ${INTERIORS[nd.key].label}` : d === 'bench' ? `${k} ${nearBench.place ? 'sit down · ' + nearBench.place : 'sit down for a chai'}` : null); }
    } else if (player.seat) hallNear = null;
    // replay spots in free roam
    if (game.free && !game.busy && !hallNear && !player.seat) {
      let near = null;
      for (const b of hud.blips) if (Math.hypot(player.pos.x - b.x, player.pos.z - b.z) < (b.stop.r || 5)) near = b.stop;
      if (near !== game.replay) { game.replay = near; hud.prompt(near ? `<kbd>E</kbd> Watch: ${near.name}` : null); }
    }
    if (!game.busy && !player.bike) {
      let nb = null; for (const k of bikes) if (k.root.parent === scene && Math.hypot(k.root.position.x - player.pos.x, k.root.position.z - player.pos.z) < 1.8) nb = k;
      if (!nb) nb = world.vehicles?.takeCycle(player.pos.x, player.pos.z, 1.6, true) || null;   // a cycle parked in a stand
      if (nb !== nearBike) { nearBike = nb; if (!game.replay) hud.prompt(nb ? `<kbd>${IS_TOUCH ? 'E' : 'F'}</kbd> ride the cycle` : null); }
    }
    taskCheck();
  }
  if (playing) {
    if (!inside) hud.drawMinimap(player, cam.yaw);
    hud.navigation(player, cam.yaw, !inside && !game.busy && !player.seat);
    if (IS_TOUCH) hud.touchControls(!!player.bike, !!trial.course);
  }
  audio.update(dt, settings.night || inside, playing && player.bike ? Math.abs(player.speed) : 0);
  if (Q.has('fps')) document.title = `${fps.toFixed(0)} fps`;
  if (Q.has('shot') && t > (+Q.get('shot') || 3)) window.DONE = true;
}

// ---------------- test & debug API ----------------
// Used by tools/playtest.cjs (and handy in the console). Positions are campus [E, N] metres,
// bearings are compass degrees. hold(true) stops real time; advance() then steps the game at a
// fixed 60 Hz and renders once, so automated runs are repeatable even on a slow software GPU.
const VIEWS = {
  gate: [22, -318, 0], avenue: [55, -300.5, 75], avenueBack: [60, -300, 255], lc1: [-60, -262, 320],
  admin: [-40, -215, 220], bishu: [44, -258, 40], lc2: [10, 292, 180], lawn: [-20, -150, 0],
};
window.__XLRI__ = {
  coop(o) { if (o === false) coop.leave(); else if (o) coop.join(o); return coop.info(); },
  seed: SEED, views: Object.keys(VIEWS),
  // draw calls in view, grouped by the named object nearest the scene root (for budget hunting)
  calls(depth = 2) {
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), out = {};
    activeScene.traverseVisible((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine) || (o.frustumCulled && !(o.geometry.boundingSphere || o.geometry.computeBoundingSphere(), f.intersectsObject(o)))) return;
      let k = o; const path = [];
      while (k && k !== activeScene) { path.push(k.name || k.type); k = k.parent; }
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const key = path.reverse().slice(0, depth).join('/') + ' ' + (m?.name || '') + (m?.color ? ' #' + m.color.getHexString() : '') + (m?.map ? ' tex' : '');
      out[key] = (out[key] || 0) + (Array.isArray(o.material) ? o.material.length : 1);
    });
    return Object.entries(out).sort((a, b) => b[1] - a[1]);
  },
  state() {
    if (!player) return { state: game.state };
    const b = ((Math.PI - player.heading) * 180 / Math.PI + 360) % 360;
    return { state: game.state, chapter: game.chapter, stop: game.stop, free: game.free, busy: game.busy,
      at: [+player.pos.x.toFixed(2), +(-player.pos.z).toFixed(2)], bearing: +b.toFixed(1), anim: player.char.currentName,
      speed: +player.speed.toFixed(2), distance: +player.distance.toFixed(1), quality: settings.quality, fps: +fps.toFixed(1), t: +simT.toFixed(2) };
  },
  stats() { const i = renderer.info; return { resScale: +resScale.toFixed(2), stepMs: +cpu.step.toFixed(2), renderMs: +cpu.render.toFixed(2), calls: i.render.calls, tris: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0 }; },
  teleport(e, n, bearing = 0) { const [x, z] = W(e, n); player.place(x, z, bearing); cam.snapBehind(player); cam.update(0.016, player); side?.snap(player); },
  sidekick(on) { if (on === true) { progress.metAbhinav = true; side.spawn(player); } else if (on === false) side.remove(); const r = side?.c?.root; const w = r ? r.getWorldPosition(new THREE.Vector3()) : null; return { mode: side?.mode, anim: side?.anim, at: w ? [+w.x.toFixed(2), +(-w.z).toFixed(2)] : null, y: w ? +w.y.toFixed(2) : null, gap: w ? +Math.hypot(w.x - player.pos.x, w.z - player.pos.z).toFixed(2) : null, visible: !!r?.visible }; },
  celebrate() { effects.celebrate(player.pos); },
  fxDebug() { const f = effects; return [f.leaves, f.dust, f.confetti].map((s) => ({ p: s.particles.slice(0, 3).map((q) => [q.position.x, q.position.y, q.position.z, q.size?.x ?? q.size, q.color?.w].map((v) => +(+v).toFixed(2))), n: s.particleNum, rate: s.emissionOverTime?.value, pos: s.emitter.position.toArray().map(Math.round) })).concat({ n: f.steam.smoke.n, sources: f.steam.sources.length }); },
  view(name) { const v = VIEWS[name]; if (!v) throw new Error('no view ' + name); this.teleport(...v); return v; },
  camera(o = {}) { if (o.yaw != null) cam.yaw += o.yaw; if (o.pitch != null) cam.pitch = o.pitch; if (o.dist != null) cam.dist = cam.curDist = o.dist; cam.idle = -100; },
  input(o = {}) { Object.assign(botInput, o); },
  hold(on = true) { held = on; },
  advance(sec = 1, input, drawFrame = true) {
    if (input) Object.assign(botInput, input);
    const n = Math.max(1, Math.round(sec * 60));
    for (let i = 0; i < n; i++) step(1 / 60);
    if (drawFrame) render();
    return this.state();
  },
  night(on) { setNight(on); },
  chapter(i = 0, stop = 0) { return startChapter(i, { stop }); },
  meeting() { return meeting && { phase: meeting.phase, t: +meeting.t.toFixed(2), ik: +meeting.ik.toFixed(2), gap: +meeting.frame().toFixed(2), dbg: meeting.dbg }; },
  free() { startFree(); },
  hall(on = true, key = 'tata') { return on ? enterHall(doors.find((d) => d.key === key)) : leaveHall(); },
  doors() { return doors.map((d) => ({ key: d.key, at: [+d.x.toFixed(2), +(-d.z).toFixed(2)], out: d.out })); },
  hallState() { return { inside, level: hall?.level, place: seatPlace(), seatAnim: seatAnim?.mode || null, task: currentStop()?.task?.sit || null, seated: !!player.seat, near: hallNear, phase: hall?.phase, people: hall?.people.length, seats: hall?.seats.length, floor: +player.floor.toFixed(2), y: +player.y.toFixed(2) }; },
  hallTeleport(x, z, bearing = 0) { player.place(x, z, bearing); cam.snapBehind(player); cam.update(0.016, player); if (side?.indoors) side.snapBeside(player); },
  phone() { togglePhone(); return player.phoneOn; },
  roomMode(m) { return switchMode(m); },
  dance(on = true) { if (on) startDance(); else stopDance(); return !!player.dancing; },
  chat() { return chat ? { line: chat.lines[chat.i], i: chat.i, n: chat.lines.length } : null; },
  say(text) { sayToAbhinav(text); return !!abhinavHere(); },
  talkReply(text) { return talk.reply(text, { place: hud.areaName || '', night: false, part: 'morning' }); },
  hallApplause() { if (hall) hall.next = hall.t; },
  sit() { if (!inside) return false; const s = hall.nearestSeat(player.pos.x, player.pos.z, 3); if (s) sitDown(s); return !!s; },
  stand() { standUp(); },
  benches() { return benches.map((b) => ({ at: [+b.x.toFixed(2), +(-b.z).toFixed(2)], taken: b.taken })); },
  bike(on = true) { if (on && !player.bike) { let best = null, bd = 1e9; for (const k of bikes) { const d = k.root.position.distanceTo(player.pos); if (k.root.parent === scene && d < bd) { bd = d; best = k; } } if (best) { player.mount(best); cam.dist = 5.2; } } else if (!on && player.bike) { player.dismount(scene); cam.dist = 4.2; } return !!player.bike; },
  probe(e, n) { const [x, z] = W(e, n); return { inBuilding: world.inBuilding(x, z, 0.6), onRoad: world.onRoad(x, z) }; },
  bikes() { return bikes.map((k) => [+k.root.position.x.toFixed(1), +(-k.root.position.z).toFixed(1), world.inBuilding(k.root.position.x, k.root.position.z, 0)]); },
  // sample a clip on her: bone positions in her local frame (x right, y up, z forward), metres
  clipPose(name, n = 8) {
    const c = player.char, a = c.action(name); if (!a) return null; const d = a.getClip().duration, out = [];
    const bn = ['Hips', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'LeftLeg', 'Head'];
    const b = (k) => c.bones[k] || c.bones['mixamorig' + k]; const v = new THREE.Vector3();
    c.mixer.stopAllAction(); a.reset().play();
    for (let i = 0; i < n; i++) { c.mixer.setTime(d * i / n); c.root.updateMatrixWorld(true);
      out.push(Object.fromEntries(bn.map((k) => [k, c.root.worldToLocal(b(k).getWorldPosition(v)).toArray().map((x) => +x.toFixed(3))]))); }
    a.stop(); c.currentName = ''; c.play('Idle'); return { duration: d, frames: out };
  },
  save: () => JSON.parse(JSON.stringify(progress)),
  walkers() { // navmesh pedestrians: positions, and how many ended up inside a building footprint
    const w = npcs.peds.flatMap((p) => (p.crowd ? p.members.map((m) => m.c.root.position) : []));
    return { navmesh: !!npcs.crowd, count: w.length, inBuilding: w.filter((q) => world.inBuilding(q.x, q.z, 0)).length, at: w.map((q) => [+q.x.toFixed(1), +q.z.toFixed(1)]) };
  },
  collisionDump: () => world.col.dump(world.col.staticCount),
  objective() { const st = currentStop(); return st ? { name: st.name, at: st.at, r: st.r } : null; },
  bonesY() { // heights (m above her origin) of the hips, chest, neck and shoulders, and the active clips' weights
    const c = player.char, b = (n) => c.bones[n] || c.bones['mixamorig' + n] || c.bones['mixamorig:' + n], v = new THREE.Vector3(), r = player.root.position.y, o = {};
    for (const n of ['Hips', 'Spine2', 'Neck', 'Head', 'LeftArm', 'RightArm', 'LeftShoulder', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) { const k = b(n); if (k) o[n] = +(k.getWorldPosition(v).y - r).toFixed(3); }
    o.w = Object.fromEntries(Object.entries(c.actions).filter(([, a]) => a.getEffectiveWeight() > 0.01).map(([k, a]) => [k, +a.getEffectiveWeight().toFixed(2)]));
    return o;
  },
  feet() { // lowest ankle height above the ground (m): catches sinking or floating feet
    const c = player.char, b = (n) => c.bones[n] || c.bones['mixamorig' + n], v = new THREE.Vector3();
    c.root.updateMatrixWorld(true);
    return +Math.min(b('LeftFoot').getWorldPosition(v).y, b('RightFoot').getWorldPosition(v).y).toFixed(3);
  },
};

load().then(() => {
  game.state = 'title';
  show('loading', false);
  requestAnimationFrame(loop);
  // test hooks: ?play=1 starts chapter 1, ?free=1 free roam, ?at=E,N&b=bearing teleports
  if (Q.has('play')) { startChapter(+Q.get('play') - 1 || 0).then(() => teleport()); }
  else if (Q.has('free')) { startFree(); teleport(); }
  else toTitle();
  function teleport() {
    if (!Q.get('at')) return; const [e, n] = Q.get('at').split(',').map(Number); const [x, z] = W(e, n);
    player.place(x, z, +(Q.get('b') || 0)); cam.snapBehind(player); if (Q.get('yaw')) cam.yaw += +Q.get('yaw');
  }
}).catch((e) => { console.error(e); $('loadtext').textContent = 'Could not load: ' + e.message; });
void bearingToHeading;
