// Sprout Village after generation. All coordinates belong to the home plaza.
// Keep the generator, its random streams and quest placement independent of
// the market. A rebuilt or returning world reuses its plan and its colliders.
const { sin, cos, hypot, atan2 } = Math;
const toward = (x, z) => atan2(-x, -z);
/** the market carts' first pitches: [kind, x, z, yaw]. A post-pass keeps STALL_ROOM m of them clear, or a cart moves (world.js placeVistas) */
export const STALLS = [['produce', -13.42, -4.15, 0.9], ['flowers', 13.98, -6.62, -0.85]];
export const STALL_ROOM = 2.5;
const dims = {
  produce: [1.66, 0.74, 2.62], flowers: [1.41, 0.68, 2.56],
  bench: [1.22, 0.42, 1.02], box: [1.2, 0.43, 0.46], plot: [1.52, 0.84, 0.52],
  orchard: [0.39, 0, 2.32],
};

// A tree can grow just beyond a cottage gate. Pick a smooth line of slabs
// around it while staying close to a gentle arc. Each course can move
// 28 cm either way from the last, enough to weave between two shrubs.
function gardenWalk(W, h) {
  const fx = sin(h.rot), fz = cos(h.rot);
  const shop = h === W.shop;
  const from = shop ? 3.33 : h.type === 'house_a' ? 3.28 : 2.92;
  const len = hypot(h.x, h.z) - W.plaza.r + 1.3 - from, n = Math.ceil(len / 0.58);
  const near = W.nearColliders(h.x, h.z, from + len + 3, []);
  let row = [{ offset: 0, cost: 0 }];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, d = from + len * t;
    const mid = (shop ? -0.71 : 0) * (1 - t) + 0.24 * sin(t * Math.PI);
    const w = shop ? 2.65 : 1.57 + t * 0.42, next = [], limit = Math.min(12, 2 + 2 * i);
    for (let k = -limit; k <= limit; k++) {
      const off = mid + k * 0.14;
      const x = h.x + fx * d + fz * off, z = h.z + fz * d - fx * off;
      let cost = Infinity, prev;
      for (const p of row) {
        const change = k - p.offset;
        if (Math.abs(change) > 2) continue;
        const score = p.cost + 0.012 * change * change;
        if (score < cost) { cost = score; prev = p; }
      }
      cost += 0.002 * k * k;
      for (const c of near) {
        if (c.body === false) continue;
        const distance = W.colliderDist(c, x, z);
        const margin = c.kind === 'house' || c.kind === 'counter' ? 0.36 : w / 2;
        cost += Math.max(0, margin - distance) ** 2 + 100 * Math.max(0, 0.4 - distance);
      }
      next.push({ x, z, w, cost, offset: k, prev });
    }
    row = next;
  }
  const steps = [];
  let p = row.reduce((a, b) => a.cost < b.cost ? a : b);
  for (; p.prev; p = p.prev) {
    const { x, z, w } = p;
    steps.push({ x, z, w, y: W.ground(x, z), rot: h.rot, d: len / n });
  }
  return steps.reverse();
}

export function villagePlan(W) {
  if (!W.plaza || W.realm !== 'home') return null;
  if (W.village) return W.village;
  const props = [], steps = [], stalls = [];
  const keep = [...W.interact, ...W.chests, ...Object.values(W.npcSpots), ...W.lanterns,
    ...W.shells, ...W.secrets, ...W.reasons, ...W.thorns].filter(p => Math.abs(p.x) < 32 && Math.abs(p.z) < 32);

  // Short garden walks. A taper and a half-step stagger leave grass in
  // the joints. The inside ends overlap the ragged edge of the cobbles.
  for (const h of [...W.houses, W.shop]) steps.push(...gardenWalk(W, h));
  // Occasionally two bushes grow closer than Pip's width. Trim just the
  // overhanging shrubs, keeping their positions, cut targets and regrowth.
  // Shrinking a circle leaves it inside its existing spatial hash cells.
  for (const c of W.colliders) {
    if (c.kind !== 'bush' || !c.prop || hypot(c.x, c.z) > 28) continue;
    let r = c.r;
    for (const p of steps) r = Math.min(r, hypot(c.x - p.x, c.z - p.z) - 0.48);
    if (r >= c.r) continue;
    const scale = Math.max(0.45, r / c.r);
    c.prop.s *= scale; c.prop.r *= scale;
    c.r *= scale; c.ps = c.prop.s;
    W.bakeCollider(c, true);
  }
  function paved(x, z, pad = 0) {
    const d = x * x + z * z;
    if (d < (W.plaza.r - 1) ** 2) return true;
    if (d > 26 ** 2) return false;
    for (const p of steps) {
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz > 4) continue;
      if (Math.abs(dx * cos(p.rot) - dz * sin(p.rot)) < p.w * 0.5 + pad &&
          Math.abs(dx * sin(p.rot) + dz * cos(p.rot)) < p.d * 0.53 + pad) return true;
    }
    return false;
  }

  const near = [];
  function place(kind, x, z, rot = toward(x, z), variant = 0, s = 1) {
    const [width, depth, height] = dims[kind], hx = width * s, hz = depth * s, r = hypot(hx, hz);
    const y = W.ground(x, z);
    if (y < 0.78 || W.slopeAt(x, z) > 0.28 || W.pathDAt(x, z) < r + 1.69) return;
    const tree = kind === 'orchard';
    const margin = tree ? 1.16 : 0.61;
    W.nearColliders(x, z, r + margin, near);
    if (near.some(c => W.colliderDist(c, x, z) < r + margin)) return;
    if (keep.some(p => hypot(x - p.x, z - p.z) < r + 1.67)) return;
    if (steps.some(p => hypot(p.x - x, p.z - z) < r + p.w * 0.43)) return;
    for (const u of [-hx, hx]) for (const v of [-hz, hz]) {
      const a = x + cos(rot) * u + sin(rot) * v, b = z - sin(rot) * u + cos(rot) * v;
      if (Math.abs(W.ground(a, b) - y) > 0.18) return;
    }
    const c = { kind: 'village', x, z, rot, r, rEye: r + 0.1, fixed: true, shape: tree ? 'circle' : 'obb',
      hx, hz, y0: y - 0.12, y1: y + height * s, camTop: y + (kind === 'bench' ? 0.65 : height) * s };
    W.addDynamicCollider(c);
    const prop = { kind, x, z, rot, y, s, variant, c };
    props.push(prop);
    return prop;
  }
  // Keep a view down the house paths. A walk that has to skirt a tree
  // can reach a cart's pitch, so try a little nearer the square as well.
  function stall(kind, x, z, rot) {
    for (const inset of [0, 0.76, 1.53, 2.26]) {
      for (const offset of [0, 0.072, -0.072, 0.144, -0.144]) {
        const a = atan2(x, z) + offset, r = hypot(x, z) - inset;
        const p = place(kind, sin(a) * r, cos(a) * r, rot + offset);
        if (p) { stalls.push(p); return; }
      }
    }
  }
  for (const pitch of STALLS) stall(...pitch);

  // Pink plum blossom, orange fruit and little gold-green pears. Let
  // buildings, the four exits and the parade lanterns have first pick.
  for (const [x, z, v, s] of [
    [-17.72, -5.67, 0, 1.08], [17.82, -8.67, 1, 0.94], [-6.45, -17.68, 2, 1.04],
    [7.63, -17.51, 0, 0.96], [18.45, 7.46, 0, 1.13], [-18.29, 6.42, 1, 0.98],
    [-10.85, 15.08, 0, 0.83], [9.03, 17.75, 2, 1.07], [-4.94, 16.47, 1, 0.8],
    [-21.94, -11.7, 2, 0.88], [21.25, 12.7, 1, 0.87], [21.3, -15, 0, 1.12],
  ]) place('orchard', x, z, x * 1.21 + z, v, s);

  for (const [x, z] of [[-5.52, -14], [6.34, -13.4], [-14.82, 6.36], [6.31, 14.52], [14.97, 6.36]]) place('bench', x, z);
  for (const [x, z, v] of [
    [-11.6, -7.7, 0], [12.8, -10.36, 1], [-14.75, -0.68, 1], [13.78, -3.06, 0],
    [-4.86, 13.55, 2], [3.74, 12.86, 1], [-11.65, 11.01, 0], [10.03, 10.81, 2],
    [-8.58, -15.67, 2], [3.02, -16.29, 1], [16.92, 4.85, 0], [-17.85, 8.44, 2],
  ]) place('box', x, z, toward(x, z), v);
  for (const [x, z, v, rot] of [
    [-9.38, -18.82, 0, 0.85], [-11.26, -20.7, 1, 0.85], [-20.87, -7.3, 2, 0.16],
    [18.11, -11.25, 0, -0.75], [20.07, -13.41, 2, -0.75], [7.21, -20.75, 1, 0.1],
    [-21.99, 7.71, 0, -0.93], [18.66, 10.18, 2, -0.86], [6.22, 17.07, 1, -0.29],
  ]) place('plot', x, z, rot, v);
  W.village = { props, steps, paved, stalls };
  return W.village;
}
