// The things to play with: pads, effects, the filter pad, the beat lab, and the "How it works" examples.
import { $, $$, store, toast } from './util.js?v=20';
import { BASE_BPM } from './engine.js?v=20';
import { PADS } from './song.js?v=20';
import { cancelVictoryStart } from './homework.js?v=20';
import { share } from './phone.js?v=20';
import { plainLyric, sectionText, TITLE, OWN_BEAT } from './lyrics.js?v=20';

let app, E;

// ---------- pads ----------
const MODES = [['plain', 'Plain'], ['chop', 'Chop'], ['chip', 'Chipmunk'], ['monster', 'Monster'], ['stairs', 'Melody'], ['reverse', 'Backwards'], ['scratch', 'Scratch']];
let mode = 'plain';
const keyPads = {};
function initPads() {
  $('#modes').append(...MODES.map(([m, name]) => {
    const b = document.createElement('button'); b.textContent = name; b.setAttribute('aria-pressed', m === mode);
    b.onclick = () => { mode = m; [...$('#modes').children].forEach((x) => x.setAttribute('aria-pressed', x === b)); b.scrollIntoView({ inline: 'center', block: 'nearest' }); };
    return b;
  }));
  $('#grid').append(...PADS.map(([id, label, key]) => {
    const b = document.createElement('button'), k = document.createElement('kbd'); k.textContent = key;
    b.append(app.sticker(() => app.atlas.pads?.[id]), label, k);
    const hit = async () => {
      if (!app.ready && !(await app.unlock())) return;
      E.pad(id, mode); app.stage.flash(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 140);
    };
    // Ready pads sound on touch. The first press of all waits for the click, the only moment an iPhone lets sound start.
    b.onpointerdown = () => { delete b.dataset.wait; if (app.ready) hit(); else b.dataset.wait = 1; };
    b.onclick = (e) => { if (b.dataset.wait || e.detail === 0) { delete b.dataset.wait; hit(); } };
    keyPads[key] = hit; return b;
  }));
}

// ---------- hold-to-use effects and the filter pad ----------
function initEffects() {
  $$('#fx button').forEach((b) => {
    const set = (on) => { if (!app.ready) return; E.fx(b.dataset.fx, on); b.classList.toggle('hit', on); };
    b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); set(true); };
    b.onpointerup = b.onpointercancel = b.onblur = () => set(false);
    b.oncontextmenu = (e) => e.preventDefault();
    b.onkeydown = (e) => { if (e.key === ' ' && !e.repeat) set(true); };
    b.onkeyup = (e) => { if (e.key === ' ') set(false); };
  });
  const xy = $('#xy'), dot = $('#xy i');
  const move = (e) => {
    if (!app.ready || !xy.hasPointerCapture(e.pointerId)) return;
    const r = xy.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    dot.style.cssText = `display:block;left:${x * 100}%;top:${y * 100}%`; E.xy(x, 1 - y);
  };
  xy.onpointerdown = (e) => { xy.setPointerCapture(e.pointerId); move(e); }; xy.onpointermove = move;
  xy.onpointerup = xy.onpointercancel = () => { dot.style.display = 'none'; if (app.ready) E.xy(null); };
}

function onKey(e) {
  if (e.target.matches?.('input:not([type=range]),select') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ' && !e.target.matches?.('button')) { e.preventDefault(); $('#play').click(); return; }
  const hit = keyPads[e.key.toLowerCase()]; if (hit) { if (app.ready) E.wake(); hit(); }
}

// ---------- beat lab ----------
const TRACKS = [['clip_homework', 'Homework'], ['clip_do', 'Do'], ['clip_getaway', 'Get away'], ['clip_smeetha', 'Smeethaaaa'], ['inst_smeetha', 'Smeethaaaa keys'], ['clip_no', 'No']];
const PITCH = [0, 7, 12, -7, -12]; // in this order in shared links
const LADDER = [...PITCH].sort((a, b) => a - b);
const blank = () => Array(16).fill(0);
let trackPics = [];
function loadSeq() { // saved as { trackId: { semi, steps } }; up to version 17 it was a list in track order
  const saved = store.get('seq', {}, (v) => typeof v === 'object');
  E.seq = TRACKS.map(([id, name], i) => {
    const s = (Array.isArray(saved) ? saved[i] : saved[id]) || {};
    return { id, name, semi: PITCH.includes(s.semi) ? s.semi : 0, steps: Array.isArray(s.steps) ? blank().map((_, k) => (s.steps[k] ? 1 : 0)) : blank() };
  });
}
function saveSeq() {
  store.set('seq', Object.fromEntries(E.seq.map(({ id, semi, steps }) => [id, { semi, steps }])));
  if (BEAT.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); // it is her own beat now
}
// A beat in a link: #beat= and, per track, its 16 squares as four hex digits and one digit for the pitch.
const BEAT = /^#beat=((?:[0-9a-f]{4}[0-4]){6})$/i;
const beatHash = () => '#beat=' + E.seq.map((t) => parseInt(t.steps.join(''), 2).toString(16).padStart(4, '0') + PITCH.indexOf(t.semi)).join('');
function beatFromLink() { // not saved until it is changed, so a link never wipes the beat stored here
  const code = location.hash.match(BEAT)?.[1]; if (!code) return;
  E.seq.forEach((t, i) => {
    const s = code.slice(i * 5, i * 5 + 5);
    t.steps = [...parseInt(s.slice(0, 4), 16).toString(2).padStart(16, '0')].map(Number); t.semi = PITCH[+s[4]];
  });
  renderSeq(); app.showTab('lab'); toast('Somebody sent you a beat.');
}
async function preview(t) { // what a square or a pitch sounds like, while nothing is playing
  if (E.playing || !(await app.unlock()) || E.playing) return;
  E.play(t.id, { rate: t.rate * (t.id === 'inst_smeetha' ? 2 ** (E.S.key / 12) : 1), gain: 0.8, max: E.stepDur * 4 });
}
function pitchKnob(t) {
  const box = document.createElement('div'), out = document.createElement('output'), [down, up] = [-1, 1].map((d) => {
    const b = document.createElement('button'); b.textContent = d < 0 ? '−' : '+'; b.setAttribute('aria-label', `${t.name}: pitch ${d < 0 ? 'down' : 'up'}`);
    b.onclick = () => { t.semi = LADDER[LADDER.indexOf(t.semi) + d]; t.rate = 2 ** (t.semi / 12); show(); saveSeq(); preview(t); }; return b;
  });
  const show = () => { out.textContent = `${t.semi > 0 ? '+' : ''}${t.semi}`.replace('-', '−'); down.disabled = t.semi === LADDER[0]; up.disabled = t.semi === LADDER.at(-1); };
  box.className = 'pitch'; box.append(down, out, up); show(); return box;
}
function renderSeq() {
  E.seq.forEach((t) => { t.rate = 2 ** (t.semi / 12); });
  $('#seq').replaceChildren(...E.seq.map((t, n) => {
    const d = document.createElement('div'), h = document.createElement('header'), c = document.createElement('div');
    d.className = 'track'; c.className = 'cells';
    h.append(trackPics[n], t.name, pitchKnob(t));
    t.steps.forEach((_, i) => {
      const b = document.createElement('button'), show = () => { b.classList.toggle('on', !!t.steps[i]); b.setAttribute('aria-pressed', !!t.steps[i]); };
      b.setAttribute('aria-label', `${t.name} step ${i + 1}`); show();
      b.onclick = () => { t.steps[i] = t.steps[i] ? 0 : 1; show(); saveSeq(); if (t.steps[i]) preview(t); }; c.append(b);
    });
    d.append(h, c); return d;
  }));
}
const edited = () => { renderSeq(); saveSeq(); };
function initLab() {
  loadSeq(); trackPics = E.seq.map((t) => app.sticker(() => app.atlas.tracks?.[t.id])); renderSeq();
  beatFromLink(); addEventListener('hashchange', beatFromLink);
  $('#sharebeat').onclick = () => share(beatHash(), 'I made a beat out of my dad.');
  const mix = $('#mix'); mix.value = store.get('mix', 0, (v) => Math.abs(v) <= 100); E.setMix(mix.value / 100);
  mix.oninput = () => { E.setMix(mix.value / 100); store.set('mix', +mix.value); };
  let solo = false; // "Play my beat" borrows the rapper's silence and gives him back when the music stops
  const showRapper = () => {
    $('#rapper').setAttribute('aria-pressed', E.rapper); $('#rapper').textContent = `Dad’s rap: ${E.rapper ? 'on' : 'off'}`;
    $('#playbeat').textContent = E.playing && !E.rapper ? 'Stop my beat' : 'Play my beat';
  };
  const setRapper = (on) => {
    E.rapper = on; if (!on && E.ctx) E.hush(); showRapper();
    if (!on) plainLyric(OWN_BEAT); else if (!E.playing) plainLyric(TITLE);
  };
  E.rapper = store.get('rapper', true) !== false; showRapper();
  $('#rapper').onclick = () => { solo = false; setRapper(!E.rapper); store.set('rapper', E.rapper); };
  $('#playbeat').onclick = async () => {
    if (!(await app.unlock())) return;
    if (E.playing && !E.rapper) { E.stop(); return; }
    if (!E.seq.some((t) => t.steps.includes(1))) toast('Only the band so far. Tap some squares.');
    cancelVictoryStart(); solo = E.rapper; if (solo) setRapper(false);
    E.start(4); // the first bar with the whole band
  };
  E.on('state', (playing) => {
    showRapper(); if (playing) return;
    $$('.cells .now').forEach((b) => b.classList.remove('now'));
    if (solo) { solo = false; setRapper(true); }
  });
  $('#clear').onclick = () => { E.seq.forEach((t) => { t.steps = blank(); }); edited(); };
  $('#shuffle').onclick = () => {
    E.seq.forEach((t, k) => {
      t.steps = blank().map((_, i) => +(Math.random() < (i % 4 ? 0.13 : 0.24) + (k === 1 ? 0.1 : 0)));
      t.semi = PITCH[Math.floor(Math.random() * PITCH.length)];
    });
    edited();
  };
  E.on('step', ({ step }) => {
    if (!$('#lab').hidden) $$('.cells').forEach((c) => [...c.children].forEach((b, i) => b.classList.toggle('now', i === step)));
  });
}

// ---------- how it works ----------
let demo = null; // the example playing now: { button, timer }
function demoOver() { if (!demo) return; clearTimeout(demo.timer); demo.button.setAttribute('aria-pressed', false); demo = null; sectionText(app.won ? 'Victory remix' : 'For Julia'); plainLyric(TITLE); }
function demoLength({ id, beat, bars = 2, notes }) { // seconds, as Engine.demo plays it
  const d = 15 / BASE_BPM; return notes ? (notes.length * 2 + 6) * d : Math.max(beat ? bars * 16 * d : 0, E.buffers[id]?.duration || 0);
}
async function playDemo(s, title, button) {
  if (!(await app.unlock())) return;
  if (demo?.button === button) { E.stop(); return; } // tap again: stop
  drawDemos(); cancelVictoryStart(); E.demo(s);
  button.setAttribute('aria-pressed', true); sectionText('How it works'); plainLyric(`${title}: ${s.label}`);
  demo = { button, timer: setTimeout(demoOver, demoLength(s) * 1000 + 200) };
}
let waves = []; // [canvas, voice id]
export function buildDemos() {
  waves = [];
  $('#demos').replaceChildren(...(app.manifest.demos || []).map((d) => {
    const el = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), ab = document.createElement('div');
    el.className = 'demo'; ab.className = 'ab'; h.textContent = d.title; p.textContent = d.text;
    ab.append(...d.steps.map((s) => {
      const b = document.createElement('button'), n = document.createElement('span'), c = document.createElement('canvas');
      n.textContent = s.label; c.width = 300; c.height = 40; b.append(n, c); waves.push([c, s.id]);
      b.setAttribute('aria-pressed', false); b.onclick = () => playDemo(s, d.title, b);
      return b;
    }));
    el.append(h, p, ab); return el;
  }));
}
export function drawDemos() {
  if ($('#how').hidden) return;
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--mark');
  for (const [c, id] of waves) {
    const b = E.buffers[id]; if (!b) continue;
    const d = b.getChannelData(0), g = c.getContext('2d'), n = 100, w = Math.floor(d.length / n);
    g.clearRect(0, 0, 300, 40); g.fillStyle = ink;
    for (let i = 0; i < n; i++) { let m = 0; for (let j = 0; j < w; j += 8) m = Math.max(m, Math.abs(d[i * w + j])); g.fillRect(i * 3, 20 - m * 19, 2, Math.max(1, m * 38)); }
  }
}

export function initPanels(a) {
  app = a; E = app.E;
  initPads(); initEffects(); initLab(); addEventListener('keydown', onKey); E.on('state', demoOver); // any start or stop ends an example
}
