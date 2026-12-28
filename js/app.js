// Puts the app together: loading, transport, styles, tabs and the look. The rest lives in the modules below.
import { Engine, STYLES } from './engine.js?v=18';
import { SONG } from './song.js?v=18';
import { createStage, sticker } from './stage.js?v=18';
import { $, $$, store, toast, query, fetchBytes } from './util.js?v=18';
import { sync } from './clock.js?v=18';
import { initLyrics, lyricText, sectionText } from './lyrics.js?v=18';
import { initHomework, syncVictory, cancelVictoryStart } from './homework.js?v=18';
import { initPhone, revive } from './phone.js?v=18';
import { initPanels, buildDemos, drawDemos } from './panels.js?v=18';

const DEFAULT_SKIN = 'icons'; // what a first visit shows: 'classic' or 'icons'
const root = document.documentElement;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const E = new Engine(); E.song = SONG; window.E = E;
// What the modules share. `style` is the chosen style, which victory covers up for a while.
const app = {
  E, stage: createStage($('#screen'), E), manifest: null, ready: false, won: false, stuck: false, style: 'dad', atlas: null,
  sticker: newSticker, paint, unlock, showProgress, showPlay, showTab, resetDodges: () => { dodges = 0; },
  play: () => { if (app.ready && !E.playing) playSong(); },
};

// ---------- look: the classic stage, or the icon skin with stickers ----------
const stickers = new Map(); // canvas -> () => its icon
function newSticker(icon) {
  const c = document.createElement('canvas'); c.className = 'stk'; c.hidden = true; c.setAttribute('aria-hidden', 'true');
  stickers.set(c, icon); return c;
}
function paint(c) { if (app.atlas && root.dataset.skin === 'icons') sticker(c, app.atlas.icons[stickers.get(c)()], root.dataset.victory ? 'win' : root.dataset.style); }
const paintAll = () => { for (const c of stickers.keys()) paint(c); };
let nudge = 0; // icon timing against the sound in ms, later is positive; the classic look ignores it
function setNudge(ms) {
  nudge = Math.max(-200, Math.min(200, Math.round((+ms || 0) / 20) * 20)); sync.ms = root.dataset.skin === 'icons' ? nudge : 0;
  $('#nudge').textContent = `${nudge > 0 ? '+' : ''}${nudge} ms`;
}
function setSkin(name) {
  root.dataset.skin = name; $$('.looks button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === name));
  setNudge(nudge); app.stage.setSkin(name).then((a) => { if (a) { app.atlas = a; paintAll(); } });
}

// ---------- loading: fetch the list now, decode after the first tap (iPhone rule) ----------
let listing = null, loading = null;
function loadManifest() {
  return (listing ||= fetchBytes('audio/manifest.json', { cache: 'no-cache' }).then((b) => {
    const m = JSON.parse(new TextDecoder().decode(b)); if (!m?.files) throw new Error('empty manifest');
    app.manifest = m; if (m.rootHz) E.rootHz = m.rootHz; buildDemos();
  }).finally(() => { listing = null; }));
}
function loadFailed(e) {
  console.warn(e); $('#start').disabled = $('#play').disabled = false; $('#start').textContent = 'Could not load. Tap to retry';
}
function unlock() { // the context is created and resumed synchronously, inside the tap
  E.init(); E.wake();
  if (app.ready) return Promise.resolve(true);
  return (loading ||= warmUp().finally(() => { loading = null; }));
}
async function warmUp() {
  $('#start').disabled = $('#play').disabled = true; $('#start').textContent = 'Loading Dad…';
  try {
    if (!app.manifest) await loadManifest();
    await E.load(app.manifest, (p) => { $('#start').textContent = `Warming up Dad ${Math.round(p * 100)}%`; });
  } catch (e) { loadFailed(e); return false; }
  app.ready = true; $('#start').hidden = true; $('#play').disabled = $('#mute').disabled = false; return true;
}

// ---------- transport ----------
// The name of a bar's section. The song calls all its verses the same, so count them.
function sectionName(b) {
  const { song } = E, sec = song[b]?.sec || ''; if (sec !== 'AI Dad raps') return sec;
  return 'Verse ' + song.slice(0, b + 1).filter((x, i) => x.sec === sec && song[i - 1]?.sec !== sec).length;
}
function showProgress(b, s) {
  const p = ((b + s / 16) / E.song.length) * 100;
  $('#progress i').style.width = p + '%'; $('#progress').setAttribute('aria-valuenow', Math.round(p));
  if (!s) $('#progress').setAttribute('aria-valuetext', `${sectionName(b)}, bar ${b + 1} of ${E.song.length}`);
}
function playSong() { cancelVictoryStart(); if (!syncVictory(true)) E.start(E.bar); }
$('#start').onclick = async () => {
  if (!(await unlock())) return;
  const had = app.won; playSong();
  if (had || !app.won) toast(had ? 'Okay. This time Dad believes you.' : 'Dad does not believe you.');
};
$('#play').onclick = () => {
  if (!app.ready) { $('#start').click(); return; }
  if (app.stuck) { revive(); return; }
  if (E.playing) E.stop(); else playSong();
};
function showPlay() { const t = E.playing && !app.stuck ? 'Pause' : 'Play'; $('#play').textContent = t; $('#play').setAttribute('aria-label', t); }
E.on('state', (p) => { showPlay(); if (!p) $('#mute').style.transform = ''; });
E.on('step', (ev) => { if (app.manifest && scrub < 0) showProgress(ev.bar, ev.step); });

// "Make it stop" runs away three times, then stops and goes back to the start.
let dodges = 0, swallow = false;
function dodge(e) {
  if (!E.playing || app.stuck || app.won || dodges >= 3 || calmMotion) return false;
  dodges++; e.preventDefault();
  $('#mute').style.transform = `translate(${-40 - Math.random() * 70}px,${(Math.random() - 0.5) * 70}px) rotate(${(Math.random() - 0.5) * 24}deg)`;
  toast(['Nice try.', 'Homework is easier to catch.', 'Okay, okay. Next one works.'][dodges - 1]);
  if (dodges === 3) setTimeout(() => { $('#mute').style.transform = ''; }, 400);
  return true;
}
$('#mute').addEventListener('pointerdown', (e) => { swallow = dodge(e); });
$('#mute').onclick = (e) => {
  if (swallow && e.detail) { swallow = false; return; }
  cancelVictoryStart(); E.stop(); E.bar = 0; showProgress(0, 0); dodges = 0;
  sectionText(app.won ? 'Victory remix' : 'For Julia'); lyricText('Do your homework: the song');
  toast(app.won ? 'Stopped. Dad is still proud.' : 'Stopped. The homework is still there.');
};

// The ruler: tap or drag to a bar line; the jump happens on letting go.
let scrub = -1; // the bar under the finger
function seek(bar) { const b = Math.max(0, Math.min(E.song.length - 1, bar)); E.bar = b; if (E.playing) E.start(b); showProgress(b, 0); }
const ruler = $('#progress'), scrubName = $('#scrubname');
function drag(e) {
  const r = ruler.getBoundingClientRect(); scrub = Math.max(0, Math.min(E.song.length - 1, Math.floor(((e.clientX - r.left) / r.width) * E.song.length)));
  showProgress(scrub, 0); scrubName.textContent = sectionName(scrub); scrubName.hidden = false;
}
ruler.onpointerdown = (e) => { if (!app.ready || e.button) return; try { ruler.setPointerCapture(e.pointerId); } catch {} drag(e); };
ruler.onpointermove = (e) => { if (scrub >= 0) drag(e); };
ruler.onpointerup = () => { const b = scrub; scrub = -1; scrubName.hidden = true; if (b >= 0) seek(b); };
ruler.onpointercancel = () => { if (scrub < 0) return; scrub = -1; scrubName.hidden = true; showProgress(E.bar, 0); };
ruler.onkeydown = (e) => { const d = { ArrowRight: 2, ArrowLeft: -2 }[e.key]; if (d && app.ready) seek(E.bar + d); };

// ---------- styles and tabs ----------
$$('.styles button').forEach((b) => { b.onclick = () => { app.style = b.dataset.s; store.set('style', app.style); E.setStyle(app.style); }; });
E.on('style', (s) => {
  root.dataset.style = s; $$('.styles button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === s));
  $('meta[name=theme-color]').content = { dad: '#f7dc6a', trap: '#20382f', hyper: '#ff9ad5', win: '#2450cf' }[s];
  paintAll(); drawDemos();
});
function showTab(name) {
  if (!$$('nav button').some((b) => b.dataset.tab === name)) return;
  $$('nav button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === name));
  $$('.panel').forEach((p) => { p.hidden = p.id !== name; }); drawDemos();
}
$$('nav button').forEach((b) => { b.onclick = () => showTab(b.dataset.tab); });

// ---------- start up ----------
initLyrics(app); initHomework(app); initPanels(app); initPhone(app);
app.style = store.get('style', 'dad', (s) => ['dad', 'trap', 'hyper'].includes(s));
E.setStyle(app.style);
$$('.timing button').forEach((b) => { b.onclick = () => { setNudge(nudge + +b.dataset.d); store.set('nudge', nudge); }; });
$$('.looks button').forEach((b) => { b.onclick = () => { store.set('skin', b.dataset.k); setSkin(b.dataset.k); }; });
nudge = +(query('nudge') ?? store.get('nudge', 0)) || 0;
setSkin([query('skin'), store.get('skin', null), DEFAULT_SKIN].find((s) => s === 'icons' || s === 'classic'));

// Preview switches: index.html?tab=pads&style=trap (no sound involved)
{
  const q = new URLSearchParams(location.search), style = q.get('style');
  if (q.get('tab')) showTab(q.get('tab'));
  if (Object.hasOwn(STYLES, style)) { if (style !== 'win') app.style = style; E.setStyle(style); }
  if (q.get('win')) { root.dataset.victory = '1'; app.stage.setVictory(true); }
}

loadManifest().then(() => {
  if (loading) return; // someone already tapped a pad: the warm-up owns the button now
  $('#start').disabled = false; $('#start').textContent = 'Press if homework is done';
  if (new URLSearchParams(location.search).get('autoplay')) setTimeout(() => $('#start').click(), 300);
}).catch((e) => { if (!loading) loadFailed(e); });
