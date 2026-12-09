// Realm palettes (S-027, js/realms/palettes.js; docs/roadmap/bible/art-audio.md#palettes): home's palette is the shipped
// look, and skyFrom / cloudFrom change only colours. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { atmo as TA } from '../js/tune.js';
import { REGIONS } from '../js/data.js';
import { CLOUD, KEYS } from '../js/sky-home.js';
import { HOME_LAYERS, PALETTES, cloudFrom, fogOf, hexOf, mixHex, paletteOf, skyFrom, waterOf } from '../js/realms/palettes.js';
import { REALMS } from '../js/realms/index.js';

const SB = PALETTES.sandbox;
const row = (rows, h) => rows.find((r) => r[0] === h);

describe('home is the shipped look', () => {
  test('fog deep-equals TUNE.atmo.fog (the same object)', () => {
    expect(PALETTES.home.fog).toEqual(TA.fog);
    expect(PALETTES.home.fog).toBe(TA.fog);
  });
  test('skyFrom(KEYS, home.sky) deep-equals KEYS, as a copy', () => {
    const rows = skyFrom(KEYS, PALETTES.home.sky);
    expect(rows).toEqual(KEYS);
    expect(rows).not.toBe(KEYS);
    expect(skyFrom(KEYS)).toEqual(KEYS);
    expect(skyFrom(KEYS, null)).toEqual(KEYS);
  });
  test('the 7 layers are the splat keys buildTerrain used before, in slot order; the ambience keys are the regions', () => {
    expect(PALETTES.home.layers).toEqual(['grass', 'forest', 'meadow', 'sand', 'snow', 'dirt', 'rock']);
    expect(HOME_LAYERS).toEqual(PALETTES.home.layers);
    // js/terrain.js imports three: its source says its slot list is this one
    const src = readFileSync(new URL('../js/terrain.js', import.meta.url), 'utf8');
    expect(src).toContain('export const TERRAIN_LAYERS = HOME_LAYERS;');
    expect(Object.keys(PALETTES.home.ambience)).toEqual(REGIONS.map((r) => r.id));
  });
  test('every realm names a palette that exists', () => {
    for (const id in REALMS) expect(Object.hasOwn(PALETTES, REALMS[id].palette)).toBe(true);
    expect(paletteOf('nowhere')).toBe(PALETTES.home);
    expect(paletteOf('toString')).toBe(PALETTES.home);
  });
});

describe('skyFrom / cloudFrom change only colours', () => {
  const rows = skyFrom(KEYS, SB.sky);
  test('same hours, same sun colours, intensities and hemisphere', () => {
    expect(rows.length).toBe(KEYS.length);
    rows.forEach((r, i) => {
      expect(r[0]).toBe(KEYS[i][0]);
      expect(r.slice(3)).toEqual(KEYS[i].slice(3));
      for (const c of r.slice(1, 3)) expect(Number.isInteger(c) && c >= 0 && c <= 0xffffff).toBe(true);
    });
    expect(KEYS).toEqual(skyFrom(KEYS));   // KEYS itself untouched
  });
  test('a partial override keeps home colours for what it leaves out', () => {
    const r = skyFrom(KEYS, { day: ['#000001', '#000002'] });
    expect(row(r, 7.6).slice(1, 3)).toEqual([1, 2]);
    for (const h of [0, 4.8, 6, 16.9, 18, 19.5, 24]) expect(row(r, h)).toEqual(row(KEYS, h));
  });
  test('clouds: day / dusk / night rows, 16.9 between day and dusk; hours unchanged', () => {
    const c = cloudFrom(CLOUD, SB.cloud);
    expect(c.map((r) => r[0])).toEqual(CLOUD.map((r) => r[0]));
    for (const h of [7.6, 16.4]) expect(row(c, h)[1]).toBe(0xffffff);
    for (const h of [5.6, 6.8, 17.6, 18.6]) expect(row(c, h)[1]).toBe(0xffd0e0);
    for (const h of [0, 4.8, 19.8, 24]) expect(row(c, h)[1]).toBe(0x6a6090);
    expect(row(c, 16.9)[1]).toBe(mixHex(0xffffff, 0xffd0e0, 0.35));
    expect(cloudFrom(CLOUD, { night: '#010203' }).filter((r, i) => r[1] !== CLOUD[i][1]).map((r) => r[0])).toEqual([0, 4.8, 19.8, 24]);
  });
});

describe('the sandbox palette', () => {
  test('visibly different from home: its own fog and water, its own slot-0 layer; home keys elsewhere', () => {
    expect(fogOf(SB, 'sandbox')).not.toEqual(fogOf(PALETTES.home, 'sandbox'));
    expect(waterOf(SB)).not.toEqual(waterOf(PALETTES.home));
    expect(fogOf(SB, 'woods')).toBe(TA.fog.woods);          // a missing id: TUNE.atmo.fog's row
    expect(fogOf(SB, 'nowhere')).toBe(TA.fog.village);      // then the village's
    expect(fogOf(PALETTES.home, 'woods')).toBe(TA.fog.woods);
    expect(SB.layers.length).toBe(7);
    expect(SB.layers[0]).not.toBe(HOME_LAYERS[0]);
    expect(SB.layers.slice(1)).toEqual(HOME_LAYERS.slice(1));
    expect(SB.swatch.map(hexOf).every((v) => v != null)).toBe(true);
  });
  test('hexOf reads numbers and #rrggbb strings only', () => {
    expect(hexOf('#5a4a9a')).toBe(0x5a4a9a);
    expect(hexOf('5a4a9a')).toBe(0x5a4a9a);
    expect(hexOf(0x123456)).toBe(0x123456);
    expect(hexOf('#fff')).toBe(null);
    expect(hexOf(null)).toBe(null);
    expect(mixHex(0x000000, 0xffffff, 0.5)).toBe(0x808080);
  });
});
