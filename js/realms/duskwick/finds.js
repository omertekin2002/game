// Duskwick's finds (S-086a, docs/roadmap/bible/atlas-isles.md#duskwick-finds, #duskwick-keepsakes, #duskwick-gates): where each stands. Pure
// data over the recipe's own numbers (L: js/realms/recipes/lagoon.js LAGOON, which calls this); js/realms/isle-finds.js puts them on the land once it
// is generated, each on the nearest good ground round `at` within `r`.
//  Ids are save-stable and append-only: chests 'duskwick:c1' … and keepsakes 'duskwick:k1' … as the save has them, benches 'b1' … and gates 'tide-1' …
//  inside this land (S.travel['bench:duskwick:b1'], the flag gate:duskwick:tide-1). A row's words are text ids (js/text/en/cc.js).

/** the benches' names, for whoever is in another land (js/realms/index.js REALMS.duskwick.benches) */
export const BENCH_NAMES = { b1: 'Jetty Bench', b2: 'Knoll Bench', b3: 'Tower Bench', b4: 'Pool Bench', b5: 'Fan Bench' };

export function duskwickFinds(L) {
  const bench = (id, key, region, o = {}) => ({ id, name: BENCH_NAMES[id], region, at: L.benches[key].slice(0, 2), r: 4, sees: L.landmarks[L.benches[key][2]], ...o });
  return {
    benches: [
      bench('b1', 'jetty', 'wickhaven', { r: 2, deck: true }),   // (its back to the square's south rail)
      bench('b2', 'knoll', 'towerhead'), bench('b3', 'saddle', 'towerhead'), bench('b4', 'pools', 'embersands'), bench('b5', 'fan', 'coralsteps'),
    ],
    // where: 'cave' in a dark zone, 'wet' under water, 'top' on a stack nobody climbs, 'mound' under soft earth, 'heap' inside a heap of rock; exact: right
    // on `at`. faces: the point its front looks at (else the nearest path). gate: the W.gates record that keeps it, whose type says what tool it takes
    chests: [
      { n: 1, at: [-138, -34], r: 10 },
      { n: 2, at: [L.tube.bx, L.tube.bz], r: 5, where: 'cave', faces: [L.tube.x, L.tube.z], gate: 'dark-1' },
      { n: 3, site: 'coralCupboard', r: 4, where: 'cave', faces: [160, 90], gate: 'dark-2' },
      { n: 4, at: [20, -32], r: 6, exact: true, faces: [18, -28] },   // the ruin ring's middle, on its slab
      { n: 5, at: [-46, 112], r: 6, where: 'wet', faces: [-46, 90], gate: 'tide-1' },
      { n: 6, at: [160, -98], r: 3, where: 'top', faces: [148, -100], gate: 'hook-1' },
      { n: 7, at: [98, -176], r: 4, where: 'top', faces: [121.6, -119.6], gate: 'gap-1' },
      { n: 8, at: [150, 70], r: 8, where: 'mound', gate: 'dig-1' },
      { n: 9, at: [-104, -66], r: 8, where: 'mound', gate: 'dig-2' },
      { n: 10, at: [120, 4], r: 8, where: 'heap', gate: 'thorn-1' },
    ],
    // behind: on the far side of [x, z] as one comes from [fx, fz]: each is round the back of its landmark
    keepsakes: [
      { n: 1, at: [131, -130], r: 4, behind: [126, -124, 112, -110] },
      { n: 2, at: [-8, 82], r: 2, deck: true },
      { n: 3, at: [-156, -15], r: 4 },
      { n: 4, at: [138.5, 41.5], r: 2, behind: [136, 40, 120, 30] },   // (on the Fan's own terrace: the atlas's first anchor, (142, 44), lay 3 m under it at the riser's foot)
    ],
    // bank: what the door is set in, 'dune' or 'riser' (js/realms/isle-finds.js)
    hollows: [{ n: 1, at: [-96, 4], r: 8, to: 'hollow_duskwick_1', bank: 'dune' }, { n: 2, at: [128, 92], r: 8, to: 'hollow_duskwick_2', bank: 'riser' }],
    rootGate: { at: [52, -112], r: 6, home: 337.5, label: 'cc.rootgate.label', line: 'cc.rootgate.sealed' },   // (home's compass bearing from here: #horizon)
    // each at its own place: a stone by the water, a bloom beside the chest it leads to, earth and rock over theirs, a leap, an alcove, the two dark mouths
    gates: [
      { id: 'tide-1', type: 'tide_stone', at: [-24, 156], r: 6 },
      { id: 'hook-1', type: 'hookbloom', chest: 6, on: L.stacks.find((s) => s.id === 'gullStack'), toward: [148, -100] },
      { id: 'dig-1', type: 'soft_earth', chest: 8 }, { id: 'dig-2', type: 'soft_earth', chest: 9 },
      { id: 'thorn-1', type: 'thornglass', stand: 'coral_heap', chest: 10, label: 'cc.coralheap.label', line: 'cc.coralheap' },   // S-233 puts the thicket here
      { id: 'star-1', type: 'star_door', at: [170, 80], r: 8, alcove: true },   // S-086b's Lamp Log goes behind it
      { id: 'gap-1', type: 'gap', chest: 7, from: [121.6, -119.6] },
      { id: 'dark-1', type: 'dark_mouth', site: 'tube' }, { id: 'dark-2', type: 'dark_mouth', site: 'coralCupboard' },
    ],
  };
}
