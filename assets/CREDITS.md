# Asset credits

- **Characters**: "Ultimate Animated Character Pack" by Quaternius, CC0 1.0 (public domain). https://quaternius.com
- **Animations**: "Universal Animation Library (Standard)" by Quaternius, CC0 1.0, retargeted onto the characters with `tools/retarget.py`. Wave and Handshake are hand-made in that script.
- **Hero motion capture** (walk, run, idle, wave, handshake, pick up, sit): the [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/) ("The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.") and the [100STYLE dataset](https://www.ianxmason.com/100style/) by Ian Mason, CC BY 4.0; GLB conversions by codepawl on Hugging Face. Retargeted with `tools/retarget_mocap.py` (sources in `assets/source/mocap/`).
- **Ground and wall textures**: ambientCG, CC0 1.0. https://ambientcg.com
- **Video clips** (`assets/clips/`): the project owner's own MiniMax renders of the campus.
- **Campus layout data**: the project owner's own model (`reference/`).
- **3D text font**: Droid Sans Bold, (c) The Android Open Source Project, Apache License 2.0 (trimmed to capitals and digits).
- Ground077, Ground078 (laterite soil, leaf litter): ambientCG, CC0 — https://ambientcg.com
- three.quarks (particle effects): MIT — https://github.com/Alchemist0823/three.quarks
- **Generated motions** (cycling, seated clapping, tea, writing, reading in bed): made with Tencent HY-Motion 1.0 text-to-motion and retargeted with `tools/retarget_mocap.py`. See `assets/NOTICE-HY-Motion.txt`.
- **Props** (`assets/props`: water cooler, chai kettle on stove, notice board): reference images and 3D models generated with Tripo (`tools/tripo_image.py`, `tools/tripo_model.py`) on the project owner's account, cleaned in Blender (`tools/prop_clean.py`) and packed with gltfpack.

- [Barlow Condensed](https://github.com/jpt/barlow) by the Barlow Project Authors, [SIL Open Font License 1.1](fonts/Barlow-Condensed-LICENSE.txt). The interface uses the Latin 600 and 800 weights from Fontsource.
- The window views in `assets/views/` use the project's XLRI photo sheets 10, 12 and 18 from `reference/photos/`.
