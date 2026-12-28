// Homework Rap audio engine. Plain Web Audio, no libraries.
// Every vocal line is rendered offline to exactly one bar at BASE_BPM, so a style
// can play it at bpm / BASE_BPM: trap gets deep and slow, hyperpop gets chipmunked.
export const BASE_BPM = 92;
const A2 = 110;
const hz = (semi) => A2 * 2 ** (semi / 12);

export const STYLES = {
  dad: {
    name: 'Dad rap', bpm: 92, swing: 0.16,
    kick:  'x.....x...x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx', mouth: '..x...x...x...x.',
    bass:  [0, null, null, 0, null, null, 3, null, 5, null, null, 5, null, 3, null, null],
    chords: [[0, 3, 7], [0, 3, 7], [5, 8, 12], [3, 7, 10]],
  },
  trap: {
    name: 'Trap', bpm: 76, swing: 0,
    kick:  'x......x..x.....', snare: '........x.......', hat: 'xxxxxxrxxxxxrxRx', mouth: '....x.......x...',
    bass:  [0, null, null, null, null, null, null, 0, null, null, -4, null, null, null, null, null],
    chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 3, 7]],
  },
  hyper: {
    name: 'Hyperpop', bpm: 118, swing: 0,
    kick:  'x...x...x...x.x.', snare: '....x.......x...', hat: '..x...x...x...x.', mouth: 'x.xx.xx.x.xx.xxx',
    bass:  [0, null, 0, 0, null, 0, null, 0, 0, null, 0, 0, null, 0, 12, 0],
    chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10]],
  },
};

export class Engine {
  constructor() {
    this.buffers = {}; this.style = 'dad'; this.nextStyle = null;
    this.playing = false; this.bar = 0; this.step = 0; this.song = [];
    this.rapper = true; this.seq = []; this.nag = 0;
    this.voices = new Set(); this.events = []; this.listeners = {};
  }
  on(n, f) { (this.listeners[n] ||= []).push(f); }
  emit(n, d) { (this.listeners[n] || []).forEach((f) => f(d)); }

  init() {
    if (this.ctx) return;
    // Lets iPhones play even with the ring/silent switch on silent.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const g = (v = 1) => { const n = c.createGain(); n.gain.value = v; return n; };
    this.drums = g(0.85); this.bassBus = g(0.6); this.synth = g(0.32); this.vox = g(1.15); this.pads = g(1.05);
    const mix = g(0.8);

    // Robot: ring modulator across all voices.
    this.ringDry = g(1); this.ringWet = g(0);
    const ring = g(0); this.ringOsc = c.createOscillator(); this.ringOsc.frequency.value = 55; this.ringOsc.connect(ring.gain); this.ringOsc.start();
    for (const b of [this.vox, this.pads]) { b.connect(this.ringDry); b.connect(ring); }
    ring.connect(this.ringWet); this.ringDry.connect(mix); this.ringWet.connect(mix);

    // Echo throw.
    this.echoSend = g(0); this.echo = c.createDelay(2); const fb = g(0.45), ef = c.createBiquadFilter();
    ef.type = 'highpass'; ef.frequency.value = 500;
    this.ringDry.connect(this.echoSend); this.ringWet.connect(this.echoSend);
    this.echoSend.connect(this.echo); this.echo.connect(ef); ef.connect(fb); fb.connect(this.echo); ef.connect(mix);

    for (const b of [this.drums, this.bassBus, this.synth]) b.connect(mix);

    // Finger-controlled filter, then bit crusher.
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000;
    mix.connect(this.filter);
    this.crushDry = g(1); this.crushWet = g(0); const ws = c.createWaveShaper();
    ws.curve = Float32Array.from({ length: 4096 }, (_, i) => Math.round((i / 2047.5 - 1) * 5) / 5);
    this.filter.connect(this.crushDry); this.filter.connect(ws); ws.connect(this.crushWet);
    const post = g(); this.crushDry.connect(post); this.crushWet.connect(post);

    // Beat repeat: a delay line always holds the last slice. Freeze = close input, feedback 1.
    this.stDry = g(1); this.stRec = g(1); this.stWet = g(0); this.stFb = g(0); this.stDelay = c.createDelay(1);
    post.connect(this.stDry); post.connect(this.stRec); this.stRec.connect(this.stDelay);
    this.stDelay.connect(this.stFb); this.stFb.connect(this.stDelay); this.stDelay.connect(this.stWet);

    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.14;
    this.stDry.connect(comp); this.stWet.connect(comp);
    this.out = g(0.9); comp.connect(this.out);
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 512; this.analyser.smoothingTimeConstant = 0.7;
    this.out.connect(this.analyser); this.out.connect(c.destination);

    const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.syncTempo();
  }

  async load(manifest, progress) {
    let done = 0; const ids = Object.keys(manifest.files);
    await Promise.all(ids.map(async (id) => {
      const r = await fetch(manifest.files[id].src);
      if (!r.ok) throw new Error(`${manifest.files[id].src}: ${r.status}`);
      const data = await r.arrayBuffer();
      this.buffers[id] = await new Promise((ok, no) => this.ctx.decodeAudioData(data, ok, no));
      progress?.(++done / ids.length);
    }));
  }

  get S() { return STYLES[this.style]; }
  get stepDur() { return 60 / this.S.bpm / 4; }
  syncTempo() {
    this.echo.delayTime.value = this.stepDur * 3;
    this.stDelay.delayTime.value = this.stepDur;
  }

  setStyle(s) { if (this.playing) this.nextStyle = s; else { this.style = s; if (this.ctx) this.syncTempo(); } this.emit('style', s); }

  start(bar = 0) {
    this.stop(true); this.playing = true; this.bar = bar; this.step = 0;
    this.nextT = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.tick(), 25); this.tick(); this.emit('state', true);
  }
  stop(quiet) {
    clearInterval(this.timer); this.playing = false; this.events = [];
    for (const v of this.voices) { try { v.stop(); } catch {} }
    this.voices.clear(); if (!quiet) this.emit('state', false);
  }

  tick() {
    const c = this.ctx;
    // After a long suspension (locked phone) skip ahead instead of firing a burst.
    if (this.nextT < c.currentTime - 0.3) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.14) {
      if (this.step === 0 && this.nextStyle) { this.style = this.nextStyle; this.nextStyle = null; this.syncTempo(); }
      const swing = this.step % 2 ? this.stepDur * this.S.swing : 0;
      this.playStep(this.step, this.nextT + swing);
      this.nextT += this.stepDur;
      if (++this.step === 16) { this.step = 0; this.bar = (this.bar + 1) % this.song.length; }
    }
    while (this.events.length && this.events[0].t <= c.currentTime) this.emit('step', this.events.shift());
  }

  playStep(i, t) {
    const S = this.S, B = this.song[this.bar] || {}, on = (p) => p[i] !== '.', full = B.drums !== 0;
    this.events.push({ t, step: i, bar: this.bar, kick: full && S.kick[i] === 'x', info: B });
    if (full) {
      if (on(S.kick)) this.kick(t);
      if (on(S.snare)) this.snare(t);
    }
    if (on(S.hat)) {
      const n = S.hat[i] === 'r' ? 3 : S.hat[i] === 'R' ? 4 : 1;
      for (let k = 0; k < n; k++) this.hat(t + (k * this.stepDur) / n, n > 1 ? 0.5 : i % 4 ? 0.55 : 0.9);
    }
    if (on(S.mouth) && full) this.play('kit_hat', { t, gain: 0.3, bus: this.drums });
    if (full && S.bass[i] !== null) this.bass(t, S.bass[i] + (this.bar % 4 === 2 && this.style === 'dad' ? 5 : 0));
    const ch = S.chords[this.bar % 4];
    if (this.style === 'dad' && (i === 0 || i === 6)) ch.forEach((n) => this.stab(t, n + 12, i ? 0.12 : 0.3));
    if (this.style === 'trap' && i === 0) ch.forEach((n) => this.choir(t, n, this.stepDur * 15));
    if (this.style === 'hyper' && i % 4 === 2) ch.forEach((n) => this.stab(t, n + 12, 0.14));
    if (B.lead) this.lead(i, t);
    if (this.rapper) for (const v of B.vox || []) if ((v.at || 0) === i) this.play(v.id, { t, rate: (v.rate || 1) * (S.bpm / BASE_BPM), gain: v.gain ?? 1, bus: this.vox });
    this.seq.forEach((tr) => { if (tr.steps[i]) this.play(tr.id, { t, rate: tr.rate, bus: this.pads, gain: 0.8, max: this.stepDur * 4 }); });
    if (this.nag >= 3 && this.rapper && i === 14 && this.bar % 2) this.play(['clip_homework', 'clip_do', 'clip_no'][this.bar % 3], { t, rate: 1.5, gain: 0.5, bus: this.pads, max: 0.4 });
  }

  play(id, { t = 0, rate = 1, gain = 1, bus = this.pads, max = 0, offset = 0, reverse = false } = {}) {
    let b = this.buffers[id]; if (!b) return null;
    if (reverse) b = this.reversed(id);
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); t = Math.max(t, c.currentTime);
    s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, t);
    s.connect(g); g.connect(bus); s.start(t, offset);
    if (max) { g.gain.setValueAtTime(gain, t + max * 0.8); g.gain.linearRampToValueAtTime(0, t + max); s.stop(t + max); }
    this.voices.add(s); s.onended = () => { this.voices.delete(s); g.disconnect(); };
    return s;
  }
  reversed(id) {
    const k = id + '~rev'; if (this.buffers[k]) return this.buffers[k];
    const b = this.buffers[id], r = this.ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate);
    for (let ch = 0; ch < b.numberOfChannels; ch++) r.copyToChannel(Float32Array.from(b.getChannelData(ch)).reverse(), ch);
    return (this.buffers[k] = r);
  }

  // Next 16th note while the beat is running, otherwise now.
  quantized() {
    const now = this.ctx.currentTime; if (!this.playing) return now;
    let t = this.nextT; while (t - this.stepDur > now) t -= this.stepDur; return t;
  }
  pad(id, mode = 'plain') {
    const t = this.quantized(), d = this.stepDur;
    if (mode === 'chop') { [0, 1, 2, 3, 4, 6].forEach((k) => this.play(id, { t: t + k * d, max: k < 4 ? d : d * 2 })); this.play(id, { t: t + 8 * d }); return; }
    const o = { t }; if (mode === 'chip') o.rate = 1.7; if (mode === 'monster') o.rate = 0.6; if (mode === 'reverse') o.reverse = true;
    if (mode === 'stairs') { [0, 3, 7, 12, 7, 3, 0, 0].forEach((n, k) => this.play(id, { t: t + k * 2 * d, rate: 2 ** (n / 12), max: 2 * d })); return; }
    this.play(id, o);
  }

  ramp(p, v, s = 0.02) { p.cancelScheduledValues(this.ctx.currentTime); p.setTargetAtTime(v, this.ctx.currentTime, s); }
  fx(name, on) {
    if (name === 'stutter') { this.ramp(this.stRec.gain, on ? 0 : 1, 0.002); this.ramp(this.stFb.gain, on ? 1 : 0, 0.002); this.ramp(this.stWet.gain, on ? 1 : 0, 0.002); this.ramp(this.stDry.gain, on ? 0 : 1, 0.002); }
    if (name === 'crush') { this.ramp(this.crushDry.gain, on ? 0 : 1); this.ramp(this.crushWet.gain, on ? 0.7 : 0); }
    if (name === 'robot') { this.ramp(this.ringDry.gain, on ? 0.15 : 1); this.ramp(this.ringWet.gain, on ? 1.5 : 0); }
    if (name === 'echo') this.ramp(this.echoSend.gain, on ? 0.7 : 0);
  }
  xy(x, y) { // x sweeps lowpass on the left half and highpass on the right, y is resonance
    const f = this.filter; if (x === null) { f.type = 'lowpass'; this.ramp(f.frequency, 20000); this.ramp(f.Q, 0.7); return; }
    f.type = x < 0.5 ? 'lowpass' : 'highpass';
    this.ramp(f.frequency, x < 0.5 ? 120 * 100 ** (x * 2) : 60 * 80 ** ((x - 0.5) * 2)); this.ramp(f.Q, 0.7 + y * 14);
  }

  // ---- instruments ----
  env(bus, t, peak, dur) { const g = this.ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.connect(bus); return g; }
  osc(type, f, t, dur, dest) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur); return o; }
  kick(t) {
    const d = this.style === 'trap' ? 0.3 : 0.24, o = this.osc('sine', 160, t, d, this.env(this.drums, t, 1, d)); o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
    this.play('kit_kick', { t, gain: 0.5, bus: this.drums });
  }
  hiss(t, dur, peak, type, f) { const s = this.ctx.createBufferSource(), q = this.ctx.createBiquadFilter(); s.buffer = this.noise; q.type = type; q.frequency.value = f; s.connect(q); q.connect(this.env(this.drums, t, peak, dur)); s.start(t, Math.random() * 0.5); s.stop(t + dur); }
  snare(t) { this.hiss(t, 0.17, 0.5, 'highpass', 1400); this.osc('triangle', 190, t, 0.1, this.env(this.drums, t, 0.5, 0.1)); this.play('kit_snare', { t, gain: 0.6, bus: this.drums }); }
  hat(t, v) { this.hiss(t, 0.045, 0.22 * v, 'highpass', 8000); }
  bass(t, n) {
    const trap = this.style === 'trap', hyper = this.style === 'hyper', d = trap ? 0.95 : hyper ? 0.14 : 0.26, f = hz(n) / 2, e = this.env(this.bassBus, t, trap ? 1 : 0.75, d);
    if (hyper) { const q = this.ctx.createBiquadFilter(); q.frequency.value = 900; q.connect(e); this.osc('sawtooth', f, t, d, q); this.osc('square', f * 1.005, t, d, q); }
    else { const o = this.osc('sine', trap ? f * 1.5 : f, t, d, e); if (trap) o.frequency.exponentialRampToValueAtTime(f, t + 0.05); this.osc('triangle', f, t, d, this.env(this.bassBus, t, 0.35, d)); }
  }
  stab(t, n, d) { const q = this.ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = this.style === 'hyper' ? 6000 : 1900; q.connect(this.env(this.synth, t, 0.22, d)); this.osc('sawtooth', hz(n), t, d, q); this.osc('sawtooth', hz(n) * 1.008, t, d, q); }
  // The long "Smeethaaaa" retuned to A3 and looped, so it plays like a keyboard.
  choir(t, n, d) { const s = this.play('inst_smeetha', { t, rate: 2 ** (n / 12), gain: 0.45, bus: this.synth }); if (s) { s.loop = true; s.loopStart = 0.15; s.loopEnd = s.buffer.duration - 0.05; s.stop(t + d); } }
  lead(i, t) { const m = [0, null, 3, null, 7, null, 12, 10, null, 7, null, 3, 5, null, 3, null][i]; if (m !== null) this.play('inst_smeetha', { t, rate: 2 ** ((m + 12) / 12), gain: 0.7, bus: this.synth, max: this.stepDur * 1.8 }); }
}
