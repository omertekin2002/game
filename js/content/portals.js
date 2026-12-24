// The home overworld's portal table (S-026; docs/roadmap/bible/atlas-home.md#placePortals, systems.md#portals). Pure
// data: js/world.js placePortals() turns each row into a portal record on W.portalAnchors (the anchor resolved on the
// island, the `back` spawn added to W.spawns), and the content lint (tests/content.test.js) checks every `needs` and
// `to.realm`. Rows are append-only: the index is the record's place in W.portalAnchors. Ids and realms follow
// reconciliation R10 (the atlas's older `home:portal-*` / `home_*` names are superseded).
//
// anchor: what the portal stands on (resolved by placePortals):
//   'well'          the well interactable (9, −7.5); no facing of its own: it faces the Great Tree
//   'door:<n>'      the n-th house door (W.houses order, 0-4), facing out of the house
//   'shop'          Miso's shop door, facing out of the shop
//   'lighthouse'    the `shores` landmark's door (LIGHTHOUSE.door, through the landmark's transform), facing its way
//   'rootgate'      near(windmill + 7 m on bearing 315°, 0, 5): the only RNG draws of the pass (atlas bearing: 0 = north,
//                   clockwise; north is −Z)
// Every row is `how: 'use'`, `locked: null` until the steps that build each realm say otherwise.
export const HOME_PORTALS = [
  { id: 'home:well', anchor: 'well', verb: 'Enter', name: 'Puddle\'s Grotto', to: { realm: 'puddles_grotto', spawn: 'entry' }, needs: 'item:lantern', back: 'well' },
  { id: 'home:cottage1', anchor: 'door:0', verb: 'Enter', name: 'Grandpa Dormy\'s Cottage', to: { realm: 'cottage_dormy', spawn: 'entry' }, needs: 'met:dormy', back: 'cottage_1' },
  { id: 'home:cottage2', anchor: 'door:1', verb: 'Enter', name: 'Nell\'s Cottage', to: { realm: 'cottage_nell', spawn: 'entry' }, needs: 'met:nell', back: 'cottage_2' },
  { id: 'home:cottage3', anchor: 'door:2', verb: 'Enter', name: 'Hazel\'s Bakery', to: { realm: 'cottage_hazel', spawn: 'entry' }, needs: 'met:hazel', back: 'cottage_3' },
  { id: 'home:cottage4', anchor: 'door:3', verb: 'Enter', name: 'Granny Mochi\'s Cottage', to: { realm: 'cottage_mochi', spawn: 'entry' }, needs: 'met:mochi', back: 'cottage_4' },
  { id: 'home:cottage5', anchor: 'door:4', verb: 'Enter', name: 'The Thistledown Burrow', to: { realm: 'cottage_thistledown', spawn: 'entry' }, needs: 'met:primrose', back: 'cottage_5' },
  { id: 'home:lighthouse', anchor: 'lighthouse', verb: 'Enter', name: 'Pinch\'s Lighthouse', to: { realm: 'lighthouse', spawn: 'entry' }, needs: 'flag:lanternGot', back: 'lighthouse_door' },
  { id: 'home:miso_back', anchor: 'shop', verb: 'Enter', name: 'Back room', to: { realm: 'miso_back', spawn: 'entry' }, needs: 'quest:ss-03>=1', back: 'miso_back' },
  { id: 'home:windmill_gate', anchor: 'rootgate', verb: 'Enter', name: 'Root-gate', to: { realm: 'rootdeep', spawn: 'windmill' }, needs: 'flag:act2done', back: 'rootgate' },
  // 10 (reserved, S-300): Hoot's study, only if atlas-isles.md#hoots-margins puts it on home
];

/** the root door of the Great Tree (S-056a, pass row 4: js/world.js placeRootDoor puts it on W.rootDoor and its record
 *  last on W.portals). Its realm stays `hidden` until Wenna wakes: REALMS.nook.hiddenTill is the same flag */
export const ROOT_DOOR = { id: 'home:rootdoor', verb: 'Enter', name: 'Pip\'s Nook', to: { realm: 'nook', spawn: 'entry' }, needs: 'flag:wennaAwake', back: 'nook_door' };

/** the mooring post at the end of Nell's Jetty (S-068b, pass row 5: js/world.js placeJetty puts it on W.jetty and its record last on W.portals). It leads to no realm of its own:
 *  `how: 'sail'` opens the sea chart (js/hud/chart-card.js) */
export const JETTY_PORTAL = { id: 'home:jetty', verb: 'Sail', name: 'the Dandelion', how: 'sail', needs: 'flag:jettyOpen', back: 'jetty_end' };

/** the portal record's defaults (systems.md#portals): radius 1.2 m, no lock, the destination realm's bundle */
export const PORTAL_R = 1.2;
/** how far out from a portal, on its facing side, its `back` spawn stands (atlas-home.md#placePortals) */
export const BACK_D = 1.5;
/** … and out of the root door: far enough that a third-person camera has room between it and his back */
export const ROOT_BACK_D = 2.7;
