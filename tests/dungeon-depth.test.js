// The depth test (S-060b; docs/roadmap/bible/dungeons.md R14, #depth-counts, #depth-test): each story dungeon asks enough of the player, by
// the solver's replay of its own solution (tests/lib/dungeon-depth.js). A dungeon's depth step adds its row to LANDED; one whose data
// exists without a row is reported as pending and not failed. Prints a table per dungeon, for the PR. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { REALMS } from '../js/realms/index.js';
import { compile } from '../js/realms/dungeon-compile.js';
import { depth } from './lib/dungeon-depth.js';

/** the dungeons whose depth step has landed: the step, the rooms the bible's table gives them (all, counted), the kinds of beat that are
 *  their signature or tool, and for the first dungeon its own floors (R14: rooms, beats and compound rooms in place of 1.6 and 4) */
const LANDED = {
  under_roots: { step: 'S-060b', rooms: 11, counted: 8, tool: ['kindle'], first: { beats: 12, compound: 2 } },
};

/** the rules dungeon d breaks (R14), one line each */
function faults(d, row) {
  const out = [], need = (ok, why) => { if (!ok) out.push(`${d.id}: ${why}`); }, min = row.first || { beats: Math.ceil(d.counted * 1.6 - 1e-9), compound: 4 };
  need(d.rooms === row.rooms && d.counted === row.counted, `${d.rooms} rooms, ${d.counted} counted; the bible has ${row.rooms} and ${row.counted}`);
  need(d.beats >= min.beats, `${d.beats} beats in ${d.counted} rooms, needs ${min.beats}`);
  need(d.compound.length >= min.compound, `${d.compound.length} compound rooms (${d.compound}), needs ${min.compound}`);
  need(d.flips === 1 && d.flipRooms.length >= 2, `${d.flips} flips changing ${d.flipRooms.length} rooms, needs one that changes 2`);
  need(d.boss.kinds.length >= 3, `the room before the boss (${d.boss.room}) asks for ${d.boss.kinds.join(', ') || 'nothing'}: needs 3 kinds`);
  return out;
}

describe('puzzle depth (R14)', () => {
  for (const [id, data] of Object.entries(DUNGEON_DATA)) {
    if (REALMS[id]?.debug) continue;   // (the test dungeons)
    const row = LANDED[id];
    test(`${id}: ${row ? `deep enough (${row.step})` : 'pending'}`, () => {
      const d = depth(data, row || {});
      console.log(`[depth] ${id}${row ? '' : ' (pending)'}: ${d.rooms} rooms, ${d.counted} counted, ${d.beats} beats (${(d.beats / d.counted).toFixed(2)} a room), ${d.compound.length} compound (${d.compound.join(', ')}), flip changes ${d.flipRooms.join(', ') || '-'}, before the boss (${d.boss.room}): ${d.boss.kinds.join(', ')}\n${d.table}`);
      if (row) expect(faults(d, row)).toEqual([]);
    }, 20000);
  }
  test('every landed row is a dungeon there is', () => { expect(Object.keys(LANDED).filter((id) => !DUNGEON_DATA[id])).toEqual([]); });

  const UR = DUNGEON_DATA.under_roots, row = LANDED.under_roots;
  test('it counts what is there: a room\'s beats, a room gone shallow, a flip that changes too little', () => {
    const by = (d) => Object.fromEntries(d.per.map((r) => [r.id, r.beats.map((b) => b.kind + (b.again ? '*' : '')).join(' ')])), d = depth(UR, row);
    expect(by(d)).toEqual({ r1: '', r2: 'switch kindle* kindle*', r3: 'block kindle*', r4: 'switch switch kindle', r5: '', r6: 'wave', r7: 'block kindle', r8: '', r9: '', r10: 'wave kindle flip', r11: 'block kindle' });
    expect([d.compound, d.flipRooms, d.boss]).toEqual([['r2', 'r7', 'r10', 'r11'], ['r2', 'r3'], { room: 'r7', kinds: ['wave', 'block', 'kindle'] }]);
    // the Glow Pit without its block, its plate and the bar they lift: one beat less there, and only two things to do before the boss
    const plain = { ...UR, entities: { ...UR.entities, 'r7:B1': {} }, solution: UR.solution.filter(([a, e]) => a !== 'push' || e !== 'r7:b1') }, p = depth(plain, row);
    expect([by(p).r7, p.compound.includes('r7'), p.beats]).toEqual(['kindle', false, d.beats - 1]);
    expect(faults(p, row).join()).toContain('the room before the boss (r7) asks for kindle');
    const poor = { ...d, beats: 11, compound: ['r2'], flipRooms: ['r2'], rooms: 10 };
    expect(faults(poor, row).map((m) => m.slice(13, 32))).toEqual(['10 rooms, 8 counted', '11 beats in 8 rooms', '1 compound rooms (r', '1 flips changing 1 ']);
    expect(faults({ ...d, compound: ['r2', 'r7', 'r10'] }, { ...row, first: undefined }).map((m) => m.slice(13))).toEqual(['3 compound rooms (r2,r7,r10), needs 4']);
  }, 20000);
  test('a dungeon has one flip', () => {
    const two = { ...UR, solution: null, entities: { ...UR.entities, 'r4:s1': { ...UR.entities['r4:s1'], flip: 'x' } } };
    expect(() => compile(two)).toThrow('is a second flip');
  });
});
