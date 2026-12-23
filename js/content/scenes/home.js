// Starseed Isle's scenes (docs/roadmap/bible/story.md#scene-format; the runner is js/scenes.js, the runtime
// js/cutscenes.js). js/scenes.js registers this table at import. The text is js/text/en/home.js.
// The Catchers' handovers (story.md #I.2-I.4, S-005; ported to scripts in S-034): a Catcher's first win ends with it
// sitting down (js/bosses.js updateSitting: the sit, its five dizzy stars and the bossSit sound), and BOSS_DEFEATED
// fires once it is sat. So the script's `pose sitDizzy` finds it sat already, and the story block's
// `emit fx.dizzyStars` / `emit sfx.bossSit` are left out here: the sit played them a moment before. The shots blend
// while the scene moves on (go: true), as S-005's did: the 1.0 s hold on the wide shot is the `wait`, and the
// Starseed rises over 0.6 s (`wait`) before the third line. The shipped item-get stays S-005's (emit item → giveSeed).
// I.6 Wenna Wakes (S-066, story.md #I.6): the bible's block step for step. It starts by itself at the first dusk after the bloom
// (js/story-home.js bloomDusk) once Pip is in Sprout Village, and plays at 19:30 when the clock is earlier (hour): the isles' windows, the
// lighthouse and the stars need the dark, and the evening has come when it ends.
// ch7-jetty (S-068b, story.md #ch7): Mayor Ribbit's speech on the beach, which begins as Pip comes within 8 m of the old posts. The marks are W.jetty.stage's (js/content/jetty.js). Its
// villagers are the real ones, put there and sent back in the dark; the ducks and Captain Pinch, up on his gallery, are the scene's own. The duck ripple is five hops, too. The Shores are
// never without crabs, so none of them holds the Mayor up but one that is just going for Pip, and they are gone when the picture comes back (shoo).
import { atStep } from '../quests/home.js';

const handover = (id, speaker, title) => ({
  id: 'handover-' + id, realm: 'home', title,
  start: 'event:BOSS_DEFEATED', when: ['boss:' + id, '!flag:handover:' + id],
  cast: { [speaker]: 'boss:' + id }, skippable: true, replay: true,
  seen: 'flag:handover:' + id,                           // saves from before S-034 hold only handover:<id>
  steps: [
    { shot: 'wide', at: 'boss:' + id, dur: 0.6, go: true },
    { pose: speaker, anim: 'sitDizzy' },
    { wait: 1.0 },
    { shot: 'two', at: 'boss:' + id, from: 'pip', dur: 0.5, go: true },
    { say: speaker, t: `home.handover.${id}.1` },
    { say: speaker, t: `home.handover.${id}.2` },
    { pose: speaker, anim: 'holdOut' },                  // the Starseed floats up out of the Catcher, held out to Pip
    { wait: 0.6 },
    { say: speaker, t: `home.handover.${id}.3` },
    { shot: 'pov', dur: 0.4, go: true },
    { flag: { ['calm:' + id]: 'next' } },                // 'next' = 1 + the number of calm:* already set
    { emit: 'item', id: 'seed:' + id },                  // the shipped item-get: S.seeds.<id> = 1
  ],
  after: ['set:handover:' + id],
});

const at = (who) => 'w:jetty.stage.' + who, DUCKS = ['duck1', 'duck2', 'duck3', 'duck4', 'duck5'], CROWD = ['ribbit', 'nell', 'clover'];
const jettySpeech = {
  id: 'ch7-jetty', realm: 'home', title: 'It\'s a Good Jetty',
  start: 'enter:w:jetty', r: 8, when: [atStep('mq-ch7', 'jetty'), '!flag:jettyOpen', 'calm'], shoo: true,
  cast: { ribbit: 'npc:ribbit', nell: 'npc:nell', clover: 'npc:clover' }, skippable: true, replay: true, endFace: 'w:jetty.head',
  steps: [
    { fade: 'out', dur: 0.4 },
    { emit: 'jetty.old' },
    { emit: 'warp', who: 'pip', at: at('pip'), face: 'w:jetty' },
    { emit: 'warp', who: 'ribbit', at: at('ribbit'), face: at('clover') },
    { emit: 'warp', who: 'nell', at: at('nell'), face: at('clover') },
    { emit: 'warp', who: 'clover', at: at('clover'), face: at('ribbit') },
    ...DUCKS.map((d) => ({ emit: 'spawn', actor: d, model: 'duck', at: at(d), face: at('ribbit') })),
    { emit: 'spawn', actor: 'pinch', model: 'boss_crab', at: at('pinch'), face: 'w:jetty', scale: 0.5 },
    { shot: 'wide', at: 'w:jetty', from: at('cam'), dur: 0, fov: 60, tall: 33 },   // wide enough for the ducks, on a tall screen for Ribbit and Nell
    { pose: 'ribbit', anim: 'talk' },
    { fade: 'in', dur: 0.5 },
    { say: 'ribbit', t: 'home.scene.jetty.01' },
    { say: 'ribbit', t: 'home.scene.jetty.02' },
    { shot: 'wide', at: 'actor:pinch', from: at('cam'), dur: 0, fov: 17 },      // (he looks for his words: Captain Pinch, watching)
    { wait: 1.6 },
    { shot: 'two', at: 'npc:ribbit', from: 'pip', dur: 0 },                    // (a cut, as the one to the lighthouse: the way down from there tips the horizon)
    { say: 'ribbit', t: 'home.scene.jetty.03' },
    { fade: 'white', dur: 0.3 },
    { flag: 'jettyOpen' },
    { emit: 'jetty.build' },
    { emit: 'sfx.croak' },
    { emit: 'sfx.duckRipple' },
    ...CROWD.concat(DUCKS.map((d) => 'actor:' + d)).map((who) => ({ pose: who, anim: 'idle', face: 'w:jetty.head' })),
    { fade: 'in', dur: 0.4, go: true },
    ...DUCKS.flatMap((d) => [{ pose: 'actor:' + d, anim: 'hop' }, { wait: 0.12 }]),
    { shot: 'look', at: 'w:jetty.head', dur: 0.6 },
    { say: 'nell', t: 'home.scene.jetty.04' },
    { fade: 'out', dur: 0.3 },
    ...CROWD.concat(DUCKS, 'pinch').map((who) => ({ emit: 'despawn', actor: who })),
    { fade: 'in', dur: 0.3 },
  ],
  after: ['set:jettyOpen'],
};

export default [
  handover('woods', 'grumble', 'Grumble Kept It Warm'),
  handover('shores', 'pinch', 'A Light to Come Home By'),
  handover('peaks', 'frostbun', 'Keep It Warm'),
  {
    id: 'i6-wenna-wakes', realm: 'home', title: 'Wenna Wakes',
    start: 'auto', when: ['flag:bloomDusk', '!flag:wennaAwake', 'tod:dusk|night', 'in:home.village', 'calm'], hour: 19.5,
    cast: { wenna: 'w:greatTree.face', shellby: 'npc:shellby' }, skippable: true, replay: true, endFace: 'w:rootDoor',
    steps: [
      { fade: 'out', dur: 0.4 },
      { emit: 'jetty.none' },                                    // watched again: her boat is not there yet
      { emit: 'warp', who: 'pip', at: 'xyz:0,0,10.5', face: 'w:greatTree.face' },
      { emit: 'face', who: 'wenna', state: 'awake' },
      { shot: 'two', at: 'w:greatTree.face', from: 'pip', dur: 0 },
      { fade: 'in', dur: 0.8 },
      { emit: 'sfx.leafRustle' },
      { say: 'wenna', frame: 'wenna', t: 'home.scene.i6.01' },
      { say: 'wenna', frame: 'wenna', t: 'home.scene.i6.02' },
      { say: 'wenna', frame: 'wenna', t: 'home.scene.i6.03' },
      { emit: 'sky.windowsOn', isle: 'near4', go: true },        // a, b, c, d night windows glow
      { shot: 'crane', from: 'w:pedestal', at: 'sky:isle_d', dur: 3.0 },   // camera rises to (0, 32, 0), faces WSW
      { wait: 1.2 },
      { emit: 'sky.windowsOut', isle: 'threemills' }, { emit: 'sfx.lightOut' },
      { emit: 'sky.streak', from: 'sky:isle_d', to: 'sky:skyIsle', go: true },
      { shot: 'orbit', at: 'sky:isle_a', dur: 3.0 },             // clockwise to N-NW
      { emit: 'sky.windowsOut', isle: 'pinewhistle' }, { emit: 'sfx.lightOut' },
      { emit: 'sky.streak', from: 'sky:isle_a', to: 'sky:skyIsle', go: true },
      { shot: 'orbit', at: 'sky:isle_b', dur: 3.5 },             // past the sky isle (NE) to E-SE
      { emit: 'sky.windowsOut', isle: 'archwater' }, { emit: 'sfx.lightOut' },
      { emit: 'sky.streak', from: 'sky:isle_b', to: 'sky:skyIsle', go: true },
      { shot: 'orbit', at: 'sky:isle_c', dur: 2.5 },             // S-SE: the stone tower's window, held
      { wait: 2.0 },
      { emit: 'sky.windowsOut', isle: 'duskwick' }, { emit: 'sfx.lightOut' },
      { emit: 'sky.streak', from: 'sky:isle_c', to: 'sky:skyIsle', bright: true, go: true },
      { emit: 'sfx.mote' },
      { shot: 'look', at: 'sky:skyIsle', from: 'xyz:0,32,0', dur: 3.0 },   // follow the bright streak to the NE
      { emit: 'fx.skyGlint', at: 'sky:skyIsle' },
      { wait: 1.5 },
      { shot: 'look', at: 'w:landmark:lighthouse', from: 'xyz:0,32,0', dur: 2.5 },
      { emit: 'spawn', actor: 'dandelionFar', model: 'boat_far', at: 'xyz:60,0,200' },
      { emit: 'actor.path', actor: 'dandelionFar', to: 'xyz:-10,0,132', s: 7.0, go: true },
      { emit: 'sfx.boatBell' },
      { wait: 5.0 },
      { flag: 'nellHome' },
      { emit: 'toast', t: 'home.toast.nellHome' },
      { fade: 'out', dur: 0.3 },
      { emit: 'despawn', actor: 'dandelionFar' },
      { pose: 'shellby', anim: 'walk', move: 'xyz:-2.5,0,9.8', face: 'w:greatTree.face', go: true },
      { shot: 'wide', at: 'w:greatTree.face', dur: 0 },
      { fade: 'in', dur: 0.5 },
      { say: 'shellby', t: 'home.scene.i6.04' },
      { emit: 'label', who: 'wenna', name: 'Wenna' },
      { say: 'wenna', frame: 'wenna', t: 'home.scene.i6.05' },
      { say: 'shellby', t: 'home.scene.i6.06' },
      { shot: 'two', at: 'w:greatTree.face', from: 'pip', dur: 0.6 },
      { say: 'wenna', frame: 'wenna', t: 'home.scene.i6.07' },
      { emit: 'sfx.rootCreak' },
      { shot: 'wide', at: 'w:rootDoor', from: 'xyz:0,3,-17', dur: 1.2 },
      { emit: 'fx.rootDoorOpen', at: 'w:rootDoor' }, { emit: 'light', id: 'rootDoor', on: true },
      { say: 'wenna', frame: 'wenna', t: 'home.scene.i6.08' },
    ],
    after: ['set:wennaAwake', 'quest:mq-ch7.start'],
  },
  jettySpeech,
];
