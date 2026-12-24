// js/realms/stats.js (S-074) is what tools/realm-stats.mjs writes today: every realm is generated again and each list
// compared, so a step that adds a find and forgets to run the tool fails here with the land and the list.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { realmStats, statsFile } from '../tools/realm-stats.mjs';
import { STATS } from '../js/realms/stats.js';
import { REALMS } from '../js/realms/index.js';
import { landOf } from '../js/completion.js';
import { CFG } from '../js/data.js';
import { freshState, loadSave } from '../js/save.js';
import { finishSave } from './lib/finished-save.js';
import { letterCount } from '../js/content/letters.js';

/** what differs between the file and a fresh run → ['home.chests: missing coin_9', ...] */
function stale(file, fresh) {
  const out = [], flat = (v) => (Array.isArray(v) ? v : Object.entries(v || {}).map(([k, n]) => `${k}: ${n}`));
  for (const land of new Set([...Object.keys(file), ...Object.keys(fresh)])) {
    const a = file[land] || {}, b = fresh[land] || {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = flat(a[k]), y = flat(b[k]), miss = y.filter((i) => !x.includes(i)), extra = x.filter((i) => !y.includes(i));
      if (miss.length) out.push(`${land}.${k}: missing ${miss.join(', ')}`);
      if (extra.length) out.push(`${land}.${k}: no longer there: ${extra.join(', ')}`);
      if (!miss.length && !extra.length && x.join('|') !== y.join('|')) out.push(`${land}.${k}: another order`);
    }
  }
  return out;
}

describe('js/realms/stats.js', () => {
  const fresh = realmStats();
  test('is fresh: run `node tools/realm-stats.mjs` after a step that adds a find', () => {
    expect(stale(STATS, fresh)).toEqual([]);
    expect(readFileSync(new URL('../js/realms/stats.js', import.meta.url), 'utf8')).toBe(statsFile(fresh));
  });
  test('two runs write the same file', () => { expect(statsFile(realmStats())).toBe(statsFile(fresh)); });
  test('a hand-edited file fails with the land and the list named', () => {
    const edit = (fn) => { const s = structuredClone(STATS); fn(s); return stale(s, fresh); };
    expect(edit((s) => s.home.chests.pop())).toEqual([`home.chests: missing ${STATS.home.chests.at(-1)}`]);
    expect(edit((s) => s.home.vistas.push('home:v9'))).toEqual(['home.vistas: no longer there: home:v9']);
    expect(edit((s) => { s.home.chestGems.coin_0 = 99; })).toEqual(['home.chestGems: missing coin_0: 10', 'home.chestGems: no longer there: coin_0: 99']);
    expect(edit((s) => s.home.regions.reverse())).toEqual(['home.regions: another order']);
    expect(edit((s) => { delete s.cloudbell; })).toContain('cloudbell.regions: missing cloudbell:cloudbell');
  });
  test('one entry per land, in REALMS order; the debug realms are out, a dungeon counts for its land', () => {
    expect(Object.keys(STATS)).toEqual(Object.keys(REALMS).filter((id) => !REALMS[id].debug && landOf(REALMS, id) === id));
    expect(STATS.home.chests).toContain('under_roots:r4:c1');
    expect(JSON.stringify(STATS)).not.toContain('sandbox');
  });
  test('home: the 14 chests and the four thornvine pouches, the keepsakes, the regions, the shipped bottle as number 12', () => {
    const H = STATS.home;
    expect(H.chests.filter((id) => !id.includes(':'))).toHaveLength(14);
    expect(H.chests.filter((id) => id.startsWith('home:thorn-'))).toHaveLength(4);
    expect([H.keepsakes, H.regions, H.bottles[0]]).toEqual([['acorn', 'stone', 'bottle', 'pouch'], ['0', '1', '2', '3', '4'], 'home:12']);
  });
  test('the "(n/N)" of a bottle or a Lamp Log just found (js/content/letters.js, by their texts) counts what the worlds hold, hidden lands too', () => {
    for (const [kind, list] of [['bottle', 'bottles'], ['log', 'logs']]) expect([kind, letterCount(freshState(CFG.seed), kind).total]).toEqual([kind, Object.values(STATS).reduce((n, L) => n + L[list].length, 0)]);
  });
  test('gems: every chest with gems says how many; the heart chests are the ones without', () => {
    for (const [land, L] of Object.entries(STATS)) {
      expect([land, Object.keys(L.chestGems).filter((id) => !L.chests.includes(id))]).toEqual([land, []]);
      expect(Object.values(L.chestGems).every((n) => Number.isInteger(n) && n > 0)).toBe(true);
    }
    expect(STATS.home.chests.filter((id) => !Object.hasOwn(STATS.home.chestGems, id))).toEqual(['hc_meadow', 'hc_shores', 'hc_peaks', 'hc_woods']);
  });
  test('no id twice, and the save keeps every one of them', () => {
    for (const [land, L] of Object.entries(STATS)) for (const [k, v] of Object.entries(L)) if (Array.isArray(v)) expect([land, k, new Set(v).size]).toEqual([land, k, v.length]);
    const S = finishSave(freshState(CFG.seed)), back = loadSave(JSON.parse(JSON.stringify(S)), CFG.seed);
    for (const k of ['chests', 'secrets', 'visited', 'travel', 'flags', 'collect', 'bestiary', 'quests', 'plushies', 'rematches', 'maxHp']) expect([k, back[k]]).toEqual([k, S[k]]);
  });
});
