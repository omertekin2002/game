// The Lamplighters' Tower as content (docs/roadmap/bible/story.md#ch8, atlas-isles.md#duskwick-landmarks). Pure data.

/** the locked door (S-090): the recipe that places it spreads this into its interactable, addInteract('door', x, z, { ...TOWER_DOOR, r, h }) →
 *  `Knock · Tower Door`. Its line heard, the knock counts: chapter 8's step `door` and the glimpse wait for flag towerKnocked */
export const TOWER_DOOR = { name: 'Tower Door', say: 'cc.tower.door', set: ['set:towerKnocked'] };
