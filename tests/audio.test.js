// The music and ambience registry (S-028, js/audio.js, art-audio.md#music-format): G.audio.addTrack validates, resolves
// variants (`from`), transposes at compile and refuses bad tracks with a warning; G.audio.addAmbience checks a bed's
// fields and event names. js/audio.js is a classic script: it runs here in a vm sandbox with no AudioContext, so only
// the data side (validation, compile) is exercised; the in-page `realm` suite plays the tracks. Run with `bun test`.
import { beforeEach, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { PALETTES, REALMS } from '../js/realms/index.js';

const SRC = readFileSync(join(import.meta.dir, '..', 'js', 'audio.js'), 'utf8');
const SHIPPED = ['title', 'village', 'meadow', 'woods', 'peaks', 'shores', 'boss', 'nook', 'under_roots', 'hollow', 'wenna', 'sailing', 'ending'];
const SANDBOX = { from: 'meadow', transpose: 2, bpm: 96, drop: ['perc'] };   // js/realms/index.js REALMS.sandbox.tracks

let A, warns;
/** a fresh G.audio (no window, so no location, storage or gesture hooks) → its api; warns collects console.warn */
function load(search = '') {
  warns = [];
  const box = { console: { warn: (m) => warns.push(String(m)), log() {}, error() {} }, setTimeout, clearTimeout, setInterval, clearInterval };
  if (search) box.location = { search };
  vm.createContext(box);
  vm.runInContext(SRC, box);
  return box.G.audio;
}
beforeEach(() => { A = load(); });

const parts = (c) => { const n = {}; for (const list of c.ev) for (const e of list) n[e.p] = (n[e.p] || 0) + 1; return n; };
const pitches = (c, p) => c.ev.flatMap((list) => list.filter((e) => e.p === p).flatMap((e) => (e.ms ? e.ms : [e.m])));

test('every shipped track passes the validator', () => {
  for (const name of SHIPPED) expect([name, A.check(name)]).toEqual([name, []]);
  expect(A.tracks).toEqual(SHIPPED);
});

test('js/audio.js holds nothing the Pages build reads as an import (tools/build-pages.mjs)', () => {
  expect([...SRC.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g)].map((m) => m[1])).toEqual([]);
});

test('the sandbox variant: meadow up two semitones at 96 bpm, without percussion', () => {
  expect(A.addTrack('sandbox', SANDBOX)).toBe(true);
  expect(warns).toEqual([]);
  expect(A.check('sandbox')).toEqual([]);
  expect(A.tracks).toContain('sandbox');            // tracks is live, not a snapshot
  const T = A._tracks.sandbox, M = A._tracks.meadow;
  expect(T.bpm).toBe(96);
  expect(T.transpose).toBe(2);
  expect(T.from).toBe('meadow');
  expect(T.melody).toEqual(M.melody);
  expect(T.melody).not.toBe(M.melody);               // a deep copy: the source is never shared
  expect(T._c).toBeTruthy();
  const c = T._c, m = A._compile(M);
  for (const p of ['lead', 'bass', 'comp', 'pad']) {
    const a = pitches(c, p), b = pitches(m, p);
    expect(a.length).toBe(b.length);
    expect(a.every((x, i) => x === b[i] + 2)).toBe(true);
  }
  // sparkle doubles the transposed melody an octave up, still under its MIDI 104 ceiling
  expect(pitches(c, 'sparkle')).toEqual(pitches(c, 'lead').map((x) => x + 12).filter((x) => x < 104));
  expect(M.transpose).toBeUndefined();                // the source is untouched
  expect(M.bpm).toBe(88);
});

test('drop, add, voices and overrides apply to the copy', () => {
  expect(A.addTrack('v1', { from: 'shores', drop: ['perc', 'sparkle'], add: { pad: { voice: 'choir', vol: 0.4 } }, voices: { lead: 'marimba', comp: 'accordion' }, swing: 0, lead2: 'musicbox' })).toBe(true);
  const T = A._tracks.v1, n = parts(T._c);
  expect(T.perc).toBeUndefined();
  expect(T.sparkle).toBe(false);
  expect(T.lead).toBe('marimba');
  expect(T.comp.voice).toBe('accordion');
  expect(T.pad).toEqual({ voice: 'choir', vol: 0.4 });
  expect(T.lead2).toBe('musicbox');
  expect(n.perc).toBeUndefined();
  expect(n.sparkle).toBeUndefined();
  expect(n.pad).toBeGreaterThan(0);
  expect(n.lead2).toBeGreaterThan(0);
  expect(A._tracks.shores.comp.voice).toBe('strum');
  expect(A._tracks.shores.perc.length).toBe(2);
});

test('a variant of a variant inherits its transpose', () => {
  expect(A.addTrack('sandbox', SANDBOX)).toBe(true);
  expect(A.addTrack('sandbox2', { from: 'sandbox', bpm: 80 })).toBe(true);
  expect(A._tracks.sandbox2.transpose).toBe(2);
  expect(pitches(A._tracks.sandbox2._c, 'lead')).toEqual(pitches(A._tracks.sandbox._c, 'lead'));
});

test('transpose: the bass never goes under MIDI 36, it is raised an octave', () => {
  expect(A.addTrack('low', { from: 'village', transpose: -12 })).toBe(true);
  const bass = pitches(A._tracks.low._c, 'bass'), base = pitches(A._compile(A._tracks.village), 'bass');
  expect(Math.min(...bass)).toBeGreaterThanOrEqual(36);
  expect(bass.every((x, i) => x === base[i] - 12 || x === base[i])).toBe(true);
  expect(bass.some((x, i) => x === base[i])).toBe(true);     // some notes went under 36 and came back up
  expect(pitches(A._tracks.low._c, 'lead').every((x, i) => x === pitches(A._compile(A._tracks.village), 'lead')[i] - 12)).toBe(true);
  expect(A.addTrack('lower', { from: 'village', transpose: -30 })).toBe(true);
  expect(Math.min(...pitches(A._tracks.lower._c, 'bass'))).toBeGreaterThanOrEqual(36);
});

test('the new voices and percussion letters exist and a track may use them', () => {
  const def = {
    bpm: 100, bpb: 4, sp: 8, chords: 'C Am7 Fmaj7 Gsus', melody: ['C5:2 E5:2 G5:4', '-:8'],
    lead: 'windflute', lead2: 'fiddle', bass: { pat: 'r . f .', voice: 'cello' }, comp: { pat: 'c . . .', voice: 'accordion' },
    arp2: { pat: '1 3 2 4', voice: 'musicbox' }, pad: { voice: 'choir' }, counter: { voice: 'brass', melody: ['G4:8'] },
    perc: [{ pat: 'w a p d c e k .', vol: 0.5 }], layers: { arp2: 2 }, startLayer: 0,
  };
  expect(A.addTrack('kit', def)).toBe(true);
  expect(warns).toEqual([]);
  // a full track may leave swing out: it is stored as 0, so the scheduler's step times stay finite
  expect(A._tracks.kit.swing).toBe(0);
  expect(A.check('kit')).toEqual([]);
  expect(A.addTrack('kit2', { ...def, lead: 'marimba' })).toBe(true);
});

test('bad tracks are refused with a warning, never a throw', () => {
  const bad = [
    ['nope', { from: 'nope' }, /from: no track nope/],
    ['short', { bpm: 90, bpb: 4, sp: 8, chords: 'C', melody: ['C5:4 D5:3'], lead: 'pluck' }, /bar 1 has 7 steps, not 8/],
    ['qual', { bpm: 90, bpb: 4, sp: 8, chords: 'C Cadd9', melody: ['C5:8'], lead: 'pluck' }, /quality add9/],
    ['voice', { bpm: 90, bpb: 4, sp: 8, chords: 'C', melody: ['C5:8'], lead: 'kazoo' }, /lead: no voice kazoo/],
    ['perc', { bpm: 90, bpb: 4, sp: 8, chords: 'C', melody: ['C5:8'], lead: 'pluck', perc: [{ pat: 'k z', vol: 1 }] }, /bad step z/],
    ['ctr', { bpm: 90, bpb: 4, sp: 8, chords: 'C', melody: ['C5:8'], lead: 'pluck', counter: { voice: 'flute', melody: ['C5:9'] } }, /counter bar 1 has 9/],
    ['note', { bpm: 90, bpb: 4, sp: 8, chords: 'C', melody: ['H5:8'], lead: 'pluck' }, /bad note H5:8/],
    ['drop', { from: 'meadow', drop: ['lead'] }, /cannot drop lead/],
    ['vx', { from: 'meadow', voices: { lead2: 'bell' } }, /no lead2/],
    ['field', { from: 'meadow', melody: ['C5:6'] }, /melody: not a variant field/],
    ['tr', { from: 'meadow', transpose: 1.5 }, /transpose/],
    ['sw', { from: 'meadow', swing: 'lots' }, /swing must be 0..1/],
    ['dl', { from: 'meadow', delay: { beats: 0 } }, /delay must be/],
    ['village', { from: 'meadow' }, /shipped track/],
    ['', { from: 'meadow' }, /name/],
    ['nul', null, /not an object/],
  ];
  for (const [name, def, why] of bad) {
    warns = [];
    let r;
    expect(() => { r = A.addTrack(name, def); }).not.toThrow();
    expect([name, r]).toEqual([name, false]);
    expect(warns.length).toBe(1);
    expect(warns[0]).toMatch(why);
  }
  expect(A.tracks).toEqual(SHIPPED);
  expect(A.check('nope')).toEqual(['no track nope']);
  expect(A._tracks.meadow.melody.length).toBe(16);
});

test('track() is the requested track before the audio context exists', () => {
  expect(A.track()).toBe(null);
  A.music('woods');
  expect(A.track()).toBe('woods');
  expect(A.current).toBe('woods');
  A.music('nope');                                     // an unknown name is ignored
  expect(A.track()).toBe('woods');
  expect(A.addTrack('sandbox', SANDBOX)).toBe(true);
  A.music('sandbox');
  expect(A.track()).toBe('sandbox');
});

test('addAmbience: the shipped bed shape and the S-028 layers; bad beds are refused', () => {
  expect(A.addAmbience('under_roots', { drone: [55, 0.05, 300], ev: [['ambDrip', 0.25, -1]] })).toBe(true);
  expect(A.addAmbience('pinewhistle_rise', { wind: [700, 1.1, 0.09, 0.06], tones: { voice: 'windflute', notes: [76, 79, 81, 84, 86], every: [2.5, 5], vol: 0.35, when: -1 }, dim: { tones: 0 } })).toBe(true);
  expect(A.addAmbience('duskwick_town', { waves: [480, 0.07], wind: [520, 0.6, 0.03, 0.02], ev: [['ambMoth', 0.3, 1], ['ambBird', 0.2, 0], ['ambChime', 0.03, -1]], dim: { ev: 0.3 } })).toBe(true);
  expect(A.addAmbience('threemills_farm', { wind: [650, 0.7, 0.045, 0.03], ev: [['ambBird', 0.4, 0], ['ambMill', 0.08, -1]], dim: { ambMill: 0 } })).toBe(true);
  expect(A.addAmbience('crown', { wind: [700, 0.8, 0.05, 0.04], ev: [['leaves', 0.2, -1], ['ambTwinkle', 0.1, -1]] })).toBe(true);
  expect(warns).toEqual([]);
  expect(A.beds).toEqual(expect.arrayContaining(['village', 'under_roots', 'pinewhistle_rise', 'crown']));
  const bad = [
    ['b1', { ev: [['ambNope', 0.1, -1]] }, /no sound ambNope/],
    ['b2', { wind: [1, 2, 3] }, /wind must be 4 numbers/],
    ['b3', { tones: { voice: 'kazoo', notes: [60], every: [1, 2] } }, /no voice kazoo/],
    ['b4', { ev: [['ambBird', 0.1, 2]] }, /when/],
    ['b5', { dim: { ambGull: 0 }, ev: [['ambBird', 0.1, 0]] }, /dim.ambGull/],
    ['b6', { rain: [1] }, /unknown field rain/],
    ['village', { ev: [] }, /shipped bed/],
  ];
  for (const [name, bed, why] of bad) {
    warns = [];
    expect([name, A.addAmbience(name, bed)]).toEqual([name, false]);
    expect(warns.length).toBe(1);
    expect(warns[0]).toMatch(why);
  }
  expect(A.ambience('under_roots', { dim: true })).toBe('under_roots');
  expect(A.info().dim).toBe(true);
});

test('S-085: every realm\'s own tracks and beds are taken as they are, and every bed a palette names is one of them', () => {
  for (const R of Object.values(REALMS)) {
    for (const [n, def] of Object.entries(R.tracks || {})) expect([R.id, n, A.addTrack(n, def)]).toEqual([R.id, n, true]);
    for (const [n, bed] of Object.entries(R.beds || {})) expect([R.id, n, A.addAmbience(n, bed)]).toEqual([R.id, n, true]);
  }
  expect(warns).toEqual([]);
  // (a palette of the lands before Duskwick names what drifts in the air there: no bed of that name may ever be added)
  const drift = new Set(Object.values(PALETTES).flatMap((P) => Object.values(P.ambience || {})).filter((b) => !A.beds.includes(b)));
  expect([...drift].sort()).toEqual(['butterflies', 'fluff', 'leaves', 'sea', 'snow']);
});

test('S-085: Duskwick\'s theme: 16 bars at 96 bpm whose marimba plays only from layer 1; its beds as the bible writes them', () => {
  const { tracks, beds } = REALMS.duskwick, D = tracks.duskwick;
  expect(A.addTrack('duskwick', D)).toBe(true);
  expect([D.bpm, D.bpb, D.sp, D.lead, D.lead2, D.startLayer, D.layers]).toEqual([96, 4, 8, 'pluck', 'marimba', 0, { lead2: 1 }]);
  expect([D.melody.length, D.chords.split(' ').length]).toEqual([16, 16]);
  const T = A._tracks.duskwick, c = T._c, n = parts(c);
  expect(n.lead).toBeGreaterThan(60);
  expect(n.lead2).toBe(n.lead);   // the same tune, in the missing voice
  expect(pitches(c, 'lead').every((m) => m >= 70 && m <= 91)).toBe(true);   // Bb4 to G6
  expect(beds.duskwick_town.dim).toEqual({ ev: 0.3 });
  expect(Object.keys(beds)).toEqual(['duskwick_town', 'duskwick_shore']);
  // the bible holds the same data, letter for letter
  const bible = readFileSync(join(import.meta.dir, '..', 'docs', 'roadmap', 'bible', 'art-audio.md'), 'utf8'), at = bible.indexOf('\nduskwick: {\n');
  const want = new Function('return {' + bible.slice(at, bible.indexOf('\n}', at) + 2) + '}')().duskwick;
  expect(D).toEqual(want);
  for (const id of Object.keys(beds)) expect(beds[id]).toEqual(new Function('return ' + new RegExp('\\| `' + id + '` \\|[^|]*\\| `([^`]+)`').exec(bible)[1])());
});

test('?noaudio=1: the stub has every S-028 call as a no-op', () => {
  const S = load('?noaudio=1');
  expect(S.stub).toBe(true);
  expect(S.addTrack('sandbox', SANDBOX)).toBe(false);
  expect(S.addAmbience('x', {})).toBe(false);
  expect(S.track()).toBe(null);
  expect(S.check('village')).toEqual([]);
  expect(warns).toEqual([]);
});

test('audio never draws from Math.random (#184: the tests seed it for the simulation)', () => {
  // what sounds is decided on the audio clock (wall time), so draws from Math.random moved the seeded stream by a
  // different count each run; the engine has its own generator. (No AudioContext here: this covers load and the data API)
  const box = { console: { warn() {}, log() {}, error() {} }, setTimeout, clearTimeout, setInterval, clearInterval };
  vm.createContext(box);
  vm.runInContext('var __draws = 0, __r = Math.random; Math.random = function () { __draws++; return __r(); };', box);
  vm.runInContext(SRC, box);
  const A = box.G.audio;
  for (const name of SHIPPED) A.check(name);
  A.addTrack('sandbox', SANDBOX);
  expect(box.__draws).toBe(0);
  expect(SRC).not.toMatch(/Math\.random\s*\(/);
});

/** what sound `name` plays → [[seconds after its start, Hz], …] of its oscillators, in order: rendered (G.audio.render, the real sound code)
 *  on an offline context that only writes down what it is asked for */
async function notesOf(name) {
  const out = [], param = () => ({ value: 0, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = (more) => new Proxy({ connect: () => {}, disconnect: () => {}, ...more }, { get: (o, k) => (k in o ? o[k] : (o[k] = param())) });
  class Offline {
    constructor(ch, n, sr) { this.sampleRate = 800; this.currentTime = 0; this.destination = node(); this.sr = sr; }
    createOscillator() { const f = param(); return node({ frequency: f, start: (t) => out.push([t, f.value]), stop: () => {} }); }
    createBufferSource() { return node({ start: () => {}, stop: () => {} }); }
    createBuffer(ch, n) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { sampleRate: 800, length: n, numberOfChannels: ch, getChannelData: (i) => d[i] }; }
    startRendering() { return Promise.resolve(this.createBuffer(2, 8)); }
  }
  for (const k of ['Gain', 'DynamicsCompressor', 'Delay', 'Convolver', 'BiquadFilter', 'StereoPanner']) Offline.prototype['create' + k] = () => node();
  const box = { console, setTimeout, clearTimeout, setInterval, clearInterval, OfflineAudioContext: Offline };
  vm.createContext(box); vm.runInContext(SRC, box);
  const r = await box.G.audio.render(name);
  expect([name, r && r.played]).toEqual([name, 1]);
  const t0 = Math.min(...out.map(([t]) => t));
  return out.map(([t, f]) => [+(t - t0).toFixed(3), Math.round(f)]);
}
test('S-082b: keepShimmer, a keepsake near by, is two bells: C6, and G6 0.12 s later', async () => {
  const n = await notesOf('keepShimmer'), at = (t) => Math.min(...n.filter((q) => q[0] === t).map((q) => q[1]));   // (a bell: its note and two overtones)
  expect([...new Set(n.map((q) => q[0]))]).toEqual([0, 0.12]);
  expect([at(0), at(0.12)]).toEqual([1047, 1568]);
});
