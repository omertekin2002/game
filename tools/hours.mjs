// How long the game takes, modelled from what the content tables hold (S-078b; docs/roadmap/CANON.md §11, docs/ARCHITECTURE.md §12c).
//   node tools/hours.mjs                       the game as built: hours per bucket and act, and at 100 %
//   node tools/hours.mjs --planned             the whole game: what is built and what the steps still to come add
//   node tools/hours.mjs --act II              the rows of an act's main path in the whole game (I, Interlude, II, III, IV), longest first
//   node tools/hours.mjs --bucket side         a bucket's (main, side, optional, exploration, hunting, activities, post); a row says `built` or its step
//   node tools/hours.mjs --json > docs/roadmap/hours.json     hours per milestone, which INDEX.md's overview is built from
// A step that builds something takes its row out of PLANNED_HOURS in its own PR: the game's own tables have it now, BUILT_IN says which milestone and
// bucket it is (WAYS and BY_HAND take what no table says), and its id goes to NO_ROW. Then it writes hours.json and INDEX.md again
// (docs/roadmap/tools/build-step-index.sh). tests/hours.test.js holds the acts to CANON §11 and fails on what is in both tables or in none.
import { readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import './vendored-three.mjs';
const { REALMS } = await import('../js/realms/index.js');
const { STATS } = await import('../js/realms/stats.js');
const { DUNGEON_DATA } = await import('../js/realms/recipes/dungeon.js');
const { compile, condIds } = await import('../js/realms/dungeon-compile.js');
const { stepKind } = await import('../js/scenes.js');
const { LANDED, depth } = await import('../tests/lib/dungeon-depth.js');
const { BOSSES, ERRANDS, INSTALMENTS, MEMORY_LINES, REASONS } = await import('../js/data.js');

/** the default export of every file in js/<dir>/: the content tables themselves, not the registries the game fills from them (a test may have planted
 *  something there, and the boss modules add their handovers) */
const tables = async (dir) => { const at = new URL(`../js/${dir}/`, import.meta.url); return Promise.all(readdirSync(at).filter((f) => f.endsWith('.js')).sort().map(async (f) => (await import(new URL(f, at).href)).default)); };
const QUESTS = (await tables('content/quests')).flat(), SCENES = (await tables('content/scenes')).flat(), TEXT = Object.assign({}, ...await tables('text/en'));

/** CANON §11's model, minutes. scene: of its seconds; pace: m/s over land; find: one off the path */
export const RATES = {
  simple: 3, compound: 6, wave: 1.5, boss: 4.5, closer: 7, room: 1, scene: 1.2, step: 5, stepMax: 10, pace: 3.5, talk: 1,
  activity: 30, find: 2.5, vista: 1.5, fishing: 45,
};
export const ACTS = ['I', 'Interlude', 'II', 'III', 'IV'];
export const BUCKETS = ['main', 'side', 'optional', 'exploration', 'hunting', 'activities', 'post'];
/** the bosses that close an act or a land's last chapter (CANON §11.1 A8), by dungeon */
const CLOSERS = ['tower', 'rootdeep_heart', 'kettle_belly', 'buried_academy', 'hundred_lamps', 'crown'];
/** characters a second at which a line that waits for a press is read */
const READ = 12;

// ---------------------------------------------------------------- one thing's minutes
const step = (metres, talk) => Math.min(RATES.stepMax, RATES.step + metres / RATES.pace / 60) + (talk ? RATES.talk : 0);
/** a room: its walk, its beats (in a compound room the two that hang together are one compound beat), its waves */
const room = ({ beats = 0, compound = false, waves = 0 }) => RATES.room + (compound ? RATES.compound + Math.max(0, beats - 2) * RATES.simple : beats * RATES.simple) + waves * RATES.wave;
/** the rooms' notation: `r5:2c` two beats that hang together, `r4:1w` a beat and a wave, `r1` nothing but the walk */
const parseRoom = (text) => { const [, id, n, c, w] = /^(\w+)(?::(\d*)(c?)(w*))?$/.exec(text); return { id, beats: +(n || 0), compound: c === 'c', waves: (w || '').length }; };

/** how long scene `def` takes: what it waits for, one step after the other, and its lines at READ */
export function sceneSeconds(def) {
  return def.steps.reduce((s, st) => s + (st.go ? 0 : stepKind(st) === 'say' ? (typeof st.wait === 'number' ? st.wait : Math.max(2, (TEXT[st.t] ?? st.t).length / READ)) : stepKind(st) === 'wait' ? st.wait : st.dur || 0), 0);
}

// the glyphs of a dungeon map that are something to work out (dungeons.md §1.1, §3). BEAT: each one is a beat; SET: those of a room are one beat
// together. Every other glyph is a way, a prize or what a trigger works (a door, a gear-bridge, a skylight), and none
export const BEAT = { s: 'switch', p: 'plate', P: 'block', L: 'key', o: 'conch', Q: 'tide', y: 'crank', v: 'valve', N: 'nameplate', '/': 'mirror', '\\': 'mirror', m: 'mirror' };
export const SET = {
  b: 'block', l: 'lantern', a: 'brazier', j: 'root', d: 'dig', h: 'hook', q: 'bell', R: 'receiver', f: 'wax', i: 'ivy', x: 'pitch', Y: 'pitch', z: 'pitch',
  E: 'cloud', F: 'cloud', J: 'cloud', n: 'cloud', Z: 'ice', A: 'melt', V: 'thorn', '<': 'flow', '>': 'flow', '{': 'flow', '}': 'flow', u: 'draught',
};
/** the compound rooms of a dungeon whose depth step has landed: what the depth test finds in its solution (tests/lib/dungeon-depth.js) */
const DEEP = new WeakMap(), deep = (data) => { if (!DEEP.has(data)) DEEP.set(data, LANDED[data.id] ? new Set(depth(data, LANDED[data.id]).compound) : null); return DEEP.get(data); };
/** a dungeon's rooms as its data has them → [{ id, beats, compound, waves, boss, again }]. What a trigger works (a door, a bridge, the lanterns a
 *  crystal lights, a draught or sand it turns) is no beat of its own, nor is a receiver that a skylight reaches once the mirrors stand right. Which
 *  rooms are compound the depth test says; before a dungeon has its row there, its data (`compound: true` on a room), or two kinds of thing, or a
 *  thing and the room's wave, that go to the same condition */
export function dungeonRooms(data) {
  const c = compile(data), E = Object.values(c.ents), lit = new Set(E.flatMap((e) => e.lights || []));
  const asks = (e) => ({ ids: [...(Array.isArray(e.lit) ? e.lit : []), ...['lit', 'plate', 'plates', 'switch'].flatMap((k) => condIds(e.when ?? [], k))], clear: [e.when ?? []].flat(9).some((w) => String(w) === 'clear') });
  const kind = (e) => (e.lanternOnly ? 'lantern' : BEAT[e.glyph] || SET[e.glyph]), told = deep(data);
  const steam = E.some((e) => e.glyph === 'v');   // (z is a steam valve's platform there, a high bell elsewhere)
  return c.rooms.map((r) => {
    const mine = E.filter((e) => e.room === r.id);
    const acts = mine.filter((e) => kind(e) && e.kind !== 'pitplate' && !lit.has(e.id) && !e.dry && !('u<>{}'.includes(e.glyph) && e.when != null) && !(e.glyph === 'z' && steam));
    const joined = E.some((e) => {
      const { ids, clear } = asks(e), of = acts.filter((x) => ids.includes(x.id) || (x.lights || []).some((l) => ids.includes(l)));
      return new Set([...of.map(kind), ...(clear && e.room === r.id ? ['wave'] : [])]).size > 1;
    });
    const each = acts.filter((e) => BEAT[e.glyph] || e.lanternOnly), sets = new Set(acts.filter((e) => !each.includes(e)).flatMap((e) => {
      if (e.glyph === 'b' && mine.some((x) => x.glyph === 'P')) return [];   // (counted with its plate)
      if (e.glyph === 'R' && mine.filter((x) => x.glyph === 'R').length <= mine.filter((x) => x.glyph === 'S').length) return [];   // (its mirrors are the beats)
      if (e.glyph !== 'l') return [kind(e)];
      return E.filter((x) => asks(x).ids.includes(e.id)).map((x) => 'lantern ' + x.id);   // lanterns: a set for each thing that waits for them
    }));
    const again = !!c.flip && [...c.flip.shut, ...Object.keys(c.flip.then)].some((id) => c.ents[id].room === r.id);   // (the flip has changed it)
    return { id: r.id, again, beats: each.length + sets.size, compound: told ? told.has(r.id) : data.rooms.some((x) => x.id === r.id && x.compound === true) || joined, waves: (data.spawns?.[r.id] || []).length, boss: mine.some((e) => e.glyph === 'M') };
  });
}

// ---------------------------------------------------------------- the tables
const row = (id, kind, minutes, note = '') => ({ id, kind, minutes, note });
/** a main quest's steps outside its dungeon: `id`, `*` when it ends with a talk, `~n` metres from the step before, `^n` places it sends him to (three
 *  pearls), `+n` beats to work out there or `+c` a compound one (the knot-holes in the score's order) */
const steps = (quest, list) => list.split(' ').map((s) => {
  const [, id, talk, far, n, more] = /^(\w+)(\*?)~(\d+)(?:\^(\d+))?(?:\+(\d|c))?$/.exec(s);
  return row(`${quest}:${id}`, 'quest step', step(+far, !!talk) * +(n || 1) + (more === 'c' ? RATES.compound : +(more || 0) * RATES.simple));
});
const rooms = (dungeon, list) => list.split(' ').map((r) => { const R = parseRoom(r); return row(`${dungeon}:${R.id}`, 'room', room(R), r); });
/** the rooms the dungeon's flip changes, walked and solved once more in their new state (dungeons.md §5A) */
const again = (dungeon, list) => list.split(' ').map((r) => row(`${dungeon}:${r}:again`, 'room again', RATES.room + RATES.simple));
const boss = (dungeon) => [row(dungeon + ':boss', 'boss', CLOSERS.includes(dungeon) ? RATES.closer : RATES.boss)];
const scene = (id, seconds) => [row(id, 'scene', (seconds * RATES.scene) / 60)];
const before = (id, minutes) => [row(id, 'set piece', minutes)];
const story = (id, minutes) => [row(id, 'side story', minutes)];
const activity = (id) => [row(id, 'activity', RATES.activity)];
const waves = (id, n) => [row(id, 'waves', n * RATES.wave)];
/** the finds of a land by kind: { chests: 10 } → `duskwick/chests` */
const finds = (land, by) => Object.entries(by).map(([k, n]) => row(`${land}/${k}`, 'finds', n * (k === 'vistas' ? RATES.vista : RATES.find), `${n}`));
/** what a tool opens on home (atlas-home.md §7), a row for each by the last word of its flag (`gate:home:tern-stack`): a beat and a find. PRIZE_HAS_ROW:
 *  those whose prize is an acorn or a vista, which is a find with a row of its own, so that here only the beat is left */
const PRIZE_HAS_ROW = ['tern-stack', 'old-stump', 'storm-cave', 'cap-ledge', 'dig-windmill', 'stardoor-peaks', 'ivy-tree', 'sky-nook'];
const toolFinds = (land, ids) => ids.map((id) => id.split(':').pop()).map((k) => row(`${land}/toolFinds:${k}`, 'tool find', RATES.simple + (PRIZE_HAS_ROW.includes(k) ? 0 : RATES.find)));
/** `n` simple beats of a place that is no dungeon, a Hollow's second stage, or a land's finds that a tool, a tide or a riddle opens (its atlas table's
 *  Gate: to use a tool on one is a beat, dungeons.md §5A.2) */
const beats = (id, n = 1) => [row(id, 'beats', n * RATES.simple)];
const stage2 = (...hollows) => hollows.flatMap((h) => beats(h + ':stage2'));
/** a Guardian Dream: one arena and its fight */
const dreams = (...names) => names.map((d) => row('dream_' + d, 'dream', RATES.room + RATES.boss));
const rematch = (dungeon) => [row('rematch:' + dungeon, 'rematch', CLOSERS.includes(dungeon) ? RATES.closer : RATES.boss)];
const look = (id) => [row(id, 'find', RATES.find)];
/** what the bible times itself */
const timed = (id, minutes) => [row(id, 'timed', minutes)];

/** what is built → the milestone that built it (M00: the game before the roadmap) and where its minutes go: an act (its main path), a bucket, or null for
 *  what another row holds already (a side story's own cave). An id covers its parts: `under_roots` its rooms and boss, a quest its steps.
 *  Act I is the home island as it shipped, finds and errands and all: CANON §11 has it at the three hours the game had, and §11's
 *  exploration has only what later tools open on home */
export const BUILT_IN = {
  'mq-act1': ['M00', 'I'], 'errand-clover': ['M00', 'I'], 'errand-ribbit': ['M00', 'I'], 'home:woods': ['M00', 'I'], 'home:peaks': ['M00', 'I'], 'home:shores': ['M00', 'I'],
  'rematch:woods': ['M00', 'I'], 'rematch:peaks': ['M00', 'I'], 'rematch:shores': ['M00', 'I'], 'rematch:under_roots': ['M08', 'post'],
  'home/chests': ['M00', 'I'], 'home/keepsakes': ['M00', 'I'], 'home/regions': ['M00', 'I'], 'cloudbell/regions': ['M00', 'exploration'],
  'handover-woods': ['M01', 'I'], 'handover-peaks': ['M01', 'I'], 'handover-shores': ['M01', 'I'], 'home/reasons': ['M01', 'I'], 'home/thorns': ['M02', 'I'], 'home/instalments': ['M02', 'I'],
  'act-sledding': ['M07', 'activities'], under_roots: ['M08', 'Interlude'],
  'mq-act1:dusk': ['M09', 'I'], 'i6-wenna-wakes': ['M09', 'I'], 'mq-ch7': ['M09', 'Interlude'],
  'ch7-nook': ['M09', 'Interlude'], 'ch7-lantern': ['M09', 'Interlude'], 'ch7-wenna-bottom': ['M09', 'Interlude'], 'ch7-keepsakes': ['M09', 'Interlude'], 'ch7-jetty': ['M09', 'Interlude'],
  'ss-07': ['M10', 'side'], puddles_grotto: null,   // (his cave is in the story's 20 minutes)
  hollow_home_1: ['M10', 'optional'], hollow_home_2: ['M10', 'optional'], 'home/hollows': ['M10', 'exploration'], 'home/vistas': ['M10', 'activities'],
  'duskwick/regions': ['M11', 'exploration'], 'duskwick/chests': ['M11', 'exploration'], 'duskwick/keepsakes': ['M11', 'hunting'], 'duskwick/acorns': ['M11', 'hunting'], 'duskwick/bottles': ['M11', 'hunting'], 'duskwick/logs': ['M11', 'hunting'],
  'duskwick/vistas': ['M11', 'activities'], 'ch8-thief': ['M12', 'II'], 'mq-ch8': ['M12', 'II'], 'ch8-granny': ['M12', 'II'],
};

/** what the steps still to come add: { milestone: [[step, where, ...rows]] }, from the bible's tables. rooms: dungeons.md's maps by the rules of
 *  dungeonRooms, the compound rooms §5A.2's, two waves a room from Act III (R14); steps, set pieces, scenes: the step files and story.md; stories:
 *  side-content.md#index, whole at the step that begins them; memories: lore.md#memory-hours; finds: the atlas files' counts, without what the main
 *  path picks up and the Lamp Log that each Deep Hollow takes in; a region is its card and its landmark (Moonmere has home's five; its twelve
 *  moon-lanterns are ss-47's). An id with a `+` adds to a list that is there already. The steps that add no play are in NO_ROW */
export const PLANNED_HOURS = {
  M12: [
    ['S-091b', 'II', before('mq-ch8:lampround', 20)],
    ['S-093', 'exploration', finds('duskwick', { hollows: 2 })],
    ['S-093', 'optional', rooms('hollow_duskwick_1', 'r1:1w'), rooms('hollow_duskwick_2', 'r1:2')],
    ['S-093b', 'optional', rooms('hollow_duskwick_1', 'r2:2c r3'), stage2('hollow_duskwick_2', 'hollow_home_1', 'hollow_home_2')],
  ],
  M13: [
    ['S-096', 'exploration', finds('pinewhistle', { regions: 4 })],
    ['S-099b', 'II', steps('mq-pinewhistle', 'arrive~270 people*~60 wheel~160+1')],
    ['S-101a', 'exploration', finds('pinewhistle', { chests: 14 })], ['S-101a', 'activities', finds('pinewhistle', { vistas: 3 })],
    ['S-101a', 'hunting', finds('pinewhistle', { keepsakes: 4, acorns: 10, bottles: 1, logs: 1 })], ['S-101b', 'exploration', finds('pinewhistle', { hollows: 3 }), beats('pinewhistle/gates', 9)],
    ['S-102b', 'exploration', toolFinds('home', 'blossom-run tern-stack old-stump'.split(' '))],
    ['S-103', 'II', rooms('whistlehollow', 'r1 r2:2 r3:w r4:1w r5:2c r6')], ['S-104', 'II', rooms('whistlehollow', 'r7:1 r8:w r9:1c r10:3c r11:1cw r12')],
    ['S-104b', 'II', rooms('whistlehollow', 'r13:1c r14:2cw r15:2c'), again('whistlehollow', 'r10 r9')], ['S-105', 'II', boss('whistlehollow')], ['S-105', 'post', rematch('whistlehollow')],
    ['S-106a', 'II', steps('mq-pinewhistle', 'score~60+1 door~210+c'), look('pinewhistle:mote-trace')], ['S-106c', 'II', before('mq-pinewhistle:crossing', 20)],
    ['S-106b', 'II', scene('kindle-pinewhistle', 30), steps('beacon-1', 'wick*~80'), scene('beacon1-log', 40)],
    ['S-107', 'optional', rooms('hollow_pinewhistle_1', 'r1:1'), rooms('hollow_pinewhistle_2', 'r1:1'), rooms('hollow_pinewhistle_3', 'r1:3')],
    ['S-107b', 'optional', rooms('hollow_pinewhistle_2', 'r2:c r3'), stage2('hollow_pinewhistle_1', 'hollow_pinewhistle_3')],
  ],
  M14: [
    ['S-110a', 'side', story('ss-19', 20)], ['S-110b', 'side', story('ss-20', 20)], ['S-111', 'side', story('ss-21', 15), story('ss-22', 20)],
    ['S-112', 'activities', activity('act-dash')], ['S-113', 'side', story('ss-49', 35)], ['S-114', 'side', story('ss-01', 25)], ['S-115', 'side', story('ss-02', 25)],
  ],
  M15: [
    ['S-117', 'exploration', finds('archwater', { regions: 4 })],
    ['S-120b', 'II', steps('mq-archwater', 'arrive~270 rafferty*~60 pearls~200^3+1 door~95')],
    ['S-122b', 'exploration', toolFinds('home', 'storm-cave tide-cache-1 tide-cache-2'.split(' '))],
    ['S-123', 'exploration', finds('archwater', { chests: 12, hollows: 3 }), beats('archwater/gates', 11)], ['S-123', 'activities', finds('archwater', { vistas: 3 })],
    ['S-123', 'hunting', finds('archwater', { keepsakes: 4, acorns: 9, bottles: 1, logs: 1 })],
    ['S-124', 'II', rooms('undertow', 'r1 r2:1 r3:2cw r4:w r5:1 r6:w r7:1')], ['S-125', 'II', rooms('undertow', 'r8 r9:2w r10:1c r11:1c r12:1w r13:1cw r14')],
    ['S-125b', 'II', rooms('undertow', 'r15:3c r16:2cw'), again('undertow', 'r10 r7')], ['S-126', 'II', boss('undertow')], ['S-126', 'post', rematch('undertow')],
    ['S-127a', 'II', waves('archwater:kelp-maze', 1), look('archwater:mote-trace')], ['S-127c', 'II', before('mq-archwater:raft', 20)],
    ['S-127b', 'II', scene('kindle-archwater', 30)], ['S-128', 'II', scene('iim-mote-named', 80)],
    ['S-129', 'optional', rooms('hollow_archwater_1', 'r1:1'), rooms('hollow_archwater_2', 'r1:c'), rooms('hollow_archwater_3', 'r1:2')],
    ['S-129b', 'optional', rooms('hollow_archwater_2', 'r2:2c r3'), stage2('hollow_archwater_1', 'hollow_archwater_3')],
  ],
  M16: [
    ['S-131a', 'side', story('ss-23', 20)], ['S-131b', 'side', story('ss-24', 20)], ['S-132', 'side', story('ss-25', 15), story('ss-26', 20)],
    ['S-133a', 'activities', activity('act-juggling'), activity('act-lagoon-lights')], ['S-134', 'side', story('ss-03', 25)], ['S-135', 'side', story('ss-05', 35)],
    ['S-136', 'side', story('ss-06', 15)], ['S-136', 'activities', activity('act-regatta')],
  ],
  M17: [
    ['S-138', 'exploration', finds('threemills', { regions: 4 })],
    ['S-141', 'II', steps('mq-threemills', 'arrive~270 people*~120 key_sluice~210^2+c hoist~90+1')],
    ['S-143b', 'exploration', toolFinds('home', 'stairfoot-route cap-ledge gulls-nest'.split(' '))],
    ['S-144', 'exploration', finds('threemills', { chests: 14, hollows: 3 }), beats('threemills/gates', 11)], ['S-144', 'activities', finds('threemills', { vistas: 3 })],
    ['S-144', 'hunting', finds('threemills', { keepsakes: 4, acorns: 10, bottles: 1, logs: 1 })],
    ['S-145', 'II', rooms('granary', 'r1 r2:1 r3:1 r4:w r5:1c r6:2cw')], ['S-146', 'II', rooms('granary', 'r7:1 r8:2c r9:1cw r10 r11:1w r12')],
    ['S-146b', 'II', rooms('granary', 'r13:2c r14:3cw r15:2cw'), again('granary', 'r8 r6')], ['S-147', 'II', boss('granary')], ['S-147', 'post', rematch('granary')],
    ['S-148a', 'II', waves('threemills:vole-den', 3), look('threemills:mote-trace')], ['S-148c', 'II', before('mq-threemills:honks', 20)],
    ['S-148b', 'II', scene('kindle-threemills', 30), steps('beacon-3', 'wick*~80'), scene('beacon3-wick', 20)],
    ['S-149', 'optional', rooms('hollow_threemills_1', 'r1:1'), rooms('hollow_threemills_2', 'r1:1'), rooms('hollow_threemills_3', 'r1:1')],
    ['S-149b', 'optional', rooms('hollow_threemills_2', 'r2:c r3'), stage2('hollow_threemills_1', 'hollow_threemills_3')],
  ],
  M18: [
    ['S-152a', 'side', story('ss-27', 20)], ['S-152b', 'side', story('ss-28', 20)], ['S-153a', 'side', story('ss-29', 15)], ['S-153b', 'side', story('ss-30', 15)],
    ['S-154', 'activities', activity('act-harvest-cut')], ['S-155', 'side', story('ss-04', 25)], ['S-156', 'side', story('ss-08', 20)], ['S-158b', 'activities', activity('act-spore-rally')],
  ],
  M19: [
    ['S-161a', 'hunting', finds('home', { acorns: 12 })],
    ['S-162b', 'II', rooms('tower', 'r1:1 r2:w r3:2c r4:1w r5:2 r6:w')], ['S-163', 'II', rooms('tower', 'r7:3c r8:2cw r9:3c r10'), look('tower:mote-trace')],
    ['S-163b', 'II', rooms('tower', 'r11:2cw r12:3cw r13:4c'), again('tower', 'r8 r7')], ['S-164', 'II', boss('tower')], ['S-164', 'post', rematch('tower')],
    ['S-165a', 'II', steps('mq-ch12', 'enter~270'), scene('ch12-firstlight', 90), scene('ch12-ladder', 8)], ['S-165b', 'II', scene('ch12-sneeze', 35)],
  ],
  M20: [
    ['S-167a', 'side', story('ss-16', 15)], ['S-167b', 'side', story('ss-15', 20)], ['S-168a', 'side', story('ss-17', 20)], ['S-168b', 'side', story('ss-18', 25)],
    ['S-169', 'hunting', finds('home', { logs: 4 })], ['S-171', 'side', story('ss-14', 20)], ['S-172', 'side', story('ss-13', 30)],
  ],
  M21: [
    ['S-175', 'exploration', finds('rootdeep', { regions: 4 })],
    ['S-180', 'exploration', finds('rootdeep', { chests: 12, hollows: 3 }), beats('rootdeep/gates', 6)], ['S-180', 'activities', finds('rootdeep', { vistas: 2 })],
    ['S-180', 'hunting', finds('rootdeep', { keepsakes: 4, acorns: 9, logs: 2 })], ['S-181b', 'exploration', toolFinds('home', 'dig-windmill dig-glade dig-peaks dig-dune dig-bench'.split(' '))],
    ['S-183', 'III', rooms('rootdeep_heart', 'r1 r2:2ww r3:2c r4:ww r5:1ww r6:ww r7:2ww')], ['S-184', 'III', rooms('rootdeep_heart', 'r8:1 r9:2ww r10:2cww r11:2c r12:1ww r13:1cww r14')],
    ['S-184b', 'III', rooms('rootdeep_heart', 'r15:3c r16:3c'), again('rootdeep_heart', 'r11 r10')], ['S-185', 'III', boss('rootdeep_heart')], ['S-185', 'post', rematch('rootdeep_heart')],
    ['S-186', 'optional', rooms('hollow_rootdeep_1', 'r1:1w'), rooms('hollow_rootdeep_2', 'r1:1w'), rooms('hollow_rootdeep_3', 'r1:1')],
    ['S-186b', 'optional', rooms('hollow_rootdeep_2', 'r2:2c r3'), stage2('hollow_rootdeep_1', 'hollow_rootdeep_3')],
  ],
  M22: [
    ['S-190a', 'III', timed('memory:1', 5.7)], ['S-190b', 'III', timed('memory:2-3', 11.3)], ['S-190b', 'hunting', finds('remembered', { acorns: 4 })], ['S-190c', 'III', timed('memory:vignette-1', 4)],
    ['S-191a', 'III', steps('mq-ch13', 'digby*~105 windmill~10+1 follow~60 gran*~10 heart~190')], ['S-191b', 'III', steps('mq-ch13', 'knots~20 roots~10'), scene('ch13-roots', 50)],
    ['S-192', 'side', story('ss-31', 20), story('ss-32', 15)], ['S-193', 'side', story('ss-33', 15)],
    ['S-194', 'optional', rooms('undercap', 'r1 r2:1 r3:2w r4:1 r5:1 r6:2 r7:1w r8')], ['S-195', 'side', story('ss-11', 20)],
  ],
  M23: [
    ['S-200', 'exploration', finds('glassway', { regions: 4 })],
    ['S-203', 'III', steps('mq-ch14', 'nell*~135 sail~20 post*~120 bottle~40 bazaar*~35 buoys*~35'), scene('ch14-reef', 8)], ['S-203b', 'III', before('mq-ch14:fog', 18)],
    ['S-205', 'exploration', finds('glassway', { chests: 12, hollows: 2 }), beats('glassway/gates', 8)], ['S-205', 'activities', finds('glassway', { vistas: 3 })],
    ['S-205', 'hunting', finds('glassway', { keepsakes: 4, acorns: 8, bottles: 3, logs: 2 })],
  ],
  M24: [
    ['S-206', 'activities', activity('act-fishing')], ['S-207', 'activities', timed('act-fishing:species', RATES.fishing)], ['S-208', 'exploration', toolFinds('home', 'stardoor-woods stardoor-peaks stardoor-shores stardoor-meadow'.split(' '))],
    ['S-209', 'III', rooms('sunken_bell', 'r1:1 r2:3 r3:1ww r4:1 r5:ww r6:3cww')], ['S-210', 'III', rooms('sunken_bell', 'r7:1c r8:2c r9:ww r10:1cww r11')],
    ['S-210b', 'III', rooms('sunken_bell', 'r12:2c r13:2cww r14:3cww'), again('sunken_bell', 'r7 r8')], ['S-211', 'III', boss('sunken_bell')], ['S-211', 'post', rematch('sunken_bell')],
    ['S-212a', 'III', scene('stone-set', 75), steps('mq-remember', 'm456~250 m789~250 m101112~250')], ['S-212b', 'III', timed('memory:4-6', 17)], ['S-212e', 'III', timed('memory:vignette-2', 4)],
    ['S-212c', 'III', steps('mq-bell', 'people*~30+1 key~250+1 low_tide~400+1 place~205'), scene('stone-give-bell', 25)], ['S-212d', 'III', look('home:mote-note'), scene('stone2-mote', 40)],
  ],
  M25: [
    ['S-214a', 'optional', rooms('merry_mabel', 'r1 r2:1 r3:1 r4:1 r5:w r6 r7:2w r8 r9:w')], ['S-214b', 'optional', boss('merry_mabel')], ['S-214b', 'post', rematch('merry_mabel')],
    ['S-215', 'side', story('ss-34', 25), story('ss-35', 20)], ['S-216a', 'side', story('ss-36', 15)], ['S-216a', 'activities', activity('act-bell-duel')], ['S-216b', 'side', story('ss-37', 20)],
    ['S-217', 'side', story('ss-09', 25)], ['S-218a', 'exploration', finds('moonmere', { regions: 5 })], ['S-218a', 'hunting', finds('moonmere', { bottles: 1 })], ['S-219', 'side', story('ss-47', 20)],
    ['S-220', 'optional', rooms('hollow_glassway_1', 'r1:2'), rooms('hollow_glassway_2', 'r1:1')], ['S-220b', 'optional', rooms('hollow_glassway_2', 'r2:2c r3'), stage2('hollow_glassway_1')],
  ],
  M26: [
    ['S-222', 'exploration', finds('kettle', { regions: 4 })], ['S-227b', 'exploration', toolFinds('home', ['bell-hollow'])],
    ['S-228', 'exploration', finds('kettle', { chests: 12, hollows: 2 }), beats('kettle/gates', 6)], ['S-228', 'activities', finds('kettle', { vistas: 3 })], ['S-228', 'hunting', finds('kettle', { keepsakes: 4, acorns: 9, bottles: 1, logs: 2 })],
    ['S-229', 'III', rooms('kettle_belly', 'r1 r2:1ww r3:1 r4:1ww r5 r6:2ww r7:2cww')], ['S-230', 'III', rooms('kettle_belly', 'r8:2cww r9:ww r10:1cww r11:1cww r12:1ww r13')],
    ['S-230b', 'III', rooms('kettle_belly', 'r14:2c r15:2cww r16:3cww'), again('kettle_belly', 'r8 r7')], ['S-231', 'III', boss('kettle_belly')], ['S-231', 'post', rematch('kettle_belly')],
    ['S-232a', 'III', steps('mq-kettle', 'forgefall*~150 terraces*~200 ashbeach~135+1 place~205'), scene('stone-give-kettle', 25)], ['S-232b', 'III', timed('memory:7-9', 17), timed('memory:vignette-3', 4)],
    ['S-232c', 'III', before('mq-kettle:forges', 15), before('mq-kettle:baths', 4), scene('kettle-boil', 16), scene('kettle-forges', 12)],
    ['S-233a', 'side', story('ss-38', 20)], ['S-233b', 'exploration', toolFinds('home', 'thornglass-woods thornglass-meadow'.split(' '))],
    ['S-234', 'optional', rooms('hollow_kettle_1', 'r1:2w'), rooms('hollow_kettle_2', 'r1:1w')], ['S-234b', 'optional', rooms('hollow_kettle_2', 'r2:2c r3'), stage2('hollow_kettle_1')],
  ],
  M27: [
    ['S-236a', 'side', story('ss-39', 15)], ['S-236b', 'side', story('ss-40', 20)], ['S-237a', 'side', story('ss-41', 15)], ['S-237a', 'activities', activity('act-sling-gallery')],
    ['S-237b', 'activities', activity('act-steam-hop')], ['S-238', 'optional', rooms('snowglobe', 'r1 r2:1 r3:1w r4:2 r5:1 r6:3w r7:1 r8:1w r9:w r10')],
    ['S-239a', 'optional', boss('snowglobe')], ['S-239a', 'post', rematch('snowglobe')], ['S-239b', 'side', story('ss-12', 15)], ['S-240', 'side', story('ss-10', 35)],
  ],
  M28: [
    ['S-243', 'exploration', finds('saltglass', { regions: 4 })], ['S-248b', 'exploration', toolFinds('home', 'ivy-tree ivy-windmill ivy-lighthouse'.split(' '))], ['S-248b', 'activities', finds('home', { 'vistas+v4': 1 })],
    ['S-249a', 'exploration', finds('saltglass', { chests: 16, hollows: 3 })], ['S-249a', 'activities', finds('saltglass', { vistas: 3 })],
    ['S-249a', 'hunting', finds('saltglass', { keepsakes: 4, acorns: 11, bottles: 1, logs: 5 })],
    ['S-249b', 'exploration', beats('saltglass/gates', 8)],
    ['S-250', 'III', rooms('buried_academy', 'r1 r2:1 r3:2 r4:ww r5:1cww r6:3c r7:1ww')], ['S-251', 'III', rooms('buried_academy', 'r8:2 r9:1cww r10:1ww r11:1ww r12:1ww r13:1cww r14')],
    ['S-251b', 'III', rooms('buried_academy', 'r15:4cww r16:3cww'), again('buried_academy', 'r5 r6')], ['S-253', 'III', boss('buried_academy')], ['S-253', 'post', rematch('buried_academy')],
    ['S-254', 'III', steps('mq-saltglass', 'camp*~60 dunes~260+1 enrol~45 place~205'), scene('stone-give-saltglass', 25), scene('sg-hatch', 6), scene('sg-enrol', 12)],
    ['S-254b', 'III', timed('memory:10-12', 17)], ['S-254c', 'III', before('mq-saltglass:lampwalk', 18), scene('sg-lampwalk', 14)], ['S-254d', 'III', timed('memory:vignette-4', 4)],
    ['S-255', 'optional', rooms('hollow_saltglass_1', 'r1:1'), rooms('hollow_saltglass_2', 'r1:1'), rooms('hollow_saltglass_3', 'r1:2')],
    ['S-255b', 'optional', rooms('hollow_saltglass_3', 'r2:3c r3'), stage2('hollow_saltglass_1', 'hollow_saltglass_2')],
  ],
  M29: [['S-258a', 'side', story('ss-42', 20)], ['S-258b', 'side', story('ss-43', 20)], ['S-259', 'side', story('ss-44', 15)]],
  M30: [
    ['S-262', 'exploration', finds('driftholm', { regions: 4 })], ['S-264', 'III', scene('ch18-arrive', 30)],
    ['S-267a', 'exploration', finds('driftholm', { chests: 8, hollows: 1 }), beats('driftholm/gates', 2)], ['S-267a', 'activities', finds('driftholm', { vistas: 2 })], ['S-267a', 'hunting', finds('driftholm', { keepsakes: 4, acorns: 6 })],
    ['S-267a', 'optional', rooms('hollow_driftholm_1', 'r1:1'), stage2('hollow_driftholm_1')], ['S-267b', 'side', story('ss-45', 15), story('ss-46', 20)],
    ['S-268', 'exploration', toolFinds('home', ['sky-nook'])],
    ['S-269', 'III', rooms('spiral_stair', 'r1 r2:1 r3:1ww r4:1ww r5:1cww')], ['S-270', 'III', rooms('spiral_stair', 'r6:2c r7:1cww r8:1cww r9:1ww r10')],
    ['S-270b', 'III', rooms('spiral_stair', 'r11:1c r12:2c r13:2c'), again('spiral_stair', 'r7 r6')], ['S-271', 'III', boss('spiral_stair')],
    ['S-272', 'III', steps('mq-ch18', 'needle~110+1 climb~100 tally~135 spiral~105 arch~30'), scene('ch18-arch', 70)],
  ],
  M31: [
    ['S-274', 'exploration', finds('starmeadow', { regions: 4 })],
    ['S-278a', 'exploration', finds('starmeadow', { chests: 10 }), beats('starmeadow/gates', 5)], ['S-278a', 'activities', finds('starmeadow', { vistas: 2 })], ['S-278a', 'hunting', finds('starmeadow', { keepsakes: 4, acorns: 6 })],
    ['S-278b', 'IV', steps('mq-ch19', 'arrive~30 crossing~680+1 brightwell*~30 ladder_foot~455'), scene('ch19-brightwell', 85)],
  ],
  M32: [
    ['S-280', 'IV', rooms('ladder', 'F1:5 F2:1w F3:1w F4:1w F5:1w F6:2'), scene('free-isles', 48)], ['S-281', 'IV', rooms('ladder', 'F7:2w F8:2 F9:2w F10:1 F11:4w')],
    ['S-282', 'IV', rooms('ladder', 'F12:5w F13:4w F14:3w F15:2w F16')], ['S-283', 'IV', scene('ch21-crown', 45)],
    ['S-284', 'IV', steps('mq-ch21', 'stray_lights~40'), boss('crown')], ['S-285', 'IV', steps('mq-ch21', 'sneeze~20'), scene('ch21-sneeze', 30)],
    ['S-286a', 'IV', steps('mq-ch21', 'given_light~20'), scene('ch21-given', 180)], ['S-286b', 'IV', scene('ch21-epilogue', 40)],
  ],
  M33: [
    ['S-289', 'post', steps('mq-ch22', 'shellby*~20 night~20'), scene('ch22-night', 150)], ['S-290', 'post', steps('mq-ch22', 'letter~20 lighthouse~120')],
    ['S-291a', 'side', story('ss-48', 20), story('ss-53', 10)], ['S-292', 'post', dreams('grumble')], ['S-293', 'post', dreams('pinch', 'frostbun', 'rollo')],
    ['S-294', 'post', dreams('mossmantle', 'gloop', 'honksworth')], ['S-295', 'post', dreams('wickwork', 'lumbra', 'fumarole')], ['S-295', 'side', story('ss-51', 15)],
  ],
  M34: [
    ['S-297', 'post', rooms('hundred_lamps', 'F1:1w F2:3w F3:3w F4:1w F5:5w')], ['S-298', 'post', rooms('hundred_lamps', 'F6:3w F7:3w F8:3w F9:4w')],
    ['S-299', 'post', rooms('hundred_lamps', 'F10'), boss('hundred_lamps')], ['S-299', 'side', story('ss-50', 15)],
    ['S-301a', 'post', beats('margins:corrections', 12)], ['S-301b', 'side', story('ss-52', 20)],
  ],
};

/** the steps from M09 on that have no row above: they add no play of their own (engine, looks, people, tests, close-outs, shops), or they are built. A step
 *  that leaves PLANNED_HOURS comes here; tests/hours.test.js wants every step of INDEX.md in one of the two, so a new or split step is modelled */
export const NO_ROW = `
  S-064 S-065 S-066 S-067 S-068a S-068b S-069 S-070 S-071 S-072 S-073 S-074 S-075a S-075b S-076 S-077 S-078 S-078b S-079 S-080 S-081 S-082a S-082b S-083 S-084a S-084b S-085 S-086a S-086b S-087 S-088 S-089
  S-090 S-090b S-091 S-092 S-094 S-095a S-095b S-097a S-097b S-098 S-099a S-100 S-102a S-108 S-109 S-116 S-118a S-118b S-119 S-120a S-121 S-122a S-127d S-130 S-133b
  S-137 S-139a S-139b S-140 S-142 S-143a S-150 S-151 S-157a S-157b S-159 S-160 S-161b S-161c S-162a S-166 S-170 S-173 S-174 S-176 S-177 S-178 S-179
  S-181a S-182 S-187 S-188 S-189 S-196 S-197 S-198 S-199 S-201a S-201b S-202 S-204 S-205b S-213 S-218b S-221 S-223a S-223b S-224 S-225 S-226 S-227a
  S-235 S-241 S-242 S-244 S-245 S-246 S-247 S-248a S-252 S-256 S-257 S-260 S-261 S-263 S-265 S-266 S-273 S-275a S-275b S-276 S-277a S-277b S-279 S-287
  S-288a S-288b S-291b S-296 S-300 S-302a S-302b S-302c S-303 S-304 S-305 S-306 S-307 S-308 S-309 S-310 S-311
`.trim().split(/\s+/);

// ---------------------------------------------------------------- the model
/** the rows of PLANNED_HOURS or BY_HAND: { step, milestone, where, id, kind, minutes, note } */
const listed = (table) => Object.entries(table).flatMap(([milestone, L]) => L.flatMap(([id, where, ...rows]) => rows.flat().map((r) => ({ ...r, step: id, milestone, where }))));
/** the way to the steps of built quests and what is to be worked out there, in the notation of steps(): the data does not say it. A quest's list moves
 *  here from PLANNED_HOURS; a step that is in none counts as 120 m and nothing to work out. Act I's `seeds` is six walks, to each of the three
 *  corners and back with its Starseed */
const WAYS = { 'mq-act1': 'talk*~10 seeds~125^6 bloom~10 dusk~110', 'mq-ch7': 'nook~20 nell*~60 jetty~130', 'mq-ch8': 'arrive~40 meet*~80 door~260 stair~60 report*~270', 'errand-clover': 'return*~60', 'errand-ribbit': 'return*~60' };
const WAY = new Map(Object.entries(WAYS).flatMap(([q, list]) => steps(q, list)).map((r) => [r.id, r]));
/** what is built and no table of the game can say, as in PLANNED_HOURS: a land's gates, the memories' minutes */
const BY_HAND = { M11: [['S-086a', 'exploration', beats('duskwick/gates', 9)]] };   // (its nine: two dark mouths, a tide stone, a hookbloom, a leap, two of soft earth, a thicket, a star door)
const inDungeon = (st) => !!st.target && ['dungeon', 'hollow'].includes(REALMS[st.target.realm]?.kind);   // (the dungeon's rooms have its minutes)
/** a quest's rows, from its data */
export function questRows(q) {
  if (q.kind === 'side') { if (!(q.minutes > 0)) throw new Error(`hours: side story ${q.id} has no minutes (side-content.md#index)`); return story(q.id, q.minutes); }
  if (q.kind === 'activity') return activity(q.id);
  return (q.steps || []).flatMap((st) => {
    const id = `${q.id}:${st.id}`, n = st.parallel ? [st.done].flat().length : 1, E = ERRANDS.find((e) => 'errand-' + e.id === q.id);
    return [...(st.before || []).map((b) => row(`${q.id}:${b.id}`, 'set piece', b.minutes)),
      ...(inDungeon(st) ? [] : E && st.id !== 'return' ? [row(id, 'finds', E.count * RATES.find, String(E.count))]   // (an errand's things are finds)
        : [WAY.get(id) ?? row(id, 'quest step', step(120, st.on === 'TALK_END') * n)])];
  });
}
/** a dungeon's rows, from its data: its rooms, the ones its flip changes once more, its boss */
export const dungeonRows = (d) => dungeonRooms(d).flatMap((r) => [row(`${d.id}:${r.id}`, 'room', room(r), `${r.beats || ''}${r.compound ? 'c' : ''}${'w'.repeat(r.waves)}`), ...(r.again ? again(d.id, r.id) : []), ...(r.boss ? boss(d.id) : [])]);
/** the lists of js/realms/stats.js that are finds: its key → the ids of it that count. A dungeon's chests are its rooms' pickups; the shipped bottle is a
 *  keepsake of home's; benches are for getting about */
const DEEP_LOGS = ['duskwick:10'];   // the Lamp Log a land's Deep Hollow takes in (dungeons.md §7; Duskwick's: S-093b): its reading nook's minutes have it
const GIVEN_LOGS = ['duskwick:1'];   // handed over in a scene of the story (S-091), which has its minutes: nobody looks for it
const LISTS = {
  chests: (ids) => ids.filter((id) => !DUNGEONS.some((d) => id.startsWith(d.id + ':')) && !id.startsWith('home:thorn')), thorns: null,
  keepsakes: (ids) => ids, acorns: (ids) => ids, hollows: (ids) => ids, vistas: (ids) => ids, regions: (ids) => ids, bottles: (ids) => ids.filter((id) => id !== 'home:12'), logs: (ids) => ids.filter((id) => !DEEP_LOGS.includes(id) && !GIVEN_LOGS.includes(id)),
};
const DUNGEONS = Object.entries(DUNGEON_DATA).filter(([id]) => !REALMS[id]?.debug).map(([, d]) => d);
/** what a land's finds are, from its STATS → rows */
const findRows = (land, L) => [...finds(land, Object.fromEntries(Object.entries(LISTS).map(([k, pick]) => [k, (pick ? pick(L[k] || []) : (L.chests || []).filter((id) => id.startsWith('home:thorn'))).length]).filter(([, n]) => n))), ...toolFinds(land, L.toolFinds || [])];

/** every row of what is built, from the game's own tables: { milestone, where, id, kind, minutes, note } */
function builtRows() {
  const rows = [
    ...QUESTS.filter((q) => !q.placeholder).flatMap(questRows),
    ...DUNGEONS.flatMap((d) => [...dungeonRows(d), ...(d.boss ? rematch(d.id) : [])]),
    ...Object.keys(BOSSES).flatMap((id) => [row('home:' + id, 'boss', RATES.boss), row('rematch:' + id, 'rematch', RATES.boss)]),
    ...SCENES.filter((d) => !/^ss\d\d-/.test(d.id)).map((d) => scene(d.id, sceneSeconds(d))[0]),   // (a side story's minutes have its scenes)
    row('home/reasons', 'finds', REASONS.length * RATES.find, String(REASONS.length)), row('home/instalments', 'talks', (INSTALMENTS.length + Object.keys(MEMORY_LINES[1]).length) * RATES.talk),
    ...Object.entries(STATS).flatMap(([land, L]) => findRows(land, L)),
  ];
  return [...listed(BY_HAND), ...rows.map((r) => {
    const at = BUILT_IN[r.id] !== undefined ? BUILT_IN[r.id] : BUILT_IN[r.id.split(':')[0]];
    if (at === undefined) throw new Error(`hours: ${r.id} is built, but BUILT_IN in tools/hours.mjs has not got it: move it there from PLANNED_HOURS, with its milestone and where its minutes go`);
    return at && { ...r, milestone: at[0], where: at[1] };
  }).filter(Boolean)];
}

/** the modelled minutes of the game as built, or with `planned` of the whole game → { buckets, acts, milestones, total, rows }. `change(row)`: a test's
 *  way to change or drop a planned row */
export function model({ planned = false, change = (r) => r } = {}) {
  const rows = [...builtRows(), ...(planned ? listed(PLANNED_HOURS).map(change).filter(Boolean) : [])], bucket = (r) => (ACTS.includes(r.where) ? 'main' : r.where);
  const sum = (keys, of) => Object.fromEntries(keys.map((k) => [k, rows.filter((r) => of(r) === k).reduce((n, r) => n + r.minutes, 0)]));
  return { buckets: sum(BUCKETS, bucket), acts: sum(ACTS, (r) => r.where), milestones: sum(MILESTONES, (r) => r.milestone), total: rows.reduce((n, r) => n + r.minutes, 0), rows };
}
export const MILESTONES = Array.from({ length: 36 }, (_, i) => 'M' + String(i).padStart(2, '0'));
/** docs/roadmap/hours.json: { base: the hours before M01, milestones: { M01: hours it adds }, total } of the whole game */
export function hoursJson() {
  const M = model({ planned: true }), h = (min) => Math.round((min / 60) * 100) / 100, { M00, ...rest } = M.milestones;
  return { base: h(M00), milestones: Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, h(v)])), total: h(M.total) };
}

// ---------------------------------------------------------------- the command line
const NAMES = { main: 'Main story', side: 'Side stories', optional: 'Optional dungeons and Hollows', exploration: 'Exploration', hunting: 'Collectible hunting', activities: 'Activities', post: 'Post-game' };
function print(argv) {
  const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null), h = (min) => (min / 60).toFixed(2).padStart(7) + ' h';
  if (argv.includes('--json')) return console.log(JSON.stringify(hoursJson(), null, 2));
  const act = flag('--act'), bucket = flag('--bucket'), M = model({ planned: argv.includes('--planned') || !!(act || bucket) });
  if ((act && !ACTS.includes(act)) || (bucket && !BUCKETS.includes(bucket))) { console.error(`usage: --act ${ACTS.join('|')}  --bucket ${BUCKETS.join('|')}`); process.exitCode = 2; return; }
  if (act || bucket) {
    const L = M.rows.filter((r) => (act ? r.where === act : bucket === 'main' ? ACTS.includes(r.where) : r.where === bucket)).sort((a, b) => b.minutes - a.minutes);
    for (const r of L) console.log(`${r.minutes.toFixed(1).padStart(6)} min  ${r.milestone}  ${(r.step || 'built').padEnd(7)} ${r.kind.padEnd(11)} ${r.id}${r.note ? `  (${r.note})` : ''}`);
    return console.log(h(L.reduce((n, r) => n + r.minutes, 0)));
  }
  console.log(argv.includes('--planned') ? 'The whole game, built and planned' : 'The game as built, hidden realms included');
  for (const b of BUCKETS) {
    console.log(NAMES[b].padEnd(32) + h(M.buckets[b]));
    if (b === 'main') for (const a of ACTS) console.log(`  ${a === 'Interlude' ? a : 'Act ' + a}`.padEnd(32) + h(M.acts[a]));
  }
  console.log('100 %'.padEnd(32) + h(M.total));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) print(process.argv.slice(2));
