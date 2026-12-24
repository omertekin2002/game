// How deep a dungeon's puzzles go (S-060b; docs/roadmap/bible/dungeons.md R14, #depth-counts, #depth-test): what tests/dungeon-depth.test.js
// measures. It counts in the solver's own replay of the data's `solution`; no opinion of its own, so a beat nobody needs is a line
// of the solution somebody wrote. Pure.
//  A beat (its kind): a crystal or lever hit (`switch`, `lever`), a block brought to its last tile (`block`), a set of lanterns kindled for
//    the same thing, a bud or a hatch kindled (`kindle`), a wave some `clear` waits for (`wave`), the flip (`flip`). Lanterns nothing
//    listens to, chests, keys, locks, walking, hops and stairs are none.
//  A compound room: two of its beats of different kinds, one of them the dungeon's signature or tool, hang together inside it: they feed
//    one condition, or without the one the other (or one same later step of the room) cannot be done, all that happens in other
//    rooms taken as done.
import { compile, condIds, now, replay } from '../../js/realms/dungeon-compile.js';

/** the dungeons whose depth step has landed: the step, the rooms the bible's table gives them (all, counted), the kinds of beat that are
 *  their signature or tool, and for the first dungeon its own floors (R14: rooms, beats and compound rooms in place of 1.6 and 4). The
 *  playtime model (tools/hours.mjs) prices the compound rooms that depth() finds in these */
export const LANDED = {
  under_roots: { step: 'S-060b', rooms: 11, counted: 8, tool: ['kindle'], first: { beats: 12, compound: 2 } },
};

const clears = (when) => (when == null ? false : [when].flat(9).some((w) => String(w) === 'clear'));

/** depth(data, { tool: kinds }) → { id, rooms, counted, beats, per: [{ id, name, counted, beats, compound }], compound, flip: { rooms },
 *  boss: { room, kinds }, table } */
export function depth(data, { tool = ['kindle'] } = {}) {
  const c = compile(data), S = c.solution || [], R = replay(c, S), M = R.M, E = Object.values(c.ents), T = c.tiles;
  if (R.bad >= 0) throw new Error(`${c.id}: solution step ${R.bad + 1} is not legal`);
  const nFlip = S.findIndex(([a, e]) => a === 'hit' && c.flip && e === c.flip.ent), late = (n) => nFlip >= 0 && n > nFlip;
  const beside = (e) => [...new Set([e.room, ...M.nb4(e.t).filter((u) => T.lv[u] === T.lv[e.t] && T.room[u] >= 0).map((u) => c.rooms[T.room[u]].id)])];
  /** who listens to lantern (plate, switch) id, as the dungeon is at step n */
  const hears = (kinds, id, n) => E.map((e) => now(e, late(n))).filter((e) => (kinds.includes('lit') && Array.isArray(e.lit) && e.lit.includes(id)) || kinds.some((k) => condIds(e.when ?? [], k).includes(id))).map((e) => e.id);
  const flipRooms = c.flip ? [...new Set([...c.flip.shut, ...Object.keys(c.flip.then)].map((x) => c.ents[x].room))].sort() : [];

  // the beats: { kind, room, at: the solution's steps, feeds: the ids whose condition it goes to, again: after the flip, in a room it changed }
  const beats = [], put = (key, kind, n, room, feeds) => {
    let b = beats.find((x) => x.key === key);
    if (!b) beats.push((b = { key, kind, room, at: [], feeds: [], again: late(n) && flipRooms.includes(room) }));
    b.at.push(n);
    b.feeds = [...new Set([...b.feeds, ...feeds])];
  };
  S.forEach(([act, id], n) => {
    const e = c.ents[id], room = R.trace[n].room;
    if (act === 'hit') put(`hit${n}`, e.flip ? 'flip' : 'switch', n, room, e.flip ? [] : [...hears(['switch'], id, n), ...(now(e, late(n)).lights || []).flatMap((l) => hears(['lit'], l, n))]);
    else if (act === 'pull') put(`pull${n}`, 'lever', n, room, []);
    else if (act === 'push') { const on = E.find((p) => 'pP'.includes(p.glyph) && p.t === R.trace[n].bl[M.blocks.findIndex((b) => b.id === id)]); put(id, 'block', n, e.room, on ? hears(['plate', 'plates'], on.id, n) : []); }
    else if (act === 'kindle' && e.glyph !== 'l') put(id, 'kindle', n, room, [id]);
    else if (act === 'kindle') { const to = hears(['lit'], id, n); if (to.length) put(to.join() + late(n), 'kindle', n, room, to); }
    else if (act === 'clear') { const to = E.map((x) => now(x, late(n))).filter((x) => clears(x.when) && beside(x).includes(id)).map((x) => x.id); if (to.length) put(`clear ${id}`, 'wave', n, id, to); }
  });
  /** where Pip walks into `room` before step n, coming from the step before it: a tile inside it, through a door or down a stair */
  const wayIn = (room, n) => {
    const prev = R.trace[n - 1], { f, bl } = R.trace[n].from, ri = c.rooms.findIndex((r) => r.id === room), mine = (t) => T.room[t] === ri;
    const out = M.region(prev.pos, f, bl, M.fwd, T.room.map((r) => (r === ri ? 0 : 1)));
    for (let a = 0; a < out.length; a++) if (out[a]) {
      for (const b of M.fwd[a]) if (mine(b)) return b;
      for (const w of M.usedAt.get(a) || []) if (M.wayOpen(w, f, bl)) for (const b of c.ents[w.pair].lands) if (mine(b)) return b;
    }
    return prev.pos;
  };
  /** the steps of `room` that cannot be done without steps `skip`, everything other rooms do taken as done, his walk back in too */
  const without = (skip, room) => {
    const out = new Set();
    let s = M.start(), away = false;
    S.forEach((step, n) => {
      const t = R.trace[n];
      if (t.room === room && away) { s = { ...s, pos: wayIn(room, n) }; away = false; }
      if (skip.includes(n)) return;
      if (t.room !== room) {
        const f = s.f.slice(), bl = s.bl.slice();
        t.f.forEach((v, k) => { if (v !== t.from.f[k]) f[k] = v; });
        t.bl.forEach((v, k) => { if (v !== t.from.bl[k]) bl[k] = v; });
        s = { f, bl, pos: t.pos }; away = true;
        return;
      }
      const m = M.step(s, step);
      if (m) s = m; else out.add(n);
    });
    return out;
  };
  const chained = (a, b) => {
    if (a.feeds.some((x) => b.feeds.includes(x))) return true;
    const A = without(a.at, a.room), B = without(b.at, b.room);
    return b.at.some((n) => A.has(n)) || a.at.some((n) => B.has(n)) || [...A].some((n) => B.has(n));
  };
  const compound = (id) => {
    const L = beats.filter((b) => b.room === id);
    return L.some((a) => tool.includes(a.kind) && L.some((b) => b.kind !== a.kind && chained(a, b)));
  };

  // the counted rooms: not the entrance, not the boss's, none Pip first gets to after him
  const start = E.find((e) => e.glyph === '@').room, boss = E.find((e) => e.glyph === 'M')?.room ?? null, end = boss ? S.findIndex(([a, e]) => a === 'clear' && e === boss) : -1;
  const before = new Set();
  R.trace.slice(0, end < 0 ? undefined : end).forEach((t) => M.region(t.pos, t.f, t.bl).forEach((on, tile) => { if (on && T.room[tile] >= 0) before.add(c.rooms[T.room[tile]].id); }));
  const per = c.rooms.map((r) => ({ id: r.id, name: r.name, counted: r.id !== start && r.id !== boss && before.has(r.id), beats: beats.filter((b) => b.room === r.id), compound: compound(r.id) }));
  // the room before the boss door: every kind of thing done there that something later needs
  const door = E.find((e) => e.glyph === 'B'), room = door ? door.room : null, KIND = { hit: 'switch', pull: 'lever', push: 'block', kindle: 'kindle', clear: 'wave' };
  const kinds = [...new Set(S.map(([a, id], n) => [a, id, n]).filter(([a, id, n]) => KIND[a] && R.trace[n].room === room && without(S.map((x, k) => [x, k]).filter(([x]) => x[0] === a && (a === 'kindle' || x[1] === id)).map(([, k]) => k), room).size).map(([a]) => KIND[a]))];
  const counted = per.filter((r) => r.counted).length, inside = per.filter((r) => r.counted), n = inside.reduce((s, r) => s + r.beats.length, 0);
  const row = (a) => a.map((x, i) => String(x).padEnd([5, 26, 9, 7, 44, 10][i])).join('').trimEnd();
  const table = [row(['room', 'name', 'counted', 'beats', 'kinds (* after the flip)', 'compound']),
    ...per.map((r) => row([r.id, r.name, r.counted ? 'yes' : '-', r.counted ? r.beats.length : '-', r.beats.map((b) => b.kind + (b.again ? '*' : '')).join(', ') || '-', r.counted && r.compound ? 'yes' : '-']))].join('\n');
  return { id: c.id, rooms: c.rooms.length, counted, beats: n, per, compound: inside.filter((r) => r.compound).map((r) => r.id), flips: E.filter((e) => e.flip).length, flipRooms, boss: { room, kinds }, table };
}
