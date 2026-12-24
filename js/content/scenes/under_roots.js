// The scenes of chapter 7 beneath the Great Tree (S-067; docs/roadmap/bible/story.md#ch7): in Under the Roots and in Pip's Nook over it. js/scenes.js registers
// this table at import; the text is js/text/en/under_roots.js (the Nook's: home.js). (Sir Rollo's handover is built from his def: js/boss/rollo.js.) Places are tiles of the realm's
// map (js/realms/dungeons/under_roots.js, js/realms/interiors/nook.js), with the height over its floor.
// Each is all or nothing (js/scenes.js whole): a player who quits in the middle finds it before him again, and the save is the same whether it was watched
// or skipped. `eye`: where Pip stood, for the `look`s of one that is watched again from another room.
//  ch7-nook          his room, the first time: the bed, then the stair at the back
//  ch7-lantern       the Lantern's chest (js/interact.js openChest starts it as the lid is up): what is in it is given here and nowhere else, by the item-get in
//                    the middle or by `after`. Wenna's spark comes down the root behind the chest (fx.sparkDown, js/dungeon-roots.js)
//  ch7-wenna-bottom  the Heartwood. He is put where the knot shows him its heart (it looks west, at the door), with the root that has the spiral and the lift behind it
//                    in the picture; the gold runs out along that root as she says that her light does (fx.rootGlow)
//  ch7-keepsakes     home from there, by the lift or on foot: the Keepsake Hollow's shelf fills (shelves.show, js/shelves-mod.js). A Pip who has found none yet is
//                    told what the shelves are for
const W = (n, t) => ({ say: 'wenna', frame: 'wenna', t: `${t}.0${n}` });
const CHEST = 'w:dungeon.ents.r5:$1', KNOT = 'w:dungeon.ents.r9:I1', STAIR = 'w:dungeon.ents.n1:^1';

export default [
  {
    id: 'ch7-nook', realm: 'nook', title: 'More Space Than I Knew',
    start: 'enter:nook', when: ['flag:wennaAwake', 'calm'],
    cast: { wenna: STAIR }, skippable: true, replay: true, endFace: STAIR, eye: 'tile:4,5.5,1.2',
    steps: [
      { fade: 'in', dur: 0.4 },
      { shot: 'look', at: 'tile:1,1.5,0.6', dur: 0.8 },
      W(1, 'home.scene.ch7nook'),
      { shot: 'look', at: STAIR, dur: 0.9 },
      W(2, 'home.scene.ch7nook'),
    ],
    after: [],
  },
  {
    id: 'ch7-lantern', realm: 'under_roots', title: 'A Little of Me',
    start: 'event:CHEST_OPEN', chest: 'under_roots:r5:$1', whole: true, when: ['flag:wennaAwake', 'calm'],
    cast: { wenna: CHEST }, skippable: true, replay: true, endFace: 'tile:25,20,0.9', eye: 'tile:25,19.2,1.2',
    steps: [
      { shot: 'look', at: 'tile:25,20,0.9', dur: 0.5 },
      W(1, 'dg.ur.scene.lantern'),
      W(2, 'dg.ur.scene.lantern'),
      { shot: 'look', at: 'tile:25,20,1.6', dur: 0.4 },
      { emit: 'fx.sparkDown', at: CHEST },
      { emit: 'sfx.sparkle' },
      { wait: 1.5 },
      { emit: 'item', id: 'lantern' },
      W(3, 'dg.ur.scene.lantern'),
      { flag: 'lanternGot' },
    ],
    after: ['give:lantern'],
  },
  {
    id: 'ch7-wenna-bottom', realm: 'under_roots', title: 'Where I\'m Most Me',
    start: 'enter:room:r9', when: ['flag:lanternGot', 'calm'],
    cast: { wenna: KNOT }, skippable: true, replay: true, endFace: 'tile:30,28,1.2',
    steps: [
      { fade: 'out', dur: 0.3 },
      { emit: 'warp', who: 'pip', at: 'tile:22.6,28', face: KNOT },
      { shot: 'two', at: 'tile:25,28,1.2', from: 'pip', dur: 0 },
      { fade: 'in', dur: 0.5 },
      { wait: 0.8 },
      W(1, 'dg.ur.scene.bottom'),
      { emit: 'fx.rootGlow', at: KNOT, go: true },
      { emit: 'sfx.rootCreak' },
      W(2, 'dg.ur.scene.bottom'),
      W(3, 'dg.ur.scene.bottom'),
      W(4, 'dg.ur.scene.bottom'),
      W(5, 'dg.ur.scene.bottom'),
      { shot: 'pov', dur: 0.5 },
    ],
    after: [],
  },
  {
    id: 'ch7-keepsakes', realm: 'nook', title: 'A Home for Small Things',
    start: 'enter:nook', when: ['flag:scene:ch7-wenna-bottom', 'calm'],
    cast: { shelves: 'tile:9,0.5,0.9' }, skippable: true, replay: true, endFace: 'tile:8,3,1.2',
    steps: [
      { fade: 'out', dur: 0.3 },
      { emit: 'shelves.show', on: false },
      { shot: 'wide', at: 'shelves', from: 'tile:10,3.2,1.35', dur: 0, fov: 60, tall: 40 },
      { fade: 'in', dur: 0.4 },
      { wait: 0.6 },
      { emit: 'shelves.show', on: true },
      { wait: 1.4 },
      { emit: 'toast', t: 'home.toast.keepsakes', tIf: [['!secrets>=1', 'home.toast.keepsakes.none']] },
      { wait: 2.4 },
      { fade: 'out', dur: 0.3 },
      { shot: 'pov', dur: 0 },
      { fade: 'in', dur: 0.3 },
    ],
    after: [],
  },
];
