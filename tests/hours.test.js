// The playtime model (S-078b; tools/hours.mjs, docs/roadmap/CANON.md §11): each act's main path and the whole game against CANON's hours, nothing counted
// twice, no step of the index left out, and what the plan says of the dungeons, stories and finds still to come against the bible's own maps and
// tables. A content step that breaks one of these changes tools/hours.mjs, not this file. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { ACTS, BEAT, BUCKETS, BUILT_IN, MILESTONES, NO_ROW, PLANNED_HOURS, RATES, SET, dungeonRooms, dungeonRows, hoursJson, model, questRows, sceneSeconds } from '../tools/hours.mjs';
import { DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { STATS } from '../js/realms/stats.js';
import { LANDED, depth } from './lib/dungeon-depth.js';
import { mapBlocks } from './lib/bible-maps.js';

const read = (p) => readFileSync(new URL('../docs/roadmap/' + p, import.meta.url), 'utf8');
const CANON = read('CANON.md'), INDEX = read('INDEX.md'), DUNGEONS = read('bible/dungeons.md'), SIDE = read('bible/side-content.md'), SYSTEMS = read('bible/systems.md'), HOME = read('bible/atlas-home.md');
const hrs = (min) => (min / 60).toFixed(2) + ' h';
/** the cells of the markdown rows that start with `| <head>` */
const cells = (md, head) => md.split('\n').filter((l) => head.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim().replace(/\*\*/g, '')));

/** CANON §11's main path per act, hours. The Interlude is held to 1.5 h, not to §11's 1.25: Under the Roots' two later rooms (S-060b) are a quarter hour
 *  that §11 was written before (dungeons.md#totals; M09-M12.md R42, which waits for the owner; README.md §10 and charter.md say it too) */
const mainRow = CANON.split('\n').find((l) => l.startsWith('| Main story incl. story dungeons'));
const TARGET = Object.fromEntries(ACTS.map((a) => [a, +new RegExp(`(?:^| )${a === 'Interlude' ? a : 'Act ' + a} (\\d+(?:\\.\\d+)?)`).exec(mainRow)[1]]));
TARGET.Interlude += 0.25;
/** the acts of model M whose main path is more than 20 % off, each with both numbers and its five longest rows */
const actFaults = (M) => ACTS.filter((a) => Math.abs(M.acts[a] / 60 / TARGET[a] - 1) > 0.2)
  .map((a) => `Act ${a}: ${hrs(M.acts[a])} modelled, ${TARGET[a]} h in CANON §11; longest: ${M.rows.filter((r) => r.where === a).sort((x, y) => y.minutes - x.minutes).slice(0, 5).map((r) => `${r.id} ${r.minutes.toFixed(1)}`).join(', ')}`);

const WHOLE = model({ planned: true }), BUILT = model(), plan = WHOLE.rows.slice(BUILT.rows.length);

// ---------------------------------------------------------------- what the bible says of the dungeons
/** the beats of room `box` [col, row, w, h] of a map, by its glyphs as dungeonRooms counts them (its tables), a door in a wall to the room above it or
 *  left of it as compile() has it. What the map alone does not say is read off the room: a draught is a beat of its own only where nothing
 *  switches it, sand only without a crank, a steam platform (`z` in a dungeon with valves) never; a boss's hall is its fight */
function mapBeats(lines, [c, y, w, h], steam) {
  const n = {}, edge = (x, z) => x === c || x === c + w - 1 || z === y || z === y + h - 1, open = (x, z) => /[^# ]/.test(lines[z]?.[x] || ' ');
  for (let z = y; z < y + h; z++) for (let x = c; x < c + w; x++) {
    const g = lines[z][x], mine = !edge(x, z) || (z === y ? !open(x, z - 1) : z === y + h - 1 ? true : x === c ? !open(x - 1, z) : true);
    if (mine) n[g] = (n[g] || 0) + 1;
  }
  if (n.M) return 0;
  const sets = new Set(Object.keys(n).filter((g) => SET[g] && !((g === 'b' || g === 'Z') && n.P) && !(g === 'u' && (n.s || n.p || n.P)) && !(SET[g] === 'flow' && n.y) && !(g === 'z' && steam) && !(g === 'R' && n.R <= (n.S || 0))).map((g) => SET[g]));
  return Object.keys(n).reduce((sum, g) => sum + (BEAT[g] ? n[g] : 0), sets.size);
}
/** rooms whose puzzle the glyphs do not count right: the four plates of H09 are stepped on in one order, a single sequence */
const ONE_PUZZLE = ['hollow_archwater_2:r1'];
/** dungeons.md's rooms: { map id: { room id: { enemies: is an enemy point in it, beats } } }, a Hollow's too (one room, or a Deep Hollow's three side by
 *  side), and §5A.2's compound rooms by map id, without those of which it says that the depth test does not find them */
const BIBLE = (() => {
  const blocks = mapBlocks(DUNGEONS), rooms = {}, hollows = {}, compound = {}, short = {}, steam = new Set(blocks.filter((b) => b.lines.some((r) => r.includes('v'))).map((b) => b.id));
  const roomOf = (b, box) => ({ enemies: b.lines.slice(box[1], box[1] + box[3]).some((r) => r.slice(box[0], box[0] + box[2]).includes('e')), beats: mapBeats(b.lines, box, steam.has(b.id)) });
  for (const b of blocks.filter((x) => x.id.startsWith('hollow_'))) hollows[b.id] = Object.fromEntries((b.lines[0].length > 11 ? [0, 10, 20] : [0]).map((c, i) => ['r' + (i + 1), roomOf(b, [c, 0, 11, b.lines.length])]));
  let id = null, section = null, fence = false;
  for (const l of DUNGEONS.split('\n')) {
    let m;
    if (l.startsWith('```')) { fence = l !== '```'; if ((m = /^```map (\S+) /.exec(l))) { id = m[1]; if (section) short[section] ??= id; } continue; }
    if (fence) continue;
    if ((m = /^### ([do]\d+) /.exec(l))) section = m[1]; else if (/^#/.test(l)) section = null;
    if ((m = /^\| ([rF]\d+)\b[^|]*\|[^|]*\| (\w+) \| \[(\d+), (\d+), (\d+), (\d+)\]/.exec(l))) {
      (rooms[id] ||= {})[m[1]] = roomOf(blocks.find((x) => x.id === id && x.level === m[2]), m.slice(3).map(Number));
    }
    if ((m = /^\| (d\d+) [^|]*\|[^|]*\|[^|]*\| ≥ \d+ \|[^|]*\| ([^|]*) \|/.exec(l))) {
      const but = /\(the test: all but ([^)]*)\)/.exec(m[2])?.[1].match(/r\d+/g) || [];
      compound[m[1]] = m[2].replace(/\(.*?\)/g, '').match(/r\d+/g).filter((r) => !but.includes(r));
    }
  }
  return { rooms, hollows, compound: Object.fromEntries(Object.entries(compound).map(([d, L]) => [short[d], L])) };
})();
/** the beats a room's note says, a compound room's at least the one */
const noted = (note) => { const [, n, c] = /^(?:\w+:)?(\d*)(c?)w*$/.exec(/^[rF]\d+$/.test(note) ? '' : note); return Math.max(+(n || 0), c ? 1 : 0); };
/** where the rows of the dungeons differ from the bible's maps: rooms missing or made up, a room of enemies without its wave, compound rooms, and in
 *  the plan the beats (what is built is counted from its own data, which knows what each thing is for) */
function roomFaults(rows) {
  const out = [], of = {};
  for (const r of rows) if (r.kind === 'room') { const [d, id] = r.id.split(':'); (of[d] ||= {})[id] = r; }
  for (const [d, L] of Object.entries(BIBLE.rooms)) {
    const have = of[d] || {}, missing = Object.keys(L).filter((id) => !have[id]), odd = Object.keys(have).filter((id) => !(id in L));
    if (missing.length || odd.length) out.push(`${d}: ${Object.keys(have).length} rooms modelled, ${Object.keys(L).length} in dungeons.md (missing ${missing.join(' ') || '-'}, unknown ${odd.join(' ') || '-'})`);
    for (const id in L) if (L[id].enemies && have[id] && !/w/.test(have[id].note)) out.push(`${d}:${id} has enemies and no wave`);
    const c = Object.keys(have).filter((id) => /\d*c/.test(have[id].note)).sort();
    if (BIBLE.compound[d] && c.join() !== [...BIBLE.compound[d]].sort().join()) out.push(`${d}: compound rooms ${c}, §5A.2 has ${BIBLE.compound[d]}`);
  }
  for (const [d, L] of Object.entries({ ...BIBLE.rooms, ...BIBLE.hollows })) for (const id in L) {
    const r = of[d]?.[id], n = r?.step ? noted(r.note) : null, has = ONE_PUZZLE.includes(`${d}:${id}`) ? 1 : L[id].beats;
    if (n != null && n !== Math.max(has, /c/.test(r.note) ? 1 : 0)) out.push(`${d}:${id} is planned with ${n} beats, its map has ${has}`);
  }
  return out;
}

describe('the hours of CANON §11', () => {
  test('(a) the main path of each act of the whole game is within 20 %', () => {
    console.log(`hours, planned: ${ACTS.map((a) => `${a} ${hrs(WHOLE.acts[a])} of ${TARGET[a]}`).join(' · ')}`);
    expect(TARGET).toEqual({ I: 4, Interlude: 1.5, II: 13.5, III: 17.25, IV: 4 });
    expect(actFaults(WHOLE)).toEqual([]);
  });
  test('(b) the whole game at 100 % is at least 90 h', () => {
    const buckets = BUCKETS.map((b) => `${b} ${hrs(WHOLE.buckets[b])}`).join(' · ');
    console.log(`hours, planned: ${hrs(WHOLE.total)} (${buckets})\nhours, built: ${hrs(BUILT.total)}`);
    expect(WHOLE.total / 60 >= 90 ? 'enough' : `${hrs(WHOLE.total)}: ${buckets}`).toBe('enough');
    expect(BUCKETS.reduce((n, b) => n + WHOLE.buckets[b], 0)).toBeCloseTo(WHOLE.total, 6);
    expect(ACTS.reduce((n, a) => n + WHOLE.acts[a], 0)).toBeCloseTo(WHOLE.buckets.main, 6);
    expect(MILESTONES.reduce((n, m) => n + WHOLE.milestones[m], 0)).toBeCloseTo(WHOLE.total, 6);
  });
  test('with half a dungeon\'s rooms gone both say so', () => {
    const half = (d) => model({ planned: true, change: (r) => (r.kind === 'room' && r.id.startsWith(d + ':') && +r.id.match(/\d+$/)[0] > Object.keys(BIBLE.rooms[d]).length / 2 ? null : r) });
    const ladder = half('ladder');
    expect(actFaults(ladder).join('\n')).toMatch(/^Act IV: \d\.\d\d h modelled, 4 h in CANON §11; longest: ladder:F1 16\.0, /);
    expect(roomFaults(ladder.rows)).toEqual(['ladder: 8 rooms modelled, 16 in dungeons.md (missing F9 F10 F11 F12 F13 F14 F15 F16, unknown -)']);
    expect(roomFaults(half('whistlehollow').rows)[0]).toStartWith('whistlehollow: 7 rooms modelled, 15 in dungeons.md');
  });
});

/** has a built Hollow its second stage? In a Hollow of one stage a single thing waits for something: the way to the prize */
const secondStage = (data) => Object.values(data?.entities || {}).filter((e) => e.when != null || e.lit != null || e.reliquary != null).length > 1;
describe('nothing twice, nothing left out', () => {
  /** the ids that are built and planned as well, or planned twice. A Hollow's second stage is built inside its rooms and has no row of its own there */
  const twice = (built, planned, data = DUNGEON_DATA) => {
    const seen = new Set(built.map((r) => r.id));
    return planned.filter((r) => seen.has(r.id) || !seen.add(r.id) || (r.id.endsWith(':stage2') && secondStage(data[r.id.split(':')[0]]))).map((r) => r.id);
  };
  test('(c) no id is both built and planned, and none is there twice', () => {
    expect(twice(BUILT.rows, plan)).toEqual([]);
    expect(new Set(BUILT.rows.map((r) => r.id)).size).toBe(BUILT.rows.length);
    expect(twice(BUILT.rows, [{ id: 'home/chests' }, { id: 'ss-19' }, { id: 'ss-19' }])).toEqual(['home/chests', 'ss-19']);
    // S-093b built and its line left: the Hollow's cage waits for a plate, or its second lanterns for a light
    const H = DUNGEON_DATA.hollow_home_1, built = (e) => ({ hollow_home_1: { ...H, entities: { 'r1:bridge': H.entities['r1:bridge'], ...e } } }), left = [{ id: 'hollow_home_1:stage2' }, { id: 'hollow_home_2:stage2' }];
    expect(twice([], left, built({}))).toEqual([]);   // (a Hollow of one stage, as S-073 built it)
    expect(twice([], left)).toEqual(['hollow_home_1:stage2', 'hollow_home_2:stage2']);   // (as they are)
    for (const e of [{ 'r1:+1': { reliquary: { when: ['plate:r1:P1'] } } }, { 'r1:cage': { when: 'lit:[r1:l5]' } }]) expect(twice([], left, built(e))).toEqual(['hollow_home_1:stage2']);
    const parts = Object.keys(BUILT_IN);   // (what is listed as built is there: a wrong id would hide a row that has gone)
    expect(parts.filter((id) => BUILT_IN[id] === null && !DUNGEON_DATA[id])).toEqual([]);   // (null: a cave whose minutes another row has)
    expect(parts.filter((id) => BUILT_IN[id] !== null && !BUILT.rows.some((r) => r.id === id || r.id.startsWith(id + ':')))).toEqual([]);
  });
  test('what a tool opens on home is the atlas\'s list, built or planned, each once, and an acorn or a vista it leads to is not counted twice', () => {
    const at = HOME.slice(HOME.indexOf('\n## 7. '), HOME.indexOf('\n## 8. ')), prize = {};   // (id → what is there)
    for (const l of at.split('\n')) {
      const m = /^\| `(home:)?([a-z0-9-]+)`/.exec(l), id = m && (m[1] ? m[2] : 'stardoor-' + m[2]);
      if (m && id !== 'dig-undercap') prize[id] = l.split('|').at(-2);   // (that one is the Undercap's way in, a dungeon with its own rows)
    }
    prize['bell-hollow'] = /chest `c` rises[^.]*/.exec(at)[0];   // (these two have a heading and no table)
    prize['sky-nook'] = /Reward: acorn a06[^.]*/.exec(at)[0];
    const is = (rows) => rows.filter((r) => r.id.startsWith('home/toolFinds:')).map((r) => [r.id.slice(15), r.minutes]).sort();
    expect(Object.keys(prize)).toHaveLength(25);
    expect(is(WHOLE.rows)).toEqual(Object.entries(prize).map(([id, t]) => [id, /acorn a\d\d|vista `home:v\d/.test(t) ? RATES.simple : RATES.simple + RATES.find]).sort());
    // S-102b built and its line left: the model prices the three by their flags, and each is there twice
    const home = STATS.home, was = home.toolFinds;
    BUILT_IN['home/toolFinds'] = ['M13', 'exploration'];
    try {
      home.toolFinds = ['gate:home:blossom-run', 'gate:home:tern-stack', 'gate:home:old-stump'];
      const now = model();
      expect(is(now.rows)).toEqual([['blossom-run', 5.5], ['old-stump', 3], ['tern-stack', 3]]);
      expect(twice(now.rows, plan)).toEqual(['home/toolFinds:blossom-run', 'home/toolFinds:tern-stack', 'home/toolFinds:old-stump']);
    } finally { home.toolFinds = was; delete BUILT_IN['home/toolFinds']; }
  });
  test('every row has minutes, a milestone and a place in the budget', () => {
    expect(WHOLE.rows.filter((r) => !(r.minutes > 0) || !MILESTONES.includes(r.milestone) || ![...ACTS, ...BUCKETS.slice(1)].includes(r.where)).map((r) => r.id)).toEqual([]);
  });
  test('every step of INDEX.md from M09 on has its row in PLANNED_HOURS or its name in NO_ROW, under its own milestone', () => {
    const of = {};
    let ms = null;
    for (const l of INDEX.split('\n')) { const m = /^## (M\d\d) /.exec(l), s = /^\| \d+ \| \[(S-\d+[a-z]?)\]/.exec(l); if (m) ms = m[1]; else if (s) of[s[1]] = ms; }
    expect(Object.keys(of).length).toBeGreaterThan(400);
    const rows = Object.entries(PLANNED_HOURS).flatMap(([m, L]) => L.map(([s]) => [s, m])), withRow = new Set(rows.map(([s]) => s));
    expect(rows.filter(([s, m]) => of[s] !== m)).toEqual([]);
    expect(Object.keys(of).filter((s) => of[s] >= 'M09' && !withRow.has(s) && !NO_ROW.includes(s))).toEqual([]);
    expect(NO_ROW.filter((s) => withRow.has(s) || !of[s])).toEqual([]);
  });
  test('docs/roadmap/hours.json is the model\'s (node tools/hours.mjs --json > docs/roadmap/hours.json, then sh docs/roadmap/tools/build-step-index.sh)', () => {
    expect(JSON.parse(read('hours.json'))).toEqual(hoursJson());
  });
});

const UR = DUNGEON_DATA.under_roots;
describe('the rates', () => {
  const sum = (rows) => rows.reduce((n, r) => n + r.minutes, 0);
  test('(d) the test dungeon by hand', () => {
    // sandbox_dungeon (S-050), four rooms. r1: 1 for the walk, a switch, a plate and a locked door at 3 each = 10. r2: 1, a block on its plate 3 = 4.
    // r3: 1 (chests, the map, a boss door: no beats). r4: 1 and a wave 1.5 = 2.5, its boss 4.5. 10 + 4 + 1 + 2.5 + 4.5 = 22
    const rows = dungeonRows(DUNGEON_DATA.sandbox_dungeon);
    expect(rows.map((r) => [r.id.slice(16), r.minutes])).toEqual([['r1', 10], ['r2', 4], ['r3', 1], ['r4', 2.5], ['boss', 4.5]]);
    expect(sum(rows)).toBe(22);
  });
  test('Under the Roots: compound rooms, lanterns by what waits for them, the flip', () => {
    const rows = dungeonRows(UR), by = Object.fromEntries(rows.map((r) => [r.id.slice(12), r.minutes]));
    // r4: two crystals and the hatch 9 + 1. r10: the lanterns and the wave go to one bridge, 6 + 1.5 + 1. r11: block and lanterns 6 + 1. r2 and r3 again after
    // the flip: 1 + 3 each
    expect(by).toEqual({ r1: 1, r2: 11.5, 'r2:again': 4, r3: 5.5, 'r3:again': 4, r4: 10, r5: 1, r6: 5.5, r7: 11.5, r8: 1, boss: 4.5, r9: 1, r10: 8.5, r11: 7 });
    expect(Object.fromEntries(rows.filter((r) => r.note).map((r) => [r.id.slice(12), r.note]))).toEqual({ r2: '3cw', r3: '1w', r4: '3', r6: '1w', r7: '3cw', r10: '2cw', r11: '2c' });
  });
  test('compound rooms: the depth test\'s where a dungeon has its row there, else what goes to one condition or the data says', () => {
    const c = (data) => dungeonRooms(data).filter((r) => r.compound).map((r) => r.id);
    for (const id of Object.keys(LANDED)) expect([id, c(DUNGEON_DATA[id])]).toEqual([id, depth(DUNGEON_DATA[id], LANDED[id]).compound]);
    const young = { ...UR, id: 'young' };   // (its depth step has not landed)
    expect(c(young)).toEqual(['r10', 'r11']);
    expect(c({ ...young, rooms: UR.rooms.map((r) => (r.id === 'r2' ? { ...r, compound: true } : r)) })).toEqual(['r2', 'r10', 'r11']);
  });
  test('mirrors: each one is a beat, and a receiver only where a skylight does not do for it', () => {
    const hall = (row) => dungeonRooms({ id: 'x', name: 'x', kind: 'dungeon', tile: 2, palette: {}, legend: { S: 'skylight', R: 'receiver', '/': 'mirror', '\\': 'mirror', m: 'mirror' }, levels: { L1: { at: [0, 0], base: 0, map: ['#######', row, '#.....#', '#..@..#', '###X###'] } }, rooms: [{ id: 'r1', name: 'x', level: 'L1', box: [0, 0, 7, 5] }], entities: {}, exit: { realm: 'home', spawn: 'start' } })[0].beats;
    expect(['#S./.R#', '#S.m\\R#', '#.../R#', '#S/.RR#', '#....R#'].map(hall)).toEqual([1, 2, 2, 2, 1]);
  });
  test('a quest step, a talk, three places at once, a set piece, a side story, a scene', () => {
    const q = (step, more) => sum(questRows({ id: 'mq-x', kind: 'main', steps: [{ id: 'a', done: 'x', ...step }], ...more }));
    const walk = 5 + 120 / 3.5 / 60;
    expect(q({})).toBeCloseTo(walk, 6);
    expect(q({ on: 'TALK_END' })).toBeCloseTo(walk + 1, 6);
    expect(q({ parallel: true, done: ['x', 'y', 'z'] })).toBeCloseTo(3 * walk, 6);
    expect(q({ before: [{ id: 'b', minutes: 20 }] })).toBeCloseTo(walk + 20, 6);
    expect(q({ target: { realm: 'under_roots' } })).toBe(0);   // (the dungeon's rooms have it)
    expect(q({}, { kind: 'side', minutes: 25 })).toBe(25);
    expect(() => q({}, { kind: 'side' })).toThrow('has no minutes');
    expect(sceneSeconds({ steps: [{ wait: 2 }, { shot: 'wide', dur: 3 }, { shot: 'two', dur: 3, go: true }, { say: 'x', t: 'x'.repeat(48) }, { say: 'x', t: 'y', wait: 1.5 }, { emit: 'fx' }] })).toBeCloseTo(2 + 3 + 4 + 1.5, 6);
    expect(RATES).toEqual({ simple: 3, compound: 6, wave: 1.5, boss: 4.5, closer: 7, room: 1, scene: 1.2, step: 5, stepMax: 10, pace: 3.5, talk: 1, activity: 30, find: 2.5, vista: 1.5, fishing: 45 });
  });
});

describe('the plan is the bible\'s', () => {
  test('the dungeons: every room of every map, a wave where there are enemies, §5A.2\'s compound rooms', () => {
    expect(Object.values(BIBLE.rooms).reduce((n, L) => n + Object.keys(L).length, 0)).toBe(198);
    expect(Object.keys(BIBLE.compound)).toHaveLength(10);
    expect(roomFaults(WHOLE.rows)).toEqual([]);
    const off = (id, note) => roomFaults(WHOLE.rows.map((r) => (r.id === id ? { ...r, note } : r)));   // (one row read wrong)
    expect(off('tower:r13', 'r13:2c')).toEqual(['tower:r13 is planned with 2 beats, its map has 4']);
    expect(off('hollow_saltglass_3:r1', 'r1:1')).toEqual(['hollow_saltglass_3:r1 is planned with 1 beats, its map has 2']);
    expect(off('under_roots:r11', '2')).toEqual(['under_roots: compound rooms r10,r2,r7, §5A.2 has r2,r7,r10,r11']);
    expect(off('under_roots:r6', '1')).toEqual(['under_roots:r6 has enemies and no wave']);
  });
  test('the 24 Hollows, eight of them deep, each with its second stage', () => {
    const ids = new Set(mapBlocks(DUNGEONS).map((b) => b.id).filter((id) => id.startsWith('hollow_'))), has = (id) => WHOLE.rows.some((r) => r.id === id);
    expect(ids.size).toBe(24);
    expect([...ids].filter((id) => !has(id + ':r1') || [has(id + ':stage2'), has(id + ':r2'), secondStage(DUNGEON_DATA[id]) && !has(id + ':r2')].filter(Boolean).length !== 1 || has(id + ':r2') !== has(id + ':r3'))).toEqual([]);
    expect([...ids].filter((id) => has(id + ':r3'))).toHaveLength(8);
    expect(WHOLE.rows.filter((r) => r.id.startsWith('hollow_') && !ids.has(r.id.split(':')[0]))).toEqual([]);
  });
  test('the 53 side stories at the index\'s minutes', () => {
    const L = cells(SIDE, /^\| \[ss-\d\d\]/).map((c) => [/ss-\d\d/.exec(c[0])[0], +c[6]]);
    expect(L).toHaveLength(53);
    expect(WHOLE.rows.filter((r) => r.kind === 'side story').map((r) => [r.id, r.minutes]).sort()).toEqual(L.sort());
  });
  test('the finds of every land are the collectible table\'s', () => {
    const LAND = { 'Starseed Isle': 'home', Duskwick: 'duskwick', Pinewhistle: 'pinewhistle', Archwater: 'archwater', Threemills: 'threemills', 'The Rootdeep': 'rootdeep', 'The Glassway': 'glassway', 'Kettle Isle': 'kettle', 'Saltglass Flats': 'saltglass', Driftholm: 'driftholm', 'The Starmeadow': 'starmeadow' };
    const has = (land, kind) => WHOLE.rows.filter((r) => r.id === `${land}/${kind}` || r.id.startsWith(`${land}/${kind}+`)).reduce((n, r) => n + +r.note, 0), wrong = [];
    const rows = cells(SYSTEMS, /^\| (The )?[A-Z][a-z]+( [A-Z][a-z]+)? \| \d+ \| \d+/).filter((c) => LAND[c[0]] && c.length === 10);
    expect(rows).toHaveLength(11);
    const lists = plan.filter((r) => r.id.includes('+')).map((r) => r.id.split('+')[0]), summed = [];   // (`home/vistas+v4` adds to a list that is there: its sum must be checked)
    for (const [name, acorns, keep, hollows, vistas, chests, bottles, logs, , regions] of rows) {
      const land = LAND[name], n = (s) => parseInt(s, 10), home = land === 'home', deep = has(land, 'hollows') && WHOLE.rows.some((r) => r.id.startsWith(`hollow_${land}_`) && r.id.endsWith(':r3')) ? 1 : 0;
      const want = { acorns: n(acorns), keepsakes: home ? 4 : n(keep), hollows: n(hollows), vistas: n(vistas), chests: home ? 14 : n(chests), regions: n(regions),
        bottles: n(bottles) - (land === 'glassway' ? 1 : 0), logs: n(logs) - deep - (land === 'duskwick' ? 2 : 0) };   // (chapter 14 picks one bottle up; Granny Wick hands two logs over)
      summed.push(...Object.keys(want).map((k) => `${land}/${k}`));
      for (const k in want) if (has(land, k) !== want[k]) wrong.push(`${land} ${k}: ${has(land, k)}, the table has ${want[k]}`);
    }
    expect(wrong).toEqual([]);
    expect(lists.filter((id) => !summed.includes(id))).toEqual([]);
  });
});

test('the command prints the buckets, the acts and the total, and an act\'s rows', () => {
  const run = (...a) => Bun.spawnSync(['node', new URL('../tools/hours.mjs', import.meta.url).pathname, ...a]).stdout.toString();
  const all = run('--planned');
  for (const s of ['Main story', 'Act I ', 'Interlude', 'Act II ', 'Act III ', 'Act IV ', 'Side stories', 'Optional dungeons', 'Exploration', 'Collectible hunting', 'Activities', 'Post-game', '100 %']) expect(all).toContain(s);
  expect(all).toContain(hrs(WHOLE.total));
  const II = run('--act', 'II'), side = run('--bucket', 'side');   // (as the step has them: the whole game's rows)
  expect(II).toContain('mq-pinewhistle:crossing');
  expect(II).toEndWith(`${hrs(WHOLE.acts.II)}\n`);
  for (const l of ['M10  built   side story  ss-07', 'S-110a  side story  ss-19']) expect(side).toContain(l);
});
