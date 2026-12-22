// The interior recipe (S-054; docs/roadmap/bible/atlas-home.md#interiors, systems.md#realm-kinds): a small house inside,
// one to three rooms, built by the dungeon recipe from a tile map with `kind: 'interior'` (js/realms/dungeon-compile.js:
// the home letters `w` `u` `O`; no enemies). Pure: no Three.js, DOM or storage, so `bun test` builds it
// (tests/interior-realm.test.js). js/dungeon-mod.js draws it with the kit and js/props-interior-home.js's furniture.
// What it adds to a DungeonWorld:
//  - W.furniture: data.furniture placed ({ id, piece, x, y, z, rot }, the piece's +z turned to (sin rot, cos rot)), and
//    a body and camera box for each solid piece (kind 'dprop'). walkable() is the compiled floor, as in a dungeon: Pip's
//    steps meet the boxes and slide along them (js/phys.js); clearAt() keeps the spots he is put down on out of them.
//  - A fireplace is a lamp (W.lamps; `light`, `halo`, `power`: js/sky.js, js/game.js) and the way out a closed door: its leaf
//    stands over the outer half of the X tile, solid.
//  - W.palette home_interior, the `nook` track and bed; the clock runs (the REALMS entry has no `tod`).
import { RECIPES } from '../world-realm.js';
import { DungeonWorld, INTERIOR, mapSize, wallFace } from './dungeon.js';
import { TILE } from '../dungeon-compile.js';
import { shapeDist } from '../../world-collide.js';
import { DUNGEON_IDS } from '../../content/registry.js';
import { HOME_LAYERS, PALETTES, hexOf } from '../palettes.js';
import SANDBOX_COTTAGE from '../interiors/sandbox_cottage.js';

/** interior data by id (REALMS[id].data names one) */
export const INTERIOR_DATA = { sandbox_cottage: SANDBOX_COTTAGE };

/** the light every home interior is lit by (atlas-home.md#interiors): a hemisphere of its sky over its ground colour with
 *  the ambient colour mixed into both by `fillK` (one light instead of two), dimmer at night (× `night`: the fire and the
 *  lamps carry the room), the far plane and fog of a room */
const LOOK = { ambient: '#ffe9c8', sky: '#fff2dc', ground: '#6e4526', fog: '#2a1e16', accent: '#ffcf8a', stone: '#a8723e', full: 3.2, fillK: 0.35, night: 0.5 };

/** W.palette for every home interior: the fields a dungeon's palette has (dungeonPalette), in the atlas's colours */
function homeInterior() {
  const tint = hexOf(LOOK.fog), fog = [INTERIOR.fog[0], INTERIOR.fog[1], tint, 1];
  return {
    id: 'home_interior', interior: true, far: INTERIOR.far, skyHidden: true, sun: false, ambient: 1,
    fog: { all: fog }, dark: { ambient: INTERIOR.dark.ambient, fog: [INTERIOR.dark.fog[0], INTERIOR.dark.fog[1], tint, 1] },
    colours: { stone: hexOf(LOOK.stone), trim: hexOf(LOOK.ground), accent: hexOf(LOOK.accent), dark: tint },
    hemi: { sky: hexOf(LOOK.sky), ground: hexOf(LOOK.ground), full: LOOK.full, fill: hexOf(LOOK.ambient), fillK: LOOK.fillK, night: LOOK.night },
    floor: 0xfff0dc,
    swatch: [LOOK.fog, LOOK.ground, LOOK.stone, LOOK.ambient], sky: null, skyFixed: null, cloud: null,
    water: { deep: LOOK.fog, shallow: LOOK.ground, foam: LOOK.stone }, layers: HOME_LAYERS.slice(), cliff: 'cliff', grade: null,
    music: 'nook', ambience: {},
  };
}
PALETTES.home_interior = homeInterior();

/** the furniture's footprints (m; js/props-interior-home.js draws the pieces to them): size [w, h, d]; solid: the box Pip
 *  and the camera meet (hx, hz, h; z: its centre along the piece's own z), none for a rug; lamp: W.lamps' fields
 *  for its light (its heights over the floor and its strength against a lamp's) */
export const FURNITURE = {
  home_bed: { size: [1.2, 1.0, 2.2], solid: { hx: 0.6, hz: 1.1, h: 0.62 } },
  home_table: { size: [1.2, 0.62, 0.8], solid: { hx: 0.6, hz: 0.4, h: 0.62 } },
  home_chair: { size: [0.5, 0.86, 0.5], solid: { hx: 0.24, hz: 0.24, h: 0.6 } },
  home_shelf: { size: [2.0, 1.6, 0.4], solid: { hx: 1.0, hz: 0.2, h: 1.6 } },
  home_rug: { size: [2, 0.03, 3], solid: null },
  home_fireplace: { size: [1.6, 1.4, 0.6], solid: { hx: 0.8, hz: 0.3, h: 1.4, z: 0.3 }, lamp: { light: 0.8, halo: 0.5, power: 0.5 } },
  home_armchair: { size: [0.95, 1.0, 0.85], solid: { hx: 0.47, hz: 0.42, h: 0.7 } },
};
/** a home's ceiling (m): its rooms' `ceil`, drawn (js/props-interior-home.js home_ceiling) and the camera's stop */
export const HOME_CEIL = 3;
const CLEAR = 0.3;   // clearAt() keeps this far (m) out of a solid piece: a hair under Pip's body (0.32), so a spot he stood on is clear

export class InteriorWorld extends DungeonWorld {
  static DATA = INTERIOR_DATA;
  constructor(R, o = {}) {
    super(R, o);
    this.furniture = [];
    for (const r of this.regions) r.ambient = this.data.ambience || 'nook';
  }
  places() {
    super.places();
    const c = this.dungeon;
    // the ways out are doors (their records, too: js/portals.js), shut behind Pip: solid from the middle of the tile out
    for (const p of this.portals) p.door = true;
    for (const q of this.colliders) if (q.kind === 'dexit') q.body = true;
    (this.data.furniture || []).forEach((f, i) => {
      const def = FURNITURE[f.piece], [col, row] = f.at, [ox, oz] = f.off || [0, 0];
      if (!def) throw new Error(`${c.id}: unknown furniture ${f.piece}`);
      let x = col * TILE + 9 - this.half, z = row * TILE + 9 - this.half, rot = ((f.rot || 0) * Math.PI) / 180;
      if (f.wall) {   // hung on (or built into) a wall tile: its back on the wall's inner face, looking into the room
        const w = wallFace(c, this.tileAt(x, z));
        if (!w) throw new Error(`${c.id}: ${f.piece} at (${f.at}) is on no wall beside a room`);
        x = w.x; z = w.z; rot = Math.atan2(w.dx, w.dz);
      }
      x += ox; z += oz;
      const y = c.tiles.y[this.tileAt(x + Math.sin(rot) * 0.1, z + Math.cos(rot) * 0.1)], it = { id: `furn:${i}`, piece: f.piece, x, y, z, rot };
      this.furniture.push(it);
      const s = def.solid;
      if (s) {
        const k = s.z || 0, r = Math.hypot(s.hx, s.hz);
        this.colliders.push({ kind: 'dprop', id: it.id, shape: 'obb', x: x + Math.sin(rot) * k, z: z + Math.cos(rot) * k, hx: s.hx, hz: s.hz, rot, r,
          y0: y - 0.1, y1: y + s.h, camTop: y + s.h, rEye: r, fixed: true });
      }
      if (def.lamp) this.lamps.push({ id: it.id, x, y, z, rot: Math.atan2(-Math.cos(rot), Math.sin(rot)), ...def.lamp });
    });
    this.solids = this.colliders.filter((q) => q.kind === 'dprop');
  }
  /** a house is one floor to walk on, and the solver knows no furniture: what Pip reaches is the walking search's (a
   *  piece that shuts something off shows in `unreachable`; nothing is carved) */
  reachability() {
    const R = this.bfs(this.buildWalk());   // (bfs sets W.reach)
    this.unreachable = this.reachTargets().filter((t) => !this.isReached(R, t.x, t.z, t.adj));
  }
  /** a floor of boards: Pip's steps and the dust under them */
  surfaceAt() { return 'wood'; }
  dustColor() { return 0xd8b088; }
  /** is (x, z) clear of the solid furniture by Pip's body: a spot to put him down on (js/realms/place.js standable), never
   *  a gate on his steps: that would stop him short of a piece's corners, with no edge to slide along */
  clearAt(x, z) { return !this.solids.some((q) => shapeDist(q, x, z) < CLEAR); }
}

RECIPES.interior = InteriorWorld;
for (const [id, data] of Object.entries(INTERIOR_DATA)) DUNGEON_IDS.set(id, mapSize(data));
