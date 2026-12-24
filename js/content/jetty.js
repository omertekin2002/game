// Nell's Jetty on the beach below the lighthouse (S-068b; docs/roadmap/bible/atlas-home.md#placeJetty, atlas-isles.md#kit-jetty): its measures, in metres, and
// when each part of it is there. Pure data: js/world.js placeJetty lays it out (W.jetty), js/world-post.js makes it solid, js/jetty-mod.js draws it.
// Offsets are [east, south] of the root, where the deck begins on the sand; the deck runs due south.
//  near: the ring tried round `at`, then the wider one · top: the deck over the sea · pile, post: how thick a post is to Pip, and how far it stands over the deck (or the sand) · every: between two pilings of a side · old: how many pilings on the east side still stand of the jetty before
//  corners: the other posts: the T-head's, and the two the ropes begin at
//  lamp: where the kit's lamp may stand (js/world.js placeJetty)
//  stage: where the speech has everybody stand (js/content/scenes/home.js); a third number: m over the ground there · gallery: [m out from the lighthouse's middle, m over its gallery's floor] for
//    Captain Pinch, at the model's own size: up on the railing (the gallery is narrower than he is) · aim: how high over the deck the mooring post is looked at
export const JETTY = {
  at: [-14, 126], near: [1, 6],
  w: 2.4, run: 22, head: 4, top: 1.3, ramp: 3,
  every: 3, old: 3, pile: 0.18, post: 1, corners: [[-1.9, 22.1], [1.9, 22.1], [-1.9, 25.9], [-1.3, 0.1], [1.3, 0.1]],
  note: -0.6, mooring: [2, 26], bollards: [[1.7, 22.9], [-1.65, 25.2]], crate: [-1.35, 22.75, 0.35], aim: 0.95,
  boat: { old: [3, 7], head: [3.4, 24] },
  nell: [-0.62, 19], lamp: [[-1.7, -0.4], [1.7, -0.4]],
  stage: { ribbit: [-2, -3], nell: [2, -3], clover: [0, -5], duck1: [-4, -6], duck2: [-2, -6.5], duck3: [0, -7], duck4: [2, -6.5], duck5: [4, -6], pip: [0.9, -8.6], cam: [0, -12, 3] },
  gallery: [1.45, 0.53],
  // from I.6 on what is left of the old jetty, her boat tied to it and her note; from the speech on the new one
  shown: 'flag:wennaAwake', waiting: ['flag:wennaAwake', '!flag:jettyOpen'], built: 'flag:jettyOpen',
};
