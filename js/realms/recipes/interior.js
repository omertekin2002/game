// The interior recipe (S-054; docs/roadmap/bible/atlas-home.md#interiors, systems.md#realm-kinds): a small house inside,
// one to three rooms, built by the dungeon recipe from a tile map with `kind: 'interior'` (js/realms/dungeon-compile.js:
// the home letters `w` `u` `O`; no enemies). Pure: no Three.js, DOM or storage, so `bun test` builds it
// (tests/interior-realm.test.js). js/dungeon-mod.js draws it with the kit and js/props-interior-home.js's furniture.
// What it adds to a DungeonWorld:
//  - W.furniture: data.furniture placed ({ id, piece, x, y, z, rot }, the piece's +z turned to (sin rot, cos rot)), and
//    a body and camera box for each solid piece (kind 'dprop'; 'dhang': the cameras' only, a sconce's). walkable() is the
//    compiled floor, as in a dungeon: Pip's steps meet the boxes and slide along them (js/phys.js); clearAt() keeps the
//    spots he is put down on out of them.
//  - A fireplace is a lamp (W.lamps; `light`, `halo`, `power`: js/sky.js, js/game.js) and the way out a closed door: its leaf
//    stands over the outer half of the X tile, solid.
//  - S-056a: more arrival spawns (data.arrivals), Use records on furniture (`use`: W.interact), and a stair `^` with `to`
//    (js/realms/dungeon-compile.js): a `use` portal on its tile (id `<id>:<its portal>`), offered from beside it. Its well
//    is a hole in the floor (W.holes: js/dungeon-mod.js cuts the floor mesh there).
//  - S-075b: a stair `^` to the house's other room (`pair`, both with `facing` and `piece`): a box of its own round the piece
//    (STAIRS), W.holes under one that goes down; the walking search goes through it. A furniture row's `use` may be a list,
//    each at its own place on the piece (`at`: [x, y] m). A solid `O` with `lamp` is a lamp record, its halo round it (`haloOut: 0`).
//  - W.palette home_interior, the `nook` track and bed; the clock runs (the REALMS entry has no `tod`).
import { RECIPES, REGISTRY } from '../world-realm.js';
import { DungeonWorld, INTERIOR, mapSize, wallFace } from './dungeon.js';
import { TILE, stairFoot } from '../dungeon-compile.js';
import { shapeDist } from '../../world-collide.js';
import { DUNGEON_IDS } from '../../content/registry.js';
import { HOME_LAYERS, PALETTES, hexOf } from '../palettes.js';
import SANDBOX_COTTAGE from '../interiors/sandbox_cottage.js';
import NOOK from '../interiors/nook.js';
import LIGHTHOUSE from '../interiors/lighthouse.js';
import { BOTTLE_SHELF } from '../../content/lighthouse.js';

/** interior data by id (REALMS[id].data names one) */
export const INTERIOR_DATA = { sandbox_cottage: SANDBOX_COTTAGE, nook: NOOK, lighthouse: LIGHTHOUSE };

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
/** Pip's Nook's own pieces (S-056a; atlas-home.md#pips-nook, ART BRIEF `nook_kit`): the same fields. The wall pieces hang
 *  with their back at z = 0, their height the top of the piece as it hangs. cam: the box (y: from, to) only the cameras meet,
 *  of a piece that stands far enough out of its wall to fill a third-person view */
export const NOOK_FURNITURE = {
  nook_bed: { size: [1.2, 1.12, 2.2], solid: { hx: 0.6, hz: 1.1, h: 0.62 } },
  nook_cabinet: { size: [2.0, 2.4, 0.42], solid: { hx: 1.0, hz: 0.21, h: 2.4, z: 0.21 } },
  nook_desk: { size: [2.0, 0.95, 0.9], solid: { hx: 1.0, hz: 0.45, h: 0.72 } },
  nook_hook: { size: [0.3, 1.9, 0.24], solid: null },
  nook_rail: { size: [1.3, 1.25, 0.2], solid: null },
  nook_hatstand: { size: [0.56, 1.6, 0.56], solid: { hx: 0.16, hz: 0.16, h: 1.6 } },
  nook_frame: { size: [0.8, 1.9, 0.08], solid: null },
  nook_shelf: { size: [2.0, 1.72, 0.38], solid: { hx: 0.96, hz: 0.17, h: 1.7, z: 0.17 } },   // a keepsake shelf (S-056b)
  nook_sconce: { size: [0.34, 2.1, 0.44], solid: null, cam: { hx: 0.17, hz: 0.22, y: [1.35, 1.95], z: 0.22 }, lamp: { light: 1.7, halo: 1.78, power: 0.8 } },
};
/** Pinch's Lighthouse's own pieces (S-075b; atlas-home.md#lighthouse, ART BRIEF `lighthouse_inside`; js/props-interior-lighthouse.js),
 *  and its portholes hung as furniture */
export const LIGHTHOUSE_FURNITURE = {
  lh_hammock: { size: [1, 1.5, 2.75], solid: { hx: 0.5, hz: 1.3, h: 0.8 } },
  lh_ship: { size: [1.1, 1.6, 0.42], solid: { hx: 0.52, hz: 0.2, h: 1.5, z: 0.2 } },
  lh_lantern: { size: [0.4, 2.15, 0.6], solid: null, cam: { hx: 0.18, hz: 0.28, y: [1.35, 2.05], z: 0.3 }, lamp: { light: 1.75, halo: 1.7, power: 0.9 } },
  lh_rope: { size: [0.8, 0.42, 0.8], solid: { hx: 0.36, hz: 0.36, h: 0.4 } },
  lh_corner: { size: [2.95, 3, 1.5], solid: { hx: 1.42, hz: 0.7, h: 3, z: 0.7 } },   // (its origin the room's corner, its face across it)
  lh_shelf: { size: [2.5, 1.85, 0.36], solid: { hx: BOTTLE_SHELF.w / 2, hz: BOTTLE_SHELF.d / 2, h: BOTTLE_SHELF.h, z: BOTTLE_SHELF.d / 2 } },
  lh_porthole: { size: [1.35, 2.2, 0.25], solid: null },   // (one more than the map's `w`: dressing)
};
/** a house's own stairs, by piece: the box Pip meets round them (half its side; h: its top, camTop: where the camera passes over),
 *  tall: where Use aims at (js/targeting.js), well: it goes down through the floor */
export const STAIRS = {
  lh_stair: { half: 0.98, h: 3, camTop: 3, tall: [0.4, 1.8, 0.8] },
  lh_well: { half: 1, h: 1.6, camTop: 1, tall: [0, 0.6, 0.8], well: true },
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
      const def = FURNITURE[f.piece] || NOOK_FURNITURE[f.piece] || LIGHTHOUSE_FURNITURE[f.piece], [col, row] = f.at, [ox, oz] = f.off || [0, 0];
      if (!def) throw new Error(`${c.id}: unknown furniture ${f.piece}`);
      let x = col * TILE + 9 - this.half, z = row * TILE + 9 - this.half, rot = ((f.rot || 0) * Math.PI) / 180;
      if (f.wall) {   // hung on (or built into) a wall tile: its back on the wall's inner face, looking into the room
        const w = wallFace(c, this.tileAt(x, z), f.room);
        if (!w) throw new Error(`${c.id}: ${f.piece} at (${f.at}) is on no wall beside a room`);
        x = w.x; z = w.z; rot = Math.atan2(w.dx, w.dz);
      }
      x += ox; z += oz;
      const y = c.tiles.y[this.tileAt(x + Math.sin(rot) * 0.1, z + Math.cos(rot) * 0.1)], it = { id: `furn:${i}`, piece: f.piece, x, y, z, rot };
      if (f.land) it.land = f.land;   // a keepsake shelf (S-056b): whose
      this.furniture.push(it);
      const s = def.solid;
      if (s) {
        const k = s.z || 0, r = Math.hypot(s.hx, s.hz);
        this.colliders.push({ kind: 'dprop', id: it.id, shape: 'obb', x: x + Math.sin(rot) * k, z: z + Math.cos(rot) * k, hx: s.hx, hz: s.hz, rot, r,
          y0: y - 0.1, y1: y + s.h, camTop: y + s.h, rEye: r, fixed: true });
      }
      if (def.cam) {   // (over: a first-person hop beside it stops the eye under it, not the body)
        const k = def.cam, r = Math.hypot(k.hx, k.hz);
        this.colliders.push({ kind: 'dhang', id: it.id, shape: 'obb', x: x + Math.sin(rot) * k.z, z: z + Math.cos(rot) * k.z, hx: k.hx, hz: k.hz, rot, r,
          y0: y + k.y[0], y1: y + k.y[1], camTop: y + k.y[1], rEye: r, over: true, body: false, fixed: true });
      }
      if (def.lamp) this.lamps.push({ id: it.id, x, y, z, rot: Math.atan2(-Math.cos(rot), Math.sin(rot)), ...def.lamp });
      if (f.use) {   // [E] Use: a line (js/interact.js); a wall piece from its front
        const k = f.wall && s ? (s.z || 0) + s.hz : 0;
        for (const u of [].concat(f.use)) {   // (a list, S-075b: each `at` its [x, y] on the piece)
          const [ux, uy] = u.at || [0, 0];
          this.addInteract(u.kind, x + Math.sin(rot) * k + Math.cos(rot) * ux, z + Math.cos(rot) * k - Math.sin(rot) * ux,
            { y: y + uy, r: 1.4, h: u.at ? 0.6 : def.size[1] + 0.2, say: u.say, ...(u.name ? { name: u.name } : {}), ...(u.tall ? { tall: u.tall } : {}), ...(u.n ? { n: u.n } : {}), ...(f.land ? { land: f.land } : {}) });
        }
      }
    });
    // more places to arrive at than `@`: { <spawn id>: { at: [col, row], facing } }
    for (const [id, a] of Object.entries(this.data.arrivals || {})) {
      this.spawns[id] = { x: a.at[0] * TILE + 9 - this.half, z: a.at[1] * TILE + 9 - this.half, facing: a.facing };
    }
    // the stairs to other realms: Pip uses one from beside its well. An unbuilt or hidden realm leaves it unoffered, and
    // js/dungeon-mod.js keeps the lid on
    this.holes = [];
    for (const e of Object.values(c.ents)) {
      if (e.kind !== 'stair') continue;
      const R = Object.hasOwn(REGISTRY.realms, e.to.realm) ? REGISTRY.realms[e.to.realm] : null;
      this.portals.push({ id: `${c.id}:${e.portal || e.id}`, x: e.x, y: e.y, z: e.z, r: 1.4, facing: e.facing ?? 0, how: 'use', verb: 'Enter', name: e.name || (R ? R.name : e.to.realm),
        to: { ...e.to }, back: e.back ?? 'entry', needs: e.needs ?? null, locked: null, bundle: e.to.realm, debug: !!this.R.debug, ent: e.id, aim: 0.35 });
      this.holes.push({ x: e.x, z: e.z });
    }
    // the stairs to the house's other room (js/dungeon-mod.js takes Pip up and down them), and a lamp that stands on its own tile
    for (const e of Object.values(c.ents)) {
      if (e.kind === 'warp') {
        const q = STAIRS[e.piece];
        if (!q || e.facing == null) throw new Error(`${c.id}: ${e.id} needs a facing and a piece of STAIRS`);
        if (stairFoot(c, e) === e.t) throw new Error(`${c.id}: ${e.id} opens onto no floor`);
        this.colliders.push({ kind: 'dprop', id: e.id, shape: 'obb', x: e.x, z: e.z, hx: q.half, hz: q.half, rot: 0, r: q.half * Math.SQRT2,
          y0: e.y - 0.1, y1: e.y + q.h, camTop: e.y + q.camTop, rEye: q.half * Math.SQRT2, fixed: true });
        if (q.well) this.holes.push({ x: e.x, z: e.z });
      } else if (e.kind === 'solid' && e.lamp) this.lamps.push({ id: e.id, x: e.x, y: e.y, z: e.z, rot: Math.PI / 2, haloOut: 0, ...e.lamp });   // (its light a step north of it, its halo round it)
    }
    this.solids = this.colliders.filter((q) => q.kind === 'dprop');
  }
  /** a house is one floor to walk on, and the solver knows no furniture: what Pip reaches is the walking search's (a
   *  piece that shuts something off shows in `unreachable`; nothing is carved) */
  reachability() {
    const c = this.dungeon, walk = this.buildWalk(), from = this.spawn, R = this.bfs(walk), foot = (id) => { const t = stairFoot(c, c.ents[id]); return { x: (t % c.tiles.w) * TILE + 1 - this.half, z: Math.floor(t / c.tiles.w) * TILE + 1 - this.half }; };
    for (let more = true; more;) {   // (up and down its own stairs, too)
      more = false;
      for (const w of c.warps) {
        const a = foot(w.id), b = foot(w.pair);
        if (!this.isReached(R, a.x, a.z) || this.isReached(R, b.x, b.z)) continue;
        this.spawn = b; more = true;
        this.bfs(walk).forEach((v, k) => { if (v) R[k] = 1; });
      }
    }
    this.spawn = from; this.reach = R;   // (bfs sets both)
    this.unreachable = this.reachTargets().filter((t) => !this.isReached(R, t.x, t.z, t.adj));
  }
  /** a floor of boards: Pip's steps and the dust under them */
  surfaceAt() { return 'wood'; }
  dustColor() { return 0xd8b088; }
  /** is (x, z) clear of the solid furniture by Pip's body: a spot to put him down on (js/realms/dress.js standable), never
   *  a gate on his steps: that would stop him short of a piece's corners, with no edge to slide along */
  clearAt(x, z) { return !this.solids.some((q) => shapeDist(q, x, z) < CLEAR); }
}

RECIPES.interior = InteriorWorld;
for (const [id, data] of Object.entries(INTERIOR_DATA)) DUNGEON_IDS.set(id, mapSize(data));
