// What a dungeon is dressed with (S-062; docs/roadmap/bible/dungeons.md#d1 "Art"): the data's `dress` (js/realms/dungeon-compile.js), its
// pieces and their places (js/props-interior.js: a room's own walls, hanging roots, the root-bound block, the painted bud door), the
// drips (js/dungeon-drips.js), and the bundle two realms share (js/realms/manager.js bundleOf). Run with `bun test`; the in-page
// `dungeons` suite (js/debug/tests/under-roots-art.js) sees them drawn.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateRealm, REALMS } from '../js/realms/index.js';
import { compile, TILE, WALL, FLOOR } from '../js/realms/dungeon-compile.js';
import DATA from '../js/realms/dungeons/under_roots.js';

const NAMES = ['window', 'location'];
let before = [], K, D, bundleOf;   // (js/core.js, which these load, needs a window)
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  K = await import('../js/props-interior.js');
  D = await import('../js/dungeon-drips.js');
  ({ bundleOf } = await import('../js/realms/manager.js'));
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

const W = generateRealm('under_roots'), C = W.dungeon, T = C.tiles;
const tileAt = (x, z) => Math.floor((z + W.half) / TILE) * T.w + Math.floor((x + W.half) / TILE);
const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
const free = (o) => { for (const m of Object.values(o)) for (const g of m.parts) g.dispose(); };

describe('the data', () => {
  const tiny = (dress) => ({ id: 'tiny', kind: 'dungeon', parent: 'home', door: 'x', dress, levels: { L1: { at: [0, 0], base: 0, map: ['##X####', '#..@..#', '#.....#', '#.....#', '#######'] } },
    rooms: [{ id: 'r1', name: 'r1', level: 'L1', box: [0, 0, 7, 5] }] });
  test('Under the Roots: two curtains in r1, r2, r6 and r9, over their own floor, r2\'s over its two sleeping bats; a drip a room; r5\'s and r9\'s walls glow', () => {
    const by = {};
    for (const q of C.dress.curtains) {
      expect([q.room, C.rooms[T.room[tileAt(q.x, q.z)]].id, T.cls[tileAt(q.x, q.z)] === WALL]).toEqual([q.room, q.room, false]);
      expect(q.y).toBe(5);   // from the ceiling
      (by[q.room] || (by[q.room] = [])).push(q);
    }
    expect(Object.entries(by).map(([r, l]) => [r, l.length])).toEqual([['r1', 2], ['r2', 2], ['r6', 2], ['r9', 2]]);
    expect(DATA.dress.curtains.r2).toEqual(DATA.spawns.r2[0].at);
    expect(C.dress.drips).toBe(true);
    expect(C.dress.walls).toEqual({ r5: 'wall_glowroot_hd', r9: 'wall_glowroot_hd' });
  });
  test('a dungeon without `dress` has none; an unknown room, a tile outside its room or on its wall is refused', () => {
    expect(compile(tiny()).dress).toEqual({ walls: {}, curtains: [], drips: false });
    expect(compile(tiny({ curtains: { r1: [[2, 2]] } })).dress.curtains).toHaveLength(1);
    for (const [bad, why] of [[{ walls: { r9: 'wall_moss' } }, /unknown room r9/], [{ curtains: { r9: [[2, 2]] } }, /unknown room r9/], [{ curtains: { r1: [[12, 2]] } }, /not over that room's floor/],
      [{ curtains: { r1: [[0, 2]] } }, /not over that room's floor/]]) expect(() => compile(tiny(bad))).toThrow(why);
  });
  test('nothing it adds is solid: the same tiles, colliders and walkable ground without it', () => {
    const bare = compile({ ...DATA, dress: undefined });
    expect([...bare.tiles.cls]).toEqual([...T.cls]);
    expect(bare.colliders).toEqual(C.colliders);
  });
});

describe('the pieces', () => {
  test('a root curtain: 6 to 9 strands from the ceiling, 1 to 2.5 m long, thick at the root and a point at the tip', () => {
    const o = K.pieceParts('root_curtain', K.kitColours()), S = o.prop.parts, long = S.map((g) => { const b = box(g); expect(b.max.y).toBeLessThan(0.08); return -b.min.y; });
    expect(S.length >= 6 && S.length <= 9).toBe(true);
    expect([Math.min(...long), Math.max(...long)].map((v) => Math.abs(v - (v > 1.7 ? 2.5 : 1)) < 0.08)).toEqual([true, true]);
    for (const g of S) {   // the width of its first and its last centimetres
      const p = g.attributes.position, b = box(g), wide = (y0, y1) => { let a = Infinity, z = -Infinity; for (let i = 0; i < p.count; i++) if (p.getY(i) >= y0 && p.getY(i) <= y1) { a = Math.min(a, p.getX(i)); z = Math.max(z, p.getX(i)); } return z - a; };
      expect(wide(b.max.y - 0.06, b.max.y)).toBeGreaterThan(3 * wide(b.min.y, b.min.y + 0.012));
    }
    free(o);
    expect(K.pieceTris('root_curtain')).toBeLessThanOrEqual(600);
  });
  test('the root-bound block is the kit\'s block with two bands round it, a little out of its faces', () => {
    const P = K.kitColours(), a = K.pieceParts('block', P), b = K.pieceParts('block:root', P);
    expect([a.prop.parts.length, b.prop.parts.length, b.wall.parts.length]).toEqual([0, 2, a.wall.parts.length]);
    for (const g of b.prop.parts) {
      const q = box(g);
      expect([q.min.y > -0.1, q.max.y < 2.1, Math.max(q.max.x, q.max.z) > 0.96, Math.max(q.max.x, q.max.z, -q.min.x, -q.min.z) < 1.12]).toEqual([true, true, true, true]);
    }
    free(a); free(b);
  });
  test('the painted bud door: each leaf shows its own half of the painting on both faces', () => {
    const o = K.pieceParts('bud_leaf', K.kitColours()), us = o.bud.parts.map((g) => { const u = g.attributes.uv, v = []; for (let i = 0; i < u.count; i++) v.push(u.getX(i)); return [Math.min(...v), Math.max(...v)]; });
    expect(us).toEqual([[0, 0.5], [0.5, 1]]);   // front, back: the back of the left leaf is the right half seen from behind
    const fz = o.bud.parts.map((g) => Math.sign(g.attributes.normal.getZ(0)));
    expect(fz).toEqual([1, -1]);
    free(o);
  });
});

describe('the layout', () => {
  test('Under the Roots: its blocks wear the roots; a curtain at each place of the data', () => {
    const L = K.layoutDungeon(W), b = L.filter((p) => p.piece.split(':')[0] === 'block');
    expect(b.map((p) => [p.id, p.piece])).toEqual([['r3:b1', 'block:root'], ['r7:b1', 'block:root'], ['r11:b1', 'block:root']]);
    expect(L.filter((p) => p.piece === 'root_curtain').map((p) => [p.room, p.x, p.y, p.z])).toEqual(C.dress.curtains.map((q) => [q.room, q.x, q.y, q.z]));
  });
  test('r5\'s and r9\'s glowing faces: one on every wall tile that borders their floor, turned to it; none seen from another room', () => {
    const L = K.layoutDungeon(W), posts = new Set(L.filter((p) => p.piece === 'wall_corner').map((p) => tileAt(p.x, p.z)));   // (the round posts beside the lift take no face)
    const F = L.filter((p) => p.piece.startsWith('wall_face')), glow = ['r5', 'r9'].map((r) => C.rooms.findIndex((x) => x.id === r)), want = new Set();
    expect(new Set(F.map((p) => p.piece))).toEqual(new Set(['wall_face:wall_glowroot']));
    for (const ri of glow) for (const t of C.rooms[ri].cells) for (const u of [t - 1, t + 1, t - T.w, t + T.w]) if (T.cls[u] === WALL && T.lv[u] >= 0 && !posts.has(u)) want.add(u + '>' + t);
    const have = F.map((p) => { const u = tileAt(p.x, p.z), t = tileAt(p.x + Math.sin(p.rot) * TILE, p.z + Math.cos(p.rot) * TILE); expect(glow).toContain(T.room[t]); return u + '>' + t; });
    expect(new Set(have).size).toBe(have.length);
    expect(have.sort()).toEqual([...want].sort());
    expect(have.length).toBeGreaterThan(50);
  });
  test('a wall set nobody knows is the kit\'s stone, as in the palette', () => {
    const was = C.dress.walls;
    C.dress.walls = { r5: 'wall_nonsense_hd' };
    try { expect(new Set(K.layoutDungeon(W).filter((p) => p.piece.startsWith('wall_face')).map((p) => p.piece))).toEqual(new Set(['wall_face:wall_stone'])); } finally { C.dress.walls = was; }
  });
  test('a dungeon without `dress` is laid out as before: no new piece', () => {
    for (const id of ['sandbox_dungeon', 'sandbox_dark']) expect(K.layoutDungeon(generateRealm(id)).filter((p) => /^(wall_face|root_curtain|block:)/.test(p.piece))).toEqual([]);
  });
});

describe('the drips', () => {
  test('one place a room, on plain floor near its middle, no prop, door, pit or wall by it', () => {
    const S = D.dripSpots(W), taken = new Set(Object.values(C.ents).map((e) => e.t));
    expect(S.map((s) => s.room)).toEqual(C.rooms.map((r) => r.id));
    for (const s of S) {
      const t = tileAt(s.x, s.z), R = C.rooms.find((r) => r.id === s.room);
      expect([s.room, T.cls[t], taken.has(t), T.y[t]]).toEqual([s.room, FLOOR, false, s.y]);
      expect(Math.hypot(s.x - R.centre.x, s.z - R.centre.z)).toBeLessThan(6);
    }
  });
  test('it falls faster and faster from under the roof, never up, touches the floor, leaves a ring for three frames at 12 a second, and is over', () => {
    const h = 4.6, seen = [], T0 = Math.sqrt((2 * h) / D.DRIP.g);
    let last = Infinity, step = 0;
    for (let i = 0; i <= 200; i++) {
      const t = i / 60, a = D.dripAt(t, h);
      if (!a) { expect(t).toBeGreaterThan(T0); break; }
      if (seen[seen.length - 1] !== a.frame) seen.push(a.frame);
      if (t >= T0) { expect(a.y).toBe(0); continue; }
      const y = a.y + D.DRIP.up[a.frame] * D.DRIP.frame;   // the painted drop's middle
      if (a.y > 0) { expect(y).toBeCloseTo(h - (D.DRIP.g * t * t) / 2, 9); expect(last - y).toBeGreaterThanOrEqual(step - 1e-9); step = Number.isFinite(last) ? last - y : 0; }
      expect(y).toBeLessThanOrEqual(last + 1e-9);
      last = y;
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([D.dripAt(-0.1, h), D.dripAt(T0 + 3 / D.DRIP.fps + 0.001, h), D.dripAt(60, h)]).toEqual([null, null, null]);
  });
  test('the strip: the manifest\'s 8 frames at 12 a second are the code\'s', () => {
    const win = {};
    new Function('window', readFileSync(join(import.meta.dir, '../assets/manifest.js'), 'utf8'))(win);
    const e = win.ASSET_MANIFEST.billboards.fx_drip;
    expect([e.frames, e.fps]).toEqual([D.DRIP.frames, D.DRIP.fps]);
    expect(D.DRIP.every).toEqual([2, 4]);
  });
});

describe('the bundle', () => {
  test('the Nook\'s art is Under the Roots\' bundle; a realm that names none has its own', () => {
    expect([bundleOf('nook'), bundleOf('under_roots'), bundleOf('sandbox'), bundleOf('home')]).toEqual(['under_roots', 'under_roots', 'sandbox', 'home']);
  });
  test('the walls a realm\'s palette or dress names are core or in the bundle it loads, never in another\'s', () => {
    const win = {}, bad = [];
    new Function('window', readFileSync(join(import.meta.dir, '../assets/manifest.js'), 'utf8'))(win);
    const tex = win.ASSET_MANIFEST.textures;
    let n = 0;
    for (const id of Object.keys(REALMS).filter((k) => ['dungeon', 'interior'].includes(REALMS[k].kind))) {
      const L = generateRealm(id), p = L.data.palette || {};
      for (const s of [p.wall, p.floor, ...Object.values(L.dungeon.dress.walls)].filter(Boolean)) {
        const e = tex[K.texSet(s) + '_hd'];
        if (e && e.realm) { n++; if (e.realm !== bundleOf(id)) bad.push(`${id}: ${s} is in ${e.realm}`); }
      }
    }
    expect(bad).toEqual([]);
    expect(n).toBe(4);   // the Nook's walls, the dungeon's, r5's and r9's
  });
});
