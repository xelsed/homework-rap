// The homework list, the countdown, Dad's mood and interruptions, and the victory remix.
import { $, $$, store, toast, hideToast } from './util.js?v=21';
import { SONG, VICTORY, NAGS } from './song.js?v=21';
import { lyricText, sectionText, interrupt, release } from './lyrics.js?v=21';
import { nudged } from './clock.js?v=21';
import { calm, pile, move, shake, burst, nod, hop, digits, scribble, holdable, dropHold, HOLD } from './feel.js?v=21';

// Dad's lines in the mood box: 34 letters at most, so they stay on two rows. He is the joke; the undone task is fair game; she is not.
const MOODS = [
  ['Dad is warming up', 'Dad is tuning his voice', 'Dad found his old cap'],
  ['Dad cleared his throat', 'Dad is counting himself in', 'Dad forgot verse two'],
  ['Dad found the chorus', 'Dad rhymed work with work', 'Dad turned himself up'],
  ['Dad is doing the hand moves', 'Dad turned his cap around', 'Dad calls this freestyle'],
  ['Dad is calling his old band', 'Dad is booking a tour', 'Dad needs a glass of water'],
].map((l) => pile(l, 1));
const FIRST_TASKS = ['Problem set for Smitha', 'USACO Bronze practice', 'Fix every failing test case'].map((t) => ({ t, done: false }));
const EXCUSE = pile(['Dad is checking it twice', 'Dad blames the turtle', 'Dad was about to help', 'Dad needs a new topic', 'Dad pretends he knew', 'Dad is telling the neighbors', 'Dad wants it in writing', 'Dad lost his best excuse', 'Dad lost his red pen. Found it.', 'Dad would like partial credit', 'Dad had a verse about that one', 'Dad is clapping off the beat']);
const DOWN = pile(['One down. Dad is calming down.', 'Done. Dad deletes a verse.', 'Checked. Dad is running out of rhymes.', 'Crossed off. Dad lowers his voice.']);
const UNDONE = pile(['Dad raised one eyebrow', 'Dad saw that', 'Dad was mid-celebration', 'Dad is taking his clap back', 'Dad put his cap back on']);
const EARLY = pile(['Hold it. Dad is still drumming.', 'Dad dropped a drumstick. Hold on.', 'So close. Dad had his arms up.', 'Keep holding. Dad needs practice.']);
let app, E, tasks = [];

// ---------- countdown: by default it runs to the next full hour, when tutoring starts; tap the clock to change it ----------
const LONGEST = 180; // minutes
let deadline = 0, startAt = 0, timeUp = false; // deadline 0: not running yet
const nextHour = () => { const t = new Date().setMinutes(60, 0, 0); return t - Date.now() < 120000 ? t + 3600000 : t; };
let hourEnd = nextHour();
function setDeadline(at) { deadline = at; startAt = Date.now(); nextNag = startAt + 45000; timeUp = false; }
function changeClock(min) {
  const now = Date.now(), want = Math.max(now, deadline || hourEnd) + min * 60000, at = Math.min(now + LONGEST * 60000, Math.max(now + 60000, want));
  if (!deadline) hourEnd = at; else if (timeUp) setDeadline(at); else deadline = at;
  tick(); toast(at < want ? 'Three hours is the limit. Even Dad gets tired.' : at > want ? 'One minute left. Dad is impressed.' : min < 0 ? 'Five minutes less. Dad approves.' : `${min === 5 ? 'Five' : 'Ten'} more minutes. Dad saw that.`);
}

// ---------- interruptions ----------
let nextNag = 0, duckT = 0, nagging = false;
function unduck() { clearTimeout(duckT); nagging = false; release(); E.duck(false); }
// NAGS runs from polite to desperate. Take one near the present nag level, never one of the last six (remembered between visits).
let lastNags = store.get('nags', [], Array.isArray);
function pickNag() {
  const have = NAGS.filter((id) => E.buffers[id]), rest = have.filter((id) => !lastNags.includes(id));
  const at = (E.nag / 4) * (NAGS.length - 1), near = (rest.length ? rest : have).sort((a, b) => Math.abs(NAGS.indexOf(a) - at) - Math.abs(NAGS.indexOf(b) - at)).slice(0, 4);
  const id = lastNags.length ? near[Math.floor(Math.random() * near.length)] : have[0]; // the very first one is his introduction
  if (id) { lastNags = [...lastNags, id].slice(-6); store.set('nags', lastNags); }
  return id;
}
function nagNow() {
  const id = pickNag(), b = E.buffers[id]; if (!b) return;
  nagging = true; E.duck(true); E.play(id, { gain: 1.2, bus: E.pads }); app.stage.say(id);
  interrupt('Interruption', app.manifest.files[id]?.text || 'Do your homework.', b.duration * 1000);
  clearTimeout(duckT); duckT = setTimeout(unduck, b.duration * 1000);
}

async function nagButton() {
  if (!(await app.unlock())) return;
  if (app.won) toast('Dad has nothing to nag about. He looks lost.');
  else if (nagging) toast('One at a time. Dad has to breathe.');
  else { nextNag = Math.max(nextNag, Date.now() + 30000); nagNow(); }
}

// ---------- streak: days in a row on which the whole list got finished ----------
const dayName = (ago = 0) => { const d = new Date(); d.setDate(d.getDate() - ago); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const readStreak = () => store.get('streak', { day: '', n: 0 }, (s) => typeof s.day === 'string' && Number.isInteger(s.n));
function showStreak() {
  const { day, n } = readStreak(), on = n > 0 && [dayName(), dayName(1)].includes(day);
  const hint = showHint(on);
  for (const p of $$('.streak')) p.hidden = !on;
  if (hint) $('.foot .streak').hidden = true; // one line at a time beside the button
  if (!on) return;
  const days = `${n} day${n > 1 ? 's' : ''} running.`, proud = n > 1 ? 'Dad is telling everyone.' : 'Dad has marked the calendar.', more = document.createElement('span');
  more.textContent = ` ${proud}`; $('.meter .streak').replaceChildren(days, more); // on the victory card a phone has room for the days only
  $('.foot .streak').textContent = `Homework finished ${days} ${proud}`;
}
// Two hints, each gone for good once she has done the thing: ticking a task, and holding the last one.
const openCount = () => tasks.reduce((n, t) => n + !t.done, 0);
function showHint(on) {
  const hold = openCount() === 1 && !calm() && !store.get('held', false), p = $('#goal');
  p.textContent = hold ? 'Last one: press and hold its box.' : 'Tick them all: Dad plays the victory remix.';
  return !(p.hidden = !hold && (on || store.get('checked', false)));
}
function countStreak() {
  const { day, n } = readStreak(); if (day === dayName()) return;
  store.set('streak', { day: dayName(), n: day === dayName(1) ? n + 1 : 1 }); showStreak();
}

// ---------- victory: on while the list has tasks and none is open ----------
let victoryT = 0, resume = false; // resume: a new task brings the normal song back playing
export const allDone = () => tasks.length > 0 && tasks.every((t) => t.done);
export function cancelVictoryStart() { clearTimeout(victoryT); victoryT = 0; }
// Call after every change to the list and before Play. True if it just started the victory by itself.
export function syncVictory(pressedPlay = false) {
  const open = tasks.some((t) => !t.done);
  if (app.won && open) leaveVictory();
  else if (!app.won && !open && tasks.length) { enterVictory(pressedPlay); return true; }
  else if (app.won && pressedPlay) resume = true;
  return false;
}
function enterVictory(pressedPlay) {
  app.won = true; resume = pressedPlay || E.playing; E.nag = 0; cancelVictoryStart(); hideToast();
  if (E.ctx) { E.wake(); E.stop(); }
  E.song = VICTORY; E.bar = 0; E.setStyle('win'); app.showProgress(0, 0);
  document.documentElement.dataset.victory = '1'; app.stage.setVictory(true); app.stage.confetti();
  sectionText('Victory remix'); lyricText(app.manifest?.files.proud?.text || 'Dad is proud of you.');
  if (!pressedPlay) countStreak();
  if (!app.ready) return;
  E.play('proud', { gain: 1.2 }); app.stage.say('proud');
  victoryT = setTimeout(() => { victoryT = 0; if (app.won) E.start(E.bar); }, (E.buffers.proud?.duration || 0) * 1000 + 250);
}
function leaveVictory() {
  const play = resume && app.ready && (E.playing || victoryT);
  app.won = false; cancelVictoryStart(); delete document.documentElement.dataset.victory; app.stage.setVictory(false);
  if (E.ctx) E.stop();
  E.song = SONG; E.bar = 0; E.setStyle(app.style); app.showProgress(0, 0); nextNag = Date.now() + 25000; app.resetDodges();
  sectionText('For Julia'); lyricText('More homework? Dad is back.');
  if (play) E.start(0);
}

// ---------- the list ----------
// Returns true if the change just finished the list.
function changed() { store.set('tasks', tasks); const won = syncVictory(); app.showStart(); showStreak(); tick(); return won; }
const PEN = '<svg class="tickmark" viewBox="0 0 44 40" aria-hidden="true"><path pathLength="1" d="M4 21Q11 25 16 35Q23 15 41 4"/></svg>';
function renderTasks() {
  dropHold(); $('#nolist').hidden = tasks.length > 0;
  $('#tasks').replaceChildren(...tasks.map((k) => {
    const li = document.createElement('li'), b = document.createElement('button'), x = document.createElement('button');
    const show = () => { li.className = k.done ? 'done' : ''; b.setAttribute('aria-pressed', k.done); };
    b.className = 't'; b.innerHTML = `<i class="holdbar"></i><i class="fill"></i><span class="txt"></span>${PEN}`; const txt = b.querySelector('.txt'); txt.textContent = k.t; show();
    const toggle = () => {
      const last = !k.done && openCount() === 1; k.done = !k.done; show();
      if (k.done) {
        store.set('checked', true); E.chime(tasks.length - openCount() - 1); // the pitch climbs with every one
        if (!calm()) { li.classList.add('ticking'); setTimeout(() => li.classList.remove('ticking'), 640); scribble(txt); }
        ticked(last);
      } else say(UNDONE(), 1, 5000);
      if (changed() && k.done) setTimeout(() => { if (app.won) burst($('.pad'), $('.aplus')); }, 620); // as the A+ lands
      hop(photo);
    };
    // The last open task wants to be held down while Dad drums. Everyone who cannot or would not hold just ticks it.
    const over = holdable(b, b.querySelector('.holdbar'), {
      needs: () => !k.done && !calm() && openCount() === 1, begin: () => E.roll(HOLD / 1000),
      done: () => { store.set('held', true); toggle(); }, early: () => { shake(txt); say(EARLY(), 2, 5000); },
    });
    b.onclick = (e) => { if (!over(e)) toggle(); };
    x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Remove ${k.t}`);
    x.onclick = () => {
      const at = tasks.indexOf(k); tasks = tasks.filter((t) => t !== k); renderTasks(); changed();
      toast('Task removed.', () => { tasks.splice(at, 0, k); renderTasks(); changed(); });
    };
    li.append(b, x); return li;
  }));
}
function ticked(last) {
  if (last) return; // victory takes over
  say(EXCUSE(), 0, 8000); nextNag = Date.now() + 90000; toast(DOWN());
  if (app.ready) E.pad('clip_faith');
}

// ---------- twice a second: countdown, mood, and whether it is time to interrupt ----------
let mood = 0, level = 0, line = MOODS[0](), photo, faces = []; // mood: the face on the photo; faces: the photo and the same with its eyes shut
let note = { text: '', face: 0, end: 0 }, minute = -1, shook = -1;
// A remark that covers the mood line for a while, with the face that goes with it.
function say(text, face, ms) { note = { text, face, end: Date.now() + ms }; tick(); }
// The same icon with shut eyes: the two white lenses (rows 7 to 10 in all five faces) filled with ink.
function shutEyes() {
  const { icons, moods } = app.atlas, id = moods?.[mood]; if (!icons[id]) return id;
  icons[id + '~shut'] ||= icons[id].match(/.{16}/g).map((row, y) => (y < 7 || y > 10 ? row : row.replace(/^(...)KCCK/, '$1KKKK').replace(/KCCK(...)$/, 'KKKK$1'))).join('');
  return id + '~shut';
}
function tick() {
  const now = Date.now(); if (!deadline && hourEnd <= now) hourEnd = nextHour();
  const left = Math.max(0, (deadline || hourEnd) - now), s = Math.ceil(left / 1000);
  if (deadline && !left && !timeUp) {
    timeUp = true;
    if (E.playing && !app.won) { E.stop(); E.airhorn(); sectionText('Time is up'); lyricText('Song over. Go see Smitha!'); }
  }
  const min = Math.floor(s / 60); digits($('#count'), `${min}:${String(s % 60).padStart(2, '0')}`, minute >= 0 && min !== minute);
  if (min !== minute) { minute = min; $('#clock').setAttribute('aria-label', `${min} minute${min === 1 ? '' : 's'} until Smitha. Change the countdown`); }
  if (deadline && !app.won && s > 0 && s <= 60 && s % 10 === 0 && shook !== s) { shook = s; move($('#clock'), [0, -1, 1, -1, 1, 0].map((k) => ({ transform: `translateX(${k * 2}px) rotate(${k}deg)` })), 420, { easing: 'ease-in-out' }); }
  const open = tasks.filter((t) => !t.done).length, elapsed = deadline ? (now - startAt) / Math.max(1, deadline - startAt) : 0;
  const lvl = app.won || !open ? 0 : Math.min(4, ((0.25 + elapsed * 1.6) * 4 * open) / tasks.length), step = Math.min(4, Math.floor(lvl));
  E.nag = lvl; $('#meter').style.width = lvl * 25 + '%';
  if (level !== step) { level = step; line = MOODS[step](); }
  const noted = !app.won && now < note.end, text = app.won ? 'Dad is proud of you' : noted ? note.text : line, face = noted ? note.face : step;
  if ($('#mood').textContent !== text) $('#mood').textContent = text;
  if (mood !== face) { mood = face; faces.forEach(app.paint); }
  if (E.playing && open && deadline && now > nextNag) { nextNag = now + (55 - lvl * 7) * 1000; nagNow(); }
}

export function initHomework(a) {
  app = a; E = app.E;
  tasks = store.get('tasks', FIRST_TASKS, Array.isArray).filter((k) => typeof k?.t === 'string').map((k) => ({ t: k.t, done: !!k.done }));
  $('#count').replaceChildren(); renderTasks(); showStreak();
  faces = [app.sticker(() => app.atlas.moods?.[mood]), app.sticker(shutEyes)]; faces[1].classList.add('lids');
  photo = document.createElement('span'); photo.className = 'dadpic'; photo.append(...faces); $('.meter').prepend(photo);
  E.on('step', nudged(E, ({ step }) => { if (step % 4 === 0 && !$('#nag').hidden) nod(photo, mood, app.won); }));
  $('#clock').onclick = () => { const s = $('#clockset'); s.hidden = !s.hidden; $('#clock').setAttribute('aria-expanded', !s.hidden); };
  $$('#clockset [data-min]').forEach((b) => { b.onclick = () => changeClock(+b.dataset.min); });
  $('#nexthour').onclick = () => { hourEnd = nextHour(); setDeadline(hourEnd); tick(); toast('Set to the top of the hour.'); };
  $('#nagnow').onclick = nagButton;
  $('#addform').onsubmit = (e) => {
    e.preventDefault(); const v = $('#newtask').value.trim(); if (!v) return;
    tasks.push({ t: v, done: false }); $('#newtask').value = ''; renderTasks(); changed();
  };
  E.on('state', (playing) => {
    unduck(); // a jump, pause or restart also ends the interruption that turned the song down
    if (!playing) return;
    const now = Date.now();
    if (!app.won && deadline <= now) setDeadline(hourEnd > now ? hourEnd : (hourEnd = nextHour()));
    nextNag = Math.max(nextNag, now + 15000); // never the moment the music comes back
  });
  tick(); setInterval(tick, 500);
}
