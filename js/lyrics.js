// The lyric box. Karaoke: each word lights up on the 16th note it is sung on (timings come from the audio build).
import { $ } from './util.js?v=19';
import { nudged } from './clock.js?v=19';

let app, line = null, held = 0; // the line being sung; until when an interruption owns the box

export function lyricText(t) {
  $('#lyric').textContent = t;
  $('#lyric').classList.toggle('long', t.length > 38); // `long`: the icon skin shrinks it to leave room for the icons
}
export function sectionText(t) { $('#sec').textContent = t; }

export function interrupt(sec, text, ms) { line = null; held = Date.now() + ms; sectionText(sec); lyricText(text); }
export const TITLE = 'Do your homework: the song', OWN_BEAT = 'Your beat'; // nothing sung yet; the rapper is off
export function plainLyric(t) { line = null; lyricText(t); }
export function release() { held = 0; }

function showLine(v, startBar) {
  const f = app.manifest.files[v.id], words = f.steps && f.words;
  line = null;
  if (!words) { lyricText(f.text); return; }
  // The icon skin shows a long line in parts of two rows, cut at punctuation where there is some.
  let part = 0, len = 0;
  const parts = words.map(([w]) => {
    if (len + w.length > 38) { part++; len = 0; }
    const p = part; len += w.length + 1;
    if (len > 18 && /[,.?!]$/.test(w)) { part++; len = 0; }
    return p;
  });
  line = { words, parts, at: v.at || 0, startBar, n: app.E.song.length };
  $('#lyric').classList.remove('long');
  $('#lyric').replaceChildren(...words.flatMap(([w], i) => {
    const s = document.createElement('span'); s.textContent = w; s.className = parts[i] ? 'off' : '';
    return i ? [' ', s] : [s];
  }));
}

function sing({ step, bar, info }) {
  if (Date.now() <= held) return;
  if (!app.E.rapper && $('#lyric').textContent !== OWN_BEAT) plainLyric(OWN_BEAT);
  if (line) {
    const pos = ((bar - line.startBar + line.n) % line.n) * 16 + step - line.at, spans = $('#lyric').children;
    let now = 0;
    line.words.forEach(([, at], i) => { spans[i]?.classList.toggle('on', at <= pos + 0.5); if (at <= pos + 1.5) now = line.parts[i]; });
    line.parts.forEach((p, i) => spans[i]?.classList.toggle('off', p !== now));
  }
  if (step === 0) {
    const { E, manifest } = app, vox = (info.cont ? E.song[bar - 1]?.vox : info.vox) || [];
    const v = vox.find((x) => manifest.files[x.id]?.text);
    if (v && E.rapper) showLine(v, info.cont ? bar - 1 : bar);
    sectionText(app.won ? 'Victory remix' : info.sec || '');
  }
}

export function initLyrics(a) {
  app = a;
  const onStep = nudged(app.E, sing);
  app.E.on('step', (ev) => { if (app.manifest) onStep(ev); });
}
