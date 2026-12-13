# XLRI Jamshedpur: campus reference for the 3D model

For Duet. Built from four campus vlogs, the user's `export.osm` and `MAP of XLRI Jamshedpur.kml`, and the official campus board filmed in video 1.

**Companion files**
- `XLRI_campus_map.geojson`: building footprints, campus boundary, roads, lawns and courts, ready to load
- `XLRI_campus_buildings.csv`: one row per building with position, size, floors, source and accuracy
- `XLRI_campus_plan.png`: the same data drawn as a plan
- `XLRI_which_building.jpg`: aerial close-ups with letters A–O, used by the questions in section 9
- `key_views/`: 20 reference stills, numbered and cited below

**Version 2, 13 Dec 2026. What changed**
- Outlines added for every building that was only a point (section 2b), traced from a 2022 aerial photo and checked against the video.
- Scholar Building placed and sized from free 2025–26 satellite images.
- Roads now follow live OpenStreetMap lines (about ±5 m, was ±10–15 m) and carry widths (section 2c).
- GMP numbering and court order resolved (section 8).
- **Two corrections to version 1.** (1) The library's single-storey wing is *west* of the OSM "library" outline; the OSM outline is the **3-level** block behind the porch. (2) Faculty Offices is **2 levels**, not 3: version 1 counted the block behind the porch by mistake.

## 0. How to read this

**Confidence tags**
- **[SEEN]** counted or read directly in video
- **[FILE]** from the user's OSM or KML
- **[AERIAL]** traced or measured on Esri World Imagery (Vantor WorldView-3, 8 Mar 2022, 0.31 m pixels)
- **[S2]** read from Sentinel-2 satellite images, 10 m pixels
- **[BOARD]** read off the campus board and converted to map coordinates, accurate to about ±10–15 m
- **[INFERRED]** reasoned from walking routes or context, so confirm before building
- **[USER]** confirmed by the user on 13 Dec 2026
- **[ASK]** open question for the user (collected in section 9)

**Videos**

| Ref | Video | Uploaded | Good for |
|---|---|---|---|
| v1 | u3-zFqYp-Sk, Shlok Bhagwat | Dec 2026 | Newest and clearest. Use this era by default. Campus board at 25:28–26:08 |
| v2 | YnhEQ5m9RdE, Techno Abhishek | Nov 2025 | Scholar Building, hostels, gym, GMP blocks, shops, MDP |
| v3 | qWVX-jewjz8, Life Express | Sep 2023 | Aerial-style views from the International Centre (9:56–10:48), LC2 inside |
| v4 | lyipnplKToU, CATKing | Jul 2023 | Night interviews. Only adds night lighting at LC1 and the Admin clock tower |

**Coordinates.** Local metres, E (east) and N (north), origin 22.8156 N, 86.1904 E.
`lon = 86.1904 + E / 102610`, `lat = 22.8156 + N / 110743`.

**Orientation.** Campus is long and thin, about 810 m north–south and 394 m at its widest, roughly 38 acres (154,764 m²) [FILE]. Old campus is the south end, new campus ("North Campus") is the north end, with a wooded residential strip between. **On the campus board, north points right.**

**Floors** are total levels including ground: "5" means G+4.

## 1. Layout from south to north

1. **SW arm (N −340 to −200, E −190 to 10):** hostels in a row along the south boundary (St Thomas, Gym, Mother Teresa, Nilima, Enright, going west to east). North of them are LC1 (west), Admin (centre) and the JLT lawn.
2. **SE block (N −430 to −110, E 40 to 180):** football ground and courts, then Tata Auditorium, then library and faculty offices. Along the east edge, south to north: Fr Guidera, XCEED, cooling pond, MDP Residence.
3. **Link strip (N −110 to 50):** two roads running downhill through forest. Faculty houses on both sides, old sports courts in the middle green, Scholar Building on the east side.
4. **GMP zone (N 50 to 190):** GMP Lawns in the middle, three faculty towers to the west, four GMP blocks to the east.
5. **North campus (N 190 to 430):** Xavier's Park in the middle, LC2 west, Fr Tome and International Centre east, then the central park, new hostel (NW), basketball court, cafés and Marine Drive Gate.

**Outside the boundary:** C.H. Area to the south and west, Co-operative College to the west, Jubilee Park and the zoo to the east, Marine Drive and the Subarnarekha river to the north, hills beyond the river.

## 2. Buildings: master table

Size is the bounding rectangle of the footprint. Full list with lat/lon is in the CSV.

| Building | Centre E, N | L × W (m) | Levels | Floor evidence |
|---|---|---|---|---|
| Fr Enright Residence | −1, −284 | 54 × 26 | **5** | [SEEN] v1 6:52, [FILE] |
| Fr Enright, mess wing | −25, −297 | 32 × 23 | **5** | [USER], [SEEN] v1 7:42. Split of a KML polygon, see 8.1 |
| Nilima Acharjee Residence | −48, −303 | 24 × 20 | **3** | [USER], [SEEN] v1 7:42. Split of a KML polygon, see 8.1 |
| Mother Teresa Residence | −81, −305 | 40 × 30 | **5** | [FILE], v2 5:38 consistent |
| S.C. Sarkar Gymnasium | −113, −318 | 32 × 18 | 3 | [FILE], ground hall is double height |
| St Thomas Residence | −160, −309 | 57 × 45 | **5** | [SEEN] v2 5:24, [FILE] |
| Infirmary | −125, −297 | 11.5 × 11 | **1** | [SEEN] v2 5:24 |
| Learning Centre 1 | −111, −241 | 69 × 55 | **2, rising to 3 at the rear only** | [USER], v2 8:20 |
| Admin Building | −28, −230 | 64 × 46 | **3** | [SEEN] v2 8:06, [FILE] |
| Prayer Hall | −26, −244 | 21 × 13 | ? | [AERIAL] outline of Admin's south annex; that this is the Prayer Hall is [INFERRED, ASK] |
| Tata Auditorium | 83, −254 | 59 × 50 | 3 visual bands, **about 12–14 m** | [SEEN] v1 9:05; [USER] a bit shorter than Enright |
| Library, low west wing | 44, −159 | 24 × 20 | **1** | [SEEN] v1 1:56, v3 4:44; [AERIAL] |
| Library, block behind the porch | 77, −162 | 39 × 22 (traced) | **3** | [SEEN] v1 1:56; [AERIAL] |
| Faculty Offices | 56, −205 | 47 × 21 | **2**, tall parapet, about 9 m | [SEEN] v2 2:36, v2 9:30, v3 4:34 |
| Fr Guidera Residence | 150, −278 | 39 × 27, with courtyard | **3** | [SEEN] v1 9:20 |
| XCEED / MDP Office | 144, −234 | 35 × 18 | **2** | [SEEN] v2 2:05 |
| MDP Residence | 135, −160 | 90 × 53 | **2 (road wing) + 3 (other wing)** | [SEEN] v2 2:00 |
| Faculty houses (10 visible) | see CSV | about 20–24 × 8–16 | **2–3** | [SEEN] v1 13:36, v3 6:28 |
| Scholar Building, main block | 160, −72 | 52 × 18 (±8 m) | **5** | [USER] site and floors; [S2] size |
| Scholar Building, north wing | 159, −33 | about 65 long, 10–25 wide (±10 m) | ? | [S2] appeared during 2026, see 8.12 |
| Faculty towers × 3 | −7, 71 / −9, 106 / −10, 141 | about 31–34 × 24–27 each, H-shaped | **5** | [SEEN] v1 13:56 |
| GMP blocks G1–G4 | 106, 84 / 103, 115 / 101, 138 / 96, 165 | about 25–30 × 22–26 each | **5** (open ground + 4) | [SEEN] v2 13:28 |
| GMP dining hall | 115, 101 | 12 × 7 | 1 | [SEEN] |
| XLRI Dhaba / Amul | 105, 65 | 17 × 8 | 1 | [SEEN] v2 12:44 |
| Saligram Store | 115, 57 | 12 × 6.5 | 1 | [SEEN] |
| Aziz & Sons / Brubeck | 86, 185 / 92, 184 | 9 × 9 / 5 × 3 | 1 | [SEEN] v2 14:04 |
| Gents' saloon | 113, 169 | 11.5 × 6 | 1 | [SEEN] |
| Fr Tome Jesuit Residence | 96, 219 | 37 × 32 | **3** | [SEEN] v2 15:16 |
| International Centre | 107, 304 | 121 × 54 | **7** main, **4** north wing, 2 entrance hall | [SEEN] v1 23:21, v3 10:40; room 603 exists |
| Learning Centre 2 | 4, 250 | 74 × 66 | **3** + semi-basement | [SEEN] v2 19:48, v3 14:12 |
| AC plant | −28, 292 | 23 × 16 | 1 | [SEEN] v3 10:30 |
| New hostel (Fr Abraham) | −15, 358 | 110 × 42 | **7**, stepped 4 / 6 / 7 | [SEEN] v3 10:30 |
| Campus Cafe / Dadoo's | 25, 393 / 13, 397 | 10.5 × 8 / 12 × 8 | 1 | [SEEN] v2 16:52 |

**Heights.** No source gives heights in metres. If Duet needs numbers before the user answers, these are my assumptions, not measurements: 3.2 m per level for residences, 3.8 m for offices and the IC, 4.2 m for LC1 and LC2, 3.5–4 m for single-storey shops, plus a 1 m parapet. Tata Auditorium is the exception: the user puts it a bit below Enright, so 12–14 m. The rates give about 17 m for a 5-level hostel, 23 m for the new hostel and 28 m for the IC.

## 2b. Traced outlines: how good they are

| Group | Accuracy | Notes |
|---|---|---|
| Faculty Offices, Guidera, XCEED, Infirmary, library west wing, AC plant, MDP wings | ±3 m | Clear roofs |
| Three towers | ±4 m | Clear |
| Houses W1, W4, E1, E2 | ±3 m | Clear |
| Houses W2, E4 | ±4 m | Partly under trees |
| House E3 / W3 | ±5 / ±6 m | Half hidden / mostly hidden |
| Houses M1, M2 | ±6 m | Only a strip of roof shows. **Too small as drawn**; use about 20 × 10 m |
| Staff quarters × 3, lawn-end buildings | ±3–4 m | Outlines good; which is which is matched by order on the board |
| Bishu/Jampot, Ayyers, Prayer Hall | ±3–5 m | Outline real, **name inferred** |
| Gate guard rooms | ±2–3 m | Tiny, so treat as size guides |
| Scholar Building | ±8–10 m | From 10 m pixels. Place and length are right, corners are not |

- **Lean.** Roofs in this photo lean about 0.18 m west and 0.44 m north per metre of height. I moved every traced roof back to ground level using an assumed height (`height_assumed_m` in the GeoJSON). The shifted tower outlines land on the visible wall bases.
- **No outline traced:** the Nescafe kiosk, the pergola and the fire-pump shed (under trees).
- **Houses E5 and E6** from the board are gone: Dhaba and Saligram stand there.
- **Your own outlines are unchanged.** OSM's Tata and library shapes are looser than the buildings, so tighter versions are added as `tata_traced` and `library_east_traced` (kind `building_part`). Use one or the other, not both. The same goes for `mdp` and its two wings.
- **Overlaps left in on purpose:** Prayer Hall with Admin (it is Admin's annex), Ayyers and the shed with OSM's loose Tata shape, AC plant with LC2 (34 m²), and the west gate room with Campus Cafe (10 m²).

## 2c. Road widths and gates

| Road | Width (m) | How measured |
|---|---|---|
| **Main avenue** | **6** asphalt; about **14** kerb to kerb | v1 1:18. The extra is a 3 m paver strip for bikes (west) and 5 m car bays (east). ±1 |
| **West link road** | **5.5** | v1 13:36 gives 5.7–5.9. ±1 |
| **East link road** | **5.5** | v2 11:12 and one gap in the trees. ±1.5. Flares to 7–8 at junctions |
| **West avenue, by the towers** | **5.5** | [AERIAL] ±0.7; mouth flares to 7+ |
| **East avenue, by GMP blocks** | **7** | v2 13:20, zebra crossing. ±1 |
| **East avenue, by Xavier's Park** | **6** + 1.5–2 pavement on the west | [AERIAL] ±0.5 |
| **West avenue, by LC2** | **6.5** | [AERIAL] ±1, one kerb hidden |
| Marine Drive drive | 10–11, both lanes | [AERIAL] ±1 |
| LC2–hostel road | 7 | [AERIAL] ±1.5 |
| MDP–XCEED road | 5 | [AERIAL] ±1 |
| Forecourt in front of Tata | 12–15 deep | [AERIAL] ±2 |

Video widths assume the camera was held at about 1.6 m, checked against people and vehicles in the frame.

**Circuit House Gate** (E 28, N −312): portal about **15 m** long and 4–4.5 m deep, 13 m of it visible on the aerial. Vehicle opening about **7–8 m**, a 1–1.5 m pedestrian gate beside it, and a 3 m guard room at the east end. Beam underside about 4–4.5 m up, beam about 1.3 m deep. ±1.5 m.

**Marine Drive Gate** (E 33, N 390): opening between pylons about **9–10 m**, closed by two pairs of gate leaves with a planter between. A guard room on each side (about 6.5 × 3 m west, 6.5 × 6 m east) and a second 5–6 m bay east of that. Whole frontage about 25 m, forecourt outside about 28 m wide. ±1.5 m.

## 3. Old campus in detail

### Circuit House Gate: E 28, N −312 (v1 0:56, 26:16; v2 0:00; v3 0:36)
- Flat portal: cream pillars, deep tan beam across the road.
- Outer face: blue XLRI crest and "XLRI Xavier School of Management". Inner face: "NURTURING RESPONSIBLE GLOBAL LEADERS" in blue. Lights under the beam.
- Red and black spiked metal gates. Cream 2-level guard house joined to the gate, with upper balcony and outside stair.
- Just inside: campus board on a white frame, hexagonal pavers, black/white kerbs, "PARKING" sign in red.
- Beside the gate: single-storey cream **Orient Medical & Cosmetics / Thyrocare** shop with red, white and green signs.

### Main avenue and XL plaza (v1 1:12–1:44; v2 9:32–9:44; v3 4:28)
- Wide asphalt under very large shade trees. Two-wheelers park on one side, cars on the other. Zebra crossing.
- Plaza by the library: big black granite **"XL"** letters on a low block, white bust of Fr Quinn Enright S.J. on a black plinth, "75 Aspire Beyond" sign, coloured flags, royal palms, lawn, patterned tiles.
- Opposite corner: white wall with black **"XLRI ESTD-1949"** plaque, bright yellow-green hedges clipped into letters, and a row of slanted cream kerb teeth.

### Library and Faculty Offices (v1 1:52–2:00; v2 9:28–9:48; v3 4:32–4:48, 5:44; view 15)
- Library west wing (N side of the drive): low flat-roofed brown/cream block, deep fascia, white vertical fins along the drive, creeper covering one wall.
- Porch on two white columns reads "SIR JEHANGIR GHANDY LIBRARY". White patterned (jali) screen walls and a covered walkway run beside a lawn with a row of royal palms.
- Low stone-faced wall and a cobbled strip edge the drive.
- **Directly behind the porch:** cream/peach 3-level block with boxed window surrounds, high parapet and black water tanks. Its roof carries solar panels [AERIAL]. OSM calls this the library; its use is [ASK].
- **Faculty Offices** stand on the *south* side of the lawn: 2 levels, large projecting brown panels between white bands, tall parapet, plain white end wall, a chequered panel on the lawn side. The covered passage from the library porch runs to it along the east end of the lawn.
- Foundation stone by President V.V. Giri, 12 Feb 1972. Two bronze figures (one reading, one reclining) by the entrance.

### Admin Building (v1 3:00–3:56, 5:10, 6:24; v2 8:06–9:16; views 05, 07)
- Sign: "Fr William Tome Administrative Block". **Sky blue and cream with thin brown bands.** "XLRI · 1949" on the parapet.
- **Front:** projecting bay with tall cream vertical panels between blue strips, a small curved blue bay, canopy over broad steps with ramp and rails, penguin-shaped dustbin, paver drive, globe lamps, royal palms.
- **Side facing LC1:** two lower floors in blue/cream, third storey clad in vertical blue, white and brown corrugated sheet with a shallow pitched roof. Slim **clock tower** with a round white clock, and the entrance at its foot.
- **JLT side:** square blue columns, white relief mural, sculpture group of tribal dancers and drummers.
- A richly decorated corridor (fluted cream columns, pale-blue panels, plaster ceilings, lanterns) runs straight through, linking the eateries side to LC1.

### Learning Centre 1 (v1 4:00–5:16; v2 7:31–8:28; v4 2:24–2:44; view 07)
- **Exposed grey pebble-finish concrete**, brutalist. No paint.
- Central block: open portal with a wide staircase inside, glazed band above with lit blue crest, "Learning Center" lettering, "XLRI" on the parapet, tilted solar panels on the roof.
- Wings have heavy projecting concrete bands, window strips with AC units and round pale-blue pipes as columns. Internal courtyards and galleries. Board shows a comb/H shape with courtyards.
- **Forecourt garden**, centred on the Admin clock tower: two white statues of women carrying flower baskets, stone-slab path with pale strips, rows of potted roses and chrysanthemums, round clipped shrubs, tall narrow drooping ashoka trees, raised red fire pipe, row of royal palms.

### JLT lawn: about E −30, N −272 (v1 6:40–7:43; v2 4:08–4:56; views 05, 06)
- Green lawn with a curved red-brick edge and a brown earth half, green benches, green slatted gazebos with marble seats, small palms, chain-and-bollard edging.
- Wide red/yellow/grey paver path lined with tall ashoka trees.
- **East side:** Enright main wing. **South side:** Enright mess wing, then Nilima.

### Hostels
- **Fr Enright:** L-shaped. Main wing is cream/pink with a tight grid of pale vertical fins and strip windows, 5 rows. Corner stair tower has cream panels with brown bands and small striped awnings. "FR. ENRIGHT RESIDENCE" over the entrance at the end of the paver path.
- **Enright mess wing:** deep brown vertical fins, taller bays, glass-walled mess on the ground floor facing the lawn.
- **Nilima Acharjee:** joins the mess wing. 3 levels, white-framed balcony boxes, brown fins, small ventilator slots above the windows, wooden double doors, white brick-pattern end wall with brown square accents.
- **Mother Teresa** (v2 5:08–5:40; view 16): newer, white with brown trim, stepped angular balconies with steel rails, top floor with overhanging roof, curved brown band at first-floor level carrying the name and a white triangle logo, red fire pipe along the front.
- **St Thomas** (v2 5:20, 6:12): cream with brown window surrounds, slightly higher bay with a perforated parapet.
- **Gymnasium** (v2 5:36–7:20; v2 6:08): white/brown, large **round windows**, badminton hall on the ground floor (dark green walls), gym above, music and dance rooms, outside stairs.
- **Infirmary:** single storey, white with a brown curved canopy and "INFIRMARY" sign, at the end of a tree-lined concrete drive with a red circle on the paving. St Thomas rises behind it.

### Eateries
- **Bishu Canteen + Cafe Jampot + Nescafe** (v1 7:52–8:48; v2 3:28–3:56; v3 2:16; views 19, 20): in a grove of thin straight trunks growing through the paving. Low cream flat-roofed building with stone-tile lower walls and roller shutters, black "CAFE JAMPOT" sign, green steel slatted pergola seating, red Nescafe/KitKat kiosk. The cream roof at **E 50, N −245**, in the trees west of Tata, fits it [AERIAL + route, INFERRED]. This replaces version 1's guess east of Admin.
- **Ayyers** (South Indian; v2 3:00–3:20; v3 2:08): 2-storey tan box (grey in 2023), brown-framed window strips, blue awning, orange and yellow panels. Next to it, an open shed with **red fire pumps** on a ribbed cream plinth over a drain. Placed at **E 66, N −245**, against Tata's west wall [AERIAL + route, INFERRED]. Trees hide part of both roofs, the pergola and the pump shed.

### Tata Auditorium (v1 8:56–9:44, 25:20; v2 0:32–2:50; v3 1:20–1:44; views 07, 20)
- **Faces south**, onto the plaza and football ground.
- Front: projecting top storey on tall tan columns, sky-blue panels between box brackets, many thin vertical fins with dark green glass between. Pale-blue canopy "TATA AUDITORIUM – XLRI" on dark red columns, three white panelled doors, about 10 broad steps, potted plants, "75" banner.
- Older footage (2023) shows white/grey trim. Now tan and sky blue.
- Back and north side: rough grey panels in a white grid, brown metal doors, roller shutter. Sheet-roofed cycle and bike sheds on both sides of a red/grey paver lane.
- Seats about 1,000, with a balcony.

### East edge, south to north
- **Fr Guidera Residence:** cream/grey, 3 levels, white vertical piers, paired windows with ventilators. Round shrubs and green sign in front.
- **XCEED / MDP Office** (v1 25:11; v2 2:05; view 13): 2 storeys of grey jointed concrete, barrel-vault arch over the entrance, "CENTRE FOR SMALL ENTERPRISES" lettering, striped awning. Low cream sheds with a green roof stand across the lane.
- **Cooling pond:** raised pool with maroon walls, dandelion-shaped fountain, rows of red flower pots, tall palms.
- **MDP Residence** (v1 24:04–25:04; v2 1:50–2:00, 11:44; view 12): **pink walls with white bands.** Long 2-storey wing along the road with a reddish sloping roof. White "MDP RECEPTION" porch **spans the road**, with plants along its top. Reception end has an upswept roof and curved balcony. A separate 3-storey pink wing has open corridor balconies.
- A sloped bank of fitted stone runs along the other side of this road.

### Sports area: N −425 to −308
All positions here are [AERIAL], ±3 m, and agree with the order spoken in v1 10:57 and filmed at v1 12:24–12:48.
- **Football ground:** open grass about 115 × 115 m with cut corners. Marked pitch about **86 × 63 m**, long side east–west (version 1's 103 × 53 m came from the board). Ringed by a walking path with yellow/black kerb and a dense tree belt. Also used for cricket and concerts.
- **West side, north to south:** **futsal turf** (18 × 35 m, centre E 56, N −343), then **tennis enclosure** (16 × 39 m, centre E 60, N −381). Both inside a tall dark-green mesh fence on a turquoise kerb.
- **South end:** **volleyball**, an earth patch about 20 × 9 m (E 98, N −395), then **basketball** right below it, about 30 × 18 m (E 100, N −412). The aerial shows blue with pink keys in 2022; v1 shows green with pink keys in 2026, so use green.
- **Throwball** (red earth) is in v1 12:40 but not on the 2022 aerial: position [ASK]. Cricket nets and the small cream toilet block are also unplaced [view 17].

## 4. Link strip (v1 13:04–13:56; v2 10:52–12:40, 22:56–23:55; v3 5:52–6:36; views 10, 11, 16)

- Two roads, west and east, leave the north end of the main avenue and meet at the GMP lawn. Both go **downhill towards the new campus**; cyclists call the return climb hard. Drop in metres unknown [ASK].
- Forest feel: big old trees, creepers, black/white kerb blocks, stone-pitched banks, round planters, purple XLRI lamp-post banners, quote boards, warning triangles.
- **Faculty houses:** cream and brown, 2–3 levels, striped or chequered brick panels, boxy balconies, flat concrete carports. Four on the west side, two at the north end of the middle green and four on the east side show on the aerial.
- **Middle green:** old disused basketball court (board: volleyball/badminton) at about E 46, N −45, and a children's play area.
- **Scholar Building:** newest block in late 2025, for PhD scholars according to v2.
  - White with brown lattice bands, long window strips, projecting floor slabs, tan stair column with curved balconies. Side door sign looks like "FRD-SR".
  - Red/yellow/grey paver frontage with planters. Extension under construction behind green netting.
  - It stands straight ahead where the east road bends north past the MDP, outside the bend, inside the KML polygon "Faculty Residence Block 2 – 5 floors" [USER].
  - Main block: a bar about 52 × 18 m, long side roughly east–west (turned about 17°), centre E 160, N −72 [S2].
  - North wing: runs from about E 165, N −60 up to E 144, N 0 along the boundary road. Absent on 27 Dec 2025, present on 2 Dec 2026 [S2]. It may include paving or site works.
- Signpost: Studio Apartment A–D, XLRI Dhaba, International Centre, Learning Centre II, Faculty Staff Residence.

## 5. GMP zone

- **GMP Lawns** (v1 14:20–15:56; v3 7:44): long park with rounded north end, below road level. Red ramps with steel rails, slab paths, green gazebos, canna beds behind a low wall on the east. One or two white single-storey buildings at the south end.
- **West avenue** (v1 13:56–14:08, 16:00–16:44): concrete, row of royal palms on the west, grey/white kerb on the tower side, black/white on the lawn side, long drain gratings.
- **Faculty towers:** three separate tan/brown blocks with white bands, 5 levels, barred balconies, sheet-roofed carport, boundary wall behind.
- **GMP blocks G1–G4** (v2 13:12–13:40; v3 6:40–7:00; view 08): white/cream with brown sunshades, stepped projecting bays, open parking at ground level. **SBI ATM** on the ground floor of the block marked "G2". Dining hall between blocks; Jai Maa Food Zone in the northernmost block. **Order is G1, G2, G3, G4 from south to north = OSM A, B, C, D.** See 8.13.
- **XLRI Dhaba / Amul:** low open shed, red roof in 2025 (blue/white in 2023), chequered brick boundary wall, with **Saligram Store** beside it.
- **Aziz & Sons, Brubeck Bakery, XLRI Beauty Zone** (v2 14:04–14:24): one white flat-roofed building on a red-tiled plinth, wooden Brubeck sign on the roof. Fabrico laundry, Trend'z salon and cycle repair behind.

## 6. North campus

### Xavier's Park (v1 17:36–18:56; view 08)
- Strip about 100 × 17 m [BOARD], planted with tall straight trees.
- Low **stepped wall of painted red brick** with blue-grey pier caps, red/white/grey mosaic pavement and drain alongside. Red-brick gateway like a Japanese torii at the north end.

### Fr Tome Jesuit Residence (v2 15:16; v3 8:36; view 09)
- Cream with brown recesses and grey cladding strips, 3 levels. Large curved-top **blue glass curtain wall** in the centre, ivy-covered porch, blue "FR. TOME JESUIT RESIDENCE" sign, rose pots, lawn.

### International Centre (v1 19:20, 23:08–23:40; v2 15:32; v3 8:40–10:48; views 03, 04, 18)
- The most complex building. **Brown with cream bands and blue-green glass.**
- Octagonal glazed bay towers at the corners, curtain-wall bands between them, 7 levels.
- **Podium:** double height, stone-tile cladding above full-height curtained windows, with a low flight of steps. Faces Xavier's Park.
- **Entrance hall:** 2-storey glass box with steel fittings and grey stone piers, up a broad flight of steps. Angled fascia with round XLRI logo. Brown relief panel of St Francis Xavier nearby.
- Curved brown wall sign "INTERNATIONAL CENTRE" with arrow at the drive.
- East side: grey-clad bays with small balconies.
- **North wing:** 4 levels with a roof terrace and white pergola frames.

### Learning Centre 2 (v1 18:16–19:48; v2 19:48–21:20; v3 13:36–14:20; view 08)
- White with brown trim. **Front faces north**, to the Marine Drive drive.
- Front: four tall white columns before a 2-storey glass atrium, wider glazed top floor above reading "XLRI / LEARNING CENTRE".
- Broad grey steps, curving red/white striped ramps with steel rails, two round planted features and a blue-tiled fountain.
- Side walls plain white with narrow slit windows; basement windows sit just above road level. Rough brick panels at one corner.
- Inside: atrium with two gallery levels, steel-clad columns, black/white star floor.
- Plaque: XLRI North Campus inaugurated 17 November 2015.

### AC plant
White single-storey block between LC2 and the hostel. Blue cooling towers on the roof, rainbow stripe and tree mural, many parked cycles.

### New hostel / Fr Abraham Residence (v1 22:48; v2 17:24–18:20; v3 10:28; view 02)
- Long brown and white banded block. From the park side it steps back: **4 levels at the front, 6 behind, 7 at the rear**, each terrace edged with a white lattice parapet.
- Grey box with yellow side panels projects near the middle of the upper floors. Glass-block stair strip on the south end.
- Four white stair heads on the roof, solar panels, phone mast, blue "XLRI" roof sign at the river end.
- Three entrances with maroon striped curved awnings, one with a covered walkway.
- Inner courtyard with badminton court; mess and gym inside.
- v1 calls the near part "Father Abraham Residence" (women) with men beyond.

### Central park and courts
- **Central park:** lawn ringed by trees and royal palms, gazebo, red/white zigzag pavement (v3 10:46).
- **Basketball/cricket court:** green and pink, fenced, at about E 53, N 363. EV charging shed beside it.
- **Campus Cafe:** wood-clad, single storey. **Dadoo's:** white/green clapboard attached. Green pergola kiosk.

### Marine Drive Gate (v1 22:28; v3 0:08, 15:16; v4 0:04)
- White pylons and brown beam with crest outside. Inner face: "FOR THE GREATER COMMON GOOD".
- Brown/white barred gates with a row of square panels, boom barriers, guard rooms.
- Straight divided drive to LC2's steps, with raised beds of red cannas and twin-arm lamps. Yellow/black kerbs on the public road outside.

## 7. Landscape kit (repeats across campus)

- **Kerbs:** black/white blocks on old roads, grey/white in the new campus, yellow/black at the football ground.
- **Paving:** red/yellow/grey interlocking pavers on paths, concrete roads in the new campus, asphalt in the old one, red/white mosaic pavement by the new parks.
- **Trees:** huge old shade trees (old campus and link), tall narrow ashokas (Admin, JLT), royal palms (library, west avenue, Admin, IC), tall straight trees (Xavier's Park).
- **Fixtures:** raised red fire pipes, green lamp posts with white globe or cone shades, blue and green dustbins, green gazebos and benches, purple banners.
- **Colour logic:** old hostels cream and brown; Admin sky blue; LC1 raw grey; MDP pink; north campus brown and white with blue glass.

## 8. Conflicts between sources, and what I would use

1. **Nilima is 3 levels** [USER], not the 5 in the KML. The KML polygon "Neelima – 5 floors" covers both the 5-level Enright mess wing (east) and Nilima (west). The GeoJSON splits it at E −38.5, where the outline steps back as it does on video (view 06). The split line is [INFERRED].
2. **KML "MDP Residence – 5 floors"** at E −81, N −305 is **Mother Teresa Residence**. The board, building sign and location agree. The real MDP Residence is the other polygon.
3. **KML "Faculty Residence Block – 5 floors"** (297 × 42 m) is a strip of separate buildings: four low houses, staff quarters and three 5-level towers. Do not extrude it as one block.
4. **KML "Faculty Residence Block 2 – 5 floors"** holds several low houses and the Scholar Building [USER]. Do not extrude it either.
5. **OSM "Hostel 1st Year"** merges five separate buildings. Use the KML polygons instead.
6. **LC1 and Admin:** the KML outlines are more detailed than the OSM ones. Use the KML.
7. **LC1 floors:** 2 at the front and garden wings, 3 at the rear only [USER]. No video shows where the third level starts; the rear is the west side.
8. **MDP Residence:** KML says 2, true for the road wing only.
9. **"1st year / 2nd year" hostel names** swap between videos. Use building names.
10. **Board vs today:** the board predates the futsal turf, basketball and throwball courts, and the Scholar Building. Its two houses at about E 113, N 57 sit where Dhaba and Saligram are now.
11. **SBI:** the board shows a branch at E 55, N −484, outside the KML boundary. The campus ATM is in GMP block G2.
12. **Scholar Building cannot be seen in detail anywhere free.** The sharp aerial is from 2022, when the site was forest. Outline comes from Sentinel-2 images of 7 Nov 2025, 27 Dec 2025, 2 Dec 2026 and 9 Dec 2026.
13. **GMP blocks, resolved.** [SEEN] "G2" is painted on the SBI ATM block and "G3" on the next block north (v2 13:28–13:40). One block stands south of G2, and OSM has exactly four. So G1 and G4 follow by elimination; their own letters were not filmed.
14. **Courts, resolved** except throwball: futsal, tennis, then volleyball and basketball at the south end (section 3).
15. **Gate vs boundary:** the gate portal sits about 2–5 m outside the KML boundary. Trust the aerial and nudge the boundary.
16. **Your outlines vs the aerial:** once lean is allowed for, KML and OSM shapes agree with the photo to about 3–7 m. I did not move them.

## 9. Questions for the user

**Answered 13 Dec 2026**
- Nilima is 3 levels; the 5-level block with the mess is Enright.
- Scholar Building is on the east side of the east road just north of MDP Residence, 5 levels.
- LC1 has its third level at the back only.
- Tata Auditorium is a bit shorter than Enright, roughly 12–14 m.

**Resolved from evidence in version 2:** GMP G1–G4 order, court order except throwball, and rough spots for Bishu/Jampot and Ayyers.

**Still open.** Letters refer to `XLRI_which_building.jpg`.
1. **B, C, D** (west of Tata): is B Bishu/Jampot and C Ayyers? What is D?
2. **A** (south side of Admin): is this the Prayer Hall? How many floors?
3. **F** (3-level block behind the library porch): part of the library, or offices/classrooms? Is **E**, across the lawn, the Faculty Offices?
4. **H, I** (south of LC2): what are they, and how many floors? Their walls look about 11 m and 14 m tall.
5. **J, K, L, M, N, O** (south end of the GMP lawn): which are staff quarters, and what are the others?
6. **Scholar Building north wing:** finished? Same 5 floors? One L-shaped building or two?
7. **Throwball court:** where is it?
8. How big is the drop between old and new campus, in metres or flights of stairs?
9. Which year to model where things changed? I assume December 2026.
10. Names of the new hostel's women's and men's sections.

## 10. Not covered by any source

- Measured heights. Traced buildings carry an assumed height only.
- Rear faces of most buildings, the Prayer Hall, and what the staff quarters look like.
- Anything built after March 2022 in sharp detail, above all the Scholar Building.
- Faculty houses under thick trees: the aerial shows ten, and one or two more could be hidden.
- Widths of roads fully under trees (Admin–LC1 north road, cross road south of the GMP lawn).

**Side effect to expect:** the MDP–XCEED road clips the loose KML outline of MDP. It runs about 10 m west of the traced road wing, under the reception porch.

**Credits if published:** map data © OpenStreetMap contributors; aerial Esri, Vantor; contains modified Copernicus Sentinel data 2022–2026.
