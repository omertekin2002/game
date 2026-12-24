// Puddle's Grotto and side story 7 (S-077; docs/roadmap/bible/atlas-home.md#puddles-grotto, side-content.md#ss-07): the cave under the well, its map
// against the bible's, what the solver proves of it, the well's words by day and by night, the quest from the first Peek to the lily pad given
// back, Puddle's and his uncle's lines, the frog rig and the pieces. In the page: js/debug/tests/grotto.js. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Box3 } from 'three';
import { CFG } from '../js/data.js';
import { freshState, loadSave } from '../js/save.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import GROTTO from '../js/realms/interiors/puddles_grotto.js';
import { compile, replay, solve, CELL_BRIDGE, CELL_DEEP } from '../js/realms/dungeon-compile.js';
import { realmSave, standable } from '../js/realms/place.js';
import { HOME_PORTALS } from '../js/content/portals.js';
import { portalState } from '../js/portals.js';
import { wayTo } from '../js/realms/route.js';
import { PEEKED, DONE, QUEST, frogAway, peek } from '../js/content/grotto.js';
import { advance, hudObjective, quest, start, stepOf } from '../js/quests.js';
import { afterTalk, pick, talkLines } from '../js/dialogue.js';
import { count, give, item } from '../js/items.js';
import { NPC_LOOKS } from '../js/content/looks.js';
import { instRig, npcDef } from '../js/models.js';
import { matchFlag } from '../js/content/flags.js';
import { t } from '../js/text/index.js';
import { dungeonPrint } from './lib/world-print.js';
import PRINT from './fixtures/realm-prints/puddles_grotto.json';

// the prop modules load js/assets.js (js/core.js), which needs a window (as tests/nook.test.js does it)
const NAMES = ['window', 'location'];
let before = [], K, GROTTO_DRESS, GROTTO_PIECES, WATER;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  K = await import('../js/props-interior.js');
  ({ GROTTO_DRESS, GROTTO_PIECES } = await import('../js/props-grotto.js'));
  WATER = await import('../js/dungeon-water.js');
});
afterAll(() => { for (const [n, d] of before) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; });

const ROOT = join(import.meta.dir, '..'), C = compile(GROTTO), L4 = ['g1:l1', 'g1:l2', 'g2:l1', 'g2:l2'];
/** act1-bloomed at the end of chapter 7, the Lantern in his paws */
const after7 = (flags = {}) => {
  const S = loadSave(JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/saves/act1-bloomed.json'), 'utf8')), CFG.seed);
  Object.assign(S.flags, { bloomDusk: true, nellHome: true, wennaAwake: true, 'scene:i6-wenna-wakes': true, lanternGot: true, ch7: true, jettyOpen: true, 'inst:1': true, 'inst:2': true, 'inst:3': true }, flags);
  give(S, 'lantern'); S.quests['mq-ch7'] = 'done';
  return S;
};
const DAY = { realm: 'home', hour: 12 }, NIGHT = { realm: 'home', hour: 22 }, IN = { realm: 'puddles_grotto', hour: 12 };
/** one Talk as js/interact.js talkTo has it, and the TALK_END after it → [the lines, what moved] */
const talk = (S, npc, ctx = IN) => { const p = pick(npc, S, ctx), lines = talkLines(npc, S, ctx); afterTalk(p, S); return [lines, advance(S, { type: 'TALK_END' }, ctx)]; };

describe('the cave', () => {
  const R = REALMS.puddles_grotto, W = generateRealm('puddles_grotto');
  test('a home interior below the well, not hidden, its card, its frozen noon; the print is as frozen; nothing out of reach, no warning', () => {
    expect(R).toMatchObject({ name: "Puddle's Grotto", sub: 'Drip, drip, splash', kind: 'interior', size: 56, hidden: false, parent: 'home', arrive: 'entry', tod: 0.5, recipe: 'dungeon' });
    expect(R.debug).toBeUndefined();
    expect([W.size, W.unreachable, C.warnings]).toEqual([56, [], []]);
    expect(dungeonPrint(W)).toEqual(PRINT);
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect(standable(W, v.x, v.z)).toBe(true);
    expect(realmSave(R, W, 'entry', { x: -11, z: 11 })).toMatchObject({ realm: { id: 'puddles_grotto', spawn: 'entry' }, px: -11, pz: 11, own: true });   // (Continue: where he was, as in any house)
  });
  test('the map is the bible\'s three rooms, one tile further east, in the letters the dungeons have', () => {
    const md = readFileSync(join(ROOT, 'docs/roadmap/bible/atlas-home.md'), 'utf8'), block = /```\n(g1 Bucket Landing[\s\S]*?)```/.exec(md)[1].split('\n').slice(1, 9), cut = (a, b) => block.map((l) => l.slice(a, b).trimEnd()).filter(Boolean);
    const rooms = [[1, 0, cut(0, 21)], [0, 6, cut(21, 40)], [1, 14, cut(40)]], map = GROTTO.levels.L1.map, off = [];
    expect(rooms.map(([, , m]) => [m[0].length, m.length])).toEqual([[7, 6], [9, 8], [7, 6]]);
    // each letter's own: t unlit lanterns, S the hidden stones, _ water; D the curtain in g1 and an open arch elsewhere; P Puddle; c the lost pad in g2 and his box in g3
    const mine = (g, i, r) => ({ t: 'l', S: '=', _: '~', P: 'n', c: i === 1 ? 'i' : 'o', D: i === 0 ? 'g' : 'O' })[g] || g;
    rooms.forEach(([c0, r0, m], i) => m.forEach((row, r) => [...row].forEach((g, c) => { if (map[r0 + r][c0 + c] !== mine(g, i, r)) off.push([i, c, r, g, map[r0 + r][c0 + c]]); })));
    expect(off).toEqual([]);
  });
  test('with the Lantern the way up, the pad, Puddle and his box are reached, whatever he leaves undone; without it, nothing beyond the curtain', () => {
    const ok = solve(C), dark = solve(compile({ ...GROTTO, needsOnEntry: [], solution: null }));
    expect([ok.ok, ok.errors, ok.warnings.filter((w) => !/flags are assumed/.test(w)), solve(C, { idle: true }).errors]).toEqual([true, [], [], []]);
    expect(dark.errors).toEqual(['g2:i1 (1,11)', 'g3:n1 (4,16)', 'g3:o1 (4,18)'].map((x) => `puddles_grotto: ${x} unreachable; needs g1:g1 opened (lit:[g1:l1,g1:l2] or the lantern)`));
    // the stones wait for both lanterns of the pond: with one, nobody crosses
    const upTo = (...lit) => replay(C, [['kindle', 'g1:g1'], ...lit.map((l) => ['kindle', l]), ['goto', 'g2:i1']]).bad;
    expect([upTo('g2:l1'), upTo('g2:l2'), upTo('g2:l1', 'g2:l2')]).toEqual([2, 2, -1]);
  });
  test('two Dimlings over the pond\'s north half, and no enemy anywhere else', () => {
    expect(Object.fromEntries(Object.entries(C.waves).map(([r, w]) => [r, w.map((q) => [q.species, q.n, q.points.map((p) => W.cellKind(p.x, p.z))])]))).toEqual({ g2: [['dimling', 2, [CELL_DEEP, CELL_DEEP]]] });
    const z = C.rooms[1].centre.z;
    expect(C.waves.g2[0].points.every((p) => p.z < z)).toBe(true);
    expect([...W.regions.flatMap((r) => r.enemies), ...Object.values(C.ents).filter((e) => 'eMkKLB$&%cH+*'.includes(e.glyph))]).toEqual([]);   // (nor a chest or a petal: R6)
  });
  test('the pond is deep water, under the stones too, until they are up; who falls in comes out at the north door', () => {
    const e = C.ents['g2:stones'], at = (e2) => e2.tiles.map((tt) => W.cellKind((tt % C.tiles.w) * 2 + 1 - W.half, Math.floor(tt / C.tiles.w) * 2 + 1 - W.half));
    expect([e.water, e.tiles.length, new Set(at(e))]).toEqual([true, 6, new Set([CELL_DEEP])]);
    W.setBridge(e, true);
    expect(new Set(at(e))).toEqual(new Set([CELL_BRIDGE]));
    W.setBridge(e, false);
    expect(new Set(at(e))).toEqual(new Set([CELL_DEEP]));
    // drawn 0.3 m under each tile's own floor, and so are its rings: a dungeon may have water on two levels
    const two = [{ x: 0, z: 0, y: 0 }, { x: 10, z: 0, y: 6 }], ys = [...WATER.pondGeometry(two).attributes.position.array].filter((v, i) => i % 3 === 1).map((v) => +v.toFixed(3));
    expect(ys).toEqual([-0.3, -0.3, -0.3, -0.3, 5.7, 5.7, 5.7, 5.7]);
    expect([[0.4, -0.9], [9.2, 0.7], [-3, 0]].map(([x, z]) => +WATER.pondLevel(two, x, z).toFixed(3))).toEqual([-0.3, 5.7, -0.3]);
    const { back } = C.rooms[1];
    expect([W.roomAt(back.x, back.z), standable(W, back.x, back.z), back.z < e.z, back.facing]).toEqual([1, true, true, 0]);
  });
  test('Puddle, his stool and his box have a body Pip walks round, and he is never put down inside one', () => {
    expect(W.spots).toEqual([{ id: 'puddles_grotto:puddle', x: -11, z: 13, rot: Math.PI, lift: 0.4 }]);
    for (const id of ['g3:n1', 'g3:o1']) { const q = C.ents[id]; expect([W.walkable(q.x, q.z), standable(W, q.x, q.z), standable(W, q.x + 0.8, q.z)]).toEqual([true, false, true]); }
    expect(W.interact.filter((o) => o.kind === 'look').map((o) => [t(o.name), t(o.say)])).toEqual([["Puddle's treasure box", "Puddle's treasures: one shiny pebble, a beetle wing, and a very small spoon."]]);
  });
  test('the compiler says what is wrong with a thing, a bright room, a way out of the water', () => {
    const why = (more) => { try { compile({ ...GROTTO, solution: null, ...more }); return ''; } catch (e) { return e.message; } }, E = GROTTO.entities, rm = (i, o) => GROTTO.rooms.map((r, k) => (k === i ? { ...r, ...o } : r));
    expect(why({})).toBe('');
    expect(why({ entities: { ...E, 'g2:i1': {} } })).toContain('g2:i1 names no item');
    expect(why({ entities: { ...E, 'g3:n1': {} } })).toContain('g3:n1 names nobody');
    expect(why({ entities: { ...E, 'g3:o1': { name: 'x' } } })).toContain('g3:o1 needs a name and what it says');
    expect(why({ entities: { ...E, 'g2:l1': { near: true } } })).toContain('g2:l1 is no glowbud');
    expect(why({ rooms: rm(0, { bright: 'lit:[g1:l9]' }) })).toContain('room g1 bright names unknown lantern g1:l9');
    expect(why({ rooms: rm(0, { bright: 'clear' }) })).toContain('room g1 bright clear may only ask');
    expect(why({ rooms: rm(1, { back: [1, 9] }) })).toContain('room g2 back is not on floor');
    expect(why({ dress: { props: [{ piece: 'glowcaps', room: 'g1', at: [1, 8] }] } })).toContain('is not in room g1');
  });
});

describe('the well', () => {
  const well = HOME_PORTALS.find((p) => p.id === 'home:well');
  test('its words: as shipped until the Lantern; then Puddle points down, by night the pad is empty; once done he waves twice, at any hour', () => {
    for (const S of [freshState(CFG.seed), after7({ lanternGot: false })]) expect([peek(S, DAY), peek(S, NIGHT), frogAway(S, NIGHT)]).toEqual([null, null, false]);
    const S = after7();
    expect([peek(S, DAY), peek(S, NIGHT)].map((p) => [t(p.t), p.first])).toEqual([['Puddle waves. Then he points down, very seriously.', true], ['The lily pad is empty. A tiny light glows far below.', true]]);
    S.flags[PEEKED] = true;
    expect([peek(S, DAY).first, peek(S, NIGHT).first, frogAway(S, DAY), frogAway(S, NIGHT)]).toEqual([false, false, false, true]);
    S.flags[DONE] = true;
    for (const at of [DAY, NIGHT]) expect([t(peek(S, at).t), peek(S, at).waves, peek(S, at).first, frogAway(S, at)]).toEqual(['Puddle is sitting on his favourite lily pad, in the light. He waves twice.', 2, false, false]);
  });
  test('Enter · The well from the first Peek on, and down there the way up is the rope, back to the well', () => {
    const S = after7(), W = generateRealm('puddles_grotto');
    expect([well.verb, well.name, well.needs, portalState(well, S)]).toEqual(['Enter', 'The well', 'flag:ss07.peeked', 'hidden']);
    S.flags[PEEKED] = true;
    expect(portalState(well, S)).toBe('open');
    expect(W.portals.map((p) => [p.verb, p.name, p.to, portalState(p, S, IN)])).toEqual([['Climb', 'Bucket rope', { realm: 'home', spawn: 'well' }, 'open']]);
    expect(generateRealm('home', { seed: CFG.seed }).spawns.well).toBeDefined();
  });
});

describe('side story 7', () => {
  const lit = (S, n) => { S.flags['ss07.lamps'] = n; return advance(S, { type: 'PUZZLE' }, IN); };
  test('the quest is the step\'s table: its steps, texts, reward and Hoot\'s words', () => {
    const q = quest(QUEST);
    expect(q).toMatchObject({ n: 107, kind: 'side', realm: 'home', owner: 'puddle', start: 'flag:lanternGot', reward: ['gems:+30', 'take:lily_pad', 'set:ss07.done'], minutes: 20 });
    expect(q.steps.map((s) => [s.id, t(s.text, { n: 2 }), s.done])).toEqual([['peek', 'Peek into the well with the Lantern.', 'flag:ss07.peeked'], ['light', "Light Puddle's grotto (2/4).", 'flag:ss07.lamps>=4'], ['pad', "Find Puddle's lily pad.", 'item:lily_pad'], ['return', 'Give Puddle his lily pad.', 'flag:ss07.done']]);
    expect([t(q.journal + '.open'), t(q.journal + '.done')]).toEqual(['A frog lives in the well. The frog waves. I have written a short paper on the wave.', 'The well is lit. The frog croaked. My paper on the wave is now a paper on the croak.']);
    for (const k of ['ss07.peeked', 'ss07.lamps', 'ss07.done']) expect([k, !!matchFlag(k)]).toEqual([k, true]);
    expect(item('lily_pad')).toMatchObject({ kind: 'delivery', stack: 1 });
  });
  test('from the Peek to the croak: 30 gems once, the pad given, nothing left over; his uncle has heard, once', () => {
    const S = after7(), coins = S.coins;
    expect(start(freshState(CFG.seed), QUEST)).toBe(false);   // (no Lantern, no story)
    expect(start(S, QUEST)).toBe(true);
    S.flags[PEEKED] = true;
    expect(advance(S, { type: 'TALK_END' }, DAY).map((r) => r.step)).toEqual([1]);
    expect(talk(S, 'puddle')).toEqual([['(tiny voice) Oh! Hello. You waved back, once. ...Nobody waves back.', "(tiny voice) It's very dark down here. Uncle Ribbit says frogs don't mind the dark. Uncle Ribbit sleeps with a lamp."], []]);
    expect(talk(S, 'puddle')[0]).toHaveLength(1);
    expect([lit(S, 3), lit(S, 4).map((r) => r.step)]).toEqual([[], [2]]);
    give(S, 'lily_pad');
    expect(advance(S, { type: 'ITEM_GET' }, IN).map((r) => r.step)).toEqual([3]);
    expect(pick('puddle', S, IN).main.prompt).toEqual({ verb: 'Give', name: 'item.lily_pad.name' });
    const [lines, moved] = talk(S, 'puddle');
    expect(lines).toEqual(["(tiny voice) My lily pad! It's the best one. It's got a notch where I sit. ...Thank you, Pip. ...RIBBIT. Oh. That was loud."]);
    expect([moved.map((r) => r.step), S.coins - coins, count(S, 'lily_pad'), S.flags[DONE], stepOf(S, QUEST)]).toEqual([['done'], 30, 0, true, 'done']);
    expect(talk(S, 'puddle')).toEqual([['(tiny voice) Look, big friend. I can see my own feet.'], []]);
    expect([S.coins - coins, pick('puddle', S, IN).main.prompt]).toEqual([30, undefined]);
    // Mayor Ribbit: before whatever else he says in this part of the story, once
    const news = "My nephew croaked! A real croak! He gets it from me. Croak. ...Don't tell him it took me forty years.", said = [];
    for (let i = 0; i < 4; i++) said.push(...talk(S, 'ribbit', DAY)[0]);
    expect(said.filter((l) => l === news)).toHaveLength(1);
    expect(said.length).toBeGreaterThan(4);
  });
  test('the pad in hand before they have met, as the objective leads him: Puddle says hello first, once, and the Give is still a Give', () => {
    const S = after7(), P = (...k) => k.map((q) => t('side.ss07.puddle.' + q));
    start(S, QUEST); S.flags[PEEKED] = true; advance(S, { type: 'TALK_END' }, DAY);
    lit(S, 4); give(S, 'lily_pad'); advance(S, { type: 'ITEM_GET' }, IN);
    expect(pick('puddle', S, IN).main.prompt).toEqual({ verb: 'Give', name: 'item.lily_pad.name' });
    expect(talk(S, 'puddle').map((r, i) => (i ? r.map((q) => q.step) : r))).toEqual([P('1', '2', '3'), ['done']]);
    expect(talk(S, 'puddle')[0]).toEqual(P('4'));
  });
  test('the pad found before the last lantern: he asks for the light, does not take it yet, and the last lantern is enough', () => {
    const S = after7();
    start(S, QUEST); S.flags[PEEKED] = true; advance(S, { type: 'TALK_END' }, DAY);
    lit(S, 2); give(S, 'lily_pad');
    expect(advance(S, { type: 'ITEM_GET' }, IN)).toEqual([]);
    expect(talk(S, 'puddle')).toEqual([[t('side.ss07.puddle.1'), t('side.ss07.puddle.2'), '(tiny voice) You found it, big friend! ...Could you light the last lanterns first? I want to see it properly.'], []]);
    expect(talk(S, 'puddle')[0]).toHaveLength(1);
    expect([S.flags[DONE], count(S, 'lily_pad')]).toEqual([undefined, 1]);
    expect(lit(S, 4).map((r) => r.step)).toEqual([3]);   // over `pad`, which he has
    expect(talk(S, 'puddle')[1].map((r) => r.step)).toEqual(['done']);
  });
  test('the objective line while it is tracked: to the well, on down into it, to the pad and to Puddle', () => {
    const S = after7(), home = generateRealm('home', { seed: CFG.seed }), W = generateRealm('puddles_grotto'); S.flags.track = 107; start(S, QUEST);
    const line = (w, realm, npcs = []) => { const o = hudObjective(S, realm, { W: w, npcs, way: (id) => wayTo(w, S, id, null) }); return [o.text, o.x === undefined ? null : [o.x, o.z]]; }, P = home.portalAnchors.find((p) => p.id === 'home:well');
    expect(line(home, 'home')).toEqual(['Peek into the well', [home.spawns.well.x, home.spawns.well.z]]);
    S.flags[PEEKED] = true; advance(S, { type: 'TALK_END' }, DAY);
    expect(line(home, 'home')).toEqual(["Light Puddle's grotto (0/4)", [P.x, P.z]]);
    expect(line(W, 'puddles_grotto')).toEqual(["Light Puddle's grotto (0/4)", null]);
    lit(S, 4);
    expect(line(W, 'puddles_grotto')).toEqual(["Find Puddle's lily pad", [C.ents['g2:i1'].x, C.ents['g2:i1'].z]]);
    give(S, 'lily_pad'); advance(S, { type: 'ITEM_GET' }, IN);
    expect(line(W, 'puddles_grotto', [{ id: 'puddle', pos: { x: -11, z: 13 } }])).toEqual(['Give Puddle his lily pad', [-11, 13]]);
  });
});

describe('the looks', () => {
  test('Puddle: the frog rig from his record, 12 cm to the top of his acorn cap, feet on the ground, ≤ 1,500 triangles without the pad, the pad 0.4 m', () => {
    const def = npcDef('puddle'), tris = (p) => p.built.geo.attributes.position.count / 3, { root, nodes } = instRig(def);
    expect(NPC_LOOKS.puddle).toMatchObject({ rig: 'frog', h: 0.12, acc: ['acornCap', 'lilyPad'], pal: { skin: '#9bd46a', belly: '#f4e8b0', cap: '#8a5a30', pad: '#3f8f5a', flower: '#f7b6c8' } });
    root.scale.setScalar(def.scale); root.updateMatrixWorld(true);
    const pad = new Box3().setFromObject(nodes.pad), him = new Box3().setFromObject(nodes.body), n = def.parts.filter((p) => p.name !== 'pad').reduce((a, p) => a + tris(p), 0);
    console.log('[puddle] tris', Object.fromEntries(def.parts.map((p) => [p.name, tris(p)])));
    expect([+(him.max.y).toFixed(3), Math.abs(him.min.y) < 0.004]).toEqual([0.12, true]);
    expect(Math.abs(pad.max.x - pad.min.x - 0.4) < 0.02 && pad.max.y < 0.05).toBe(true);
    expect(n).toBeLessThanOrEqual(1500);
  });
  test('the pieces: each within its triangles and its size, the set ≤ 4,000, a commented slot for every one that is not dressing', async () => {
    const src = await Bun.file(join(ROOT, 'assets/manifest.js')).text(), rows = {}, P = K.kitColours();
    for (const [k, d] of Object.entries({ ...GROTTO_PIECES, ...GROTTO_DRESS })) {
      const lo = [9, 9, 9], hi = [-9, -9, -9], vs = k === 'bud_curtain' ? [k + ':l', k + ':r'] : [k];
      rows[k] = vs.reduce((n, v) => n + K.pieceTris(v), 0);
      expect([k, rows[k] <= d.tris, rows[k]]).toEqual([k, true, rows[k]]);
      for (const v of vs) for (const m of Object.values(K.pieceParts(v, P))) for (const g of m.parts) { g.computeBoundingBox(); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], g.boundingBox.min.getComponent(i)); hi[i] = Math.max(hi[i], g.boundingBox.max.getComponent(i)); } }
      for (let i = 0; i < 3; i++) expect([k, i, hi[i] - lo[i] <= d.size[i] + 0.05, +(hi[i] - lo[i]).toFixed(2)]).toEqual([k, i, true, +(hi[i] - lo[i]).toFixed(2)]);
      if (GROTTO_PIECES[k]) expect([k, new RegExp(`^ +// int_${k}: \\{ src: `, 'm').test(src)]).toEqual([k, true]);
    }
    const sum = Object.values(rows).reduce((a, b) => a + b, 0);
    console.log('[grotto kit] tris per piece', rows, sum);
    expect(sum).toBeLessThanOrEqual(4000);
  });
  test('the shy stones cover the floor they are: nowhere between them could Pip stand on open water', () => {
    // seen from above, the six as they are laid: is every spot of their six tiles within half a foot's width (7 cm) of a stone or its moss?
    const tri = [], laid = K.layoutDungeon(generateRealm('puddles_grotto')).filter((p) => p.piece === 'shy_stone');
    for (const m of Object.values(K.pieceParts('shy_stone', K.kitColours()))) for (const g of m.parts) { const q = (g.index ? g.toNonIndexed() : g).attributes.position; for (let i = 0; i < q.count; i += 3) if (Math.min(q.getY(i), q.getY(i + 1), q.getY(i + 2)) > -0.15) tri.push([0, 1, 2].map((k) => [q.getX(i + k), q.getZ(i + k)])); }
    const side = (a, b, x, z) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]), on = (x, z) => tri.some(([a, b, c]) => { const s = [side(a, b, x, z), side(b, c, x, z), side(c, a, x, z)]; return s.every((v) => v >= 0) || s.every((v) => v <= 0); });
    const stone = (x, z) => laid.some((p) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot); return Math.max(Math.abs(dx), Math.abs(dz)) < 1.3 && on(dx * c - dz * s, dx * s + dz * c); }), open = [];
    expect(laid).toHaveLength(6);
    for (const p of laid) for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const x = p.x + i / 9, z = p.z + j / 9; if (![[0, 0], [0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]].some(([dx, dz]) => stone(x + dx, z + dz))) open.push([p.nth, i, j]); }
    expect(open).toEqual([]);
  });
  test('the bucket rope hangs without an arch, the curtain in its arch, the six stones are one piece each with no root ends', () => {
    const W = generateRealm('puddles_grotto'), of = (id) => K.layoutDungeon(W).filter((p) => p.id === id).map((p) => p.piece);
    expect([of('g1:X1'), of('g1:g1'), of('g2:stones'), of('g2:O1'), of('g3:n1'), of('g2:i1')]).toEqual([['bucket_rope'], ['arch', 'bud_curtain:l', 'bud_curtain:r'], Array(6).fill('shy_stone'), ['arch'], ['mushroom_stool'], ['lily_pad']]);
  });
});
