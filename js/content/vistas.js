// Hoot's vistas (S-076; docs/roadmap/bible/atlas-home.md#vistas, side-content.md#act-vistas): the views Pip can sketch and what
// sketching pays. Pure data, no imports (js/world.js reads it). The rules are js/vistas.js, the posts and the Board in the
// world js/vistas-mod.js, the Board's card js/hud/sketches.js.
//  VISTAS, in id order, land by land as the lands open: { id: its key in the save, text: the text id of its name (the prompt says
//    it) with `<text>.caption` for Hoot's words under it (at most 130 characters: the longest of the atlases' has 126), pitch: how far up the view is (degrees), art:
//    its painting's manifest key }. A land's finds step adds its rows and puts the posts in W.vistas; a row without a post is
//    data only (home:v4: S-248 builds its balcony).
//  Every new sketch pays SKETCH_PAY; at 10, 20 and 30 of them a page of Hoot's prose opens in the Field Notes' Lore tab
//    (SKETCH_PAGES: its flag, its text) and his margin says so (`note`).
export const VISTAS = [
  { id: 'home:v1', text: 'home.vista.v1', pitch: 6, art: 'sketch_home_1' },
  { id: 'home:v2', text: 'home.vista.v2', pitch: 8, art: 'sketch_home_2' },
  { id: 'home:v3', text: 'home.vista.v3', pitch: -4, art: 'sketch_home_3' },
  { id: 'home:v4', text: 'home.vista.v4', pitch: -10, art: 'sketch_home_4' },
  { id: 'duskwick:v1', text: 'cc.vista.v1', pitch: -9, art: 'sketch_duskwick_1' },   // (S-086b)
  { id: 'duskwick:v2', text: 'cc.vista.v2', pitch: 6, art: 'sketch_duskwick_2' },
];

/** where Sketch is offered: within `near` m of the post, the look within `yaw` and `pitch` degrees of the view */
export const SKETCH = { near: 1.5, yaw: 20, pitch: 15 };
export const SKETCH_PAY = 'gems:+5';
export const SKETCH_PAGES = [10, 20, 30].map((at, i) => ({ at, flag: 'vista:ch' + (i + 1), text: 'lore.vista.ch' + (i + 1), note: 'home.hoot.sketch.' + at }));
/** Hoot's Board has a place for each of the thirty views (CANON §10.3) */
export const BOARD = { cols: 6, rows: 5, slots: 30 };

/** the solids of a post and of the Board in the plaza (the `solid` of their records, js/world-post.js) */
export const VISTA_SOLID = { post: { r: 0.3, h: 1.3 }, board: { hx: 1.1, hz: 0.2, h: 2.3 } };

/** every effect sketching has with the row it sits on, for the content lint */
export const vistaEffects = () => [[SKETCH_PAY, 'vista sketch'], ...SKETCH_PAGES.map((p) => ['set:' + p.flag, 'vista page ' + p.at])];
