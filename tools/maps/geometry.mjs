#!/usr/bin/env bun
// What a land's painted map must agree with (S-085): bun tools/maps/geometry.mjs <realm> OUT.json
// One byte per metre of the land, row by row from its north-west corner: `land` (1 above the water), `slot` (the splat layer that covers most
// of the ground there, 0-6: grass forest meadow sand snow dirt rock), `cliff` (1 where it is steep); then its paths, decks and still pools.
// tools/maps/<realm>.py lays the painting's pieces out on it. Run again (and the map with it) when a land's ground, paths or decks move.
import { writeFileSync } from 'node:fs';
import { generateRealm } from '../../js/realms/index.js';

const [id, out] = process.argv.slice(2), W = generateRealm(id), { size, n } = W;
const land = Buffer.alloc(size * size), slot = Buffer.alloc(size * size), cliff = Buffer.alloc(size * size);
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
  const k = j * n + i, o = j * size + i, w = [...W.splatA.slice(k * 4, k * 4 + 4), ...W.splatB.slice(k * 4, k * 4 + 3)];
  land[o] = W.H[k] > 0.02 ? 1 : 0; slot[o] = w.indexOf(Math.max(...w)); cliff[o] = W.S[k] > 0.95 ? 1 : 0;
}
const r1 = (v) => +v.toFixed(1);
// Home has ordinary bridges (no deck flag), a jetty made of decks, and one badge per landmark.
const point = ({ x, z }) => [x, z];
const home = id === 'home' ? {
  regions: Buffer.from(Array.from({ length: size * size }, (_, i) => W.reg[i + Math.floor(i / size) * (n - size)])).toString('base64'),
  houses: W.houses.map(({ type, x, z }) => [type, x, z]), shop: point(W.shop),
  landmarks: Object.fromEntries(W.landmarks.map((l) => [l.id, point(l)])),
  arenas: Object.fromEntries(Object.entries(W.arenas).map(([k, a]) => [k, [...point(a), a.r]])),
  lighthouseDoor: point(W.portals.find((p) => p.id === 'home:lighthouse')),
  river: W.river.map(point),
  bridges: [...W.bridges, ...W.jetty.items.filter((i) => i.deck).map((i) => i.deck)]
    .map(({ ax, az, bx, bz, w }) => [ax, az, bx, bz, w]),
} : {};
writeFileSync(out, JSON.stringify({
  ...home,
  realm: id, size, land: land.toString('base64'), slot: slot.toString('base64'), cliff: cliff.toString('base64'),
  paths: Object.fromEntries(Object.entries(W.paths).map(([k, p]) => [k, p.map((q) => [r1(q.x), r1(q.z)])])),
  decks: (W.bridges || []).filter((b) => b.deck && !b.high).map((b) => ({ id: b.id, group: b.deck.group, a: [b.ax, b.az], b: [b.bx, b.bz], w: b.w })),
  pools: (W.tidePools || []).map((p) => [p.kind, r1(p.x), r1(p.z), p.r]),
}));
console.log(`${id}: ${size} m, ${land.reduce((a, b) => a + b, 0)} m² of land → ${out}`);
