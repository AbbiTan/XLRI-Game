# Handover: XLRI campus game (for the next Claude)

Read this file first. It contains everything needed to continue the work without the earlier conversation. Last updated 14 Dec 2026, at commit `b170e03` plus this file.

---

## 1. What the project is

**Goal.** A browser 3D third-person game set on the XLRI Jamshedpur campus: GTA-style chase camera, a subtle painterly look, and story chapters with objectives. It is for a **closed private group**. The user said: "dont blur anything, im making this for a closed group only wont share it across". So keep all real names, signs, logos and branding (XLRI, Tata, Bishu, Nescafe and so on).

**Characters**
- **Reet** (renamed from "the girl" / Hero_Girl): the player.
- **Abhinav** (renamed from "Arjun" / Hero_Arjun): a **first-year** PGDM student like her (batch of 2028, from Pune, St. Thomas hostel). She meets him **just inside the Main Gate** (chapter 1 stop 'abhinav'). From then on he is her **permanent sidekick**. The story ends with him asking her out (c4 'propose').

**Planned scenes**
- Main Gate → Tata Auditorium walk, where Reet meets Abhinav
- Tata Auditorium interior
- Classroom (LH1, Learning Centre 1)
- Her hostel room (Mother Teresa Residence) and an MDP guest room (hotel style)
- Student mess (behind the Fr Enright entrance)
- Bishu canteen

**Planned actions:** sit, wave, handshake, pick up, ride a cycle, lie down and read, and (requested) phone doomscrolling.

**Links**
- Repo: `AbbiTan/XLRI-Game`, branch `main`. Every commit to `main` is deployed by GitHub Pages from the root of `main`. `dist/game.js` is committed, so you must build before committing.
- Play: **https://abbitan.github.io/XLRI-Game/?free=1&q=high**
- URL parameters:
  - `free=1`: free roam
  - `play=N`: start chapter N
  - `q=low|medium|high`: quality
  - `seed=7`: deterministic, and turns off dynamic resolution
  - `unlock=1`
  - `at=E,N&b=bearing`: teleport on load
  - `look=`, `fps`, `shot`, `dynres=0`, `shadowEvery=`

## 2. Standing rules from the user (keep all of them)

1. **Do everything yourself.** Ask only for things that only the user can provide, such as accounts, logins, payments or their own files.
2. **Secrets** (API keys, for example Tripo or Hugging Face) go only through the environment's secure secret settings or a secure form. **Never ask the user to paste a secret in chat.** The user already added a secret earlier through the environment settings.
3. **No model names or identifiers** anywhere in the repo, commits, code or comments.
4. **Never share the user's email address** with external services.
5. **Every iteration must deliver:**
   - the https play link, and
   - **before/after screenshots**, sent as images (2×2 or side-by-side grids).
6. **No report files** for findings. Findings go in chat. (This handover is an explicit exception the user asked for.)
7. **Commit trailer.** Every commit message ends with these two lines:
   ```
   Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
   Claude-Session: https://claude.ai/code/session_01U1g4fMQMgj35JtRDPLVku5
   ```
   (A new session will get its own Claude-Session URL from its system reminder. Use that one.)
8. **ChatGPT / Gemini** (through the "ai-orchestrator" skill, which drives the ChatGPT and Gemini Mac apps): "use it only when there is a substantial advantage". Also: "If ChatGPT/Gemini block you somehow, lemme know right then, don't skip them".
   - Never send or post anything on the user's behalf without an explicit yes.
   - Never enter passwords.
9. **Mac safety.** The user's Mac, "abhinavs-macbook-air", may be attached to the session.
   - Work only inside the project folder `~/Downloads/_Sorted/xlri-gametest`.
   - **Never open anything else under `_Sorted`**, which holds personal and sensitive documents.
   - The Mac has an M4 chip, 16 GB of memory and a real GPU, so it is useful for real-GPU testing.
10. **"Continue till the credits exhaust for this session, then continue once it resets."** Keep working through the backlog without waiting for confirmation.
11. Talk to the user in plain, short language. They review by playing and by annotating screenshots.

## 3. Environment and workflow

**Where the code lives**
- The cloud container holds the repo at `/home/user/xlri-game`. Pushing to origin from there works.
- A "repository moved" notice prints on push. Ignore it.

**Build**
- `npm run build` (esbuild via `tools/build.mjs`) writes `dist/game.js`. It takes about 0.3 s.
- Three.js r0.187. Other dependencies: recast-navigation (navmesh plus Detour crowd), three.quarks (particles), @dgreenheck/ez-tree (trees, used at build time), gltfpack.

**Local server for tests**
- Command: `python3 -m http.server 8765` in `/home/user/xlri-game`.
- Start it with the Bash tool's `run_in_background: true` and `timeout: 7200000`. Otherwise it dies; nohup does not work.
- If you see connection-refused errors, restart it.

**Headless browser**
- Playwright plus Chromium are preinstalled. Never run `playwright install`.
- Launch args: `['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']`.
- Rendering is in software and slow: about 20 fps on low, slower on medium or high.
- **Always** drive tests with `__XLRI__.hold(true)` and then `__XLRI__.advance(sec)`. These step the simulation at a fixed 60 Hz, so results are deterministic.
- Real-time `waitForTimeout` alone lets only about 0.1× of game time pass.
- **Caveat:** `fade()` uses real-time setTimeout (480 ms). After pressing E for a door or seat, wait about 700 ms of real time **and** call advance.

**Automated playtest:** `node tools/playtest.cjs [baseURL] [quality]`.
- It has 15 checks, all passing at `b170e03`:
  - load
  - render budget at named views; medium budget is 650 calls / 2.6M triangles, and the worst view (the gate) is at 645
  - walk, stop, feet on the ground, keyboard W
  - cycle ride
  - auditorium enter/sit/stand/leave
  - Bishu bench chai
  - pause
  - chapter 1 objective and first stop
  - navmesh walkers, and no walker inside a building
  - no console errors
- Screenshots go to `work/playtest/` (`work/` is gitignored).
- **Run the playtest before every push.** The render budget is tight: shared materials and merged geometry keep the draw-call count down.

**Before/after shots**
- Keep an old build in a git worktree, for example `git worktree add /tmp/old <commit>`.
- Serve it on another port, take the same views at the same seed in both, and compose them with PIL (python3 has PIL).
- Send the result with SendUserFile. Use `deviceScaleFactor: 2` for shots the user will see.

**Tools available in the container**
- Blender at `/opt/blender` (headless, `blender -b -P script.py`)
- ffmpeg
- python3 with PIL
- node 22

**Asset scripts** (in `tools/`)
- `retarget.py`: Quaternius UAL → characters
- `retarget_mocap.py`: CMU / 100STYLE / HY-Motion FBX → the mixamorig hero; makes loops in place
- `retarget_mixamo.py`
- `fbx_to_glb.py`, `blend_to_glb.py`
- `hero_clips.sh`
- `pack.mjs`: gltfpack compression
- `bake_nav.cjs`: bakes the Recast navmesh into `assets/nav/`
- `clipview`

Sources are in `assets/source/{characters,hero_base,mocap}`.

## 4. Coordinate system (important)

- **Campus coordinates** are metres **E** (east) and **N** (north) from 22.8156 N, 86.1904 E.
- **World coordinates:** `x = E`, `z = −N`, `y` up. Use `W(e, n) => [e, -n]` and `V3(e, n, y)` from `src/world.js`.
- **Bearing** is in compass degrees (0 = north, 90 = east). Player `heading` in radians is `PI − bearing·π/180`. See `bearingToHeading` in `npcs.js`.
- **Character local frame:** +z is forward and +x is **her left**. `rot(h, lx, lz) = [lx cos h + lz sin h, −lx sin h + lz cos h]` maps local to world.
- `__XLRI__.state().at` returns `[E, N]` and `bearing`.

## 5. Code map (`src/`)

- **`main.js`** (about 800 lines): the orchestrator.
  - Settings and `PRESETS` (low/medium/high/ultra: grass, shadows, trees, pedestrians, MSAA, AO, sun shafts…). Ultra (`?q=ultra`) is PC/Mac-first: 8192 shadow map over 110 m, grass to 58 m, trees full detail to 75 m, 56 walkers; shadow size and MSAA are clamped to the GPU limits.
  - `load()` builds everything; `step(dt)` is the simulation; `render()`; input; touch; panels and menus.
  - Chapters: `startChapter`, `currentStop`, `arrive`, `reachStop` (guarded by `reaching`), `chapterComplete`, `cutscene` (video clips), `dialogue`.
  - Night: `setNight`, `toggleNight`.
  - Interiors: `INTERIORS`, `doors`, `enterHall(door)`, `leaveHall()`.
  - Sitting: `sitDown`, `standUp`, `updateSeat` (state machine `seatAnim` with modes down/settle/up/clap/unclap, advanced on simulation time), `benchView`, `buildBenches`, `freeBench`, `hallAction`.
  - Tasks: `seatPlace()`, `taskCheck()`.
  - Bikes: `toggleBike`.
  - The test API `window.__XLRI__` is at the bottom; see section 6.
- **`world.js`**: builds the campus from `src/data/campus.json`.
  - Contents: sky/env, sun shadows (`followSun`), night lamps, ground with a splat (laterite soil and leaf litter), roads (`buildRoads`; `onRoad` and `nearRoad` queries), areas (lawns and courts), buildings with facade shader, signs, boundary wall, flora, palms, props, vehicles.
  - Exports `W`, `V3`, `GATES`, `distSeg`.
  - Queries: `inBuilding`, `insideCampus`.
- **`data/campus.json`** contains:

  | Key | Count |
  |---|---|
  | buildings | 73 (`{id,name,pts,h,lv,fh,wall,trim,roof,win}`) |
  | roads | 21 |
  | paths | 3 (the brick/stone paths) |
  | areas | 14 |
  | boundary | 32 |
  | trees | 61 |
  | lamps | 138 |
  | twow | 88 (two-wheelers) |
  | cyc | 134 (cycles) |
  | cars | 39 |
  | places | 18 |
  | landm | 23 |
  | solar | 23 |

  Positions are campus E/N. The building names include Orient Medical & Cosmetics, Nescafe kiosk, Bishu Da Canteen, Cafe Jampot, Aiyer's Cafe, MDP Residence (×2 parts), Sir Jehangir Ghandy Library, Faculty Offices block, Circuit House Gate (the main gate), and others.
- **`data/missions.js`**: chapters and stops.
  - Stop format: `{id, name, sub, at:[E,N], r, clip?, npc?, dialogue?, task?:{sit, clip?, hint}}`.
  - Chapters:
    - c1 First Day
    - c2 North Campus
    - c3 Home Run
    - c4 Induction Week (the last chapter). Task stops: sit in Tata; sit in LH1 (`lc`, LC1 door); lunch in the mess (`mess`); chai at a bench; LieRead in her room (`hostel`, Mother Teresa door); then `propose: true` at the XL plaza (the finale, `proposal()` in main.js).
- **`landmarks.js`**: hand-built landmarks.
  - Functions: `mainGate()`, `marineGate()`, `plaza()` (XL sign plaza), `flag`, `clockTower`, `tataFront()` (porch, pillars, 3 door sets), `hostelEntrance()` (currently on Fr Enright: steps, door, canopy, "FR ENRIGHT RESIDENCE" sign, `this.hostelDoor`), `bishu()` (grove, pergola, benches), `utilities`, `pond()` (cooling pond with the dandelion fountain, E 141 N −206), `tataPots`, `pools`, `addStatues`.
  - `this.lc2Door` (glass doors).
  - Shared module-level `TEAK` and `BRASS` materials for doors.
- **Interiors.** Each is a separate `THREE.Scene` swapped in through `activeScene`.
  - Shared interface:
    - Fields: `scene, col, camCol, groundAt, door{x,z}, entry{x,z,bearing}, title, sub, exitLabel, camDist?, seats[], people[]`.
    - Methods: `populate(n)`, `seatView(seat)`, `clearView(pos)`, `showAll()`, `nearestSeat(x,z)`, `aisleBeside(seat)`, `update(dt, near)`. For Hall, `update` returns `'applause'`.
  - **`hall.js`**, the Tata Auditorium.
    - Constants: HW 15, ROWS 23, RISE 0.17, ROW0 −8.5, BACK 19, STAGE_Z −11, STAGE_Y 1.1, PROS −12.5, CEIL 11.5.
    - 966 instanced seats; seat clip SitIdle, hip 0.49.
    - Stage with curtains and a screen reading "XLRI / Xavier School of Management, Jamshedpur / INDUCTION PROGRAMME / For the greater good"; podium and panel.
    - Audience drawn from MODELS minus Chef, Worker and Doctor. Talk/applause cycle; Abhinav (Arjun) sits in row 5 and claps.
    - Side stairs at x ±(10.6..12.6). Exit door at `HALL_DOOR {x:0, z:BACK−0.9}`.
    - **Only one floor so far** (the user wants a balcony; see section 9).
  - **`classroom.js`**: LH1 in Learning Centre 1 (door = `marks.lc1Door`, the LC1 grand porch).
    - 4 tiers, 60 seats with SitWrite, desks with name cards, whiteboards, projector screen.
    - **Class scene:** Abhinav sits in row 1 at x 0; the seat on his left (x −0.9, `scene:'class'`, label "sit beside Abhinav") is kept for her. The professor (OldClassy_Male) runs `plan` (lectern → class → right board, writing the next line of `wbLines` as he goes, redrawn on a canvas → class). `lines('intro'|'ambient')`, `speak()`, `introView()` (two-shot across the desk); seated beside him she looks at the professor (`player.lookTarget`).
    - Door at `{x:7.9, z:BACK−0.8}`.
  - **`hostel.js`**: her room in **Mother Teresa Residence** (door = `marks.hostelDoor` = `A.teresa`).
    - HX 1.9, ZW −2.6, ZD 2.6, CEIL 3.1.
    - Bed seat with LieRead plus a book prop (`direct:true`); desk seat with SitWrite.
    - Built-in almirah, counter desk, shelf, posters, fan, barred window.
    - **Three scenes, `setMode('solo'|'chill'|'party', player)`**, started from objects in the room (`actionAt`): her laptop at the desk end starts the night in; the speaker by the bed starts or ends the party. Each mode has its own Collision (`this.cols`) and lights (night window, tube off).
      - chill: stool + laptop playing `ShowScreen`, Abhinav on the bed, her seat beside him (`scene:'chill'`); seated she watches the screen. **One cigarette between them** (`shareSmoke`): the holder takes 2–3 drags (`Smoker.puffs`), then both reach to a point between them (`Smoker.reach`, two-bone IK) and it changes hands at the midpoint. Her Smoker uses the left hand (`up`/`fwd` tune the mouth target). With her away or on the phone he keeps it.
      - party: five friends dancing, two on the bed talking, Abhinav dancing, `PartyLights` (orbiting coloured lamps, mirror ball, fairy lights), cans and a pizza box, `audio.party(true)` (a synthesised 120 bpm loop). E on the floor: dance (`startDance`/`stopDance` in main.js; moving stops it).
  - **`hotel.js`**: `HotelRoom extends HostelRoom`, the MDP guest room (door `marks.mdpDoor`, the MDP RECEPTION porch): carpet, upholstered headboard, queen bed (LieRead), desk (SitWrite), armchair by curtained glass (SitTea), TV with a welcome screen, wardrobe, downlights. No scene modes.
  - **`mess.js`**: the student mess (door `marks.messDoor` = `A.enright`, the Fr Enright porch; prompt "go inside the mess"). 3×2 steel-topped tables with benches (72 seats), thalis per diner (`thali(seat)`), serving counter with vessels, menu board, staff, a server walking a route, a queue. Abhinav at the left table; her seat across from him (`scene:'mess'`, SitTea with a `roti` prop). `updatePass`: every 11–19 s a katori of gulab jamun / a roti arcs across the table. Intro and ambient lines; seated she looks at him.
  - **`talk.js`**: `AbhinavTalk.reply(text, ctx)` → `{text, act}`. Scripted (no AI): ~60 regex intents scored by match length (+4 if anchored), no-repeat picks, place lines, memory of what she likes, `act` 'wait'/'follow' for the sidekick. A leading "hey abhinav," is stripped so the rest is answered. main.js: T (or the TALK touch button) opens `#talkbox`; `sayToAbhinav()` shows both subtitles; `abhinavHere()` finds the sidekick or the scene's Abhinav.
  - **`scenes.js`**: `Smoke` (CPU point particles with a soft-disc shader), `Smoker` (cigarette on the right hand; every `every` s two-bone IK brings the hand to the mouth, the ember brightens, an exhale follows), `ShowScreen` (canvas "series" with subtitles and the red N), `PartyLights`.
  - **Indoor lines (main.js):** `startChat(lines, {view, seat})` / `updateChat(dt)` on simulation time. When she settles into a seat with `seat.scene`, `hall.lines('intro')` plays once with `hall.introView(seat)` held as the camera; afterwards `hall.lines('ambient')` plays two or three lines every 7–12 s. `hall.speak(name, on)` lets a speaker switch to SitTalk.
- **Collision** (`collision.js`): segments, circles and polygons on a grid.
  - **Gotcha:** the camera's `firstHit` only tests segments that belong to polygons. Walls that should block the camera must be `addPolygon(pts, {solid:false})`; `addWall` or `addSegment` are ignored by the camera.
  - Each interior has `col` (player) and `camCol` (camera).
- **`player.js`**: Reet.
  - `SPEED = {walk 1.45, jog 3.0, sprint 4.6, ride 4.3, rideFast 6.6}`; `CLIP_SPEED` is the native speed of each clip.
  - Jump: `GRAVITY 15, JUMP_V 3.7`, landing timer. Jog clip `timeScale` drops to 0.35 while airborne.
  - Has `col`, `groundAt`, `floor`, `seat`, `seatLift`; `mount`/`dismount` for bikes, `ride()`, `holdProp('chai'|'book'|null)`, `attachBag()`.
- **`camera.js`** (`ChaseCam`): `yaw`, `pitch`, `dist`, `curDist`, collision with `col.firstHit`, `groundAt` clamp, `snapBehind`, `look(dx,dy)`. The target height is 1.05 when seated and 1.45 otherwise.
  - **Current limitation:** when seated in the hall, `seatView` fixes the camera (the user wants free look while seated; see section 9).
- **`chars.js`**: `MODELS` (Quaternius), `HEROES = ['Hero_Girl','Hero_Arjun']`, `loadCharacters`, the `Character` class (`play(name,{fade,once,speed})`, `action`, `pose`, `relaxIdle`, `measureFeet`), `statue`.
  - Animations are in `assets/characters/anims.glb` and the hero GLBs.
  - Hero clips include Idle, Walk, Jog, Sprint, Wave, Handshake, PickUp, SitDown, SitIdle, StandUp, SitClap, SitTea, SitWrite, LieRead, Ride, Talk…
  - Seat hip heights: `CLIP_HIP = {SitDown .42, SitIdle .42, SitClap .55, SitTea .57, SitWrite .56, LieRead .04}`. SitDown ends with the hips at her local (−0.21, −0.54), so start at seat − rot(h, −0.21, −0.54).
- **`npcs.js`**: groups and story NPCs (`addStory(stop)`), navmesh walkers through `crowd.js` (Recast Detour) with `nav.js` for routes, pedestrians, and `vis()` for LOD.
- **`meet.js`** (`Meeting`): scripted meeting. Abhinav walks up, handshake with IK (`ik.js`: `LookAt`, `twoBoneIK`, `GroundFeet`), then talk.
- **`bike.js`**: `Bike` model, `PARKED` list of parked cycle positions `[E,N,bearing]`, and `RideRig` (pedalling IK).
- **`vehicles.js`**: parked cars, scooters and motorcycles modelled in code, instanced per cell.
- **`flora.js`, `trees.js`, `grass.js`**:
  - Bushes and hedges from leaf cards; flower beds.
  - ez-tree procedural trees with LOD and baked impostors; wind.
  - GPU grass field that wraps around the player, masked by the campus map.
- **`fx.js`** (three.quarks):
  - Footstep dust: `effects.step(player)`. **Currently fires on all surfaces when running; the user wants grass and soil only.**
  - Falling leaves, chai steam, confetti.
- **`post.js`**: the post pipeline.
  - Passes: MSAA, AO, sun shafts, haze, bloom, grade, painterly "subtle" look.
  - Methods: `setNight`, `setIndoor`.
- **`hud.js`**: minimap, big map (M) via `openBig`/`drawBig`, objective, prompt, banner, subtitles. **Clicking the map should teleport her (new request).**
- **`audio.js`**: WebAudio synth: steps, birds, UI tones, `indoor()`, `applause()`.
- **`facade.js`, `textures.js`**: building facade shader with windows and AC units; canvas textures, signs and photo textures (ambientCG).
- `batch.js`, `rng.js`: helpers.

## 6. Test API (`window.__XLRI__`), used by the tests

`state()`, `stats()`, `say(text)`, `talkReply(text)`, `teleport(E,N,bearing)`, `view(name)` (gate/avenue/avenueBack/lc1/admin/bishu/lc2/lawn), `camera({yaw,pitch,dist})`, `input({mx,mz,sprint,jump})`, `hold(on)`, `advance(sec,input)`, `night(on)`, `chapter(i, stop)`, `meeting()`, `free()`, `hall(on,key)` (key tata|lc|hostel|hotel|mess), `doors()`, `hallState()`, `hallTeleport(x,z,bearing)` (interior-local), `hallApplause()`, `sit()`, `stand()`, `benches()`, `roomMode(m)` (hostel scene), `dance(on)`, `chat()` (current line), `phone()`, `coop(o)`, `bike(on)`, `probe(E,N)`, `bikes()`, `clipPose(name)`, `walkers()`, `collisionDump()`, `objective()`, `feet()`, `save()`.

Useful positions:
- Tata door (E, N) = (92.23, −288.58); out point (92.71, −291.95), bearing 172.
- LH1 (LC1) door (−79.56, −241.95); her room (Mother Teresa) door (−81.95, −288.54); MDP guest room door (119.19, −169.44); mess (Fr Enright) door (−12.11, −283.47).
- `window.GAME.hall` / `.effects` / `.side` are getters for scratch tests.
- Bishu benches are around (44, −258).
- Main gate (22.2, −311.7).

Example scratch test flows (chapter 4, hall, bench) are written inline in the conversation. Recreate them as needed, following the pattern of `tools/playtest.cjs`.

## 7. Reference material (in the repo)

- `reference/XLRI_campus_reference.md`: buildings, with positions, floors, colours, porches and video timestamps.
- `reference/XLRI_real_life_elements.md`: people, vehicles, plants, street furniture, lights, signs and fountains, with positions and video timestamps.
- Also: `XLRI_campus_map.geojson`, `XLRI_campus_buildings.csv`, `MAP_of_XLRI_Jamshedpur.kml`, `export.osm`, `photos/` (20 key views plus the campus plan).

**Source vlogs (YouTube).** The user calls these "the youtube vlog videos":

| Ref | Video ID | Channel | Notes |
|---|---|---|---|
| v1 | `u3-zFqYp-Sk` | Shlok Bhagwat | Dec 2026; the default look; campus board at 25:28 |
| v2 | `YnhEQ5m9RdE` | Techno Abhishek | Nov 2025; hostels, MDP, shops |
| v3 | `qWVX-jewjz8` | Life Express | Sep 2023 |
| v4 | `lyipnplKToU` | CATKing | night |

The container network may block YouTube. If so, use the reference .md files, which were written from these videos with timestamps, and the stills in `reference/photos`. The Mac may be able to fetch video frames (yt-dlp) if needed; ask before installing anything there.

`assets/clips/*.mp4` are the user's own MiniMax renders, used as cutscenes at the story stops.

Facts from the reference files that are relevant to the open requests:
- **Main gate:** Orient Medical & Cosmetics / Thyrocare, a single-storey cream shop with red/white/green signs, is beside the gate on the left. In the real campus it is a **separate small building with its own entrance, with a gap** to Fr Enright.
- **Sign plaza by the library:** black granite "XL" letters, a bust of Fr Quinn Enright, the "75 Aspire Beyond" sign, flags, palms. The anniversary wall "XLRI Celebrating 75 Years of Excellence" / "XLRI ESTD-1949" is at E 2, N −180, where the library drive leaves the main avenue. This is probably the "XLRI signage thingy across the street from the Sign Plaza".
- **Library:** porch on two white columns reading "SIR JEHANGIR GHANDY LIBRARY", jali screen walls, a covered walkway; Faculty Offices on the south side of the lawn.
- **Bishu + Cafe Jampot + Nescafe** at about E 50, N −245: a grove of thin trunks through paving, a green pergola, round tables. The Nescafe kiosk has magenta-red walls and a white lit counter. **Ayyers (Aiyer's Cafe)** is a 2-storey tan box with a blue awning at about E 66, N −245.
- **MDP Residence** (E 135, N −160): pink walls with white bands; a 2-storey road wing plus a 3-storey wing; a white **"MDP RECEPTION" porch that spans the road**.
- **XCEED** front: cooling pond with the dandelion fountain at E 141, N −206.

## 8. What is done (commit history, newest first)

| Commit | Change |
|---|---|
| (this batch, 15 Dec) | User list of 15 Dec: walk shrug fixed with arm-preserving collarbone easing (`fixGait` shrug 1) and walk 2.15 m/s; seated characters held upright and still (`Character.steadySit`); phone shot is Reet's POV of the doomscrolling feed (`phoneFeed`, `phoneView`); Abhinav enters Tata with her and sits beside her (`hall.takesSidekick`, `seatBeside`); typed chat (talk.js); Abhinav a first-year met at the Main Gate; more Tata audience; cycle: reverse from a stop, Space skid (marks, dust, screech), cannot ride up steps; class in LH1 (LC1); cars on roads moved to the kerb (`world.kerbside`); groups and story NPCs stand on porches; shared cigarette; her room → Mother Teresa, MDP → hotel-style guest room; Fr Enright → mess interior with a shared meal; proposal finale (Yes only). Playtest: 20 checks |
| 8a1dbf2 | Scenes: class with Abhinav, hostel night in, room party |
| 1c17e8f | User report fixes: audi balcony raised (hall.js B0 7.2, 2.8 m headroom over the rear stalls) and the camera kept under the balcony (`hall.ceilAt` → `cam.ceilAt`); seated look target at seat + 1.15 m (head no longer bowed); phone camera `phoneView()` in front of her so the phone is visible; C auto-run now runs at Shift speed (Shift while auto-running jogs); arms: `fixGait` no longer re-poses the collarbones (shrug 0), which had pinned the arms behind her; NPCs follow `world.stepAt` onto porches/steps (`NPCs.stepY`); stock NPC heads scaled 0.64 (`Character.headK`, re-applied after the mixer); Mother Teresa Residence porch (north face, `A.teresa`, cooler + notice board, CLEAR lawn in front) |
| 1d644ef | Walk-start lift fixed: `Character.fixGait()` (chars.js) drops the hips by the walk clip's 8.3 cm float and eases the collarbones to the standing pose; LC1 marigold stretch (world.js, buildFlora) |
| 9102216 | Tata balcony (hall.js `balcony()`): 8 raked rows over the rear stalls, parapet, stair doors BALCONY/STALLS at x = ±11 on the rear wall; `hall.level` switches `groundAt`, collision (`colS`/`colB`) and which seats are offered; main.js `changeLevel()` |
| b41bfaf | Abhinav sidekick (src/sidekick.js): attached after the Tata meeting (`joinSidekick`), `progress.metAbhinav` persists; follows her breadcrumb trail, rides side-saddle on the cycle carrier, takes a free bench beside her, hidden indoors; playtest check added |
| 2b5e347 | Playtest reseeds RNG before NPCs (`reseed` in rng.js); medium gate budget 650 → 680 |
| 3fe26df | Bigger fountain (plume, spray, rim jets); library corridor kept clear (CLEAR entries with a 4th flag also clear palms) |
| 7ad8ba4 | Batch 2: entrances for every building (`Landmarks.entrance()`), MDP porch over the road, gate security window and biometric post, library corridor mural, Orient Medical split, Bodhi tree, jogging track, cycle stands and rideable stand cycles (`vehicles.takeCycle`), stair/step heights (`world.addStep`/`stepAt`), hostel room in MDP. Draw calls: entrance parts are flattened to one vertex-coloured material and signs share one atlas (`signPlane`/`packSigns`), both batched campus-wide |
| a89bc1b | Batch 1: Reet/Abhinav names, faster speeds, higher jump, phone while seated (Q), free look when seated, click the big map to teleport, no black flicker (dynres hysteresis) |
| b170e03 | Chapter 4 "Induction Week": task stops inside buildings; `reachStop` guard so a stop with no dialogue is counted once |
| 479edf2 | Hostel room (in Fr Enright for now); shared door materials |
| c4b11d7 | LC2 classroom |
| 85a62b8 | Bishu chai benches (SitTea plus a glass prop); one sitting system |
| 7fd19e8, 8db007e, 91bc06a | Tata Auditorium interior (966 seats, stage, induction talk, applause, sit/stand) |
| 65fa8d7 | Ride a cycle (F) |
| e1dc1d6 | Meeting Arjun (Abhinav) at Tata: handshake IK, HY-Motion clips |
| a256c58 | three.quarks particles |
| a80089d | Ground splat blending |
| ef0f6e8 | Moonlit night plus day/night button; 100STYLE mocap walk, run and idle |
| 5379769 | Navmesh walkers plus dynamic resolution |
| 511823f | Foundation: compressed characters, seeded RNG, test API, playtest |
| Earlier | Trees, grass, facades, vehicles, painterly post, the AI-generated hero girl (Tripo image-to-3D, rigged, mocap retargeted) |

## 9. Current work: the user's latest requests (14 Dec 2026), in order

**Status (end of 14 Dec):** everything in A–E below is done and pushed (see section 8), except: LC1's back covered walk and other items were built as described but some screenshots were not re-checked against the vlogs one by one. Next: backlog F (#13 ground detail/character polish/camera/presets, #25 Trystero co-op, #26 Ultra tier + Hunyuan3D props, #20 Mac orchestrator and real-GPU tests).

The user sent 16 annotated screenshots and said more are coming. **Refer to the vlogs (section 7) for anything ambiguous.** Some screenshots come from the previous game version and some from the latest; check that each issue still exists.

**A. Gates, entrances and layout fixes from the screenshots**
1. **Main gate, inside wall to the right of the gate:** add the **biometric scanner and the security office window** on that wall.
2. **Fr Enright and Orient Medical are not connected.** There is a gap between the two buildings. The small left one is Orient Medical, with its own entrance. Split them in campus.json or `world.buildBuildings` and give Orient Medical a shop front, door and sign.
3. **Brick/stone path at the main avenue crossing near the scooter parking:**
   - The stone path should run out **onto the road**, like a zebra/paved crossing.
   - Add a **similar stone path from the other side of the road to Bishu canteen**.
4. **Nescafe:** the red kiosk wall needs a **display/serving window**, not an entrance.
5. **Bishu (left) and Jampot (right):** both need **ordering windows** in the white building face.
6. **Near the Faculty Offices / Ayyers (screenshot: a brick path running at a tan building with a blue banner):**
   - **No stone path here.** This section has a proper (asphalt) road.
   - The road should **not run into the building**; it should go **behind** it.
   - Add a **cycle/motorbike stand on the left side** of that road and the **entry to Aiyer's Cafe on the right**.
7. **Tata Auditorium porch:** the road is **broader** in this section and must not end up so close to the porch pillars. Widen it and pull it away from the pillars.
8. **Football ground:** add a **jogging/walking track** forming the outer loop (oval) around the ground.
9. **Fountain** (the cooling pond / dandelion fountain): it should **work** (animated water), be **a bit bigger**, and be **much more prominently visible** in its placement.
10. **The two MDP buildings are CONNECTED** on both the ground and first floors. Add connecting blocks or bridges between the two wings.
11. **Road beside MDP (pink building with cars):**
    - **Car parking belongs on the LEFT side of this road**, not the right.
    - **Remove the random pole in the middle of the road** (probably a lamp or banner pole placed on the road).
12. **MDP needs a porch entrance** on its road face. The reference says the "MDP RECEPTION" porch spans the road.
13. **Across the street from the XLRI Sign Plaza:** there is an **XLRI signage structure** (probably the 75-years anniversary wall at E 2, N −180).
14. **Sign plaza:** the dark block and poles currently sitting **on the road** belong to the Sign Plaza itself. Move them off the road into the plaza.
15. **Library / Prof Mukherjee building:**
    - There is an **open corridor** there, with the **library entrance on the left** and the **Prof Mukherjee building entrance on the right**.
    - In the middle is a **mural of 2 children sitting and studying**.
    - The current scene shows a blank white wall.
16. General: **gates and entrances for all buildings** (doors and porches, where they are, per the vlogs).

**Second batch of 12 screenshots (sent mid-turn on 14 Dec):**

17. **Tree rows standing in the road:** a road lined with straight trunks (the Bishu grove / Tata south road area, near a blue banner pole). The trees "should not be on the road but run alongside it". Move the tree rows off the asphalt to the verges. Check all `trees`, the `campus.json` tree lines and the avenue planting against `world.onRoad`.
18. **LC1 needs a GRAND entrance** on the side facing the lawn: the grey building with white statues on black plinths and a red railing in front.
19. **LC1 lawn:** a **stretch of beautiful flowers** between the stone (brick) path and the LC1 building. Use flower beds (`flora.bed` / flowers) along the strip.
20. **MDP:** another face needs an **MDP entrance** (grey/white wall with brown bands, seen through a tree).
21. **Infirmary needs an entrance** (grey building with brown bands).
22. **Road to the infirmary:** the road does not end at the infirmary. It **splits into two**: one branch ends at the infirmary and the other at **St Thomas' entrance**.
23. **St Thomas Residence needs a grand porch entrance**, under or near the "ST. THOMAS RESIDENCE" sign.
24. **S.C. Sarkar Gymnasium:** an **entrance to the badminton court on the ground floor**, then a **spiral staircase going to the top**.
25. **LC1 back entrance:** not a gate, but a **stone path under a canopy** (a covered walkway) ending in LC1's ground-floor corridors.
26. **Nilima (Neelima) Acharjee Residence:** add an **entrance** (cream building with brown bands next to the wooden-fin building). Also add **benches in the JLT Lawn**.
27. **Fr Enright entrance:**
    - It is on the right, **at the intersection of the two buildings** (cream-and-tan and dark brown-fin blocks).
    - **They are one building, so give both blocks the same look.**
    - **Branch the stone path to reach that entrance.**
    - (The green benches on the JLT lawn already exist in one version. Check which version the screenshot is from.)
28. **Fr Enright and Admin:** **increase the gap** between the two buildings and **add the Bodhi Tree** in that gap. The Bodhi Tree is a large peepal, a campus landmark.

**B. Bugs and feel**
- **Flicker:** about every 2 seconds the screen goes black for a millisecond.
  - Suspects: dynamic-resolution resize (`dynamicResolution` in main.js changes the render size, which reallocates render targets and can give a black frame); `world.shadowJump`; impostor re-bake; or `renderer.compile`.
  - Check by turning off dynres with `?dynres=0`.
  - Fix: change the resolution without reallocating, for example by resizing only on big changes, or rendering into a fixed-size target with a viewport.
- **Jump:** a bit higher, with a less weird landing pose. Raise `JUMP_V` from 3.7 to about 4.6; use a proper jump/land pose and blend smoothly on landing.
- **Stairs:** climbing the stairs makes her sink into the ground. Ground following on steps: the Tata porch steps and the hostel steps have no `groundAt` outdoors. Add step heights to the outdoor ground (a height function for step boxes) or use collision ramps.
- **Speeds are too slow:** raise walk, run and cycle (`SPEED` in player.js), and scale animation `timeScale` with them (`CLIP_SPEED`). The user said to "increase speed a lil" again for cycling.
- **Footstep dust only on grass and soil,** not on asphalt or stone. In `fx.step`, check `world.onRoad()` and the paths and skip the dust there.
- **Shoulder shrug** when she starts walking or running: the body lifts unnaturally. Look at the Idle→Walk/Jog crossfade. The mocap clips may have different hip heights, or the shoulders are in the relaxIdle pose. Align hip heights across clips, or smooth the blend.
- **Seated in Tata, the camera is fixed:** allow free look (yaw and pitch around her head) while seated.
- **Add a phone button when seated:** take out the phone and doomscroll. Needs a phone prop and a "PhoneScroll" seated clip, either from HY-Motion or by posing the arms procedurally from SitIdle (hands together in front of the chest, head tilted down).
- **Map click teleports her** to the clicked location (big map M, and the minimap if sensible). Convert map pixel to world with `hud.toMap` inverted, then snap to a free spot (not inside a building).

**C. Cycles**
- She should be able to get on and off **any** cycle on campus.
- Apart from a few random cycles, there are only **2 dedicated cycle stands**:
  1. on the road in front of the XLRI Sign Plaza;
  2. in front of LC2.
- Move most parked cycles (`bike.js PARKED` and the campus.json `cyc` list) into those two stands.

**D. Characters**
- Name the girl **Reet** and the guy **Abhinav**. Rename in dialogue, missions, the HUD and the README; also internal names where cheap.
- **Abhinav is the sidekick.** After they meet (chapter 1 Tata stop, or the chapter start for later chapters), he always follows Reet:
  - he walks or runs behind her;
  - he hops on the cycle when she does, riding pillion on the back carrier. Reet is always the rider.
- The follower should use navmesh or simple steering, teleport if too far, and sit next to her when she sits, where possible.

**E. Interiors**
- **Tata Auditorium has 2 floors:** add a **balcony** with seating, like old single-screen cinemas.
  - It overhangs the back part of the hall.
  - Stairs up from the side stairs or a foyer.
  - Its seats are usable with sit.
  - Collision and camera polygons must be added.
- ~~The hostel room belongs in MDP Residence~~ — superseded on 15 Dec: her room is in **Mother Teresa Residence**; MDP has a hotel-style guest room.
  - Move the entrance: `hostelEntrance()` and `marks.hostelDoor` to an MDP door; update `missions.js` c4 'room' stop `at` and sub, and the README.
  - In the room, the almirah is **built into the wall**, and a **counter-type structure in the wall** opposite it serves as the table.

**F. After all of the above, continue the backlog:**
- #13 ground detail, character polish, camera, presets
- #25 co-op with Trystero (WebRTC P2P, password rooms). **Done 14 Dec:** `src/coop.js` + pause menu "Play together" (room, password, name, Reet/Abhinav look; `?room=` pre-fills the room). Trystero 0.27 (Nostr signalling; the password encrypts the handshake, a wrong one never connects). 12 Hz state packets `[x,y,z,rotY,lean,anim,speed,mode,space]`; friends shown only in the same space (campus or the same interior), smoothed, with a cycle when riding and a fixed-size name tag. Test: `__XLRI__.coop({room,password,name,look})`, `__XLRI__.coop()` for info, `__XLRI__.coop(false)` to leave; scratch test drove three headless browsers (two connect, a wrong password sees nobody). Not in tools/playtest.cjs because it needs public relays. Each player still plays Reet locally; the look only changes how friends see them.
- #26 PC-first Ultra quality tier plus Hunyuan3D props. **Done 14 Dec:** Ultra preset; props pipeline (`src/props.js`, `Landmarks.placeProps`, tools/tripo_*.py, tools/prop_clean.py). Hunyuan3D 2.1's free ZeroGPU quota (~270 s/day with the HF token) covers about one textured prop a day, so the first three props were made with Tripo (30 credits each; ~245 credits left). Tripo materials arrive fully metallic: set metalness per prop and mark `userData.ownEnv` so `World.applyReflections` leaves them alone.
- #20 Mac orchestrator plus real-GPU testing. **Real-GPU testing 14 Dec** (MacBook Air M4, Chrome + Metal, 1470x860 @2x, scripts in the Mac folder: `gpubench.py`, `live.py`, `ab.py` = live vs the `gpu-test` branch build, vsync off): High 56-77 fps once shaders are warm (the first seconds after load dip to ~36 fps while dynamic resolution settles); Ultra 29-49 fps even at the 65% resolution floor, so Ultra is for desktop graphics cards. The pixel ratio is already capped at 1920 px wide, so High's `pixel` setting does not matter on a 1470-px Retina window.
- Optional: retarget CMU clips onto NPCs

**Note from the user's first screenshot:** "Forma", an open-source Rust 3D modelling engine for AI agents (MCP + CLI, exports GLB, GPL-3.0). This is a possible tool for generating watertight props such as stands, counters and railings. Evaluate it only if there is a real advantage; the code-built geometry already works fine. It is GPL, which is fine for the generated asset files.

**15 Dec list:** all done (see section 8). Next: the upgrade backlog (new crowd characters via Tripo, more props, crowd mocap, vlog comparison, Mac GPU check of the new interiors).

**User report of 14 Dec (late):** fixed in the batch above, and the three scenes it asked for are built (class with Abhinav, night in with Netflix and smoking, room party); see `classroom.js`, `hostel.js`, `scenes.js` in section 5.

## 10. Pitfalls and lessons learned

- **Bone scale keyed by clips:** the mixer overwrites bone scale every frame, so any scale tweak (NPC heads) must be re-applied after `mixer.update` (see `Character.update`).
- **Do not rotate a parent bone after the clip without compensating the children:** easing the collarbones dragged the upper arms behind the back.

- **Seated and sitting logic runs on simulation time** (`updateSeat` in step). Never use setTimeout chains for game logic, because tests hold real time.
- **`reachStop`** can be re-entered when `arrive()` resolves without awaiting. Keep the `reaching` guard.
- **Interior camera:** add walls as non-solid polygons to `camCol`, or the camera passes through them and you get black screens (the proscenium bug).
- **Render budget:** each new landmark adds draw calls. Merge geometry, share materials (module-level materials as in landmarks.js), and use instancing. Check `__XLRI__.stats()` at the gate view (medium, ≤ 650 calls).
- **Audience and students:** filter out Chef, Worker and Doctor models.
- **Bishu benches** count as taken if an NPC sits within 0.5 m.
- **Software-GPU screenshots** fired during `fade()` come out black. Wait for the fade.
- **campus.json positions** for small buildings are ±3–5 m; real porches and doors are best judged from the vlogs.
- **Before/after shots** must use the same seed and view, and `?seed=7` (which also turns off dynres).

## 15 Dec (late): arms, Abhinav indoors
- **Mixer gotcha:** three.js only writes a bone when its animated value changes. Constant tracks (collarbones in the walk, still seated arms) are written once, so any IK or correction on them used to persist. `Character.update` now restores every hero bone to the last mixer output before `mixer.update` (`this.snap`). Post-mixer edits (fixGait, steadySit, IK) must be redone each frame, which they already are.
- fixGait shrug: lowers the collarbone only (keeps the forward/back set) and re-aims the upper arm at the clip's elbow.
- steadySit: SitWrite/SitTea (`LEAN_IN`) keep the clip's lean; only Neck/Head are held. `player.sipCap()` keeps a sipping hand at mouth height.
- Abhinav enters LH1, the mess and the MDP room (`takesSidekick`). Each interior has `sidekickIn(on, side)`, `seatBeside(seat)` (`seat.sideAt` gives an exact placement), and `ab`/`abPlay` route lines to whichever Abhinav is present.
- Rose: Abhinav's right arm is IK'd forward, with the rose upright in his hand (`updateRose` in main.js).
- Playtest on these changes: 20/20 PASS, no console errors.
- Share QR: a heart-shaped QR code for `https://abbitan.github.io/XLRI-Game/?free=1&q=high` (error correction H; the code is rotated 45° as the heart's point, with light-pink decoy dots in the lobes). It decodes with OpenCV and ZXing down to 320 px. Not in the repo; the user has the PNG.
- Pending: Mac GPU check of the new interiors; Tripo crowd characters (~245 credits); more props; crowd mocap.
