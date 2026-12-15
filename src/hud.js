// HUD: rotating round minimap with GPS route, full map, area names, objective,
// subtitles, banners and prompts.
import { W } from './world.js';
import { AREAS } from './data/missions.js';

const $ = (id) => document.getElementById(id);
const PPM = 2; // map pixels per metre

export class HUD {
  constructor(world) {
    this.world = world;
    this.waypoint = $('waypoint');
    this.arrow = this.waypoint.querySelector('i');
    this.distance = this.waypoint.querySelector('span');
    this.ride = $('ride');
    this.speed = this.ride.querySelector('strong');
    this.meter = this.ride.querySelector('div');
    this.mm = $('minimap'); this.mctx = this.mm.getContext('2d');
    this.route = null; this.blip = null; this.blips = [];
    this.areaName = ''; this.areaTimer = 0;
    this.buildMap();
    this.big = { open: false, zoom: 1, cx: 0, cz: 0 };
    this.setupBigMap();
  }

  // pre-render the campus map once
  buildMap() {
    const xs = [], zs = []; for (const [x, z] of this.world.boundary) { xs.push(x); zs.push(z); }
    const pad = 60;
    this.minX = Math.min(...xs) - pad; this.minZ = Math.min(...zs) - pad;
    const w = (Math.max(...xs) + pad - this.minX), h = (Math.max(...zs) + pad - this.minZ);
    const c = document.createElement('canvas'); c.width = Math.ceil(w * PPM); c.height = Math.ceil(h * PPM);
    const g = c.getContext('2d'); this.map = c;
    const P = (x, z) => [(x - this.minX) * PPM, (z - this.minZ) * PPM];
    const poly = (pts, fill, stroke, lw = 1) => {
      g.beginPath(); pts.forEach(([x, z], i) => { const [u, v] = P(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
    };
    g.fillStyle = '#12272a'; g.fillRect(0, 0, c.width, c.height);
    poly(this.world.boundary, '#254340', '#c9c1ae', 2);
    for (const a of this.world.areaPolys) poly(a.xz, a.court ? '#386270' : '#376154');
    for (const r of this.world.roadLines) {
      g.strokeStyle = r.kind === 'road' ? '#819392' : '#637e7c'; g.lineWidth = r.w * PPM; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); r.xz.forEach(([x, z], i) => { const [u, v] = P(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke();
    }
    for (const b of this.world.buildings) poly(b.xz, '#d6d6c8', '#485f5e', 1);
  }

  toMap(x, z) { return [(x - this.minX) * PPM, (z - this.minZ) * PPM]; }

  setRoute(path) { this.route = path; }
  setBlip(x, z) { this.blip = x == null ? null : [x, z]; }

  touchControls(cycling, racing) {
    if (this.cycling === cycling && this.racing === racing) return;
    this.cycling = cycling;
    this.racing = racing;
    $('t-jump').textContent = cycling ? 'SKID' : 'JUMP';
    $('t-sprint').textContent = cycling ? 'FAST' : 'RUN';
    $('t-act').textContent = cycling ? 'OFF' : 'E';
    for (const id of ['t-act', 't-phone', 't-talk']) $(id).hidden = racing;
  }

  navigation(player, camYaw, visible) {
    const guide = visible && !!this.blip;
    if (this.waypoint.hidden === guide) this.waypoint.hidden = !guide;
    if (guide) {
      const dx = this.blip[0] - player.pos.x, dz = this.blip[1] - player.pos.z;
      this.arrow.style.transform = `rotate(${Math.atan2(dx, -dz) + camYaw}rad)`;
      const metres = Math.round(Math.hypot(dx, dz)) + ' m';
      if (this.distance.textContent !== metres) this.distance.textContent = metres;
    }
    const cycling = visible && !!player.bike;
    if (this.ride.hidden === cycling) this.ride.hidden = !cycling;
    if (cycling) {
      const speed = Math.abs(player.speed);
      const kmh = Math.round(speed * 3.6).toString();
      if (this.speed.textContent !== kmh) this.speed.textContent = kmh;
      this.meter.style.transform = `scaleX(${Math.min(1, speed / 9.2)})`;
    }
  }

  drawMinimap(player, camYaw) {
    const g = this.mctx, S = this.mm.width, R = S / 2;
    const zoom = 1.35 / PPM * (player.speed > 4.5 ? 0.85 : 1); // screen px per map px
    g.save();
    g.fillStyle = '#102022'; g.fillRect(0, 0, S, S);
    g.translate(R, R);
    // rotate so the camera's view direction is up
    g.rotate(camYaw);
    g.scale(zoom, zoom);
    const [pu, pv] = this.toMap(player.pos.x, player.pos.z);
    g.translate(-pu, -pv);
    g.drawImage(this.map, 0, 0);
    // GPS route
    if (this.route && this.route.length > 1) {
      g.strokeStyle = '#ffc146'; g.lineWidth = 5 / zoom * 0.9; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); this.route.forEach(([x, z], i) => { const [u, v] = this.toMap(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke();
    }
    g.restore();
    // blips (kept inside the circle)
    const toScreen = (x, z) => {
      const dx = (x - player.pos.x) * PPM * zoom, dz = (z - player.pos.z) * PPM * zoom;
      const a = camYaw, c = Math.cos(a), s = Math.sin(a);
      return [R + dx * c - dz * s, R + dx * s + dz * c];
    };
    for (const b of this.blips) { const [u, v] = clampCircle(...toScreen(b.x, b.z), R, 10); dot(g, u, v, 4, b.color || '#7cc6ff'); }
    if (this.blip) {
      const [u, v] = clampCircle(...toScreen(...this.blip), R, 12);
      g.fillStyle = '#ffc146'; g.strokeStyle = '#000'; g.lineWidth = 2;
      g.beginPath(); g.arc(u, v, 7, 0, 7); g.fill(); g.stroke();
    }
    // player arrow (points along the player's heading relative to the camera)
    g.save(); g.translate(R, R); g.rotate(-(player.heading - camYaw + Math.PI));
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
    // north marker
    const n = $('mm-n'), k = 100 / S;
    n.style.left = `${(R + Math.sin(camYaw) * (R - 13)) * k}%`; n.style.top = `${(R - Math.cos(camYaw) * (R - 13)) * k}%`;
  }

  // ---------- full map ----------
  setupBigMap() {
    const cv = $('bigmapcanvas'); this.bc = cv;
    let drag = null;
    cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, this.big.cx, this.big.cz]; cv.style.cursor = 'grabbing'; });
    // a click (not a drag) on the big map: go there
    addEventListener('pointerup', (e) => {
      if (drag && this.big.open && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 6) {
        const k = this.big.scale; this.onPick?.(this.big.cx + (e.clientX - innerWidth / 2) / k, this.big.cz + (e.clientY - innerHeight / 2) / k);
      }
      drag = null; cv.style.cursor = 'grab';
    });
    addEventListener('pointermove', (e) => {
      if (!drag || !this.big.open) return;
      const k = this.big.scale; this.big.cx = drag[2] - (e.clientX - drag[0]) / k; this.big.cz = drag[3] - (e.clientY - drag[1]) / k; this.drawBig();
    });
    cv.addEventListener('wheel', (e) => { this.big.zoom = Math.min(5, Math.max(0.6, this.big.zoom * (e.deltaY < 0 ? 1.15 : 0.87))); this.drawBig(); e.preventDefault(); }, { passive: false });
  }

  openBig(player) {
    this.big.open = true; this.big.player = player;
    this.big.cx = player.pos.x; this.big.cz = player.pos.z; this.drawBig();
  }

  drawBig() {
    const cv = this.bc; cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
    const g = cv.getContext('2d'), k = (cv.height / (this.map.height / PPM)) * this.big.zoom * 1.0;
    this.big.scale = k / devicePixelRatio;
    g.fillStyle = '#102022'; g.fillRect(0, 0, cv.width, cv.height);
    g.save(); g.translate(cv.width / 2, cv.height / 2); g.scale(k / PPM, k / PPM);
    const [cu, cv2] = this.toMap(this.big.cx, this.big.cz); g.translate(-cu, -cv2);
    g.drawImage(this.map, 0, 0);
    if (this.route) { g.strokeStyle = '#ffc146'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); this.route.forEach(([x, z], i) => { const [u, v] = this.toMap(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke(); }
    g.restore();
    const S = (x, z) => [cv.width / 2 + (x - this.big.cx) * k, cv.height / 2 + (z - this.big.cz) * k];
    g.font = `${12 * devicePixelRatio}px Segoe UI,Arial`; g.textAlign = 'center';
    for (const [name, [e, n]] of AREAS) {
      const [x, y] = S(...W(e, n)); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(name, x + 1, y + 1); g.fillStyle = '#f5f2ea'; g.fillText(name, x, y);
    }
    if (this.blip) { const [x, y] = S(...this.blip); dot(g, x, y, 9 * devicePixelRatio, '#ffc146'); }
    const p = this.big.player;
    if (p) { const [x, y] = S(p.pos.x, p.pos.z); g.save(); g.translate(x, y); g.rotate(Math.PI - p.heading); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; const s = devicePixelRatio * 1.4; g.beginPath(); g.moveTo(0, -10 * s); g.lineTo(7 * s, 8 * s); g.lineTo(0, 4 * s); g.lineTo(-7 * s, 8 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  }

  // ---------- text elements ----------
  area(player, dt) {
    let best = null, bd = 1e9;
    for (const [name, [e, n], r] of AREAS) {
      const [x, z] = W(e, n); const d = Math.hypot(player.pos.x - x, player.pos.z - z);
      if (d < r && d < bd) { bd = d; best = name; }
    }
    if (best && best !== this.areaName) {
      this.areaName = best; const el = $('area'); el.querySelector('.area-name').textContent = best;
      el.classList.add('show'); this.areaTimer = 4;
    }
    if (!best && bd > 1e8) this.areaName = this.areaName; // keep last
    if (this.areaTimer > 0) { this.areaTimer -= dt; if (this.areaTimer <= 0) $('area').classList.remove('show'); }
  }

  objective(html) { const el = $('objective'); if (!html) { el.classList.remove('show'); return; } el.innerHTML = html; el.classList.add('show'); clearTimeout(this._ot); this._ot = setTimeout(() => el.classList.remove('show'), 7000); }
  chapter(label, count) { $('chapter-label').textContent = label || ''; $('objective-count').textContent = count || ''; }
  subtitle(speaker, text) {
    const el = $('subtitle');
    el.replaceChildren();
    if (!text) { el.classList.remove('show'); return; }
    if (speaker) {
      const label = document.createElement('b');
      label.textContent = (speaker === 'You' ? 'Reet' : speaker) + ':';
      el.append(label, ' ');
    }
    el.append(text);
    el.classList.add('show');
  }
  prompt(html) { const el = $('prompt'); if (!html) { el.classList.remove('show'); return; } el.innerHTML = html; el.classList.add('show'); }
  banner(title, sub = '', stats = '', ms = 4200) {
    const el = $('banner'); el.querySelector('.b-title').textContent = title; el.querySelector('.b-sub').textContent = sub; el.querySelector('.b-stats').innerHTML = stats;
    el.classList.add('show'); clearTimeout(this._bt); this._bt = setTimeout(() => el.classList.remove('show'), ms);
  }
}

function clampCircle(u, v, R, m) { const dx = u - R, dy = v - R, d = Math.hypot(dx, dy); if (d > R - m) { const k = (R - m) / d; return [R + dx * k, R + dy * k]; } return [u, v]; }
function dot(g, x, y, r, c) { g.fillStyle = c; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
