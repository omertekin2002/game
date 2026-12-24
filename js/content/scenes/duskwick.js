// Duskwick's scenes (docs/roadmap/bible/story.md#ch8; format js/scenes.js). js/scenes.js registers this table at import. The text is
// js/text/en/cc.js. The places are the land's own: W.sites.towerF4, the top of the Tower's fourth flight, and W.sites.towerLedge, the
// balcony under its window (S-084b), each { x, z, y } with y its floor.
export default [
  // The glimpse (S-090): a little light on the ledge over Pip's head, startled, and straight up. He hovers `out` over the ledge's edge and leans
  // over to look down: from the stair right under it the ledge would hide him. `fov`: the look goes nearer, he is small. `dur`: 60 m in
  // 2.5 s, faster and faster, over the Tower's cap
  {
    id: 'ch8-thief', realm: 'duskwick', title: 'cc.scene.thief.title',
    start: 'enter:w:site:towerF4', r: 2, when: ['flag:towerKnocked', '!flag:thiefSeen', 'calm'],
    cast: {}, endFace: 'w:site:towerLedge', skippable: true, replay: true,
    steps: [
      { emit: 'sfx.mote' },
      { emit: 'spawn', actor: 'thief', model: 'mote', at: 'w:site:towerLedge', state: 'cloaked', out: 1.6 },
      { shot: 'look', at: 'actor:thief', dur: 0.8, fov: 34 },
      { wait: 1.4 },
      { pose: 'actor:thief', anim: 'startle' },
      { emit: 'actor.path', actor: 'thief', to: 'xyz:+0,+60,+0', dur: 2.5, go: true },
      { shot: 'look', at: 'actor:thief', dur: 2.5 },
      { emit: 'sky.streak', from: 'actor:thief', to: 'sky:skyIsle', bright: true, go: true },
      { emit: 'despawn', actor: 'thief' },
      { say: 'card', t: 'cc.scene.thief.1', wait: 5 },
    ],
    after: ['set:thiefSeen', 'journal:thief'],
  },
];
