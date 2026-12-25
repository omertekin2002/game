// The Bottle Chain and the Lamp Logs (S-075a): js/content/letters.js against the bible's tables and texts
// (docs/roadmap/bible/lore.md#bottle-table, #log-table), the texts that ship, the counts, and the pages handed over as items.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { SECRETS, secrets } from '../js/data.js';
import { freshState, isCollect, loadSave } from '../js/save.js';
import { mark } from '../js/content/collect.js';
import { BOTTLES, LOGS, foundLetter, hasLetter, letterCount, letterIds, letterRow, letterRows, letterText, writerOf } from '../js/content/letters.js';
import { apply } from '../js/cond.js';
import { give } from '../js/items.js';
import { addText, allText, dropText, has as hasText } from '../js/text/index.js';
import { chainBottleModel, logNicheModel } from '../js/props.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const md = read('docs/roadmap/bible/lore.md');
/** the rows of the first table after an anchor → cells without markdown */
const table = (anchor) => md.slice(md.indexOf(`<a id="${anchor}"></a>`)).split('\n\n')[1].split('\n').slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.replace(/[*`]/g, '').trim()));
const save = () => freshState(7151);

describe('the letters table', () => {
  test('twelve bottles and thirty logs, numbered in order, every key one the v9 save keeps', () => {
    expect([BOTTLES.length, LOGS.length]).toEqual([12, 30]);
    for (const r of [...BOTTLES, ...LOGS]) {
      expect([r.kind, r.n, r.key, isCollect(r.kind, r.key)]).toEqual([r.kind, letterRows(r.kind).indexOf(r) + 1, `${r.land}:${r.n}`, true]);
      expect(letterRow(r.kind, r.n)).toBe(r);
    }
    expect([letterRow('bottle', 0), letterRow('bottle', 13), letterRow('log', 31), letterRow('acorn', 1), letterRow('toString', 1)]).toEqual([null, null, null, null, null]);
  });
  test('the bottles are the bible\'s: writer, key, paper, and a hand of its own', () => {
    const rows = table('bottle-table');
    expect(rows.length).toBe(12);
    rows.forEach((c, i) => {
      const r = BOTTLES[i], name = c[2].split(',')[0];
      expect([r.n, r.key, r.paper]).toEqual([+c[0], c[6], c[8]]);
      expect(r.n === 12 ? c[2].startsWith('(unsigned)') && r.writer === '?' : name === r.writer).toBe(true);
    });
    expect(new Set(BOTTLES.map((r) => r.hand)).size).toBe(12);
    expect(rows[11][7]).toContain('hand_' + BOTTLES[11].hand);
  });
  test('the logs are the bible\'s: title, keeper, key', () => {
    const rows = table('log-table');
    expect(rows.map((c) => [+c[0], c[1], c[2].replace(' (copied)', ''), c[5]])).toEqual(LOGS.map((r) => [r.n, r.title, r.keeper, r.key]));
  });
});

describe('the texts', () => {
  test('Bottle 12 ships with the keepsake\'s LOCKED text and no signature; every shipped text is a letter\'s, whole, and the bible\'s', () => {
    expect(letterText(BOTTLES[11])).toEqual({ head: 'Bottle 12 · about a hundred years old', body: [SECRETS.find((s) => s.id === 'bottle').lines[1].replace(/^"|"$/g, '')], sign: '' });
    const ids = Object.keys(allText()).filter((id) => /^lore\.(bottle|log)\./.test(id)), all = [...BOTTLES, ...LOGS], known = new Set();
    for (const r of all) {
      const T = letterIds(r), mine = [T.head, ...T.body, T.sign];
      mine.forEach((id) => known.add(id));
      if (!mine.some((id) => ids.includes(id))) continue;
      expect([r.key, hasLetter(r)]).toEqual([r.key, true]);
      expect([r.key, hasText(T.sign)]).toEqual([r.key, r !== BOTTLES[11]]);   // the only unsigned one
      const s = letterText(r), flat = md.replace(/\n> /g, ' ');
      if (r.kind === 'log') expect(s.head).toBe(r.title); else expect(md).toContain('**Head:** ' + s.head);
      for (const p of s.body) expect(flat).toContain(p);
      if (s.sign) expect(md).toContain(s.sign);
    }
    expect(ids.filter((id) => !known.has(id))).toEqual([]);
    expect(all.filter(hasLetter).map((r) => r.key)).toEqual(['duskwick:1', 'home:12', 'duskwick:1', 'duskwick:4', 'duskwick:9', 'duskwick:10']);   // a step that ships a letter adds its key here
  });
  test('the first Lamp Log is the myth, one paragraph a line', () => {
    expect(letterIds(LOGS[0]).body).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'lore.myth.' + n));
    const own = md.slice(md.indexOf('<a id="myth"></a>')).split('\n').filter((l) => l.startsWith('> ')).slice(0, 8).map((l) => l.slice(2));   // (S-091: word for word)
    expect(letterText(LOGS[0])).toEqual({ head: 'The Song of the Sea-Caught Star', body: own, sign: '— copied from the old song by Keeper Taper' });
  });
  test('every shipped letter has its writer\'s hand in styles.css, and the ink passes 4.5:1 on its paper; so does the print on the log page', () => {
    const css = read('styles.css'), lin = (v) => (v /= 255, v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16))).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const r of BOTTLES.filter(hasLetter)) {
      const m = new RegExp(`^\\.hand_${r.hand} \\{ color: (#[0-9a-f]{6});`, 'm').exec(css);
      expect([r.hand, !!m]).toEqual([r.hand, true]);
      expect(ratio(m[1], r.paper)).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio('#3d2f22', '#efe6d0')).toBeGreaterThanOrEqual(4.5);
  });
});

test('the models: a corked bottle without its sand when afloat, and the arched niche with its Spiral, 0.6 m tall and at most 200 triangles', () => {
  const tris = (...bs) => bs.reduce((n, b) => n + (b.geo.index ? b.geo.index.count : b.geo.attributes.position.count) / 3, 0);
  const box = (b) => { b.geo.computeBoundingBox(); return b.geo.boundingBox; };
  const on = chainBottleModel(false), off = chainBottleModel(true), N = logNicheModel();
  expect([!!on.lid, !!off.lid, box(on.main).min.y < -0.015, tris(on.main) - tris(off.main) > 20]).toEqual([true, true, true, true]);
  // its shoulder narrows from the body (it ends at x 0.14) to the neck (from x 0.22), never the other way
  for (const m of [on.main, off.main]) {
    const P = m.geo.attributes.position, r = (x) => Math.max(...[...Array(P.count).keys()].filter((i) => Math.abs(P.getX(i) - x) < 0.002).map((i) => Math.hypot(P.getY(i) - 0.07, P.getZ(i))));
    expect([0.14, 0.22, 0.28].map((x) => +r(x).toFixed(3))).toEqual([0.08, 0.035, 0.034]);
  }
  expect(tris(N.niche, N.page, N.spiral)).toBeLessThanOrEqual(200);
  const b = box(N.niche), s = box(N.spiral), p = box(N.page);
  expect([b.min.y, b.max.y, b.max.x - b.min.x, b.max.z - b.min.z].map((v) => +v.toFixed(2) + 0)).toEqual([0, 0.6, 0.45, 0.36]);
  expect(s.min.z).toBeGreaterThan(b.max.z);                                       // the spiral lies on the keystone's face, not in it
  // the keystone is darker than the stone round it, and no other face lies in the plane of its front (they would flicker)
  const P = N.niche.geo.attributes.position, C = N.niche.geo.attributes.color, front = [...Array(P.count).keys()].filter((i) => P.getZ(i) > b.max.z - 0.004);
  expect(front.length > 0 && front.every((i) => Math.abs(P.getX(i)) < 0.086 && C.getX(i) < 0.4)).toBe(true);
  expect([p.min.y > 0.09, p.max.y < 0.43, p.min.x > -0.155, p.max.x < 0.155]).toEqual([true, true, true, true]);   // the page rests inside
  const n = N.spiral.geo.attributes.normal;
  expect(Math.min(...Array.from({ length: n.count }, (_, i) => n.getZ(i)))).toBeGreaterThan(0.99);   // and faces out
});

describe('found and counted', () => {
  test('n of the letters there are to find; one whose text is not in the game yet counts once it is found', () => {
    const S = save();
    expect([letterCount(S, 'bottle'), letterCount(S, 'log')]).toEqual([{ n: 0, total: 2 }, { n: 0, total: 4 }]);
    mark(S, 'bottle', 'home:12');
    expect([foundLetter(S, BOTTLES[11]), foundLetter(S, BOTTLES[0]), letterCount(S, 'bottle')]).toEqual([true, false, { n: 1, total: 2 }]);
    const T = { 'lore.bottle.2.head': 'A test', 'lore.bottle.2.body': 'A test.' };
    addText(T);
    try {
      expect(letterCount(S, 'bottle')).toEqual({ n: 1, total: 3 });
      mark(S, 'bottle', 'threemills:2');
      expect(letterCount(S, 'bottle')).toEqual({ n: 2, total: 3 });
    } finally { dropText(Object.keys(T)); }
    expect([hasText('lore.bottle.2.head'), letterCount(S, 'bottle')]).toEqual([false, { n: 2, total: 2 }]);
    mark(S, 'bottle', 'home:3');   // a key the save keeps that is no letter's
    expect(letterCount(S, 'bottle').n).toBe(2);
  });
  test('the unsigned letter\'s writer is "?" until the true ending', () => {
    const S = save();
    expect([writerOf(S, BOTTLES[11]), writerOf(S, BOTTLES[0])]).toEqual(['?', 'Oona']);
    S.flags.trueEnding = true;
    expect(writerOf(S, BOTTLES[11])).toBe('Elder Shellby, aged about ten');
  });
  test('the keepsake bottle is Bottle 12 after the next load, however it was found', () => {
    const S = save();
    secrets.find(S, 'bottle');
    expect(foundLetter(loadSave(structuredClone(S), 7151), BOTTLES[11])).toBe(true);
  });
  test('the pages Granny Wick hands over mark their Lamp Logs as they are given, by hand or by an effect, and only those', () => {
    const S = save();
    give(S, 'log:1');
    expect(S.collect.log).toEqual({ 'duskwick:1': true });
    apply(S, ['give:log:2', 'collect:log:duskwick:2']);
    expect([S.items, S.collect.log]).toEqual([{ 'log:1': 1, 'log:2': 1 }, { 'duskwick:1': true, 'duskwick:2': true }]);
    give(S, 'lantern');
    expect(Object.keys(S.collect.log).length).toBe(2);
    expect(loadSave(structuredClone(S), 7151).collect.log).toEqual(S.collect.log);
  });
});
