// Who lives in Wickhaven, and what its doors say (S-088; docs/roadmap/bible/atlas-isles.md#duskwick-poi "People", #duskwick-interiors, cast.md#granny-wick, #flick, #the-wicklings). Pure data over the
// recipe's own numbers; js/realms/isle-finds.js placeIslePeople stands them on the finished land. Their names, looks and lines: js/content/folk.js, looks.js, dialogue/duskwick.js.
//  spots: W.npcSpots[id], where somebody is by day: at [x, z], faces: the point looked at; lift: m over the ground (under 0: how deep she sits in a hot pool).
//  also: somebody's other places, in W.spots under `<land>:spot-<id>` (js/content/folk.js PLACES says when); inside: within a house's walls.
//  doors: a house's door, `out` m from the middle of its deck toward its plank; its line is cc.door.<house>.1, from act2done on .2.
export function duskwickPeople(T, L) {
  const [px, pz] = L.pools[0];
  return {
    spots: {
      wick: { at: [-34, 99.5], faces: [-8, 88] },
      flick: { at: [-4, 84], faces: [-8, 98] },
      wickling_taper: { at: [-16, 82], faces: [-9, 96] },
      wickling_dimmity: { at: [0, 94], faces: [-8, 98] },
      // by the ropes of their boardwalks, so that there is room to walk past them
      wickling_mallow: { at: [-8.7, 50], faces: [-6, 57] },
      wickling_1: { at: [-49.6, 91.7], faces: [-44, 88] },
      wickling_2: { at: [40, 89.7], faces: [36, 86] },
      // in the largest hot pool, across from its way in, up to her apron in it
      wickling_3: { at: [px - 1.9, pz - 1.2], faces: [px + 4, pz + 5], lift: -0.08 },
    },
    // (S-091b: asleep in the Long House until the stilt lamps burn)
    also: { 'wick-tower': { at: [124, -104], faces: L.landmarks.towerhead }, 'wick-inside': { at: [-34, 104], faces: [-34, 90], inside: true },
      // (S-092: Kinako, on the planks nearest to the atlas's point, a step off the east rail, so that Pip can go by him to the pier's end; he looks to whoever comes)
      kinako: { at: [18.95, 108.3], faces: [15.5, 103.5] } },
    doors: T.houses.map(([id, x, z, ax, az]) => ({ id, x, z, toward: [ax, az], out: 3.1 })),
  };
}
