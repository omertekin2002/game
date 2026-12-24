// The playtime model (S-078b; tools/hours.mjs, docs/roadmap/CANON.md §11): each act's main path and the whole game against CANON's hours, nothing counted
// twice, no step of the index left out, and what the plan says of the dungeons, stories and finds still to come against the bible's own maps and
// tables. A content step that breaks one of these changes tools/hours.mjs, not this file. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { ACTS, BUCKETS, BUILT_IN, MILESTONES, NO_ROW, PLANNED_HOURS, RATES, dungeonRows, hoursJson, model, questRows, sceneSeconds } from '../tools/hours.mjs';
import { DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { mapBlocks } from './lib/bible-maps.js';

const read = (p) => readFileSync(new URL('../docs/roadmap/' + p, import.meta.url), 'utf8');
const CANON = read('CANON.md'), INDEX = read('INDEX.md'), DUNGEONS = read('bible/dungeons.md'), SIDE = read('bible/side-content.md'), SYSTEMS = read('bible/systems.md');
const hrs = (min) => (min / 60).toFixed(2) + ' h';
/** the cells of the markdown rows that start with `| <head>` */
const cells = (md, head) => md.split('\n').filter((l) => head.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim().replace(/\*\*/g, '')));

/** CANON §11's main path per act, hours. The Interlude has the quarter hour of Under the Roots' two later rooms as well (S-060b), which §11 was written
 *  before (dungeons.md#totals) */
const mainRow = CANON.split('\n').find((l) => l.startsWith('| Main story incl. story dungeons'));
const TARGET = Object.fromEntries(ACTS.map((a) => [a, +new RegExp(`(?:^| )${a === 'Interlude' ? a : 'Act ' + a} (\\d+(?:\\.\\d+)?)`).exec(mainRow)[1]]));
TARGET.Interlude += 0.25;
/** the acts of model M whose main path is more than 20 % off, each with both numbers and its five longest rows */
const actFaults = (M) => ACTS.filter((a) => Math.abs(M.acts[a] / 60 / TARGET[a] - 1) > 0.2)
  .map((a) => `Act ${a}: ${hrs(M.acts[a])} modelled, ${TARGET[a]} h in CANON §11; longest: ${M.rows.filter((r) => r.where === a).sort((x, y) => y.minutes - x.minutes).slice(0, 5).map((r) => `${r.id} ${r.minutes.toFixed(1)}`).join(', ')}`);

const WHOLE = model({ planned: true }), BUILT = model(), plan = WHOLE.rows.slice(BUILT.rows.length);

// ---------------------------------------------------------------- what the bible says of the dungeons
/** dungeons.md's rooms: { map id: { room id: does the map have an enemy point in it } }, and §5A.2's compound rooms by map id */
const BIBLE = (() => {
  const blocks = mapBlocks(DUNGEONS), rooms = {}, compound = {}, short = {};
  let id = null, section = null, fence = false;
  for (const l of DUNGEONS.split('\n')) {
    let m;
    if (l.startsWith('```')) { fence = l !== '```'; if ((m = /^```map (\S+) /.exec(l))) { id = m[1]; if (section) short[section] ??= id; } continue; }
    if (fence) continue;
    if ((m = /^### ([do]\d+) /.exec(l))) section = m[1]; else if (/^#/.test(l)) section = null;
    if ((m = /^\| ([rF]\d+)\b[^|]*\|[^|]*\| (\w+) \| \[(\d+), (\d+), (\d+), (\d+)\]/.exec(l))) {
      const [c, y, w, h] = m.slice(3).map(Number), b = blocks.find((x) => x.id === id && x.level === m[2]);
      (rooms[id] ||= {})[m[1]] = b.lines.slice(y, y + h).some((r) => r.slice(c, c + w).includes('e'));
    }
    if ((m = /^\| (d\d+) [^|]*\|[^|]*\|[^|]*\| ≥ \d+ \|[^|]*\| ([^|]*) \|/.exec(l))) compound[m[1]] = m[2].replace(/\(.*?\)/g, '').match(/r\d+/g);
  }
  return { rooms, compound: Object.fromEntries(Object.entries(compound).map(([d, L]) => [short[d], L])) };
})();
/** where the rows of the dungeons differ from the bible's maps: rooms missing or made up, a room of enemies without its wave, compound rooms */
function roomFaults(rows) {
  const out = [], of = {};
  for (const r of rows) if (r.kind === 'room') { const [d, id] = r.id.split(':'); (of[d] ||= {})[id] = r; }
  for (const [d, L] of Object.entries(BIBLE.rooms)) {
    const have = of[d] || {}, missing = Object.keys(L).filter((id) => !have[id]), odd = Object.keys(have).filter((id) => !(id in L));
    if (missing.length || odd.length) out.push(`${d}: ${Object.keys(have).length} rooms modelled, ${Object.keys(L).length} in dungeons.md (missing ${missing.join(' ') || '-'}, unknown ${odd.join(' ') || '-'})`);
    for (const id in L) if (L[id] && have[id]?.step && !/w/.test(have[id].note)) out.push(`${d}:${id} has enemies and no wave`);
    const c = Object.keys(have).filter((id) => /:\d*c/.test(have[id].note)).sort();
    if (BIBLE.compound[d] && have[Object.keys(L)[0]]?.step && c.join() !== [...BIBLE.compound[d]].sort().join()) out.push(`${d}: compound rooms ${c}, §5A.2 has ${BIBLE.compound[d]}`);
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

describe('nothing twice, nothing left out', () => {
  /** the ids that are built and planned as well, or planned twice */
  const twice = (built, planned) => { const seen = new Set(built.map((r) => r.id)); return planned.filter((r) => seen.has(r.id) || !seen.add(r.id)).map((r) => r.id); };
  test('(c) no id is both built and planned, and none is there twice', () => {
    expect(twice(BUILT.rows, plan)).toEqual([]);
    expect(new Set(BUILT.rows.map((r) => r.id)).size).toBe(BUILT.rows.length);
    expect(twice(BUILT.rows, [{ id: 'home/chests' }, { id: 'ss-19' }, { id: 'ss-19' }])).toEqual(['home/chests', 'ss-19']);
    const parts = Object.keys(BUILT_IN);   // (what is listed as built is there: a wrong id would hide a row that has gone)
    expect(parts.filter((id) => BUILT_IN[id] === null && !DUNGEON_DATA[id])).toEqual([]);   // (null: a cave whose minutes another row has)
    expect(parts.filter((id) => BUILT_IN[id] !== null && !BUILT.rows.some((r) => r.id === id || r.id.startsWith(id + ':')))).toEqual([]);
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
    const by = Object.fromEntries(dungeonRows(DUNGEON_DATA.under_roots).map((r) => [r.id.slice(12), r.minutes]));
    // r4: two crystals and the hatch 9 + 1. r10: the lanterns and the wave go to one bridge, 6 + 1.5 + 1. r11: block and lanterns 6 + 1. r2 and r3 again after
    // the flip: 1 + 3 each
    expect(by).toEqual({ r1: 1, r2: 11.5, 'r2:again': 4, r3: 5.5, 'r3:again': 4, r4: 10, r5: 1, r6: 5.5, r7: 11.5, r8: 1, boss: 4.5, r9: 1, r10: 8.5, r11: 7 });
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
  });
  test('the 24 Hollows, eight of them deep, each with its second stage', () => {
    const ids = new Set(mapBlocks(DUNGEONS).map((b) => b.id).filter((id) => id.startsWith('hollow_'))), has = (id) => WHOLE.rows.some((r) => r.id === id);
    expect(ids.size).toBe(24);
    expect([...ids].filter((id) => !has(id + ':r1') || has(id + ':stage2') === has(id + ':r2') || has(id + ':r2') !== has(id + ':r3'))).toEqual([]);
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
    for (const [name, acorns, keep, hollows, vistas, chests, bottles, logs, , regions] of rows) {
      const land = LAND[name], n = (s) => parseInt(s, 10), home = land === 'home', deep = has(land, 'hollows') && WHOLE.rows.some((r) => r.id.startsWith(`hollow_${land}_`) && r.id.endsWith(':r3')) ? 1 : 0;
      const want = { acorns: n(acorns), keepsakes: home ? 4 : n(keep), hollows: n(hollows), vistas: n(vistas), chests: home ? 14 : n(chests), regions: n(regions),
        bottles: n(bottles) - (land === 'glassway' ? 1 : 0), logs: n(logs) - deep - (land === 'duskwick' ? 2 : 0) };   // (chapter 14 picks one bottle up; Granny Wick hands two logs over)
      for (const k in want) if (has(land, k) !== want[k]) wrong.push(`${land} ${k}: ${has(land, k)}, the table has ${want[k]}`);
    }
    expect(wrong).toEqual([]);
  });
});

test('the command prints the buckets, the acts and the total, and an act\'s rows', () => {
  const run = (...a) => Bun.spawnSync(['node', new URL('../tools/hours.mjs', import.meta.url).pathname, ...a]).stdout.toString();
  const all = run('--planned');
  for (const s of ['Main story', 'Act I ', 'Interlude', 'Act II ', 'Act III ', 'Act IV ', 'Side stories', 'Optional dungeons', 'Exploration', 'Collectible hunting', 'Activities', 'Post-game', '100 %']) expect(all).toContain(s);
  expect(all).toContain(hrs(WHOLE.total));
  expect(run('--act', 'II', '--planned')).toContain('mq-pinewhistle:crossing');
});
