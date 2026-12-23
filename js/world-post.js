// Post-pass solids (docs/roadmap/bible/atlas-home.md #passes rule 7, S-004). A post-pass (world.js placeReasons, …)
// never adds to the generator's lists, so the prints, W.walk and W.reach are the same with or without it. Items that
// must block Pip declare `solid: { r, h? }`, or a box `solid: { hx, hz, h }` (S-082a), in their own record instead;
// attachPost(W) turns them into colliders after the world is generated (main.js, the world worker, RealmManager.swap: any
// realm, S-082a). Tests and the prints never call it.
export const POST_LISTS = ['reasons', 'thorns', 'courses', 'waystones', 'beacons'];
/** the collider kind (world-collide.js COLLIDER_H) of a list, or of a post-pass item kind; anything else is a 'post' (the scarf rock) */
const LIST_KIND = { waystones: 'bench', beacons: 'beacon' };
const POST_KIND = { thornvine: 'thornvine', sled: 'sledpost', sledboard: 'sledpost' };

/** append a collider for every post-pass item with `solid`: a circle, or a box turned by the item's `facing` (or `rot`). An
 *  item with `solid.h` gets that height above the highest ground under its edge (a ring on a slope is as tall on its uphill
 *  side), a box above its own y, where its model stands; without h its kind's height. A gate
 *  that opens sets the collider's `active` to false (combat.js thornvine), a course's is active once its activity is
 *  open (js/sled/sled.js). Returns the colliders added. Calling it twice
 *  adds nothing more */
export function attachPost(W) {
  const added = [];
  if (W._postAttached) return added;
  W._postAttached = true;
  for (const key of POST_LISTS) {
    for (const it of W[key] || []) {
      const s = it.solid;
      if (!s || !(s.r > 0 || s.hx > 0) || it.x == null) continue;
      const c = { kind: LIST_KIND[key] || POST_KIND[it.kind] || 'post', x: it.x, z: it.z, r: s.r, post: it.id };
      if (s.hx > 0) Object.assign(c, { shape: 'obb', hx: s.hx, hz: s.hz, rot: it.facing ?? it.rot ?? 0, r: Math.hypot(s.hx, s.hz) });
      if (s.h > 0) {
        let lo = W.ground(it.x, it.z), hi = lo;
        const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          let dx = Math.sin(a) * c.r, dz = Math.cos(a) * c.r;
          if (c.shape) { const u = Math.max(-c.hx, Math.min(c.hx, dx * 2)), v = Math.max(-c.hz, Math.min(c.hz, dz * 2)); dx = u * cs + v * sn; dz = v * cs - u * sn; }
          const g = W.ground(it.x + dx, it.z + dz);
          lo = Math.min(lo, g); hi = Math.max(hi, g);
        }
        c.y0 = lo; c.y1 = (c.shape && it.y != null ? it.y : hi) + s.h;
      }
      added.push(W.addDynamicCollider(c));
    }
  }
  return added;
}
