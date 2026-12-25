// Duskwick's scenes (docs/roadmap/bible/story.md#ch8; format js/scenes.js). js/scenes.js registers this table at import. The text is
// js/text/en/cc.js. ch8-granny (S-091) is Granny Wick's first word to him, in place of a Talk (start talk:wick): at her door, where she stands at that step
// (js/content/folk.js PLACES), with Pip put 2.2 m before her on the side she looks to. It is all or nothing (whole): cut off, she has it still to say; watched or
// skipped, he has one chart and the Book's first page, held up one after the other. The places are the land's own: W.sites.towerF4, the top of the Tower's fourth flight, W.sites.towerLedge, the
// balcony under its window (S-084b), and the two of the glimpse, each { x, z, y } with y its floor.
//  ch8-lampround (S-091b): the eighth stilt lamp burns. It starts by itself (or, cut off, again at the next Continue); In its first dark Pip comes to the Long House, beside the door, wherever the last lamp was, and the picture goes up over the north walk, whence the
//  square, all eight lamps and the round door are in it; down among the moths; and to the door. Granny Wick, who slept behind it, comes out to her place on the landing.
import { atStep } from '../quests/duskwick.js';

const G = (n) => ({ say: 'wick', t: `cc.scene.granny.0${n}` });

export default [
  {
    id: 'ch8-lampround', realm: 'duskwick', title: 'cc.scene.lampround.title',
    start: 'auto', when: ['in:duskwick', atStep('mq-ch8', 'meet'), 'flag:cc.lamps>=8', '!flag:cc.lampRound', 'calm'], seen: 'flag:cc.lampRound',
    cast: { wick: 'npc:wick' }, skippable: true, replay: true, clearAir: [6, 11],
    steps: [
      { wait: 1.5 },   // (the last flame takes, in his own eyes)
      { fade: 'out', dur: 0.35 },
      { emit: 'warp', who: 'pip', at: 'xyz:-31.1,1.6,98.4', face: 'xyz:-34,1.6,101.4' },
      { emit: 'warp', who: 'wick', at: 'xyz:-34,1.6,104', face: 'xyz:-34,1.6,96' },
      { emit: 'longhouse.open', on: false },
      { shot: 'crane', at: 'xyz:-7.6,2.4,87', from: 'xyz:-5,11.5,55', to: 'xyz:-4,18.5,46', dur: 5.6, fov: 64, go: true },
      { fade: 'in', dur: 0.5 },
      { wait: 0.5 },
      { emit: 'lamps.pulse' },
      { wait: 3.5 },
      { shot: 'wide', at: 'xyz:-15.6,2.25,82.3', from: 'xyz:-13.5,2.2,86.1', dur: 1.7, fov: 58, go: true },
      { wait: 0.2 },
      { emit: 'moths.open', at: 'npc:wickling_taper' },
      { wait: 1.45 },
      { shot: 'wide', at: 'xyz:-0.3,2.25,93.9', from: 'xyz:-4.1,2.2,94.3', dur: 1.7, fov: 58, go: true },
      { wait: 0.2 },
      { emit: 'moths.open', at: 'npc:wickling_dimmity' },
      { wait: 1.45 },
      { shot: 'wide', at: 'xyz:-34.2,2.7,101.4', from: 'xyz:-30.4,3.1,93.4', dur: 3, fov: 56, go: true },
      { wait: 0.7 },
      { emit: 'longhouse.open' },
      { wait: 1.3 },
      { say: 'wick', t: 'cc.scene.lampround.1' },
      { pose: 'wick', move: 'xyz:-34,1.6,99.5', face: 'xyz:-8,1.6,88' },
      { wait: 0.6 },
      { shot: 'pov', dur: 0.4 },
    ],
    after: ['set:cc.lampRound'],
  },
  {
    id: 'ch8-granny', realm: 'duskwick', title: 'cc.scene.granny.title',
    start: 'talk:wick', whole: true, when: [atStep('mq-ch8', 'meet'), 'flag:cc.lampRound', '!flag:scene:ch8-granny'],
    cast: { wick: 'npc:wick' }, skippable: true, replay: true,
    steps: [
      { fade: 'out', dur: 0.3 },
      { emit: 'warp', who: 'wick', at: 'xyz:-34,1.6,99.5', face: 'xyz:-32,1.6,98.6' },
      { emit: 'warp', who: 'pip', at: 'xyz:-32,1.6,98.6', face: 'npc:wick' },
      { shot: 'two', at: 'npc:wick', from: 'pip', dur: 0 },
      { fade: 'in', dur: 0.5 },
      G(1), G(2), G(3), G(4),
      { emit: 'sfx.ambPage' },   // (she gets the page out)
      G(5),
      { emit: 'item', id: 'chart' },
      { emit: 'item', id: 'log:1' },
      { shot: 'pov', dur: 0.4 },
    ],
    after: ['give:chart', 'give:log:1', 'set:met:wick'],   // (the page marks itself found: js/items.js collect)
  },
  // The glimpse (S-090): a little light by the ledge over Pip's head, startled, and straight up. From the stair the flights, the posts and the ledge itself
  // are before him, so the picture has a place of its own, W.sites.towerView: from the south, a little under him, with nothing but sky behind him and over
  // him, wherever on the stair Pip was. He hovers at W.sites.towerPerch, off the ledge's edge, looking out. `dur`: 60 m in 2.5 s, faster and faster, over
  // the Tower's cap; the picture goes up after him
  {
    id: 'ch8-thief', realm: 'duskwick', title: 'cc.scene.thief.title',
    start: 'enter:w:site:towerF4', r: 2, when: ['flag:towerKnocked', '!flag:thiefSeen', 'calm'],
    cast: {}, skippable: true, replay: true,
    steps: [
      { emit: 'sfx.mote' },
      { emit: 'spawn', actor: 'thief', model: 'mote', at: 'w:site:towerLedge', out: 'w:site:towerPerch', face: 'w:site:towerView', state: 'cloaked' },
      { shot: 'wide', at: 'actor:thief', from: 'w:site:towerView', follow: true, dur: 2.6, fov: 46, tall: 22 },
      { pose: 'actor:thief', anim: 'startle' },
      { emit: 'actor.path', actor: 'thief', to: 'xyz:+0,+60,+0', dur: 2.5, go: true },
      { wait: 2.5 },
      { emit: 'sky.streak', from: 'actor:thief', to: 'sky:skyIsle', bright: true, go: true },
      { emit: 'despawn', actor: 'thief' },
      { say: 'card', t: 'cc.scene.thief.1', wait: 5 },
    ],
    after: ['set:thiefSeen', 'journal:thief'],
  },
];
