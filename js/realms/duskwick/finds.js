// Duskwick's finds (S-086a, S-086b, docs/roadmap/bible/atlas-isles.md#duskwick-finds, #duskwick-keepsakes, #duskwick-gates): where each stands. Pure
// data over the recipe's own numbers (L: js/realms/recipes/lagoon.js LAGOON, which calls this); js/realms/isle-finds.js puts them on the land once it
// is generated, each on the nearest good ground round `at` within `r`.
//  Ids are save-stable and append-only: chests 'duskwick:c1' …, keepsakes 'duskwick:k1' …, acorns 'duskwick:a1' … and vistas 'duskwick:v1' … as the save has them, bottles and logs by their number, benches 'b1' … and gates 'tide-1' …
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
      { id: 'star-1', type: 'star_door', at: [170, 80], r: 8, alcove: true },   // (empty since S-093b took its Lamp Log into the Deep Hollow: S-208 puts something there)
      { id: 'gap-1', type: 'gap', chest: 7, from: [121.6, -119.6] },
      { id: 'dark-1', type: 'dark_mouth', site: 'tube' }, { id: 'dark-2', type: 'dark_mouth', site: 'coralCupboard' },
    ],
    // ---- S-086b. The Sleeping Acorns; bed: what one lies in (js/props-finds.js BEDS)
    acorns: [
      { n: 1, at: [12, -24], r: 8, bed: 'stump' },
      { n: 2, at: [-124, -46], r: 6, bed: 'stones' },
      { n: 3, at: [-20, 56], r: 3, deck: true, bed: 'flowers', faces: [-22, 40] },   // (a box of its own on N2's deck, against the south rope: the house's hangs on its wall, 7 m from here)
      { n: 4, at: [145, 23], r: 5 },   // (on the 9 m terrace: the atlas's first anchor, (156, 20), is on the one below)
      { n: 5, at: [52, -108], r: 5, under: 'rootGate' },
      { n: 6, at: [82, -84], r: 6 },
    ],
    // sees: the point past the easel, [x, y, z]. The names, captions and paintings: js/content/vistas.js
    vistas: [
      { n: 1, site: 'towerLedge', off: [0.7, 0.75], sees: [L.lagoon.x, 0, L.lagoon.z] },   // (at the ledge's south corner: its other end is the way to the Lantern Stack)
      { n: 2, at: [-110, -8], r: 8, crest: true, sees: [-152, 12, -11] },   // (the middle of the three Chimneys)
    ],
    bottle: { n: 1, at: [-170, 30], r: 10 },
    // wall: the Tower's, its radius where the niche hangs (js/realms/props/duskwick-tower.js towerR)
    logs: [   // (Log 10 is in the Ember-Sand Hollow, S-093b: js/realms/hollows/hollow_duskwick_1.js)
      { n: 4, at: [122, -127], r: 2, wall: [L.landmarks.towerhead[0], L.landmarks.towerhead[1], 4.46] },   // (its north-west side, behind the stair: (118, -126) is 3.5 m from any wall, under the flights)
      { n: 9, at: [-112, -58], r: 6, stone: 'dune' },
    ],
    // the fifteen named places. look: the line of one that has one
    sites: [
      { id: 'lampPool', at: [L.lagoon.x, L.lagoon.z] }, { id: 'wickSquare', at: [-8, 88] },
      { id: 'hotPools', at: [-118, -52], look: { prop: 'sign', r: 5, verb: 'Read', label: 'cc.sign.label', line: 'cc.site.hotpools' } },
      { id: 'tube', at: [L.tube.x, L.tube.z], look: { rock: true, r: 5, aim: 1.2, verb: 'Look', label: 'cc.site.tube.label', line: 'cc.site.tube' } },
      { id: 'blackCove', at: [-138, -34] }, { id: 'cocoGrove', at: [L.grove.x, L.grove.z] },
      { id: 'knollRing', at: [L.ruins[0].x, L.ruins[0].z] }, { id: 'saddleArch', at: [L.ruins[1].x, L.ruins[1].z] },
      { id: 'gullStack', at: [160, -98], look: { brink: true, at: [149, -100], r: 3, aim: 1.35, verb: 'Look', label: 'cc.site.gullstack.label', line: 'cc.site.gullstack' } },
      { id: 'lanternStack', at: [98, -176] }, { id: 'coralCupboard', at: [148, 102] }, { id: 'reefShelf', at: [160, 90] },
      { id: 'lampHooks', at: [133, 19] },   // (where the line of them begins: LAGOON.hooks)
      { id: 'mouthRocks', at: [L.rocks.x[0], 163] },
      { id: 'vaultDoor', at: [146, -134], look: { on: 'vaultDoor', aim: 1.2, verb: 'Look', label: 'cc.site.vault.label', line: 'cc.site.vault' } },   // (nobody gets to it before the Vault Stair opens: S-297)
    ],
    curios: [
      { id: 'lampstand', prop: 'kit_ruin_lampstump', along: { path: 'P5', from: [-140, -30], to: [40, -118], n: 6 }, r: 6, verb: 'Look', label: 'cc.curio.lampstand.label', line: 'cc.curio.lampstand' },   // the Lamplighters' night round
      { id: 'chalk', look: 'chalk_moth', at: [[-4, 32], [70, 84], [-100, -40]], r: 6, verb: 'Read', label: 'cc.curio.chalk.label', line: 'cc.curio.chalk' },
      { id: 'coconuts', props: 'duskwick_coconut_pile', at: L.stashes, verb: 'Look', label: 'cc.curio.coconuts.label', line: 'cc.curio.coconuts' },
      { id: 'kite', look: 'moth_kite', palm: true, at: [[-60, -10], [150, 0]], r: 12, aim: 1.6, verb: 'Look', label: 'cc.curio.kite.label', line: 'cc.curio.kite' },
      { id: 'warmtoes', prop: 'sign', at: [[-64, 22], [-130, -30]], r: 6, verb: 'Read', label: 'cc.sign.label', line: 'cc.curio.warmtoes' },
    ],
    // beyond the atlas's sixteen: small authored things where 40 m of land had nothing in them yet (tests/realm-coverage.test.js), most at what lies there already
    more: [
      { id: 'driftwood', props: 'duskwick_driftwood', at: [[-146.3, -80.8], [-120.7, 106.3], [-95.7, 131.5], [-80, 145.6]], aim: 0.3, verb: 'Look', label: 'cc.curio.driftwood.label', line: [1, 2, 3, 4].map((k) => 'cc.curio.driftwood.' + k) },
      { id: 'tidepool', pools: true, looks: ['pool_crab', 'pool_shells', null, 'pool_star'], at: [[164.4, -38], [180.4, 34], [75.9, 154.5], [126.8, 129.5]], aim: 0.1, verb: 'Look', label: 'cc.curio.tidepool.label', line: [1, 2, 3, 4].map((k) => 'cc.curio.tidepool.' + k) },
      { id: 'palm', props: 'tree_palm', at: [[-42.8, -153.3], [-120.8, 83.9]], aim: 1.2, verb: 'Look', label: 'cc.curio.palm.label', line: ['cc.curio.palm.1', 'cc.curio.palm.2'] },
      { id: 'gullrock', props: 'rock', at: [[-2.9, -148.9]], aim: 0.6, verb: 'Look', label: 'cc.curio.gullrock.label', line: 'cc.curio.gullrock' },
      { id: 'chalktree', look: 'chalk_tree', at: [[40, -150]], r: 8, verb: 'Read', label: 'cc.curio.chalk.label', line: 'cc.curio.chalktree' },
      { id: 'shells', look: 'shell_row', at: [[70, -152]], r: 8, verb: 'Look', label: 'cc.curio.shells.label', line: 'cc.curio.shells' },
      { id: 'cairn', look: 'stone_stack', at: [[-44, -84]], r: 8, verb: 'Look', label: 'cc.curio.cairn.label', line: 'cc.curio.cairn' },
      { id: 'signpost', prop: 'sign', at: [[-80, -148], [36, 32], [40, 152]], r: 8, verb: 'Read', label: 'cc.sign.label', line: ['cc.sign.wrongway', 'cc.sign.coralsteps', 'cc.sign.crabs'],
        faces: [null, [0, 24], null] },   // (the second to whoever comes from the lagoon: the Coral Steps lie behind it)
    ],
    fill: ['lampstand', 'kite'],
  };
}
