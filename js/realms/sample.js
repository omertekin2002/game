// What a land is made of, small enough to cross from the world worker in no time (S-087b): one row of every kind of thing its World holds, and how many of it there are.
// js/land-ahead.js gives it to the land's own builders (Scenery, the modules) while Pip is still at the jetty, so that every model they make once a session and every
// program they compile is there when he sails. Nothing is listed by hand: a land's new prop is in its sample by being in its World. No Three.js here.

const flat = (o) => { const out = {}; for (const k in o) if (o[k] === null || (typeof o[k] !== 'object' && typeof o[k] !== 'function')) out[k] = o[k]; return out; };
/** the first row of each kind `of` tells apart, its plain fields only */
const each = (list, of) => { const out = new Map(); for (const o of list || []) { const k = of(o); if (k != null && !out.has(k)) out.set(k, flat(o)); } return [...out.values()]; };

/** World W → its sample: { sample: true, realm, size, half, types: [{ type, s (the largest scale), n }], and W's own lists, a row a kind } */
export function sampleOf(W) {
  const types = new Map();
  for (const p of [...W.props.filter((q) => !q.removed), ...W.deco]) { const t = types.get(p.type); if (t) { t.n++; t.s = Math.max(t.s, p.s || 1); } else types.set(p.type, { type: p.type, s: p.s || 1, n: 1 }); }
  const L = W.lampStrings;
  return {
    sample: true, realm: W.realm, size: W.size, half: W.half, types: [...types.values()],
    waystones: each(W.waystones, () => 1), beacons: each(W.beacons, (b) => b.kind), storyMarks: each(W.storyMarks, (b) => (b.kind === 'lamp' && !b.post ? 1 : null)),
    ruins: each(W.ruins, (b) => b.prop ?? b.kind), curios: each(W.curios, (c) => [c.prop ?? '', c.look ?? ''].join()), rootGates: each(W.rootGates, () => 1),
    portals: each(W.portals, (p) => p.piece ?? null), gates: each(W.gates, (g) => g.type).map((g) => ({ ...g, ...((q) => (q ? { pole: flat(q.pole) } : null))(W.gates.find((o) => o.type === g.type && o.pole)) })),
    rocks: each(W.rocks, (r) => r.kind + ' ' + r.tone), acorns: each(W.acorns, (a) => a.bed ?? ''), chests: each(W.chests, (c) => c.look ?? c.kind), secrets: each(W.secrets, (s) => s.id),
    air: each(W.air, (a) => a.kind), rockRoofs: each(W.rockRoofs, () => 1), lampStrings: L && L.lamps.length ? { lamps: [flat(L.lamps[0])], cords: [], poles: [], windows: [] } : null,
    fan: W.fan ? flat(W.fan) : null, towerGlass: W.towerGlass ? flat(W.towerGlass) : null, vaultDoor: W.vaultDoor ? flat(W.vaultDoor) : null,
    berth: W.berth ? flat(W.berth) : null, bazaar: W.bazaar ? flat(W.bazaar) : null,
  };
}
