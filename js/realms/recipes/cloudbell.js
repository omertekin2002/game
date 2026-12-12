// Five hanging gardens. The height field supplies normal movement, bridge
// rails, line-of-sight and map queries. The floating undersides and the
// cloud sea are drawn separately, with the same centres and rim radii.
import { RealmWorld, RECIPES } from '../world-realm.js';
import { BELLS, DOCK, HARP, HOME, ISLANDS, pavingDistance } from '../../cloudbell/gardens.js';
import { smoothstep, TAU } from '../../util.js';

export class CloudbellWorld extends RealmWorld {
  static REGIONS = [{ id: 'cloudbell', name: 'Cloudbell Gardens', sub: 'A song for the sky whale', music: 'cloudbell', ambient: 'fluff', enemies: [], max: 0 }];

  // The grass pass reserves a 1.4 m half-width along the paths.
  pathDAt(x, z) { return Math.max(0, pavingDistance(x, z) + 1.17); }
  surfaceAt(x, z) {
    if (this.bridgeAt(x, z) !== null) return 'wood';
    return pavingDistance(x, z) <= 0 ? 'stone' : 'grass';
  }

  terrain() {
    const { n, half, H } = this;
    H.fill(-8);
    for (const { x, z, r, y } of ISLANDS) {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const d = Math.hypot(i - half - x, j - half - z);
        if (d < r + 1.5) H[j * n + i] = y - (y + 8) * smoothstep(r + 0.2, r + 1.5, d);
      }
    }
  }

  places() {
    this.spawns = { quay: { x: 0, z: DOCK.z + 0.75, facing: Math.PI, pitch: 0.19 } };
    this.spawn = this.spawns.quay;
    this.portals.push({ id: 'cloudbell:home', ...HOME, r: 1.4, facing: Math.PI, to: { realm: 'home', spawn: 'tree' },
      how: 'use', verb: 'Fly', name: DOCK.name, back: 'quay', needs: null, locked: null, bundle: 'home' });
    const solid = (x, z, r, h) => this.addProp('garden', x, z, { rot: 0, collider: { r, h } });
    solid(HOME.x, HOME.z, 0.84, 3);
    solid(0, 0, 1.49, 3.7);
    this.addInteract('harp', 0, 0, { name: HARP.name, r: 2.8, h: 2.65 });
    for (const b of BELLS) {
      solid(b.x, b.z, 1.04, 2.6);
      this.addInteract('gardenbell', b.x, b.z, { name: b.name, bell: b, r: 2.55, h: 2.75 });
    }
    for (const I of [DOCK, ...BELLS]) {
      const d = Math.hypot(I.x, I.z), dx = I.x / d, dz = I.z / d;
      const a = HARP.r - 2.35, b = d - I.r + 2.35;
      const br = this.addBridge(dx * a, dz * a, dx * b, dz * b, HARP.y + 0.045, I.y + 0.045, 3.9, I.id);
      // Each end overlaps its terrace. Lift the arch enough for the last
      // planks to clear the taller rim, including the climb up to Iris.
      br.arch = Math.max(0.72, Math.abs(br.h1 - br.h0) * 0.35);
    }
    // Columns of the observatory. Wide openings on the four cardinal paths.
    for (const I of ISLANDS) {
      const bearing = Math.atan2(-I.x, -I.z);
      for (const sign of [-1, 1]) {
        const a = bearing + sign * 1.98;
        if (I !== HARP) solid(I.x + Math.sin(a) * (I.r - 2), I.z + Math.cos(a) * (I.r - 2), 0.73, 6);
      }
      if (I === HARP) for (let j = 0; j < 4; j++) {
        const a = (j + 0.5) * TAU / 4;
        solid(5.85 * Math.sin(a), 5.85 * Math.cos(a), 0.91, 8);
      }
      const R = this.rng;
      for (let i = 0; i < (I === HARP ? 350 : 128); i++) {
        const a = R.range(0, TAU), r = R.range(I.r - 4.2, I.r - 0.7);
        const x = I.x + Math.sin(a) * r, z = I.z + Math.cos(a) * r;
        if (pavingDistance(x, z) < 0.38 || this.solidNear(x, z, 0.1)) continue;
        this.addDeco(i % 4 === 0 ? 'grass' : 'flowers', x, z, { s: R.range(0.8, 1.52) });
      }
    }
  }
}
RECIPES.cloudbell = CloudbellWorld;
