// Under the Roots, the first dungeon (docs/roadmap/bible/dungeons.md#d1; docs/roadmap/steps/M05-M08.md S-059): what Sir Rollo
// rolled smooth beneath the Great Tree, reached by the stair in Pip's Nook. It teaches the grammar of every later one: a
// crystal lights lanterns, lanterns open a bud, a block holds a plate, a key opens a door, a trench is hopped, and the
// Glowbud Lantern waits in the middle (r1-r5, S-059). The second half needs it (r6-r9, S-060): Dimlings in the dark, a pit whose
// bridge grows once four lanterns are lit, Sir Rollo's hall (S-061a: js/boss/rollo.js) and the heartwood, where a root lift goes up to
// the Nook. Between them lie the Lamplighters' cellars (LA, S-060b; dungeons.md#d1-depth): r10 under a hatch in r4, r11 under one in
// r3. The Wick Wheel in r10 is the `flip`: r2's lanterns go out and its bud shuts, r3's dry lantern has oil and opens the way to r11,
// where the Root Key is. Its story is chapter 7's (S-067: js/content/scenes/under_roots.js). Hidden (REALMS.under_roots) until Wenna wakes. Ids are in saves: append, never renumber.
export default {
  id: 'under_roots', name: 'Under the Roots', sub: 'beneath the Great Tree', kind: 'dungeon', tile: 2,
  size: 124,
  palette: { stone: '#5a3d2b', trim: '#8a5a3c', accent: '#ffcf7a', moss: '#6f8f3a', dark: '#1e1610', wall: 'wall_rootwood_hd', floor: 'wall_moss_hd' },
  music: 'under_roots', ambience: 'under_roots',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5, fill: '#ffe9c8', fillK: 0.6, dark: 0.34 },   // (fill, dark: the root walls are dark)
  parent: 'home',
  exit: { realm: 'nook', spawn: 'stair' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  legend: { g: 'glowbud' },
  needsOnEntry: [],
  boss: 'rollo',   // S-061a: the name his hall (the room of the `M`) goes by in W.arenas
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '          #####X#####',
      '          #t...@...t#',
      '          #.........#',
      '          #..?......#',
      '          #.........#',
      '          #I.......I#',
      '          #.........#',
      '          #.........#',
      '###############O###############',
      '#t...r...t#t.......t#t...s...c#',
      '#.&.......#.........#..^......#',
      '#...b.....#l...2....#.........#',
      '#.^.......g...2s2...L.........#',
      '#.........#l...2....#_________#',
      '#...P.k..l#.........#l........#',
      '#.........#t.......t#...l..sl.#',
      '###############g##########D####',
      '#..__l_..l#%.I...I.c#t.......t#',
      '#..____.P.#.........#.........#',
      '#..____...#..e...e..#...111...#',
      '#..====...L....k....g...1$1...#',
      '#..____.b.#.I..e..I.#...111...#',
      '#c.____..r#.........#.........#',
      '#..__l_..l#l.......l#t.......t#',
      '##B############################',
      '#t.................t#t.......t#',
      '#...................#.........#',
      '#...................#...111...#',
      '#...................D...1I1...X',
      '#....P.........P....#...111...#',
      '#...................#.........#',
      '#.........M.........#t.......t#',
      '#...................###########',
      '#...................#',
      '#...................#',
      '#...................#',
      '#.........P.........#',
      '#...................#',
      '#...................#',
      '#t.................t#',
      '#####################',
    ] },
    LA: { at: [33, 0], base: 0, map: [
      '#####################',
      '#t...s...t#t...K...t#',
      '#____=____#____=____#',
      '#____=____#____=____#',
      '#l.......l#l.......l#',
      '#..e...e..#...b.....#',
      '#....e....#......P..#',
      '#^.......t#^...r...t#',
      '#####################',
    ] },
  },
  rooms: [
    { id: 'r1', name: 'The Root Stair', level: 'L1', box: [10, 0, 11, 9] },
    { id: 'r2', name: 'The Drip Hall', level: 'L1', box: [10, 8, 11, 9] },
    { id: 'r3', name: 'The Rolled Tunnel', level: 'L1', box: [0, 8, 11, 9] },
    { id: 'r4', name: 'The Echo Gallery', level: 'L1', box: [20, 8, 11, 9], echo: [0.25, -8] },
    { id: 'r5', name: 'The Bud Chamber', level: 'L1', box: [20, 16, 11, 9] },
    { id: 'r6', name: 'The Dark Root Run', level: 'L1', box: [10, 16, 11, 9], dark: true },
    { id: 'r7', name: 'The Glow Pit', level: 'L1', box: [0, 16, 11, 9], dark: true },
    { id: 'r8', name: "Sir Rollo's Rolling Hall", level: 'L1', box: [0, 24, 21, 17], ceil: 7 },
    { id: 'r9', name: 'The Heartwood', level: 'L1', box: [20, 24, 11, 9], ceil: 8 },
    { id: 'r10', name: 'The Wick Room', level: 'LA', box: [0, 0, 11, 9], dark: true },
    { id: 'r11', name: 'The Oil Cellar', level: 'LA', box: [10, 0, 11, 9], dark: true },
  ],
  entities: {
    'r1:X1': { piece: 'root_stair', steps: true },         // the stair he came down by: a few steps up, and daylight on them
    'r1:?1': { say: 'home.ur.sign.1', facing: Math.PI },   // its board toward the way in
    'r2:s1': { lights: ['r2:l1', 'r2:l2'] },
    'r3:g1': { lit: ['r2:l1', 'r2:l2'] },                  // (a door in a wall that runs north-south is its west room's)
    'r3:b1': { stays: true, piece: 'block:root' }, 'r7:b1': { stays: true, piece: 'block:root' }, 'r11:b1': { stays: true, piece: 'block:root' },
    'r3:k1': { when: 'plate:r3:P1' },
    'r4:s1': { lights: ['r4:l1', 'r4:l2'] },
    'r4:s2': { lights: ['r4:l3'] },
    'r5:$1': { facing: Math.PI },                          // toward the door he comes in by
    'r4:D1': { when: 'lit:[r4:l1,r4:l2,r4:l3]', say: 'dg.ur.door.r4' },
    'r2:g1': { lanternOnly: true },                        // the shortcut: r2 and r6
    'r6:g1': { lanternOnly: true },                        // r6 and r5
    'r6:%1': { facing: 0 }, 'r6:c1': { facing: 0 },        // into the room, not at the pillars beside them
    'r6:k1': { when: 'clear' },
    // a pit until all four burn, then root planks from the lit side over (its tiles in the order they rise)
    'r7:bridge': { kind: 'bridge', when: 'lit:[r7:l1,r7:l2,r7:l3,r7:l4]', tiles: [[6, 20], [5, 20], [4, 20], [3, 20]] },
    'r7:B1': { when: 'plate:r7:P1', say: 'dg.ur.barred', lifts: 'dg.ur.barred.up' },   // and the Root Key: a second bar, lifted while the block is on its plate
    // the cellars: a hatch in r4 that takes the Lantern's light, one in r3 that its own lantern opens, once there is oil in it
    'r4:^1': { pair: 'r10:^1', lanternOnly: true, facing: 0, say: 'dg.ur.hatch.light' }, 'r10:^1': { pair: 'r4:^1', up: true },
    'r3:^1': { pair: 'r11:^1', when: 'lit:[r3:l1]', facing: Math.PI / 2, say: 'dg.ur.hatch.lamp', pipe: [[9.42, 14], [9.42, 13], [2, 13], [2, 12.5]] }, 'r11:^1': { pair: 'r3:^1', up: true },
    'r3:l1': { dry: true },
    'r10:bridge': { kind: 'bridge', when: ['lit:[r10:l1,r10:l2]', 'clear'], tiles: [[5, 3], [5, 2]] },
    'r10:s1': { flip: 'ur.wick', name: 'dg.ur.wheel', say: 'dg.ur.flip', piece: ['wick_wheel', ['wick_rim', 0.7]] },
    'r11:bridge': { kind: 'bridge', when: ['plate:r11:P1', 'lit:[r11:l1,r11:l2]'], tiles: [[15, 3], [15, 2]] },
    'r8:P1': { kind: 'pitplate' }, 'r8:P2': { kind: 'pitplate' }, 'r8:P3': { kind: 'pitplate' },   // only Sir Rollo, curled up, presses one
    'r8:D1': { when: 'boss', say: 'dg.ur.door.r8', opened: 'dg.ur.door.r8.open' },
    'r9:I1': { piece: 'heartwood', facing: -Math.PI / 2 },
    'r9:X1': { portal: 'lift', to: { realm: 'nook', spawn: 'lift' }, name: 'Root Lift', verb: 'Use', piece: 'root_lift', done: true },
  },
  // the Wick Wheel sends the oil elsewhere: the Drip Hall's lanterns go out and their bud shuts till Pip has kindled both again (its
  // crystal has no oil left to light), the Rolled Tunnel's dry lantern can be lit. cues: said as he first walks into each after it
  flip: {
    shut: ['r2:l1', 'r2:l2', 'r3:g1'],
    then: { 'r2:s1': { lights: [], say: 'dg.ur.crystal' }, 'r3:g1': { lampsOnly: true }, 'r3:l1': { dry: false } },
    cues: { r2: 'dg.ur.flip.r2', r3: 'dg.ur.flip.r3' },
  },
  chests: { 'r4:c1': { gems: 40 }, 'r5:$1': { item: 'lantern' }, 'r6:c1': { gems: 40 }, 'r7:c1': { gems: 40 } },
  spawns: {
    r2: [{ wave: 1, species: 'bat', n: 2, at: [[12, 10], [18, 10]], alt: 2.6, roost: true }],   // asleep up in the ceiling roots
    r3: [{ wave: 1, species: 'slime', n: 2, at: [[3, 12], [7, 12]] }],
    r6: [{ wave: 1, species: 'dimling', n: 3, at: 'e' }],
    r7: [{ wave: 1, species: 'dimling', n: 2, at: [[4, 19], [4, 21]], alt: 1 }],                // over the pit, clear of every landing
    r10: [{ wave: 1, species: 'dimling', n: 3, at: 'e' }],
  },
  // S-062: what is only looked at
  dress: { drips: true, walls: { r5: 'wall_glowroot_hd', r9: 'wall_glowroot_hd' },
    curtains: { r1: [[13, 6], [17, 6]], r2: [[12, 10], [18, 10]], r6: [[12, 19], [18, 19]], r9: [[24, 26], [24, 30]] },
    roots: [{ piece: 'spark_root', ent: 'r5:$1' }, { piece: 'spiral_root', ent: 'r9:I1' }] },   // S-067: what Wenna's light runs along in the chapter's scenes
  hints: [
    { id: 'under_roots.1', until: ['r3:g1', 'r10:s1'] },
    { id: 'under_roots.2', after: ['r3:g1'], until: ['r3:k1', 'r2:L1'] },
    { id: 'under_roots.6', after: ['r3:k1'], until: ['r4:D1'], rooms: ['r4'] },   // (rooms: first while he is in one of them)
    { id: 'under_roots.5', after: ['r10:s1'], until: ['r11:K1'], rooms: ['r2', 'r3'] },
    { id: 'under_roots.9', after: ['r10:s1'], until: ['r11:K1'], rooms: ['r11'] },
    { id: 'under_roots.3', after: ['r7:L1'], has: 'lantern', until: ['r7:bridge'], rooms: ['r7'] },
    { id: 'under_roots.8', after: ['r11:K1', 'r7:L1'], until: ['r7:B1'], rooms: ['r7'] },
    { id: 'under_roots.7', has: 'lantern', until: ['r7:L1'], rooms: ['r5', 'r6'] },
    { id: 'under_roots.4', has: 'lantern', until: ['r10:s1'], rooms: ['r4', 'r10'] },
  ],
  // (r3 is cleared before the block moves: a block keeps still while its room's wave is about, dungeons.md#entities)
  solution: [['hit', 'r2:s1'], ['goto', 'r3:b1'], ['open', 'r3:&1'], ['clear', 'r3'], ['push', 'r3:b1', 'S'], ['push', 'r3:b1', 'S'], ['push', 'r3:b1', 'S'],
    ['take', 'r3:k1'], ['unlock', 'r2:L1'], ['hit', 'r4:s1'], ['hit', 'r4:s2'], ['open', 'r4:c1'], ['open', 'r5:$1'],
    // the cellars, the wheel, and back through the hall and the tunnel to the key
    ['kindle', 'r4:^1'], ['warp', 'r4:^1'], ['clear', 'r10'], ['kindle', 'r10:l1'], ['kindle', 'r10:l2'], ['hit', 'r10:s1'], ['warp', 'r10:^1'],
    ['kindle', 'r2:l2'], ['kindle', 'r2:l1'], ['kindle', 'r3:l1'], ['warp', 'r3:^1'],
    ['push', 'r11:b1', 'E'], ['push', 'r11:b1', 'E'], ['push', 'r11:b1', 'E'], ['push', 'r11:b1', 'S'], ['kindle', 'r11:l2'], ['kindle', 'r11:l1'], ['open', 'r11:K1'], ['warp', 'r11:^1'],
    ['kindle', 'r2:g1'], ['clear', 'r6'], ['take', 'r6:k1'], ['open', 'r6:%1'], ['open', 'r6:c1'], ['unlock', 'r7:L1'],
    ['clear', 'r7'], ['push', 'r7:b1', 'N'], ['push', 'r7:b1', 'N'], ['push', 'r7:b1', 'N'],
    ['kindle', 'r7:l2'], ['kindle', 'r7:l1'], ['kindle', 'r7:l3'], ['kindle', 'r7:l4'], ['open', 'r7:c1'], ['unlock', 'r7:B1'],
    ['clear', 'r8'], ['goto', 'r9:I1'], ['goto', 'r9:X1']],
};
