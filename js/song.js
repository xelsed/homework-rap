// The arrangement. One entry per bar; vox `at` is a 16th-note position, `max` a length in 16ths.
// `ch` is the bar's place in the chord loop, `cont` marks the second bar of a two-bar line,
// `horn` is the 16th where an air horn fires (dad and victory styles only).
// l*, win* = AI-generated rap lines, m*/w*/v_smitha = Dad's real singing, clip_* = original samples.
const builder = () => {
  const bars = []; let n = 0;
  const add = (sec, vox = [], o = {}) => { n = bars.at(-1)?.sec === sec ? n + 1 : 0; bars.push({ sec, ch: n % 4, vox: vox.map((v) => (typeof v === 'string' ? { id: v } : v)), ...o }); };
  const two = (sec, id, o = {}) => { add(sec, [id], o); add(sec, [], { cont: true }); };
  return { bars, add, two };
};

const { bars, add, two } = builder();
const hook = (o = {}) => {
  add('Hook', ['v_smitha']);
  add('Hook', [{ id: 'clip_do', at: 0, max: 2 }, { id: 'clip_do', at: 2, max: 2 }, { id: 'clip_dohomework', at: 4 }], o);
  add('Hook', ['v_smitha']);
  add('Hook', [{ id: 'clip_getaway', at: 2 }], { lead: true });
};
const rap = (ids, adlibs = {}, o = {}) => ids.forEach((i) => add('AI Dad raps', [`l${i}`, ...(adlibs[i] ? [{ gain: 0.5, at: 15, ...adlibs[i] }] : [])], o[i]));
const sing = (...ids) => ids.forEach((m) => two('Dad sings', m));

add('Intro', ['clip_coming', { id: 'clip_rock', at: 10 }], { drums: 0 });
add('Intro', [{ id: 'fx_scratch', at: 0, gain: 0.7 }, { id: 'clip_usaco', at: 6 }], { drums: 0 });
add('Intro', ['clip_homework', ...[10, 12, 14].map((at) => ({ id: 'clip_do', at, max: 2 }))]);
add('Intro', ['clip_dohomework'], { horn: 12 });
sing('m1', 'm2', 'm3', 'm4');
hook({ horn: 14 });
rap([1, 2, 3, 4, 5, 6, 7, 8], { 3: { id: 'clip_jesus' }, 5: { id: 'clip_smeetha' }, 7: { id: 'clip_no' } }, { 8: { horn: 14 } });
hook();
sing('m5', 'm6', 'm7', 'm8');
add('Breakdown', [{ id: 'clip_smeethalong', max: 32 }], { drums: 0, lead: true });
add('Breakdown', [], { drums: 0, lead: true });
add('Breakdown', ['clip_paris'], { lead: true });
add('Breakdown', ['clip_faith', { id: 'riser', gain: 0.7 }], { drums: 0, lead: true });
rap([9, 10, 11, 12, 13, 14], { 12: { id: 'clip_faith' }, 13: { id: 'clip_quicksilver' } }, { 9: { horn: 0 } });
add('AI Dad raps', [{ id: 'clip_getaway', at: 2 }], { drums: 0 }); // the beat stops so she can answer back
rap([15, 16], {}, { 16: { horn: 14 } });
add('AI Dad raps', [{ id: 'fx_scratch', at: 0, gain: 0.7 }, { id: 'clip_usaco', at: 4 }]);
sing('m9', 'm10', 'm11', 'm12', 'w1', 'w2', 'w3', 'q1');
hook({ horn: 14 });
add('Outro', ['clip_beatit'], { drums: 0 });
add('Outro', ['clip_max'], { drums: 0 });
export const SONG = bars;

const v = builder();
v.two('Victory', 'm4', { horn: 0 });
v.add('Victory', ['win1', { id: 'fx_crowd', at: 8, gain: 0.6 }], { lead: true });
v.add('Victory', ['clip_faith'], { lead: true, horn: 8 });
v.two('Victory', 'm12', { horn: 0 });
v.add('Victory', ['win2'], { lead: true });
v.add('Victory', ['clip_paris', { id: 'fx_crowd', at: 8, gain: 0.6 }], { lead: true, horn: 8 });
v.two('Victory', 'q1'); // the catch: there is still a book to read
export const VICTORY = v.bars;

export const PADS = [
  ['clip_homework', 'Homework!', 'q'], ['clip_dohomework', 'Do your homework', 'w'], ['clip_smeethalong', 'Smeethaaaa', 'e'], ['clip_max', 'Run from Max', 'r'],
  ['clip_coming', 'Coming at you', 'a'], ['clip_usaco', 'USACO!', 's'], ['clip_getaway', 'Get away from me!', 'd'], ['clip_do', 'Do.', 'f'],
  ['clip_no', 'No Jacob', 'z'], ['clip_quicksilver', 'Read Quicksilver', 'x'], ['clip_faith', 'I have faith', 'c'], ['fx_airhorn', 'Air horn', 'v'],
];
export const NAGS = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'];
