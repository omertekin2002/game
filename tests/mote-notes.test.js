// S-090b: Mote's traces: which note a scrap lamp holds (js/content/mote-notes.js), the words against the bible's, the record a land lists
// (js/realms/dress.js dressTrace), the jar (js/props.js) and the Lore section. In the page: js/debug/tests/duskwick-traces.js. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { MOTE_NOTES, moteNote, noteEffects, noteFlag, noteFor, noteRead, notesRead } from '../js/content/mote-notes.js';
import { apply, beacons } from '../js/cond.js';
import { matchFlag } from '../js/content/flags.js';
import { allText, has, t } from '../js/text/index.js';
import { freshState, normalize } from '../js/save.js';
import { CFG } from '../js/data.js';
import { SCRAP_GLASS, scrapLampModel } from '../js/props.js';
import { dressTrace, isTrace, standable } from '../js/realms/dress.js';
import { generateRealm, RECIPES } from '../js/realms/index.js';
import { attachPost, decoCovered } from '../js/world-post.js';
import { poiAnchors } from '../js/realms/coverage.js';
import { spiralPoints } from '../js/spiral.js';
import { TRACE } from '../js/world-const.js';

const ISLES = ['pinewhistle', 'archwater', 'threemills'], TOWER = 'tower:mote-trace', trace = (l) => l + ':mote-trace';
const doc = (f) => readFileSync(join(import.meta.dir, '../docs/roadmap/bible', f), 'utf8');
/** a save with n beacons lit and the notes of `read` (numbers) read */
function save(n, read = []) {
  const S = freshState(CFG.seed);
  ISLES.slice(0, n).forEach((l, i) => { S.flags['beacon:' + l] = i + 1; });
  for (const k of read) S.flags['seen:mote-note-' + k] = true;
  expect(beacons(S)).toBe(n);
  return S;
}
const id = (note) => note && note.n;
/** what the module does at a lamp (js/mote-traces.js read) → the note's number, or null */
const readAt = (S, tr) => { const n = noteFor(S, tr); if (n && !noteRead(S, n)) apply(S, noteEffects(n)); return id(n); };

describe('which note', () => {
  test('by the beacons lit and what was read, every combination', () => {
    //             read: none, 1, 2, 1 and 2
    const want = { 0: [1, 1, 1, 1], 1: [1, 2, 1, 2], 2: [1, 2, 1, null], 3: [1, 2, 1, null] };
    for (const n in want) expect([n, [[], [1], [2], [1, 2]].map((r) => id(noteFor(save(+n, r), trace('archwater'))))]).toEqual([n, want[n]]);
  });
  test('note 3 at the Tower\'s door only, whatever else is read, and nothing but it there', () => {
    for (const n of [0, 1, 2, 3]) for (const r of [[], [1], [2], [3], [1, 2], [1, 2, 3]]) {
      expect([n, r, id(noteFor(save(n, r), TOWER))]).toEqual([n, r, 3]);
      for (const l of [...ISLES, 'duskwick']) { const k = noteFor(save(n, r), trace(l)); expect(k).not.toBeUndefined(); expect(id(k)).not.toBe(3); }
    }
  });
  test('all six orders of the isles, with any lamps passed by: in order, and none is ever lost', () => {
    const orders = ISLES.flatMap((a) => ISLES.filter((b) => b !== a).map((b) => [a, b, ISLES.find((c) => c !== a && c !== b)]));
    expect(orders.length).toBe(6);
    for (const order of orders) for (let skip = 0; skip < 8; skip++) {
      const S = freshState(CFG.seed), got = [];
      order.forEach((l, i) => { if (!(skip & (1 << i))) got.push(readAt(S, trace(l))); S.flags['beacon:' + l] = i + 1; });
      // going round the lamps again, whatever was missed
      for (const l of [...order, ...order]) got.push(readAt(S, trace(l)));
      const first = got.filter((n, i) => n !== null && got.indexOf(n) === i);
      expect([order.join(), skip, first, got.at(-1)]).toEqual([order.join(), skip, [1, 2], null]);
      if (skip === 0) expect(got.slice(0, 3)).toEqual([1, 2, null]);
      if (skip === 1) expect(got.slice(0, 2)).toEqual([1, 2]);   // the first isle's passed by: note 1 waits at the second
      expect(notesRead(S).map(id)).toEqual([1, 2]);
    }
  });
  test('reading is a flag of the save, kept by it; a page for the feed comes with it; the lamp on the first isle answers its beacon', () => {
    const S = save(0), n = noteFor(S, trace('threemills'));
    expect(apply(S, noteEffects(n))).toEqual([{ ev: 'flag', key: 'seen:mote-note-1', value: true }, { ev: 'journal', id: 'mote-note-1' }]);
    expect(normalize(JSON.parse(JSON.stringify(S))).flags['seen:mote-note-1']).toBe(true);
    expect(id(noteFor(S, trace('threemills')))).toBe(1);   // read again until the beacon burns
    S.flags['beacon:threemills'] = 1;
    expect(id(noteFor(S, trace('threemills')))).toBe(2);
    for (const k of MOTE_NOTES) { expect(matchFlag(noteFlag(k)).kind).toBe('seen'); expect(moteNote(k.id)).toBe(k); expect(!!k.when).not.toBe(!!k.trace); }
  });
});

describe('the words (story.md#motes-traces, charter.md#name-use)', () => {
  test('the three notes are the bible\'s, at most 220 characters, signed "— M"; Hoot has a word on each; Pip has none', () => {
    const story = doc('story.md'), at = story.indexOf('<a id="motes-traces"></a>'), part = story.slice(at, story.indexOf('<a id="kindle"></a>', at));
    for (const n of MOTE_NOTES) {
      const s = t(n.text);
      expect([n.id, part.includes(`"${s}"`), s.length <= 220, s.endsWith(' — M'), has(n.margin), has(n.name)]).toEqual([n.id, true, true, true, true, true]);
    }
    expect(part).toContain(`"${t('mote.lamp.empty')}"`);
    expect(MOTE_NOTES.map((n) => t(n.margin))).toEqual(['Hoo. Neat handwriting. Small. Someone who writes a lot of letters and sends none.', 'He writes \'she\'. Who is she?', 'Hoo. \'Rest.\' I do not like that word here.']);
  });
  test('nothing here says his name; the Field Notes do once he has', () => {
    for (const [k, s] of Object.entries(allText())) if (k.startsWith('mote.')) expect([k, /mote|thief/i.test(s)]).toEqual([k, false]);
    expect([t('ui.lore.notes'), t('ui.lore.notes.mote')]).toEqual(['Notes signed M', 'Mote']);
  });
});

describe('in the world', () => {
  test('a land lists { id, x, z } and no more: the lamp on the outermost turn, on ground he can stand on', () => {
    const W = generateRealm('duskwick'), chest = W.chests.find((c) => c.id === 'duskwick:c4');
    expect([W.storyMarks.length, W.storyMarks.filter(isTrace)]).toEqual([8, []]);   // (Duskwick has none of his, only the eight stilt lamps, S-091b: its beacon is the Tower's, S-163)
    for (const [x, z] of [[chest.x + 3, chest.z + 1], [-8, 128], [80, -84]]) {
      const r = dressTrace(W, { id: 'duskwick:mote-trace', x, z });
      expect([r.kind, r.y, +Math.hypot(r.lamp.x - x, r.lamp.z - z).toFixed(6)]).toEqual(['mote-trace', W.ground(x, z), TRACE.lamp]);
      expect([+(r.lamp.y - W.ground(r.lamp.x, r.lamp.z)).toFixed(6), standable(W, r.lamp.x, r.lamp.z)]).toEqual([0, true]);
      expect(dressTrace(W, { ...r })).toEqual(r);   // (made whole twice is the same)
    }
    const hung = dressTrace(W, { id: TOWER, x: 1, y: 30.2, z: 2, rot: 1.5, scorch: false });
    expect([hung.lamp, hung.solid, hung.rot]).toEqual([{ x: 1, y: 30.2, z: 2 }, undefined, 1.5]);
  });
  test('generateRealm makes a land\'s bare row whole, and another story mark is left as it was', () => {
    const P = RECIPES.lagoon.prototype, was = P.postPasses, other = { id: 'duskwick:lamp-3', x: 30, z: -31 };
    let W;
    P.postPasses = function () { this.storyMarks = [{ id: 'duskwick:mote-trace', x: 23, z: -30 }, { ...other }]; };   // (as an isle's placeIsleStories will: S-106a, S-127a, S-148a)
    try { W = generateRealm('duskwick'); } finally { P.postPasses = was; }
    const [r, o] = W.storyMarks;
    expect([r.kind, r.y, +Math.hypot(r.lamp.x - 23, r.lamp.z + 30).toFixed(6), Number.isFinite(r.rot), r.solid]).toEqual(['mote-trace', W.ground(23, -30), TRACE.lamp, true, { r: TRACE.r + 0.05, h: 0.05, body: false }]);
    expect(o).toEqual(other);
    expect(attachPost(W).filter((c) => /^duskwick:(mote-trace|lamp-3)$/.test(c.post)).map((c) => [c.post, c.body])).toEqual([['duskwick:mote-trace', false]]);
  });
  test('its solid stops nobody and only keeps the grass off; a story mark is a point of interest', () => {
    const W = generateRealm('duskwick'), at = [23, -30], n = W.colliders.length;
    W.storyMarks = [dressTrace(W, { id: 'duskwick:mote-trace', x: at[0], z: at[1] })];
    const mine = attachPost(W).filter((c) => c.post === 'duskwick:mote-trace');
    expect([mine.length, mine[0].body, W.colliders.length > n]).toEqual([1, false, true]);
    expect(mine[0].y1 - W.ground(...at)).toBeLessThan(0.4);
    const covered = decoCovered(W);
    expect([covered({ x: at[0] + 0.7, z: at[1] }), covered({ x: at[0] + 1.2, z: at[1] })]).toEqual([true, false]);
    expect(poiAnchors(W).filter((p) => p.kind === 'story').map((p) => p.id)).toEqual(['duskwick:mote-trace']);
  });
  test('the traces to come are known by their ids; other story marks are left alone', () => {
    for (const k of [...ISLES.map(trace), TOWER, 'home:mote-trace-cairn']) expect(isTrace({ id: k })).toBe(true);
    expect(isTrace({ id: 'x:row', kind: 'mote-trace' })).toBe(true);
    for (const k of ['duskwick:lamp-3', 'home:mote-traces', 'x:mote-tracery']) expect(isTrace({ id: k })).toBe(false);
  });
  test('the jar: a quarter of a metre, at most 220 triangles in one mesh, glass last and see-through; without the note the paper is gone and nothing else', () => {
    const tris = (g) => g.attributes.position.count / 3, full = scrapLampModel(true).geo, bare = scrapLampModel(false).geo, box = full.boundingBox;
    expect(tris(full)).toBeLessThanOrEqual(220);
    expect(tris(full) - tris(bare)).toBe(12);
    expect(box.max.y).toBeGreaterThan(0.24); expect(box.max.y).toBeLessThan(0.26); expect(box.min.y).toBeGreaterThanOrEqual(0);
    const c = full.attributes.color, a = Array.from({ length: c.count }, (_, i) => c.getW(i)), k = a.findIndex((v) => v < 1);
    expect([c.itemSize, a.slice(0, k).every((v) => v === 1), a.slice(k).every((v) => Math.abs(v - SCRAP_GLASS) < 1e-6), k > 0]).toEqual([4, true, true, true]);
    // the paper stands inside the glass
    const p = full.attributes.position; const paper = new THREE.Color(0xf3ead8); let far = 0, top = 0, n = 0;
    for (let i = 0; i < k; i++) if (Math.abs(c.getZ(i) - paper.b) < 1e-3) { n++; far = Math.max(far, Math.hypot(p.getX(i), p.getZ(i))); top = Math.max(top, p.getY(i)); }
    expect(n).toBe(36); expect(far).toBeLessThan(0.07); expect(top).toBeLessThan(0.15);
  });
  test('three turns, plain: the Lamplighters\' Spiral, a sign, keeps its two and a half and its tick', () => {
    const turned = (P) => { let s = 0; for (let i = 1; i < P.length; i++) { const d = Math.atan2(P[i][1], P[i][0]) - Math.atan2(P[i - 1][1], P[i - 1][0]); s += Math.atan2(Math.sin(d), Math.cos(d)); } return s / (Math.PI * 2); };
    const mine = spiralPoints(1, 120, 3), sign = spiralPoints(1);
    expect([+turned(mine).toFixed(3), mine.length]).toEqual([3, 121]);
    expect([+turned(sign.slice(0, -1)).toFixed(3), sign.length]).toEqual([2.5, 92]);
  });
});
