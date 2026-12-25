// Hoot's vistas (S-076; docs/roadmap/bible/atlas-home.md#vistas, side-content.md#act-vistas): the table, what a sketch pays and opens, where
// Sketch is offered, the counts, the models' budgets. The posts' places are tests/world.test.js, the page js/debug/tests/collect.js.
import { describe, expect, test } from 'bun:test';
import { existsSync, statSync } from 'node:fs';
import { completionV2 } from '../js/completion.js';
import { count, mark } from '../js/content/collect.js';
import { matchFlag } from '../js/content/flags.js';
import { BOARD, SKETCH_PAGES, VISTAS, vistaEffects } from '../js/content/vistas.js';
import { parseEffect } from '../js/cond.js';
import { CFG } from '../js/data.js';
import { FALLBACKS, fallbackKind } from '../js/realms/fallbacks.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { STATS } from '../js/realms/stats.js';
import { freshState, isCollect, normalize } from '../js/save.js';
import { has as hasText, t } from '../js/text/index.js';
import { EASEL, HOOTS_BOARD, hootsBoard, kitVista, sheetLayout } from '../js/vista-models.js';
import { inView, marginNote, openViews, pages, sketch, sketched, sketches, tally, vista } from '../js/vistas.js';

const fresh = () => freshState(CFG.seed), D = Math.PI / 180;
/** a save with n sketches (of the thirty the lands will hold, whatever is built) */
const THIRTY = Object.entries({ home: 4, duskwick: 2, pinewhistle: 3, archwater: 3, threemills: 3, rootdeep: 2, glassway: 3, kettle: 3, saltglass: 3, driftholm: 2, starmeadow: 2 }).flatMap(([l, n]) => Array.from({ length: n }, (_, i) => `${l}:v${i + 1}`));
const manifest = () => { const g = globalThis, had = Object.hasOwn(g, 'window'), w = g.window; g.window = {}; try { new Function('window', require('node:fs').readFileSync(new URL('../assets/manifest.js', import.meta.url), 'utf8'))(g.window); return g.window.ASSET_MANIFEST; } finally { if (had) g.window = w; else delete g.window; } };

describe('the table', () => {
  test('every row has an id the save keeps, a name, a caption of at most 130 characters and a painting with a fallback', () => {
    const M = manifest();
    expect(new Set(VISTAS.map((v) => v.id)).size).toBe(VISTAS.length);
    for (const v of VISTAS) {
      expect([v.id, isCollect('vista', v.id), hasText(v.text), hasText(v.text + '.caption')]).toEqual([v.id, true, true, true]);
      expect([v.id, t(v.text + '.caption').length <= 130]).toEqual([v.id, true]);
      const e = M.ui[v.art], f = e && new URL('../' + e.src, import.meta.url);
      expect([v.art, !!e && existsSync(f) && statSync(f).size <= 45 * 1024, fallbackKind(FALLBACKS['ui.' + v.art])]).toEqual([v.art, true, 'canvas']);
    }
    const cork = M.textures.prop_home_hoots_board;
    expect(statSync(new URL('../' + cork.src, import.meta.url)).size).toBeLessThanOrEqual(40 * 1024);
    expect(FALLBACKS['textures.prop_home_hoots_board']).toBe('F-flat:#c98b4b');
  });
  test('home\'s four views, in Hoot\'s words', () => {
    expect(VISTAS.filter((v) => v.id.startsWith('home:')).map((v) => [v.id, t(v.text), v.pitch])).toEqual([['home:v1', 'The Isle from the Bridge', 6], ['home:v2', 'The Lighthouse from Islet 1', 8],
      ['home:v3', 'Where the River Starts', -4], ['home:v4', 'From Wenna\'s Crown', -10]]);
    expect(t('home.vista.v2.caption')).toBe('The lighthouse from the islet. Stripes: many. Crabs: one, waving.');
  });
  test('Duskwick\'s two, on the Board after home\'s, in Hoot\'s words (S-086b)', () => {
    expect(VISTAS.slice(4).map((v) => [v.id, t(v.text), v.art])).toEqual([['duskwick:v1', 'The Last Light', 'sketch_duskwick_1'], ['duskwick:v2', 'Steam and Stacks', 'sketch_duskwick_2']]);
    expect(VISTAS.slice(4).map((v) => t(v.text + '.caption'))).toEqual(['Duskwick from the Tower ledge. The lagoon is the shape of a bean. Or a kidney. Or a slightly disappointed moon.', 'The Three Chimneys at sunset. I counted them four times and got three every time, which I find suspicious.']);
  });
  test('the generated list is the posts that stand, each with its row; home:v4 is data only until its balcony is built', () => {
    const W = generateRealm('home', { seed: CFG.seed });
    expect(STATS.home.vistas).toEqual(W.vistas.map((o) => o.id));
    expect(STATS.home.vistas).toEqual(['home:v1', 'home:v2', 'home:v3']);
    for (const L of Object.values(STATS)) for (const id of L.vistas) expect([id, !!vista(id)]).toEqual([id, true]);
    expect([!!vista('home:v4'), vista('home:v9')]).toEqual([true, null]);
  });
  test('thirty views in the plan, a place on the Board for each, and the whole Board pays 150 gems', () => {
    expect(THIRTY.length).toBe(BOARD.slots);
    expect(BOARD.cols * BOARD.rows).toBe(BOARD.slots);
    expect(THIRTY.every((id) => isCollect('vista', id))).toBe(true);
    const S = fresh(), had = S.coins;
    for (const id of THIRTY) sketch(S, id);
    expect(S.coins - had).toBe(150);
  });
  test('its effects parse and its flags are registered', () => {
    for (const [e] of vistaEffects()) { const p = parseEffect(e); if (p.kind === 'set') expect([p.key, !!matchFlag(p.key)]).toEqual([p.key, true]); }
    expect(SKETCH_PAGES.map((p) => [p.at, p.flag])).toEqual([[10, 'vista:ch1'], [20, 'vista:ch2'], [30, 'vista:ch3']]);
    for (const p of SKETCH_PAGES) expect([p.at, hasText(p.text), hasText(p.text + '.name'), hasText(p.note)]).toEqual([p.at, true, true, true]);
  });
});

describe('sketching', () => {
  test('the first sketch marks the view and pays five gems; the next ones change nothing', () => {
    const S = fresh();
    S.coins = 7;
    expect(sketch(S, 'home:v2')).toEqual({ first: true, n: 1, gems: 5, pages: [] });
    expect([S.coins, S.collect.vista, sketched(S, 'home:v2'), sketched(S, 'home:v1')]).toEqual([12, { 'home:v2': true }, true, false]);
    const before = JSON.stringify(S);
    expect(sketch(S, 'home:v2')).toEqual({ first: false, n: 1, gems: 0, pages: [] });
    expect(JSON.stringify(S)).toBe(before);
    expect(sketch(S, 'home:9')).toBeNull();   // a key the save would drop
    expect(JSON.stringify(S)).toBe(before);
    expect(normalize(JSON.parse(before)).collect.vista).toEqual({ 'home:v2': true });
    sketch(S, 'home:v1');
    expect(sketches(S).map((v) => v.id)).toEqual(['home:v1', 'home:v2']);   // in id order, not as they were made
  });
  test('the tenth, twentieth and thirtieth each open a page once, whichever views they are', () => {
    const S = fresh();
    for (const id of THIRTY.slice(0, 9)) mark(S, 'vista', id);   // nine, by whatever way
    expect([pages(S), marginNote(S)]).toEqual([[], null]);
    S.coins = 100;
    const r = sketch(S, THIRTY[29]);
    expect([r.n, r.gems, r.pages.map((p) => p.flag), S.coins, S.flags['vista:ch1']]).toEqual([10, 5, ['vista:ch1'], 105, true]);
    expect(sketch(S, THIRTY[29]).pages).toEqual([]);
    expect(t(marginNote(S))).toStartWith('Ten sketches!');
    const opened = [];
    for (const id of THIRTY) for (const p of sketch(S, id).pages) opened.push([count(S, 'vista'), p.flag]);
    expect(opened).toEqual([[20, 'vista:ch2'], [30, 'vista:ch3']]);
    expect([pages(S).length, S.coins, t(marginNote(S))]).toEqual([3, 100 + 21 * 5, t('home.hoot.sketch.30')]);
  });
  test('a page that is due opens with the next new sketch', () => {
    const S = fresh();
    for (const id of THIRTY.slice(0, 12)) mark(S, 'vista', id);
    expect(sketch(S, THIRTY[12]).pages.map((p) => p.at)).toEqual([10]);
  });
  test('"(n/N)": the posts that stand where the save can go, as the Completion page has them', () => {
    const S = fresh();
    expect(tally(S, STATS, REALMS)).toEqual({ found: 0, total: 3 });
    mark(S, 'vista', 'home:v1'); mark(S, 'vista', 'home:v4'); mark(S, 'vista', 'duskwick:v1');   // (no post stands for the first, and nobody can be on the second's land before chapter 7 is done)
    expect(tally(S, STATS, REALMS)).toEqual({ found: 1, total: 3 });
    const row = (stats, realms) => { const all = completionV2(S, stats, realms).groups.flatMap((g) => g.rows).filter((r) => r.k === 'vistas'); return { found: all.reduce((n, r) => n + r.found, 0), total: all.reduce((n, r) => n + r.total, 0) }; };
    expect(row(STATS, REALMS)).toEqual({ found: 1, total: 3 });
    S.flags.ch7 = true; expect([tally(S, STATS, REALMS), row(STATS, REALMS)]).toEqual([{ found: 2, total: 5 }, { found: 2, total: 5 }]); delete S.flags.ch7;   // S-091
    const dusk = (hidden) => ({ ...REALMS, duskwick: { id: 'duskwick', name: 'Duskwick', kind: 'overworld', parent: null, hidden } }), two = { ...STATS, duskwick: { ...STATS.cloudbell, vistas: ['duskwick:v1', 'duskwick:v2'] } };
    expect([tally(S, two, dusk(true)), tally(S, two, dusk(false)), row(two, dusk(false))]).toEqual([{ found: 1, total: 3 }, { found: 2, total: 5 }, { found: 2, total: 5 }]);
    expect(openViews(S, two, dusk(false))).toEqual(['home:v1', 'home:v2', 'home:v3', 'duskwick:v1', 'duskwick:v2']);
  });
});

test('Sketch is offered within 1.5 m of a post, 20° to either side of the view and 15° up or down', () => {
  const o = { x: 10, z: -4, look: { yaw: 3.1, pitch: 6 * D } }, at = (yaw = 0, pitch = 0, d = 1, a = 0) => inView(o, o.x + Math.sin(a) * d, o.z + Math.cos(a) * d, o.look.yaw + yaw * D, o.look.pitch + pitch * D);
  expect([at(), at(19.9), at(-19.9), at(0, 14.9), at(0, -14.9), at(19, -14, 1.49, 2)]).toEqual([true, true, true, true, true, true]);
  expect([at(20.1), at(-20.1), at(25), at(180), at(0, 15.1), at(0, -15.1), at(0, 0, 1.51)]).toEqual([false, false, false, false, false, false, false]);
  expect(inView(o, 10, -4, o.look.yaw - 2 * Math.PI, o.look.pitch)).toBe(true);   // (any turn of the look)
});

describe('the models', () => {
  const L = sheetLayout(4, true), tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  test('the post ≤ 160 triangles and 1.3 m, the Board ≤ 300 and 2.2 × 2.3 m, standing on the ground', () => {
    for (const [name, m, cap, h] of [['post', kitVista(L, 0), 160, EASEL.h], ['Board', hootsBoard(L), 300, HOOTS_BOARD.top]]) {
      const b = m.geo.boundingBox;
      expect([name, tris(m.geo) <= cap, Math.abs(b.max.y - h) < 0.03, b.min.y < 0 && b.min.y > -0.15, !!m.ol]).toEqual([name, true, true, true, true]);
    }
    expect([HOOTS_BOARD.w, HOOTS_BOARD.h]).toEqual([2.2, 1.4]);
  });
  test('a post\'s card shows its own place on the sheet, the Board the cork, whole and the right way up; the wood reads the strip', () => {
    for (const [name, m, rect, size] of [...[0, 1, 2, 3].map((i) => ['post ' + i, kitVista(L, i), L.cards[i], EASEL.card]), ['Board', hootsBoard(L), L.cork, HOOTS_BOARD.cork]]) {
      const P = m.geo.attributes.position, U = m.geo.attributes.uv, at = [];   // the picture's corners: where in the model, where on the sheet (px)
      for (let k = 0; k < U.count; k++) { const px = [U.getX(k) * L.w, (1 - U.getY(k)) * L.h]; if (px[1] > 8.01) at.push([P.getX(k), P.getY(k), ...px]); }
      expect([name, at.length]).toEqual([name, 6]);   // two triangles; every other vertex is on the strip
      const mid = at.reduce((s, q) => s + q[1], 0) / 6, [x, y, w, h] = rect;
      for (const [mx, my, u, v] of at) {
        expect(Math.abs(mx)).toBeCloseTo(size[0] / 2, 5);
        expect({ name, u: +u.toFixed(2), v: +v.toFixed(2) }).toEqual({ name, u: mx < 0 ? x : x + w, v: my > mid ? y : y + h });   // (seen from its front, +z: x runs to the right)
      }
    }
  });
  test('every picture has its own place on the sheet, clear of the white strip the wood reads', () => {
    for (const [n, board] of [[4, true], [3, false], [1, false]]) {
      const S = sheetLayout(n, board), all = [...S.cards, ...(S.cork ? [S.cork] : [])];
      expect(S.cards.length).toBe(n);
      for (const [i, a] of all.entries()) {
        expect([a[0] >= 0, a[1] > 8, a[0] + a[2] <= S.w, a[1] + a[3] <= S.h]).toEqual([true, true, true, true]);
        for (const b of all.slice(i + 1)) expect(a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]).toBe(false);
      }
    }
  });
});
