// Play together: peer-to-peer rooms over WebRTC (Trystero; public Nostr relays only carry the encrypted
// handshake, the game data goes browser to browser). A room is a name plus a password: peers with a different
// password cannot decrypt the handshake, so they never connect.
// Each player sends a small state packet ~12 times a second; friends are drawn as Reet or Abhinav with a name
// tag, smoothed between packets, on a cycle when they ride, and only when they are in the same place (campus or
// the same building).
import * as THREE from 'three';
import { joinRoom } from 'trystero';
import { Character } from './chars.js';
import { Bike, RideRig } from './bike.js';

const APP = 'xlri-jamshedpur-campus';
export const LOOKS = { reet: { model: 'Hero_Girl', height: 1.62, label: 'Reet' }, abhinav: { model: 'Hero_Arjun', height: 1.76, label: 'Abhinav' } };
const SEND_HZ = 12;

function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.font = '600 30px "Segoe UI",Arial'; const w = Math.min(248, g.measureText(text).width + 28);
  g.fillStyle = 'rgba(20,22,28,0.72)'; g.beginPath(); g.roundRect((256 - w) / 2, 10, w, 44, 22); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, alphaTest: 0.5, sizeAttenuation: false })); s.scale.set(0.3, 0.075, 1);   // same size on screen at any distance s.renderOrder = 10;
  return s;
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Coop {
  constructor() { this.room = null; this.peers = new Map(); this.t = 0; this.onChange = () => {}; this.roomName = ''; }

  get connected() { return !!this.room; }
  get count() { let n = 0; for (const p of this.peers.values()) if (p.s) n++; return n; }

  join({ room, password, name, look }) {
    this.leave();
    this.me = { name: (name || 'Friend').slice(0, 18), look: LOOKS[look] ? look : 'reet' };
    this.roomName = room;
    this.room = joinRoom({ appId: APP, password: password || undefined }, room);
    this.st = this.room.makeAction('st'); this.hi = this.room.makeAction('hi');
    this.st.onMessage((d, ctx) => this.state(ctx.peerId, d));
    this.hi.onMessage((d, ctx) => this.hello(ctx.peerId, d));
    this.room.onPeerJoin(({ peerId }) => { this.peer(peerId); this.hi.send(this.me, { target: peerId }).catch(() => {}); this.onChange(); });
    this.room.onPeerLeave(({ peerId }) => { this.drop(peerId); this.onChange(); });
    this.room.onError?.((e) => console.warn('co-op:', e.code, e.message));
    this.onChange();
  }

  leave() {
    if (!this.room) return;
    const r = this.room; this.room = null; r.leave().catch(() => {});
    for (const id of [...this.peers.keys()]) this.drop(id);
    this.onChange();
  }

  peer(id) { if (!this.peers.has(id)) this.peers.set(id, { id, name: 'Friend', look: 'reet', s: null, c: null }); return this.peers.get(id); }
  hello(id, d) {
    const p = this.peer(id), look = LOOKS[d?.look] ? d.look : 'reet', name = String(d?.name || 'Friend').slice(0, 18);
    if (p.c && (p.look !== look || p.name !== name)) this.unbuild(p);
    p.look = look; p.name = name; this.onChange();
  }
  state(id, d) {
    if (!Array.isArray(d) || d.length < 9) return;
    const p = this.peer(id); if (!p.s) this.hi.send(this.me, { target: id }).catch(() => {});
    p.s = { x: +d[0], y: +d[1], z: +d[2], h: +d[3], lean: +d[4], anim: String(d[5]), speed: +d[6], mode: String(d[7]), space: String(d[8]) };
  }
  drop(id) { const p = this.peers.get(id); if (p) this.unbuild(p); this.peers.delete(id); }

  build(p) {
    const L = LOOKS[p.look];
    p.c = new Character(L.model, { height: L.height });
    p.c.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    p.tag = nameTag(p.name); p.tag.position.y = L.height + 0.26; p.c.root.add(p.tag);
    p.rig = new RideRig(p.c); p.bike = null; p.at = null;
  }
  unbuild(p) {
    if (!p.c) return;
    for (const mesh of p.rig.grips) mesh.geometry.dispose();
    p.c.root.parent?.remove(p.c.root); p.tag.material.map.dispose(); p.tag.material.dispose(); p.c = null; p.bike = null;
  }

  // local: { root, char, mode, speed }, space: 'campus' or an interior key, scene: the scene being drawn
  update(dt, local, space, scene) {
    if (!this.room) return;
    this.t += dt;
    if (this.t >= 1 / SEND_HZ && this.peers.size) {
      this.t = 0;
      const r = local.root, c = local.char;
      this.st.send([+r.position.x.toFixed(2), +r.position.y.toFixed(3), +r.position.z.toFixed(2), +r.rotation.y.toFixed(3), +r.rotation.z.toFixed(3),
        c.currentName || 'Idle', +(c.current?.timeScale ?? 1).toFixed(2), local.mode || 'walk', space]).catch(() => {});
    }
    const k = 1 - Math.exp(-dt * 12);
    for (const p of this.peers.values()) {
      const s = p.s; if (!s) continue;
      if (s.space !== space) { if (p.c?.root.parent) p.c.root.parent.remove(p.c.root); continue; }
      if (!p.c) this.build(p);
      const root = p.c.root;
      if (root.parent !== scene) scene.add(root);
      const far = !p.at || Math.hypot(s.x - root.position.x, s.z - root.position.z) > 8;
      const ox = root.position.x, oz = root.position.z;
      if (far) { root.position.set(s.x, s.y, s.z); root.rotation.set(0, s.h, s.lean); p.at = true; }
      else {
        root.position.x += (s.x - ox) * k; root.position.y += (s.y - root.position.y) * k; root.position.z += (s.z - oz) * k;
        root.rotation.y += wrap(s.h - root.rotation.y) * k; root.rotation.z += (s.lean - root.rotation.z) * k;
      }
      if (s.mode === 'ride') {
        if (!p.bike) { p.bike = new Bike(0x7a1f1f); root.add(p.bike.root); }
        p.bike.roll(Math.hypot(root.position.x - ox, root.position.z - oz));
      } else if (p.bike) { p.rig.apply(p.bike, 0); root.remove(p.bike.root); p.bike = null; }
      if (p.anim !== s.anim || p.spd !== s.speed) {   // a clip this model lacks falls back to its idle
        p.anim = s.anim; p.spd = s.speed;
        if (!p.c.play(s.anim, { speed: s.speed })) p.c.play(s.mode === 'seated' ? 'SitIdle' : 'Idle');
      }
      p.c.update(dt); if (s.mode !== 'ride' && s.mode !== 'seated') p.c.fixGait?.();
      if (p.bike) p.rig.apply(p.bike, 1);
    }
  }

  // for the test API
  info() { return { room: this.roomName, connected: this.connected, peers: [...this.peers.values()].map((p) => ({ name: p.name, look: p.look, space: p.s?.space, at: p.s ? [p.s.x, p.s.z] : null, shown: !!p.c?.root.parent, anim: p.c?.currentName })) }; }
}
