# XLRI Jamshedpur: real-life elements for the 3D scene

People, vehicles, plants, street furniture, lighting and animals seen in the four campus vlogs. Companion to `XLRI_campus_reference.md`, which covers the buildings.

## 0. How to read this file

**Positions.** Metres east (E) and north (N) of 22.8156 N, 86.1904 E. `lon = 86.1904 + E/102610`, `lat = 22.8156 + N/110743`.
Building names and road names are the ones in `XLRI_campus_map.geojson` / `XLRI_campus_buildings.csv`. `XLRI_campus_final.geojson` was not available when this was written, so check that its ids and origin match before placing anything.

**Tags.** One tag per row, for the main claim. Anything weaker inside the row is marked separately.

| Tag | Meaning |
|---|---|
| SEEN | Visible in the video at that time |
| HEARD | Said by the people in the video, not shown |
| AERIAL | Measured on Esri World Imagery (Vantor, 8 Mar 2022), about ±3 m. Older than v1 and v2 |
| INFERRED | My reading or estimate. Safe to change |

**Positions are softer than sightings.** SEEN means the thing is real. Unless a row says AERIAL, its E/N comes from matching the view to the map: allow ±5 m near buildings and ±10 m elsewhere.

**Counts** are what one frame shows, so they are minimums. "~" means counted roughly.

**Videos.** Times are `minutes:seconds`.

| Ref | Season and light | Use it for |
|---|---|---|
| v1 (Dec 2026) | Dry, hazy, late afternoon to dusk. The gate screen reads 4:14 PM at 1:12 | **Default look.** Evening life, flowers, flags, dusk lighting |
| v2 (uploaded Nov 2025) | Early morning, overcast, wet roads, very green | Empty campus, wet ground, cycles |
| v3 (uploaded Sep 2023) | Monsoon daytime | Roofs from above, eateries, older signs |
| v4 (uploaded Jul 2023) | Night. Hoodies and winter flowers suggest a cool month (INFERRED) | Night lighting |

Scenes inside v1 are not in clock order: the eateries at 7:54 are darker than the football ground at 10:51.

**People.** Use generic figures. Do not copy faces, names, jersey names or number plates from the videos.

---

## 1. People and activity

### 1.1 Walking and riding routes

| Route (road names from the map) | Where | What was seen | Time | Tag |
|---|---|---|---|---|
| Main avenue | E 20→5, N −310→−150 | 1 to 4 people walking in the road, in pairs | v1 1:17, 1:21 | SEEN |
| Corridor through Admin, eateries to LC1 | E −28, N −230 | 1 walking, 2 chatting at the far door. Described as the shortcut | v1 3:29–3:55 | SEEN |
| LC1–Admin path and garden | E −65, N −215→−290 | Pair standing in the garden; group of 3 on the pavers | v1 4:18, 4:24 | SEEN |
| LC1 steps and entrance | E −90, N −241 | 3 people going in; 2 in the doorway | v1 4:44, 5:06 | SEEN |
| Tata south road | E 50→120, N −295 | A regular evening walk, "around 6 or 8 pm", for 10,000 steps | v1 8:59 | HEARD |
| Path from the main avenue to Tata, between Faculty Offices and the eateries grove | E 20→65, N −225 (INFERRED) | 1 person walking the paved path beside the grove; steel hoop barrier at the avenue end | v2 24:18; v3 2:06 | SEEN |
| West link road | N −110→50 | Pairs walking; 1 cyclist in white; 1 motorcyclist stopped beside a person | v1 13:24–13:45 | SEEN |
| West avenue (faculty towers) | E 18, N 40→185 | 4–5 people in view, in twos, walking in the road; 1 cyclist in red | v1 14:18, 16:21–16:40 | SEEN |
| LC2 side of Xavier's Park | E 38, N 190→285 | 2 walking together near the parked cars | v1 17:50, 18:14 | SEEN |
| Marine Drive drive | E 10→30, N 295→385 | 2 or 3 walking towards the gate, 1 to 2 on the side pavement | v1 22:29, 22:48; v2 22:43 | SEEN |
| IC forecourt | E 80, N 345 | 2 pairs walking; an adult and a child on the pavement | v1 23:10, 23:24, 23:32 | SEEN |
| Old to new campus by cycle | Link roads | Downhill going north is easy; coming back is tiring, so many push the cycle | v2 11:06–11:36 | HEARD |

### 1.2 Standing, sitting, working

| Where | Activity | Time | Tag |
|---|---|---|---|
| LC2 steps and forecourt, E 10, N 290 | 4 students crossing with backpacks; 8–10 people on the steps and forecourt in all | v1 19:36–19:42 | SEEN |
| Kerb of the LC2 side lawn, E 35, N 280 | 3 women in bright saris or shawls (pink, yellow, red) sitting on the kerb, 2 children standing by with a ball | v1 18:44 | SEEN |
| GMP Lawns gazebo and lawn, E 45–75, N 90–150 | Person playing with a dog; 1 sitting in the gazebo; 1 on a green bench | v1 14:50, 15:00 | SEEN |
| GMP Lawns | Workers running cables and lights up trees for a homecoming event; bamboo poles and scaffold stacked along one edge | v1 14:35, 15:00, 15:20 | SEEN |
| Circuit House Gate, E 28, N −312 | 2 guards in dark uniform with berets, 1 helmeted rider waiting, 1–2 pedestrians | v1 26:18–26:30 | SEEN |
| Marine Drive Gate, E 33, N 390 | 1 guard seated at the gate; dark green uniform and beret in v3 | v2 19:24; v3 15:24 | SEEN |
| Behind LC2, E −20, N 225 | Cleaner and a dark green pedal cart | v2 21:24 | SEEN |
| Saligram Store, E 115, N 57 | 1 person with a cycle, 1 cycle parked by the door | v3 2:36 | SEEN |
| IC entrance steps, E 88, N 335 | 1 person in black at the door | v1 23:32 | SEEN |

**Clothes worth copying:** navy or black hoodies and jackets, backpacks, dark trousers, white trainers; staff and families in red, pink, orange and patterned cotton. Navy hoodies with yellow letters are common at night (v4 1:12, 6:24).

### 1.3 Sports

| Sport | Where | What was seen | Time | Tag |
|---|---|---|---|---|
| Cricket on the football ground | Bare-earth strip in the middle of the pitch, about E 110, N −350 | 5 figures spread out: 3 by the east goal (one bending), 2 to the south. Short dark stumps on the strip. Looks like practice or pitch work (INFERRED) | v1 0:34, 10:51 | SEEN |
| Football | Goals at E 72 and E 160, N −352 | White goals with nets; no match in any video | v1 10:51; v3 2:00 | SEEN |
| Futsal | E 56, N −343 | 1 person running on the turf; white goal | v1 11:36 | SEEN |
| Tennis | E 60, N −381 | Empty; nets up. Also used for small cricket games | v1 12:08 | HEARD |
| Volleyball | E 98, N −395 | Empty; net up, sandy earth, white posts, red/white antennae | v1 12:24 | SEEN |
| Basketball (south) | E 100, N −412 | Empty. Green court, pink keys, green steel hoops | v1 12:40 | SEEN |
| Throwball | **E 125, N −408 (INFERRED, ±10 m)**, east of the basketball court | Empty. Red earth, white net and posts, white steel umpire chair | v1 12:47 | SEEN |
| Cricket nets | Beside the throwball court, about E 120, N −400 (INFERRED) | Tall green netting | v1 11:11, 12:47 | SEEN |
| Ultimate frisbee | Football ground | Practised at night before competitions | v1 10:27 | HEARD |
| Concerts | Football ground | Annual concert takes over the whole field | v1 10:42, 11:25 | HEARD |

The throwball spot comes from following the camera pan: it turns from tennis (west) past basketball (south) to throwball. This court is not on the 2022 aerial.

### 1.4 Eateries

| Place | Where | Seating and look | How busy | Time | Tag |
|---|---|---|---|---|---|
| Bishu, Jampot and Nescafe grove | E 50, N −245 (INFERRED) | ~6 round dark tables with brown plastic armchairs under a green slatted pergola; wooden picnic tables | 1 person seated at dusk | v1 7:54 | SEEN |
| Same | | | Closed 6–10 pm, open through the night, hard to find a seat | v4 5:31–6:08 | HEARD |
| Ayyers | E 66, N −245 (INFERRED) | Two-storey box | Professors, parents and outside visitors eat here | v2 2:55–3:20 | HEARD |
| Dhaba / Amul | E 105, N 65 | Blue tables and chairs, some red, under a curved white sheet roof; planters on a low wall | 6–7 people in a seated group | v3 2:48, 3:00 | SEEN |
| Brubeck and Aziz | E 90, N 184 | 2–3 orange-brown wooden picnic tables, red tiled terrace | Empty in the morning | v2 14:10; v3 8:12 | SEEN |
| Campus Cafe | E 25, N 393 | Picnic tables outside, red and white chairs inside, string of white bulbs, bunting | Empty at that moment | v3 3:54, 4:00 | SEEN |
| Enright mess | E −25, N −297 | Indoor. Lit windows at dusk | "Always crowded" | v2 4:53; v1 7:08 | HEARD |

No video shows a full outdoor eatery. For a busy scene, fill 60–80% of the Bishu seats after 10 pm (INFERRED from the narration).

---

## 2. Vehicles and parking

| Spot | Where | What | Time | Tag |
|---|---|---|---|---|
| **Main avenue, west strip** | E 5–12, N −300→−195 | One long row of motorbikes and scooters, parked side by side at an angle to the road on grey hex pavers. At least 25 in one frame; black, red, white, dark green | v1 1:17, 1:21, 25:36 | SEEN |
| **Main avenue, east bays** | E 22–28, N −290→−200 | Cars nose-in: red SUV, grey-green SUV, silver SUVs, ~6–8 in view. One olive covered light truck | v1 1:17, 1:21 | SEEN |
| **LC2 north-west, by AC plant and hostel** | E −25→5, N 295–310 | Biggest cycle park. Dozens of cycles in 2–3 rows; blue, orange, red, black | v1 19:40; v2 20:17 | SEEN |
| AC plant wall | E −22, N 292 | Row of ~20–25 cycles in a low rack; blue, red, yellow | v3 8:24–8:30 | SEEN |
| LC2 lawn island | E 38, N 283 | ~5–15 cycles leaning on the kerb, 1 black motorbike, 1 yellow scooter | v1 18:44, 19:07 | SEEN |
| LC2 east wall | E 38, N 235–270 | Row of ~5 cars: black jeep-type, maroon and grey sedans, dark hatch, silver SUV | v1 18:12–18:44 | SEEN |
| North basketball fence | E 38–55, N 350 | ~10 cycles and motorbikes in a line under trees | v1 23:10 | SEEN |
| IC forecourt | E 78, N 310–345 | 1–2 cars, ~4 motorbikes under the trees. At night, 2 people-carriers (beige, white) | v1 23:24–23:32; v4 6:51 | SEEN |
| Faculty towers | E −5→8, N 65–160 | Cars in the bays between towers: white, silver, black, red, 1–3 per bay | v1 14:05, 16:21, 16:58 | SEEN |
| Tower carport | About E 10, N 175 (INFERRED) | Black steel frame with grey sheet roof; 4 dark cars below. Beyond it, a white van with orange stripes, possibly an ambulance | v1 17:14, 17:18 | SEEN |
| GMP ground-level parking | E 85–115, N 75–175 | Open bays under the blocks; 1 red hatch, 1 silver car, scooters | v3 6:42, 6:54 | SEEN |
| Faculty houses | E −5→10 and E 105–120, N −110→40 | Flat concrete carports, 1–3 cars each. 1 black auto-rickshaw | v1 13:12; v3 5:54, 6:30 | SEEN |
| MDP porch and XCEED front | E 115, N −200 | 1 red hatch; in 2026 also a maroon and a navy SUV | v2 1:50; v1 25:12 | SEEN |
| Two-wheeler sheds by Tata's side lane | E 110, N −255 | Two facing lean-to sheds, thin steel posts, sheet roofs; nearly empty | v2 2:32 | SEEN |
| EV charging shed | Near the north basketball court (INFERRED) | 2 electric scooters, pale grey and turquoise, against a brown/white chequered tile wall | v2 16:42 | SEEN |
| Dhaba side yard | E 110, N 60 | Dark open vehicle with a yellow canopy, part hidden | v2 12:52 | SEEN |

**Moving traffic** is light: never more than 2 moving vehicles in a frame. Seen: single scooters and motorbikes (v1 13:45, 19:44, 23:32), and a grey hatchback at IC (v1 23:24). Speed-limit boards say 20 (v2 13:00).

**Cycle fleet:** "about 250", run by a student committee (v2 20:02–20:20), and anyone may take one (v3 8:12). HEARD.

---

## 3. Trees and plants

Species are named **by appearance only**, so treat every species name here as INFERRED.

### 3.1 Trees

| Type | Where it is dense | Look and count | Time | Tag |
|---|---|---|---|---|
| Very tall mixed shade trees | Main avenue both sides, E −5→35, N −300→−200 | Canopy nearly closes over the road. Trunks 0.5–1 m thick; some with white-painted bases | v1 1:17, 26:13 | SEEN |
| Old shade trees, forest feel | Link strip, N −110→50, whole width | Big trunks, brown leaf litter, black/white kerb blocks. Some trunks carry coloured paint or cloth bands | v1 13:18–13:24; v3 6:24 | SEEN |
| Forest belt | Ring round the football ground, outside E 45–185, N −425→−308 | Unbroken dark wall of trees on the east and south | v1 10:51 | SEEN |
| Royal palms, towers | West side of west avenue, E 7–18, in three runs: N 64–95, 101–129, 136–164 | Smooth grey trunks, single row with ~5 m gaps, ~6–7 per run | v1 14:05, 16:21 | SEEN; runs AERIAL |
| Royal palms, library lawn | Around the lawn E 17–47, N −170→−191: north, east and south sides | ~25 (INFERRED), taller than the 2-storey building | v1 1:32, 1:38 | SEEN |
| Royal palms, others | Admin front; behind LC1 garden; ring of the central park; XCEED front | 2–4 per view | v1 3:06, 4:18, 19:07, 25:12 | SEEN |
| Weeping "mast" trees (false ashoka type) | LC1–Admin path, E −65, N −215→−290 | Tall, narrow, drooping dark leaves to the ground; both sides of the path | v1 4:10, 7:48; v4 2:32 | SEEN |
| Same | JLT west and south edge; bank north of the gate end of Tata road; Xavier's Park | | v2 0:12–0:30; v1 17:50 | SEEN |
| Round-headed evergreen row | East side of west avenue, E 21–24, N 98–155 | Dark green balls on short trunks, one every ~5 m, ~11 trees | v1 14:05, 16:40 | SEEN; spacing AERIAL |
| Spreading lawn trees | GMP Lawns, E 28–80, N 75–180 | ~15 big trees scattered on grass, bare red earth ring under each | v1 14:22, 15:00 | SEEN; count AERIAL |
| Tall park trees | Xavier's Park, two bands E 43–52 and E 58–70, N 200–285 | Dense straight trunks with a grass strip between; flat layered tops at the north end | v1 17:50, 18:14 | SEEN; bands AERIAL |
| Central park ring | Ring one to two trees deep, E 22–78, N 295–340 | Dark round trees and royal palms round an open lawn | v3 10:31, 10:48 | SEEN |
| Thin straight grove (teak type) | Eateries, E 30–60, N −240→−270 | Bare poles ~0.2 m thick, 2–4 m apart, large leaves, growing through the paving | v1 7:54; v3 2:17 | SEEN |
| Frangipani | Tower frontage, E 5, N 100–160 | Low, forked, 2–3 visible | v1 16:21 | SEEN |
| Conifers (araucaria type) | XCEED and MDP front, E 125–145, N −215 | 2–3, layered branches | v1 25:12; v2 1:50 | SEEN |
| Cycads | LC2 lawn island (1 large), GMP lawn ramp (2), MDP path (2) | 1–3 m, stiff dark rosette | v1 19:07, 14:22; v2 2:19 | SEEN |

### 3.2 Shrubs, flowers, hedges

| What | Where | Look | Time | Tag |
|---|---|---|---|---|
| LC1 garden | E −78, N −250 | 50+ terracotta pots: yellow, orange, white, pink and maroon chrysanthemums; roses; red and orange foliage plants; clipped balls on stems | v1 4:10–4:44; v4 2:24 | SEEN |
| Marine Drive beds | E 18, N 300→380 | Red cannas in a raised bed with grey/white striped kerb, about 2 m wide | v1 22:29, 22:48 | SEEN |
| XCEED front | E 130, N −215 | One row of ~15 red pots with white and yellow chrysanthemums; a row of cabbages behind; creeper frame | v1 25:12 | SEEN |
| XL wall hedge | E 2, N −182 | Yellow-green clipped blocks before the "XLRI ESTD-1949" wall | v3 4:30; v1 1:48 | SEEN |
| XL plaza | E 14–20, N −180 | Waist-high feathery palms in a thick band | v1 1:32 | SEEN |
| Tata steps | E 90, N −285 | Red pots on both sides of the steps; clipped balls | v1 9:34; v3 1:42 | SEEN |
| Fr Tome front | E 78, N 219 | Clipped eggs and balls, ~15 red pots on the kerb, creeper over the porch | v2 15:15; v3 8:36 | SEEN |
| Central park edge | E 25–75, N 293 | Row of potted ferns or palms along the kerb | v1 19:07 | SEEN |
| Creeper on trunks and walls | Tata road, futsal edge, east fence of the south courts | Large-leaf vine up tree trunks; green cover on the mesh fence | v1 8:54, 12:40 | SEEN |

**Season:** pots and beds are full in December (v1); lawns are brightest green and roads wet in v2 and v3. Dry leaves lie on link roads and paths in every daytime video.

---

## 4. Lamps and night light

### 4.1 Lamp types

Heights are judged against people. Spacing is estimated from how the poles shrink with distance, assuming an 8 m pole: **all spacings are INFERRED, ±40%**.

| Type | Roads or places | Look | Spacing | Time |
|---|---|---|---|---|
| **A. Single curved-arm street light** | Main avenue (west side), Tata road (south side), link roads | Grey pole ~7–8 m, short curved arm, cool white; most carry a vertical banner | Main avenue ~27 m; Tata road ~20 m | v1 1:17, 8:54, 9:00 |
| **B. Twin-arm street light** | Marine Drive drive only, in the planted middle | Grey pole ~8 m, two angled arms with a bowed bracket; 3–4 lamps from LC2 to the gate | ~20 m | v1 22:29, 22:48 |
| **C. Single flat LED on a straight arm** | Round Xavier's Park and the LC2 side; central park edge | Grey pole ~6–7 m, flat head, white or purple banner, square concrete foot | Not measurable | v1 18:57, 19:07, 23:46 |
| **D. Green garden lamp, white shade** | Admin front, LC1 garden and path, JLT edge | Dark green post ~3 m, white cone or tulip shade | ~10–15 m | v1 3:06, 4:18, 7:08, 7:48 |
| **E. Ornate green lamp on a plinth** | GMP Lawns paths; Dhaba garden | Fluted dark green post ~3.5 m, square concrete base, lantern head | Not measurable | v1 15:48, 14:22; v3 2:54 |
| **F. Grey post, mushroom shade** | LC2 side, hostel garden, Fr Tome, IC front | ~3–4 m, shallow cone cap | Not measurable | v2 20:17, 15:15; v1 23:32 |
| **G. Low path light** | MDP/XCEED garden path | Black mushroom, ~0.5 m | ~3 m | v2 2:19 |
| **H. Sports floodlights** | Football ground edge (white poles ~8–10 m, 2–4 heads); south basketball (green poles ~6 m, single head) | None seen switched on | Irregular; ~5 poles on the far side | v1 10:51, 12:40, 12:47 |

### 4.2 What glows after dark

| Where | Light | Time | Tag |
|---|---|---|---|
| Circuit House Gate, E 28, N −312 | 3 rectangular cool-white panels visible under the beam (more out of frame); letters unlit; bright pool on the road | v1 26:25 | SEEN |
| Pharmacy at the gate | Brightest object there: white lit signs with red and green, plus bright shopfront | v1 26:13 | SEEN |
| Tata road | Cool-white lamps. Nearby leaves turn vivid yellow-green; everything else is grey | v1 8:54, 9:00 | SEEN |
| Nescafe kiosk | Magenta-red walls with a white lit counter; Bishu's counter and a drinks fridge glow behind; trees black | v1 7:54, 8:36 | SEEN |
| Jampot pergola | 1 or more warm orange pendant bulbs | v2 3:48 | SEEN |
| Admin west face and clock tower | Pale blue wall lit from the garden; cool-white stairwell windows; white clock face showing about 9:10 | v4 1:12, 2:32 | SEEN |
| Admin front | Warm yellow lit windows and cool-white globe lamps at dusk | v1 3:06 | SEEN |
| LC1 entrance | Blue and white crest lit in the window; cream ceiling and stairs brightly lit; statues catch the spill | v1 4:10; v4 0:32, 2:40 | SEEN |
| LC1 garden | One or two cool-white lamps; flowers visible near the steps, black beyond | v4 1:36, 2:24 | SEEN |
| JLT lawn | 3–4 white lamps; Enright's ground-floor windows lit | v1 7:08 | SEEN |
| Main avenue | Hazy greenish-cream pools on the road, dark canopy above, parked cars at the edge | v4 5:44, 6:16 | SEEN |
| Hostel front with stepped bays, probably the new hostel (INFERRED) | Roughly 1 window in 5 lit, white; garden lamps on lawn and clipped ball | v4 4:00 | SEEN |
| Hostel, seen from the IC area | Scattered windows, cool white and warm yellow | v4 6:35 | SEEN |
| IC entrance, E 88, N 335 | Tall glass lobby lit warm pink-white, downlights in the canopy, upper floors mostly dark | v4 7:52 | SEEN |
| IC forecourt | Street lamp through the trees, 2 parked people-carriers, people sitting on the steps | v4 6:40–7:12 | SEEN |

**Not shown lit in any video:** LC2, the GMP blocks, Marine Drive Gate, the football ground, the courts, the library and the XL letters.

**Light colours to start from (INFERRED):** street lamps `#EAF2FF`, garden lamps `#FFF6E6`, hostel windows mix of `#F3F7E8` and `#FFD58A`, kiosk `#E0204F`, dusk sky `#B9A7C4` to `#E8B9B0`.

---

## 5. Benches, gazebos, tables

| What | Where | Count and look | Time | Tag |
|---|---|---|---|---|
| Green slatted benches | JLT, in front of Enright, about E −18, N −265→−290 | 5 in a row, mint green, plus a green bin | v1 7:08 | SEEN |
| Green slatted benches | By the JLT gazebo | 2–3 dark green | v1 7:08 | SEEN |
| Green slatted benches | GMP Lawns, along the west path and the edges | 6 or more in different views, cast side frames | v1 14:22, 14:50, 16:40 | SEEN |
| Other benches | Central park edge; XCEED lawn; football entrance path | 1–2 each | v2 20:32, 2:18, 0:48 | SEEN |
| Gazebo, JLT | About E −38, N −262 (INFERRED) | 2 joined green frames, slatted flat roof, low white seat wall, red-brown floor | v1 7:08 | SEEN |
| Gazebos, GMP Lawns | West path edge and mid-lawn | 2 seen: ~3 × 3 m, green posts, slatted roof edge, black stone seat tops, small table | v1 14:50, 15:20 | SEEN |
| Gazebo, Brubeck corner | E 72, N 186 (INFERRED) | Small green frame with 2 white tables | v2 14:10 | SEEN |
| Gazebo, central park | South-west edge, about E 30, N 300 (INFERRED) | Dark green frame, dark base | v2 20:32 | SEEN |
| Eatery pergola | Bishu/Jampot | Large green frame over the tables, white ceiling sheets, fans | v1 7:54; v2 3:48 | SEEN |

---

## 6. Statues, signs, flags, banners

| Item | Where | Look | Time | Tag |
|---|---|---|---|---|
| XL letters | XL plaza, about E 14, N −182 | Polished black granite, ~1.5 m, on a long low black bench-like block; blue-grey and cream circle-pattern tiles | v1 1:32 | SEEN |
| Founder's bust | Left end of the XL block | White bust on a ~1.2 m black plinth with a gold plaque | v1 1:32 | SEEN |
| Two sign boards | Behind the XL block | "75 Aspire Beyond" and a wide XLRI board, white on steel posts | v1 1:38 | SEEN |
| **Flags** | Round the XL plaza | 7 or more plain cloth flags on steel poles ~3 m: yellow, red, lime green, orange, magenta, white | v1 1:32, 1:38 | SEEN |
| Two garden statues | LC1 steps, E −85, N −238 and −246 (INFERRED) | White classical women with flower baskets on their heads, near life size | v1 4:44; v4 1:04 | SEEN |
| Tribal dancers group | Admin, JLT side, about E −35, N −245 | 6 painted life-size figures: 4 women in green/white saris, 2 drummers in white; stone-clad plinth ~5 m wide | v3 4:12 | SEEN |
| Round wall clock | Admin, side facing LC1 | White face, black rim, on the slim blue tower | v4 2:32 | SEEN |
| St Francis Xavier relief | IC front wall | Bronze-brown panel with blue header | v3 9:18 | SEEN |
| International Centre wall | IC forecourt, E 75–88, N 345 | Long curved cream and brown wall, steel letters, arrow | v1 23:24; v3 9:00 | SEEN |
| Campus board | Just inside Circuit House Gate, W side | White frame, green map, yellow index panel | v3 0:48; v1 25:36 | SEEN |
| Blue direction signs | Circuit House Gate, main avenue, link road | White text on blue, 2–5 stacked plates on white posts | v3 1:12, 1:18, 6:18; v1 26:25 | SEEN |
| Anniversary wall | Where the library drive leaves the main avenue, E 2, N −180 | Black board "XLRI Celebrating 75 Years of Excellence" above a white wall with a black "XLRI ESTD-1949" plate | v1 1:48 | SEEN |
| Green direction sign | By Enright, where the JLT path meets the main avenue (INFERRED) | 7 green plates | v3 4:06 | SEEN |
| Traffic signs | Main avenue, link roads | Red-edged speed-breaker triangle, "20" limit, no-horn, "DRIVE SLOW / CHILDREN PLAYING AREA" | v1 1:17, 13:22; v2 12:52 | SEEN |
| No-parking sign | Circuit House Gate | Red on white | v1 25:36 | SEEN |
| Xavier's Park sign and gateway | E 48, N 287 | Blue sign; red-brick frame gateway; stepped red-brick wall with pale blue caps along the west side | v1 17:50, 18:52 | SEEN |
| **Lamp-post banners** | Main avenue, Tata road, west avenue, Xavier's Park, Marine Drive | Vertical, ~0.6 × 2 m. White with blue crest, purple/white, or blue gradient; 1 per pole on most poles | v1 1:17, 17:18, 18:14, 22:48, 23:46 | SEEN |
| Shop signs | Saligram, Aziz, Jai Maa, Bishu | Red Coca-Cola boards; black Jampot sign; white/red Jai Maa board | v3 2:36, 2:24; v2 14:10 | SEEN |
| SBI ATM | GMP G2, west side | Blue header, purple side panels | v3 6:54 | SEEN |

---

## 7. Water, roofs, utilities

### 7.1 Fountains and pools

| What | Where | Look | Time | Tag |
|---|---|---|---|---|
| Cooling pond with dandelion fountain | E 141, N −206 | Raised rectangular pool, maroon walls ~1 m, green water, steel spike ball ~2 m on a ~3 m stem; small black spotlights on the rim. Off in every video | v2 2:15; v1 25:12 | SEEN |
| | | "Mostly runs at night" | v2 2:11 | HEARD |
| LC2 pools | Two rounds in front of LC2: E 0, N 292 and E 24, N 286, each ~6–7 m | Clipped hedge rim. Green water in 2023; the one filmed in 2026 looked blue-tiled and dry | v3 13:06, 10:31; v1 19:44 | SEEN; positions AERIAL |
| Fish tanks | Inside LC2 and IC lobbies | Indoor only | v1 20:36, 21:48; v3 11:06 | SEEN |

### 7.2 Solar panels

All AERIAL from 2022, as rectangles of dark blue-black panel. More may have been added since.

| Roof | Panel areas (E range, N range) | Seen in video |
|---|---|---|
| Admin | E −61→−27, N −240→−226, in 4 blocks on the blue sheet roof | no |
| Enright, N–S wing | E −13→−1, N −279→−262 | no |
| Mess wing and Nilima | E −36→−25, N −305→−297; E −52→−46, N −306→−299 | no |
| Mother Teresa | E −100→−93, N −305→−300; E −89→−80, N −311→−299 | no |
| Gymnasium | E −130→−104, N −321→−311 | no |
| LC1 | E −115→−104, N −222→−212; E −102→−91, N −241→−229; E −106→−96, N −264→−254 | v1 4:10: tilted up above the parapet on steel frames |
| Library 3-level block | E 61→94, two strips N −152→−145 and N −166→−157. Could be blue roofing instead | no |
| LC2 | E −4→16, N 278→283; E −26→−11, N 270→276; E 14→29, N 261→269; E −28→−21, N 250→256; E −13→4, N 231→237 | no |
| New hostel | E −18→−11, N 322→350; E −15→−9, N 360→371; several on the west wing, E −39→−31, N 330→370 | v1 23:46, 19:07: tilted rows along the roof edge |
| International Centre | E 106→113, N 323→338; E 101→106, N 279→304; E 78→89, N 258→265 | no |

No panels show on Tata, the faculty towers, the GMP blocks, MDP, Guidera or XCEED in 2022.

### 7.3 Other rooftop items

| Item | Where | Look | Time | Tag |
|---|---|---|---|---|
| Blue cooling towers | AC plant, E −31, N 289 and 297, plus one at about E −25, N 298 | 3 round bright blue drums ~4–5 m | v3 10:31; v2 20:17 | SEEN; positions AERIAL |
| Black water tanks | Library 3-level block; some faculty houses | Small black plastic drums on the parapet or stair head | v1 1:38, 1:54; v3 6:30 | SEEN |
| Pergola frame | IC north wing, E 75–100, N 345–365 | White concrete frame with thin slats overhanging | v1 23:10 | SEEN |
| Stair heads and masts | New hostel | 4–5 cream boxes on the roof, 1 phone mast, blue XLRI sign at the north end | v3 10:31 | SEEN |
| Glass dome and vaults | LC2 | Dark dome ~7 m at E 1, N 259; pale barrel vaults at E −28→−11, N 262 and E 13→29, N 253 | | AERIAL |
| Teal round covers | Fr Tome, E 95, N 229 and E 93, N 213 | 2, each ~6 m. Purpose unknown | | AERIAL |
| Green sheet roof | Tata, E 71–99, N −270→−229 | Plain sage green, one ridge | | AERIAL |
| Red sheet patches | Faculty towers 1 and 2 | 2–3 small red lean-tos | | AERIAL |

### 7.4 Utilities worth modelling

| Item | Where | Look | Time | Tag |
|---|---|---|---|---|
| **Raised red fire pipe** | LC1 garden, JLT, round Admin and Enright, tower bays, AC plant, new hostel | Red pipe ~0.15–0.2 m, on stands ~0.5 m off the ground, in long straight runs | v1 4:10, 7:48, 16:21; v3 4:24 | SEEN |
| Red hose boxes | Beside the pipe and on building walls | Red cabinet with two glass windows and white coiled hose | v1 1:21, 7:48, 19:40; v2 16:42 | SEEN |
| Dustbins | Gate, SBI, Aziz, Bishu, Faculty Offices, link road, MDP | Blue or green plastic with dome lid, ~1 m. Yellow at Campus Cafe. Penguin-shaped at Admin | v1 26:13, 8:36, 3:18; v3 3:54, 6:18 | SEEN |
| Drain gratings | Across roads on the link strip, west avenue, Xavier's Park pavement | Black steel grilles, full road width or along the kerb | v1 13:45, 16:33, 18:14; v3 6:37 | SEEN |
| Power lines | High over the north edge, beyond N 380 | 4–6 thin wires; pylon by the river | v1 22:48; v3 10:06 | SEEN |
| AC units | Admin, LC1, towers | White boxes on ledges or at ground level | v1 3:06, 4:44 | SEEN |

---

## 8. Fences, walls, kerbs

| Type | Where | Look | Time | Tag |
|---|---|---|---|---|
| White pickets with 3 green rails | Grove side of the main avenue; gate end of Tata road | ~1 m pickets on a cream wall; green "CAR PARKING" sign | v3 2:17, 1:18 | SEEN |
| White pickets with brown rails | Pharmacy front | On a brown wall | v1 26:13 | SEEN |
| Sports mesh | Futsal and tennis | Dark green chain-link, ~5–6 m, on a bright turquoise kerb | v1 11:36 | SEEN |
| Mesh fence with creeper | South and east of the south courts | Rusty posts, half covered in green | v1 12:40 | SEEN |
| North basketball fence | E 35–75, N 350–380 | Green chain-link behind trees | v1 23:10 | SEEN |
| Honeycomb block wall | Dhaba garden | Cream, pierced, ~1 m | v2 12:52; v3 2:48 | SEEN |
| Stepped red-brick wall | Xavier's Park, west side, E 43, N 195→287 | Brick red with white joints, pale blue caps, peephole openings | v1 17:50, 18:14 | SEEN |
| Brown X-pattern railing | GMP blocks, street side | ~0.8 m on a pebble-dash wall | v3 6:42; v2 14:10 | SEEN |
| Steel pipe railing | Tata road north side; LC2 ramps and steps; GMP lawn ramps | Plain steel, 2–3 rails | v1 9:00, 19:44, 14:22 | SEEN |
| Gates | Circuit House: red and black bars with a solid black band. Marine Drive: cream and brown with small square openings | | v3 0:36; v3 0:12, 15:18 | SEEN |
| Kerbs | Old campus and link roads: black/white blocks. West avenue: tall grey/white stripes. Football path: yellow/black. North campus: grey/white | | v1 13:22, 16:21, 10:51, 22:29 | SEEN |
| North campus pavement | Round Xavier's Park, central park, Marine Drive | Red, grey and cream zigzag tiles | v1 18:14, 22:29 | SEEN |

---

## 9. Animals

| Animal | Where | Look | Time | Tag |
|---|---|---|---|---|
| Cat | Tata front steps, E 90, N −285 | 1, small, white with grey or tabby patches, sitting mid-flight | v1 9:34 | SEEN |
| Dogs | GMP Lawns, by the gazebo | 2 mentioned. At least 1 curly red-brown dog in a patterned coat, on a lead. Pets, not strays | v1 14:21, 14:50 | SEEN |
| Bird flock | Over the new hostel, E −15, N 350, at dusk | Several hundred small dark birds in a loose moving cloud, roughly twice the roof height | v1 23:46 | SEEN |
| Single birds | Over the football ground; a crow on the link road | 1–3 | v1 12:24; v3 6:36 | SEEN |

No stray dogs, cattle or monkeys appear in any of the footage.

---

## 10. Day versus evening

| | Early morning (v2) | Late afternoon (v1) | Dusk (v1) | Night (v4) |
|---|---|---|---|---|
| Sky | Flat grey-white | Pale, hazy; orange low in the west at LC2 (19:44) | Lilac to pink (8:54, 26:13) | Black, hazy round lamps |
| Ground | Wet, dark, puddles | Dry, dusty | Dry | Dry |
| People | Almost none; "campus is completely empty" (14:13) | Pairs walking, small groups at LC2, GMP lawn and LC1 | Walkers on Tata road | Groups of 3–6 at the LC1 garden, main avenue and IC steps |
| Eateries | All closed (3:24, 13:58) | Not filmed | Nescafe and Bishu lit, few customers (7:54) | Bishu described as full later on |
| Sport | None | Cricket, futsal | None seen | Frisbee practice (HEARD) |
| Vehicles | Parked cycles, 1–2 scooters | Busiest: full bike row, riders | 1–2 at the gate | Parked cars only |
| Birds | None seen | Singles | Large flock | None |

**Distinctive to this campus**
- It wakes up at night: Bishu's is open all night, and v2 says nobody sleeps (14:57). HEARD.
- The south end is dark, old and tree-covered. The north end is open, pale and wide. The change happens along the downhill link roads. SEEN.
- Cycles are the link between the two halves, and collect at LC2 (v1 19:26). HEARD and SEEN.

### Suggested figures per scene (all INFERRED)

| Place | Morning | Late afternoon | Night |
|---|---|---|---|
| Main avenue walkers | 0–1 | 4–6 | 4–6 |
| Main avenue parked two-wheelers | 10 | 30–40 | 20 |
| LC1 garden and steps | 0 | 6–8 | 6–8 |
| Bishu/Jampot/Nescafe | 0 | 5–10 | 25–40 after 10 pm |
| Football ground | 0 | 5–10 | 0–10 |
| Link roads: walkers / cyclists | 0 / 1 | 4 / 2 | 2 / 1 |
| GMP Lawns | 0 | 6–8 | 2 |
| LC2 front | 1 | 8–12 | 6 |
| LC2 and hostel cycles | 100+ | 60–80 | 100+ |
| IC forecourt | 0 | 4 | 5 |
| Guards at each gate | 1–2 | 2 | 2 |

---

## 11. Temporary or dated things

Leave these out unless you want that exact date.

| Item | Where | Time |
|---|---|---|
| Event set-up: bamboo, crates, cables | GMP Lawns | v1 14:05, 15:00 |
| Green hose on the pitch | Football ground | v1 10:51 |
| Construction heaps, rusted pipes, green netting | Scholar Building and north end of GMP lawn | v2 11:54–12:42, 23:24 |
| Large green safety net | Inside Circuit House Gate | v3 0:36 |
| Excavators and a truck on open ground | Outside the fence, seen from the IC (side INFERRED) | v3 10:06 |
| Grey Ayyers front (tan now) | Ayyers | v3 2:12 |

## 12. Not certain

1. **Throwball court and cricket nets:** placed by following the camera pan. A local should confirm.
2. **Tower carport and EV charging shed:** area is right, exact spot is not known.
3. **v4 from 2:56 to 5:28:** an eatery yard with red crates, a Coca-Cola menu board and a creeper-covered wall. I could not identify it, so it is not used above.
4. **Lamp spacing and lamp counts:** estimates only. Counting posts along one road would fix it.
5. **Tree species:** from leaf and shape in video, not checked by anyone on site.
6. **Solar panels:** 2022 layout.

Aerial measurements: Esri World Imagery, source Vantor, 8 Mar 2022. Base map data © OpenStreetMap contributors.
