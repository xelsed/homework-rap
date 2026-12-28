// Pixel stage. Owns the <canvas id="screen"> (96x96, scaled up with image-rendering: pixelated).
// Contract with app.js: createStage(canvas, engine) -> { flash(), confetti(frames), setVictory(on) }.
// Pipeline: scenes are drawn in grey on a hidden 96x96 canvas, then ordered-dithered to a 4-ink palette.
// Preview without sound: ?stagedemo=1 cycles every scene; ?stagedemo=Hook (or idle, Victory, ...) holds one; ?stagedemo=postcards holds the postcard set; &nag=0-4.
// ?skin=icons adds the lyric icon shelf (icons/, built by tools/build_iconset.py); ?skin=icons&stagedemo=AI Dad raps walks through the rap lines, &line=12 holds one.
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
  let sec = 'Intro', secBeat = 0, secFrom = 0, voice = 0, peak = 90, mouth = 0, nag = 0, style = 'dad', live = false, demoStep = -1, entry = null;

  // ---------- beat clock ----------
  function onStep({ step, bar: b, kick: k, info }) {
    const now = performance.now() / 1000, gap = now - stepAt;
    if (gap > 0.05 && gap < 0.4) stepDur += (gap - stepDur) * 0.15;
    if (step <= stepNo || gap > 1.5) bars++;
    stepAt = now; stepNo = step; bar = b; entry = info;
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
      onStep({ step: s, bar: b, kick: name !== 'Breakdown' && [0, 3, 6, 10].includes(s), info: demoInfo(name, b) });
    }
    for (let i = 0; i < 160; i++) freq[i] = clamp(0.35 + 0.3 * Math.sin(i * 0.4 + now * 5) + 0.25 * kick) * 230 * (1 - i / 260);
  }
  const demoLine = clamp(+query('line') || 0, 0, 24);
  const demoInfo = (name, b) => (icons && name === 'AI Dad raps' ? { sec: name, vox: [{ id: `r${demoLine || (b % 24) + 1}` }] } : { sec: name });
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

  // ---------- postcard sprites: things from the family snapshots, drawn from scratch ----------
  function wheel(x, y, r, spin) { // chrome wheel, centre in local coordinates
    const X = ox + x * sx, Y = oy + y * sy, k = r * Math.abs(sx); disc(X, Y, k, 0); disc(X, Y, k * 0.72, 3);
    g.strokeStyle = TONE[1]; g.lineWidth = Math.max(1, k * 0.16); g.beginPath();
    for (let i = 0; i < 5; i++) { const q = spin + (i * TAU) / 5; g.moveTo(X, Y); g.lineTo(X + Math.cos(q) * k * 0.68, Y + Math.sin(q) * k * 0.68); }
    g.stroke(); disc(X, Y, k * 0.26, 2);
  }
  function turtle(kickLegs, nod) { // about 34 wide, origin at the belly
    R(-12 - kickLegs, 0, 6, 4, 2); R(8 + kickLegs, 0, 6, 4, 2); R(-18, -4, 5, 2, 2);
    R(12, -7 - nod, 5, 6, 2); R(15, -12 - nod, 9, 8, 2); P(20, -10 - nod, 2, blink() ? 1 : 3, 0); P(20, -6 - nod, 4, 1, 0);
    R(-6, -16, 12, 3, 1); R(-10, -13, 20, 4, 1); R(-13, -9, 26, 6, 1); R(-14, -4, 28, 3, 2); R(-11, -1, 22, 2, 3);
    P(-3, -14, 6, 4, 2); P(-9, -11, 4, 3, 2); P(5, -11, 4, 3, 2); P(-11, -7, 5, 2, 2); P(-4, -8, 8, 3, 2); P(6, -7, 5, 2, 2);
  }
  function boat(flap) { // water taxi, origin at the waterline
    const c = style === 'dad' ? 1.5 : 2; R(-22, -7, 42, 7, c); R(18, -9, 7, 5, c); P(-22, -2, 42, 2, 1);
    R(-14, -15, 28, 8, 3); R(-17, -18, 34, 3, c); for (let i = 0; i < 4; i++) P(-12 + i * 7, -13, 4, 4, 0);
    for (let i = 0; i < 8; i++) P(-14 + i * 4, -7, 2, 2, i % 2 ? 0 : 3); // taxi checks
    R(-21, -32, 1, 25, 3); for (let i = 0; i < 4; i++) { const y = -32 + Math.round(Math.sin(flap + i) * 1.2); R(-20 + i * 3, y, 3, 8, 3); P(-20 + i * 3, y + 3, 3, 3, 1); }
  }
  function truck(up, spin) { // absurdly lifted pickup, origin on the road, up = body height on its springs
    if (!outline) { const top = -22 - up; for (const x of [-21, 21]) { P(x - 6, top, 2, 14 + up, 0); P(x + 4, top, 2, 14 + up, 0); for (let i = 0; i < 4; i++) P(x - 3, top + i * (3 + up / 4), 6, 1, 0); } P(-21, -12, 42, 2, 0); }
    R(-34, -33 - up, 68, 11, 0); R(-10, -43 - up, 25, 11, 0); P(-7, -41 - up, 9, 7, 3); P(4, -41 - up, 8, 7, 3); P(-7, -41 - up, 4, 2, 2); P(4, -41 - up, 3, 2, 2);
    P(-33, -28 - up, 66, 1, 1.5); P(3, -32 - up, 1, 8, 1); P(5, -30 - up, 3, 1, 3); P(31, -31 - up, 3, 3, 3); P(-34, -31 - up, 2, 4, 1); P(30, -24 - up, 6, 2, 3); P(-36, -24 - up, 6, 2, 3);
    R(-5, -46 - up, 16, 2, 0); for (let i = 0; i < 4; i++) P(-4 + i * 4, -46 - up, 2, 2, 3); // roof lights
    if (!outline) { wheel(-21, -11, 11, spin); wheel(21, -11, 11, spin); }
  }
  function palm(sway) { // origin at the root, about 50 high
    for (let i = 0; i < 9; i++) R(Math.round(sway * (i / 8) ** 2) - 2, -5 - i * 5, 4, 5, i % 2 ? 1 : 1.5);
    for (const d of [-1, 1]) for (let i = 0; i < 5; i++) { P(sway + (d < 0 ? -4 - i * 3 : i * 3), -47 + ((i * i) >> 1), 4, 3, 0); P(sway + (d < 0 ? -3 - i * 2 : i * 2), -50 - (i < 3 ? i : 4 - i), 3, 3, 0); }
    P(sway - 3, -44, 3, 3, 2); P(sway + 1, -43, 3, 3, 2);
  }
  // Humanoid robot, about 37 high. step swings the legs; arms: 0 down, 1 up, 2 reaching forward; kit: true = blue hoodie, a number = wheels for legs, turned that far.
  function droid(step, la, ra, kit) {
    const hood = kit === true, wheels = typeof kit === 'number', c = hood ? 0 : 3;
    if (wheels) { R(-3, -14, 6, 6, 1.5); R(-8, -10, 16, 4, 3); if (!outline) { wheel(-6, -5, 5, kit); wheel(6, -5, 5, kit); } }
    else { R(-5 + step, -12, 4, 11, hood ? 2 : 3); R(1 - step, -12, 4, 11, hood ? 2 : 3); R(-6 + step, -2, 6, 2, 1); R(1 - step, -2, 6, 2, 1); P(-5 + step, -7, 4, 1, 0); P(1 - step, -7, 4, 1, 0); }
    if (la === 1) { R(-11, -35, 3, 14, c); R(-12, -39, 4, 4, 2); } else { R(-11, -24, 3, 10, c); R(-11, -14, 3, 3, 2); }
    if (ra === 1) { R(8, -35, 3, 14, c); R(8, -39, 4, 4, 2); } else if (ra === 2) { R(7, -23, 13, 3, c); R(20, -24, 3, 4, 2); } else { R(8, -24, 3, 10, c); R(8, -14, 3, 3, 2); }
    R(-7, -25, 14, 13, c);
    if (hood) { R(-8, -38, 16, 13, c); P(-5, -35, 10, 9, 3); P(-4, -33, 8, 4, 0); P(-3, -25, 1, 5, 3); P(2, -25, 1, 5, 3); P(-4, -17, 8, 1, 2); P(-7, -13, 14, 1, 2); for (const x of [-8, 7]) { P(x, -25, 1.3, 12, 1.5); P(x, -37, 1.3, 11, 1.5); } P(-7, -38, 14, 1.3, 1.5); }
    else { R(-6, -37, 12, 11, 3); P(-4, -34, 9, 5, 0); P(-4, -22, 8, 1, 1); P(-1, -19, 2, 2, kick > 0.4 ? 2 : 1); P(-7, -14, 14, 1, 1.5); }
    P(-2, -32, 2, blink() ? 1 : 2, 2); P(2, -32, 2, blink() ? 1 : 2, 2);
  }
  function trophy() { // origin under the base, about 20 high
    R(-13, -18, 26, 2, 2); R(-13, -18, 2, 8, 2); R(11, -18, 2, 8, 2); R(-11, -11, 22, 2, 2);
    R(-9, -20, 18, 9, 2); R(-6, -11, 12, 3, 2); R(-2, -8, 4, 4, 2); R(-8, -4, 16, 4, 1); P(-7, -19, 2, 7, 3); P(-1, -18, 3, 5, 3); P(-2, -17, 5, 2, 3);
  }

  // ---------- postcards: p runs 0-1 while one is up, cb is the beat (frozen for reduced motion) ----------
  const CARDS = [
    function canal(p, cb) { // tiny turtle held up, water taxi going by
      fill(2.5); at(0, 0);
      for (let i = 0; i < 7; i++) { const h = 9 + hash(i + 5) * 9; P(i * 14, 40 - h, 13, h, i % 2 ? 1.5 : 1); P(i * 14 + 6, 37 - h, 2, 3, 1); for (let k = 0; k < 2; k++) P(i * 14 + 3 + k * 5, 43 - h, 2, 3, 3); }
      P(0, 40, 96, 56, 0); P(0, 40, 96, 1, 3);
      for (let i = 0; i < 18; i++) P(mod(hash(i) * 96 + cb * 3, 104) - 6, 43 + i * 2, 3 + i / 4, 1, i % 3 ? 1.5 : 3); // ripples
      at(106 - p * 78, 56 + (calm ? 0 : Math.sin(cb * Math.PI) * 1.4)); sprite(boat, cb * 5);
      const y = 40 - hop() * 4; at(27, y); R(-6, 8, 13, 50, 1); P(-6, 8, 13, 2, 3); R(-10, 3, 20, 6, 3);
      sprite(turtle, Math.floor(cb * 2) % 2 * 2, hop(0.5) * 2); R(-8, -3, 4, 8, 3); R(3, -3, 4, 8, 3); R(-5, 0, 9, 4, 3); for (let i = -1; i < 2; i++) P(i * 4 - 1, 5, 1, 4, 1);
    },
    function cruise(p, cb) { // the truck, the palms and one unimpressed robot
      fill(SUNSET); disc(70, 34, 13, 3); at(0, 0); P(0, 61, 96, 35, 1); P(0, 61, 96, 1, 0); for (let i = 0; i < 5; i++) P(mod(i * 24 - cb * 12, 120) - 14, 68, 12, 2, 3);
      for (let i = 0; i < 3; i++) { at(mod(i * 46 + 6 - cb * 9, 138) - 20, 61); sprite(palm, (i % 2 ? 4 : -4) + (calm ? 0 : Math.sin(cb * Math.PI / 2) * 2)); }
      at(50, 63); sprite(truck, calm ? 2 : hop() * 6, cb * 2);
    },
    function checkin(p, cb) { // self check-in: the robot taps on the beat, a boarding pass pops out
      fill(1); at(0, 0); P(3, 12, 54, 34, 0); P(5, 14, 50, 30, 2.5); P(29, 14, 2, 30, 0); P(0, 60, 96, 36, 0.5); for (let i = 0; i < 6; i++) P(i * 18 - 4, 64, 9, 1, 1.5);
      const a = p * 60; g.save(); g.beginPath(); g.rect(5, 14, 50, 30); g.clip(); at(a, 34 - a * 0.28); // plane climbing past the window
      P(-9, -2, 20, 4, 0); P(-10, -7, 3, 6, 0); P(-3, 1, 8, 2, 0); P(-5, 3, 5, 2, 0); g.restore();
      const done = p > 0.6, y = Math.floor(cb) % 2;
      at(70, 62); R(-13, -3, 26, 3, 0); R(-7, -20, 14, 18, 2); R(-17, -47, 34, 29, 0); P(-16, -46, 32, 27, 1.5); P(-14, -44, 28, 23, kick > 0.5 && !calm ? 2.5 : 3);
      if (done) for (let i = 0; i < 8; i++) P(-8 + i * 2, i < 3 ? -34 + i * 2 : -30 - (i - 2) * 2, 3, 3, 0); // big tick
      else { P(-10, -37, 18, 3, 0); P(-11, -41, 3, 5, 0); P(-3, -40, 3, 9, 0); P(6, -37, 4, 2, 0); P(-11, -26, 22, 3, 0); P(-10, -25, 20 * clamp(p / 0.6), 1, 2); }
      P(-6, -16, 12, 2, 0); if (done) { const s = clamp((p - 0.6) * 6) * 11; P(-5, -15, 10, s, 0); P(-4, -15, 8, s - 1, 3); P(-3, -13, 6, Math.min(2, s), 1); }
      const q = squash(); at(done ? 27 : 30, 62 - hop() * 2, 1 + q, 1 - q); sprite(droid, 0, done ? 1 : 0, done ? 1 : y || calm ? 2 : 0);
    },
    function champions(p, cb) { // gym, five hoodies, one very large trophy
      fill(1); at(0, 0); for (let i = 0; i < 6; i++) P(i * 17 - 1, 11, 1, 50, 0.5);
      for (const x of [3, 73]) { P(x, 15, 20, 14, 0); P(x + 1, 16, 18, 12, 3); P(x + 6, 20, 8, 6, 1); P(x + 5, 29, 10, 2, 2); for (let i = 0; i < 3; i++) P(x + 6 + i * 3, 31, 1, 6, 3); } // hoops
      P(0, 60, 96, 36, 1.5); P(0, 60, 96, 1, 0); P(0, 70, 96, 1, 3);
      const up = hop() * 5, b = Math.floor(cb);
      for (let i = 0; i < 2; i++) { const o = 0.5, q = squash(o); at(i ? 85 : 11, 66 - hop(o) * 4, 0.8 * (1 + q), 0.8 * (1 - q)); sprite(droid, 0, (b + i) % 2, (b + i + 1) % 2, true); }
      for (let i = 0; i < 3; i++) { at(28 + i * 20, 67 - up + (i === 1 ? 2 : 0), 0.8); sprite(droid, 0, 1, 1, true); }
      at(48, 37 - up); sprite(trophy);
      for (let i = 0; i < 5; i++) if ((b + i) % 3 === 0) { at(30 + i * 9, 16 + hash(i + 2) * 14 - up); P(-2, 0, 5, 1, 3); P(0, -2, 1, 5, 3); }
    },
    function stroll(p, cb) { // evening walk: one steps, one rolls
      fill(NIGHT); disc(78, 22, 7, 3); disc(75, 20, 6, 0.5); at(0, 0);
      for (let i = 0; i < 7; i++) P(mod(i * 20 - cb * 4, 140) - 22, 44 + (i % 3) * 3, 21, 30, 0); // hedges
      P(0, 61, 96, 35, 1); P(0, 61, 96, 1, 2); for (let i = 0; i < 5; i++) P(mod(i * 24 - cb * 10, 120) - 12, 68, 10, 1, 2);
      for (let i = 0; i < 2; i++) { at(mod(i * 62 + 48 - cb * 10, 124) - 14, 61); P(-1, -44, 2, 44, 2); P(-4, -48, 8, 4, 3); }
      const s = calm ? 2 : Math.sin(cb * Math.PI) * 4;
      at(30, 64 - hop() * 3, 1.1); sprite(droid, s, 0, Math.floor(cb / 2) % 2);
      at(66 + (calm ? 0 : Math.sin(cb * Math.PI / 2) * 4), 64 - (calm ? 0 : kick), 1.1); sprite(droid, 0, Math.floor(cb / 2 + 1) % 2, 0, cb * 3);
    },
  ];
  let card = -1, cardBar = -1;
  const showCard = (k, p) => CARDS[mod(k, CARDS.length)](calm ? 0.5 : p, calm ? 0 : beat);
  function nextCard() { if (bars !== cardBar) { cardBar = bars; card++; } showCard(card, mod(beat, 4) / 4); } // a new one each bar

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
    postcards() { nextCard(); }, // preview only; Hook, Outro, Victory and the paused idle screen borrow from the set
    idle() { // Dad peeks over the start button while robots herd the homework past underneath (the only strips the HTML leaves clear)
      const button = startBtn && !startBtn.hidden;
      if (!button && mod(t, 20) > 10) { showCard(Math.floor(t / 20) * 2 + Math.floor(mod(t, 10) / 5), mod(t, 5) / 5); return; } // paused: Dad, then two postcards
      burst(0, 0.5, 48, 34); bulbs();
      const p = mod(t, 7), peek = calm ? 1 : clamp(p * 2) * clamp((6.4 - p) * 2);
      const look = calm ? 0 : Math.round(Math.sin(t * 1.4) * 2);
      if (button) { // hides behind the button, so clip him where it ends
        g.save(); g.beginPath(); g.rect(0, 0, N, 38); g.clip(); at(48, 36 + (1 - peek) * 26, 0.8); sprite(bigDad, 0, 0, look); g.restore();
      } else { at(48, 54); sprite(bigDad, 0, calm ? 0 : Math.floor(t * 2) % 2 * 3, look); } // paused: Dad waits, tapping
      for (let i = 0; i < 3; i++) {
        const x = calm ? 16 + i * 32 : mod(t * 12 + i * 44, 132) - 18, o = i * 0.33;
        if (!calm && Math.floor((t * 12 + i * 44) / 132) % 2) { // every other lap the postcard cast parades instead
          at(x, 60 - hop(o) * 2, 0.5);
          if (i === 1) sprite(boat, beat * 5); else if (i) sprite(droid, 0, 1, 0, beat * 3); else { oy -= 2; sx = sy = 0.7; sprite(turtle, Math.floor(beat * 2) % 2 * 2, hop(o) * 2); }
        } else if (i === 1) { at(x, 60 - hop(o) * 2, 0.65 + squash(o), 0.65 - squash(o)); sprite(book, calm ? 1 : hop(o) * 3); }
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
    Hook() { // odd bars are postcards, even bars family snapshots, crushed to 48x48 before the dither; the book is the fallback star
      const hb = Math.floor(secBeat / 4); if (hb % 2) { nextCard(); return; }
      let im = null; for (let i = 0; i < 5 && !im; i++) { const c = pics[mod(bar + i, 5)]; if (c.complete && c.naturalWidth) im = c; }
      if (im) {
        const s = Math.max(48 / im.width, 48 / im.height) * (calm ? 1 : 1.04 + kick * 0.1), w = im.width * s, h = im.height * s;
        tg.drawImage(im, (48 - w) / 2, (48 - h) / 2, w, h);
        if (style === 'hyper' && hb % 4 === 2) for (let i = 0; i < 4; i++) { g.save(); g.translate(48, 40); g.scale(i & 1 ? -1 : 1, i & 2 ? -1 : 1); g.drawImage(tiny, 0, 0, 56, 56); g.restore(); }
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
    Outro() { // a goodbye postcard, then Dad leaves into the sunset, the crew trots after him
      if (Math.floor(secBeat / 4) % 2 === 0) { nextCard(); return; }
      fill(SUNSET); disc(48, 48, 25, 3); at(0, 0); for (let i = 0; i < 5; i++) P(20, 40 + i * 4, 56, i * 0.4 + 0.6, 2); P(0, 57, 96, 40, 0.5);
      const x = 30 + (calm ? 8 : mod(secBeat, 4) * 9);
      at(x, 64 - hop() * 2, 1.1); sprite(lilDad, 0, mouth * 3, 1);
      at(x - 24, 64 - hop(0.5) * 3, 0.75); sprite(robot, Math.floor(beat * 2) % 2, 2, 0); at(x - 45, 64 - hop() * 5, 0.75); sprite(book, 1);
    },
    Victory() { // two bars of podium, two bars of trophy
      if (mod(beat, 16) >= 8) { showCard(3, mod(beat, 4) / 4); return; }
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

  // ---------- icon shelf (?skin=icons): this line's icons wait as pencil outlines and are inked when their word is sung ----------
  const icons = query('skin') === 'icons', cells = {}, cueCache = {}, shelf = { row: 46, top: 11, gap: 32 };
  let sheet = null, cueMap = {}, files = null, line = null, lineBar = 0, lineAt = 0, cueBar = -1, dim = 0;
  const plain = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''); // same rule as tools/build_iconset.py
  function bake(atlas) { // one row of inked cells, one row of pencilled ones, in the stage's greys
    const names = Object.keys(atlas.icons), W = names.length * 16, c = document.createElement('canvas'); c.width = W; c.height = 32;
    const cg = c.getContext('2d', { willReadFrequently: true }), im = cg.createImageData(W, 32), GREY = { K: 32, R: 96, Y: 160, C: 224 };
    names.forEach((name, n) => {
      const a = atlas.icons[name], ink = (x, y) => (x < 0 || y < 0 || x > 15 || y > 15 ? '.' : a[y * 16 + x]); cells[name] = n * 16;
      const dot = (x, y, v) => { const o = (y * W + n * 16 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; };
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const k = ink(x, y); if (k === '.') continue; dot(x, y, GREY[k]);
        const rim = [ink(x - 1, y), ink(x + 1, y), ink(x, y - 1), ink(x, y + 1)].includes('.');
        dot(x, y + 16, rim ? 176 : k === 'K' ? 112 : 32);
      }
    });
    cg.putImageData(im, 0, 0); cueMap = atlas.lines; sheet = c;
  }
  function cuesFor(id) { // worked out once per line; without measured words they are spread over 16ths 2 to 12
    if (cueCache[id]) return cueCache[id];
    const f = E.meta?.[id]?.text ? E.meta[id] : files?.[id]; if (!cueMap[id] || !f?.text) return null;
    const said = f.text.split(/\s+/), gap = 10 / Math.max(1, said.length - 1), words = f.words?.length ? f.words : said.map((w, i) => [w, 2 + i * gap, gap]);
    const cues = cueMap[id].map((c) => {
      const [on, nth] = (c.on || '').split('#'), w = words.filter((q) => plain(q[0]) === plain(on))[(nth || 1) - 1], name = c.icon + (c.mod ? '+' + c.mod : '');
      return { start: c.at ?? w?.[1], hold: c.hold || clamp(w?.[2] || 0, 2, 6), x: cells[name], x2: cells[name + '/2'] ?? cells[name] };
    }).filter((c) => c.start >= 0 && c.x >= 0).sort((a, b) => a.start - b.start);
    return (cueCache[id] = cues);
  }
  function pickLine() { // once per bar
    cueBar = bar; if (entry?.cont && line) return;
    line = null; if (!E.rapper && !demo) return;
    for (const v of entry?.vox || []) if ((line = cuesFor(v.id))) {
      lineBar = bar; lineAt = v.at || 0;
      if (demo && files?.[v.id]) document.getElementById('lyric').textContent = files[v.id].text; // app.js does this in a real song
      return;
    }
  }
  function drawShelf(now) {
    if (!live) { line = null; cueBar = -1; } else if (bar !== cueBar) pickLine();
    dim += ((line ? 0.7 : 0) - dim) * Math.min(1, dt * (line ? 9 : 2)); // the scene steps back behind the icons
    if (dim > 0.02) { g.globalAlpha = dim; g.fillStyle = TONE[0]; g.fillRect(0, 0, N, N); g.globalAlpha = 1; }
    if (!line) return;
    const n = line.length, { row, top, gap } = shelf, pos = (bar - lineBar) * 16 + stepNo + clamp((now - stepAt) / stepDur) - lineAt;
    at(48, row); P(-gap * n / 2, 0, gap * n, 2, 0); P(-gap * n / 2 + 1, 0, gap * n - 2, 1, 2);
    for (let i = 0; i < n; i++) {
      const c = line[i], age = (pos - c.start) / c.hold, pop = !calm && age >= 0 && age < 1, s = pop ? 32 : 16;
      const x = Math.round(48 + (i - (n - 1) / 2) * gap) + (!calm && nag >= 3 ? Math.round(Math.sin(now * 40 + i * 2)) : 0);
      const y = Math.max(top, row - s - (pop ? Math.round(Math.max(0, 1 - age * 3) * 4) : 0));
      if (pop && age < 0.6) { at(x, y + 16); for (let k = 0; k < 8; k++) { const q = (k + 0.5) * TAU / 8, d = 17 + age * 12; P(Math.cos(q) * d - 1, Math.sin(q) * d - 1, 2, 2, 3); } }
      g.drawImage(sheet, pop && Math.floor(pos - c.start) % 2 ? c.x2 : c.x, age >= 0 ? 0 : 16, 16, 16, x - s / 2, y, s, s);
    }
  }
  if (icons) {
    const get = (url) => fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });
    (demo ? get('audio/manifest.json').then((m) => { files = m.files; }) : Promise.resolve()).then(() => get('icons/atlas.json')).then(bake).catch((e) => console.warn('icon shelf off:', e));
    const lyric = document.querySelector('.lyricbox'), fit = () => { // stand the shelf on the lyric, whatever the screen shape; runs only when a size changes
      const w = canvas.clientWidth, h = canvas.clientHeight, s = Math.max(w, h) / N; if (!s) return;
      shelf.top = Math.ceil((N - h / s) / 2); shelf.gap = Math.min(32, Math.floor(w / s / 3));
      shelf.row = clamp(Math.floor(shelf.top + (lyric ? lyric.offsetTop : h * 0.6) / s) - 3, shelf.top + 17, 58);
    };
    if (window.ResizeObserver) { const ro = new ResizeObserver(fit); ro.observe(canvas); if (lyric) ro.observe(lyric); } else fit();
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
    if (live && !won && !line) chaos();
    if (sheet) drawShelf(now);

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
