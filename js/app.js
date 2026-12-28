// Puts the app together: loading, transport, styles, tabs and the look. The rest lives in the modules below.
import { Engine, STYLES } from './engine.js?v=21';
import { SONG } from './song.js?v=21';
import { createStage, sticker } from './stage.js?v=21';
import { $, $$, store, toast, query, fetchBytes } from './util.js?v=21';
import { sync } from './clock.js?v=21';
import { initLyrics, plainLyric, sectionText, TITLE } from './lyrics.js?v=21';
import { initHomework, syncVictory, cancelVictoryStart, allDone } from './homework.js?v=21';
import { initPhone, revive } from './phone.js?v=21';
import { initPanels, buildDemos, drawDemos } from './panels.js?v=21';
import { initFeel } from './feel.js?v=21';

const DEFAULT_SKIN = 'icons'; // what a first visit shows: 'classic' or 'icons'
const root = document.documentElement;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const E = new Engine(); E.song = SONG; window.E = E;
// What the modules share. `style` is the chosen style, which victory covers up for a while.
const app = {
  E, stage: createStage($('#screen'), E), manifest: null, ready: false, won: false, stuck: false, style: 'dad', atlas: null,
  sticker: newSticker, paint, unlock, showProgress, showPlay, showTab, showStart, resetDodges: () => { dodges = 0; },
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
// The big button on the stage: the joke, and under it what the button does. Before the first play it follows the homework list.
function startText(main, sub = '') { const [b, s] = $('#start').children; b.textContent = main; s.textContent = sub; s.hidden = !sub; }
function showStart() {
  if (app.ready || loading || !app.manifest) return;
  if (allDone()) startText('Homework is done!', '▶\uFE0E plays the victory remix'); else startText('Press if homework is done', '▶\uFE0E plays the song');
}
function showLoading(p) { startText(`Warming up Dad ${Math.round(p * 100)}%`); $('#progress i').style.width = p * 100 + '%'; $('#scrubname').textContent = 'Warming up…'; }
function loadManifest() {
  return (listing ||= fetchBytes('audio/manifest.json', { cache: 'no-cache' }).then((b) => {
    const m = JSON.parse(new TextDecoder().decode(b)); if (!m?.files) throw new Error('empty manifest');
    app.manifest = m; if (m.rootHz) E.rootHz = m.rootHz; buildDemos();
  }).finally(() => { listing = null; }));
}
function loadFailed(e) {
  console.warn(e); $('#start').disabled = $('#play').disabled = false; startText('Dad did not load', 'Tap to try again'); $('#scrubname').textContent = 'Not loaded';
}
function unlock() { // the context is created and resumed synchronously, inside the tap
  E.init(); E.wake();
  if (app.ready) return Promise.resolve(true);
  return (loading ||= warmUp().finally(() => { loading = null; }));
}
async function warmUp() {
  $('#start').disabled = $('#play').disabled = true; showLoading(0);
  try {
    if (!app.manifest) await loadManifest();
    await E.load(app.manifest, showLoading);
  } catch (e) { loadFailed(e); return false; }
  app.ready = true; $('#start').hidden = true; $('#play').disabled = $('#mute').disabled = false; $('#progress').removeAttribute('aria-disabled'); showProgress(E.bar, 0); return true;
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
  if (!s) { $('#scrubname').textContent = sectionName(b); $('#progress').setAttribute('aria-valuetext', `${sectionName(b)}, bar ${b + 1} of ${E.song.length}`); }
}
function playSong() { cancelVictoryStart(); if (!syncVictory(true)) E.start(E.bar); }
$('#start').onclick = async () => {
  if (!(await unlock())) return;
  playSong(); toast(app.won ? 'Dad believes you. Here is the victory remix.' : 'Dad does not believe you.');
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
  sectionText(app.won ? 'Victory remix' : 'For Julia'); plainLyric(TITLE);
  toast(app.won ? 'Stopped. Dad is still proud.' : 'Stopped. The homework is still there.');
};

// The ruler: tap or drag to a bar line; the jump happens on letting go.
let scrub = -1; // the bar under the finger
function seek(bar) { const b = Math.max(0, Math.min(E.song.length - 1, bar)); E.bar = b; if (E.playing) E.start(b); showProgress(b, 0); }
const ruler = $('#progress');
function drag(e) {
  const r = ruler.getBoundingClientRect(); scrub = Math.max(0, Math.min(E.song.length - 1, Math.floor(((e.clientX - r.left) / r.width) * E.song.length)));
  showProgress(scrub, 0);
}
ruler.onpointerdown = (e) => { if (!app.ready || e.button) return; try { ruler.setPointerCapture(e.pointerId); } catch {} drag(e); };
ruler.onpointermove = (e) => { if (scrub >= 0) drag(e); };
ruler.onpointerup = () => { const b = scrub; scrub = -1; if (b >= 0) seek(b); };
ruler.onpointercancel = () => { if (scrub < 0) return; scrub = -1; showProgress(E.bar, 0); };
ruler.onkeydown = (e) => { const d = { ArrowRight: 2, ArrowLeft: -2 }[e.key]; if (d && app.ready) seek(E.bar + d); };

// ---------- styles and tabs ----------
function pickStyle(s) { if (s !== 'win') { app.style = s; store.set('style', s); } E.setStyle(s); } // Victory is only lent out while the homework is done
$$('.styles button').forEach((b) => { b.onclick = () => pickStyle(b.dataset.s); });
$('#stylepick').onchange = (e) => { pickStyle(e.target.value); e.target.blur(); };
E.on('style', (s) => {
  const lent = app.won || s === 'win', pick = $('#stylepick'), had = pick.querySelector('[value=win]'); $('.styles [data-s=win]').hidden = !lent;
  if (lent && !had) pick.add(new Option('Victory', 'win')); else if (!lent) had?.remove();
  pick.value = s;
  root.dataset.style = s; $$('.styles button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === s));
  $('meta[name=theme-color]').content = { dad: '#2f4a9c', trap: '#20382f', hyper: '#ff9ad5', win: '#2450cf' }[s];
  paintAll(); drawDemos();
});
function showTab(name) {
  if (!$$('nav button').some((b) => b.dataset.tab === name)) return;
  $$('nav button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === name));
  $$('.panel').forEach((p) => { p.hidden = p.id !== name; }); drawDemos(); scrollTo(0, 0); $('.deck').scrollTop = 0;
}
$$('nav button').forEach((b) => { b.onclick = () => showTab(b.dataset.tab); });

$('#tosettings').onclick = () => { $('#settings').scrollIntoView({ behavior: calmMotion ? 'auto' : 'smooth' }); $('#settitle').focus({ preventScroll: true }); };
// A button pressed with the mouse or a finger lets go of the keyboard, so Space stays play and pause.
addEventListener('click', (e) => { if (e.detail) e.target.closest?.('button')?.blur(); });

// ---------- start up ----------
initLyrics(app); initHomework(app); initPanels(app); initPhone(app); initFeel();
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
  $('#start').disabled = $('#play').disabled = false; $('#scrubname').textContent = 'Press play'; showStart();
  if (new URLSearchParams(location.search).get('autoplay')) setTimeout(() => $('#start').click(), 300);
}).catch((e) => { if (!loading) loadFailed(e); });
