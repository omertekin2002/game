// Starseed Isle's scenes (docs/roadmap/bible/story.md#scene-format; the runner is js/scenes.js, the runtime
// js/cutscenes.js). js/scenes.js registers this table at import. The text is js/text/en/home.js.
// The Catchers' handovers (story.md #I.2-I.4, S-005; ported to scripts in S-034): a Catcher's first win ends with it
// sitting down (js/bosses.js updateSitting: the sit, its five dizzy stars and the bossSit sound), and BOSS_DEFEATED
// fires once it is sat. So the script's `pose sitDizzy` finds it sat already, and the story block's
// `emit fx.dizzyStars` / `emit sfx.bossSit` are left out here: the sit played them a moment before. The shots blend
// while the scene moves on (go: true), as S-005's did: the 1.0 s hold on the wide shot is the `wait`, and the
// Starseed rises over 0.6 s (`wait`) before the third line. The shipped item-get stays S-005's (emit item → giveSeed).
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

export default [
  handover('woods', 'grumble', 'Grumble Kept It Warm'),
  handover('shores', 'pinch', 'A Light to Come Home By'),
  handover('peaks', 'frostbun', 'Keep It Warm'),
];
