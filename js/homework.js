// The homework list, the countdown, Dad's mood and interruptions, and the victory remix.
import { $, $$, store, toast, hideToast } from './util.js?v=20';
import { SONG, VICTORY, NAGS } from './song.js?v=20';
import { lyricText, sectionText, interrupt, release } from './lyrics.js?v=20';

const MOODS = ['Dad is warming up', 'Dad cleared his throat', 'Dad found the chorus', 'Dad is doing the hand moves', 'Dad is calling your friends'];
const FIRST_TASKS = ['Problem set for Smitha', 'USACO Bronze practice', 'Fix every failing test case'].map((t) => ({ t, done: false }));
const EXCUSES = ['Dad is checking it twice', 'Dad says that was easy', 'Dad blames the turtle', 'Dad was about to help', 'Dad needs a new topic', 'Dad pretends he knew', 'Dad is telling the neighbors', 'Dad wants it in writing'];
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
let nextNag = 0, nagI = 0, duckT = 0, nagging = false;
function unduck() { clearTimeout(duckT); nagging = false; release(); E.duck(false); }
function nagNow() {
  let id; for (let i = 0; i < NAGS.length && !E.buffers[id]; i++) id = NAGS[nagI++ % NAGS.length];
  const b = E.buffers[id]; if (!b) return;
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
  $('#goal').hidden = on || store.get('checked', false); // the hint stays until the first check mark
  for (const p of $$('.streak')) p.hidden = !on;
  if (!on) return;
  const days = `${n} day${n > 1 ? 's' : ''} running.`, proud = n > 1 ? 'Dad is telling everyone.' : 'Dad has marked the calendar.', more = document.createElement('span');
  more.textContent = ` ${proud}`; $('.meter .streak').replaceChildren(days, more); // on the victory card a phone has room for the days only
  $('.foot .streak').textContent = `Homework finished ${days} ${proud}`;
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
function changed() { store.set('tasks', tasks); syncVictory(); app.showStart(); }
function renderTasks() {
  $('#nolist').hidden = tasks.length > 0;
  $('#tasks').replaceChildren(...tasks.map((k) => {
    const li = document.createElement('li'), b = document.createElement('button'), x = document.createElement('button');
    const show = () => { li.className = k.done ? 'done' : ''; b.setAttribute('aria-pressed', k.done); };
    b.className = 't'; b.textContent = k.t; show();
    b.onclick = () => { k.done = !k.done; show(); if (k.done) { store.set('checked', true); showStreak(); ticked(); } changed(); };
    x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Remove ${k.t}`);
    x.onclick = () => {
      const at = tasks.indexOf(k); tasks = tasks.filter((t) => t !== k); renderTasks(); changed();
      toast('Task removed.', () => { tasks.splice(at, 0, k); renderTasks(); changed(); });
    };
    li.append(b, x); return li;
  }));
}
function ticked() {
  if (!tasks.some((t) => !t.done)) return; // the last one: victory takes over
  excuse = EXCUSES[excuseI++ % EXCUSES.length]; excuseEnd = Date.now() + 8000; tick();
  nextNag = Date.now() + 90000; toast('One down. Dad is calming down.');
  if (app.ready) E.pad('clip_faith');
}

// ---------- twice a second: countdown, mood, and whether it is time to interrupt ----------
let mood = 0, moodPic, excuse = '', excuseEnd = 0, excuseI = Math.floor(Math.random() * EXCUSES.length);
function tick() {
  const now = Date.now(); if (!deadline && hourEnd <= now) hourEnd = nextHour();
  const left = Math.max(0, (deadline || hourEnd) - now), s = Math.ceil(left / 1000);
  if (deadline && !left && !timeUp) {
    timeUp = true;
    if (E.playing && !app.won) { E.stop(); E.airhorn(); sectionText('Time is up'); lyricText('Song over. Go see Smitha!'); }
  }
  $('#count').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const open = tasks.filter((t) => !t.done).length, elapsed = deadline ? (now - startAt) / Math.max(1, deadline - startAt) : 0;
  const lvl = app.won || !open ? 0 : Math.min(4, ((0.25 + elapsed * 1.6) * 4 * open) / tasks.length), step = Math.min(4, Math.floor(lvl));
  E.nag = lvl; $('#meter').style.width = lvl * 25 + '%'; $('#mood').textContent = app.won ? 'Dad is proud of you' : now < excuseEnd ? excuse : MOODS[step];
  if (mood !== step) { mood = step; app.paint(moodPic); }
  if (E.playing && open && deadline && now > nextNag) { nextNag = now + (55 - lvl * 7) * 1000; nagNow(); }
}

export function initHomework(a) {
  app = a; E = app.E;
  tasks = store.get('tasks', FIRST_TASKS, Array.isArray).filter((k) => typeof k?.t === 'string').map((k) => ({ t: k.t, done: !!k.done }));
  renderTasks(); showStreak();
  moodPic = app.sticker(() => app.atlas.moods?.[mood]); $('.meter').prepend(moodPic);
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
