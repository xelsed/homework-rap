// The arrangement. One entry per bar; vox `at` is a 16th-note position, `max` a length in 16ths.
// `ch` is the bar's place in the chord loop, `cont` marks the second bar of a two-bar line,
// `horn` is the 16th where an air horn fires (dad and victory styles only).
// r*, win* = rap bars in Dad's cloned voice, d* = Dad's real singing squeezed and re-voiced into rap,
// a* = Lisa's cloned voice, m*/q1/v_smitha = Dad's real singing, chop_*/clip_* = real recordings.
const builder = () => {
  const bars = []; let n = 0;
  const add = (sec, vox = [], o = {}) => { n = bars.at(-1)?.sec === sec ? n + 1 : 0; bars.push({ sec, ch: n % 4, vox: vox.map((v) => (typeof v === 'string' ? { id: v } : v)), ...o }); };
  const two = (sec, id, o = {}) => { add(sec, [id], o); add(sec, [], { cont: true }); };
  return { bars, add, two };
};

const { bars, add, two } = builder();
// The hook is all real voice: sampler stutters, then the sung line.
const hook = (o = {}) => {
  add('Hook', ['chop_homework'], { lead: true });
  add('Hook', [{ id: 'clip_do', at: 0, max: 2 }, { id: 'clip_do', at: 2, max: 2 }, { id: 'clip_do', at: 3, max: 1 }, { id: 'clip_dohomework', at: 4 }]);
  add('Hook', ['chop_usaco'], { lead: true });
  add('Hook', ['v_smitha'], o);
};
// A verse: one cloned-voice bar after another, with real clips as ad-libs in the gap after the shouted rhyme.
const verse = (from, adlibs = {}, o = {}) => { for (let i = from; i < from + 8; i++) add('AI Dad raps', [`r${i}`, ...(adlibs[i] ? [{ gain: 0.6, at: 14, ...adlibs[i] }] : [])], o[i]); };

add('Intro', ['clip_coming', { id: 'clip_rock', at: 10 }], { drums: 0 });
add('Intro', [{ id: 'fx_scratch', at: 0, gain: 0.7 }, { id: 'clip_usaco', at: 6 }], { drums: 0 });
add('Intro', ['chop_smeetha'], { horn: 12 });
add('Intro', [{ id: 'fx_scratch', at: 8, gain: 0.7 }, { id: 'clip_homework', at: 12 }]);
hook({ horn: 14 });
verse(1, { 2: { id: 'clip_do' }, 4: { id: 'clip_jesus' }, 6: { id: 'clip_no' } }, { 8: { horn: 14 } });
add('Family', [{ id: 'clip_getaway', at: 0 }, { id: 'a2', at: 9 }], { drums: 0 });       // the beat stops so Lisa can answer back
hook();
verse(9, { 10: { id: 'clip_usaco', at: 13, max: 3 }, 12: { id: 'clip_do' }, 14: { id: 'clip_faith', at: 13 } }, { 9: { horn: 0 }, 16: { horn: 14 } });
add('Family', [{ id: 'a1', at: 2 }], { drums: 0 });
two('Dad sings', 'm1');                                                                  // the real singing, as a bridge
two('Dad sings', 'm2');
add('Breakdown', [{ id: 'clip_smeethalong', max: 32 }], { drums: 0, lead: true });
add('Breakdown', [{ id: 'riser', gain: 0.7 }], { drums: 0, lead: true });
for (const d of ['d1', 'd2', 'd3', 'd4']) add('Dad, chopped', [d], d === 'd1' ? { horn: 0 } : {});  // his singing, squeezed and re-voiced into rap
verse(17, { 18: { id: 'clip_smeetha', at: 13 }, 19: { id: 'clip_max', at: 12 }, 20: { id: 'clip_no' } }, { 24: { horn: 14 } });
two('Dad sings', 'q1');
add('Family', [{ id: 'a3', at: 2 }], { drums: 0 });
hook({ horn: 14 });
add('Outro', ['clip_beatit', { id: 'a4', at: 8 }], { drums: 0 });
add('Outro', ['clip_max', { id: 'out1', at: 7 }], { drums: 0 });
export const SONG = bars;

const v = builder();
v.two('Victory', 'm4', { horn: 0 });
v.add('Victory', ['win1', { id: 'fx_crowd', at: 8, gain: 0.6 }], { lead: true });
v.add('Victory', ['clip_faith'], { lead: true, horn: 8 });
v.two('Victory', 'm12', { horn: 0 });
v.add('Victory', ['win2'], { lead: true });
v.add('Victory', ['clip_paris', { id: 'fx_crowd', at: 8, gain: 0.6 }], { lead: true, horn: 8 });
v.two('Victory', 'q1'); // the catch: there is still a book to read
v.add('Victory', [{ id: 'a3', at: 2 }], { lead: true });
export const VICTORY = v.bars;

export const PADS = [
  ['clip_homework', 'Homework!', 'q'], ['clip_dohomework', 'Do your homework', 'w'], ['clip_smeethalong', 'Smeethaaaa', 'e'], ['clip_max', 'Run from Max', 'r'],
  ['clip_coming', 'Coming at you', 'a'], ['clip_usaco', 'USACO!', 's'], ['clip_getaway', 'Get away from me!', 'd'], ['clip_do', 'Do.', 'f'],
  ['clip_no', 'No Jacob', 'z'], ['clip_quicksilver', 'Read Quicksilver', 'x'], ['clip_faith', 'I have faith', 'c'], ['fx_airhorn', 'Air horn', 'v'],
];
export const NAGS = ['n1', 'n2', 'a4', 'n9', 'n3', 'n4', 'n5', 'a2', 'n10', 'n6', 'n7', 'n8'];
