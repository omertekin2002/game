// The sandbox realm's recipe (S-018): a 96 m debug island every realm-engine test after S-018 uses. Hidden; never
// offered to players. Everything is drawn from W.rng (new RNG(seed × 7 + 3)) and W.noise (makeNoise(seed)) in a fixed
// order, so its prints are frozen in tests/fixtures/realm-prints/sandbox.json.
import { RealmWorld, RECIPES } from '../world-realm.js';
import { lerp, smoothstep, TAU } from '../../util.js';

export const SANDBOX = {
  land: 1.2, bumps: 0.15, bumpScale: 12, shore: 30, shelf: 44, floor: -2.0,
  rocks: { n: 12, r: 20, jitter: 0.07, s: [0.9, 1.2] },
  sign: { x: 0, z: 6, lines: ['Sandbox: a debug realm.', 'Nothing to see here. Probably.'] },
  // the way home (S-026; it replaces S-021's debug interactable): a walk-in portal 2 m in front of the sign. A portal
  // record adds no prop, collider or interactable, so the frozen print is unchanged
  portal: { id: 'sandbox:home', x: 0, z: 8, r: 1.2, facing: 0, to: { realm: 'home', spawn: 'tree' }, how: 'walk', verb: 'Enter', name: 'Home', back: 'centre' },
  grass: { n: 300, r: 28, s: [0.8, 1.5] },      // scales: the home scatter's grass and flower ranges
  flowers: { n: 40, r: 24, s: [0.7, 1.15] },
};

export class SandboxWorld extends RealmWorld {
  /** the sandbox's region table (S-027): one region, everywhere (fillRegions' default) */
  static REGIONS = [{ id: 'sandbox', name: 'Sandbox', sub: 'Debug only', music: 'sandbox', ambient: 'fluff', enemies: [], max: 0 }];

  /** an island disc: 1.2 m ± 0.15 m of noise inside r 30, a smooth shelf down to −2 m between r 30 and 44 */
  terrain() {
    const { n, half, H, noise } = this, C = SANDBOX;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i - half, z = j - half, r = Math.hypot(x, z);
      const land = C.land + C.bumps * noise.noise2(x / C.bumpScale, z / C.bumpScale);
      H[j * n + i] = lerp(land, C.floor, smoothstep(C.shore, C.shelf, r));
    }
  }

  places() {
    const R = this.rng, C = SANDBOX;
    this.spawns = {
      centre: { x: 0, z: 0, facing: Math.PI, name: 'centre stone' },
      north: { x: 0, z: -24, facing: 0, name: 'north stone' },
      east: { x: 24, z: 0, facing: -Math.PI / 2, name: 'east stone' },
    };
    this.spawn = this.spawns.centre;
    this.portals.push({ ...C.portal, to: { ...C.portal.to }, needs: null, locked: null, bundle: 'home' });
    // a ring of rocks, one every 30°
    for (let k = 0; k < C.rocks.n; k++) {
      const a = (k / C.rocks.n) * TAU + R.range(-C.rocks.jitter, C.rocks.jitter), s = R.range(C.rocks.s[0], C.rocks.s[1]);
      this.addProp('rock', Math.sin(a) * C.rocks.r, Math.cos(a) * C.rocks.r, { s });
    }
    // the sign faces south (+Z)
    this.addSign(C.sign.x, C.sign.z, C.sign.lines, C.sign.x, C.sign.z + 1);
    // decoration, uniform over a disc
    for (const type of ['grass', 'flowers']) {
      const D = C[type];
      for (let k = 0; k < D.n; k++) {
        const a = R.range(0, TAU), d = D.r * Math.sqrt(R.next());
        this.addDeco(type, Math.sin(a) * d, Math.cos(a) * d, { s: R.range(D.s[0], D.s[1]) });
      }
    }
  }
}

RECIPES.sandbox = SandboxWorld;
