// The things to play with: pads, effects, the filter pad, the beat lab, and the "How it works" examples.
import { $, $$, store, toast, fetchBytes } from './util.js?v=21';
import { BASE_BPM } from './engine.js?v=21';
import { PADS } from './song.js?v=21';
import { cancelVictoryStart } from './homework.js?v=21';
import { move, calm } from './feel.js?v=21';
import { share } from './phone.js?v=21';
import { plainLyric, sectionText, interrupt, release, TITLE, OWN_BEAT } from './lyrics.js?v=21';

let app, E;
// Tap feedback: one short run of transforms on one small element. Springs overshoot in the keyframes, never in the easing (Safari).
const spring = (el, steps, ms) => move(el, steps.map((transform) => ({ transform })), ms);

// ---------- pads ----------
const MODES = [['plain', 'Plain'], ['chop', 'Chop'], ['chip', 'Chipmunk'], ['monster', 'Monster'], ['stairs', 'Melody'], ['reverse', 'Backwards'], ['scratch', 'Scratch']];
let mode = 'plain';
const keyPads = {};
function initPads() {
  $('#modes').append(...MODES.map(([m, name]) => {
    const b = document.createElement('button'), n = document.createElement('span'); n.textContent = name; b.append(n); b.setAttribute('aria-pressed', m === mode);
    b.onclick = () => { mode = m; [...$('#modes').children].forEach((x) => x.setAttribute('aria-pressed', x === b)); b.scrollIntoView({ inline: 'center', block: 'nearest' }); };
    return b;
  }));
  $('#grid').append(...PADS.map(([id, label, key]) => {
    const b = document.createElement('button'), face = document.createElement('span'), k = document.createElement('kbd'), pic = app.sticker(() => app.atlas.pads?.[id]); k.textContent = key.toUpperCase();
    face.className = 'face'; face.append(pic, label, k); b.append(face);
    const letUp = () => spring(face, ['translateY(7px)', 'translateY(-2px)', 'none'], 200);
    const hit = async () => {
      if (!app.ready && !(await app.unlock())) return;
      E.pad(id, mode); app.stage.flash(); b.classList.add('hit'); setTimeout(() => { b.classList.remove('hit'); if (!b.matches(':active')) letUp(); }, 120);
      spring(pic, ['none', 'scale(1.35) rotate(-10deg)', 'scale(.94) rotate(3deg)', 'none'], 240);
    };
    // Ready pads sound on touch. The first press of all waits for the click, the only moment an iPhone lets sound start.
    b.onpointerdown = () => { delete b.dataset.wait; if (app.ready) hit(); else b.dataset.wait = 1; };
    b.onpointerup = letUp;
    b.onclick = (e) => { if (b.dataset.wait || e.detail === 0) { delete b.dataset.wait; hit(); } };
    keyPads[key] = hit; return b;
  }));
}

// ---------- hold-to-use effects and the filter pad ----------
function initEffects() {
  $$('#fx button').forEach((b) => {
    const set = (on) => {
      if (on === b.classList.contains('hit')) return;
      b.classList.toggle('hit', on);
      if (app.ready) E.fx(b.dataset.fx, on); else if (on) toast('Press play first. Then squeeze.');
    };
    b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); set(true); };
    b.onpointerup = b.onpointercancel = b.onblur = () => set(false);
    b.oncontextmenu = (e) => e.preventDefault();
    b.onkeydown = (e) => { if (e.key === ' ' && !e.repeat) set(true); };
    b.onkeyup = (e) => { if (e.key === ' ') set(false); };
  });
  const xy = $('#xy'), smudge = $('#xy i');
  const rub = (e) => {
    if (!xy.hasPointerCapture(e.pointerId)) return;
    const r = xy.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    smudge.style.transform = `translate(${(x - 0.5) * r.width}px,${(y - 0.5) * r.height}px)`; if (app.ready) E.xy(x, 1 - y);
  };
  xy.onpointerdown = (e) => { xy.setPointerCapture(e.pointerId); xy.classList.add('held'); rub(e); if (!app.ready) toast('Press play first. Then smudge.'); };
  xy.onpointermove = rub;
  xy.onpointerup = xy.onpointercancel = () => { xy.classList.remove('held'); smudge.style.transform = ''; if (app.ready) E.xy(null); };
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
// Two patterns Dad cannot let pass. Nothing on the screen says so.
let quiet = 0;
function dadNotices(t) {
  const all = t.steps.every(Boolean), four = t.id === 'clip_do' && t.steps.every((on, i) => !!on === !(i % 4));
  if (!all && !four) return;
  toast(all ? 'Sixteen in a row. She is one of us.' : 'Dad is dancing. Nobody look.');
  interrupt('Dad', all ? 'That is exactly how I ask you.' : 'Do. Do. Do. Do. Now you try it!', 4000); app.stage.flash();
  clearTimeout(quiet); quiet = setTimeout(() => { if (E.playing) return; release(); sectionText(app.won ? 'Victory remix' : 'For Julia'); plainLyric(E.rapper ? TITLE : OWN_BEAT); }, 4000);
}
let bubbles = [], lines = []; // per track: its 16 buttons, its highlighter
// `drawn`: the bubbles fill in one column after another, as when Dad picks
function renderSeq(drawn) {
  E.seq.forEach((t) => { t.rate = 2 ** (t.semi / 12); }); bubbles = []; lines = [];
  $('#tracks').replaceChildren(...E.seq.map((t, n) => {
    const d = document.createElement('div'), h = document.createElement('header'), c = document.createElement('div'), name = document.createElement('b'), line = document.createElement('i');
    d.className = 'track'; c.className = 'cells'; name.textContent = t.name; line.className = 'marker';
    h.append(trackPics[n], name, pitchKnob(t));
    const all = t.steps.map((_, i) => {
      const b = document.createElement('button'), o = document.createElement('i'), show = () => { b.classList.toggle('on', !!t.steps[i]); b.setAttribute('aria-pressed', !!t.steps[i]); };
      if (i % 4 === 0) o.textContent = i / 4 + 1; // like the letters on an answer sheet: the number of the beat
      b.setAttribute('aria-label', `${t.name} step ${i + 1}`); b.append(o); show();
      if (drawn && t.steps[i]) { b.classList.add('new'); o.style.setProperty('--wait', `${i * 18}ms`); }
      b.onclick = () => {
        t.steps[i] = t.steps[i] ? 0 : 1; o.style.removeProperty('--wait'); b.classList.toggle('new', !!t.steps[i]); b.classList.toggle('rubbed', !t.steps[i]); show(); saveSeq();
        if (!$('#labhint').hidden) { $('#labhint').hidden = true; store.set('labhint', false); }
        if (t.steps[i]) preview(t); dadNotices(t);
      };
      b.onanimationend = () => b.classList.remove('new', 'rubbed');
      return b;
    });
    c.append(...[0, 4, 8, 12].map((k) => { const four = document.createElement('div'); four.className = 'four'; four.append(...all.slice(k, k + 4)); return four; }));
    bubbles.push(all); lines.push(line); d.append(line, h, c); return d;
  }));
}
function markStep(step) { // the yellow highlighter lies behind the column that sounds now
  const b = bubbles[0][step], oneRow = bubbles[0][8].offsetTop === bubbles[0][0].offsetTop, at = `translate(${b.offsetLeft}px,${oneRow ? 0 : b.offsetTop}px)`, w = `${b.offsetWidth}px`;
  lines.forEach((l) => { l.style.transform = at; l.style.width = w; l.classList.add('on'); });
  E.seq.forEach((t, n) => { if (t.steps[step]) spring(bubbles[n][step].firstChild, ['scale(1.2)', 'none'], 160); });
}
const edited = (drawn) => { renderSeq(drawn); saveSeq(); };
function initLab() {
  $('#labhint').hidden = store.get('labhint', true) === false;
  loadSeq(); trackPics = E.seq.map((t) => app.sticker(() => app.atlas.tracks?.[t.id])); renderSeq();
  beatFromLink(); addEventListener('hashchange', beatFromLink);
  $('#sharebeat').onclick = () => share(beatHash(), 'I made a beat out of my dad.');
  const mix = $('#mix'); mix.value = store.get('mix', 0, (v) => Math.abs(v) <= 100); E.setMix(mix.value / 100);
  mix.oninput = () => { E.setMix(mix.value / 100); store.set('mix', +mix.value); };
  new IntersectionObserver(([e]) => $('.playbar').classList.toggle('stuck', e.intersectionRatio < 1 && e.boundingClientRect.top < 60 && e.boundingClientRect.height > 0), { threshold: [0.9, 1], rootMargin: '-12px 0px 0px 0px' }).observe($('.playbar'));
  let solo = false; // "Play my beat" borrows the rapper's silence and gives him back when the music stops
  const showRapper = () => {
    $('#rapper').setAttribute('aria-pressed', E.rapper); $('#rapper span').textContent = `Dad’s rap: ${E.rapper ? 'on' : 'off'}`;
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
    if (!E.seq.some((t) => t.steps.includes(1))) toast('Only the band so far. Fill in some bubbles.');
    cancelVictoryStart(); solo = E.rapper; if (solo) setRapper(false);
    E.start(4); // the first bar with the whole band
  };
  E.on('state', (playing) => {
    showRapper(); if (playing) return;
    lines.forEach((l) => l.classList.remove('on'));
    if (solo) { solo = false; setRapper(true); }
  });
  $('#clear').onclick = () => {
    E.seq.forEach((t, n) => {
      t.steps.forEach((on, i) => { if (on) { const b = bubbles[n][i]; b.classList.remove('on', 'new'); b.classList.add('rubbed'); b.setAttribute('aria-pressed', false); } });
      t.steps = blank();
    });
    saveSeq();
  };
  $('#shuffle').onclick = () => {
    E.seq.forEach((t, k) => {
      t.steps = blank().map((_, i) => +(Math.random() < (i % 4 ? 0.13 : 0.24) + (k === 1 ? 0.1 : 0)));
      t.semi = PITCH[Math.floor(Math.random() * PITCH.length)];
    });
    edited(true);
  };
  E.on('step', ({ step }) => {
    if (!$('#lab').hidden) markStep(step);
  });
}

// ---------- how it works ----------
let demo = null; // the example playing now: { button, timer }
function demoOver() { if (!demo) return; clearTimeout(demo.timer); demo.button.setAttribute('aria-pressed', false); demo = null; drawDemos(); sectionText(app.won ? 'Victory remix' : 'For Julia'); plainLyric(TITLE); }
const SIXTEENTH = 15 / BASE_BPM;
function demoLength({ id, beat, bars = 2, notes }) { // seconds, as Engine.demo plays it
  const { dur = 0, lead = 0 } = app.manifest.files[id] || {}; return notes ? (notes.length * 2 + 6) * SIXTEENTH : Math.max(beat ? lead + bars * 16 * SIXTEENTH : 0, E.buffers[id]?.duration || dur);
}
const cardLength = (steps) => Math.max(...steps.map(demoLength)); // the strips of one card share a scale, so before and after line up
async function playDemo(s, title, button, steps) {
  if (!(await app.unlock())) return;
  if (demo?.button === button) { E.stop(); return; } // tap again: stop
  cancelVictoryStart(); E.demo(s);
  button.setAttribute('aria-pressed', true); drawDemos(); sectionText('How it works'); plainLyric(`${title}: ${s.label}`);
  if (!calm()) button.querySelector('.needle').animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: cardLength(steps) * 1000, delay: 100 });
  demo = { button, timer: setTimeout(demoOver, demoLength(s) * 1000 + 200) };
}
let takes = []; // [canvas, take, all takes of its card]
export function buildDemos() {
  takes = [];
  $('#demos').replaceChildren(...(app.manifest.demos || []).map((d) => {
    const el = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), ab = document.createElement('div');
    el.className = 'demo paper'; ab.className = 'ab'; h.textContent = d.title; p.textContent = d.text;
    ab.append(...d.steps.map((s) => {
      const b = document.createElement('button'), tape = document.createElement('span'), n = document.createElement('b'), w = document.createElement('span'), c = document.createElement('canvas'), needle = document.createElement('i');
      tape.className = 'tape'; w.className = 'wave'; needle.className = 'needle'; n.textContent = s.label; w.append(c, needle); tape.append(n, w); b.append(tape); takes.push([c, s, d.steps]);
      b.setAttribute('aria-pressed', false); b.onclick = () => playDemo(s, d.title, b, d.steps);
      return b;
    }));
    el.append(h, p, ab); return el;
  }));
  drawDemos();
}
// The waveforms are there before the first play: an offline context may decode without a tap, and it makes no sound.
const loud = {}; let reader = null; // voice id -> loudest sample in every hundredth of a second, 0 to 1
async function listen(id) {
  let b = E.buffers[id]; const f = app.manifest.files[id];
  if (!b) {
    if (!f) return null;
    reader ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
    const data = await fetchBytes(f.src); b = await new Promise((ok, no) => reader.decodeAudioData(data, ok, no));
  }
  const d = b.getChannelData(0), w = b.sampleRate / 100, out = Array.from({ length: Math.floor(d.length / w) }, (_, i) => { let m = 0; for (let j = Math.floor(i * w), z = j + w; j < z; j += 4) m = Math.max(m, Math.abs(d[j] || 0)); return m; });
  const top = Math.max(...out, 0.01); return out.map((v) => v / top);
}
export function drawDemos() {
  if ($('#how').hidden) return;
  for (const [c, s, steps] of takes) (loud[s.id] ||= listen(s.id)).then((l) => { if (l) drawTake(c, s, l, cardLength(steps)); }).catch(() => { delete loud[s.id]; });
}
function drawTake(c, s, l, sec) {
  const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(3, devicePixelRatio || 1); if (!w) return;
  const css = getComputedStyle(c), ink = css.getPropertyValue('--ink'), g = c.getContext('2d'), x = (t) => (t / sec) * w;
  c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr);
  if (s.beat) { g.fillStyle = ink; g.globalAlpha = 0.28; const lead = app.manifest.files[s.id]?.lead || 0; for (let k = 0; k < (s.bars || 2) * 4; k++) g.fillRect(x(lead + k * 4 * SIXTEENTH), 0, 2, h); g.globalAlpha = 1; } // where the drums hit
  g.fillStyle = ink;
  if (s.notes) { const top = Math.max(...s.notes, 1); s.notes.forEach((n, i) => g.fillRect(x(i * 2 * SIXTEENTH), (h - 8) * (1 - n / top), x((i === s.notes.length - 1 ? 8 : 2) * SIXTEENTH) - 2, 8)); return; }
  for (let i = 0; i < w; i += 4) { const a = Math.floor((i / w) * sec * 100), z = Math.max(a + 1, Math.floor(((i + 4) / w) * sec * 100)), v = Math.max(0, ...l.slice(a, z)); if (a < l.length) g.fillRect(i, h / 2 - Math.max(1, v * h / 2), 2.5, Math.max(2, v * h)); }
}

export function initPanels(a) {
  app = a; E = app.E;
  initPads(); initEffects(); initLab(); addEventListener('keydown', onKey); E.on('state', demoOver); // any start or stop ends an example
}
