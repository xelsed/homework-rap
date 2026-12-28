// Homework Rap audio engine. Plain Web Audio, no libraries.
// Every vocal line is rendered offline on a BASE_BPM grid, so a style can play it at
// bpm / BASE_BPM: trap gets deep and slow, hyperpop gets chipmunked. Each style's bpm is the
// exact ratio of its key shift, so the sped-up voices and the band stay in the same key.
import { fetchBytes } from './util.js?v=21';

export const BASE_BPM = 92;
const BAR = 240 / BASE_BPM; // seconds of source audio per bar
const inKey = (key) => ({ key, bpm: BASE_BPM * 2 ** (key / 12) });

export const STYLES = {
  dad: {
    ...inKey(0), swing: 0.16,
    kick:  'x.....x...x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx', mouth: '..x...x...x...x.',
    bass:  [0, null, null, 0, null, null, 3, null, 5, null, null, 5, null, 3, null, null],
    chords: [[0, 3, 7], [0, 3, 7], [5, 8, 12], [3, 7, 10]],
  },
  trap: {
    vox: 2.1, ...inKey(-3), tuned: true, swing: 0,
    kick:  'x......x..x.....', snare: '........x.......', hat: 'xxxxxxrxxxxxrxRx', mouth: '....x.......x...',
    bass:  [0, null, null, null, null, null, null, 0, null, null, -4, null, null, null, null, null],
    chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 3, 7]],
  },
  hyper: {
    vox: 1.25, ...inKey(4), tuned: true, swing: 0,
    kick:  'x...x...x...x.x.', snare: '....x.......x...', hat: '..x...x...x...x.', mouth: 'x.xx.xx.x.xx.xxx', clap: '....x.......x...',
    bass:  [0, null, 0, 0, null, 0, null, 0, 0, null, 0, 0, null, 0, 12, 0],
    chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10]],
  },
  win: {
    vox: 1.15, ...inKey(2), tuned: true, swing: 0,
    kick:  'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', mouth: '..x..x....x..x..', clap: '....x.......x...',
    bass:  [null, null, 0, null, null, null, 0, 12, null, null, 0, null, null, 0, 12, null], roots: [0, -4, 3, -2],
    chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10]],
  },
};

const LEAD = [0, null, 3, null, 7, null, 12, 10, null, 7, null, 3, 5, null, 3, null];
// What the band plays on 16th i of bar B. One answer, used for the sound (playStep) and for the pictures (stage.js).
export function hitsAt(style, B, i, chord) {
  const S = STYLES[style], on = (p) => p[i] !== '.', full = B.drums !== 0, dad = style === 'dad', win = style === 'win';
  return {
    kick: full && on(S.kick), snare: full && on(S.snare), hat: full && on(S.hat) ? { r: 3, R: 4 }[S.hat[i]] || 1 : 0, // hat: strokes in the roll
    mouth: full && on(S.mouth), clap: full && !!S.clap && on(S.clap),
    bass: full && S.bass[i] !== null ? S.bass[i] + (S.roots ? S.roots[chord] : chord === 2 && dad ? 5 : 0) : null,
    stab: dad ? i === 0 || i === 6 : style === 'hyper' ? i % 4 === 2 : win && [0, 3, 6, 10, 14].includes(i), choir: style === 'trap' && i === 0,
    lead: B.lead ? LEAD[i] : null, horn: B.horn === i && (dad || win),
  };
}

export class Engine {
  constructor() {
    this.buffers = {}; this.meta = {}; this.rootHz = 110; this.latched = null; this.fresh = false; this.style = 'dad'; this.nextStyle = null;
    this.playing = false; this.bar = 0; this.step = 0; this.song = [];
    this.rapper = true; this.seq = []; this.nag = 0; this.mix = 0; this.ducked = false;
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
    // Levels set from measurement (tools note in README): voices sit about 4 dB above the band.
    this.drums = g(); this.bassBus = g(); this.synth = g(); this.vox = g(); this.pads = g(1.7); this.setMix(this.mix, true);
    const sum = g(0.8);

    // Robot: ring modulator across all voices.
    this.ringDry = g(1); this.ringWet = g(0);
    const ring = g(0); this.ringOsc = c.createOscillator(); this.ringOsc.frequency.value = 55; this.ringOsc.connect(ring.gain); this.ringOsc.start();
    for (const b of [this.vox, this.pads]) { b.connect(this.ringDry); b.connect(ring); }
    ring.connect(this.ringWet); this.ringDry.connect(sum); this.ringWet.connect(sum);

    // Echo throw.
    this.echoSend = g(0); this.echo = c.createDelay(2); const fb = g(0.45), ef = c.createBiquadFilter();
    ef.type = 'highpass'; ef.frequency.value = 500;
    this.ringDry.connect(this.echoSend); this.ringWet.connect(this.echoSend);
    this.echoSend.connect(this.echo); this.echo.connect(ef); ef.connect(fb); fb.connect(this.echo); ef.connect(sum);

    for (const b of [this.drums, this.bassBus, this.synth]) b.connect(sum);

    // Phone speakers drop everything under 200 Hz: add the bass line's upper harmonics, which the ear reads as bass.
    const drive = c.createWaveShaper(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), harm = g(0.34);
    drive.curve = Float32Array.from({ length: 2048 }, (_, i) => Math.tanh(3.5 * (i / 1023.5 - 1) + 0.5) - Math.tanh(0.5)); drive.oversample = '2x';
    hp.type = 'highpass'; hp.frequency.value = 170; lp.type = 'lowpass'; lp.frequency.value = 1800;
    this.bassBus.connect(drive); drive.connect(hp); hp.connect(lp); lp.connect(harm); harm.connect(sum);

    // Finger-controlled filter, then bit crusher.
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000;
    sum.connect(this.filter);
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
    // Limiter, then a soft ceiling just under full scale so nothing ever clips hard.
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    const ceil = c.createWaveShaper(); ceil.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1, a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); });
    const pre = g(0.8); this.out = g(1); comp.connect(pre); pre.connect(lim); lim.connect(ceil); ceil.connect(this.out);
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 512; this.analyser.smoothingTimeConstant = 0.7;
    this.out.connect(this.analyser); this.out.connect(c.destination);

    const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.syncTempo();
    // Phone calls and Siri interrupt the context; pick the song up again afterwards.
    c.onstatechange = () => { if (this.playing) this.wake(); this.emit('ctx', c.state); };
  }
  wake() { const c = this.ctx; if (c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {}); }

  // Missing or broken files are skipped (that voice stays silent); only a total failure throws.
  // Files marked `lazy` (the autotuned twins) load in the background after the song can already start.
  async load(manifest, progress) {
    this.meta = manifest.files; let done = 0;
    const all = Object.keys(manifest.files), first = all.filter((id) => !manifest.files[id].lazy), later = all.filter((id) => manifest.files[id].lazy);
    const get = async (id) => {
      const f = manifest.files[id], data = await fetchBytes(f.src);
      let b = await new Promise((ok, no) => this.ctx.decodeAudioData(data, ok, no));
      // Some browsers keep the AAC encoder's 1024-sample lead-in at the front of the sound. The build pads every
      // .m4a to whole frames, so a decoded file longer than the manifest says still has it: cut it to stay on the beat.
      const head = f.src.endsWith('.m4a') ? 1024 : f.src.endsWith('.mp3') ? 1105 : 0;
      if (head && b.duration - f.dur > 0.02) {
        const cut = Math.round((head / 24000) * b.sampleRate), t = this.ctx.createBuffer(b.numberOfChannels, b.length - cut, b.sampleRate);
        for (let ch = 0; ch < b.numberOfChannels; ch++) t.copyToChannel(b.getChannelData(ch).subarray(cut), ch);
        b = t; this.trimmed = (this.trimmed || 0) + 1;
      }
      this.buffers[id] = b;
    };
    // Eight at a time, so the 15-second limit times a download and not its place in the queue.
    const fetchAll = async (ids, tick) => {
      const queue = ids.filter((id) => !this.buffers[id]); let failed = 0; // failures in a row
      ids.forEach((id) => { if (this.buffers[id]) tick?.(); });
      const worker = async () => {
        while (queue.length && failed < 8) {
          const id = queue.shift();
          try { await get(id).catch(() => get(id)); failed = 0; } catch (e) { failed++; console.warn(id, e); }
          tick?.();
        }
      };
      await Promise.all(Array.from({ length: 8 }, worker));
      if (failed >= 8) throw new Error('The connection is gone'); // what did arrive is kept for the next try
    };
    await this.renderHorn().catch((e) => console.warn(e));
    await fetchAll(first, () => progress?.(++done / first.length));
    if (first.length && !first.some((id) => this.buffers[id])) throw new Error('No audio could be loaded');
    fetchAll(later).catch((e) => console.warn(e));
  }

  get S() { return STYLES[this.style]; }
  get stepDur() { return 60 / this.S.bpm / 4; }
  syncTempo() {
    this.echo.delayTime.value = this.stepDur * 3;
    this.stDelay.delayTime.value = this.stepDur;
  }

  setStyle(s) { if (this.playing) this.nextStyle = s; else { this.style = s; this.nextStyle = null; if (this.ctx) this.syncTempo(); } this.emit('style', s); }

  start(bar = 0) {
    this.stop(true); this.playing = true; this.bar = bar % this.song.length; this.step = 0;
    this.fresh = true; this.latched = this.nextStyle; this.wake();
    const pickup = Math.max(0, ...(this.song[this.bar].vox || []).map((v) => (v.at ? 0 : this.meta[v.id]?.lead || 0)));
    this.nextT = this.ctx.currentTime + 0.08 + pickup / (this.S.bpm / BASE_BPM);
    this.timer = setInterval(() => this.tick(), 25); this.tick(); this.emit('state', true);
  }
  stop(quiet) {
    clearInterval(this.timer); this.playing = false; this.events = [];
    for (const v of this.voices) { try { v.stop(); } catch {} }
    this.voices.clear(); if (!quiet) this.emit('state', false);
  }

  tick() {
    const c = this.ctx;
    // After the tab was hidden, skip whole steps instead of firing a burst; the grid stays aligned with voices already playing.
    const late = c.currentTime - this.nextT;
    if (late > 0.3) { for (let n = Math.ceil((late + 0.05) / this.stepDur); n > 0; n--) this.advance(); this.events = []; this.fresh = true; this.latched = this.nextStyle; }
    while (this.nextT < c.currentTime + 0.14) {
      if (this.step === 0 && this.latched) {
        this.style = this.latched; if (this.nextStyle === this.latched) this.nextStyle = null;
        this.latched = null; this.syncTempo();
      }
      this.playStep(this.step, this.nextT + this.swing(this.step));
      this.advance();
    }
    while (this.events.length && this.events[0].t <= c.currentTime) this.emit('step', this.events.shift());
  }
  swing(i) { return i % 2 ? this.stepDur * this.S.swing : 0; }
  advance() { this.nextT += this.stepDur; if (++this.step === 16) { this.step = 0; this.bar = (this.bar + 1) % this.song.length; } }

  playStep(i, t) {
    const S = this.S, B = this.song[this.bar] || {}, chord = (B.ch ?? this.bar) % 4, H = hitsAt(this.style, B, i, chord);
    H.seq = this.seq.reduce((m, tr, k) => (tr.steps[i] ? m | (1 << k) : m), 0); // beat-lab tracks, one bit each
    H.heckle = this.nag >= 3 && this.rapper && i === 14 && this.bar % 2 ? ['clip_homework', 'clip_do', 'clip_no'][this.bar % 3] : null;
    this.events.push({ t, step: i, bar: this.bar, kick: H.kick, info: B, style: this.style, hits: H });
    if (H.kick) this.kick(t);
    if (H.snare) this.snare(t);
    for (let k = 0; k < H.hat; k++) this.hat(t + (k * this.stepDur) / H.hat, H.hat > 1 ? 0.5 : i % 4 ? 0.55 : 0.9);
    if (H.mouth) this.play('kit_hat', { t, gain: 0.3, bus: this.drums });
    if (H.clap) this.play('kit_clap', { t, gain: 0.45, bus: this.drums });
    if (H.bass !== null) this.bass(t, H.bass);
    const ch = S.chords[chord], ring = { dad: i ? 0.12 : 0.3, hyper: 0.14, win: i ? 0.16 : 0.32 }[this.style];
    if (H.stab) ch.forEach((n) => this.stab(t, n + 12, ring));
    if (H.choir) ch.forEach((n) => this.choir(t, n, this.stepDur * 15));
    if (H.lead !== null) this.lead(H.lead, t);
    if (H.horn) this.airhorn(t, 0.4);

    // Voices are scheduled one step ahead, which leaves room for their pickups before the beat.
    if (this.fresh) { this.fresh = false; this.voxAt(this.bar, i, t, this.style, true); }
    const nt = this.nextT + this.stepDur;
    if (i < 15) this.voxAt(this.bar, i + 1, nt + this.swing(i + 1), this.style);
    else {
      this.latched = this.nextStyle; const to = this.latched || this.style, change = to !== this.style;
      if (change) this.hush(nt);
      this.voxAt((this.bar + 1) % this.song.length, 0, nt, to, change);
    }
    this.seq.forEach((tr) => { if (tr.steps[i]) this.play(tr.id, { t, rate: tr.rate * (tr.id === 'inst_smeetha' ? 2 ** (S.key / 12) : 1), bus: this.pads, gain: 0.8, max: this.stepDur * 4 }); });
    if (H.heckle) this.play(H.heckle, { t, rate: 1.5, gain: 0.5, bus: this.pads, max: 0.4 });
  }

  // Song voices for one step. `resume` picks up the second bar of a two-bar line after a seek or style change.
  voxAt(bar, i, t, style, resume) {
    if (!this.rapper) return;
    const S = STYLES[style], speed = S.bpm / BASE_BPM, B = this.song[bar] || {};
    const sing = (v, skip = 0) => {
      const id = S.tuned && this.buffers[v.id + '_t'] ? v.id + '_t' : v.id, lead = this.meta[id]?.lead ?? this.meta[v.id]?.lead ?? 0;
      const s = this.play(id, { t, rate: (v.rate || 1) * speed, gain: (v.gain ?? 1) * (S.vox || 1), bus: this.vox, max: v.max ? (v.max * 15) / S.bpm : 0, align: true, lead: skip ? 0 : lead, offset: skip ? skip + lead : 0 });
      if (s) s.isVox = true;
    };
    for (const v of B.vox || []) if ((v.at || 0) === i) sing(v);
    if (resume && B.cont && i === 0) for (const v of this.song[bar - 1]?.vox || []) if (!v.at) sing(v, BAR);
  }
  hush(t = this.ctx.currentTime) { for (const s of this.voices) if (s.isVox) { s.amp.gain.cancelScheduledValues(t); s.amp.gain.setTargetAtTime(0, t, 0.01); s.stop(t + 0.06); } }

  // `align` keeps a late start on the grid by skipping into the buffer; `lead` is the pickup before the beat.
  play(id, { t = 0, rate = 1, gain = 1, bus = this.pads, max = 0, offset = 0, lead = 0, align = false, reverse = false, scratch = false } = {}) {
    let b = this.buffers[id]; if (!b) return null;
    if (reverse) b = this.reversed(id); if (scratch) b = this.scratched(id);
    const c = this.ctx, now = c.currentTime; t = (t || now) - lead / rate;
    if (t < now) { if (align) offset += (now - t) * rate; t = now; }
    if (offset >= b.duration) return null;
    const s = c.createBufferSource(), g = s.amp = c.createGain(); s.buffer = b; s.playbackRate.value = rate;
    if (max || offset) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); } else g.gain.setValueAtTime(gain, t);
    s.connect(g); g.connect(bus); if (max && id === 'inst_smeetha' && !reverse && !scratch) s.loop = true;
    s.start(t, offset);
    if (max) { g.gain.setValueAtTime(gain, t + Math.max(0.005, max * 0.8)); g.gain.linearRampToValueAtTime(0, t + Math.max(0.01, max)); s.stop(t + Math.max(0.01, max)); }
    this.voices.add(s); s.onended = () => { this.voices.delete(s); g.disconnect(); };
    return s;
  }
  reversed(id) {
    const k = id + '~rev'; if (this.buffers[k]) return this.buffers[k];
    const b = this.buffers[id], r = this.ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate);
    for (let ch = 0; ch < b.numberOfChannels; ch++) r.copyToChannel(Float32Array.from(b.getChannelData(ch)).reverse(), ch);
    return (this.buffers[k] = r);
  }
  // DJ scratch: resample the clip along a hand moving a record back and forth, then let it play out.
  scratched(id) {
    const k = id + '~scr'; if (this.buffers[k]) return this.buffers[k];
    const b = this.buffers[id], src = b.getChannelData(0), sr = b.sampleRate, unit = 15 / BASE_BPM;
    let peak = 0, on = 0; for (let i = 0; i < src.length; i++) peak = Math.max(peak, Math.abs(src[i]));
    while (on < src.length - 1 && Math.abs(src[on]) < peak * 0.12) on++;
    const reach = Math.min(0.34 * sr, (src.length - on) * 0.8); // how much record passes under the needle
    const moves = [[2, 0, 1], [1, 1, 0.1], [1, 0.1, 0.8], [0.5, 0.8, 0.2], [0.5, 0.2, 0.8], [0.5, 0.8, 0.2], [0.5, 0.2, 1], [2, 1, 0]]; // 16th notes, from, to
    const head = Math.round(8 * unit * sr), tail = Math.min(src.length - on, 3 * sr), r = this.ctx.createBuffer(1, head + tail, sr), d = r.getChannelData(0);
    let at = 0;
    for (const [len, a, z] of moves) {
      const end = Math.min(head, at + Math.round(len * unit * sr)), n = end - at;
      for (let i = 0; i < n; i++) {
        const p = i / n, pos = on + reach * (a + (z - a) * (0.5 - Math.cos(Math.PI * p) / 2)), j = Math.floor(pos), f = pos - j;
        d[at + i] = ((src[j] || 0) * (1 - f) + (src[j + 1] || 0) * f) * Math.min(1, Math.sin(Math.PI * p) * 2.5); // silent where the hand turns
      }
      at = end;
    }
    for (let i = 0; i < tail; i++) d[head + i] = src[on + i] * Math.min(1, i / 200, (tail - i) / 400);
    return (this.buffers[k] = r);
  }

  // Plays one "How it works" example, always in the plain dad-rap key and tempo.
  demo({ id, beat, bars = 2, notes } = {}) {
    this.stop(); const was = this.style, d = 15 / BASE_BPM, lead = this.meta[id]?.lead || 0, t0 = this.ctx.currentTime + 0.1 + (beat ? lead : 0);
    this.wake(); this.style = 'dad';
    if (beat) {
      const S = STYLES.dad;
      for (let i = 0; i < bars * 16; i++) {
        const k = i % 16, t = t0 + i * d + this.swing(k);
        if (S.kick[k] === 'x') this.kick(t); if (S.snare[k] === 'x') this.snare(t); if (S.hat[k] === 'x') this.hat(t, k % 4 ? 0.55 : 0.9);
      }
    }
    if (notes?.length) notes.forEach((n, i) => this.play(id, { t: t0 + i * 2 * d, rate: 2 ** (n / 12), max: d * (i === notes.length - 1 ? 8 : 2) }));
    else this.play(id, { t: t0, lead: beat ? lead : 0, align: true });
    this.style = was;
  }

  // Next 16th note while the beat is running, otherwise now.
  quantized() {
    const now = this.ctx.currentTime; if (!this.playing) return now;
    let t = this.nextT; while (t - this.stepDur > now) t -= this.stepDur; return t;
  }
  pad(id, mode = 'plain') {
    const t = this.quantized(), d = this.stepDur;
    this.emit('pad', { id, mode, t, steps: mode === 'chop' ? [0, 1, 2, 3, 4, 6, 8] : mode === 'stairs' ? [0, 2, 4, 6, 8, 10, 12, 14] : [0] }); // steps: 16ths after t
    if (mode === 'chop') { [0, 1, 2, 3, 4, 6].forEach((k) => this.play(id, { t: t + k * d, max: k < 4 ? d : d * 2 })); this.play(id, { t: t + 8 * d }); return; }
    const o = { t }; if (mode === 'chip') o.rate = 1.7; if (mode === 'monster') o.rate = 0.6; if (mode === 'reverse') o.reverse = true;
    if (mode === 'scratch') { o.scratch = true; o.rate = this.S.bpm / BASE_BPM; }
    if (mode === 'stairs') { [0, 3, 7, 12, 7, 3, 0, 0].forEach((n, k) => this.play(id, { t: t + k * 2 * d, rate: 2 ** (n / 12), max: 2 * d })); return; }
    this.play(id, o);
  }

  ramp(p, v, s = 0.02) { p.cancelScheduledValues(this.ctx.currentTime); p.setTargetAtTime(v, this.ctx.currentTime, s); }
  // Voices against the band: -1 is 6 dB more voice and 6 dB less band, 1 the reverse, 0 the measured balance.
  setMix(m, now) {
    this.mix = m; const up = 2 ** m; this.voxLevel = 2.6 / up; if (!this.ctx) return;
    const set = (bus, v) => { if (now) bus.gain.value = v; else this.ramp(bus.gain, v); };
    set(this.drums, 0.5 * up); set(this.bassBus, 0.36 * up); set(this.synth, 0.3 * up); set(this.vox, this.voxLevel * (this.ducked ? 0.25 : 1));
  }
  duck(on) { this.ducked = on; if (this.ctx) this.ramp(this.vox.gain, this.voxLevel * (on ? 0.25 : 1), on ? 0.05 : 0.1); } // the song's voices step back for an interruption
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
  hz(semi) { return this.rootHz * 2 ** ((this.S.key + semi) / 12); }
  env(bus, t, peak, dur) { const g = this.ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.connect(bus); return g; }
  osc(type, f, t, dur, dest) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur); this.track(o); return o; }
  track(s) { this.voices.add(s); s.onended = () => this.voices.delete(s); }
  kick(t) {
    const d = this.style === 'trap' ? 0.3 : 0.24, o = this.osc('sine', 160, t, d, this.env(this.drums, t, 1, d)); o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
    // Knock and click: the part of the kick a phone speaker can actually play.
    const k = this.osc('triangle', 420, t, 0.07, this.env(this.drums, t, 0.4, 0.07)); k.frequency.exponentialRampToValueAtTime(190, t + 0.05);
    this.hiss(t, 0.014, 0.35, 'bandpass', 2800);
    this.play('kit_kick', { t, gain: 0.5, bus: this.drums });
    if (this.buffers.drum_kick && this.style !== 'trap') this.play('drum_kick', { t, gain: 0.85, bus: this.drums }); // a real drum on top
  }
  hiss(t, dur, peak, type, f) { const s = this.ctx.createBufferSource(), q = this.ctx.createBiquadFilter(); s.buffer = this.noise; q.type = type; q.frequency.value = f; s.connect(q); q.connect(this.env(this.drums, t, peak, dur)); s.start(t, Math.random() * 0.5); s.stop(t + dur); this.track(s); }
  snare(t) {
    if (this.buffers.drum_snare) this.play('drum_snare', { t, gain: this.style === 'dad' ? 0.8 : 0.5, bus: this.drums });
    if (this.style === 'win') { [0, 0.011, 0.023].forEach((d, i) => this.hiss(t + d, i === 2 ? 0.16 : 0.02, 0.75, 'bandpass', 1500)); this.play('kit_snare', { t, gain: 0.4, bus: this.drums }); return; }
    this.hiss(t, 0.17, 0.5, 'highpass', 1400); this.osc('triangle', 190, t, 0.1, this.env(this.drums, t, 0.5, 0.1)); this.play('kit_snare', { t, gain: 0.6, bus: this.drums });
  }
  hat(t, v) { this.hiss(t, 0.045, 0.22 * v, 'highpass', 8000); if (this.buffers.drum_hat && this.style === 'dad') this.play('drum_hat', { t, gain: 0.3 * v, bus: this.drums }); }
  bass(t, n) {
    const trap = this.style === 'trap', hyper = this.style === 'hyper' || this.style === 'win', d = trap ? 0.95 : hyper ? 0.14 : 0.26, f = this.hz(n) / 2, e = this.env(this.bassBus, t, trap ? 1 : 0.75, d);
    if (hyper) { const q = this.ctx.createBiquadFilter(); q.frequency.value = 900; q.connect(e); this.osc('sawtooth', f, t, d, q); this.osc('square', f * 1.005, t, d, q); }
    else { const o = this.osc('sine', trap ? f * 1.5 : f, t, d, e); if (trap) o.frequency.exponentialRampToValueAtTime(f, t + 0.05); this.osc('triangle', f, t, d, this.env(this.bassBus, t, 0.35, d)); }
  }
  stab(t, n, d) { const q = this.ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = { hyper: 6000, win: 4200 }[this.style] || 1900; q.connect(this.env(this.synth, t, 0.22, d)); this.osc('sawtooth', this.hz(n), t, d, q); this.osc('sawtooth', this.hz(n) * 1.008, t, d, q); }
  // The long "Smeethaaaa", tuned to 2 x rootHz and seamlessly looped, so it plays like a keyboard.
  choir(t, n, d) { this.play('inst_smeetha', { t, rate: 2 ** ((this.S.key + n) / 12), gain: 0.45, bus: this.synth, max: d }); }
  lead(m, t) { this.play('inst_smeetha', { t, rate: 2 ** ((this.S.key + m + 12) / 12), gain: 0.7, bus: this.synth, max: this.stepDur * 1.8 }); }

  // ---- rewards: heard when a task is ticked, playing or not. They need init() but no loaded files (the roll does). ----
  // A small bell, n steps up the minor scale the current style is in. Not in `voices`, so the victory's stop() lets it ring.
  chime(n = 0) {
    const c = this.ctx; if (!c) return; this.wake();
    const k = Math.max(0, Math.min(14, n)), f = this.hz([0, 2, 3, 5, 7, 8, 10][k % 7] + 12 * Math.floor(k / 7) + 24), t = c.currentTime + 0.07; // with the pen stroke
    for (const [m, peak, dur] of [[1, 0.2, 0.7], [2, 0.09, 0.4], [3.01, 0.04, 0.2]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; o.connect(g); g.connect(this.pads);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.start(t); o.stop(t + dur); o.onended = () => g.disconnect();
    }
  }
  // Snare roll, quiet to loud and ever faster. Returns a function that cuts it off.
  roll(dur = 1.2) {
    const c = this.ctx, id = ['drum_snare', 'kit_snare'].find((k) => this.buffers[k]); if (!c || !id) return () => {};
    this.wake(); const hits = [], t0 = c.currentTime + 0.02;
    for (let t = 0, gap = 0.12; t < dur; t += gap, gap = Math.max(0.036, gap * 0.9)) hits.push(this.play(id, { t: t0 + t, gain: 0.12 + 0.6 * (t / dur) ** 1.6, bus: this.drums, max: 0.16 }));
    return () => { const now = c.currentTime; for (const s of hits) { if (!s) continue; s.amp.gain.cancelScheduledValues(now); s.amp.gain.setTargetAtTime(0, now, 0.012); try { s.stop(now + 0.05); } catch {} } };
  }

  airhorn(t = 0, gain = 0.7) { return this.play('fx_airhorn', { t, gain, rate: 2 ** (this.S.key / 12) }); }
  // Dancehall air horn, synthesised once into a buffer so every pad mode works on it too.
  async renderHorn() {
    if (this.buffers.fx_airhorn) return;
    const sr = this.ctx.sampleRate, c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(sr * 1.5), sr);
    let f = this.rootHz * 4; if (f > 620) f /= 2;
    const drive = c.createWaveShaper(), hp = c.createBiquadFilter(), body = c.createBiquadFilter(), lp = c.createBiquadFilter(), vol = c.createGain();
    drive.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(3 * (i / 511.5 - 1)));
    hp.type = 'highpass'; hp.frequency.value = 380; body.type = 'peaking'; body.frequency.value = 1500; body.gain.value = 7; lp.type = 'lowpass'; lp.frequency.value = 5500; vol.gain.value = 0.4;
    drive.connect(hp); hp.connect(body); body.connect(lp); lp.connect(vol); vol.connect(c.destination);
    for (const [t, d] of [[0, 0.11], [0.163, 0.11], [0.326, 0.11], [0.489, 0.85]]) {
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 0.008); g.gain.setValueAtTime(0.28, t + d * 0.75); g.gain.linearRampToValueAtTime(0, t + d); g.connect(drive);
      for (const m of [1, 1.009, 1.5, 0.996]) {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * m * 0.93, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.025);
        o.frequency.setValueAtTime(f * m, t + d * 0.7); o.frequency.exponentialRampToValueAtTime(f * m * 0.94, t + d); o.connect(g); o.start(t); o.stop(t + d);
      }
    }
    this.buffers.fx_airhorn = await new Promise((ok, no) => { c.oncomplete = (e) => ok(e.renderedBuffer); c.startRendering()?.catch?.(no); });
  }
}
