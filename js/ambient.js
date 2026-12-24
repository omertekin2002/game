// Region ambient particles + pedestal seed sparkles (Game mixin; WP8, art §4.5 / §8). Spawn volumes are view-relative:
// a disc of TUNE.atmo.ambR around the camera + its horizontal look × ambAhead, heights relative to the EYE (falling
// leaves / snow drift through eye height) or to the ground under the point (butterflies, fireflies), and nothing spawns
// within ambClear of the eye. The old top-down gull shadow sprites are gone (atmo.js flies real gulls).
import { REGION, SEED_ORDER, SEEDS } from './data.js';
import { SHAPE, particleOpt } from './fx.js';
import { rand, pick } from './util.js';
import { atmo as TA } from './tune.js';

const SH = (k, d) => (SHAPE && SHAPE[k] !== undefined ? SHAPE[k] : d);   // WP7 may rename the atlas shapes
const P = { x: 0, y: 0, z: 0, g: 0 };
const LEAF_C = [0x7ccf55, 0xa6d94f, 0xe3b24f, 0x5fae46, 0xd98a3a], BFLY_C = [0xffb3d1, 0xfff08a, 0xb8e0ff, 0xffffff, 0xffc890], FLY_C = [0xe8ff8a, 0xfff4a0, 0xb8ff9a];
/** where the bloom's petals fall after the ending, realm → the index of its region: home's village, and the first (only) region of Cloudbell
 *  Gardens, as shipped. On no other land: which region comes first there says nothing (S-083) */
const BLOOM = { home: REGION.VILLAGE, cloudbell: 0 };
export const petalsFall = (realm, reg) => Object.hasOwn(BLOOM, realm) && BLOOM[realm] === reg;
// the spawns fill fx.js's shared option record (particleOpt: every field reset) in the order the old literals listed
// them (the same rand() sequence); tag counts are O(1) (fx.js per-tag counters)

export const AmbientMixin = {
  /** a random point of the view volume: xz in the disc, y = base + [lo, hi] where base is the eye (rel 'eye') or the
   *  ground under the point (rel 'ground'); null when it lands too close to the eye */
  ambPoint(lo, hi, rel = 'eye') {
    const c = this.camera.position, v = this.view, W = this.world;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const r = TA.ambR * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
    P.x = c.x + fx * TA.ambAhead + Math.cos(a) * r;
    P.z = c.z + fz * TA.ambAhead + Math.sin(a) * r;
    P.g = W.hAt(P.x, P.z);
    P.y = (rel === 'ground' ? P.g : c.y) + rand(lo, hi);
    if (P.y < P.g + 0.15) P.y = P.g + 0.15;
    const dx = P.x - c.x, dy = P.y - c.y, dz = P.z - c.z;
    return dx * dx + dy * dy + dz * dz < TA.ambClear * TA.ambClear ? null : P;
  },
  updateAmbient(dt) {
    const fx = this.fx, reg = this.curRegion, night = this.sky.night;
    const RS = this.world.regions || [], id = RS[reg] ? RS[reg].ambient : null;   // S-027: the world's region table
    if (this.world.palette && this.world.palette.interior) return;   // S-054: no fireflies at night nor bloom petals under a roof
    const N_ = fx.norm, A = fx.add;
    let p;
    if (id === 'leaves' && N_.count('amb') < 40 && Math.random() < dt * 9 && (p = this.ambPoint(1, 7))) {
      const o = particleOpt();
      o.x = p.x; o.y = p.y; o.z = p.z; o.vx = rand(-0.3, 0.6); o.vy = rand(-1.1, -0.6); o.vz = rand(-0.2, 0.4); o.life = 8; o.size = rand(0.16, 0.24);
      o.color = pick(LEAF_C); o.shape = SH('LEAF', 2); o.vr = rand(-3, 3); o.sway = 1.2; o.tag = 'amb'; o.fadeIn = 0.6; o.floor = p.g + 0.03;
      N_.spawn(o);
    }
    // woods: dust motes drifting in the light shafts (daytime)
    if (id === 'leaves' && night < 0.3 && A.count('mote') < 14 && Math.random() < dt * 4) {
      const S = this.atmoShafts && this.atmoShafts.visible ? this.atmoShafts.userData.spots : null, c = this.camera.position;
      const s = S && S[(Math.random() * S.length) | 0];
      // spot: ground point, width, beam axis + length (atmo.js); motes drift in the lit lower part of the beam
      const u = s ? rand(0.08, 0.5) * (s[7] || 4) : 0;
      const dx = s ? s[0] - c.x : 0, dz = s ? s[2] - c.z : 0;
      if (s && dx * dx + dz * dz < 35 * 35) {
        const o = particleOpt();
        o.x = s[0] + (s[4] || 0) * u + rand(-0.4, 0.4); o.y = s[1] + (s[5] ?? 1) * u; o.z = s[2] + (s[6] || 0) * u + rand(-0.4, 0.4); o.life = rand(3, 5); o.size = rand(0.03, 0.06);
        o.color = 0xfff4d0; o.shape = SH('SOFT', 0); o.wander = 0.25; o.alpha = 0.7; o.tag = 'mote'; o.fadeIn = 1;
        A.spawn(o);
      }
    }
    if (id === 'snow' && N_.count('amb') < 120 && Math.random() < dt * 40 && (p = this.ambPoint(-1, 9))) {
      const o = particleOpt();
      o.x = p.x; o.y = p.y; o.z = p.z; o.vx = rand(-0.8, -0.2); o.vy = rand(-1.6, -0.9); o.life = 7; o.size = rand(0.06, 0.13);
      o.color = 0xffffff; o.shape = SH('DOT', 3); o.sway = 0.5; o.tag = 'amb'; o.fadeIn = 0.5; o.floor = p.g + 0.02;
      N_.spawn(o);
    }
    // peaks, first person: a small breath puff below the view every ~3.2 s (art §4.5)
    if (id === 'snow' && !this.view.bodyOut && this.playing) {
      this.breathT = (this.breathT ?? 1.5) - dt;
      if (this.breathT <= 0) {
        this.breathT = rand(2.8, 3.6);
        const c = this.camera.position, v = this.view, pl = this.player, fx_ = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        const o = particleOpt();
        o.x = c.x + fx_ * 0.8; o.y = c.y - 0.3; o.z = c.z + fz * 0.8; o.vx = pl.vel.x + fx_ * 0.4; o.vy = 0.12; o.vz = pl.vel.y + fz * 0.4; o.life = 1.0; o.size = 0.12; o.size1 = 0.34;
        o.color = 0xffffff; o.alpha = 0.35; o.shape = SH('SOFT', 0); o.drag = 1.5; o.tag = 'breath'; o.fadeIn = 0.12;
        N_.spawn(o);
      }
    }
    if (id === 'butterflies') {
      if (N_.count('bfly') < 7 && Math.random() < dt * 1.2 && (p = this.ambPoint(0.6, 2, 'ground'))) {
        const o = particleOpt();
        o.x = p.x; o.y = p.y; o.z = p.z; o.life = rand(8, 12); o.size = 0.26; o.color = pick(BFLY_C); o.shape = SH('LEAF', 2); o.wander = 3; o.flutter = 16; o.tag = 'bfly'; o.fadeIn = 0.8;
        N_.spawn(o);
      }
      if (N_.count('amb') < 30 && Math.random() < dt * 3 && (p = this.ambPoint(-0.3, 3))) {
        const o = particleOpt();
        o.x = p.x; o.y = p.y; o.z = p.z; o.vx = rand(0.1, 0.5); o.vy = rand(0.0, 0.2); o.life = rand(6, 9); o.size = rand(0.05, 0.09);
        o.color = 0xfff3c4; o.shape = SH('DOT', 3); o.sway = 0.4; o.wander = 0.4; o.tag = 'amb'; o.fadeIn = 0.8; o.alpha = 0.8;
        N_.spawn(o);
      }
    }
    if (id === 'fluff' && N_.count('amb') < 25 && Math.random() < dt * 3 && (p = this.ambPoint(-0.5, 4))) {
      const o = particleOpt();
      o.x = p.x; o.y = p.y; o.z = p.z; o.vx = rand(0.2, 0.7); o.vy = rand(0.05, 0.3); o.life = rand(6, 9); o.size = rand(0.08, 0.13);
      o.color = 0xffffff; o.shape = SH('DOT', 3); o.sway = 0.4; o.wander = 0.4; o.tag = 'amb'; o.fadeIn = 0.8; o.alpha = 0.85;
      N_.spawn(o);
    }
    if (id === 'sea' && A.count('amb') < 30 && Math.random() < dt * 14 && (p = this.ambPoint(0, 0, 'ground')) && p.g < -0.25) {
      const o = particleOpt();
      o.x = p.x; o.y = 0.12; o.z = p.z; o.life = rand(0.5, 1.0); o.size = rand(0.2, 0.4); o.size1 = 0.02; o.color = 0xffffff; o.shape = SH('STAR', 1); o.tag = 'amb'; o.fadeIn = 0.2;
      A.spawn(o);
    }
    // nights: fireflies everywhere but where it snows (home's peaks; S-083: by what drifts there, not by the region's index), which get a faint snow sparkle on the ground instead
    if (night > 0.35 && id !== 'snow' && A.count('fly') < 26 && Math.random() < dt * 5 * night && (p = this.ambPoint(0.4, 1.8, 'ground'))) {
      const o = particleOpt();
      o.x = p.x; o.y = p.y; o.z = p.z; o.life = rand(4, 7); o.size = rand(0.16, 0.26); o.color = pick(FLY_C); o.shape = SH('SOFT', 0); o.wander = 1.2; o.flutter = 3; o.tag = 'fly'; o.fadeIn = 1;
      A.spawn(o);
    }
    if (night > 0.35 && id === 'snow' && A.count('glint') < 20 && Math.random() < dt * 8 * night && (p = this.ambPoint(0.03, 0.06, 'ground'))) {
      const o = particleOpt();
      o.x = p.x; o.y = p.y; o.z = p.z; o.life = rand(0.5, 1.1); o.size = rand(0.06, 0.12); o.size1 = 0.01; o.color = 0xdfeaff; o.shape = SH('STAR', 1); o.tag = 'glint'; o.fadeIn = 0.2;
      A.spawn(o);
    }
    if (this.S.ending && petalsFall(this.world.realm || 'home', reg) && N_.count('amb') < 40 && Math.random() < dt * 4 && (p = this.ambPoint(3, 5))) fx.petals(p.x, p.y, p.z, 1, 4);
    // pedestal seed sparkles (none in a realm without the altar)
    for (let i = 0; i < this.pedSeeds.length; i++) if (this.pedSeeds[i].visible && Math.random() < dt * 3) { const q = this.pedSeeds[i].position; fx.sparkle(q.x, q.y, q.z, SEEDS[SEED_ORDER[i]].glow, 1, 0.3); }
  },
};
