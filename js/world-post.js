// Post-pass solids (docs/roadmap/bible/atlas-home.md #passes rule 7, S-004). A post-pass (world.js placeReasons, …)
// never adds to the generator's lists, so the prints, W.walk and W.reach are the same with or without it. Items that
// must block Pip declare `solid: { r, h? }`, or a box `solid: { hx, hz, h }` (S-082a), or several of them in their own frame
// `solid: { parts: [{ x?, z?, … }] }` (S-082b), in their own record instead;
// attachPost(W) turns them into colliders after the world is generated (main.js, the world worker, RealmManager.swap: any
// realm, S-082a). Tests and the prints never call it.
// Nell's Jetty (W.jetty, S-068b) also has post-decks, `deck: { ax, az, bx, bz, w, h0, h1, rails? }`, and its parts come and go with the story: each has a `when` (a js/cond.js condition).
// They wait in W.post = [{ when, decks: [a W.bridges record], solids: [collider] }], one group a condition; syncPost puts a group's decks on W.bridges and switches its solids on while
// its condition holds. So what reads W.bridges (feet, cameras, the map) sees a deck only while it is there. No condition is read here: the world worker loads this file.
export const POST_LISTS = ['reasons', 'thorns', 'courses', 'vistas', 'hootsBoard', 'waystones', 'beacons', 'ruins', 'curios', 'rootGates', 'portals', 'gates', 'chests', 'rocks', 'acorns', 'storyMarks', 'berth', 'bazaar'];   // (the Board and the boat's berth are one record each, not a list)
/** the collider kind (world-collide.js COLLIDER_H) of a list, or of a post-pass item kind; anything else is a 'post' (the scarf rock) */
const LIST_KIND = { vistas: 'easel', hootsBoard: 'noticeboard', waystones: 'bench', beacons: 'beacon', ruins: 'ruin', curios: 'ruin', rootGates: 'ruin', portals: 'ruin', gates: 'ruin', chests: 'chest', rocks: 'ruin', acorns: 'ruin', storyMarks: 'ruin', berth: 'jetty', bazaar: 'jetty' };
const POST_KIND = { thornvine: 'thornvine', sled: 'sledpost', sledboard: 'sledpost' };

/** the solids of a post-pass item, in the world: circles { x, z, r } and boxes { shape: 'obb', x, z, hx, hz, rot, r }, each with
 *  the row of its `solid` it comes from (`s`). An item turns by its `facing` (or `rot`); a part `off` the item is offset with it */
export function solidShapesOf(it) {
  const S = it.solid, out = [];
  if (!S || it.x == null) return out;
  const rot = it.facing ?? it.rot ?? 0, cs = Math.cos(rot), sn = Math.sin(rot);
  for (const s of S.parts || [S]) {
    if (!(s.r > 0 || s.hx > 0)) continue;
    const px = S.parts ? s.x || 0 : 0, pz = S.parts ? s.z || 0 : 0;
    const c = { x: it.x + px * cs + pz * sn, z: it.z - px * sn + pz * cs, r: s.r, s };
    if (s.hx > 0) Object.assign(c, { shape: 'obb', hx: s.hx, hz: s.hz, rot, r: Math.hypot(s.hx, s.hz) });
    out.push(c);
  }
  return out;
}

/** which of W.deco nobody sees: (d) => is it on the village's paving, or under a piece of the Lamplighter kit that stands on the ground?
 *  Scenery draws none of them, and combat.js buildCuttables leaves them out too: no sword cuts, and no gem comes from, what is not there */
export function decoCovered(W) {
  const stones = ['waystones', 'beacons', 'ruins', 'curios', 'rootGates', 'portals', 'gates', 'chests', 'rocks', 'acorns', 'storyMarks'].flatMap((k) => (W[k] || []).flatMap(solidShapesOf)).filter((c) => !c.s.over).map((c) => ({ x: c.x, z: c.z, r: c.r + 0.12 }));
  return (d) => !!W.village?.paved(d.x, d.z, 0.12) || stones.some((q) => (d.x - q.x) ** 2 + (d.z - q.z) ** 2 < q.r * q.r);
}

/** append a collider for every post-pass item with `solid`: a circle, or a box turned by the item's `facing` (or `rot`). An
 *  item with `solid.h` gets that height above the highest ground under its edge (a ring on a slope is as tall on its uphill
 *  side), a box above its own y, where its model stands; without h its kind's height. A part with `over` starts that high above
 *  the item's y and is walked under (a ceiling); one that is a `cover` goes when the piece is opened (js/kit-mod.js); a `level` one stops
 *  only who is at its own height. A gate
 *  that opens sets the collider's `active` to false (combat.js thornvine), a course's is active once its activity is
 *  open (js/sled/sled.js). Returns the colliders added. Calling it twice
 *  adds nothing more */
export function attachPost(W) {
  const added = [];
  if (W._postAttached) return added;
  W._postAttached = true;
  for (const key of POST_LISTS) for (const it of [].concat(W[key] || [])) for (const { s, ...c } of solidShapesOf(it)) {
    Object.assign(c, { kind: LIST_KIND[key] || POST_KIND[it.kind] || 'post', post: it.id });
    if (s.body === false) c.body = false;
    if (s.cover) c.cover = true;   // (module kit takes it away and puts it back with what it stands for)
    if (s.over > 0) Object.assign(c, { over: true, bare: false, part: { y0: s.over }, y0: it.y + s.over, y1: it.y + s.h });   // (bare: grass grows under it, js/perf/grass.js; part: buildWalk leaves it open)
    else if (s.level) Object.assign(c, { level: true, y0: it.y - 0.6, y1: it.y + s.h });   // (set in a cliff: nothing to whoever is up on it)
    else if (s.h > 0) {
      let lo = W.ground(c.x, c.z), hi = lo;
      const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        let dx = Math.sin(a) * c.r, dz = Math.cos(a) * c.r;
        if (c.shape) { const u = Math.max(-c.hx, Math.min(c.hx, dx * 2)), v = Math.max(-c.hz, Math.min(c.hz, dz * 2)); dx = u * cs + v * sn; dz = v * cs - u * sn; }
        const g = W.ground(c.x + dx, c.z + dz);
        lo = Math.min(lo, g); hi = Math.max(hi, g);
      }
      c.y0 = lo; c.y1 = (c.shape && it.y != null ? it.y : hi) + s.h;
    }
    added.push(W.addDynamicCollider(c));
    if (s.over > 0) c.camTop = -1e9;   // (nothing to the third-person camera: under a low arch it would have no room at all, and the arch dithers where it hides Pip)
  }
  W.post = [];
  if (W.jetty) attachParts(W, W.jetty.items.concat(W.jetty.boat), added);
  return added;
}

/** the parts of a post-pass that come and go (see the header) into W.post, all of them off. A deck stands on what `rails` it has as a bridge does; a solid is a circle (r) or a box turned
 *  by the part's `rot` (hx, hz), from the sand or the sea bed under it to `h` m over its own y, or over the deck above it for a piling */
function attachParts(W, parts, added) {
  const top = Math.max(...parts.filter((p) => p.deck).map((p) => p.deck.h1));
  for (const p of parts) {
    const key = JSON.stringify(p.when), g = W.post.find((q) => JSON.stringify(q.when) === key) || W.post[W.post.push({ when: p.when, decks: [], solids: [] }) - 1];
    const solid = (c) => { W.addDynamicCollider(c).active = false; g.solids.push(c); added.push(c); };
    if (p.deck) {
      const { ax, az, bx, bz, w, h0, h1, rails } = p.deck, dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      const b = { ax, az, bx, bz, dx: dx / len, dz: dz / len, len, w, h0, h1, arch: 0, id: p.id };
      const R = W.railShapes(b);   // (this also gives the deck the box phys.js stops him at from below)
      if (rails) R.forEach(solid);
      g.decks.push(b);
    }
    if (p.solid) {
      const { r, hx, hz, h } = p.solid, lo = Math.min(W.hAt(p.x, p.z), p.y ?? 0), y1 = (p.kind === 'pile' ? top : p.y ?? Math.max(0, lo)) + h;
      solid({ kind: 'jetty', post: p.id, x: p.x, z: p.z, y0: lo - 0.1, y1, ...(hx > 0 ? { shape: 'obb', hx, hz, rot: p.rot || 0, r: Math.hypot(hx, hz) } : { r }) });
    }
  }
}

/** the parts that come and go: there while `holds(when)` → did a deck come or go? Asked at every step (a rehash of the colliders switches them all on) */
export function syncPost(W, holds) {
  let moved = false;
  for (const g of W.post || []) {
    const on = holds(g.when);
    for (const c of g.solids) c.active = on;
    for (const b of g.decks) {
      const i = W.bridges.indexOf(b);
      if (i >= 0 === on) continue;
      if (on) W.bridges.push(b); else W.bridges.splice(i, 1);
      moved = true;
    }
  }
  return moved;
}
