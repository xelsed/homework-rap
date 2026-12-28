import { Engine, STYLES } from './engine.js';
import { SONG, PADS, NAGS } from './song.js';
import { createStage } from './stage.js';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const E = new Engine(); E.song = SONG; window.E = E;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = createStage($('#screen'), E);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
let manifest, ready = false, toastT;
const toast = (m) => { $('#toast').textContent = m; $('#toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('show'), 2600); };

// ---------- loading: fetch the list now, decode after the first tap (iPhone rule) ----------
fetch('audio/manifest.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((m) => {
  manifest = m; buildDemos(); $('#start').disabled = false; $('#start').textContent = 'Press if homework is done';
}).catch(() => { $('#start').textContent = 'Could not load. Refresh the page.'; });
async function unlock() {
  E.init(); E.ctx.resume();
  if (ready) return true;
  $('#start').disabled = true;
  try { await E.load(manifest, (p) => { $('#start').textContent = `Warming up Dad ${Math.round(p * 100)}%`; }); }
  catch (e) { console.error(e); $('#start').disabled = false; $('#start').textContent = 'Could not load. Tap to retry'; return false; }
  ready = true; $('#start').hidden = true; $('#play').disabled = $('#mute').disabled = false; return true;
}
$('#start').onclick = async () => { if (await unlock()) { E.start(); if (!deadline) setDeadline(+$('#mins').value); toast('Dad does not believe you.'); } };

// ---------- transport ----------
$('#play').onclick = () => { E.ctx.resume(); E.playing ? E.stop() : E.start(E.bar); };
E.on('state', (p) => { $('#play').textContent = p ? 'Pause' : 'Play'; $('#play').setAttribute('aria-label', p ? 'Pause' : 'Play'); });
let dodges = 0;
const dodge = (e) => {
  if (!E.playing || dodges >= 3 || calmMotion) return false;
  dodges++; e.preventDefault(); $('#mute').style.transform = `translate(${-40 - Math.random() * 70}px,${(Math.random() - 0.5) * 70}px) rotate(${(Math.random() - 0.5) * 24}deg)`;
  toast(['Nice try.', 'Homework is easier to catch.', 'Okay, okay. Next one works.'][dodges - 1]);
  if (dodges === 3) setTimeout(() => { $('#mute').style.transform = ''; }, 400);
  return true;
};
let swallow = false;
$('#mute').addEventListener('pointerdown', (e) => { swallow = dodge(e); });
$('#mute').onclick = () => { if (swallow) { swallow = false; return; } E.stop(); dodges = 0; toast('Stopped. The homework is still there.'); };
const seek = (f) => { const b = Math.max(0, Math.min(SONG.length - 1, Math.floor(f * SONG.length))); E.bar = b; if (E.playing) E.start(b); showProgress(b, 0); };
$('#progress').onclick = (e) => { if (!ready) return; const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
$('#progress').onkeydown = (e) => { if (!ready) return; const d = { ArrowRight: 2, ArrowLeft: -2 }[e.key]; if (d) seek((E.bar + d + 0.01) / SONG.length); };
const showProgress = (b, s) => { const p = ((b + s / 16) / SONG.length) * 100; $('#progress i').style.width = p + '%'; $('#progress').setAttribute('aria-valuenow', Math.round(p)); };
$$('.styles button').forEach((b) => { b.onclick = () => E.setStyle(b.dataset.s); });
E.on('style', (s) => { document.documentElement.dataset.style = s; $$('.styles button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === s)); $('meta[name=theme-color]').content = { dad: '#f7dc6a', trap: '#20382f', hyper: '#ff9ad5' }[s]; });
$$('nav button').forEach((b) => { b.onclick = () => { $$('nav button').forEach((x) => x.setAttribute('aria-selected', x === b)); $$('.panel').forEach((p) => { p.hidden = p.id !== b.dataset.tab; }); if (b.dataset.tab === 'how') drawDemos(); }; });

// ---------- homework and nagging ----------
let tasks = store.get('tasks', ['Problem set for Smeetha', 'UNESCO bronze practice', 'Check every proof'].map((t) => ({ t, done: false })));
let deadline = 0, nextNag = 0, nagI = 0, nagging = 0, won = false;
const setDeadline = (m) => { deadline = Date.now() + Math.max(1, m || 60) * 60000; startAt = Date.now(); nextNag = Date.now() + 25000; };
let startAt = Date.now();
$('#mins').onchange = (e) => setDeadline(+e.target.value);
function renderTasks() {
  store.set('tasks', tasks);
  $('#tasks').replaceChildren(...tasks.map((k, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), x = document.createElement('button');
    li.className = k.done ? 'done' : ''; b.className = 't'; b.textContent = k.t; b.setAttribute('aria-pressed', k.done); b.style.background = 'var(--card)'; b.style.color = 'inherit';
    b.onclick = () => { k.done = !k.done; renderTasks(); if (k.done) finished(); else won = false; };
    x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Remove ${k.t}`); x.onclick = () => { tasks.splice(i, 1); renderTasks(); };
    li.append(b, x); return li;
  }));
}
$('#addform').onsubmit = (e) => { e.preventDefault(); const v = $('#newtask').value.trim(); if (!v) return; tasks.push({ t: v, done: false }); won = false; $('#newtask').value = ''; renderTasks(); };
async function finished() {
  if (tasks.every((t) => t.done)) {
    won = true; E.nag = 0; E.stop(); E.setStyle('dad');
    if (ready) E.play('proud'); $('#sec').textContent = 'All done'; $('#lyric').textContent = 'Dad is proud. The song is over.'; stage.confetti();
  } else { nextNag = Date.now() + 90000; toast('One down. Dad is calming down.'); if (ready) E.pad('clip_faith'); }
}
const MOODS = ['Dad is warming up', 'Dad cleared his throat', 'Dad found the chorus', 'Dad is doing the hand moves', 'Dad is calling your friends'];
setInterval(() => {
  const now = Date.now(), left = deadline ? Math.max(0, deadline - now) : +$('#mins').value * 60000, s = Math.ceil(left / 1000);
  $('#count').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const open = tasks.filter((t) => !t.done).length, frac = tasks.length ? open / tasks.length : 0;
  const elapsed = deadline ? (now - startAt) / Math.max(1, deadline - startAt) : 0;
  const lvl = won || !open ? 0 : Math.min(4, (0.25 + elapsed * 1.6) * 4 * frac);
  E.nag = lvl; $('#meter').style.width = lvl * 25 + '%'; $('#mood').textContent = won ? 'Dad is proud of you' : MOODS[Math.min(4, Math.floor(lvl))];
  if (E.playing && open && deadline && now > nextNag) {
    nextNag = now + (40 - lvl * 7) * 1000; const id = NAGS[nagI++ % NAGS.length], b = E.buffers[id];
    if (b) { E.ramp(E.vox.gain, 0.15, 0.05); E.play(id, { gain: 1.2, bus: E.pads }); nagging = now + b.duration * 1000; $('#sec').textContent = 'Interruption'; $('#lyric').textContent = manifest.files[id].text; setTimeout(() => E.ramp(E.vox.gain, 1.15, 0.1), b.duration * 1000); }
  }
}, 500);
renderTasks();

// ---------- pads and effects ----------
let mode = 'plain';
[['plain', 'Plain'], ['chop', 'Chop'], ['chip', 'Chipmunk'], ['monster', 'Monster'], ['stairs', 'Melody'], ['reverse', 'Backwards']].forEach(([m, n]) => {
  const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', m === mode);
  b.onclick = () => { mode = m; [...$('#modes').children].forEach((x) => x.setAttribute('aria-pressed', x === b)); }; $('#modes').append(b);
});
const keyPads = {};
PADS.forEach(([id, label, key]) => {
  const b = document.createElement('button'), k = document.createElement('kbd'); b.textContent = label; k.textContent = key; b.append(k);
  const hit = async () => { if (!ready && !(manifest && await unlock())) return; E.ctx.resume(); E.pad(id, mode); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 140); stage.flash(); };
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
const TR = [['clip_homework', 'Homework', 1], ['clip_do', 'Do', 1], ['clip_smeetha', 'Smeetha', 1], ['inst_smeetha', 'Smeetha synth', 1], ['clip_no', 'No', 1]];
const blank = () => Array(16).fill(0);
let saved = store.get('seq', null);
E.seq = TR.map(([id, name], i) => ({ id, name, semi: saved?.[i]?.semi || 0, steps: saved?.[i]?.steps || blank() }));
const PITCH = [0, 7, 12, -7, -12];
function renderSeq() {
  E.seq.forEach((t) => { t.rate = 2 ** (t.semi / 12); });
  store.set('seq', E.seq.map(({ semi, steps }) => ({ semi, steps })));
  $('#seq').replaceChildren(...E.seq.map((t) => {
    const d = document.createElement('div'), h = document.createElement('header'), p = document.createElement('button'), c = document.createElement('div');
    d.className = 'track'; h.textContent = t.name; p.textContent = `Pitch ${t.semi > 0 ? '+' : ''}${t.semi}`; p.onclick = () => { t.semi = PITCH[(PITCH.indexOf(t.semi) + 1) % PITCH.length]; renderSeq(); };
    h.append(p); c.className = 'cells';
    t.steps.forEach((on, i) => { const b = document.createElement('button'); b.className = on ? 'on' : ''; b.setAttribute('aria-label', `${t.name} step ${i + 1}`); b.setAttribute('aria-pressed', !!on); b.onclick = () => { t.steps[i] = t.steps[i] ? 0 : 1; b.classList.toggle('on', !!t.steps[i]); b.setAttribute('aria-pressed', !!t.steps[i]); store.set('seq', E.seq.map(({ semi, steps }) => ({ semi, steps }))); }; c.append(b); });
    d.append(h, c); return d;
  }));
}
renderSeq();
$('#rapper').onclick = (e) => { E.rapper = !E.rapper; e.target.setAttribute('aria-pressed', E.rapper); e.target.textContent = E.rapper ? 'Rapper on' : 'Rapper off'; };
$('#clear').onclick = () => { E.seq.forEach((t) => { t.steps = blank(); }); renderSeq(); };
$('#shuffle').onclick = () => { E.seq.forEach((t, k) => { t.steps = blank().map((_, i) => +(Math.random() < (i % 4 ? 0.13 : 0.24) + (k === 1 ? 0.1 : 0))); t.semi = PITCH[Math.floor(Math.random() * PITCH.length)]; }); renderSeq(); };

// ---------- how it works ----------
let demoCanvases = [];
function buildDemos() {
  $('#demos').replaceChildren(...(manifest.demos || []).map((d) => {
    const el = document.createElement('div'); el.className = 'demo';
    const h = document.createElement('h3'), p = document.createElement('p'), ab = document.createElement('div'); h.textContent = d.title; p.textContent = d.text; ab.className = 'ab';
    d.steps.forEach((s) => { const b = document.createElement('button'), n = document.createElement('span'), c = document.createElement('canvas'); n.textContent = s.label; c.width = 300; c.height = 40; b.append(n, c); demoCanvases.push([c, s.id]); b.onclick = async () => { if (!(await unlock())) return; drawDemos(); if (E.playing) E.stop(); E.last?.stop?.(); E.last = E.play(s.id); }; ab.append(b); });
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
E.on('step', ({ step, bar, info }) => {
  showProgress(bar, step);
  if (step === 0 && Date.now() > nagging) {
    const v = (info.vox || []).find((x) => manifest.files[x.id]?.text);
    if (v && E.rapper) $('#lyric').textContent = manifest.files[v.id].text;
    $('#sec').textContent = info.sec || '';
  }
  if (!$('#lab').hidden) $$('.cells').forEach((c) => [...c.children].forEach((b, i) => b.classList.toggle('now', i === step)));
});

// ---------- preview switches: index.html?tab=pads&style=trap (no sound involved) ----------
{
  const q = new URLSearchParams(location.search);
  if (q.get('tab')) document.querySelector(`nav [data-tab="${CSS.escape(q.get('tab'))}"]`)?.click();
  if (STYLES[q.get('style')]) E.setStyle(q.get('style'));
  else if (q.get('style') === 'win') document.documentElement.dataset.style = 'win';
  if (q.get('win')) document.documentElement.dataset.victory = '1';
}
