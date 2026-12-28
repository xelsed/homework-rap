import { Engine, STYLES } from './engine.js?v=16';
import { SONG, VICTORY, PADS, NAGS } from './song.js?v=16';
import { createStage, sticker, query, sync, nudged } from './stage.js?v=16';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const DEFAULT_SKIN = 'icons'; // what a first visit shows: 'classic' or 'icons'
const E = new Engine(); E.song = SONG; window.E = E;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = createStage($('#screen'), E);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
let manifest, ready = false, toastT;
const toast = (m) => { $('#toast').textContent = m; $('#toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('show'), 2600); };

const lyricText = (t) => { $('#lyric').textContent = t; $('#lyric').classList.toggle('long', t.length > 38); }; // `long`: the icon skin shrinks it to leave room for the icons

// ---------- look: the classic stage, or the icon skin with stickers ----------
let atlas = null;
const stickers = []; // [canvas, () => icon name]
const newSticker = (name) => { const c = document.createElement('canvas'); c.className = 'stk'; c.hidden = true; c.setAttribute('aria-hidden', 'true'); stickers.push([c, name]); return c; };
const paint = ([c, name]) => { const d = document.documentElement.dataset; if (atlas && d.skin === 'icons') sticker(c, atlas.icons[name()], d.victory ? 'win' : d.style); };
let nudge = +(query('nudge') ?? store.get('nudge', 0)) || 0; // icon timing against the sound in ms, later is positive; the classic look ignores it
function setNudge(ms) { nudge = Math.max(-200, Math.min(200, Math.round(ms / 20) * 20)); sync.ms = document.documentElement.dataset.skin === 'icons' ? nudge : 0; $('#nudge').textContent = `${nudge > 0 ? '+' : ''}${nudge} ms`; }
$$('.timing button').forEach((b) => { b.onclick = () => { setNudge(nudge + +b.dataset.d); store.set('nudge', nudge); }; });
function setSkin(name) {
  document.documentElement.dataset.skin = name; $$('.looks button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === name));
  setNudge(nudge); stage.setSkin(name).then((a) => { if (a) { atlas = a; stickers.forEach(paint); } });
}
$$('.looks button').forEach((b) => { b.onclick = () => { store.set('skin', b.dataset.k); setSkin(b.dataset.k); }; });
setSkin([query('skin'), store.get('skin', null), DEFAULT_SKIN].find((s) => s === 'icons' || s === 'classic'));

// ---------- loading: fetch the list now, decode after the first tap (iPhone rule) ----------
fetch('audio/manifest.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((m) => {
  manifest = m; if (m.rootHz) E.rootHz = m.rootHz; buildDemos(); $('#start').disabled = false; $('#start').textContent = 'Press if homework is done';
  if (new URLSearchParams(location.search).get('autoplay')) setTimeout(() => $('#start').click(), 300);
}).catch(() => { $('#start').textContent = 'Could not load. Refresh the page.'; });
let loading = null;
function unlock() { // the context is created and resumed synchronously, inside the tap
  E.init(); E.wake();
  if (ready) return Promise.resolve(true);
  return (loading ||= warmUp().finally(() => { loading = null; }));
}
async function warmUp() {
  $('#start').disabled = true;
  try { await E.load(manifest, (p) => { $('#start').textContent = `Warming up Dad ${Math.round(p * 100)}%`; }); }
  catch (e) { console.error(e); $('#start').disabled = false; $('#start').textContent = 'Could not load. Tap to retry'; return false; }
  ready = true; $('#start').hidden = true; $('#play').disabled = $('#mute').disabled = false; return true;
}
const allDone = () => tasks.length > 0 && tasks.every((t) => t.done);
$('#start').onclick = async () => {
  if (!(await unlock())) return;
  if (!won && allDone()) { finished(); return; }
  E.start(); toast(won ? 'Okay. This time Dad believes you.' : 'Dad does not believe you.');
};
// iPhone: calls, Siri and tab switches suspend audio. Resume when we come back, or on the next touch.
document.addEventListener('visibilitychange', () => { if (!document.hidden) E.wake(); });
addEventListener('pageshow', () => E.wake());
// iOS only counts touchend and click as gestures that may restart audio, so wake on those too.
addEventListener('touchend', () => E.wake(), { passive: true });
addEventListener('click', () => E.wake());
for (const n of ['touchend', 'click']) addEventListener(n, () => E.wake(), { capture: true, passive: true });

// ---------- transport ----------
$('#play').onclick = () => { clearTimeout(victoryT); E.wake(); E.playing ? E.stop() : E.start(E.bar); };
E.on('state', (p) => {
  if (p && !deadline) setDeadline(+$('#mins').value, hourEnd);
  if (!p) unduck();
  $('#play').textContent = p ? 'Pause' : 'Play'; $('#play').setAttribute('aria-label', p ? 'Pause' : 'Play'); });
let dodges = 0;
const dodge = (e) => {
  if (!E.playing || won || dodges >= 3 || calmMotion) return false;
  dodges++; e.preventDefault(); $('#mute').style.transform = `translate(${-40 - Math.random() * 70}px,${(Math.random() - 0.5) * 70}px) rotate(${(Math.random() - 0.5) * 24}deg)`;
  toast(['Nice try.', 'Homework is easier to catch.', 'Okay, okay. Next one works.'][dodges - 1]);
  if (dodges === 3) setTimeout(() => { $('#mute').style.transform = ''; }, 400);
  return true;
};
let swallow = false;
$('#mute').addEventListener('pointerdown', (e) => { swallow = dodge(e); });
$('#mute').onclick = () => { if (swallow) { swallow = false; return; } clearTimeout(victoryT); E.stop(); dodges = 0; toast(won ? 'Stopped. Dad is still proud.' : 'Stopped. The homework is still there.'); };
const seek = (f) => { const b = Math.max(0, Math.min(E.song.length - 1, Math.floor(f * E.song.length))); E.bar = b; if (E.playing) E.start(b); showProgress(b, 0); };
$('#progress').onclick = (e) => { if (!ready) return; const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
$('#progress').onkeydown = (e) => { if (!ready) return; const d = { ArrowRight: 2, ArrowLeft: -2 }[e.key]; if (d) seek((E.bar + d + 0.01) / E.song.length); };
const showProgress = (b, s) => { const p = ((b + s / 16) / E.song.length) * 100; $('#progress i').style.width = p + '%'; $('#progress').setAttribute('aria-valuenow', Math.round(p)); };
$$('.styles button').forEach((b) => { b.onclick = () => E.setStyle(b.dataset.s); });
E.on('style', (s) => { document.documentElement.dataset.style = s; $$('.styles button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === s)); $('meta[name=theme-color]').content = { dad: '#f7dc6a', trap: '#20382f', hyper: '#ff9ad5', win: '#2450cf' }[s]; stickers.forEach(paint); });
$$('nav button').forEach((b) => { b.onclick = () => { $$('nav button').forEach((x) => x.setAttribute('aria-selected', x === b)); $$('.panel').forEach((p) => { p.hidden = p.id !== b.dataset.tab; }); if (b.dataset.tab === 'how') drawDemos(); }; });

// ---------- homework and nagging ----------
let tasks = store.get('tasks', ['Problem set for Smitha', 'USACO Bronze practice', 'Fix every failing test case'].map((t) => ({ t, done: false })));
let deadline = 0, nextNag = 0, nagI = 0, nagging = 0, won = false, victoryT = 0;
const setDeadline = (m, at) => { deadline = at || Date.now() + Math.max(1, m || 60) * 60000; startAt = Date.now(); nextNag = Date.now() + 45000; timeUp = false; };
// By default the countdown runs to the next full hour, when tutoring starts.
let timeUp = false, hourEnd = new Date().setMinutes(60, 0, 0);
if (hourEnd - Date.now() < 120000) hourEnd += 3600000;
$('#mins').value = Math.ceil((hourEnd - Date.now()) / 60000);
let startAt = Date.now();
$('#mins').onchange = (e) => { hourEnd = 0; setDeadline(+e.target.value); };
function renderTasks() {
  store.set('tasks', tasks);
  $('#tasks').replaceChildren(...tasks.map((k, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), x = document.createElement('button');
    li.className = k.done ? 'done' : ''; b.className = 't'; b.textContent = k.t; b.setAttribute('aria-pressed', k.done); b.style.background = 'var(--card)'; b.style.color = 'inherit';
    b.onclick = () => { k.done = !k.done; store.set('tasks', tasks); li.className = k.done ? 'done' : ''; b.setAttribute('aria-pressed', k.done); if (k.done) finished(); else leaveVictory(); };
    x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Remove ${k.t}`); x.onclick = () => { tasks.splice(i, 1); renderTasks(); };
    li.append(b, x); return li;
  }));
}
$('#addform').onsubmit = (e) => { e.preventDefault(); const v = $('#newtask').value.trim(); if (!v) return; tasks.push({ t: v, done: false }); leaveVictory(); $('#newtask').value = ''; renderTasks(); };
function finished() {
  if (!allDone()) { nextNag = Date.now() + 90000; toast('One down. Dad is calming down.'); if (ready) E.pad('clip_faith'); return; }
  won = true; E.nag = 0; clearTimeout(victoryT); $('#mute').style.transform = '';
  if (E.ctx) { E.wake(); E.stop(); }
  E.song = VICTORY; E.bar = 0; E.setStyle('win'); showProgress(0, 0);
  document.documentElement.dataset.victory = '1'; stage.setVictory(true); stage.confetti();
  $('#sec').textContent = 'Victory remix'; lyricText(manifest?.files.proud?.text || 'Dad is proud of you.');
  if (!ready) return;
  E.play('proud', { gain: 1.2 }); stage.say('proud');
  victoryT = setTimeout(() => { if (won) E.start(0); }, (E.buffers.proud?.duration || 0) * 1000 + 250);
}
function leaveVictory() {
  if (!won) return;
  won = false; clearTimeout(victoryT); delete document.documentElement.dataset.victory; stage.setVictory(false);
  if (E.ctx) E.stop();
  E.song = SONG; E.bar = 0; E.setStyle('dad'); showProgress(0, 0); nextNag = Date.now() + 25000; dodges = 0;
  $('#sec').textContent = 'For Julia'; lyricText('More homework? Dad is back.');
  if (ready) E.start(0);
}
const MOODS = ['Dad is warming up', 'Dad cleared his throat', 'Dad found the chorus', 'Dad is doing the hand moves', 'Dad is calling your friends'];
let duckT = 0, mood = 0;
const moodPic = newSticker(() => atlas.moods?.[mood]); $('.meter').prepend(moodPic);
function unduck() { clearTimeout(duckT); nagging = 0; if (E.ctx) E.ramp(E.vox.gain, E.voxLevel, 0.1); }
setInterval(() => {
  const now = Date.now(), left = deadline ? Math.max(0, deadline - now) : hourEnd ? Math.max(0, hourEnd - now) : +$('#mins').value * 60000, s = Math.ceil(left / 1000);
  if (deadline && !left && !timeUp) { timeUp = true; if (E.playing && !won) { E.stop(); E.airhorn?.(); $('#sec').textContent = 'Time is up'; lyricText('Song over. Go see Smitha!'); } }
  $('#count').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const open = tasks.filter((t) => !t.done).length, frac = tasks.length ? open / tasks.length : 0;
  const elapsed = deadline ? (now - startAt) / Math.max(1, deadline - startAt) : 0;
  const lvl = won || !open ? 0 : Math.min(4, (0.25 + elapsed * 1.6) * 4 * frac);
  E.nag = lvl; $('#meter').style.width = lvl * 25 + '%'; $('#mood').textContent = won ? 'Dad is proud of you' : MOODS[Math.min(4, Math.floor(lvl))];
  if (mood !== Math.min(4, Math.floor(lvl))) { mood = Math.min(4, Math.floor(lvl)); paint([moodPic, () => atlas.moods?.[mood]]); }
  if (E.playing && open && deadline && now > nextNag) {
    nextNag = now + (55 - lvl * 7) * 1000; const id = NAGS[nagI++ % NAGS.length], b = E.buffers[id];
    if (b) { E.ramp(E.vox.gain, E.voxLevel * 0.25, 0.05); E.play(id, { gain: 1.2, bus: E.pads }); stage.say(id); line = null; nagging = now + b.duration * 1000; $('#sec').textContent = 'Interruption'; lyricText(manifest.files[id].text || 'Do your homework.'); clearTimeout(duckT); duckT = setTimeout(unduck, b.duration * 1000); }
  }
}, 500);
renderTasks();

// ---------- pads and effects ----------
let mode = 'plain';
[['plain', 'Plain'], ['chop', 'Chop'], ['chip', 'Chipmunk'], ['monster', 'Monster'], ['stairs', 'Melody'], ['reverse', 'Backwards'], ['scratch', 'Scratch']].forEach(([m, n]) => {
  const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', m === mode);
  b.onclick = () => { mode = m; [...$('#modes').children].forEach((x) => x.setAttribute('aria-pressed', x === b)); }; $('#modes').append(b);
});
const keyPads = {};
PADS.forEach(([id, label, key]) => {
  const b = document.createElement('button'), k = document.createElement('kbd'); b.textContent = label; k.textContent = key; b.prepend(newSticker(() => atlas.pads?.[id])); b.append(k); b.style.touchAction = 'manipulation';
  const hit = async () => { if (!ready && !(manifest && await unlock())) return; E.wake(); E.pad(id, mode); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 140); stage.flash(); };
  b.onpointerdown = (e) => { if (ready) hit(); else b.dataset.wait = 1; };
  b.onclick = (e) => { if (b.dataset.wait || e.detail === 0) { delete b.dataset.wait; hit(); } };
  keyPads[key] = hit; $('#grid').append(b);
});
$$('#fx button').forEach((b) => {
  const set = (on) => { if (!ready) return; E.fx(b.dataset.fx, on); b.classList.toggle('hit', on); };
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); set(true); }; b.onpointerup = b.onpointercancel = () => set(false); b.oncontextmenu = (e) => e.preventDefault();
  b.onkeydown = (e) => { if (e.key === ' ' && !e.repeat) set(true); }; b.onkeyup = (e) => { if (e.key === ' ') set(false); }; b.onblur = () => set(false);
});
const xy = $('#xy'), dot = $('#xy i');
const move = (e) => { if (!ready || !xy.hasPointerCapture(e.pointerId)) return; const r = xy.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); dot.style.cssText = `display:block;left:${x * 100}%;top:${y * 100}%`; E.xy(x, 1 - y); };
xy.onpointerdown = (e) => { xy.setPointerCapture(e.pointerId); move(e); }; xy.onpointermove = move;
xy.onpointerup = xy.onpointercancel = () => { dot.style.display = 'none'; if (ready) E.xy(null); };
addEventListener('keydown', (e) => {
  if (e.target.matches('input') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ' && !e.target.matches('button') && ready) { e.preventDefault(); $('#play').click(); }
  keyPads[e.key.toLowerCase()]?.();
});

// ---------- beat lab ----------
const TR = [['clip_homework', 'Homework'], ['clip_do', 'Do'], ['clip_getaway', 'Get away'], ['clip_smeetha', 'Smitha yell'], ['inst_smeetha', 'Smitha synth'], ['clip_no', 'No']];
const blank = () => Array(16).fill(0);
let saved = store.get('seq', null);
E.seq = TR.map(([id, name], i) => ({ id, name, semi: saved?.[i]?.semi || 0, steps: saved?.[i]?.steps || blank() }));
const PITCH = [0, 7, 12, -7, -12], trackPics = E.seq.map((t) => newSticker(() => atlas.tracks?.[t.id]));
function renderSeq() {
  E.seq.forEach((t) => { t.rate = 2 ** (t.semi / 12); });
  store.set('seq', E.seq.map(({ semi, steps }) => ({ semi, steps })));
  $('#seq').replaceChildren(...E.seq.map((t, n) => {
    const d = document.createElement('div'), h = document.createElement('header'), p = document.createElement('button'), c = document.createElement('div');
    d.className = 'track'; h.textContent = t.name; p.textContent = `Pitch ${t.semi > 0 ? '+' : ''}${t.semi}`; p.onclick = () => { t.semi = PITCH[(PITCH.indexOf(t.semi) + 1) % PITCH.length]; renderSeq(); };
    h.prepend(trackPics[n]); h.append(p); c.className = 'cells';
    t.steps.forEach((on, i) => { const b = document.createElement('button'); b.className = on ? 'on' : ''; b.setAttribute('aria-label', `${t.name} step ${i + 1}`); b.setAttribute('aria-pressed', !!on); b.onclick = () => { t.steps[i] = t.steps[i] ? 0 : 1; b.classList.toggle('on', !!t.steps[i]); b.setAttribute('aria-pressed', !!t.steps[i]); store.set('seq', E.seq.map(({ semi, steps }) => ({ semi, steps }))); }; c.append(b); });
    d.append(h, c); return d;
  }));
}
renderSeq();
$('#rapper').onclick = (e) => { E.rapper = !E.rapper; if (!E.rapper && E.ctx) E.hush(); e.target.setAttribute('aria-pressed', E.rapper); e.target.textContent = E.rapper ? 'Rapper on' : 'Rapper off'; };
$('#clear').onclick = () => { E.seq.forEach((t) => { t.steps = blank(); }); renderSeq(); };
$('#shuffle').onclick = () => { E.seq.forEach((t, k) => { t.steps = blank().map((_, i) => +(Math.random() < (i % 4 ? 0.13 : 0.24) + (k === 1 ? 0.1 : 0))); t.semi = PITCH[Math.floor(Math.random() * PITCH.length)]; }); renderSeq(); };

// ---------- how it works ----------
let demoCanvases = [];
function buildDemos() {
  $('#demos').replaceChildren(...(manifest.demos || []).map((d) => {
    const el = document.createElement('div'); el.className = 'demo';
    const h = document.createElement('h3'), p = document.createElement('p'), ab = document.createElement('div'); h.textContent = d.title; p.textContent = d.text; ab.className = 'ab';
    d.steps.forEach((s) => { const b = document.createElement('button'), n = document.createElement('span'), c = document.createElement('canvas'); n.textContent = s.label; c.width = 300; c.height = 40; b.append(n, c); demoCanvases.push([c, s.id]); b.onclick = async () => { if (!(await unlock())) return; drawDemos(); clearTimeout(victoryT); E.demo(s); }; ab.append(b); });
    el.append(h, p, ab); return el;
  }));
}
function drawDemos() {
  for (const [c, id] of demoCanvases) {
    const b = E.buffers[id]; if (!b) continue; const d = b.getChannelData(0), g = c.getContext('2d'), n = 100, w = Math.floor(d.length / n);
    g.clearRect(0, 0, 300, 40); g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--mark');
    for (let i = 0; i < n; i++) { let m = 0; for (let j = 0; j < w; j += 8) m = Math.max(m, Math.abs(d[i * w + j])); g.fillRect(i * 3, 20 - m * 19, 2, Math.max(1, m * 38)); }
  }
}

// ---------- stage hooks (the canvas itself lives in stage.js) ----------
// Karaoke: each word lights up on the 16th note it is sung on (timings come from the audio build).
let line = null;
function showLine(v, startBar) {
  const f = manifest.files[v.id], words = f.steps && f.words;
  line = words ? { words, at: v.at || 0, startBar, n: E.song.length } : null;
  if (!words) { lyricText(f.text); return; }
  $('#lyric').classList.remove('long');
  let part = 0, len = 0; line.part = words.map(([w]) => { // the icon skin shows a long line in parts of two rows, cut at punctuation where there is some
    if (len + w.length > 38) { part++; len = 0; } const p = part; len += w.length + 1; if (len > 18 && /[,.?!]$/.test(w)) { part++; len = 0; } return p; });
  $('#lyric').replaceChildren(...words.flatMap(([w], i) => { const s = document.createElement('span'); s.textContent = w; s.className = line.part[i] ? 'off' : ''; return i ? [' ', s] : [s]; }));
}
const sing = nudged(E, ({ step, bar, info }) => {
  if (line && Date.now() > nagging) {
    const pos = ((bar - line.startBar + line.n) % line.n) * 16 + step - line.at, spans = $('#lyric').children;
    let now = 0; line.words.forEach(([, at], i) => { spans[i]?.classList.toggle('on', at <= pos + 0.5); if (at <= pos + 1.5) now = line.part[i]; });
    line.part.forEach((p, i) => spans[i]?.classList.toggle('off', p !== now));
  }
  if (step === 0 && Date.now() > nagging) {
    const v = ((info.cont ? E.song[bar - 1]?.vox : info.vox) || []).find((x) => manifest.files[x.id]?.text);
    if (v && E.rapper) showLine(v, info.cont ? bar - 1 : bar);
    $('#sec').textContent = won ? 'Victory remix' : info.sec || '';
  }
});
E.on('step', (ev) => {
  if (!manifest) return;
  const { step } = ev; showProgress(ev.bar, step); sing(ev);
  if (!$('#lab').hidden) $$('.cells').forEach((c) => [...c.children].forEach((b, i) => b.classList.toggle('now', i === step)));
});

// ---------- preview switches: index.html?tab=pads&style=trap (no sound involved) ----------
{
  const q = new URLSearchParams(location.search);
  if (q.get('tab')) document.querySelector(`nav [data-tab="${CSS.escape(q.get('tab'))}"]`)?.click();
  if (STYLES[q.get('style')]) E.setStyle(q.get('style'));
  else if (q.get('style') === 'win') document.documentElement.dataset.style = 'win';
  if (q.get('win')) { document.documentElement.dataset.victory = '1'; stage.setVictory(true); }
}
