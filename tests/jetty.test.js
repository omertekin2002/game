// Nell's Jetty (S-068b): Mayor Ribbit's call and his speech (js/content/scenes/home.js ch7-jetty against story.md), chapter 7's last step, who stands where (js/content/folk.js PLACES), what
// Nell says while the lands are behind fog, the portal that sails and the kit's models. Where the jetty is on the island: tests/world.test.js; the chart's rules: tests/chart.test.js. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Box3, BufferAttribute, Vector3 } from 'three';
import { CFG, NPCS } from '../js/data.js';
import { test as cond } from '../js/cond.js';
import { generateRealm } from '../js/realms/index.js';
import { FOLK, PLACES, personSpot } from '../js/content/folk.js';
import { atStep } from '../js/content/quests/home.js';
import { matchFlag } from '../js/content/flags.js';
import { PRI, afterTalk, allDialogue, pick, talkLines } from '../js/dialogue.js';
import { QUESTS, advance, hudObjective, reopen, stepOf } from '../js/quests.js';
import { SceneRun, staged, canStart, getScene, isSceneEvent, sceneSeen, stepKind, walkIns, whole } from '../js/scenes.js';
import { apply } from '../js/cond.js';
import { give } from '../js/items.js';
import { loadSave } from '../js/save.js';
import { portalState } from '../js/portals.js';
import { t } from '../js/text/index.js';
import { deckInk, kitBollard, kitJettyPlank, kitJettyPost, lampHook, netCrate, pinnedNote, triangles } from '../js/props-kit.js';
import { DANDELION, dandelionModel } from '../js/props.js';
import { worldAll } from './lib/world-cache.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const STEP = QUESTS['mq-ch7'].steps.findIndex((s) => s.id === 'jetty'), W = { ...worldAll(CFG.seed), realm: 'home' };
/** act1-bloomed with I.6 and the Lantern behind it, chapter 7 at its step `jetty` */
const waiting = (flags = {}) => {
  const S = loadSave(JSON.parse(read('tests/fixtures/saves/act1-bloomed.json')), CFG.seed);
  Object.assign(S.flags, { bloomDusk: true, nellHome: true, wennaAwake: true, 'scene:i6-wenna-wakes': true, 'inst:1': true, 'inst:2': true, 'inst:3': true, 'met:nell': true, 'seen:home.nell.lantern': true,
    lanternGot: true, rolloCalm: true, 'scene:ch7-wenna-bottom': true }, flags);
  give(S, 'lantern');
  S.quests['mq-ch7'] = STEP; S.visited = { ...S.visited, 'nook:n1': true };
  return S;
};
const say = (S, npc, ctx = {}) => talkLines(npc, S, { realm: 'home', ...ctx });

describe('Mayor Ribbit\'s call', () => {
  const CALL = 'Ah, Pip! Nell says we need a jetty. I have been about to build it for years. To the beach below the lighthouse! There will be a speech.';
  test('from chapter 7\'s step on and until the jetty stands it is his whole Talk, before his parade and the Lantern', () => {
    const S = waiting({ lanternGot: true });
    for (const state of [0, 1, 2]) { S.errands = { ...S.errands, ribbit: state }; delete S.flags['seen:home.ribbit.jetty']; const L = say(S, 'ribbit'); expect(L.at(-1)).toBe(CALL); expect(L.length).toBe(state === 2 ? 1 : 2); }
    const p = pick('ribbit', S, { realm: 'home' });
    expect([p.main.id, p.main.priority, p.main.errand]).toEqual(['home.ribbit.jetty', PRI.MAIN, false]);   // (errand false: it neither begins nor ends the parade, js/interact.js talkTo)
    afterTalk(p, S);
    expect(S.flags['seen:home.ribbit.jetty']).toBe(true);
    expect(say(S, 'ribbit')).toContain(CALL);
    // on the beach, where he waits, he says for what (js/data.js REGIONS 3: the Shores)
    const there = pick('ribbit', S, { realm: 'home', region: 3 });
    expect([there.main.id, there.main.errand, say(S, 'ribbit', { region: 3 })]).toEqual(['home.ribbit.jettyWait', false, [t('home.npc.ribbit.jetty.wait')]]);
    expect([t('home.npc.ribbit.jetty.wait').includes('old posts'), say(S, 'ribbit', { region: 0 })]).toEqual([true, [CALL]]);
    S.quests['mq-ch7'] = STEP - 1; expect(say(S, 'ribbit')).not.toContain(CALL);
    S.quests['mq-ch7'] = 'done'; S.flags.jettyOpen = true; expect(say(S, 'ribbit')).not.toContain(CALL);
  });
  test('no other entry of the tables leaves an errand alone', () => expect(allDialogue().filter((e) => e.errand !== undefined).map((e) => e.id)).toEqual(['home.ribbit.jetty', 'home.ribbit.jettyWait']));
});

describe('who stands where (PLACES)', () => {
  const nell = FOLK.find((n) => n.id === 'nell'), ribbit = NPCS.find((n) => n.id === 'ribbit'), at = (def, S, h, w = W) => personSpot(w, def, S, { hour: h });
  test('he waits on the beach from his call until his speech', () => {
    const S = waiting();
    expect(at(ribbit, S, 12)).toBe(W.npcSpots.ribbit);
    S.flags['seen:home.ribbit.jetty'] = true;
    expect(at(ribbit, S, 12)).toBe(W.jetty.stage.ribbit);
    expect(at(ribbit, S, 12, { ...W, jetty: null })).toBe(W.npcSpots.ribbit);   // (an island without a beach for it)
    expect(at(ribbit, S, 12, { ...W, realm: 'nook', npcSpots: {} })).toBeNull();
    S.flags.jettyOpen = true;
    expect(at(ribbit, S, 12)).toBe(W.npcSpots.ribbit);
  });
  test('Nell is on the jetty from 05:00 to 18:00 once it stands, else at her door', () => {
    const S = waiting(), door = W.spots[0], jetty = W.spots[1];
    expect([4, 12, 20].map((h) => at(nell, S, h).id)).toEqual([door.id, door.id, door.id]);
    S.flags.jettyOpen = true;
    expect([4.99, 5, 12, 17.99, 18, 23].map((h) => at(nell, S, h).id)).toEqual([door.id, jetty.id, jetty.id, jetty.id, door.id, door.id]);
    expect(personSpot(W, nell, { ...S, tod: 0.5 }).id).toBe(jetty.id);   // (no hour given: the save's)
    expect(at(nell, S, 12, { ...W, realm: 'nook' })).toBeNull();
  });
  test('every place is one of the island\'s, and its conditions read known flags', () => {
    for (const [id, list] of Object.entries(PLACES)) for (const p of list) {
      expect({ id, known: [...NPCS, ...FOLK].some((n) => n.id === id), there: p.stage ? !!W.jetty.stage[p.stage] : (p.spot.startsWith('home:') ? W : generateRealm(p.spot.split(':')[0])).spots.some((s) => s.id === p.spot) }).toEqual({ id, known: true, there: true });
      for (const a of [].concat(p.when)) { const m = /^!?flag:(.+)$/.exec(a); if (m) expect(matchFlag(m[1])).not.toBeNull(); }
    }
  });
});

describe('the speech', () => {
  const D = getScene('ch7-jetty');
  test('story.md\'s four lines, word for word, by whom it says', () => {
    const s = read('docs/roadmap/bible/story.md'), at = s.indexOf('**The jetty (step 5).**'), rows = s.slice(at, s.indexOf('**Before Duskwick ships**', at)).split('\n').filter((l) => /^\| \d/.test(l)).map((l) => l.split('|').map((c) => c.trim()));
    const who = { ribbit: 'Mayor Ribbit', nell: 'Nell Pelliwick' };
    expect(rows).toHaveLength(4);
    expect(D.steps.filter((x) => x.say).map((x) => [who[x.say], t(x.t)])).toEqual(rows.map((r) => [r[2], r[3]]));
  });
  test('it starts where Pip steps, within 8 m of the root, at chapter 7\'s step and in peace; all or nothing', () => {
    expect([D.start, D.r, D.replay, D.skippable, whole(D), staged(D), walkIns().includes(D), D.shoo]).toEqual(['enter:w:jetty', 8, true, true, true, true, true, true]);   // (shoo: the crabs of the Shores do not hold it up)
    const S = waiting();
    expect([canStart(D, S, { calm: true }), canStart(D, S, { calm: false })]).toEqual([true, false]);
    for (const patch of [{ quests: { 'mq-ch7': STEP - 1 } }, { flags: { ...S.flags, jettyOpen: true } }]) expect(canStart(D, { ...S, ...patch }, { calm: true })).toBe(false);
  });
  test('everybody is placed in the dark and sent back in the dark', () => {
    const i = (f) => D.steps.findIndex(f), out = i((s) => s.fade === 'out'), shown = i((s) => s.fade === 'in'), last = D.steps.findLastIndex((s) => s.fade === 'out');
    const placed = D.steps.map((s, k) => [s, k]).filter(([s]) => s.emit === 'warp' || s.emit === 'spawn').map(([s, k]) => { expect(k > out && k < shown).toBe(true); return s.who || s.actor; });
    const sent = D.steps.map((s, k) => [s, k]).filter(([s]) => s.emit === 'despawn').map(([s, k]) => { expect(k > last).toBe(true); return s.actor; });
    expect(placed).toEqual(['pip', 'ribbit', 'nell', 'clover', 'duck1', 'duck2', 'duck3', 'duck4', 'duck5', 'pinch']);
    expect(sent).toEqual(placed.slice(1));
    for (const s of D.steps) { if (s.emit) expect(isSceneEvent(s.emit)).toBe(true); for (const k of ['at', 'from', 'face']) { const m = /^w:(.+)$/.exec(s[k] || ''); if (m) { const o = m[1].split('.').reduce((v, q) => v && v[q], W); expect({ a: s[k], ok: Number.isFinite(o && o.x) }).toEqual({ a: s[k], ok: true }); } } }
  });
  test('the picture cuts to Captain Pinch and back: a turn of the camera down from the lighthouse tips the horizon', () => {
    const k = D.steps.findIndex((s) => s.shot && s.at === 'actor:pinch'), back = D.steps.slice(k + 1).find((s) => s.shot);
    expect([D.steps[k].dur, back.at, back.dur]).toEqual([0, 'npc:ribbit', 0]);
  });
  test('the jetty is built behind the white, with the croak and the five ducks; there is one hop a quack', () => {
    const k = D.steps.map((s) => s.emit || (s.flag && 'flag') || (s.fade && 'fade ' + s.fade) || stepKind(s)), w = k.indexOf('fade white');
    expect(k.slice(w, w + 5)).toEqual(['fade white', 'flag', 'jetty.build', 'sfx.croak', 'sfx.duckRipple']);
    expect(D.steps.filter((s) => s.anim === 'hop')).toHaveLength(5);
    expect(read('js/audio.js')).toMatch(/duckRipple: function \(t\) \{ for \(var i = 0; i < 5; i\+\+\) T\(\{ t: t \+ i \* 0\.12, f: 520, f1: 380, d: 0\.12, v: 0\.06, type: 'square', lp: 1800 \}\)/);
  });
  test('watched or skipped at any step, the save comes to the same; a replay changes nothing', () => {
    const end = (n) => { const S = waiting(), run = new SceneRun(D); for (let i = 0; i < n; i++) { const s = run.next(); if (s) apply(S, run.effects(s, S)); } apply(S, n < D.steps.length ? run.skipRest(S) : D.after); apply(S, ['set:scene:' + D.id]); const q = advance(S, { type: 'SCENE_END' }); return JSON.stringify([S, q]); };
    const watched = end(D.steps.length);
    for (let n = 0; n < D.steps.length; n++) expect({ n, same: end(n) === watched }).toEqual({ n, same: true });
    const [S, q] = JSON.parse(watched);
    expect([S.flags.jettyOpen, S.flags.ch7, S.quests['mq-ch7'], sceneSeen(D, S)]).toEqual([true, true, 'done', true]);
    expect(q).toEqual([{ type: 'QUEST', id: 'mq-ch7', step: 'done', done: true, effects: [{ ev: 'flag', key: 'ch7', value: true }] }]);
    const R = new SceneRun(D, { replay: true });
    expect(R.steps.flatMap((s) => R.effects(s, {}))).toEqual([]);
  });
});

describe('chapter 7, step jetty', () => {
  test('it is the chapter\'s last: after it `ch7` is set, and the chapter does not open again', () => {
    expect([STEP, atStep('mq-ch7', 'jetty')]).toEqual([QUESTS['mq-ch7'].steps.length - 1, `quest:mq-ch7>=${STEP}`]);
    const S = waiting({ jettyOpen: true });
    expect(advance(S, { type: 'TALK_END' })).toEqual([]);
    expect(advance(S, { type: 'SCENE_END' })[0]).toMatchObject({ id: 'mq-ch7', done: true });
    expect([S.flags.ch7, reopen(S)]).toEqual([true, []]);
  });
  test('the objective line and the compass, to the old posts; a save that had finished the chapter without it goes on there', () => {
    const S = waiting();
    expect(hudObjective(S, 'home', { W })).toEqual({ id: 'quest-mq-ch7', quest: 'mq-ch7', text: 'Meet Ribbit below the lighthouse', short: 'The beach', x: W.jetty.x, z: W.jetty.z });
    S.quests['mq-ch7'] = 'done';
    expect([reopen(S), stepOf(S, 'mq-ch7')]).toEqual([['mq-ch7'], STEP]);
  });
});

test('Nell, once the jetty stands: the fog while every land is behind it, her readiness when one is not; after chapter 8 neither', () => {
  const FOG = 'The fog\'s thick past the reef this season. When it lifts, we sail. I\'ll know before you do.', READY = 'Lamp\'s on the mast. She\'s ready when you are.';
  const S = waiting({ jettyOpen: true, ch7: true });
  expect([say(S, 'nell', { tbc: true }), say(S, 'nell', { tbc: false })]).toEqual([[FOG], [READY]]);
  expect(say(waiting(), 'nell', { tbc: true })).not.toContain(FOG);
  S.flags.ch8 = true;
  expect(say(S, 'nell', { tbc: true }).some((l) => l === FOG || l === READY)).toBe(false);
  expect([cond({}, 'tbc', { tbc: true }), cond({}, 'tbc', {}), cond({}, '!tbc', {})]).toEqual([true, false, true]);
});

test('the portal that sails: hidden until jettyOpen, open after it, though it leads to no realm', () => {
  const p = W.jetty.portal;
  expect([portalState(p, { flags: { wennaAwake: true } }), portalState(p, { flags: { jettyOpen: true } })]).toEqual(['hidden', 'open']);
});

describe('the models', () => {
  test('the kit\'s pieces keep to their budgets, and the whole jetty to 2,400 triangles', () => {
    const n = Object.fromEntries(Object.entries({ plank: kitJettyPlank(), post: kitJettyPost(), bollard: kitBollard(), crate: netCrate(), hook: lampHook(1, 0), note: pinnedNote(0.9) }).map(([k, b]) => [k, triangles(b.build().geo)]));
    expect([n.plank <= 60, n.post <= 40, n.bollard <= 80]).toEqual([true, true, true]);
    const J = W.jetty.items, posts = J.filter((i) => i.kind === 'pile' || i.kind === 'mooring').length, planks = J.filter((i) => i.deck).reduce((s, i) => s + Math.max(1, Math.round((i.deck.bz - i.deck.az) / 1.8)), 0);
    const ropes = J.filter((i) => i.kind === 'pile').length - 2 + 1;   // between the posts of a side, and the boat's
    const all = planks * n.plank + 4 + posts * n.post + 2 * n.bollard + n.crate + n.hook + ropes * 24;
    expect({ all, ok: all <= 2400 }).toEqual({ all, ok: true });   // (4: the T-head's board is shut at both ends)
    for (const end of [1, -1]) {
      const g = kitJettyPlank(end).build().geo, N = g.attributes.normal, P = g.attributes.position;
      expect(triangles(g)).toBe(n.plank + 2);
      expect(Array.from({ length: N.count }, (_, i) => i).filter((i) => Math.abs(Math.abs(P.getX(i)) - 1.12) < 1e-3 && Math.abs(N.getZ(i)) > 0.9).map((i) => Math.sign(N.getZ(i)))).toEqual(Array(6).fill(end));
    }
  });
  test('the planks have no ink of their own, only the deck\'s outer edge has: a line round each made one black slab of it from 8 m on', () => {
    expect(kitJettyPlank().ol).toEqual([]);
    // a ramp, a run and a wider head: a closed hull with its faces outward, from end to end, as wide as the widest planks
    const g = deckInk([{ z: -3, y: 0.5, w: 2.4 }, { z: 0, y: 1.3, w: 2.4 }, { z: 22, y: 1.3, w: 2.4 }, { z: 22, y: 1.3, w: 4 }, { z: 26, y: 1.3, w: 4 }]), P = g.attributes.position, I = g.index.array, v = (i) => new Vector3().fromBufferAttribute(P, i);
    let volume = 0; const edges = new Map();
    for (let i = 0; i < I.length; i += 3) { volume += v(I[i]).dot(v(I[i + 1]).cross(v(I[i + 2]))) / 6; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const e = [I[i + a], I[i + b]], k = e.join(); edges.set(k, (edges.get(k) || 0) + 1); } }
    expect(volume).toBeCloseTo((25 * 2.44 + 4 * 4 * (2.44 / 2.4)) * 0.09, 2);
    expect([...edges].every(([k, n]) => n === 1 && edges.has(k.split(',').reverse().join()))).toBe(true);
    const b = new Box3().setFromBufferAttribute(P); expect([b.min.x, b.max.x, b.min.z, b.max.z].map((n) => +n.toFixed(3))).toEqual([-2.033, 2.033, -3, 26]);
  });
  test('the Dandelion: 5.5 x 2.0 m, a 6 m mast, at most 2,500 triangles, her deck over the waves; the sail and her name on both bows have a place on the painted cloth', () => {
    const { body, cloth } = dandelionModel(), b = new Box3().setFromBufferAttribute(new BufferAttribute(body.geo.attributes.position.array, 3)), uv = cloth.attributes.uv.array, P = cloth.attributes.position;
    expect(triangles(body.geo) + triangles(cloth)).toBeLessThanOrEqual(2500);
    expect(b.max.x - b.min.x).toBeCloseTo(DANDELION.beam, 0);
    expect([b.max.y > 6 && b.max.y < 6.2, b.min.y > -0.7, DANDELION.deck > 0.12 + 0.135]).toEqual([true, true, true]);   // (the bob, and the highest wave)
    expect(uv.every((v) => v >= 0 && v <= 1)).toBe(true);
    // her name reads from bow to stern on neither side backwards: u grows toward the viewer's right
    const name = Array.from({ length: P.count }, (_, i) => i).filter((i) => uv[i * 2] > 0.5), sides = [1, -1].map((s) => name.filter((i) => Math.sign(P.getX(i)) === s));
    expect(sides.map((l) => l.length)).toEqual([6, 6]);
    for (const [k, l] of sides.entries()) { const lo = l.reduce((a, i) => (uv[i * 2] < uv[a * 2] ? i : a)), hi = l.reduce((a, i) => (uv[i * 2] > uv[a * 2] ? i : a)); expect(Math.sign(P.getZ(hi) - P.getZ(lo))).toBe(k ? 1 : -1); }
  });
});
