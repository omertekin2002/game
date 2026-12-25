// The Lamp Round (S-091b; docs/roadmap/bible/story.md#set-pieces, steps/M09-M12.md): where Wickhaven's eight stilt lamps stand and what of the land moves for them, what each one lit does to the save, to
// the quest's line and to the moths, who says what, the scene at the end, and a save that was past Granny Wick before there was a round. What is seen and heard is the in-page suite `duskwick`'s; the whole
// of it by inputs, tests/chapter.mjs ch8. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CFG } from '../js/data.js';
import { apply, test as cond } from '../js/cond.js';
import { matchFlag } from '../js/content/flags.js';
import { personOf, personSpot } from '../js/content/folk.js';
import { pick, talkLines } from '../js/dialogue.js';
import { ALL, LAMP, burnAt, lampsLit, lightLamp, nextLamp, roundOn, settle } from '../js/lamp-round.js';
import { askHint } from '../js/hints.js';
import { JETTY_LAMP } from '../js/props-kit.js';
import { QUESTS, advance, hudObjective, stepNow, stepText, stepVars } from '../js/quests.js';
import { generateRealm } from '../js/realms/index.js';
import { LAMPS, LONG_DOOR, awake, lampFlag } from '../js/realms/duskwick/stories.js';
import { RATES } from '../tools/hours.mjs';
import { LONG, longHouseDoor } from '../js/realms/props/duskwick-landmarks.js';
import { SceneRun, canStart, getScene, sceneSeen, whole } from '../js/scenes.js';
import { freshState, loadSave } from '../js/save.js';
import { t } from '../js/text/index.js';
import { attachPost } from '../js/world-post.js';
import { shapeDist } from '../js/world-collide.js';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const W = generateRealm('duskwick'), P = generateRealm('duskwick'); attachPost(P);
const marks = W.storyMarks, deck = (id) => W.bridges.find((b) => b.id === id);
/** a save in chapter 8 at `step`, with the lamps `lit` burning */
const S = (step = 1, lit = [], flags = {}) => {
  const s = { ...freshState(CFG.seed), introDone: true, ending: true, seeds: { woods: 2, peaks: 2, shores: 2 }, flags: { wennaAwake: true, nellHome: true, lanternGot: true, jettyOpen: true, ch7: true }, items: { lantern: 1 }, quests: { 'mq-ch7': 'done', 'mq-ch8': step } };
  for (const n of lit) lightLamp(s, n);
  Object.assign(s.flags, flags);
  return s;
};
const EIGHT = LAMPS.map((l) => l.n), at = { realm: 'duskwick', hour: 12 };
const step = read('docs/roadmap/steps/M09-M12.md'), spec = step.slice(step.indexOf('### S-091b'), step.indexOf('<a id="s-092">')).replace(/\s+/g, ' ');
const SCENE = getScene('ch8-lampround'), GRANNY = getScene('ch8-granny');

describe('the eight lamps', () => {
  test('one record each, from the jetty round to the Long House, on the planks by a rail, 2 m at most from the step\'s point where there is a deck', () => {
    expect(marks.map((m) => [m.id, m.kind, m.n])).toEqual(EIGHT.map((n) => ['duskwick:lamp-' + n, 'lamp', n]));
    for (const [i, m] of marks.entries()) {
      const row = LAMPS[i];
      expect([m.id, m.x, m.z, m.y]).toEqual([m.id, ...row.at, 1.6]);
      expect(spec).toContain(`(${row.near.join(', ').replace(/-/g, '−')})`);
      // as near to that point as its post can stand on a deck
      let nearest = Infinity;
      for (let x = row.near[0] - 7; x <= row.near[0] + 7; x += 0.25) for (let z = row.near[1] - 7; z <= row.near[1] + 7; z += 0.25) if (W.bridgeAt(x, z) !== null) nearest = Math.min(nearest, Math.hypot(x - row.near[0], z - row.near[1]));
      expect([m.id, Math.hypot(m.x - row.near[0], m.z - row.near[1]) <= nearest + 4.3]).toEqual([m.id, true]);
    }
  });
  test('each leaves the way free: nothing of it stands in a door, on a spawn, by a villager or in the middle of a walk, and Pip gets to it', () => {
    for (const m of marks) {
      for (const id in W.npcSpots) expect([m.id, id, Math.hypot(W.npcSpots[id].x - m.x, W.npcSpots[id].z - m.z) > 1.5]).toEqual([m.id, id, true]);
      const round = Array.from({ length: 24 }, (_, k) => [m.x + Math.sin((k / 12) * Math.PI) * 1.5, m.z + Math.cos((k / 12) * Math.PI) * 1.5]);
      expect([m.id, round.some(([x, z]) => W.bridgeAt(x, z) !== null && P.walkable(x, z) && !P.collidersSome(x, z, 0.45, (c) => c.body !== false && !c.below && c.y1 > 1.7 && shapeDist(c, x, z) < 0.42))]).toEqual([m.id, true]);
    }
    // beside the post there is room to pass on every deck it stands on: 1 m and more of its width
    for (const [n, id] of [[3, 'west'], [5, 'north'], [7, 'east']]) {
      const m = marks[n - 1], b = deck(id), off = Math.abs((m.x - b.ax) * b.dz - (m.z - b.az) * b.dx);
      expect([n, off > 1 && off < b.w / 2, b.w / 2 + off - JETTY_LAMP.s * 0.35 > 2]).toEqual([n, true, true]);
    }
  });
  test('the first is the jetty\'s own lamp; the other seven are posts like it, solid once the land is played', () => {
    const jetty = W.beacons.find((b) => b.id === 'duskwick:jetty-lamp');
    expect([marks[0].post, marks[0].x, marks[0].z, marks[0].solid]).toEqual([jetty.id, jetty.x, jetty.z, undefined]);
    expect(marks.slice(1).map((m) => [m.post, m.solid.r, m.solid.h])).toEqual(Array(7).fill([undefined, 0.14, 3.2]));
    expect(P.colliders.filter((c) => /^duskwick:lamp-/.test(c.post || '')).map((c) => [c.post, +(c.y1 - 1.6).toFixed(2)])).toEqual(marks.slice(1).map((m) => [m.id, 3.2]));
  });
  test('Use on each, and a knock at the Long House\'s door, before its painted one', () => {
    const uses = W.interact.filter((i) => i.lamp);
    expect(uses.map((u) => [u.kind, u.lamp, u.x, u.z, t(u.name), t(u.no)])).toEqual(marks.map((m) => ['kindle', m.id, m.x, m.z, 'Lamp', 'The lamp wants a flame.']));
    const door = W.interact.find((i) => i.house === 'Long'), house = W.props.find((p) => p.type === 'duskwick_long_house');
    expect([door.x, door.z, door.name, t(door.say)]).toEqual([LONG_DOOR.x, LONG_DOOR.z, 'Long House', 'No answer. Somebody inside is snoring, very politely.']);
    expect(Math.hypot(door.x - house.x, door.z - (house.z - LONG.round - 4.62))).toBeLessThan(0.3);
    expect(spec).toContain('No answer. Somebody inside is snoring, very politely.');
  });
  test('nothing else of the land moves for them: without the pass every list, the walk grid and the reach are the same', () => {
    const bare = generateRealm('duskwick', { placeIsleStories: false }), list = (w) => JSON.stringify([w.waystones, w.chests, w.secrets, w.gates, w.acorns, w.vistas, w.logs, w.bottles, w.curios, w.npcSpots, w.spots, w.beacons, w.portals, w.spawns, w.props.length, w.deco.length, w.colliders.length]);
    expect([bare.storyMarks, bare.interact.length]).toEqual([undefined, W.interact.length - 9]);
    expect(list(bare)).toBe(list(W));
    for (const k of ['H', 'walk', 'reach']) expect(Buffer.compare(Buffer.from(W[k].buffer), Buffer.from(bare[k].buffer))).toBe(0);
    expect(JSON.stringify(generateRealm('duskwick').storyMarks)).toBe(JSON.stringify(marks));
  });
});

describe('the round', () => {
  const order = [3, 8, 1, 6, 2, 7, 5, 4];
  test('each lamp counts once, for good, in any order; the journal and the line count along, and point at the nearest that is cold', () => {
    const s = S(), Q = QUESTS['mq-ch8'].steps[1], cold = () => marks.filter((m) => !s.flags[lampFlag(m.n)]);
    expect([Q.id, stepNow(s, Q).id, stepNow(s, Q).minutes]).toEqual(['meet', 'lampround', 8]);
    for (const [i, n] of [...order, 0].entries()) {
      const from = { x: -8, z: 128 }, to = nextLamp(cold(), from.x, from.z), now = stepNow(s, Q);
      expect(hudObjective(s, 'duskwick', { W: { ...W, lampNext: to }, npcs: [] })).toMatchObject(to ? { text: `Relight the stilt lamps (${i}/8)`, short: 'Stilt lamp', x: to.x, z: to.z } : { text: 'Relight the stilt lamps (8/8)' });
      expect(t(stepText(s, now, 'text'), stepVars(s, now))).toBe(`Relight Wickhaven's stilt lamps (${i}/8).`);
      if (!n) break;
      expect([lightLamp(s, n), lightLamp(s, n), s.flags['cc.lamps'], lampsLit(s)]).toEqual([i + 1, 0, i + 1, i + 1]);
      expect(advance(s, { type: 'PUZZLE' })).toEqual([]);   // (the step waits for Granny Wick)
    }
    for (const k of Object.keys(s.flags)) expect([k, matchFlag(k) !== null]).toEqual([k, true]);
    expect([1, 2].map((level) => askHint(s, { questId: 'mq-ch8', level }).text)).toEqual(['The lamps along the deck walk are dark, and so are the moths.', 'Walk the deck walk from the jetty with the Lantern lit and press {interact} at each dark lamp post.']);
    for (const l of [1, 2]) expect(spec).toContain(askHint(s, { questId: 'mq-ch8', level: l }).text);
    // from the end of the round on the step is itself again
    s.flags['cc.lampRound'] = true;
    expect([stepNow(s, Q).id, hudObjective(s, 'duskwick', { W, npcs: [] }).text]).toEqual(['meet', 'Find out why the town is sleepy']);
  });
  test('the next lamp: the nearest, held on to until another is 2 m nearer, so that the compass does not flicker half way', () => {
    const a = { x: 0, z: 0 }, b = { x: 10, z: 0 };
    expect([nextLamp([a, b], 4, 0), nextLamp([a, b], 5.5, 0, a), nextLamp([a, b], 6.5, 0, a), nextLamp([b], 0, 0, a), nextLamp([], 0, 0, a)]).toEqual([a, a, b, b, null]);
  });
  test('its minutes are what it takes at the model\'s own rates: from lamp to lamp as Flick leads, her two lines and a word with each of the five who wake in the town', () => {
    let at = W.spawns.jetty, left = [...marks], way = 0; const order = [];
    while (left.length) { const l = nextLamp(left, at.x, at.z); way += Math.hypot(l.x - at.x, l.z - at.z); order.push(l.n); left = left.filter((q) => q !== l); at = l; }
    expect(order).toEqual(EIGHT);
    const talks = 2 + new Set(LAMPS.flatMap((l) => l.wakes)).size;
    expect(Math.abs(QUESTS['mq-ch8'].steps[1].before[0].minutes - (way / RATES.pace / 60 + talks * RATES.talk))).toBeLessThan(0.5);
  });
  test('it is on from his arrival until its scene has played', () => {
    expect([roundOn(S(0)), roundOn(S(1)), roundOn(S(1, EIGHT)), roundOn(S(1, EIGHT, { 'cc.lampRound': true })), roundOn(S(2)), roundOn(S('done')), roundOn(null)]).toEqual([false, true, true, false, false, false, false]);
  });
  test('a save past Granny Wick already has the town lit, silently, once; one that is not is left alone', () => {
    for (const q of [2, 4, 'done']) {
      const s = S(q);
      expect([settle(s), s.flags['cc.lamps'], lampsLit(s), s.flags['cc.lampRound'], settle(s)]).toEqual([true, 8, 8, true, false]);
      expect(stepNow(s, QUESTS['mq-ch8'].steps[1]).id).toBe('meet');
      expect(sceneSeen(SCENE, s)).toBe(true);
      expect(JSON.stringify(loadSave(JSON.parse(JSON.stringify(s)), CFG.seed).flags)).toBe(JSON.stringify(s.flags));
    }
    for (const s of [S(0), S(1), S(1, [2])]) { const was = JSON.stringify(s); expect([settle(s), JSON.stringify(s)]).toEqual([false, was]); }
  });
  test('they burn low by day and up from 17:24 on, one after the other, until the morning', () => {
    expect(spec).toContain('17:24');
    expect(EIGHT.map((n) => burnAt(12, n))).toEqual(Array(8).fill(LAMP.low));
    expect([17.39, 17.4, 17.4 + LAMP.each * 3.5, 17.7, 23, 3, 7.1].map((h) => EIGHT.filter((n) => burnAt(h, n) === 1).length)).toEqual([0, 1, 4, 8, 8, 8, 8]);
    expect(EIGHT.filter((n) => burnAt(8, n) === 1)).toEqual([]);
  });
});

describe('who wakes, and what they say', () => {
  const say = (id, s) => talkLines(id, s, at);
  test('each lamp wakes the two moths whose places are nearest to it, but the first, which leaves Taper to the second; so in the order of the walk five of the eight wake somebody new, whom the look goes to; the bather far off wakes with the last', () => {
    const near = (m) => Object.entries(W.npcSpots).filter(([id]) => /^wickling_/.test(id)).sort((a, b) => Math.hypot(a[1].x - m.x, a[1].z - m.z) - Math.hypot(b[1].x - m.x, b[1].z - m.z)).slice(0, 2).map(([id]) => id.slice(9));
    for (const [i, m] of marks.entries()) expect([m.id, [...LAMPS[i].wakes].sort()]).toEqual([m.id, i ? near(m).sort() : [near(m)[0]]]);
    const known = new Set(), fresh = LAMPS.map((l) => { const n = l.wakes.filter((id) => !known.has(id)); l.wakes.forEach((id) => known.add(id)); return n.join(); });
    expect(fresh).toEqual(['dimmity', 'taper', '1', '', 'mallow', '', '2', '']);
    for (const [i, id] of fresh.entries()) if (id) expect(LAMPS[i].wakes[0]).toBe(id);
    const up = (s) => ['taper', 'mallow', 'dimmity', '1', '2', '3'].filter((id) => cond(s, awake(id)));
    expect([up(S()), up(S(1, [1])), up(S(1, [2])), up(S(1, [5, 7])), up(S(1, EIGHT)), up(S(1, EIGHT, { 'cc.lampRound': true }))]).toEqual([[], ['dimmity'], ['taper', 'dimmity'], ['taper', 'mallow', 'dimmity', '2'], ['taper', 'mallow', 'dimmity', '1', '2'], ['taper', 'mallow', 'dimmity', '1', '2', '3']]);
  });
  test('awake they have other lines, no yawn in them; Dimmity\'s word on the glimpse still comes when she has heard of it', () => {
    for (const id of ['taper', 'mallow', 'dimmity', '1', '2', '3']) {
      const [before] = say('wickling_' + id, S()), [after] = say('wickling_' + id, S(1, EIGHT, { 'cc.lampRound': true }));
      expect([id, before.startsWith('...mmh...'), after.includes('mmh')]).toEqual([id, true, false]);
    }
    // told of the glimpse asleep (he was up there before he lit a lamp) she yawns through it, awake she does not
    expect(say('wickling_dimmity', S(1, [], { thiefSeen: true }))).toEqual([t('cc.npc.dimmity.after')]);
    for (const s of [S(4, [], { 'cc.lampRound': true, thiefSeen: true }), S(1, [1], { thiefSeen: true })]) expect(say('wickling_dimmity', s)).toEqual([t('cc.npc.dimmity.told')]);
    expect(t('cc.npc.dimmity.told')).not.toContain('mmh');
  });
  test('Flick: the step\'s two lines while the round is on, "Halfway!" once, at the fourth lamp or the fifth, and a word of cheer after it, said over everything else; then where to go; her old hello to whoever comes later', () => {
    const p = (s) => pick('flick', s, at).main;
    expect([p(S()).priority, say('flick', S()), say('flick', S(1, [1, 2, 3])), say('flick', S(1, [1, 2, 3, 4]))]).toEqual([90, [t('cc.npc.flick.lamps')], [t('cc.npc.flick.lamps')], [t('cc.npc.flick.half')]]);
    const half = (n, seen = {}) => say('flick', S(1, EIGHT.slice(0, n), seen))[0] === t('cc.npc.flick.half');
    expect([3, 4, 5, 6, 7, 8].map((n) => half(n))).toEqual([false, true, true, false, false, false]);
    for (const [n, seen] of [[4, true], [5, true], [6, false], [7, false], [7, true]]) expect([n, say('flick', S(1, EIGHT.slice(0, n), seen ? { 'seen:cc.flick.half': true } : {}))]).toEqual([n, [t('cc.npc.flick.more')]]);
    for (const k of ['cc.npc.flick.lamps', 'cc.npc.flick.half']) expect(spec).toContain(t(k));
    const over = (more) => S(1, EIGHT, { 'cc.lampRound': true, ...more });
    expect([say('flick', over({ 'met:flick': true })), say('flick', over()), say('flick', over({ 'met:wick': true }))]).toEqual([[t('cc.npc.flick.lit')], [t('cc.npc.flick.hello')], [t('cc.npc.flick.idle.1')]]);
  });
  test('Granny Wick sleeps behind her door until then, out of everybody\'s reach, and is before it from then on', () => {
    const spot = (s, hour = 12) => personSpot(W, personOf('wick'), s, { hour }), inside = W.spots.find((q) => q.id === 'duskwick:spot-wick-inside');
    expect([spot(S()), spot(S(1, EIGHT)), spot(S(1, EIGHT, { 'cc.lampRound': true })), spot(S(1, EIGHT, { 'cc.lampRound': true }), 19), spot(S(4))]).toEqual([inside, inside, W.npcSpots.wick, W.npcSpots.wick, W.npcSpots.wick]);
    expect(inside.z).toBeGreaterThan(LONG_DOOR.z + 2);
    expect([canStart(GRANNY, S(1, EIGHT), { calm: true, ...at }), canStart(GRANNY, S(1, EIGHT, { 'cc.lampRound': true }), { calm: true, ...at })]).toEqual([false, true]);
  });
});

describe('the scene at the end', () => {
  test('it starts by itself with the eighth lamp, once, on Duskwick only, in a quiet moment, and sets the one flag, watched or skipped', () => {
    const on = (s, o = {}) => canStart(SCENE, s, { calm: true, ...at, ...o });
    expect([SCENE.start, whole(SCENE), SCENE.skippable, SCENE.replay, SCENE.after]).toEqual(['auto', true, true, true, ['set:cc.lampRound']]);
    expect([on(S(1, EIGHT)), on(S(1, EIGHT.slice(1))), on(S(1, EIGHT), { realm: 'home' }), on(S(1, EIGHT), { calm: false }), on(S(1, EIGHT, { 'cc.lampRound': true })), on(S(2, EIGHT))]).toEqual([true, false, false, false, false, true]);
    for (let cut = 0; cut <= SCENE.steps.length; cut++) { const s = S(1, EIGHT), r = new SceneRun(SCENE); for (let i = 0; i < cut; i++) r.next(); apply(s, r.skipRest(s)); expect([cut, s.flags['cc.lampRound'], s.items]).toEqual([cut, true, { lantern: 1 }]); }
  });
  test('about 18 s, over the square, down among the moths, to the door; her line is the step\'s', () => {
    const lines = SCENE.steps.filter((q) => q.say), secs = SCENE.steps.reduce((n, q) => n + (q.go ? 0 : q.wait || q.dur || 0), 0);
    expect(lines.map((q) => [q.say, spec.includes(t(q.t))])).toEqual([['wick', true]]);
    expect(secs + t(lines[0].t).length / 15).toBeGreaterThan(16); expect(secs + t(lines[0].t).length / 15).toBeLessThan(22);
    expect(SCENE.steps.filter((q) => /^(lamps|moths|longhouse)\./.test(q.emit || '')).map((q) => q.emit)).toEqual(['longhouse.open', 'lamps.pulse', 'moths.open', 'moths.open', 'longhouse.open']);
  });
  test('its cameras stand in the open air, and see what they look at: the town, the door', () => {
    const xyz = (r) => r.slice(4).split(',').map(Number), clear = (a, b, skip) => { for (let k = 0; k <= 60; k++) { const [x, y, z] = a.map((v, i) => v + ((b[i] - v) * k) / 60); if (y < W.hAt(x, z) + 0.2) return `ground ${x},${z}`; const c = P.colliders.find((q) => q.body !== false && !q.below && !skip.test(q.post || q.kind) && y > (q.y0 ?? 0) && y < (q.y1 ?? 99) && shapeDist(q, x, z) < 0.1); if (c) return `${c.kind} ${c.x},${c.z}`; } return null; };
    const shots = SCENE.steps.filter((q) => q.from), pip = xyz(SCENE.steps.find((q) => q.who === 'pip').at), wick = W.npcSpots.wick;
    expect([P.walkable(pip[0], pip[2]), W.bridgeAt(pip[0], pip[2]), Math.hypot(pip[0] - wick.x, pip[2] - wick.z) > 2.5]).toEqual([true, 1.6, true]);   // (out of her way as she comes out, before her face)
    expect(P.collidersSome(pip[0], pip[2], 0.6, (c) => c.body !== false && !c.below && shapeDist(c, pip[0], pip[2]) < 0.5)).toBe(false);
    expect(shots).toHaveLength(4);
    for (const [i, id] of [[1, 'wickling_taper'], [2, 'wickling_dimmity']]) {   // (each a few steps before her, on the side she looks to)
      const [x, , z] = xyz(shots[i].from), n = W.npcSpots[id], d = Math.hypot(x - n.x, z - n.z);
      expect([id, d > 3 && d < 5.5, ((x - n.x) * Math.sin(n.rot) + (z - n.z) * Math.cos(n.rot)) / d > 0.6]).toEqual([id, true, true]);
      expect(clear(xyz(shots[i].from), xyz(shots[i].at), /^$/)).toBeNull();
    }
    expect(clear(xyz(shots[0].from), xyz(shots[0].to), /^$/)).toBeNull();
    const [door, to] = [xyz(shots[3].from), xyz(shots[3].at)];
    expect(clear(door, to.map((v, i) => door[i] + (v - door[i]) * 0.96), /^$/)).toBeNull();
    // all eight lamps lie in the first picture, seen from where it comes to rest (64 degrees across)
    const [ex, ey, ez] = xyz(shots[0].to), [ax, ay, az] = xyz(shots[0].at), yaw = Math.atan2(ax - ex, az - ez);
    for (const m of marks) { const d = Math.atan2(m.x - ex, m.z - ez) - yaw; expect([m.id, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.53]).toEqual([m.id, true]); }
  });
  test('the open door: a room behind the painted one and the leaf on its hinge, in few triangles, laid over the wall and never in it', () => {
    const m = longHouseDoor(), tris = (b) => (b.geo.index ? b.geo.index.count : b.geo.attributes.position.count) / 3, box = (b) => new THREE.Box3().setFromBufferAttribute(b.geo.attributes.position);
    expect(tris(m.room) + tris(m.leaf)).toBeLessThan(700);
    const R = box(m.room), L = box(m.leaf), wall = LONG.round + 4.62;
    expect(R.min.z).toBeGreaterThan(wall); expect(R.max.z).toBeLessThan(wall + 0.3);
    // shut, the leaf covers the room; open, it hangs clear of the way in
    expect([L.min.x + m.hinge[0] <= -0.95, L.max.x + m.hinge[0] >= 0.93, m.hinge[2] + L.min.z > wall + 0.05]).toEqual([true, true, true]);
  });
});
