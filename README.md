# XLRI: Campus Days

A third-person walk around XLRI Jamshedpur in the browser. Follow Reet through the story, watch the original campus clips, explore in free roam, or race the clock in two optional time trials.

**Play:** https://abbitan.github.io/XLRI-Game/ (once GitHub Pages is switched on, see below). It runs in Chrome, Edge, Firefox or Safari on any reasonably recent PC or laptop, with nothing to install. Phones and tablets get touch controls.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move | W A S D / arrows | left stick |
| Look | mouse (click the game first) | drag on the right side |
| Camera distance | V | Settings → Outdoor camera |
| Day or night | N | ☾ or ☀ |
| Sprint | hold Shift | RUN or FAST |
| Walk / jog | C | |
| Jump (on a cycle: skid) | Space | JUMP or SKID |
| Talk, watch a clip, skip | E | E |
| Get on / off a parked cycle (gate, Bishu, hostels) | F | E or OFF |
| Pedal, steer, brake or reverse | W, A/D, S | push up, left/right, down |
| Type a message to Abhinav (he answers) | T | TALK |
| Go inside (Tata Auditorium, LH1 in LC1, the mess at Fr Enright, your room in Mother Teresa, the MDP guest room); sit, lie down, get up | E | E |
| Map | M | |
| Pause | Esc | ☰ |

**Time trials** are available from the title and the outdoor free roam pause menu. Ride the Library loop or run the Tata sprint. The clock starts on movement and stops while paused or reading the map. Follow the gold checkpoints in order. Personal bests stay in this browser, separate from story progress.

Use **Settings** to switch between daylight, golden hour and night, toggle wet roads, change the visual style, or disable speed zoom and camera lean. Phones start on **Low**. **Medium** and above add dynamic shadows, contact shading and reflections on wet roads.

## Switching on GitHub Pages (one time)

Repository **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save**. After a minute or two the game is live at the link above.

## Running it locally

The game has to be served over http, not opened as a file. With Python installed:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Changing the game

- Story, stops, dialogue and NPCs: `src/data/missions.js`
- Campus geometry (buildings, roads, trees and so on): `src/data/campus.json`, from the 3D campus model
- Code: `src/`. After editing, rebuild the bundle with `npm install` (once) and then `npm run build`, which writes `dist/game.js`.

Credits and licences for third-party assets are in `assets/CREDITS.md`.
