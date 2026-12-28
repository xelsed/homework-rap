// Pixel stage. Owns the <canvas id="screen"> (96x96, scaled up with image-rendering: pixelated).
// Contract with app.js: createStage(canvas, engine) -> { flash(), confetti(frames), setVictory(on) }.
// Pipeline: scenes are drawn in grey on a hidden 96x96 canvas, then ordered-dithered to a 4-ink palette.
// Preview without sound: ?stagedemo=1 cycles every scene; ?stagedemo=Hook (or idle, Victory, ...) holds one; &nag=0-4.
const N = 96, TAU = Math.PI * 2;
const RAMP = {
  dad: [[29, 42, 91], [210, 35, 31], [247, 196, 72], [255, 246, 207]],
  trap: [[10, 18, 15], [43, 82, 68], [240, 180, 41], [241, 239, 226]],
  hyper: [[58, 10, 107], [91, 31, 255], [255, 92, 190], [255, 240, 120]],
  win: [[20, 40, 120], [255, 120, 40], [255, 214, 64], [255, 255, 255]],
  alarm: [[52, 6, 20], [196, 22, 30], [255, 138, 36], [255, 240, 200]], // swaps in when Dad is very annoyed
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// Greys: whole numbers land on one flat ink, halves dither between two inks.
const TONE = { 0: '#202020', 0.5: '#404040', 1: '#606060', 1.5: '#808080', 2: '#a0a0a0', 2.5: '#c0c0c0', 3: '#e0e0e0' };
const DEMO = ['idle', 'Intro', 'Dad sings', 'Hook', 'AI Dad raps', 'Breakdown', 'Outro', 'Victory'];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mod = (v, n) => ((v % n) + n) % n;
const hash = (n) => mod(Math.sin(n * 127.1) * 43758.5453, 1);

function query(name) { // own URL first, then the preview frame's URL
  const own = new URLSearchParams(location.search).get(name);
  if (own) return own;
  try { return new URLSearchParams(window.parent.location.search).get(name); } catch { return null; }
}

export function createStage(canvas, E) {
  const screen = canvas.getContext('2d'), work = document.createElement('canvas'), tiny = document.createElement('canvas');
  work.width = work.height = N; tiny.width = tiny.height = 48;
  const g = work.getContext('2d', { willReadFrequently: true }), tg = tiny.getContext('2d');
  g.imageSmoothingEnabled = false;
  const out = screen.createImageData(N, N), px = new Uint32Array(out.data.buffer);
  const inks = {}; for (const k in RAMP) inks[k] = Uint32Array.from(RAMP[k], ([r, gr, b]) => (255 << 24 | b << 16 | gr << 8 | r) >>> 0);
  const shade = Float32Array.from({ length: N }, (_, y) => 1 - clamp((y - 58) / 26) * 0.8); // calm floor for the lyric
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pics = [1, 2, 3, 4, 5].map((n) => { const i = new Image(); i.src = `img/photo${n}.png`; return i; });
  const freq = new Uint8Array(256), stars = Array.from({ length: 44 }, (_, i) => ({ x: hash(i + 1), y: hash(i + 60), z: 0.2 + hash(i + 120) * 0.8 }));
  const bits = Array.from({ length: 90 }, () => ({ on: false, x: 0, y: 0, v: 0, c: 0, p: 0 }));
  const grad = (y0, y1, a, b) => { const l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, TONE[a]); l.addColorStop(1, TONE[b]); return l; };
  const NIGHT = grad(0, 62, 0, 1.5), SUNSET = grad(0, 58, 1, 2.5), SPACE = grad(0, 96, 0, 0.5);
  const PLANET = g.createLinearGradient(52, 12, 88, 46); PLANET.addColorStop(0, TONE[3]); PLANET.addColorStop(1, TONE[0]);

  const startBtn = document.getElementById('start');
  const demo = query('stagedemo'), demoNag = clamp(+query('nag') || 0, 0, 4);
  let last = 0, t = 0, dt = 0, beat = 0, ph = 0, stepAt = 0, stepNo = 0, stepDur = 0.163, bars = 0, bar = 0;
  let kick = 0, snap = 0, flash = 0, wipe = 0, party = 0, victory = false;
  let kickAt = -9, snapAt = -9, flashAt = -9, wipeAt = -9; // pulses are pure functions of time, so dropped frames never stretch them
  let sec = 'Intro', secBeat = 0, secFrom = 0, voice = 0, peak = 90, mouth = 0, nag = 0, style = 'dad', live = false, demoStep = -1;

  // ---------- beat clock ----------
  function onStep({ step, bar: b, kick: k, info }) {
    const now = performance.now() / 1000, gap = now - stepAt;
    if (gap > 0.05 && gap < 0.4) stepDur += (gap - stepDur) * 0.15;
    if (step <= stepNo || gap > 1.5) bars++;
    stepAt = now; stepNo = step; bar = b;
    if (k) kickAt = now;
    if (step === 4 || step === 12) snapAt = now;
    const s = info?.sec || 'Dad sings';
    if (s !== sec || (gap > 1.5 && !demo)) { sec = s; secFrom = bars * 4 + step / 4; if (!demo || demo === '1') wipeAt = now; }
  }
  E.on('step', onStep);
  function runDemo(now) {
    if (startBtn) startBtn.style.visibility = sec === 'idle' ? '' : 'hidden'; // as in a real playing song
    const want = Math.floor(now / 0.163);
    if (demoStep < 0) demoStep = want - 1;
    while (demoStep < want) {
      const n = ++demoStep, b = Math.floor(n / 16), s = n % 16;
      const name = demo === '1' ? DEMO[Math.floor(b / 2) % DEMO.length] : demo;
      onStep({ step: s, bar: b, kick: name !== 'Breakdown' && [0, 3, 6, 10].includes(s), info: { sec: name } });
    }
    for (let i = 0; i < 160; i++) freq[i] = clamp(0.35 + 0.3 * Math.sin(i * 0.4 + now * 5) + 0.25 * kick) * 230 * (1 - i / 260);
  }
  function listen() {
    if (demo) voice = Math.abs(Math.sin(t * 9) * Math.sin(t * 2.3));
    else if (live && E.analyser) {
      E.analyser.getByteFrequencyData(freq);
      let s = 0; for (let i = 4; i < 32; i++) s += freq[i]; // roughly 400 Hz to 3 kHz, where the voice is
      s /= 28; peak = Math.max(110, s, peak - dt * 12); voice = clamp((s - peak * 0.55) / (peak * 0.4));
    } else { voice = 0; if (!live) freq.fill(0); }
    mouth += (voice - mouth) * (voice > mouth ? 0.7 : 0.35);
  }

  // ---------- sprite helpers: local coordinates, origin at the feet, squash through sx/sy ----------
  let ox = 0, oy = 0, sx = 1, sy = 1, outline = false;
  const at = (x, y, a = 1, b = a) => { ox = Math.round(x); oy = Math.round(y); sx = a; sy = b; };
  const box = (x, y, w, h, c, o) => {
    const x0 = Math.round(ox + x * sx), y0 = Math.round(oy + y * sy), x1 = Math.round(ox + (x + w) * sx), y1 = Math.round(oy + (y + h) * sy);
    g.fillStyle = TONE[c]; g.fillRect(x0 - o, y0 - o, x1 - x0 + o * 2, y1 - y0 + o * 2);
  };
  const R = (x, y, w, h, c) => box(x, y, w, h, outline ? 0 : c, outline ? 1 : 0); // solid part, gets a dark outline
  const P = (x, y, w, h, c) => { if (!outline) box(x, y, w, h, c, 0); };          // detail, no outline
  const sprite = (fn, a, b, c, d) => { outline = true; fn(a, b, c, d); outline = false; fn(a, b, c, d); };
  const fill = (c) => { g.fillStyle = TONE[c] || c; g.fillRect(0, 0, N, N); };
  const disc = (x, y, r, c) => { g.fillStyle = TONE[c] || c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const hop = (off = 0) => (calm ? 0 : Math.sin(Math.PI * mod(beat + off, 1)));                    // 0 on the beat, up between beats
  const squash = (off = 0) => (calm ? 0 : Math.max(0, 1 - mod(beat + off, 1) * 5) * 0.14 - hop(off) * 0.05); // lands squashed, stretches in the air
  const blink = () => mod(t, 3.1) < 0.14;

  function bigDad(m, hand, look) { // bust, origin at the chin; m = jaw 0-8
    const mad = nag >= 2.5, shut = blink();
    R(-21, 4, 42, 40, 1); P(-5, 4, 10, 6, 3); P(-1, 10, 2, 30, 0);
    if (style === 'trap') for (let i = -3; i <= 3; i++) P(i * 4 - 1, 15 - Math.abs(i) * 2, 3, 3, 2);
    R(-30, 2 - hand, 7, 34 + hand, 1); R(-31, -7 - hand, 9, 9, 3); P(-28, -11 - hand, 3, 5, 3); // the hand moves
    R(-14, -28, 28, 28, 3); R(-17, -18, 3, 7, 3); R(14, -18, 3, 7, 3);
    P(-14, -8, 28, 8 + m * 0.6, 0); P(-10, m * 0.6, 20, 2, 0);
    P(-6, -6, 12, 1 + m, 1); if (m > 1.5) P(-5, -6, 10, 2, 3);
    R(-13, -38, 26, 10, 2); R(-18, -29, 26, 3, 2); P(-3, -36, 6, 4, 3);
    if (style === 'hyper') { R(-19, -24, 5, 13, 2); R(14, -24, 5, 13, 2); P(-13, -22, 26, 8, 0); P(-11 + mod(t * 20, 18), -21, 4, 6, 3); }
    else {
      const lens = style === 'trap' && !mad ? 0 : 3;
      for (const e of [-12, 2]) {
        P(e, -23, 10, 9, 0); P(e + 1, -22, 8, 7, lens);
        if (!lens) P(e + 2, -21, 3, 1, 3); else if (shut) P(e + 1, -19, 8, 1, 0); else P(e + 3 + look, -20, 3, 3 + (mad ? 1 : 0), 0);
      }
      P(-2, -21, 4, 2, 0);
      if (mad) for (let i = 0; i < 5; i++) { P(-11 + i * 2, -26 + i * 0.7, 2, 2, 0); P(9 - i * 2, -26 + i * 0.7, 2, 2, 0); }
    }
    P(-2, -14, 5, 4, 2);
  }
  function mic() { R(9, 3, 8, 7, 3); R(11, 0, 4, 9, 0); R(8, -6, 9, 7, 2); P(10, -5, 2, 2, 3); }
  function lilDad(up, m, walk) { // whole figure, about 36 high
    const a = walk ? Math.round(Math.sin(beat * Math.PI) * 3) : 0;
    R(-5 + a, -8, 4, 8, 0.5); R(1 - a, -8, 4, 8, 0.5); R(-6, -20, 12, 12, 1); P(-1, -19, 2, 10, 3);
    if (up) { R(-11, -31, 4, 13, 1); R(-11, -34, 4, 4, 3); R(7, -31, 4, 13, 1); R(7, -34, 4, 4, 3); }
    else { R(-10, -19, 3, 9, 1); R(-10, -11, 3, 3, 3); R(7, -19, 3, 9, 1); R(7, -11, 3, 3, 3); }
    R(-6, -32, 12, 12, 3); P(-6, -24, 12, 4, 0); P(-3, -23, 6, 1 + m, 1);
    R(-6, -36, 12, 5, 2); R(-8, -32, 11, 1, 2);
    P(-5, -30, 4, 4, 0); P(1, -30, 4, 4, 0); P(-4, -29, 2, 2, 3); P(2, -29, 2, 2, 3); P(-1, -29, 2, 1, 0);
  }
  function robot(pose, c, m, boss) { // pose 0-3, about 34 high
    const l = pose & 1, k = pose > 1;
    R(-6, -8, 4, l ? 6 : 8, c); R(2, -8, 4, l ? 8 : 6, c); R(-8, l ? -3 : -1, 6, 2, 3); R(2, l ? -1 : -3, 6, 2, 3);
    R(-11, l ? -28 : -18, 3, 10, c); R(8, l !== +k ? -18 : -28, 3, 10, c);
    P(-12, l ? -30 : -9, 5, 3, 3); P(7, l !== +k ? -9 : -30, 5, 3, 3);
    R(-7, -19, 14, 11, c); P(-5, -17, 10, 5, 0);
    for (let i = 0; i < 4; i++) { const h = 1 + Math.round((freq[4 + i * 9] / 255) * 3); P(-4 + i * 2, -13 - h, 1, h, 3); }
    R(-7, -30, 14, 11, c); P(-6, -28, 12, 5, 0); P(-4 + l, -27, 3, blink() ? 1 : 3, 3); P(1 + l, -27, 3, blink() ? 1 : 3, 3); P(-4, -22, 8, 1 + m * 2, 0);
    if (boss) { R(-7, -34, 14, 5, 1); R(-1, -30, 12, 1, 1); P(-4, -19, 2, 3, 3); P(-2, -16, 4, 2, 3); P(2, -19, 2, 3, 3); }
    else { R(-1, -34, 2, 4, 3); P(-2, -36, 4, 2, kick > 0.4 ? 3 : 2); }
  }
  function book(open) { // the homework, alive and hungry
    R(-5, -4, 3, 4, 0.5); R(2, -4, 3, 4, 0.5); R(-10, -13, 20, 9, 1); P(-8, -13 - open, 17, 3 + open, 3); P(-8, -12, 17, 1, 0);
    R(-10, -23 - open, 20, 9, 1); P(-6, -21 - open, 5, 5, 3); P(2, -21 - open, 5, 5, 3); P(-4, -19 - open, 2, 2, 0); P(4, -19 - open, 2, 2, 0);
    for (let i = 0; i < 4; i++) P(-7 + i * 4, -14 - open, 2, 2, 3);
  }
  function pencil() { R(-9, -2, 14, 4, 2); P(-9, 0, 14, 1, 1.5); R(5, -1, 4, 2, 3); P(8, -1, 2, 2, 0); R(-12, -2, 3, 4, 1); }

  // ---------- backgrounds, one per style ----------
  function burst(a, b, cx, cy) { // sunburst that clicks round on each beat
    fill(a); const turn = calm ? 0 : (Math.floor(beat) + 1 - (1 - clamp(ph * 3)) ** 3) * (TAU / 48);
    g.fillStyle = TONE[b]; g.beginPath();
    for (let i = 0; i < 12; i++) { const q = turn + (i * TAU) / 12; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(q) * 110, cy + Math.sin(q) * 110); g.lineTo(cx + Math.cos(q + TAU / 24) * 110, cy + Math.sin(q + TAU / 24) * 110); }
    g.fill();
  }
  function ring(cx, cy, c) { if (calm || kick < 0.08) return; g.strokeStyle = TONE[c]; g.lineWidth = 1 + kick * 4; g.beginPath(); g.arc(cx, cy, 24 + (1 - kick) * 46, 0, TAU); g.stroke(); }
  function backdrop() {
    if (style === 'trap') { // night city whose buildings are the equaliser
      fill(NIGHT); disc(76, 21, 9 + (calm ? 0 : kick * 2), 3); disc(72, 19, 7, 0.5);
      for (let i = 0; i < 9; i++) {
        const h = 16 + hash(i + 3) * 14 + (freq[3 + i * 9] / 255) * 16, x = i * 11 - 1; at(0, 0);
        P(x, 66 - h, 10, h + 30, 0); for (let y = 69 - h; y < 64; y += 5) for (let k = 0; k < 2; k++) if (hash(i * 31 + Math.round((y + h) * 7) + k + Math.floor(beat / 8)) > 0.45) P(x + 2 + k * 4, y, 2, 2, 2);
      }
      for (let i = 0; i < 14; i++) P(hash(i) * 96, mod(hash(i + 9) * 96 + (calm ? 0 : t * 70), 96), 1, 5, 1.5);
    } else if (style === 'hyper') { // endless tunnel plus warp stars
      const z = calm ? 0 : beat; fill(1);
      for (let i = 7; i >= 0; i--) { const r = 1.55 ** (i + mod(z, 2) / 2 * 2 - 1) * 3; if (r > 90) continue; at(48, 38); P(-r, -r, r * 2, r * 2, i % 2 ? 0.5 : 1); }
      for (const s of stars) { const d = mod(s.z - (calm ? 0 : t * 0.5), 1) + 0.08, X = 48 + (s.x - 0.5) * 26 / d, Y = 38 + (s.y - 0.5) * 26 / d; at(0, 0); P(X, Y, d < 0.35 ? 3 : 1, d < 0.35 ? 3 : 1, d < 0.35 ? 3 : 2); }
    } else {
      burst(1, 1.5, 48, 38);
      for (let i = 0; i < 16; i++) { const h = (freq[3 + i * 5] / 255) * 26; at(0, 0); P(i * 6, 66 - h, 5, h + 30, 2); }
    }
    ring(48, 38, style === 'trap' ? 1.5 : 2);
  }
  function starfield(speed) { at(0, 0); for (let i = 0; i < stars.length; i++) { const s = stars[i]; P(mod(s.x * 96 - (calm ? 0 : t * speed * s.z), 96), s.y * 70, s.z > 0.8 ? 2 : 1, s.z > 0.8 ? 2 : 1, hash(i + Math.floor(t * 1.5)) > 0.12 ? 1 + Math.round(s.z * 2) : 0.5); } }
  function bulbs() { at(0, 0); const o = Math.floor(calm ? 0 : beat * 2); for (let i = 0; i < 12; i++) P(2 + i * 8, 12, 4, 3, (i + o) % 3 ? 1 : 3); for (let i = 1; i < 7; i++) { P(2, 12 + i * 8, 4, 3, (i + o) % 3 ? 1 : 3); P(90, 12 + i * 8, 4, 3, (i + o) % 3 ? 1 : 3); } }

  // ---------- scenes ----------
  const SCENES = {
    idle() { // Dad peeks over the start button while robots herd the homework past underneath (the only strips the HTML leaves clear)
      burst(0, 0.5, 48, 34); bulbs();
      const p = mod(t, 7), peek = calm ? 1 : clamp(p * 2) * clamp((6.4 - p) * 2);
      const look = calm ? 0 : Math.round(Math.sin(t * 1.4) * 2);
      if (startBtn && !startBtn.hidden) { // hides behind the button, so clip him where it ends
        g.save(); g.beginPath(); g.rect(0, 0, N, 38); g.clip(); at(48, 36 + (1 - peek) * 26, 0.8); sprite(bigDad, 0, 0, look); g.restore();
      } else { at(48, 54); sprite(bigDad, 0, calm ? 0 : Math.floor(t * 2) % 2 * 3, look); } // paused: Dad waits, tapping
      for (let i = 0; i < 3; i++) {
        const x = calm ? 16 + i * 32 : mod(t * 12 + i * 44, 132) - 18, o = i * 0.33;
        if (i === 1) { at(x, 60 - hop(o) * 2, 0.65 + squash(o), 0.65 - squash(o)); sprite(book, calm ? 1 : hop(o) * 3); }
        else { at(x, 60 - hop(o) * 2, 0.55); sprite(robot, Math.floor(beat * 2 + i) % 2, 2, 0); }
      }
    },
    Intro() { // curtains part and Dad comes at you
      backdrop(); const open = clamp(secBeat / 5), s = 0.7 + clamp(secBeat / 8) * 0.9;
      at(48, 62 + s * 6 - hop() * 4, s * (1 + squash()), s * (1 - squash())); sprite(lilDad, secBeat > 5, mouth * 3, 1);
      const w = 48 * (1 - open) + 7; at(0, 0);
      for (let k = 0; k < 6; k++) { const a = (k * w) / 6, f = k % 2 ? 1 : 0.5; P(a, 0, w / 6 + 1, 96, f); P(96 - a - w / 6, 0, w / 6 + 1, 96, f); }
      P(0, 0, 96, 13, 1); for (let i = 0; i < 12; i++) P(i * 8 + 1, 13, 6, 3, 2);
    },
    'Dad sings'() {
      backdrop(); const sway = calm ? 0 : Math.sin(beat * Math.PI / (style === 'trap' ? 2 : 1)) * 3;
      if (style !== 'hyper') { g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(44, 0); g.lineTo(52, 0); g.lineTo(84 + sway * 2, 96); g.lineTo(12 + sway * 2, 96); g.fill(); }
      const q = squash(), jaw = mouth * 8;
      at(48 + sway, 54 - hop() * 2, 1 + q * 0.6, 1 - q * 0.6); sprite(bigDad, jaw, (calm ? 0 : snap * 10) + (Math.floor(beat) % 2) * 5, Math.round(sway / 2)); sprite(mic);
      for (let i = 0; i < 3; i++) { const p = mod(beat / 4 + i / 3, 1); if (p > 0.85 || !live) continue; at(76 + Math.sin(p * 9 + i) * 4 + i * 3, 46 - p * 40); sprite(note); }
    },
    Hook() { // family snapshots, crushed to 48x48 before the dither; the book is the fallback star
      let im = null; for (let i = 0; i < 5 && !im; i++) { const c = pics[mod(bar + i, 5)]; if (c.complete && c.naturalWidth) im = c; }
      if (im) {
        const s = Math.max(48 / im.width, 48 / im.height) * (calm ? 1 : 1.04 + kick * 0.1), w = im.width * s, h = im.height * s;
        tg.drawImage(im, (48 - w) / 2, (48 - h) / 2, w, h);
        if (style === 'hyper' && bar % 2) for (let i = 0; i < 4; i++) { g.save(); g.translate(48, 40); g.scale(i & 1 ? -1 : 1, i & 2 ? -1 : 1); g.drawImage(tiny, 0, 0, 56, 56); g.restore(); }
        else g.drawImage(tiny, 0, 0, N, N);
        if (style === 'trap') { g.fillStyle = TONE[0]; g.fillRect(0, 0, N, 12); }
      } else { backdrop(); const q = squash() * 1.5; at(48, 68 - hop() * 4, 1.7 * (1 + q), 1.6 * (1 - q)); sprite(book, 1 + mouth * 3 + hop() * 2); }
      if (style !== 'trap') bulbs();
      at(15, 66 - hop() * 6, 0.8 * (1 + squash()), 0.8 * (1 - squash())); sprite(robot, Math.floor(beat) % 4, 2, mouth);
      at(82, 66 - hop(0.5) * 6, 0.8 * (1 + squash(0.5)), 0.8 * (1 - squash(0.5)));
      if (im) sprite(book, 1 + mouth * 3); else sprite(robot, (Math.floor(beat) + 1) % 4, 2, mouth);
    },
    'AI Dad raps'() { // robot crew: backing pair on the off beat, boss in front
      backdrop(); const b = Math.floor(beat);
      for (let i = 0; i < 2; i++) { const o = 0.5, q = squash(o), step = calm ? 0 : Math.sin(beat * Math.PI / 2) * 4; at((i ? 80 : 16) + step, 58 - hop(o) * 5, 1 + q, 1 - q); sprite(robot, (b + i * 2) % 4, i ? 1.5 : 2.5, mouth * 0.5); }
      const q = squash(); at(48, 67 - hop() * 4, 1.4 * (1 + q), 1.4 * (1 - q)); sprite(robot, (b >> 1) % 2 ? 3 - (b % 4) : b % 4, style === 'dad' ? 3 : 2, mouth * 1.6, true);
    },
    Breakdown() { // space: slow stars, a big planet, one small Dad drifting
      fill(SPACE); starfield(style === 'hyper' ? 26 : 7);
      const w = calm ? 0 : Math.sin(t * 0.5) * 2; disc(70, 28 + w, 17, PLANET);
      g.strokeStyle = TONE[2]; g.lineWidth = 2; g.beginPath(); g.ellipse(70, 28 + w, 27, 6, -0.35, -0.35, Math.PI + 0.35); g.stroke();
      const x = 28 + (calm ? 0 : Math.sin(t * 0.6) * 6), y = 58 + (calm ? 0 : Math.sin(t * 0.9) * 5);
      g.strokeStyle = TONE[1.5]; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, 66); g.quadraticCurveTo(10, 40, x - 4, y - 14); g.stroke();
      disc(x, y - 27, 12, 1.5); at(x, y); sprite(lilDad, mod(t, 4) < 2, mouth * 3, 0); g.strokeStyle = TONE[3]; g.beginPath(); g.arc(x, y - 27, 12, 0, TAU); g.stroke();
      const s = mod(secBeat, 8); if (!calm && s < 1.5) { at(90 - s * 60, 12 + s * 16); for (let i = 0; i < 6; i++) P(i * 3, -i, 3, 1, i < 2 ? 3 : 1.5); }
    },
    Outro() { // Dad leaves into the sunset, the crew trots after him
      fill(SUNSET); disc(48, 48, 25, 3); at(0, 0); for (let i = 0; i < 5; i++) P(20, 40 + i * 4, 56, i * 0.4 + 0.6, 2); P(0, 57, 96, 40, 0.5);
      const x = 30 + (calm ? 8 : secBeat * 4.5);
      at(x, 64 - hop() * 2, 1.1); sprite(lilDad, 0, mouth * 3, 1);
      at(x - 24, 64 - hop(0.5) * 3, 0.75); sprite(robot, Math.floor(beat * 2) % 2, 2, 0); at(x - 45, 64 - hop() * 5, 0.75); sprite(book, 1);
    },
    Victory() {
      burst(0, 0.5, 48, 40);
      if (!calm) for (let i = 0; i < 4; i++) { // fireworks
        const c = t * 0.55 + i / 4, k = Math.floor(c), p = c - k, X = 10 + hash(k * 7 + i) * 76, Y = 14 + hash(k * 3 + i) * 22; at(X, Y);
        for (let j = 0; j < 12; j++) { const r = 2 + Math.sqrt(p) * 20; if (p < 0.8) P(Math.cos((j * TAU) / 12) * r, Math.sin((j * TAU) / 12) * r + p * p * 8, 2, 2, p < 0.4 ? 3 : 1 + (j % 2)); }
      }
      at(48, 0); P(-15, 66, 30, 40, 2); P(-15, 66, 30, 2, 3); P(-46, 70, 31, 40, 1); P(15, 70, 31, 40, 1);
      for (let i = 0; i < 2; i++) { const q = squash(0.5); at(i ? 80 : 16, 70 - hop(0.5) * 9, 1 + q, 1 - q); sprite(robot, i ? 2 + Math.floor(beat) % 2 : Math.floor(beat) % 2, 2, 1); }
      const q = squash(); at(48, 66 - hop() * 4, 1.25 * (1 + q), 1.25 * (1 - q)); sprite(lilDad, 1, 2, 0);
    },
  };
  function note() { R(0, 0, 4, 3, 3); R(3, -8, 1, 8, 3); R(3, -8, 4, 2, 3); }
  function chaos() { // more annoyed Dad, more things in the air
    const n = Math.floor(nag * 1.6 - 1); if (calm || sec === 'Breakdown') return;
    for (let i = 0; i < n; i++) {
      const v = 24 + nag * 9 + i * 7, x = mod(t * v + i * 53, 140) - 20, y = 18 + mod(i * 23, 40) + Math.sin(t * 5 + i) * 5;
      at(i % 2 ? 96 - x : x, y, i % 3 ? 0.9 : 0.6); if (i % 3) { if (i % 2) sx = -sx; sprite(pencil); } else sprite(book, 2 + hop() * 3);
    }
    if (nag >= 3.5) for (let i = 0; i < 2; i++) { const o = hop(i / 2) * 9; at(i ? 98 - o : -2 + o, 38 + i * 8, 0.6); sprite(bigDad, hop(i / 2) * 8, 0, i ? -2 : 2); }
  }

  // ---------- frame ----------
  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const now = performance.now() / 1000; if (now - last < 0.03) return; // about 30 fps is plenty and saves battery
    dt = Math.min(0.1, now - last); last = now; t += dt;
    if (demo) runDemo(now);
    const root = document.documentElement.dataset; style = root.style || 'dad';
    live = !!(demo ? sec !== 'idle' : E.playing); nag = demo ? demoNag : clamp(+E.nag || 0, 0, 4);
    const won = victory || style === 'win' || (demo && sec === 'Victory'); if (won) nag = 0;
    beat = demo || E.playing ? bars * 4 + (stepNo + clamp((now - stepAt) / stepDur)) / 4 : t * 1.6; ph = mod(beat, 1); secBeat = Math.max(0, beat - secFrom);
    if (demo && demo !== '1') secBeat = mod(now / 0.652, 12); // a held scene loops
    kick = Math.exp((kickAt - now) * 8); snap = Math.exp((snapAt - now) * 7); flash = Math.exp((flashAt - now) * 9); wipe = calm ? 0 : clamp(1 - (now - wipeAt) * 3); listen();

    (won ? SCENES.Victory : !live ? SCENES.idle : SCENES[sec] || SCENES['Dad sings'])();
    if (live && !won) chaos();

    const alarm = !calm && live && nag >= 3 && Math.floor(beat / 2) % 2, ink = inks[won ? 'win' : alarm ? 'alarm' : style] || inks.dad, src = g.getImageData(0, 0, N, N).data;
    const amp = calm || !live ? 0 : kick * (sec === 'Hook' ? 1.5 : 0.4) + kick * Math.max(0, nag - 1) * 1.1;
    const shx = Math.round(Math.sin(now * 71) * amp), shy = Math.round(Math.cos(now * 53) * amp), tear = !calm && live && nag >= 3.5 && snap > 0.35 ? 9 : 0;
    const lift = calm ? 0 : flash * 60;
    for (let y = 0, i = 0; y < N; y++) {
      const Y = clamp(y + shy, 0, N - 1) * N, dark = shade[y], shift = shx + (tear && hash((y >> 3) + bars) > 0.7 ? tear : 0);
      for (let x = 0; x < N; x++, i++) {
        const X = x + shift, o = (Y + (X < 0 ? 0 : X > 95 ? 95 : X)) * 4, b = BAYER[(y & 3) * 4 + (x & 3)];
        const l = ((src[o] * 0.3 + src[o + 1] * 0.59 + src[o + 2] * 0.11 + lift) * dark + (b - 7.5) * 4) / 64;
        px[i] = ink[b < wipe * 16 || l < 1 ? 0 : l >= 3 ? 3 : l | 0]; // wipe: scenes dissolve in through the same dither grid
      }
    }
    screen.putImageData(out, 0, 0);
    confettiFrame(won);
  }
  function confettiFrame(won) {
    if (won && Math.random() < (calm ? 0.06 : 0.35)) party = Math.max(party, 1);
    if (party > 0) { party--; const n = calm ? 1 : 2; for (let k = 0; k < n; k++) { const b = bits.find((q) => !q.on); if (b) { b.on = true; b.x = Math.random() * N; b.y = -3; b.v = 22 + Math.random() * 34; b.c = Math.floor(Math.random() * 4); b.p = Math.random() * 6; } } }
    for (const b of bits) {
      if (!b.on) continue; b.y += b.v * dt * (calm ? 0.5 : 1); if (b.y > N) { b.on = false; continue; }
      const w = calm ? 2 : 1 + Math.round(Math.abs(Math.sin(t * 6 + b.p)) * 2), c = b.c ? RAMP.win[b.c] : RAMP.dad[1]; // width flips as the paper tumbles
      screen.fillStyle = `rgb(${c})`; screen.fillRect(Math.round(b.x + (calm ? 0 : Math.sin(t * 2 + b.p) * 4)), Math.round(b.y), w, 3);
    }
  }
  frame();
  return {
    flash() { const n = performance.now() / 1000; if (n - flashAt > 0.4) flashAt = n; }, // never more than 3 flashes a second
    confetti(n = 240) { party = Math.max(party, n); },
    setVictory(on) { if (on && !victory) { wipeAt = performance.now() / 1000; party = Math.max(party, 90); } victory = !!on; },
  };
}
