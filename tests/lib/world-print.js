// Placement fingerprint of a generated world (js/world.js): every chest, NPC spot, landmark, prop, decoration,
// interactable and collider position, rounded to the millimetre and hashed. tests/world.test.js compares it with
// tests/fixtures/world-prints.json (taken before the rainbow-shell pass existed) so a later pass can never move them.
const r3 = (x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x ?? null);

// FNV-1a over a string
export function fnvStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
// FNV-1a over raw bytes: a cheap fingerprint of a whole typed array (the heightfield, the region map)
export function fnv(typed) {
  const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
  return h;
}
const hashRows = (rows) => fnvStr(rows.map((r) => r.join(',')).join(';'));

export function placementPrint(w) {
  return {
    spawn: [r3(w.spawn.x), r3(w.spawn.z)],
    chests: w.chests.map((c) => [c.id, c.kind, c.amount, r3(c.x), r3(c.z), r3(c.rot)]),
    npcSpots: Object.fromEntries(Object.entries(w.npcSpots).map(([k, s]) => [k, [r3(s.x), r3(s.z)]])),
    landmarks: w.landmarks.map((l) => [l.id, r3(l.x), r3(l.z)]),
    arenas: Object.fromEntries(Object.entries(w.arenas).map(([k, a]) => [k, [r3(a.x), r3(a.z), r3(a.r)]])),
    props: [w.props.length, hashRows(w.props.map((p) => [p.type, r3(p.x), r3(p.z), r3(p.s), p.removed ? 1 : 0]))],
    deco: [w.deco.length, hashRows(w.deco.map((p) => [p.type, r3(p.x), r3(p.z), r3(p.s)]))],
    interact: [w.interact.length, hashRows(w.interact.map((it) => [it.kind, r3(it.x), r3(it.z)]))],
    colliders: [w.colliders.length, hashRows(w.colliders.map((c) => [c.kind ?? '', r3(c.x), r3(c.z), r3(c.r)]))],
  };
}

// the home post-passes (world.js generate(), after publishAnchors()), in the order their steps came. S-016's fixture
// (tests/fixtures/postpass-prints.json, tools/postpass-print.mjs) hashes each one's list
export const POST_PASSES = ['shells', 'lanterns', 'secrets', 'reasons', 'thorns', 'courses', 'spots', 'vistas', 'hollowDoors', 'waystones'];

/** { shells, lanterns, … }: FNV-1a of JSON.stringify of each post-pass list the world has */
export function postpassPrint(w) {
  const out = {};
  for (const k of POST_PASSES) if (Array.isArray(w[k])) out[k] = fnvStr(JSON.stringify(w[k]));
  if (w.rootDoor) out.rootDoor = fnvStr(JSON.stringify(w.rootDoor));   // S-056a: one record, not a list
  if (w.hootsBoard) out.hootsBoard = fnvStr(JSON.stringify(w.hootsBoard));   // S-076: the vistas pass's other record
  if (w.jetty) out.jetty = fnvStr(JSON.stringify(w.jetty));   // S-068b: one record too
  if (w.beacons && w.beacons.length) out.beacons = fnvStr(JSON.stringify(w.beacons));   // the jetty pass's other list: its lamp
  return out;
}

/** a realm's frozen print (tests/fixtures/realm-prints/<id>.json, S-018): its placementPrint plus FNV-1a of the
 *  heightfield and the region map */
export function realmPrint(w) {
  return { ...placementPrint(w), H: fnv(w.H), reg: fnv(w.reg) };
}

/** a land's frozen print (S-083 on: an overworld players sail to): its realmPrint plus FNV-1a of the walk and reach grids */
export function landPrint(w) {
  return { ...realmPrint(w), walk: fnv(w.walk), reach: fnv(w.reach) };
}
/** the print realm world w is frozen with (tools/realm-print.mjs): a compiled map's, a debug realm's plain one, else a land's */
export const printOf = (w) => (w.dungeon ? dungeonPrint : w.R && w.R.debug ? realmPrint : landPrint)(w);

/** a dungeon realm's frozen print (S-050, tests/fixtures/realm-prints/<id>.json): its placementPrint, the compiled walls,
 *  entities (id, glyph, x, z, y) and spawns, and FNV-1a of the heightfield and the walk grid */
export function dungeonPrint(w) {
  const c = w.dungeon;
  return {
    ...placementPrint(w),
    walls: [c.walls.length, hashRows(c.walls.map((b) => [r3(b.x), r3(b.z), r3(b.hx), r3(b.hz), r3(b.h)]))],
    ents: [Object.keys(c.ents).length, hashRows(Object.values(c.ents).map((e) => [e.id, e.glyph, r3(e.x), r3(e.z), r3(e.y)]))],
    spawns: Object.fromEntries(Object.entries(w.spawns).map(([k, s]) => [k, [r3(s.x), r3(s.z), r3(s.facing)]])),
    waves: fnvStr(JSON.stringify(c.waves)),
    H: fnv(w.H), walk: fnv(c.cells.walk),
  };
}
