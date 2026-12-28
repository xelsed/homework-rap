// The arrangement. One entry per bar; vox `at` is a 16th-note position.
// l* = AI-generated rap lines, m*/w* = Dad's real singing, clip_* = original samples.
const bars = [];
const add = (sec, vox = [], o = {}) => bars.push({ sec, vox: vox.map((v) => (typeof v === 'string' ? { id: v } : v)), ...o });
const two = (sec, id, o = {}) => { add(sec, [id], o); add(sec, [], o); };
const hook = () => {
  add('Hook', ['h1', { id: 'clip_do', at: 12, gain: 0.5 }]);
  add('Hook', ['h2', { id: 'clip_homework', at: 12, gain: 0.6 }]);
  add('Hook', ['h3', { id: 'clip_jesus', at: 12, gain: 0.45 }]);
  add('Hook', ['h4', { id: 'clip_dohomework', at: 10, gain: 0.7 }], { lead: true });
};
add('Intro', [{ id: 'clip_coming', at: 0 }], { drums: 0 });
add('Intro', [{ id: 'clip_max', at: 4 }]);
['m1', 'm2', 'm3', 'm4'].forEach((m, i) => two('Dad sings', m, i ? {} : { drums: 0 }));
hook();
for (let i = 1; i <= 8; i++) add('AI Dad raps', [`l${i}`, ...(i === 3 ? [{ id: 'clip_smeetha', at: 13, gain: 0.5 }] : [])]);
hook();
['m5', 'm6', 'm7', 'm8'].forEach((m) => two('Dad sings', m));
add('Breakdown', ['clip_smeethalong'], { drums: 0, lead: true });
add('Breakdown', [], { drums: 0, lead: true });
add('Breakdown', [{ id: 'clip_paris', at: 0 }], { lead: true });
add('Breakdown', [{ id: 'clip_faith', at: 0 }, { id: 'riser', at: 0, gain: 0.7 }], { lead: true });
for (let i = 9; i <= 16; i++) add('AI Dad raps', [`l${i}`]);
['m9', 'm10', 'm11', 'm12', 'w1', 'w2'].forEach((m) => two('Dad sings', m));
hook();
add('Outro', ['clip_beatit'], { drums: 0 });
add('Outro', [{ id: 'clip_unesco', at: 0 }], { drums: 0 });
export const SONG = bars;

export const PADS = [
  ['clip_homework', 'Homework!', 'q'], ['clip_dohomework', 'Do your homework', 'w'], ['clip_smeethalong', 'Smeethaaaa', 'e'], ['clip_max', 'Run from Max', 'r'],
  ['clip_coming', 'Coming at you', 'a'], ['clip_unesco', 'UNESCO!', 's'], ['clip_beatit', 'Beat it', 'd'], ['clip_do', 'Do.', 'f'],
  ['clip_no', 'No.', 'z'], ['clip_paris', 'Gonna go to Paris', 'x'], ['clip_faith', 'I have faith', 'c'], ['riser', 'Smeetha siren', 'v'],
];
export const NAGS = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'];
