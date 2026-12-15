# XLRI: Campus Days

A third-person walk around XLRI Jamshedpur in the browser. Walk the campus tour in three chapters (old campus, north campus, the walk home), watch the original campus clips at each stop, or roam freely.

**Play:** https://abbitan.github.io/XLRI-Game/ (once GitHub Pages is switched on, see below). It runs in Chrome, Edge, Firefox or Safari on any reasonably recent PC or laptop, with nothing to install. Phones and tablets get touch controls.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move | W A S D / arrows | left stick |
| Look | mouse (click the game first) | drag on the right side |
| Sprint | hold Shift | RUN |
| Walk / jog | C | |
| Jump (on a cycle: skid) | Space | JUMP |
| Talk, watch a clip, skip | E | E |
| Get on / off a parked cycle (gate, Bishu, hostels); back from a stop rolls it backwards | F | E |
| Type a message to Abhinav (he answers) | T | TALK |
| Go inside (Tata Auditorium, LH1 in LC1, the mess at Fr Enright, your room in Mother Teresa, the MDP guest room); sit, lie down, get up | E | E |
| Map | M | |
| Pause | Esc | ☰ |

On a slow laptop, open Settings and choose **Low** graphics.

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
