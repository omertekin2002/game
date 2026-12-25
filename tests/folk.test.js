// Nell Pelliwick and the newcomers after her (S-068a): who stands where and when (js/content/folk.js), the bird rig family and its look records
// (js/models.js birdDef, js/content/looks.js), what Nell and the village say (js/content/dialogue/home.js) and chapter 7's step `nell`.
// Where her spot is on the island: tests/world.test.js. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Box3, Color } from 'three';
import { CFG, NPCS, SECRETS } from '../js/data.js';
import { FOLK, personOf, personSpot } from '../js/content/folk.js';
import { NPC_LOOKS } from '../js/content/looks.js';
import { birdDef, instRig, npcDef } from '../js/models.js';
import { PRI, afterTalk, allDialogue, pick, talkLines } from '../js/dialogue.js';
import { QUESTS, advance, hudObjective, reopen, start, stepOf } from '../js/quests.js';
import { parse, test as cond } from '../js/cond.js';
import { matchFlag } from '../js/content/flags.js';
import { generateRealm } from '../js/realms/index.js';
import { give } from '../js/items.js';
import { loadSave } from '../js/save.js';
import { has, t } from '../js/text/index.js';
import { TUNE } from '../js/tune.js';
import { worldAll } from './lib/world-cache.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
/** act1-bloomed with I.6 behind it and Shellby's instalments heard, these flags set; lantern: Pip owns the Lantern */
const evening = (flags = {}, lantern = false) => {
  const S = loadSave(JSON.parse(read('tests/fixtures/saves/act1-bloomed.json')), CFG.seed);
  Object.assign(S.flags, { bloomDusk: true, nellHome: true, wennaAwake: true, 'scene:i6-wenna-wakes': true, 'inst:1': true, 'inst:2': true, 'inst:3': true }, flags);
  if (lantern) give(S, 'lantern');
  return S;
};
/** one Talk with `npc` as js/interact.js talkTo has it → the lines said */
const talk = (S, npc) => { const p = pick(npc, S, { realm: 'home' }); if (!p) return null; const lines = talkLines(npc, S, { realm: 'home' }); afterTalk(p, S); return lines; };

describe('the newcomers', () => {
  const W = { realm: 'home', npcSpots: { shellby: { x: 1, z: 2 } }, spots: [{ id: 'home:spot-nell-door', x: 3, z: 4, rot: 0.5 }] };
  test('every row: an id no villager has, a known condition, table and flag, a spot of the island, a face and a look', () => {
    const ids = [...NPCS, ...FOLK].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    // (S-088: without a `spot` her place is W.npcSpots[id]; `talk` is a table of dialogue; `model` a slot several share; no painted face: the box shows her name alone)
    const home = worldAll(CFG.seed), lands = {}, world = (n) => (n.realm === 'home' ? home : (lands[n.realm] ||= generateRealm(n.realm))), portraits = read('js/hud/portraits.js');
    const there = (n) => (n.spot ? world(n).spots.some((s) => s.id === n.spot) : !!world(n).npcSpots[n.id]);
    for (const n of FOLK) {
      expect({ id: n.id, spot: there(n), key: n.key, face: n.portrait ? portraits.includes(`  ${n.portrait}: [`) : n.id.startsWith('wickling_'), look: Object.hasOwn(NPC_LOOKS, n.id), talk: n.talk }).toEqual({ id: n.id, spot: true, key: 'npc_' + n.id, face: true, look: true, talk: n.realm === 'duskwick' ? 'duskwick' : 'home' });
      if (n.when !== null) { const c = parse(n.when); expect((c.kind === 'flag' && !!matchFlag(c.key)) || (c.kind === 'realm' && c.realm === n.realm)).toBe(true); }   // (Puddle has always been there; S-092: Kinako's boat is in once Pip has come)
      expect(allDialogue().some((e) => e.npc === n.id && !e.prepend && e.when === null)).toBe(true);   // she always has something to say
    }
  });
  test('Nell is at her door once she is home, and only at home; the six stand where they always did', () => {
    const nell = FOLK.find((n) => n.id === 'nell'), at = (w, flags) => personSpot(w, nell, flags && { flags });
    expect(at(W, { nellHome: true })).toBe(W.spots[0]);
    for (const [w, flags] of [[W, {}], [W, null], [{ ...W, realm: 'nook' }, { nellHome: true }], [{ ...W, spots: [] }, { nellHome: true }], [{ realm: 'home' }, { nellHome: true }]]) expect(at(w, flags)).toBeNull();
    expect(personSpot(W, NPCS[0], null)).toBe(W.npcSpots.shellby);
    expect(personSpot({ realm: 'nook' }, NPCS[0], { flags: {} })).toBeNull();
    expect([personOf('nell').name, personOf('shellby').name, personOf('nobody')]).toEqual(['Nell Pelliwick', 'Elder Shellby', null]);
  });
});

describe('the bird rig', () => {
  const tris = (def) => def.parts.reduce((n, p) => n + (p.built.geo ? p.built.geo.attributes.position.count / 3 : 0), 0);
  /** a rig at rest, measured: its box, and the named part's */
  const size = (def, part) => { const { root, nodes, mats } = instRig(def); root.updateMatrixWorld(true); const b = new Box3().setFromObject(part ? nodes[part] : root, true); return { b, mats, nodes }; };
  test('Nell and the duck are built from their records, without a GLB: at most 1,800 triangles and six materials, as tall as they say, feet on the ground', () => {
    for (const [id, parts] of [['nell', ['body', 'head', 'pouch', 'armL', 'armR', 'extra', 'tip']], ['duck', ['body', 'head', 'armL', 'armR']]]) {
      const def = npcDef(id), { b, mats } = size(def);
      expect(def.parts.map((p) => p.name)).toEqual(parts);
      expect({ id, ok: tris(def) <= 1800, tris: tris(def) }).toEqual({ id, ok: true, tris: tris(def) });
      expect(mats.length).toBeLessThanOrEqual(6);
      expect(b.max.y).toBeCloseTo(NPC_LOOKS[id].h, 3);
      expect(Math.abs(b.min.y)).toBeLessThan(0.02);
      expect(npcDef(id)).toBe(def);   // built once
    }
  });
  test('Nell\'s silhouette (cast.md#nell): a long level bill, a hat brim wider behind than in front, a rod on her back over the left shoulder', () => {
    const def = npcDef('nell'), { b } = size(def), P = Object.fromEntries(def.parts.map((p) => [p.name, p.built.geo])), pts = (g) => { const a = g.attributes.position; return Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)]); };
    const head = pts(P.head), bill = head.filter(([, , z]) => z > 0.42);
    expect(b.max.z).toBeGreaterThan(0.6);                                                     // 0.45 m past her face
    expect(Math.max(...bill.map((p) => p[1])) - Math.min(...bill.map((p) => p[1]))).toBeLessThan(0.16);   // level, not hanging
    const brim = head.filter(([, y]) => y > 0.9 && y < 1.3), back = -Math.min(...brim.map((p) => p[2])), front = Math.max(...brim.filter((p) => p[1] > 1.1).map((p) => p[2]));
    expect(back).toBeGreaterThan(front + 0.12);
    const tip = pts(P.tip);
    expect(Math.min(...tip.map((p) => p[0]))).toBeGreaterThan(0.25);
    expect(Math.max(...tip.map((p) => p[1]))).toBeGreaterThan(1.2);
    expect(Math.max(...pts(P.extra).map((p) => p[2]))).toBeLessThan(-0.15);
  });
  test('it is mirrored: the same body, wings and face on both sides (but the scarf\'s end, her dandelion and the rod)', () => {
    const { b } = size(npcDef('duck'));
    expect(b.max.x).toBeCloseTo(-b.min.x, 2);
    const L = size(npcDef('nell'), 'armL').b, R = size(npcDef('nell'), 'armR').b;
    expect([L.max.x + R.min.x, L.min.x + R.max.x, L.max.y - R.max.y].every((d) => Math.abs(d) < 5e-3)).toBe(true);
  });
  // where each entry of her palette shows on her (js/models.js birdDef; m, her front toward +z): the part, the place on it, and the piece that brings it
  const PLACES = {
    body: ['head', (x, y) => y > 0.9], wingtip: ['armL', (x, y) => y < 0.45], bill: ['head', (x, y, z) => z > 0.3 && y < 1.05], pouch: ['pouch', () => true], feet: ['body', (x, y) => y < 0.12],
    hat: ['head', (x, y) => y > 1.05, 'rainhat'], jumper: ['body', (x, y) => y > 0.2 && y < 0.75, 'jumper'], patch: ['body', (x, y, z) => z > 0.2 && y > 0.4 && y < 0.6, 'patch'],
    scarf: ['body', (x, y) => y > 0.45 && y < 0.9, 'scarf'], rod: ['extra', (x, y, z) => z < -0.2, 'rod'],
  };
  /** how many corners of `def` at the place of palette entry k have (nearly) colour `hex` */
  const shows = (def, k, hex) => {
    const [name, there] = PLACES[k], part = def.parts.find((p) => p.name === name);
    if (!part) return 0;
    const P = part.built.geo.attributes.position, C = part.built.geo.attributes.color, want = new Color(hex).convertLinearToSRGB(), c = new Color();
    let n = 0;
    for (let i = 0; i < P.count; i++) if (there(P.getX(i), P.getY(i), P.getZ(i)) && Math.hypot(...['r', 'g', 'b'].map((q) => c.setRGB(C.getX(i), C.getY(i), C.getZ(i)).convertLinearToSRGB()[q] - want[q])) < 0.1) n++;
    return n;
  };
  test('her palette is cast.md\'s, colour by colour', () => {
    const cast = read('docs/roadmap/bible/cast.md'), entry = cast.slice(cast.indexOf('<a id="nell"></a>'), cast.indexOf('<a id="hazel-thimble"></a>'));
    const line = entry.slice(entry.indexOf('- **Palette:**'), entry.indexOf('- **Look:**')), names = { body: 'feathers', wingtip: 'wing tips', bill: 'bill', pouch: 'pouch', feet: 'feet', hat: 'rain hat', jumper: 'jumper', patch: 'dandelion patch', scarf: 'scarf' };
    const bible = Object.fromEntries(Object.entries(names).map(([k, w]) => [k, (new RegExp(w + '[^`]*`(#[0-9a-f]{6})`').exec(line) || [])[1]]));
    const { rod, ...pal } = NPC_LOOKS.nell.pal;   // (cast.md gives the rod no colour)
    expect(pal).toEqual(bible);
    expect(line.match(/#[0-9a-f]{6}/g).sort()).toEqual(Object.values(pal).sort());
  });
  test('every colour of it is on her, where it belongs', () => {
    const def = npcDef('nell');
    expect(Object.keys(PLACES).sort()).toEqual(Object.keys(NPC_LOOKS.nell.pal).sort());
    for (const [k, c] of Object.entries(NPC_LOOKS.nell.pal)) expect({ k, shows: shows(def, k, c) >= 40 }).toEqual({ k, shows: true });
  });
  test('she wears the step\'s five pieces, and each is there because the record names it', () => {
    const look = NPC_LOOKS.nell, all = npcDef('nell');
    expect(look.acc).toEqual(['rainhat', 'scarf', 'jumper', 'patch', 'rod']);
    for (const [k, [, , piece]] of Object.entries(PLACES)) if (piece) {
      const without = birdDef({ ...look, acc: look.acc.filter((a) => a !== piece) });
      expect({ piece, shows: shows(without, k, look.pal[k]), fewer: tris(without) < tris(all) }).toEqual({ piece, shows: 0, fewer: true });
    }
    expect(Object.values(PLACES).filter((p) => p[2]).map((p) => p[2]).sort()).toEqual([...look.acc].sort());
  });
  test('Pip is kept off whatever sticks out of her: her bill\'s end is well past the near fade of his eye', () => {
    for (const n of FOLK.filter((q) => Object.hasOwn(NPC_LOOKS, q.id))) {
      let reach = 0;
      const def = npcDef(n.id), k = def.scale || 1;   // (the frog rig is built big: S-077)
      for (const p of def.parts) { const a = p.built.geo.attributes.position; for (let i = 0; i < a.count; i++) if (a.getZ(i) > 0) reach = Math.max(reach, k * Math.hypot(a.getX(i), a.getZ(i))); }
      expect({ id: n.id, room: (n.berth ?? n.r) + CFG.playerR - reach > TUNE.perf.nearFade[1] + 0.1, reach }).toEqual({ id: n.id, room: true, reach });
    }
  });
  test('the other users are data only: every beak, with and without a neck, builds inside the budget', () => {
    const pal = { body: '#8a7a6a', bill: '#e0a040', feet: '#e0a040' };
    for (const beak of ['pouch', 'flat', 'cone', 'chisel', 'parrot']) for (const more of [{}, { neck: 0.25, tall: 1.2 }, { acc: ['scarf'], pal: { ...pal, scarf: '#c2563f' } }]) {
      const look = { rig: 'bird', h: 0.8, beak, pal, acc: [], ...more }, def = birdDef(look), { b } = size(def);
      expect({ beak, tris: tris(def) <= 1800, h: Math.abs(b.max.y - 0.8) < 1e-3, z: b.max.z > 0.14 }).toEqual({ beak, tris: true, h: true, z: true });
      for (const p of def.parts) expect(p.built.geo.attributes.position.array.every(Number.isFinite) && p.built.geo.attributes.normal.array.every(Number.isFinite)).toBe(true);
    }
  });
});

describe('Nell\'s lines', () => {
  const HOME = ['Pelliwick. Out past the reef longer than I meant. Pinch kept his lamp burning the whole time, bless his shell.', 'The Dandelion\'s sound. Her lamp\'s not. Nobody sails the Wide Blue at night without a lamp, and the nights are getting darker out there.'];
  const LAMP = ['Now that\'s a lamp. Clip it on the mast and we\'ll see the reef from a mile off.', 'I\'ll need a jetty, mind. The old one washed out before you were born. Ribbit\'s been \'about to build it\' for years.'];
  const NELL = QUESTS['mq-ch7'].steps.findIndex((s) => s.id === 'nell');
  test('before the Lantern: how she came home, and what the boat lacks; the first Talk is where Pip met her', () => {
    const S = evening();
    expect(S.flags['met:nell']).toBeUndefined();
    expect([talk(S, 'nell'), talk(S, 'nell')]).toEqual([HOME, HOME]);
    expect(S.flags['met:nell']).toBe(true);
  });
  test('the Lantern shown at the chapter\'s step: her two lines once, then what she waits for until the jetty stands', () => {
    const S = evening({}, true);
    S.quests['mq-ch7'] = NELL;
    expect(talk(S, 'nell')).toEqual(LAMP);
    expect([S.flags['seen:home.nell.lantern'], S.flags['met:nell']]).toEqual([true, true]);
    expect([talk(S, 'nell'), talk(S, 'nell')]).toEqual([[LAMP[1]], [LAMP[1]]]);
    S.flags.jettyOpen = true;   // (S-068b: tests/jetty.test.js)
    expect(talk(S, 'nell')).toEqual(['Lamp\'s on the mast. She\'s ready when you are.']);
  });
  test('with the Lantern before the step, she does not say the chapter\'s lines, nor that she has no lamp', () => {
    const S = evening({}, true);
    for (let i = 0; i < NELL; i++) { S.quests['mq-ch7'] = i; expect(talk(S, 'nell')).toEqual([HOME[0]]); }
    expect(S.flags['seen:home.nell.lantern']).toBeUndefined();
  });
  test('the condition names the step, wherever it stands in the quest (S-067 puts three before it)', () => {
    const e = allDialogue().find((x) => x.id === 'home.nell.lantern');
    expect(parse(e.when[0])).toMatchObject({ kind: 'quest', id: 'mq-ch7', op: '>=', n: NELL });
    expect([e.priority, e.once, NELL > 0]).toEqual([PRI.MAIN, true, true]);
  });
});

describe('chapter 7, step nell', () => {
  const NELL = QUESTS['mq-ch7'].steps.findIndex((s) => s.id === 'nell');
  test('one Talk with the Lantern does it, on TALK_END; without the Lantern it waits', () => {
    const S = evening();
    S.quests['mq-ch7'] = NELL;
    talk(S, 'nell');
    expect(advance(S, { type: 'TALK_END' })).toEqual([]);
    give(S, 'lantern');
    talk(S, 'nell');
    expect(advance(S, { type: 'SAVE' })).toEqual([]);
    expect(advance(S, { type: 'TALK_END' })[0]).toMatchObject({ id: 'mq-ch7', step: NELL + 1 < QUESTS['mq-ch7'].steps.length ? NELL + 1 : 'done' });
  });
  test('a save that finished the chapter as S-067 has it goes on at Nell', () => {
    const S = evening({ lanternGot: true, rolloCalm: true, 'scene:ch7-wenna-bottom': true }, true);
    S.visited = { ...S.visited, 'nook:n1': true };
    S.quests['mq-ch7'] = 'done';
    expect(reopen(S)).toEqual(['mq-ch7']);
    expect(stepOf(S, 'mq-ch7')).toBe(NELL);
    expect(hudObjective(S, 'home', { npcs: [{ id: 'nell', pos: { x: 11, y: 2, z: -10 } }] })).toEqual({ id: 'quest-mq-ch7', quest: 'mq-ch7', text: 'Show Nell your Lantern', short: 'Nell', x: 11, z: -10 });
    // and once she has seen it, the chapter is not opened again for her
    S.flags['seen:home.nell.lantern'] = true; S.quests['mq-ch7'] = 'done';
    expect(reopen(S).length ? stepOf(S, 'mq-ch7') : NELL + 1).toBeGreaterThan(NELL);
  });
});

describe('the village on the Lantern', () => {
  /** story.md#act-II-reactions: { villager's name: his ch7 line } */
  const story = () => {
    const s = read('docs/roadmap/bible/story.md'), at = s.indexOf('### Act II reactions'), rows = s.slice(at, s.indexOf('**Granny Wick**', at)).split('\n').filter((l) => /^\| [A-Z]/.test(l)).map((l) => l.split('|').map((c) => c.trim()));
    expect(rows[0].slice(1, 3)).toEqual(['Who', 'ch7']);
    return Object.fromEntries(rows.slice(1).map((r) => [r[1], r[2]]));
  };
  test('each of the six says story.md\'s line once the Lantern is Pip\'s and until chapter 8 is done, word for word', () => {
    const lines = story();
    for (const n of NPCS) {
      const S = evening({ lanternGot: true }, true);
      expect({ id: n.id, first: talk(S, n.id)[0] }).toEqual({ id: n.id, first: lines[n.name] });
      expect(talkLines(n.id, evening({}, true), {})).not.toContain(lines[n.name]);
      expect(talkLines(n.id, evening({ lanternGot: true, ch8: true }, true), {})).not.toContain(lines[n.name]);
    }
  });
  /** what the villagers point at that nothing else in the game does, by text id */
  const POINTS = {
    shellby: ['rematch.nap'], hoot: [], miso: ['plush.first', 'plush.more', 'thorn'], digby: ['hearts', 'keep'],
  };
  /** a save with everything they point at done, and what undoes it, one thing at a time */
  const allDone = (S) => Object.assign(S, {
    shopHeart: true, swordLevel: 2, rematches: { woods: true, peaks: true, shores: true }, plushies: { woods: true, peaks: true, shores: true }, chests: { hc_meadow: true, hc_shores: true, hc_peaks: true, hc_woods: true },
    secrets: Object.fromEntries(SECRETS.map((q) => [q.id, true])), flags: { ...S.flags, ...Object.fromEntries(['woods', 'peaks', 'shores', 'meadow'].map((k) => ['gate:home:thorn-' + k, true])) },
  });
  const LEFT = {
    shellby: [[(S) => { delete S.rematches.peaks; }, ['rematch.nap']], [(S) => { S.rematches = {}; }, ['rematch.nap']]],
    miso: [[(S) => { delete S.flags['gate:home:thorn-meadow']; }, ['thorn']], [(S) => { delete S.plushies.shores; }, ['plush.more']], [(S) => { S.plushies = {}; delete S.flags['gate:home:thorn-woods']; }, ['plush.first', 'thorn']]],
    digby: [[(S) => { delete S.chests.hc_woods; }, ['hearts']], [(S) => { delete S.secrets[SECRETS[0].id]; }, ['keep']], [(S) => { S.chests = {}; S.secrets = {}; }, ['hearts', 'keep']]],
  };
  test('it is their whole Talk, every time, once nothing is left that they point at; what is left comes after it, every time', () => {
    const lines = story(), who = Object.fromEntries(NPCS.map((n) => [n.id, lines[n.name]]));
    for (const id of ['shellby', 'miso', 'hoot', 'digby']) {
      const S = allDone(evening({ lanternGot: true }));
      expect([talk(S, id), talk(S, id)]).toEqual([[who[id]], [who[id]]]);
      for (const [undo, ids] of LEFT[id] || []) {
        const Q = allDone(evening({ lanternGot: true })); undo(Q);
        const want = [who[id], ...ids.map((k) => t(`home.npc.${id}.${k}`))];
        expect([talk(Q, id), talk(Q, id)]).toEqual([want, want]);
      }
    }
  });
  test('no direction of theirs is lost to it: each they give without the Lantern they give with it, in the same words', () => {
    for (const [id, ids] of Object.entries(POINTS)) for (const undo of [() => {}, ...(LEFT[id] || []).map((q) => q[0]), (S) => { Object.assign(S, { rematches: {}, plushies: {}, chests: {}, secrets: {} }); for (const k of Object.keys(S.flags)) if (k.startsWith('gate:')) delete S.flags[k]; }]) {
      const say = (flags) => { const S = allDone(evening(flags)); undo(S); return talkLines(id, S, {}); }, points = ids.map((k) => t(`home.npc.${id}.${k}`));
      expect(say({ lanternGot: true }).slice(1)).toEqual(say({}).filter((l) => points.includes(l)));
    }
  });
  test('where the parade or the shells still wait for a Talk it comes first, once, and their own words follow', () => {
    const lines = story(), who = Object.fromEntries(NPCS.map((n) => [n.id, lines[n.name]]));
    for (const id of ['ribbit', 'clover']) {
      for (const state of [0, 1]) {
        const S = evening({ lanternGot: true }), old = talkLines(id, Object.assign(evening(), { errands: { ...S.errands, [id]: state } }), {});
        S.errands = { ...S.errands, [id]: state };
        expect(old.length).toBeGreaterThan(1);
        expect(talk(S, id)).toEqual([who[id], ...old]);
        expect(talk(S, id)).toEqual(old);
      }
      const S = evening({ lanternGot: true }); S.errands = { ...S.errands, [id]: 2 };
      expect([talk(S, id), talk(S, id)]).toEqual([[who[id]], [who[id]]]);
    }
  });
  test('an instalment Shellby has not told yet still comes before it', () => {
    const S = allDone(evening({ lanternGot: true }));
    for (const k of [1, 2, 3]) delete S.flags['inst:' + k];
    const said = talk(S, 'shellby');
    expect(said).toHaveLength(2);
    expect(said[1]).toBe(story()['Elder Shellby']);
  });
  test('every text id it names is there, and the conditions read known flags', () => {
    for (const e of allDialogue().filter((x) => /\.ch7(\.first)?$/.test(x.id))) { expect(e.lines.every((l) => has(l.t ?? l))).toBe(true); expect(cond(evening({ lanternGot: true }), e.when[0], {})).toBe(true); expect(e.priority).toBe(50); }
    expect(allDialogue().filter((x) => /\.ch7(\.first)?$/.test(x.id))).toHaveLength(8);
  });
});
