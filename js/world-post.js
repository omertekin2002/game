// Post-pass solids (docs/roadmap/bible/atlas-home.md #passes rule 7, S-004). A post-pass (world.js placeReasons, …)
// never adds to the generator's lists, so the prints, W.walk and W.reach are the same with or without it. Items that
// must block Pip declare `solid: { r, h? }` in their own record instead; attachPost(W) turns them into colliders after
// generateWorld returns (main.js). Tests and the prints never call it.
export const POST_LISTS = ['reasons', 'thorns', 'courses'];
/** the collider kind (world-collide.js COLLIDER_H) of a post-pass item kind; anything else is a 'post' (the scarf rock) */
const POST_KIND = { thornvine: 'thornvine', sled: 'sledpost', sledboard: 'sledpost' };

/** append a circle collider for every post-pass item with `solid`. An item with `solid.h` gets that height above the
 *  highest ground under its circle (a ring on a slope is as tall on its uphill side), else its kind's height. A gate
 *  that opens sets the collider's `active` to false (combat.js thornvine), a course's is active once its activity is
 *  open (js/sled/sled.js). Returns the colliders added. Calling it twice
 *  adds nothing more */
export function attachPost(W) {
  const added = [];
  if (W._postAttached) return added;
  W._postAttached = true;
  for (const key of POST_LISTS) {
    for (const it of W[key] || []) {
      if (!it.solid || !(it.solid.r > 0) || it.x == null) continue;
      const c = { kind: POST_KIND[it.kind] || 'post', x: it.x, z: it.z, r: it.solid.r, post: it.id };
      if (it.solid.h > 0) {
        let lo = W.ground(it.x, it.z), hi = lo;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2, g = W.ground(it.x + Math.sin(a) * it.solid.r, it.z + Math.cos(a) * it.solid.r);
          lo = Math.min(lo, g); hi = Math.max(hi, g);
        }
        c.y0 = lo; c.y1 = hi + it.solid.h;
      }
      added.push(W.addDynamicCollider(c));
    }
  }
  return added;
}
