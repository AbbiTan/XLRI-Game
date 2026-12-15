// All sound is synthesised in the browser (no audio files to download).
export class Audio {
  constructor() { this.ctx = null; this.vol = 0.7; this.music = 0.5; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
    // noise buffer
    const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = n;
    // soft wind / leaves bed
    const src = this.ctx.createBufferSource(); src.buffer = n; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = 0.035;
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.02; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.amb = g;
    const air = this.ctx.createBiquadFilter();
    air.type = 'bandpass'; air.frequency.value = 780; air.Q.value = 0.55;
    this.slipstream = this.ctx.createGain();
    this.slipstream.gain.value = 0;
    src.connect(air); air.connect(this.slipstream); this.slipstream.connect(this.master);
    this.nextBird = 1;
  }

  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }

  step(kind = 'Walk', surface = 'road') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = (surface === 'grass' ? 600 : 1500) * (0.85 + Math.random() * 0.3); f.Q.value = 0.9;
    const g = this.ctx.createGain(); const v = (kind === 'Sprint' ? 0.32 : kind === 'Jog' ? 0.22 : 0.14) * (surface === 'grass' ? 0.6 : 1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 1.5, 0.12);
  }

  bird() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime; const notes = 2 + Math.floor(Math.random() * 4); const base = 2200 + Math.random() * 1800;
    for (let i = 0; i < notes; i++) {
      const t = t0 + i * (0.09 + Math.random() * 0.06);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(base * (1 + Math.random() * 0.2), t); o.frequency.exponentialRampToValueAtTime(base * (0.75 + Math.random() * 0.6), t + 0.07);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.08);
      const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (p) { p.pan.value = Math.random() * 2 - 1; o.connect(g); g.connect(p); p.connect(this.master); } else { o.connect(g); g.connect(this.master); }
      o.start(t); o.stop(t + 0.1);
    }
  }

  tone(freqs, dur = 0.12, type = 'triangle', vol = 0.08, gap = 0.07) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    freqs.forEach((fq, i) => {
      const t = t0 + i * gap, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = fq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
    });
  }
  ui() { this.tone([880], 0.06, 'square', 0.025); }
  checkpoint() { this.tone([659, 880, 1175], 0.22, 'triangle', 0.07, 0.08); }
  complete() { this.tone([523, 659, 784, 1046, 1318], 0.6, 'triangle', 0.08, 0.11); this.tone([262, 392], 1.4, 'sine', 0.06, 0.0); }
  // Only voices installed on this device. Never send a typed line to a
  // network voice, or let a skipped line overlap the next one.
  stopLine() {
    if (this.line) window.speechSynthesis?.cancel();
    this.line = null;
  }
  talk(speaker, text, quiet = false) {
    this.stopLine();
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance || !this.vol) return;
    const voices = synth.getVoices().filter(v => v.localService && /^en[-_]/i.test(v.lang));
    const indian = voices.filter(v => /^en[-_]IN/i.test(v.lang));
    const pool = indian.length ? indian : voices;
    if (!pool.length) return;
    const reet = speaker === 'You' || speaker === 'Reet';
    const line = this.line = new SpeechSynthesisUtterance(text);
    line.voice = pool[reet || pool.length === 1 ? 0 : 1];
    line.lang = line.voice.lang;
    line.volume = this.vol * (quiet ? .52 : 1);
    line.pitch = reet ? 1.06 : .93;
    line.rate = 1.05;
    line.onend = line.onerror = () => { if (this.line === line) this.line = null; };
    synth.speak(line);
  }

  // indoors: no wind or birds, a quiet room tone instead
  indoor(on) {
    this.inside = on; if (!this.ctx) return;
    this.amb.gain.setTargetAtTime(on ? 0.008 : 0.035, this.ctx.currentTime, 0.4);
  }

  // a hall clapping: a few hundred short filtered noise bursts that swell and die away
  // tyre screech for a cycle skid: narrow-band noise with a falling squeal
  screech(dur = 0.8) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 9;
    f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(1500, t + dur);
    const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(1100, t + dur);
    const og = this.ctx.createGain(); og.gain.value = 0.012;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 0.04); g.gain.setValueAtTime(0.25, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); o.connect(og); og.connect(g); g.connect(this.master);
    s.start(t, Math.random(), dur + 0.05); o.start(t); o.stop(t + dur + 0.05);
  }

  applause(dur = 4) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime, n = Math.round(dur * 140);
    const out = this.ctx.createGain(); out.gain.value = 0.9; out.connect(this.master);
    for (let i = 0; i < n; i++) {
      const u = Math.random(), t = t0 + u * dur, env = Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 0.6;
      const s = this.ctx.createBufferSource(); s.buffer = this.noise;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1800; f.Q.value = 1.4;
      const g = this.ctx.createGain(), v = 0.05 * env * (0.4 + Math.random() * 0.6);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 1.8, 0.06);
    }
  }

  // party music: a 120 bpm loop (kick, clap, hats, a bassline and chord stabs), scheduled a little ahead
  party(on) {
    if (!this.ctx) return;
    if (!on) { clearInterval(this.partyTimer); this.partyTimer = null; if (this.partyOut) { this.partyOut.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); const o = this.partyOut; setTimeout(() => o.disconnect(), 1500); this.partyOut = null; } return; }
    if (this.partyTimer) return;
    const C = this.ctx, out = C.createGain(); out.gain.value = 0.55; out.connect(this.master); this.partyOut = out;
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(out);   // muffled a little, as through a cheap speaker
    const step = 60 / 120 / 4; let n = 0, next = C.currentTime + 0.1;
    const BASS = [55, 0, 55, 65.4, 0, 55, 73.4, 0, 49, 0, 49, 58.3, 0, 49, 65.4, 0], CH = [[220, 277, 330], [196, 247, 294]];
    const hit = (t, freq, dur, type, vol, dest = lp, slide = 0) => {
      const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
    };
    const noise = (t, dur, f0, vol, type = 'highpass') => {
      const s = C.createBufferSource(); s.buffer = this.noise; const f = C.createBiquadFilter(); f.type = type; f.frequency.value = f0;
      const g = C.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(g); g.connect(lp); s.start(t, Math.random(), dur + 0.02);
    };
    this.partyTimer = setInterval(() => {
      while (next < C.currentTime + 0.12) {
        const k = n % 16, bar = Math.floor(n / 16) % 2;
        if (k % 4 === 0) hit(next, 150, 0.28, 'sine', 0.9, lp, 45);
        if (k === 4 || k === 12) noise(next, 0.16, 1200, 0.35, 'bandpass');
        if (k % 2 === 1) noise(next, 0.04, 7000, 0.12);
        if (BASS[k]) hit(next, BASS[k] * (bar ? 0.89 : 1), step * 1.6, 'sawtooth', 0.22);
        if (k === 2 || k === 10) for (const f of CH[bar]) hit(next, f, 0.18, 'square', 0.035);
        next += step; n++;
      }
    }, 25);
  }

  update(dt, night, speed) {
    if (!this.ctx) return;
    if (speed || this.riding) this.slipstream.gain.setTargetAtTime(0.0011 * speed * speed, this.ctx.currentTime, 0.18);
    this.riding = speed > 0;
    this.nextBird -= dt;
    if (this.nextBird <= 0) { if (!night && !this.inside) this.bird(); this.nextBird = 1.5 + Math.random() * 5; }
  }
}
