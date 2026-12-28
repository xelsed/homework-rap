// Getting along with the phone: waking the sound, keeping the screen on, coming back after a call, lock-screen buttons, sharing.
// Every one of these is optional. Where the browser lacks it, nothing happens.
import { $, toast } from './util.js?v=20';

let app, E;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- the screen stays on while the song plays ----------
let lock = null, asking = false;
async function holdScreen() {
  if (!navigator.wakeLock || lock || asking || document.hidden || !E.playing) return;
  asking = true;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; }); // the browser lets go by itself when the page is hidden
    if (!E.playing) dropScreen();
  } catch {} finally { asking = false; }
}
function dropScreen() { lock?.release().catch(() => {}); }

// ---------- back from a call or another app: is the sound really running? ----------
let turn = 0;
function showStuck(on) { app.stuck = on; $('#revive').hidden = !on; app.showPlay(); }
async function check() {
  const mine = ++turn, c = E.ctx;
  if (!E.playing) { showStuck(false); return; }
  if (!c || document.hidden) return;
  const t = c.currentTime; await sleep(700);
  if (mine !== turn || document.hidden) return;
  showStuck(E.playing && (c.state !== 'running' || c.currentTime === t));
  if (app.stuck) setTimeout(check, 1000); // it may also come back by itself
}
async function restart(c) { // Safari can say "running" with the clock standing still; off and on again fixes that
  try { await Promise.race([c.suspend(), sleep(300)]); } catch {}
  c.resume().catch(() => {});
}
export async function revive() {
  const c = E.ctx; if (!c) return;
  if (c.state === 'running') await restart(c);
  else { E.wake(); await sleep(500); if (c.state !== 'running') await restart(c); }
  check();
}

// ---------- lock-screen and headset buttons ----------
function initMediaKeys() {
  const m = navigator.mediaSession; if (!m) return;
  try { m.metadata = new MediaMetadata({ title: 'Do your homework: the song', artist: 'Dad', artwork: [{ src: 'img/icon-192.png', sizes: '192x192', type: 'image/png' }] }); } catch {}
  const pause = () => { if (E.playing) E.stop(); };
  for (const [name, fn] of [['play', () => app.play()], ['pause', pause], ['stop', pause]]) { try { m.setActionHandler(name, fn); } catch {} }
  E.on('state', (p) => { try { m.playbackState = p ? 'playing' : 'paused'; } catch {} });
}

// ---------- share: the phone's own sheet, else the clipboard, else the address bar ----------
export async function share(hash, text) {
  const url = location.origin + location.pathname + hash;
  if (navigator.share) {
    try { await navigator.share({ title: document.title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to someone with homework.'); }
  catch { history.replaceState(null, '', url); toast('Copy the link from the address bar.'); }
}

export function initPhone(a) {
  app = a; E = app.E;
  // iOS counts the end of a touch and a click as permission to start sound, but not the start of a touch.
  for (const n of ['touchend', 'pointerup', 'click']) addEventListener(n, () => E.wake(), { capture: true, passive: true });
  const back = () => { if (document.hidden) return; E.wake(); holdScreen(); check(); };
  document.addEventListener('visibilitychange', back); addEventListener('pageshow', back);
  E.on('ctx', check);
  E.on('state', (p) => { if (p) holdScreen(); else dropScreen(); check(); });
  $('#revive').onclick = revive;
  $('#share').onclick = () => share('', 'Dad made a song about your homework.');
  initMediaKeys();
}
