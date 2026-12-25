// S-087b without a page: a land's World made by the world worker (js/world-worker-core.js, js/world-ask.js) is the one the page would make, and the sample of it the warm-up at
// the jetty goes by (js/realms/sample.js) has a row of everything the World holds. The warm-up itself: js/debug/tests/travel-ahead.js. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { attachPost } from '../js/world-post.js';
import { PALETTES, REALMS, RECIPES, generateRealm } from '../js/realms/index.js';
import { sampleOf } from '../js/realms/sample.js';
import { World } from '../js/world.js';
import { CellGrid } from '../js/world-collide.js';
import { hydrateWorld } from '../js/world-ask.js';
import { serveWorld } from '../js/world-worker-core.js';
import { catParts } from '../js/cat.js';
import { NPC_LOOKS } from '../js/content/looks.js';
import { starkinDef } from '../js/models.js';
import { mothParts } from '../js/moth.js';
import { bazaarBoat } from '../js/props-bazaar.js';
import { MODELS } from '../js/realms/props/duskwick-landmarks.js';

const make = (id, o) => { const W = generateRealm(id, o); attachPost(W); return W; };
/** what a worker of its own answers to `msg`, as the page gets it (cloned) */
async function ask(msg) {
  const had = globalThis.self, out = [];
  let closed = 0, xfer = null;
  const self = (globalThis.self = { postMessage(m, list = []) { xfer = list.length; out.push(structuredClone(m, { transfer: list })); }, close() { closed++; } });
  try { serveWorld({ ready: Promise.resolve(), tag: () => 't', modules: () => Promise.all([import('../js/realms/index.js'), import('../js/world-post.js')]) }); await self.onmessage({ data: msg }); } finally { globalThis.self = had; }
  return { answer: out, closed, xfer };
}
const D = make('duskwick');

describe('a land\'s World from the worker', () => {
  test('is the page\'s own: the same ground, props and solids, with its class, its palette and its row of the registry', async () => {
    for (const [id, own] of [['duskwick', D], ['sandbox', make('sandbox')]]) {
      const { answer, closed, xfer } = await ask({ realm: id });
      expect([answer.length, closed, Object.keys(answer[0]).join()]).toEqual([1, 1, 'world']);
      expect(xfer).toBeGreaterThan(5);   // (its big arrays change hands, uncopied)
      const W = hydrateWorld(answer[0].world, 'worker');
      expect(Object.getPrototypeOf(W)).toBe(RECIPES[REALMS[id].recipe].prototype);
      expect(W.cHash).toBeInstanceOf(CellGrid);
      expect([W.R === REALMS[id], W.palette === own.palette, W._src, typeof W.rng.next]).toEqual([true, true, 'worker', typeof own.rng.next]);
      for (const k of ['H', 'splatA', 'splatB', 'pathD']) expect([id, k, Buffer.compare(Buffer.from(W[k].buffer, W[k].byteOffset, W[k].byteLength), Buffer.from(own[k].buffer, own[k].byteOffset, own[k].byteLength))]).toEqual([id, k, 0]);
      expect(Object.keys(W).filter((k) => !['_src'].includes(k)).sort()).toEqual(Object.keys(own).sort());
      const flat = (o) => JSON.stringify(o, (k, v) => (['genMs', 'genT', 'collider', 'prop'].includes(k) ? undefined : v));
      for (const k of ['props', 'deco', 'spawns', 'portals', 'chests', 'interact', 'spots', 'gates', 'acorns', 'vistas', 'berth', 'regions']) expect([k, flat(W[k])]).toEqual([k, flat(own[k])]);
      expect(W.colliders.length).toBe(own.colliders.length);
      const linked = (q) => q.props.filter((o) => o.collider && q.colliders.includes(o.collider)).length;
      expect([id, linked(W)]).toEqual([id, linked(own)]);   // (the links inside it hold)
      for (let x = -W.half + 9; x < W.half; x += 23) for (let z = -W.half + 9; z < W.half; z += 23) expect([x, z, W.ground(x, z), W.walkable(x, z), W.slopeAt(x, z)]).toEqual([x, z, own.ground(x, z), own.walkable(x, z), own.slopeAt(x, z)]);
    }
  });
  test('what is no whole World is refused, home\'s comes back as home\'s, and an unknown land is an error', async () => {
    expect(() => hydrateWorld(null)).toThrow();
    expect(() => hydrateWorld({ realm: 'duskwick', H: new Float32Array(4) })).toThrow('incomplete');
    const h = make('home', { seed: 7151 });
    h.rng = null;
    const W = hydrateWorld(structuredClone(h), 'cache');
    expect([Object.getPrototypeOf(W) === World.prototype, W.palette === PALETTES.home]).toEqual([true, true]);
    const { answer, closed } = await ask({ realm: 'nowhere' });
    expect([typeof answer[0].error, closed]).toEqual(['string', 1]);
  });
});

describe('what a land is made of (sampleOf)', () => {
  const S = sampleOf(D), row = (k, of) => new Set((D[k] || []).map(of).filter((v) => v != null)).size;
  test('every kind of prop with its number, and a row of every kind in the lists', () => {
    const n = {};
    for (const p of [...D.props.filter((q) => !q.removed), ...D.deco]) n[p.type] = (n[p.type] || 0) + 1;
    expect(Object.fromEntries(S.types.map((q) => [q.type, q.n]))).toEqual(n);
    expect(S.types.length).toBeGreaterThan(18);
    expect([S.gates.length, S.rocks.length, S.acorns.length, S.air.length, S.secrets.length]).toEqual([row('gates', (g) => g.type), row('rocks', (r) => r.kind + ' ' + r.tone), row('acorns', (a) => a.bed ?? ''), row('air', (a) => a.kind), D.secrets.length]);
    expect([S.berth, S.bazaar, S.fan, S.towerGlass, S.vaultDoor, S.lampStrings].map(Boolean)).toEqual([true, true, true, true, true, true]);
    expect(S.lampStrings.lamps.length).toBe(1);
    const pole = D.gates.find((g) => g.pole);
    if (pole) expect(S.gates.find((g) => g.type === pole.type).pole.x).toBe(pole.pole.x);
  });
  test('small, plain, and all of it crosses; a bare land and home have one too', async () => {
    const { answer, closed } = await ask({ realm: 'duskwick', sample: true });
    expect([closed, Object.keys(answer[0]).join()]).toEqual([1, 'sample']);
    expect(answer[0].sample).toEqual(S);
    expect(JSON.stringify(S).length).toBeLessThan(40000);
    for (const id of ['sandbox', 'home']) { const q = sampleOf(make(id)); expect([q.realm, q.types.length > 0, q.lampStrings]).toEqual([id, true, null]); }
  });
});

describe('the long builders come in pieces, one a frame at the jetty (inSteps, GB.buildSteps)', () => {
  /** gen run to its end → [the pieces it came in, what it returned] */
  const run = (gen) => { for (let n = 1; ; n++) { const r = gen.next(); if (r.done) return [n, r.value]; } };
  const same = (a, b, at) => { for (const k of ['geo', 'ol']) { const [p, q] = [a[k], b[k]].map((g) => Buffer.from(g.attributes.position.array.buffer)); expect([at, k, p.length > 0, Buffer.compare(p, q)]).toEqual([at, k, true, 0]); } };
  test('the Tower, the houses, Kinako\'s boat, a moth, a cat and Mote: several pieces, and the very model the builder makes in one go', () => {
    for (const [type, least] of [['duskwick_tower', 7], ['duskwick_stilt_house', 5], ['duskwick_long_house', 7]]) {
      const make = MODELS[type][0], [n, m] = run(make.steps());
      expect([type, n >= least]).toEqual([type, true]); same(m, make(), type);
    }
    const [n, B] = run(bazaarBoat.steps()); expect(n).toBeGreaterThan(4); same(B.body, bazaarBoat().body, 'boat');
    for (const [parts, id] of [[mothParts, 'wick'], [catParts, 'kinako']]) {
      const [k, spec] = run(parts.steps(NPC_LOOKS[id])), whole = parts(NPC_LOOKS[id]);
      expect([id, k > 3, spec.map((p) => p.name)]).toEqual([id, true, whole.map((p) => p.name)]);
      spec.forEach((p, i) => { if (p.b.ol.length) same(run(p.b.buildSteps())[1], whole[i].b.build(), id + ' ' + p.name); });
    }
    const L = NPC_LOOKS.mote, look = { ...L, pal: { ...L.pal, ink: '#010203' } }, [k, def] = run(starkinDef.steps(look));   // (a colour of its own: not made before)
    expect([k > 8, starkinDef(look) === def]).toEqual([true, true]);
  });
});
