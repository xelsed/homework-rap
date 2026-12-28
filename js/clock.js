// The clock for everything seen in time with the music: the lyric (lyrics.js) and the icons (stage.js).
import { hitsAt } from './engine.js?v=21';

// ms: the owner's icon timing nudge, positive is later. lag: how long after its time a sound really leaves the speaker.
export const sync = { ms: 0, lag: 0 };
function readLag(c) {
  const s = [c?.outputLatency, c?.baseLatency].find((v) => Number.isFinite(v) && v > 0) || 0;
  sync.lag = Math.min(500, Math.round(s * 100) * 10); // in 10 ms steps, so that small wobbles change nothing
}

// Wraps a step listener so it runs sync.ms after the sound is heard (or before it, by being handed the step that comes next).
export function nudged(E, fn) {
  let was = 0, run = 0, fresh = true; // steps handed out ahead; which start or stop this belongs to; nothing seen since then
  E.on('state', () => { was = 0; run++; fresh = true; });
  return (ev) => {
    if (ev.step === 0 || fresh) { readLag(E.ctx); fresh = false; }
    const ms = sync.ms + sync.lag, d = E.stepDur, k = Math.max(0, Math.ceil(-ms / 1000 / d));
    if (k < was) { was--; return; } // the nudge got smaller: this step was already handed out
    if (!ms) { fn(ev); return; }
    const { song } = E, mine = run, n = ev.bar * 16 + ev.step + k, step = n % 16, bar = (n >> 4) % (song.length || 1);
    const info = k ? song[bar] || ev.info : ev.info, hits = k && ev.hits ? hitsAt(ev.style, info, step, (info.ch ?? bar) % 4) : ev.hits;
    const wait = ms / 1000 + k * d + E.swing(step) - E.swing(ev.step);
    if (k && !was) fn(ev); // first step after a start: nothing ran ahead of it
    was = k;
    setTimeout(() => { if (E.song === song && run === mine) fn({ ...ev, step, bar, info, hits, t: ev.t && ev.t + wait }); }, Math.max(0, wait * 1000));
  };
}
