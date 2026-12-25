// Chapter 7 "Under the Roots" (S-067; docs/roadmap/bible/story.md#ch7): its scenes against the bible's words and the runner's rules, what watching, skipping
// and quitting leave in the save, the three quest steps and the way to them from every realm on it, the chapter's banner, the act card and the roots
// Wenna's light runs along. The staging is the in-page suite `wenna`; the chapter played through is tests/chapter.mjs ch7. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { apply, test as cond } from '../js/cond.js';
import { loadSave } from '../js/save.js';
import { count, equipped } from '../js/items.js';
import { ACT_CARDS } from '../js/content/cards.js';
import { matchFlag } from '../js/content/flags.js';
import SCENES from '../js/content/scenes/under_roots.js';
import { SceneRun, allScenes, canStart, getScene, keptOnSkip, replayable, stepKind, walkIns, whole } from '../js/scenes.js';
import { QUESTS, advance, hudObjective, questMarker, start } from '../js/quests.js';
import { CHAPTER_T, chapterDue } from '../js/quests-mod.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { nextRealm, wayTo } from '../js/realms/route.js';
import { portalState } from '../js/portals.js';
import { compile } from '../js/realms/dungeon-compile.js';
import UNDER_ROOTS from '../js/realms/dungeons/under_roots.js';
import { has, t } from '../js/text/index.js';

// js/props-interior.js loads js/core.js, which needs a window (as tests/props-interior.test.js does it)
const NAMES = ['window', 'location'];
let before = [], layoutDungeon, pieceTris, ROOTS, ROOT_PIECES;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ layoutDungeon, pieceTris } = await import('../js/props-interior.js'));
  ({ ROOTS, ROOT_PIECES } = await import('../js/props-dungeon.js'));
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ch7 = (flags = {}, more = {}) => { const S = loadSave(JSON.parse(read('tests/fixtures/saves/ch7-start.json')), CFG.seed); Object.assign(S.flags, flags); return Object.assign(S, more); };
const lines = (def) => def.steps.filter((s) => s.say).map((s) => t(s.t));
const NOOK = getScene('ch7-nook'), LANTERN = getScene('ch7-lantern'), BOTTOM = getScene('ch7-wenna-bottom'), KEEP = getScene('ch7-keepsakes');

describe('the four scenes', () => {
  test('what Wenna says is the bible\'s, word for word', () => {
    const md = read('docs/roadmap/bible/story.md').replace(/\s+/g, ' '), ch = md.slice(md.indexOf('<a id="ch7">'), md.indexOf('<a id="act-II">'));
    expect(SCENES.map((s) => [s.id, lines(s).length])).toEqual([['ch7-nook', 2], ['ch7-lantern', 3], ['ch7-wenna-bottom', 5], ['ch7-keepsakes', 0]]);
    for (const l of SCENES.flatMap(lines)) expect([l, ch.includes(l)]).toEqual([l, true]);
    expect(ch).toContain(t('home.toast.keepsakes'));
    expect(ch).toContain(t('item.get.lantern.1'));
    expect(SCENES.every((s) => s.steps.filter((q) => q.say).every((q) => q.say === 'wenna' && q.frame === 'wenna'))).toBe(true);
  });
  test('each is all or nothing, can be skipped and watched again; the three that start where Pip is are asked for there', () => {
    expect(SCENES.map((s) => [whole(s), s.skippable, s.replay])).toEqual(SCENES.map(() => [true, true, true]));
    expect(walkIns().filter((s) => SCENES.includes(s)).map((s) => [s.id, s.realm, s.start])).toEqual([['ch7-nook', 'nook', 'enter:nook'], ['ch7-wenna-bottom', 'under_roots', 'enter:room:r9'], ['ch7-keepsakes', 'nook', 'enter:nook']]);
    expect(UNDER_ROOTS.rooms.map((r) => r.id)).toContain('r9');
  });
  test('when: the Nook\'s once she is awake, the bottom\'s with the Lantern, the shelves\' after the bottom; none while something is going on', () => {
    const on = (def, flags, o = {}) => canStart(def, ch7(flags), { calm: true, realm: def.realm, ...o });
    expect([on(NOOK, {}), on(NOOK, { wennaAwake: false }), on(NOOK, {}, { calm: false })]).toEqual([true, false, false]);
    expect([on(LANTERN, {}), on(BOTTOM, {}), on(BOTTOM, { lanternGot: true })]).toEqual([true, false, true]);
    expect([on(KEEP, { lanternGot: true }), on(KEEP, { lanternGot: true, 'scene:ch7-wenna-bottom': true })]).toEqual([false, true]);
  });
  test('the Lantern: its scene names the chest it lies in, and that chest and no other', () => {
    const c = compile(UNDER_ROOTS), id = LANTERN.chest.slice('under_roots:'.length), e = c.ents[id];
    expect([LANTERN.start, id, e.glyph, e.item]).toEqual(['event:CHEST_OPEN', 'r5:$1', '$', 'lantern']);
    expect(SCENES.filter((s) => s.chest)).toEqual([LANTERN]);
    expect([e.x, e.z]).toEqual([25 * 2 + 1 + 8 - c.size / 2, 20 * 2 + 1 + 8 - c.size / 2]);   // the tile the shots look at
  });
  test('watched to the end or skipped at any step, the save is the same: one Lantern, equipped, with its ability, and lanternGot', () => {
    const run = (cut) => {   // as the runtime does it (js/cutscenes.js): the steps before `cut`, then the skip, then `after`
      const S = ch7(), r = new SceneRun(LANTERN), give = (s) => { if (s.emit === 'item') apply(S, 'give:' + s.id); };
      for (let i = 0; i < cut; i++) { const s = r.next(); apply(S, r.effects(s, S)); give(s); }
      const rest = r.rest();
      for (const s of rest) { if (stepKind(s) === 'flag') apply(S, r.effects(s, S)); else if (keptOnSkip(s)) give(s); }
      apply(S, LANTERN.after);
      return { items: S.items, abilities: S.abilities, flags: S.flags };
    };
    const n = LANTERN.steps.length, end = run(n);
    expect([end.items, end.abilities, end.flags.lanternGot]).toEqual([{ lantern: 1 }, { lantern: true }, true]);
    for (let i = 0; i <= n; i++) expect([i, run(i)]).toEqual([i, end]);
    const S = ch7(); apply(S, LANTERN.after); apply(S, LANTERN.after);
    expect([count(S, 'lantern'), equipped(S)]).toEqual([1, 'lantern']);
  });
  test('watched again: the Lore tab names the realm of every scene; one that looks out of Pip\'s eye says where that is, for when he is in another room', () => {
    for (const d of allScenes().filter(replayable)) expect([d.id, has('ui.realm.' + (d.realm || 'home'))]).toEqual([d.id, true]);
    expect(t('ui.realm.nook')).toBe(REALMS.nook.name);
    expect(SCENES.filter((s) => s.steps.some((q) => q.shot === 'look')).map((s) => s.id)).toEqual(['ch7-nook', 'ch7-lantern']);
    for (const [s, room] of [[NOOK, 'n1'], [LANTERN, 'r5']]) {
      const W = generateRealm(s.realm), [col, row, h] = s.eye.slice(5).split(',').map(Number), x = col * 2 + 1 + 8 - W.half, z = row * 2 + 1 + 8 - W.half;
      expect([s.id, W.dungeon.rooms[W.roomAt(x, z)].id, W.walkable(x, z), h > 0.8 && h < 1.5]).toEqual([s.id, room, true, true]);
    }
  });
  test('the item-get is one page; the shelves say something else to a Pip who has found nothing yet', () => {
    expect(t('item.get.lantern.1')).toBe('You got the Glowbud Lantern! It glows with the Great Tree\'s own light. Hold it up with {tool}.');
    const toast = KEEP.steps.find((s) => s.emit === 'toast'), said = (S) => { const alt = toast.tIf.find(([w]) => cond(S, w)); return alt ? alt[1] : toast.t; };
    expect([said(ch7()), said(ch7({}, { secrets: { acorn: true } }))]).toEqual(['home.toast.keepsakes.none', 'home.toast.keepsakes']);
  });
});

describe('the quest and the way to its steps', () => {
  const Q = QUESTS['mq-ch7'], step = (id) => Q.steps.findIndex((s) => s.id === id);
  test('six steps in the chapter\'s order; each of the three down there is done as its scene ends, not by the event that comes before its flag; one quit in between goes on with whatever comes next', () => {
    expect(Q.steps.map((s) => s.id)).toEqual(['nook', 'lantern', 'rollo', 'wenna', 'nell', 'jetty']);
    const S = ch7({}, { quests: { 'mq-ch7': 1 } });
    expect(advance(S, { type: 'ITEM_GET' })).toEqual([]);
    S.flags.lanternGot = true; expect(advance(S, { type: 'SCENE_END' })[0]).toMatchObject({ step: 2 });
    expect(advance(S, { type: 'BOSS_DEFEATED' })).toEqual([]);
    S.flags.rolloCalm = true; expect(advance(S, { type: 'SCENE_END' })[0]).toMatchObject({ step: 3 });
    S.flags['scene:ch7-wenna-bottom'] = true; expect(advance(S, { type: 'SCENE_END' })[0]).toMatchObject({ step: 4 });
    const cut = ch7({ lanternGot: true, rolloCalm: true }, { quests: { 'mq-ch7': step('rollo') } });   // (quit while the camera looked at the door Sir Rollo opened)
    expect(advance(cut, { type: 'REALM' })[0]).toMatchObject({ step: step('wenna') });
    expect(Q.steps.slice(1, 4).map((s) => [t(s.text), ...s.hint.map((h) => t(h))])).toEqual([
      ['Find what\'s glowing Under the Roots.', 'Follow the little lights in the walls.', 'Take the stair down from your Nook and keep going deeper. The glowing bud is in the middle rooms.'],
      ['Find out what keeps rolling the tunnels flat.', 'Listen for the rumbling.', 'Sir Rollo is in the big round room at the bottom. Hop his rolls and hit him when he\'s curled and stuck.'],
      ['Hear what the Great Tree has to say.', 'She\'s listening, down at the very bottom.', 'Walk into the glowing root chamber past Sir Rollo.']]);
  });
  test('from realm to realm: the root door, the stair, and out again; nothing leads on foot to another isle', () => {
    expect([nextRealm('home', 'under_roots'), nextRealm('nook', 'under_roots'), nextRealm('under_roots', 'home'), nextRealm('nook', 'home'), nextRealm('under_roots', 'nook')]).toEqual(['nook', 'under_roots', 'nook', 'home', 'nook']);
    expect([nextRealm('home', 'home'), nextRealm('sandbox', 'under_roots'), nextRealm('home', 'sandbox'), nextRealm('cloudbell', 'home'), nextRealm('home', 'nowhere')]).toEqual([null, null, null, null, null]);
  });
  test('the Lantern\'s scene is what opens the lighthouse and the two Hollows (S-073, S-075b); from inside them the way to a step is out by their own door', () => {
    const home = generateRealm('home', { seed: CFG.seed }), ids = ['home:lighthouse', 'home:fairyring1', 'home:fairyring2'], states = (S) => ids.map((id) => portalState(home.portals.find((p) => p.id === id), S, { realm: 'home' }));
    const S = ch7({ 'gate:home:hollow1': true, 'gate:home:hollow2': true });   // (the panels down, as js/hollow-mod.js leaves them once the lit Lantern has come near)
    expect(states(S)).toEqual(['hidden', 'hidden', 'hidden']);
    apply(S, new SceneRun(LANTERN).skipRest(S));
    expect(states(S)).toEqual(['open', 'open', 'open']);
    for (const id of ['lighthouse', 'hollow_home_1', 'hollow_home_2']) {
      const W = generateRealm(id), out = W.portals.find((p) => p.to.realm === 'home');
      expect([id, nextRealm(id, 'under_roots'), wayTo(W, S, 'under_roots'), wayTo(W, S, 'home')]).toEqual([id, 'home', { x: out.x, z: out.z }, { x: out.x, z: out.z }]);
    }
  });
  test('the objective line points there from the island, the Nook and the dungeon, and back up to Nell from the bottom by the lift', () => {
    const home = generateRealm('home', { seed: CFG.seed }), nook = generateRealm('nook'), roots = generateRealm('under_roots');
    const at = (W, id, pos = { x: 0, z: 0 }, S = ch7({}, { quests: { 'mq-ch7': step(id) } })) => { const o = hudObjective(S, W.realm, { W, npcs: [], way: (r) => wayTo(W, S, r, pos) }); if (o) expect(!!o.way).toBe(W.realm !== (id === 'nell' ? 'home' : 'under_roots')); return o && [o.text, o.short, o.x, o.z]; };
    const P = (W, id) => { const p = W.portals.find((q) => q.id === id); return [p.x, p.z]; }, E = (id) => [roots.dungeon.ents[id].x, roots.dungeon.ents[id].z];
    const LAN = ['Find what\'s glowing down there', 'Under the Roots'], ROL = ['Find what rolls the tunnels flat', 'The rumbling'], WEN = ['Hear the Great Tree out', 'Great Tree'], NEL = ['Show Nell your Lantern', 'Nell'];
    expect(at(home, 'lantern')).toEqual([...LAN, ...P(home, 'home:rootdoor')]);
    expect(at(nook, 'lantern')).toEqual([...LAN, ...P(nook, 'nook:stair')]);
    expect(at(roots, 'lantern')).toEqual([...LAN, undefined, undefined]);   // somewhere in here: to find it is the point
    expect([at(roots, 'rollo'), at(roots, 'wenna')]).toEqual([[...ROL, ...E('r8:M1')], [...WEN, ...E('r9:I1')]]);
    const heart = { x: E('r9:I1')[0], z: E('r9:I1')[1] }, door = roots.spawns.entry;
    expect([at(roots, 'nell', heart), at(roots, 'nell', door)]).toEqual([[...NEL, ...P(roots, 'under_roots:lift')], [...NEL, ...P(roots, 'under_roots:exit')]]);
    expect(at(nook, 'nell')).toEqual([...NEL, ...P(nook, 'nook:exit')]);
    expect([wayTo(nook, ch7(), 'under_roots') !== null, wayTo(nook, ch7({ wennaAwake: false }), 'under_roots')]).toEqual([true, null]);   // (a way that is shut is none)
  });
  test('the marker on the way to a step in another realm says so: the compass gives it no distance (it would be the door\'s)', () => {
    const nook = generateRealm('nook'), at = (id, realm, W) => { const S = ch7({}, { quests: { 'mq-ch7': step(id) } }); return questMarker(hudObjective(S, realm, { W, npcs: [], way: (r) => wayTo(W, S, r, { x: 0, z: 0 }) })); };
    expect(at('nell', 'nook', nook)).toMatchObject({ kind: 'quest', name: 'Nell', way: true });
    expect(at('rollo', 'under_roots', generateRealm('under_roots')).way).toBeUndefined();
  });
  test('the stair is offered to every player from I.6 on, and to nobody before: a portal into a hidden realm never is', () => {
    const p = generateRealm('nook').portals.find((q) => q.id === 'nook:stair'), door = { id: 'x', needs: null, how: 'use', to: { realm: 'under_roots', spawn: 'entry' } };
    expect([p.verb, p.name, portalState(p, ch7(), { realm: 'nook' }), portalState(door, ch7({ wennaAwake: false }), { realm: 'home' })]).toEqual(['Enter', 'Under the Roots', 'open', 'hidden']);
    expect(portalState({ ...door, to: { realm: 'sandbox', spawn: 'centre' } }, ch7(), { realm: 'home' })).toBe('hidden');
    expect(Object.values(REALMS).filter((R) => !R.debug && (!R.hidden || (R.hiddenTill != null && cond(ch7(), R.hiddenTill)))).map((R) => R.id).sort()).toEqual(['cloudbell', 'duskwick', 'hollow_duskwick_1', 'hollow_duskwick_2', 'hollow_home_1', 'hollow_home_2', 'home', 'lighthouse', 'nook', 'puddles_grotto', 'under_roots']);
  });
});

describe('the chapter\'s banner and the act card', () => {
  test('due once: from the moment chapter 7 is active until its banner has stood; Act I has none', () => {
    const S = ch7({ wennaAwake: false }, { quests: {} });
    expect(chapterDue(S)).toBe(null);
    S.flags.wennaAwake = true; start(S, 'mq-ch7');
    const q = chapterDue(S);
    expect([q.id, t('ui.chapter', { n: q.n }), t(q.title), CHAPTER_T]).toEqual(['mq-ch7', 'Chapter 7', 'Under the Roots', 3]);
    S.flags['seen:banner.mq-ch7'] = true;
    expect([chapterDue(S), matchFlag('seen:banner.mq-ch7').kind]).toEqual([null, 'seen']);
    expect(chapterDue(ch7({}, { quests: { 'mq-ch7': 'done' } }))).toBe(null);
  });
  test('the bloom\'s card is the end of an act, as the bible\'s table has it; nothing the game says is the old one', () => {
    const row = read('docs/roadmap/bible/story.md').split('\n').find((l) => l.startsWith('| `act1` |')).split('|').map((s) => s.trim());
    expect(ACT_CARDS.act1).toEqual({ et: row[3], es: row[4], ex: row[5], art: 'ending_art' });
    for (const f of new Bun.Glob('**/*.js').scanSync(new URL('../js', import.meta.url).pathname)) expect([f, /Thanks for playing|yours to explore/.test(read('js/' + f))]).toEqual([f, false]);
  });
});

describe('the roots her light runs along', () => {
  const W = generateRealm('under_roots');
  test('part of the dressing: placed at the chest and at the heartwood, one of each; no new wall, thing or collider', () => {
    const E = W.dungeon.ents, L = layoutDungeon(W).filter((p) => Object.hasOwn(ROOT_PIECES, p.piece));
    expect(L.map((p) => [p.piece, p.x, p.y, p.z, p.dress])).toEqual([['spark_root', E['r5:$1'].x, E['r5:$1'].y, E['r5:$1'].z, true], ['spiral_root', E['r9:I1'].x, E['r9:I1'].y, E['r9:I1'].z, true]]);
    for (const [k, d] of Object.entries(ROOT_PIECES)) expect([k, pieceTris(k) > 100 && pieceTris(k) <= d.tris]).toEqual([k, true]);
    expect(() => compile({ ...UNDER_ROOTS, dress: { roots: [{ piece: 'spark_root', ent: 'r5:$9' }] } })).toThrow(/unknown entity r5:\$9/);
  });
  test('the spark comes 2 m down onto the lid; the other leaves the heartwood\'s foot, lies on the floor all the way and goes out at the east wall', () => {
    const a = ROOTS.spark_root.pts, b = ROOTS.spiral_root.pts, k = W.dungeon.ents['r9:I1'];
    expect(a[0][1] - a.at(-1)[1]).toBeGreaterThan(2);
    expect(Math.abs(a.at(-1)[1] - 1.05)).toBeLessThan(0.1);   // (chest_big is 1.05 m high)
    for (const [x, y, z] of b.slice(1, -2)) expect([x, Math.abs(k.y + y - W.hAt(k.x + x, k.z + z)) < 0.12, W.roomAt(k.x + x, k.z + z) >= 0 && W.dungeon.rooms[W.roomAt(k.x + x, k.z + z)].id]).toEqual([x, true, 'r9']);
    const end = b.at(-1), t0 = (x) => W.dungeon.tiles.cls[W.tileAt(k.x + x, k.z + end[2])];
    expect([t0(end[0] - 0.3) === t0(end[0] + 0.3), W.walkable(k.x + end[0] + 0.3, k.z + end[2])]).toEqual([false, false]);
  });
});
