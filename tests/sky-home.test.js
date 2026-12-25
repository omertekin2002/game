// The isles on the home horizon (js/sky-home.js SKY_HOME, S-064): where each card stands, which are in the mist, and when their
// windows are lit. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync, statSync } from 'node:fs';
import { parse } from '../js/cond.js';
import { matchFlag } from '../js/content/flags.js';
import { FALLBACKS } from '../js/realms/fallbacks.js';
import { freshState } from '../js/save.js';
import { REALMS } from '../js/realms/index.js';
import { SKY_HOME, SKY_TABLES, azOf, cardState, windowAlpha, windowLit } from '../js/sky-home.js';

const save = (...flags) => { const S = freshState(); S.flags = Object.fromEntries(flags.map((f) => [f, true])); return S; };
const card = (land) => SKY_HOME.cards.find((c) => c.land === land);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NEAR = ['pinewhistle', 'archwater', 'duskwick', 'threemills'];
const lit = (S) => SKY_HOME.cards.filter((c) => windowLit(S, c)).map((c) => c.land);
const fogged = (S) => SKY_HOME.cards.filter((c) => cardState(S, c).fogged).map((c) => c.land);

describe('the six cards', () => {
  // land, card, bearing (atlas-home.md#sky), the az the sky draws it at, width
  const ROWS = [
    ['pinewhistle', 'horizon_isle_a', 330, -2.618, 190], ['archwater', 'horizon_isle_b', 112.5, 1.178, 165], ['duskwick', 'horizon_isle_c', 157.5, 0.393, 140],
    ['threemills', 'horizon_isle_d', 247.5, -1.178, 190], ['kettle', 'horizon_isle_e', 67.5, 1.963, 165], ['saltglass', 'horizon_isle_f', 202.5, -0.393, 210],
  ];
  test('each at its bearing and width, in the atlas order', () => {
    expect(SKY_HOME.cards.map((c) => [c.land, c.key, c.deg, c.w])).toEqual(ROWS.map(([land, key, deg, , w]) => [land, key, deg, w]));
    for (const [land, , , az] of ROWS) expect(wrap(card(land).az - az)).toBeCloseTo(0, 3);
    expect([SKY_HOME.R, SKY_HOME.y]).toEqual([760, 0]);
  });
  test('az and bearing agree both ways: north is -z, east +x, as the sky shader places a card', () => {
    for (const c of SKY_HOME.cards) {
      const x = Math.sin(c.az), z = Math.cos(c.az);   // js/sky.js SPRITE_VS
      expect((Math.atan2(x, -z) * 180 / Math.PI + 360) % 360).toBeCloseTo(c.deg, 6);
    }
    expect(Math.sin(azOf(90))).toBeCloseTo(1, 9);
    expect(Math.cos(azOf(0))).toBeCloseTo(-1, 9);
  });
  test('none within 0.32 rad of north (the plaza looks at the Great Tree there), and none over another', () => {
    for (const c of SKY_HOME.cards) expect(Math.abs(wrap(c.az - Math.PI))).toBeGreaterThan(0.32 + c.w / 2 / SKY_HOME.R);
    const by = [...SKY_HOME.cards].sort((a, b) => a.deg - b.deg);
    by.forEach((c, i) => { const n = by[(i + 1) % by.length]; expect(Math.abs(wrap(c.az - n.az))).toBeGreaterThan((c.w + n.w) / 2 / SKY_HOME.R); });
  });
  test('every window is on its painting, and every condition names a registered flag', () => {
    for (const c of SKY_HOME.cards) {
      expect(c.windows.length).toBeGreaterThan(0);
      for (const [u, v, size] of c.windows) { expect(u).toBeGreaterThan(0); expect(u).toBeLessThan(1); expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1); expect(size).toBeGreaterThan(0); expect(size).toBeLessThanOrEqual(0.06); }
      for (const a of [c.lit.any || c.lit, c.fogUntil || []].flat()) { const p = parse(a); expect([a, p.kind, !!matchFlag(p.key)]).toEqual([a, 'flag', true]); }
    }
  });
  test('the art: a card has no stand-in, a window has one', () => {
    for (const c of SKY_HOME.cards) expect(FALLBACKS['billboards.' + c.key]).toBe('F-none');
    expect(FALLBACKS['billboards.horizon_window']).toMatch(/^F-canvas:.*#ffd98a/);
    const M = new Function('window', readFileSync(new URL('../assets/manifest.js', import.meta.url), 'utf8') + ';return window.ASSET_MANIFEST;')({});
    for (const k of [...SKY_HOME.cards.map((c) => c.key), 'horizon_window']) expect([k, !!M.billboards[k], M.billboards[k].deferred, M.billboards[k].realm]).toEqual([k, true, true, undefined]);
  });
});

describe('the mist', () => {
  test('Kettle Isle and Saltglass Flats, until act2done; the four near isles never', () => {
    for (const S of [null, save(), save('wennaAwake'), save('wennaAwake', 'beacon:duskwick', 'stone:kettle')]) {
      expect(fogged(S)).toEqual(['kettle', 'saltglass']);
      expect(cardState(S, card('kettle'))).toEqual({ haze: 0.95, fogged: true });
      expect(cardState(S, card('archwater'))).toEqual({ haze: 0.5, fogged: false });
    }
    expect(fogged(save('act2done'))).toEqual([]);
    expect(cardState(save('act2done'), card('saltglass'))).toEqual({ haze: 0.5, fogged: false });
  });
});

describe('the windows', () => {
  test('before Wenna wakes the four near isles are lit; from I.6 on only a kindled beacon\'s, and a set stone\'s', () => {
    expect(lit(null)).toEqual(NEAR);
    expect(lit(save())).toEqual(NEAR);
    expect(lit(save('bloom', 'act2done'))).toEqual(NEAR);
    expect(lit(save('wennaAwake'))).toEqual([]);
    for (const land of NEAR) expect(lit(save('wennaAwake', 'beacon:' + land))).toEqual([land]);
    for (const land of ['kettle', 'saltglass']) expect(lit(save('wennaAwake', 'act2done', 'stone:' + land))).toEqual([land]);
    expect(lit(save('wennaAwake', 'act2done', 'stone:bell'))).toEqual([]);
  });
  test('they burn at night only, coming on through dusk', () => {
    const S = save(), c = card('duskwick');
    expect([0, 0.2, 0.35].map((n) => windowAlpha(S, c, n))).toEqual([0, 0, 0]);
    expect(windowAlpha(S, c, 0.5)).toBeCloseTo(0.5, 6);
    expect([0.65, 1].map((n) => windowAlpha(S, c, n))).toEqual([1, 1]);
    expect(windowAlpha(save('wennaAwake'), c, 1)).toBe(0);
  });
  test('a scene\'s own light (winT) stands in for the rule, for its isle only, and never by day', () => {
    const c = card('duskwick'), S = save(), dark = save('wennaAwake');
    expect(windowAlpha(S, c, 1, { horizon_isle_c: 0.25 })).toBe(0.25);
    expect(windowAlpha(S, c, 1, { horizon_isle_c: 0 })).toBe(0);
    expect(windowAlpha(dark, c, 1, { horizon_isle_c: 1 })).toBe(1);
    expect(windowAlpha(dark, c, 1, { horizon_isle_c: 7 })).toBe(1);
    expect(windowAlpha(dark, c, 0.5, { horizon_isle_c: 1 })).toBeCloseTo(0.5, 6);
    expect(windowAlpha(dark, c, 0, { horizon_isle_c: 1 })).toBe(0);
    expect(windowAlpha(S, card('archwater'), 1, { horizon_isle_c: 0 })).toBe(1);
    expect(windowAlpha(S, c, 1, { horizon_isle_c: null })).toBe(1);   // handed back
  });
});

describe('the horizon from Duskwick (S-091; atlas-isles.md#horizon)', () => {
  const D = SKY_TABLES.duskwick, of = (land) => D.cards.find((c) => c.land === land);
  test('home north-north-west with the Great Tree, Archwater, Threemills, at the bible\'s bearings; home\'s own rows are what they were', () => {
    expect(D.cards.map((c) => [c.land, c.key, c.deg, c.w])).toEqual([['home', 'horizon_home', 337.5, 200], ['archwater', 'horizon_isle_b', 45, 165], ['threemills', 'horizon_isle_d', 292.5, 190]]);
    for (const c of D.cards) expect((Math.atan2(Math.sin(c.az), -Math.cos(c.az)) * 180 / Math.PI + 360) % 360).toBeCloseTo(c.deg, 6);
    expect([SKY_TABLES.home, D.R, D.y]).toEqual([SKY_HOME, SKY_HOME.R, SKY_HOME.y]);
    // the way home is where the root-gate and the chalk arrow point, and the ones on the chart lie: as seen from there
    for (const id of Object.keys(SKY_TABLES)) expect([id, Object.hasOwn(REALMS, id)]).toEqual([id, true]);
  });
  test('the other isles\' windows burn by the same rule as seen from home, dark until each beacon; the Tree\'s crown from the first lantern on', () => {
    const on = (...f) => { const S = save('wennaAwake', ...f); return D.cards.filter((c) => windowAlpha(S, c, 1) === 1).map((c) => c.land); };
    expect([on(), on('ch8'), on('beacon:duskwick')]).toEqual([[], [], ['home']]);   // (a beacon is a lantern in the crown)
    expect([on('beacon:archwater'), on('beacon:threemills')]).toEqual([['home', 'archwater'], ['home', 'threemills']]);
    for (const c of ['archwater', 'threemills']) expect([of(c).windows, of(c).lit, of(c).fogUntil]).toEqual([card(c).windows, card(c).lit, card(c).fogUntil]);
    expect([of('home').windows, windowAlpha(save('beacon:archwater'), of('home'), 0)]).toEqual([[[0.50, 0.22, 0.05]], 0]);
    expect(windowLit(save('wennaAwake', 'ch8'), card('duskwick'))).toBe(false);   // (and home sees no light in the Tower either)
  });
  test('its painting is there, late like the others, and has no stand-in', () => {
    const M = new Function('window', readFileSync(new URL('../assets/manifest.js', import.meta.url), 'utf8') + ';return window.ASSET_MANIFEST;')({});
    expect([M.billboards.horizon_home, FALLBACKS['billboards.horizon_home']]).toEqual([{ src: 'assets/sprites/horizon_home.webp', deferred: true }, 'F-none']);
    expect(statSync(new URL('../assets/sprites/horizon_home.webp', import.meta.url)).size).toBeLessThanOrEqual(60 * 1024);
  });
});
