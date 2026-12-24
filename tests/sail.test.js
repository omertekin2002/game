// Sailing from land to land (S-081; js/chart.js, js/realms/berth.js, js/content/folk.js, js/realms/route.js): which land the Dandelion takes Pip to and where he lands, a
// land's own jetty, Nell by its bollard, the way of a quest by sea, and the card's tune. The voyage itself: the in-page `travel` suite. Run with `bun test`.
import { afterEach, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chartHere, chartView, forceOpen, portOf, sailable } from '../js/chart.js';
import { FOLK, personSpot } from '../js/content/folk.js';
import { talkLines } from '../js/dialogue.js';
import { portalState } from '../js/portals.js';
import { DECK_H, TOWN } from '../js/realms/recipes/lagoon.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { nextRealm, wayTo } from '../js/realms/route.js';
import { freshState } from '../js/save.js';
import { t } from '../js/text/index.js';
import { attachPost } from '../js/world-post.js';

const S = (flags = {}, items = {}, o = {}) => ({ ...freshState(7151), flags, items, ...o });
const nodes = (s, realms = REALMS, at = null) => Object.fromEntries(chartView(s, realms, at).nodes.map((n) => [n.id, n]));
const NELL = FOLK.find((n) => n.id === 'nell');
afterEach(() => forceOpen(null, false));

describe('who may be sailed to', () => {
  test('an open land across the sea, and home from any other; not the land he is in, nor one in the fog', () => {
    const open = { ...REALMS, duskwick: { ...REALMS.duskwick, hidden: false } }, at = (s, realms, here) => Object.values(nodes(s, realms, here)).filter((n) => sailable(n, here)).map((n) => n.id);
    expect(at(S({ jettyOpen: true, ch7: true }), open, 'home')).toEqual(['duskwick']);
    expect(at(S({ jettyOpen: true, ch7: true }), open, 'duskwick')).toEqual(['home']);
    expect(at(S({ jettyOpen: true }), open, 'home')).toEqual([]);   // (its own condition: chapter 7)
    expect(at(S({ jettyOpen: true, ch7: true, ch8: true }, { chart: 1 }), REALMS, 'home')).toEqual(Object.values(nodes(S({ ch7: true, ch8: true }, { chart: 1 }))).filter((n) => n.state === 'open').map((n) => n.id));
  });
  test('what is reached by a root, a stair or an arch is not sailed to, open or not', () => {
    const all = Object.fromEntries(['rootdeep', 'driftholm', 'starmeadow', 'archwater'].map((id) => [id, { id, kind: 'overworld', hidden: false }]));
    const N = nodes(S({ ch8: true, act2done: true, act3done: true, 'stone:bell': 1, 'stone:kettle': 2, 'stone:saltglass': 3 }, { chart: 1 }), all);
    expect(['rootdeep', 'driftholm', 'starmeadow', 'archwater'].map((id) => [N[id].state, sailable(N[id], 'home')])).toEqual([['open', false], ['open', false], ['open', false], ['open', true]]);
  });
  test('he lands on the land\'s arrival spawn, at home on the end of the jetty', () => {
    expect([portOf(S({ jettyOpen: true }), 'home', REALMS), portOf(S(), 'home', REALMS), portOf(S(), 'duskwick', REALMS), portOf(S(), 'sandbox', REALMS)]).toEqual(['jetty_end', 'tree', 'jetty', 'jetty']);
  });
  test('a land forced open (G.debug.chart) is on the chart and open whatever its rule, one the table lacks at a place of its own; only while it is forced', () => {
    const s = S({ jettyOpen: true }), was = nodes(s);
    expect([Object.keys(was), chartHere('sandbox', REALMS)]).toEqual([['home', 'duskwick'], 'home']);
    forceOpen('sandbox'); forceOpen('duskwick');
    const N = nodes(s);
    expect([Object.keys(N), N.sandbox.state, N.sandbox.name, N.duskwick.state, sailable(N.sandbox, 'home'), chartHere('sandbox', REALMS)]).toEqual([['home', 'duskwick', 'sandbox'], 'open', 'Sandbox', 'open', true, 'sandbox']);
    for (const n of Object.values(N)) for (const m of Object.values(N)) if (n !== m) expect(Math.hypot(n.x - m.x, n.y - m.y)).toBeGreaterThan(60);
    forceOpen('sandbox', false); forceOpen('duskwick', false);
    expect(nodes(s)).toEqual(was);
  });
  test('at a land\'s own jetty that land is there and in the clear, so that home can be picked', () => {
    const N = nodes(S(), REALMS, 'sandbox');
    expect([Object.keys(N), N.sandbox.state, sailable(N.sandbox, 'sandbox'), sailable(N.home, 'sandbox')]).toEqual([['home', 'duskwick', 'sandbox'], 'open', false, true]);
    expect(nodes(S({ ch7: true }), REALMS, 'duskwick').duskwick.state).toBe('open');
  });
});

for (const [id, at] of [['duskwick', { bollard: [-6, 140], boat: [-4, 136] }], ['sandbox', { bollard: [0, 33.5], boat: [0.5, 40.5] }]]) describe(`${id}'s jetty`, () => {
  const W = generateRealm(id), p = W.portals.find((q) => q.id === id + ':jetty'), B = W.berth, n = W.spots.find((q) => q.id === id + ':spot-nell'), s = W.spawns[REALMS[id].arrive], d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  test('Sail · the Dandelion on its bollard, always; the realm it leads to is the chart\'s to say', () => {
    expect(p).toMatchObject({ x: at.bollard[0], z: at.bollard[1], how: 'sail', verb: 'Sail', name: 'the Dandelion', needs: null, to: null, back: 'jetty' });
    expect(portalState(p, S(), { realm: id })).toBe('open');
    if (REALMS[id].bollard) expect([p.x, p.z]).toEqual([REALMS[id].bollard.x, REALMS[id].bollard.z]);
    // there is ground to stand on beside it, within Use's reach
    expect(Array.from({ length: 16 }, (_, i) => [p.x + Math.sin(i / 16 * 6.283) * 1.2, p.z + Math.cos(i / 16 * 6.283) * 1.2]).filter(([x, z]) => W.walkable(x, z) && Math.abs(W.ground(x, z) - p.y) < 0.4).length).toBeGreaterThan(4);
  });
  test('the boat lies in the water beside it, clear of every deck, and is solid', () => {
    expect([B.x, B.z]).toEqual(at.boat);
    const c = Math.cos(B.rot), q = Math.sin(B.rot);
    for (const [lx, lz] of [[0, 0], [0.95, 0], [-0.95, 0], [0, 2.6], [0, -2.6], [0.7, 1.8], [-0.7, 1.8], [0.7, -1.8], [-0.7, -1.8]]) { const x = B.x + lx * c + lz * q, z = B.z - lx * q + lz * c; expect({ x, z, ok: W.hAt(x, z) < -0.2 && W.bridgeAt(x, z) === null }).toEqual({ x, z, ok: true }); }
    expect(attachPost(W).filter((k) => k.post === B.id).map((k) => [k.kind, k.shape, +k.y1.toFixed(3)])).toEqual([['jetty', 'obb', 1.2]]);
  });
  test('Nell stands by it while he is in that land, on the same floor, out of the way of the prompt and of who arrives', () => {
    expect(W.walkable(n.x, n.z)).toBe(true);
    expect(Math.abs(W.ground(n.x, n.z) - p.y)).toBeLessThan(0.4);
    expect([d(n, p) < 6, d(n, p) > 1.6 + NELL.berth, d(n, s) > 2.5]).toEqual([true, true, true]);
    expect([personSpot(W, NELL, S()), personSpot(W, NELL, null)]).toEqual([n, null]);
  });
});
test('Duskwick\'s Nell and boat stand on what the recipe says, and are no part of its frozen print', () => {
  const bare = generateRealm('duskwick', { postPasses: false });
  expect([bare.berth, bare.spots, bare.portals.some((p) => p.how === 'sail'), TOWN.bollard.x, DECK_H]).toEqual([undefined, [], false, -6, 1.6]);
});

test('Nell away from home says that she waits, whatever chapter it is; at home she never does', () => {
  const say = (realm, s) => talkLines('nell', s, { realm, hour: 12 }), AWAY = ['I\'ll be here, first mate. Back... eventually. You, I mean. Not me.'];
  for (const s of [S({ nellHome: true, jettyOpen: true, ch7: true }), S({ nellHome: true }, { lantern: 1 }), S(), S({ ch8: true, jettyOpen: true })]) {
    for (const r of ['duskwick', 'sandbox']) expect(say(r, s)).toEqual(AWAY);
    expect(say('home', s)).not.toEqual(AWAY);
  }
});

test('a quest\'s step on another isle: the way is this isle\'s jetty, once the Dandelion sails there', () => {
  const W = { realm: 'home', portals: [{ id: 'home:jetty', how: 'sail', to: null, needs: 'flag:jettyOpen', x: -12, z: 152 }, { id: 'x', how: 'use', to: { realm: 'nook', spawn: 'entry' }, needs: null, x: 1, z: 1 }] };
  const s = S({ jettyOpen: true, ch7: true });
  expect([nextRealm('home', 'duskwick'), wayTo(W, S({ jettyOpen: true }), 'duskwick'), wayTo(W, s, 'threemills')]).toEqual([null, null, null]);   // before chapter 7, or not there: fog
  expect(wayTo(W, s, 'duskwick')).toEqual({ x: -12, z: 152 });
  expect(wayTo(W, S({ ch7: true }), 'duskwick')).toBeNull();                               // no jetty yet
  const D = generateRealm('duskwick');
  expect(wayTo(D, s, 'home')).toEqual({ x: -6, z: 140 });
  expect(wayTo(D, s, 'under_roots')).toEqual({ x: -6, z: 140 });                           // what lies under home, too
  const nook = generateRealm('nook'), out = nook.portals.find((p) => p.to && p.to.realm === 'home');
  expect(wayTo(nook, S({ jettyOpen: true, ch7: true, wennaAwake: true }), 'duskwick')).toEqual({ x: out.x, z: out.z });   // out of the house first
  expect(wayTo(D, s, 'duskwick')).toBeNull();
});

test('the card\'s tip, the question and the tune (D, 3/4, 100 bpm, the bible\'s data letter for letter)', async () => {
  expect([t('home.tip.sailing'), t('ui.sail.ask', { name: 'Duskwick' }), t('ui.sail.yes'), t('ui.sail.no')]).toEqual(['Nell hums. The Dandelion creaks happily.', 'Sail to Duskwick?', 'Yes', 'Not yet']);
  const root = join(import.meta.dir, '..'), bible = readFileSync(join(root, 'docs/roadmap/bible/art-audio.md'), 'utf8'), at = bible.indexOf('\nsailing: {\n');
  const want = new Function('return {' + bible.slice(at, bible.indexOf('\n}', at) + 2) + '}')().sailing;
  const had = globalThis.G;
  try {
    globalThis.G = undefined;
    new Function('window', readFileSync(join(root, 'js/audio.js'), 'utf8'))(globalThis);
    const A = globalThis.G.audio, { _c, ...got } = A._tracks.sailing;
    expect([A.check('sailing'), got]).toEqual([[], want]);
    expect(() => { A.ahead(4); A.ahead(-1); A.ahead('x'); }).not.toThrow();   // (no sound yet: nothing to hand over)
  } finally { globalThis.G = had; }
});
