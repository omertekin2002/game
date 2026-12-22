// The light sources module (S-042; creatures.md#archetype-table `ghost`, charter.md#dark-places): game.lightSources, a
// list of { id, x, z, r, on }, and game.litAt(x, z), true inside any source that is on. Ghosts ask litAt (js/ai/ghost.js:
// hittable and opaque only in light; a mimic's eyes glint in it). Sources belong to the world they were added in:
// each world (game.world) keeps its own list, so a world swap shows the new world's sources (none for a fresh build)
// and a return to a resident world finds its own again; nothing is cleared, so the order modules run onWorld in
// does not matter (a source added in any module's onWorld lands in the new world's list).
//   game.addLightSource({ id?, x, z, r, on? }) → the source (an id given twice replaces the first);
//   game.removeLightSource(id) → true when one went
// Who adds sources: dungeon `t` torches and lit `l` lanterns, r 4 m (S-057, js/dungeon-mod.js); the Glowbud Lantern, r 6 m
// round Pip while raised (S-057, js/tools/lantern.js); the Sunglass beam for 2 s (S-160); moon-lanterns, r 5 m (S-218); and the test light
// G.debug.light(x, z, r = 6) → the source (toggle its `on`; G.debug.light.clear() drops the debug ones).

/** inside any source of list that is on (the edge counts) */
export function litAt(list, x, z) {
  for (const s of list) if (s.on !== false && (x - s.x) ** 2 + (z - s.z) ** 2 <= s.r * s.r) return true;
  return false;
}

const NOWORLD = {};   // the key before any world is built (and in unit tests)

export default {
  name: 'lights',
  attach(game) {
    let n = 0;
    const byWorld = new WeakMap();
    /** the current world's list (made on first use) */
    const list = () => {
      const W = game.world || NOWORLD;
      let L = byWorld.get(W);
      if (!L) byWorld.set(W, (L = []));
      return L;
    };
    Object.defineProperty(game, 'lightSources', { get: list, configurable: true, enumerable: true });
    game.litAt = (x, z) => litAt(list(), x, z);
    game.addLightSource = (src) => {
      if (!src || !Number.isFinite(src.x) || !Number.isFinite(src.z) || !(src.r > 0)) return null;
      const L = list(), s = { id: src.id ?? 'light:' + ++n, x: src.x, z: src.z, r: src.r, on: src.on !== false };
      const i = L.findIndex((q) => q.id === s.id);
      if (i >= 0) L[i] = s; else L.push(s);
      return s;
    };
    game.removeLightSource = (id) => {
      const L = list(), i = L.findIndex((q) => q.id === id);
      if (i < 0) return false;
      L.splice(i, 1);
      return true;
    };
    if (!game.registerDebug) return;
    const light = (x, z, r = 6) => {
      const p = game.player && game.player.pos;
      return game.addLightSource({ id: 'debug:' + ++n, x: x ?? (p ? p.x : 0), z: z ?? (p ? p.z : 0), r });
    };
    light.clear = () => {
      const L = list();
      for (let i = L.length - 1; i >= 0; i--) if (String(L[i].id).startsWith('debug:')) L.splice(i, 1);
      return true;
    };
    light.list = () => list().map((s) => ({ ...s }));
    game.registerDebug('light', light);
  },
};
