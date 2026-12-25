// Wickhaven's people (S-088): the moth rig (js/moth.js) and its look records, who stands where and when (js/realms/duskwick/people.js, js/content/folk.js), what they and the town's
// doors say (js/content/dialogue/duskwick.js, js/text/en/cc.js), word for word as the bible has it. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Box3, Color, Vector3 } from 'three';
import { CFG } from '../js/data.js';
import { FOLK, personOf, personSpot } from '../js/content/folk.js';
import { NPC_LOOKS } from '../js/content/looks.js';
import { mothParts } from '../js/moth.js';
import { instRig, npcDef } from '../js/models.js';
import { afterTalk, pick, talkLines } from '../js/dialogue.js';
import { generateRealm } from '../js/realms/index.js';
import { TOWN, LAGOON } from '../js/realms/recipes/lagoon.js';
import { duskwickPeople } from '../js/realms/duskwick/people.js';
import { shapeDist } from '../js/world-collide.js';
import { freshState } from '../js/save.js';
import { QUESTS } from '../js/quests.js';
import { t } from '../js/text/index.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const MOTHS = Object.keys(NPC_LOOKS).filter((id) => NPC_LOOKS[id].rig === 'moth'), W = generateRealm('duskwick');
const S = (flags = {}, o = {}) => ({ ...freshState(CFG.seed), flags, ...o });
/** the difference of two angles */
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('the moth rig', () => {
  const tris = (def) => def.parts.reduce((n, p) => n + p.built.geo.attributes.position.count / 3, 0);
  test('all eight are built from their records without a GLB: at most 1,600 triangles and six materials, as tall as the card says, feet on the ground', () => {
    expect(MOTHS).toEqual(['wick', 'flick', 'wickling_taper', 'wickling_mallow', 'wickling_dimmity', 'wickling_1', 'wickling_2', 'wickling_3']);
    const high = { wick: 0.95, flick: 0.55, wickling_taper: 0.8, wickling_mallow: 0.75, wickling_dimmity: 0.7 };
    for (const id of MOTHS) {
      const def = npcDef(id), { root, nodes, mats } = instRig(def), n = tris(def);
      root.updateMatrixWorld(true);
      const b = new Box3().setFromObject(root, true);
      expect({ id, n, ok: n <= 1600, mats: mats.length <= 6 }).toEqual({ id, n, ok: true, mats: true });
      expect({ id, h: NPC_LOOKS[id].h }).toEqual({ id, h: high[id] ?? NPC_LOOKS[id].h });
      expect(NPC_LOOKS[id].h).toBeGreaterThanOrEqual(id === 'flick' ? 0.55 : 0.6); expect(NPC_LOOKS[id].h).toBeLessThanOrEqual(id === 'wick' ? 0.95 : 0.85);
      expect({ id, foot: Math.abs(b.min.y) < 0.02 }).toEqual({ id, foot: true });
      for (const k of ['body', 'head', 'armL', 'armR']) expect({ id, k, there: !!nodes[k] }).toEqual({ id, k, there: true });
      expect({ id, lids: !!nodes.lids }).toEqual({ id, lids: !!NPC_LOOKS[id].drowsy });   // (what whoever wakes one takes away)
      for (const p of def.parts) expect(p.built.geo.attributes.position.array.every(Number.isFinite) && p.built.geo.attributes.normal.array.every(Number.isFinite)).toBe(true);
      expect(npcDef(id)).toBe(def);
    }
    // Granny Wick: 1.1 m with her feelers, a pole of 1.4 m with its lamp on it; only she and Flick carry a light
    const box = (id, k) => { const { root, nodes } = instRig(npcDef(id)); root.updateMatrixWorld(true); return new Box3().setFromObject(nodes[k], true); };
    expect(box('wick', 'head').max.y).toBeGreaterThan(1.05); expect(box('wick', 'head').max.y).toBeLessThan(1.2);
    expect(box('wick', 'extra').max.y).toBeGreaterThan(1.36); expect(box('wick', 'extra').max.y).toBeLessThan(1.46);
    expect(MOTHS.filter((id) => npcDef(id).parts.some((p) => p.name === 'lamp'))).toEqual(['wick', 'flick']);
    expect(npcDef('wick').parts.some((p) => p.name === 'flame')).toBe(true);
  });
  test('two wings alike on either side: hers hung round her to the floor, the others\' out to the side', () => {
    for (const id of MOTHS) {
      const b = ['armL', 'armR'].map((k) => npcDef(id).parts.find((p) => p.name === k).built.geo.boundingBox), h = NPC_LOOKS[id].h;
      expect({ id, d: Math.max(Math.abs(b[0].max.x + b[1].min.x), Math.abs(b[0].min.x + b[1].max.x), Math.abs(b[0].max.y - b[1].max.y)) < 5e-3 }).toEqual({ id, d: true });
      if (id === 'wick') { expect(b[0].min.y).toBeLessThan(0.05); expect(b[0].min.z).toBeLessThan(-0.4); }   // (the tails on the floor behind her)
      else expect({ id, wide: b[0].max.x > h * 0.45 }).toEqual({ id, wide: true });
    }
  });
  test('every drawn face looks out: no wing, feather or ribbon is inside out', () => {
    // a cushion, a feather and a ribbon are each built of two sheets, one after the other: together they hold a positive volume, or they are inside out
    for (const id of MOTHS) for (const [k, from, n] of [['armL', 0, 2], ['armR', 0, 2], ['head', -4, 2], ...(NPC_LOOKS[id].tails ? [['armL', -2, 1], ['armR', -2, 1]] : [])]) for (let j = 0; j < n; j++) {
      const all = mothParts(NPC_LOOKS[id]).find((p) => p.name === k).b.parts, wings = all.filter((g) => g.attributes.position.count >= 30), list = from < 0 ? all.slice(from) : wings, two = list.slice(j * 2, j * 2 + 2);
      expect({ id, k, two: two.length }).toEqual({ id, k, two: 2 });
      const mid = new Box3(); for (const g of two) { g.computeBoundingBox(); mid.union(g.boundingBox); }
      const o = mid.getCenter(new Vector3());   // (a wing is open at its root, inside the fluff: seen from its middle)
      let v = 0;
      for (const { attributes: { position: a } } of two) for (let i = 0; i < a.count; i += 3) { const [p, q, r] = [i, i + 1, i + 2].map((c) => [a.getX(c) - o.x, a.getY(c) - o.y, a.getZ(c) - o.z]); v += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]); }
      expect({ id, k, j, from, out: v > 0 }).toEqual({ id, k, j, from, out: true });
    }
  });
  test('the palettes are cast.md\'s, and each piece is there because the record names it', () => {
    const cast = read('docs/roadmap/bible/cast.md'), part = (a, b) => cast.slice(cast.indexOf(a), cast.indexOf(b)), hexes = (s) => s.slice(s.indexOf('- **Palette:**'), s.indexOf('- **Look:**')).match(/#[0-9a-f]{6}/g);
    const { tip, trim, ...wick } = NPC_LOOKS.wick.pal, { lamp, ...flick } = NPC_LOOKS.flick.pal;   // (the feelers and the shawl's hem are in the painted portrait only, in two of her colours)
    expect([tip, trim]).toEqual([wick.spot, wick.specs]);
    expect([...Object.values(wick)].sort()).toEqual(hexes(part('<a id="granny-wick"></a>', '<a id="flick"></a>')).sort());
    expect(new Set([...Object.values(flick), lamp])).toEqual(new Set(hexes(part('<a id="flick"></a>', '### The Wicklings'))));
    const w = part('### The Wicklings', '### The Wickwork Moth'), dusk = w.slice(w.indexOf('- **Palette:**'), w.indexOf('- **Members:**')).match(/#[0-9a-f]{6}/g);
    for (const id of MOTHS.slice(2)) for (const k of ['wing', 'fluff', 'cap', 'apron']) if (NPC_LOOKS[id].pal[k]) expect({ id, k, c: dusk.includes(NPC_LOOKS[id].pal[k]) }).toEqual({ id, k, c: true });
    const parts = (look) => mothParts(look).reduce((n, p) => n + p.b.parts.reduce((m, g) => m + g.attributes.position.count, 0), 0);
    for (const id of MOTHS) for (const a of NPC_LOOKS[id].acc) if (a !== 'hush') expect({ id, a, more: parts(NPC_LOOKS[id]) > parts({ ...NPC_LOOKS[id], acc: NPC_LOOKS[id].acc.filter((x) => x !== a) }) }).toEqual({ id, a, more: true });
  });
  test('the colours of the card are on them: her wings, shawl and eyespots, Flick\'s cap', () => {
    const near = (id, k, hex) => { const c = npcDef(id).parts.find((p) => p.name === k).built.geo.attributes.color, w = new Color(hex), n = []; for (let i = 0; i < c.count; i++) if (Math.hypot(c.getX(i) - w.r, c.getY(i) - w.g, c.getZ(i) - w.b) < 0.12) n.push(i); return n.length; };
    const P = NPC_LOOKS.wick.pal;
    for (const [id, k, hex] of [['wick', 'armL', P.wing], ['wick', 'armL', P.spot], ['wick', 'armL', P.ring], ['wick', 'body', P.shawl], ['wick', 'extra', P.pole], ['flick', 'head', NPC_LOOKS.flick.pal.cap], ['flick', 'armR', NPC_LOOKS.flick.pal.wing], ['wickling_mallow', 'head', '#3fa79a']]) expect({ id, k, hex, n: near(id, k, hex) >= 12 }).toEqual({ id, k, hex, n: true });
  });
});

describe('who stands where', () => {
  /** the atlas's places (atlas-isles.md#duskwick-poi "People") */
  const AT = { wick: [-34, 99.5], flick: [-4, 84], wickling_taper: [-16, 82], wickling_dimmity: [0, 94], wickling_1: [-50, 92], wickling_2: [40, 90], wickling_mallow: [-8, 50] };
  const at = (id, hour, w = W, s = S({ ch8: true })) => personSpot(w, personOf(id), s, { hour });
  test('each by its place of the atlas, on ground Pip gets to, clear of everything solid and of each other, and only on Duskwick', () => {
    expect(Object.keys(W.npcSpots).sort()).toEqual([...MOTHS].sort());
    for (const id of MOTHS) {
      const s = at(id, 12);
      expect(s).toBe(W.npcSpots[id]);
      if (AT[id]) expect({ id, off: Math.hypot(s.x - AT[id][0], s.z - AT[id][1]) <= 0.75 }).toEqual({ id, off: true });
      expect({ id, reach: W.isReached(W.reach, s.x, s.z, false) }).toEqual({ id, reach: true });
      const y = W.ground(s.x, s.z);
      expect({ id, solid: W.colliders.filter((c) => c.body !== false && (c.y0 ?? 0) < y + 1 && (c.y1 ?? 99) > y + 0.05 && Math.abs(c.x - s.x) < 9 && Math.abs(c.z - s.z) < 9 && shapeDist(c, s.x, s.z) < personOf(id).r).map((c) => c.kind) }).toEqual({ id, solid: [] });
      for (const o of MOTHS) if (o !== id) expect(Math.hypot(s.x - W.npcSpots[o].x, s.z - W.npcSpots[o].z)).toBeGreaterThan(5);
      expect(personSpot({ realm: 'home', npcSpots: {}, spots: [] }, personOf(id), S(), { hour: 12 })).toBeNull();
    }
    // in the town all but the bather: no enemies there, ever
    for (const id of MOTHS) expect({ id, town: !!W.regions[W.regionAt(W.npcSpots[id].x, W.npcSpots[id].z)].town }).toEqual({ id, town: id !== 'wickling_3' });
  });
  test('on a boardwalk there is room to walk past them, and the bather sits in a hot pool, off its way in', () => {
    for (const id of ['wickling_mallow', 'wickling_1', 'wickling_2']) {
      const s = W.npcSpots[id], b = W.bridges.filter((q) => ['north', 'west', 'east'].includes(q.id)).map((q) => { const dx = q.bx - q.ax, dz = q.bz - q.az, l = Math.hypot(dx, dz); return ((s.x - q.ax) * dz - (s.z - q.az) * dx) / l; }).reduce((a, d) => (Math.abs(d) < Math.abs(a) ? d : a), 99);
      expect({ id, room: 1.35 + Math.abs(b) - (personOf(id).berth + CFG.playerR) }.room).toBeGreaterThan(CFG.playerR);
    }
    const s = W.npcSpots.wickling_3, p = W.tidePools.find((q) => q.kind === 'hot' && Math.hypot(q.x - s.x, q.z - s.z) < q.r - 1), foot = W.ground(s.x, s.z) + s.lift, h = NPC_LOOKS.wickling_3.h;
    expect(p).toBeDefined();
    expect(p.y - foot).toBeGreaterThan(h * 0.3); expect(p.y - foot).toBeLessThan(h * 0.55);   // (up to her apron, her face well out of it)
    const rim = W.props.find((q) => q.type === 'duskwick_hot_pool_rim' && q.x === p.x), out = [s.x - p.x, s.z - p.z];
    expect(out[0] * Math.sin(rim.rot) + out[1] * Math.cos(rim.rot)).toBeLessThan(-1.5);
    expect(turn(s.rot, rim.rot)).toBeLessThan(0.5);   // (and she sees who comes)
  });
  test('Granny Wick faces the square; from 18:00 to 21:00 she is at the Tower\'s foot and faces the Tower', () => {
    const day = W.npcSpots.wick, dusk = W.spots.find((s) => s.id === 'duskwick:spot-wick-tower');
    expect([5, 12, 17.99, 18, 20.99, 21, 23.5, 0].map((h) => (at('wick', h) === day ? 'door' : at('wick', h) === dusk ? 'tower' : '?')).join()).toBe('door,door,door,tower,tower,door,door,door');
    // S-091: and in chapter 8 she waits at her door whenever the quest sends Pip to her: up to her scene, and for his report
    expect(['arrive', 'meet', 'door', 'stair', 'report'].map((k, i) => { expect(QUESTS['mq-ch8'].steps[i].id).toBe(k); return at('wick', 19, W, { ...S({ ch7: true, 'cc.lampRound': true }), quests: { 'mq-ch8': i } }) === day ? 'door' : 'tower'; })).toEqual(['door', 'door', 'tower', 'tower', 'door']);
    // S-091b: but until the stilt lamps burn she sleeps in the Long House, at any hour
    const inside = W.spots.find((s) => s.id === 'duskwick:spot-wick-inside');
    expect([0, 1, 2].flatMap((i) => [12, 19, 2].map((h) => at('wick', h, W, { ...S({ ch7: true }), quests: { 'mq-ch8': i } }) === inside))).toEqual([true, true, true, true, true, true, false, false, false]);
    expect(W.isReached(W.reach, inside.x, inside.z, true)).toBe(false);
    expect(turn(day.rot, Math.atan2(-8 - day.x, 88 - day.z))).toBeLessThan(0.02);
    expect([dusk.x, dusk.z]).toEqual([124, -104]);
    expect(turn(dusk.rot, Math.atan2(126 - 124, -124 + 104))).toBeLessThan(0.02);
    expect(W.isReached(W.reach, dusk.x, dusk.z, false)).toBe(true);
    for (const id of MOTHS.slice(1)) expect(at(id, 19)).toBe(W.npcSpots[id]);
  });
  test('the pass draws nothing and moves nothing: the finds lie where they lay, and without it nobody is there', () => {
    const bare = generateRealm('duskwick', { placeIslePeople: false }), list = (w) => JSON.stringify([w.waystones, w.chests, w.secrets, w.gates, w.acorns, w.vistas, w.logs, w.bottles, w.curios.filter((c) => !c.fill), [...w.walk].length]);
    expect([Object.keys(bare.npcSpots).length, bare.interact.filter((i) => i.house && i.house !== 'Long').length, bare.spots.length]).toEqual([0, 0, 1]);
    expect(list(bare)).toBe(list(W));
    for (const k of ['walk', 'reach']) expect(Buffer.compare(Buffer.from(W[k].buffer), Buffer.from(bare[k].buffer))).toBe(0);
    // a town that moved under somebody is noticed
    expect(() => generateRealm('duskwick', { placeIslePeople: true })).not.toThrow();
    expect(Object.keys(duskwickPeople(TOWN, LAGOON).spots).sort()).toEqual([...MOTHS].sort());
  });
});

describe('what they say', () => {
  /** the step's own table: { entry id: [its lines] } */
  const spec = (() => { const s = read('docs/roadmap/steps/M09-M12.md'), a = s.indexOf('| Entry | NPC | When | Priority | Lines |', s.indexOf('### S-088')); return Object.fromEntries(s.slice(a, s.indexOf('\n\n', a)).split('\n').slice(2).map((l) => l.split('|').map((c) => c.trim())).map((c) => [c[1].match(/`([^`]+)`/)[1], [...c[5].matchAll(/"([^"]+)"/g)].map((m) => m[1])])); })();
  const say = (npc, s) => talkLines(npc, s, { realm: 'duskwick', hour: 12 });
  const talk = (npc, s) => { const p = pick(npc, s, { realm: 'duskwick', hour: 12 }), l = say(npc, s); afterTalk(p, s); return l; };
  const day = (n) => ({ playTime: n * CFG.dayLength + 1 });
  test('word for word the step\'s table, each when it should be', () => {
    expect(Object.keys(spec)).toHaveLength(9);
    // Flick says hello once, and again to nobody who has met her great-grandmother; then one of two, by the day
    const s = S();
    expect([talk('flick', s), talk('flick', s)]).toEqual([spec['flick.hello'], [spec['flick.idle'][0]]]);
    expect(say('flick', S({ 'met:wick': true }))).toEqual([spec['flick.idle'][0]]);
    expect(say('flick', S({ 'met:wick': true }, day(1)))).toEqual([spec['flick.idle'][1]]);
    // Granny Wick: her candle; from chapter 8 to the first beacon a chair; then the candle again
    const g = S();
    expect(talk('wick', g)).toEqual(spec['wick.idle']);
    expect(g.flags['met:wick']).toBe(true);
    expect([S({ ch8: true }), S({ ch8: true, 'beat:beacon1': true })].map((q) => say('wick', q))).toEqual([spec['wick.ch8'], spec['wick.idle']]);
    expect(say('wickling_taper', S())).toEqual(spec['taper.idle']);
    expect(say('wickling_mallow', S())).toEqual(spec['mallow.idle']);
    expect([say('wickling_dimmity', S()), say('wickling_dimmity', S({ thiefSeen: true }))]).toEqual([spec['dimmity.before'], spec['dimmity.after']]);
    // the three without a name: another line each, and another the next day
    const lines = [0, 1, 2].map((d) => [1, 2, 3].map((n) => say('wickling_' + n, S({}, day(d)))[0]));
    for (const l of lines) expect([...l].sort()).toEqual([...spec['wickling.idle']].sort());
    for (let n = 0; n < 3; n++) expect(new Set(lines.map((l) => l[n])).size).toBe(3);
  });
  test('Granny Wick\'s line on chapter 8 is story.md\'s', () => {
    const story = read('docs/roadmap/bible/story.md');
    expect(story.replace(/\s+/g, ' ')).toContain(`ch8 "${t('cc.npc.wick.ch8')}"`);
  });
  test('somebody always has a word, whatever has happened', () => {
    for (const flags of [{}, { 'met:wick': true }, { 'seen:cc.flick.hello': true }, { ch8: true, thiefSeen: true }, { ch8: true, 'beat:beacon1': true, act2done: true }]) for (const id of MOTHS) expect({ id, n: (say(id, S(flags)) || []).length }).toEqual({ id, n: 1 });
  });
});

describe('the doors of the stilt houses', () => {
  const doors = W.interact.filter((i) => i.house && i.house !== 'Long'), rows = (() => { const s = read('docs/roadmap/bible/atlas-isles.md'), a = s.indexOf('| House | Before `act2done` | From `act2done` |'); return Object.fromEntries(s.slice(a, s.indexOf('\n\n', a)).split('\n').slice(2).map((l) => l.split('|').map((c) => c.trim())).map((c) => [c[1], [c[2], c[3]]])); })();
  /** words alone: the table's quoting differs from the game's (a text begins with no quote mark of its own) */
  const words = (s) => s.replace(/["'‘’“”]/g, '').replace(/\s+/g, ' ').trim();
  test('one Knock at each of the eight, before its front, on its own deck, with the atlas\'s line before the end of Act Two and after it', () => {
    expect(doors.map((d) => d.house)).toEqual(['W1', 'W2', 'W3', 'N1', 'N2', 'E1', 'E2', 'E3']);
    for (const d of doors) {
      expect({ d: d.house, a: words(t(d.say)), b: words(t(d.later.say)), when: d.later.when }).toEqual({ d: d.house, a: words(rows[d.house][0]), b: words(rows[d.house][1]), when: 'flag:act2done' });
      const [, x, z, px, pz] = TOWN.houses.find((h) => h[0] === d.house), l = Math.hypot(px - x, pz - z);
      expect(((d.x - x) * (px - x) + (d.z - z) * (pz - z)) / l).toBeCloseTo(3.1, 2);
      expect(d.y).toBeCloseTo(1.6, 3);
      expect(W.isReached(W.reach, d.x + ((px - x) / l) * 0.9, d.z + ((pz - z) / l) * 0.9, false)).toBe(true);
    }
  });
});
