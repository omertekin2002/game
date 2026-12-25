// Crosshair interaction target, lock-on and aim friction (Game mixin) + the WP4 module (`wp4-targeting`).
//
// Interaction (feel §9.1–9.2, arch WP4). Every interactable has an aim point and radius (TUNE.combat.aimPts): NPC face,
// sign board, door centre, chest lid, pedestal top, well rim. A candidate is valid when Pip is within its range + 0.6 m
// (XZ, to the aim point), the angle between the look ray and the aim point is ≤ clamp(atan(R/d) + 6°, 8°, 25°) (touch
// × 1.6), nothing blocks the ray (terrain, colliders other than its own), and (signs, chests) it is faced from the front.
// FP casts from the eye, TP from the camera through the crosshair; TP falls back to the nearest thing just in front of
// Pip's body. The smallest angle wins, with hysteresis (the current target holds +4° / +0.3 m, is dropped 150 ms after it
// fails while the look is still within keepGrace of it, and a rival must beat it by 3°). Chalk marks on a door with a portal
// (the lighthouse's) and that portal are one thing to aim at: the half nearer the crosshair answers. The result carries
// prompt data for the HUD: { verb, name, label, kind, key }.
// Attack never interacts (interact.js).
//
// Lock-on (contract C1). Inputs: lockOn (Q / MMB / R3) toggles; lockHold (RMB / LT) locks while held. settings.lockMode
// 'hold' makes Q / R3 hold-to-lock too. A candidate is an emerged, living enemy ≤ lockRange from Pip inside ±lockCone of
// the crosshair ray (FP from the eye, TP from the camera) with terrain LOS from the eye (TP: else the nearest ≤ lockNear,
// anywhere when WP1 frames TP locks, else within ±lockFreeDeg of the camera), or the fight boss anywhere in its arena;
// score = angle° + 1.5·m (the boss gets a bonus, so one press always picks it in a fight). Lifetime: breaks beyond
// lockBreak (never the fight boss), after lockLosT without LOS, in FP after the look stays > lockOffDeg off it for
// lockOffT (TP without WP1's framing: > lockFreeDeg), on the button, on the hold release, on dizzy / session / title /
// fight end; a dead target hands over to the nearest within 8 m and ±60° of the look. Pressing lock again while another
// candidate sits clearly nearer the crosshair switches to it. TP with WP1's framing (view.feel.lockOn, setting
// lockTurnsCamera): a quick mouse flick (≥ 45 counts in 0.12 s) or a horizontal stick flick switches toward that side.
// Auto-lock of the boss when the fight starts per settings.autoLockBosses (auto = pad / touch). view.lockOn(target)
// stores view.lockTarget and tells WP1's view.feel.lockOn; EV.LOCK { target, prev } on every change. In TP the intent hook
// turns Pip's body to the target (it.bodyYaw: movement strafes) and aims swings at it (it.faceYaw / it.facePitch). The
// lock target also gets the strongest swing magnetism (combat.js). Touch auto-face (feel §8.7): see touchAutoFace.
import * as THREE from 'three';
import { ERRANDS, progress, errands, secrets, reasonFor } from './data.js';
import { NPC } from './npcs.js';
import { Boss } from './bosses.js';
import { EV } from './events.js';
import { combat as TC, view as TV, move as TM } from './tune.js';
import { STEP } from './clock.js';
import { clamp, angDiff, yawOf, dir3 } from './util.js';
import { hudFields } from './combat.js';
import { MOUSE_K } from './view/view.js';
import { thornCut, GATES } from './gates.js';
import { t as text, has as hasText, txt } from './text/index.js';
import { portalState, doorPortal, doorSeen } from './portals.js';
import { plaqueOf } from './shelves.js';
import { pick as pickDialogue } from './dialogue.js';
import { has as hasAbility } from './abilities.js';
import { inView, vista } from './vistas.js';
import { SKETCH } from './content/vistas.js';
import { has as hasFound } from './content/collect.js';

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const VERB = { sign: 'Read', mooring: 'Read', door: 'Knock', chest: 'Open', well: 'Peek', shell: 'Pick up', guardian: 'Wake', pouch: 'Open', lock: 'Unlock', bigdoor: 'Unlock', shutdoor: 'Look', kindle: 'Kindle', bench: 'Sit', bottle: 'Open', log: 'Read', look: 'Look', shelfbottle: 'Read', scorch: 'Look' };
const NAME = { sign: 'Sign', mooring: 'Mooring post', door: 'Door', chest: 'Chest', pedestal: 'Starseed Pedestal', well: 'Well', shell: 'Rainbow shell', pouch: 'Gem pouch', lock: 'Door', bigdoor: 'Big door', lever: 'Lever', bed: 'Bed', shutdoor: 'Door', bench: 'Bench' };
/** S-052 (js/dungeon-mod.js): a dungeon's locked door and boss door say Unlock with the key in Pip's pocket, else Look
 *  ('Look · Locked door', 'Look · Big door') */
const LOCKS = { lock: ['Door', 'Locked door'], bigdoor: ['Big door', 'Big door'] };
/** S-077: a look that meets the well's middle lower than this (m) goes down into it */
const WELL_LOOK = 0.2;
const LETTER_LISTS = ['bottles', 'logs'];
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Vector3(), _ce = new THREE.Vector3(), _se = new THREE.Vector3(), _hb = {}, _probe = {};
/** signs are read (from the viewer's side), chests opened, Lamp Logs read and easels looked at (from Pip's side) from the front hemisphere only: a chest's
 *  lid hinges at its back, so opened from behind it swings up into the FP eye and hides the reward. A record may say where its front is
 *  (`front`, a bearing; from Pip's side and the viewer's both): a Hollow door's hood is blank bark on its other sides (S-073).
 *  A door that stands free (a portal's `piece`, the Lamplighters' Hollow door) is entered by its face, from Pip's side: its back is blank stone (S-082b) */
function frontOk(c, x, z) {
  const r = c.o.front != null ? c.o.front : c.kind === 'sign' ? (c.o.prop ? c.o.prop.rot || 0 : c.o.rot ?? null) : c.kind === 'hootsboard' ? c.o.rot : c.kind === 'chest' ? c.o.chest.rot : c.kind === 'log' || c.kind === 'vista' ? c.o.rot : c.kind === 'curio' && c.o.prop === 'sign' ? c.o.rot : c.kind === 'portal' && c.o.piece ? c.o.facing ?? null : null;
  if (r == null) return true;
  return (x - c.px) * Math.sin(r) + (z - c.pz) * Math.cos(r) >= 0;
}
const isBoss = (o) => o instanceof Boss;
/** are candidates a and b the chalk tally (W.reasons) and the use portal of the door it is on? */
const marksOnDoor = (a, b) => (a.kind === 'reason' ? a.o.kind === 'tally' && b.kind === 'portal' : b.kind === 'reason' && b.o.kind === 'tally' && a.kind === 'portal') && Math.abs(a.px - b.px) < 0.5 && Math.abs(a.pz - b.pz) < 0.5;
// aimCheck's result (read at once by findTarget) and losClear's hoisted probe filter: no object / closure per candidate
const _ac = { ang: 0, dist: 0 };
let _lcX = 0, _lcZ = 0, _lcLow = 0;
const losIgnore = (q) => { const dx = q.x - _lcX, dz = q.z - _lcZ; return Math.sqrt(dx * dx + dz * dz) < q.r + 0.15 || (q.y1 != null && q.y1 < _lcLow); };
/** the targeting scratch that may hold world refs (portals, colliders): dropped on a world change (game.rebuildWorldState) */
export function clearTargetScratch() { _probe.ignore = null; }
/** candidate record i of out's pool (reused frame to frame by a caller that passes the same list), set to these fields */
function cand(out, o, kind, px, py, pz, R, range, x, y, z, h) {
  const pool = out._pool || (out._pool = []);
  let c = pool[out.length];
  if (!c) pool[out.length] = c = { o: null, kind: '', px: 0, py: 0, pz: 0, R: 0, range: 0, x: 0, y: 0, z: 0, h: 0, ang: 0, dist: 0 };
  c.o = o; c.kind = kind; c.px = px; c.py = py; c.pz = pz; c.R = R; c.range = range; c.x = x; c.y = y; c.z = z; c.h = h;
  c.ang = 0; c.dist = 0;
  out.push(c);
  return c;
}
/** copy a candidate's fields onto the held target (no Object.assign / spread per frame) */
function copyCand(t, c) {
  t.o = c.o; t.kind = c.kind; t.px = c.px; t.py = c.py; t.pz = c.pz; t.R = c.R; t.range = c.range;
  t.x = c.x; t.y = c.y; t.z = c.z; t.h = c.h; t.ang = c.ang; t.dist = c.dist;
  return t;
}

export const TargetingMixin = {
  /** every interactable near Pip as { o, kind, px, py, pz (aim point), R, range, x, y, z, h (prompt anchor) }. The records
   *  come from a pool kept on `out`: a caller that passes the same list again gets them reused (valid until then) */
  interactables(out = []) {
    out.length = 0;
    if (out._pool) for (const c of out._pool) c.o = null;   // no stale refs held past this call's rebuild
    const pl = this.player, S = this.S, A = TC.aimPts;
    for (const n of this.npcs) {
      if (Math.abs(n.pos.x - pl.pos.x) > 5 || Math.abs(n.pos.z - pl.pos.z) > 5) continue;
      const h = n.height || 1.2;
      if (n.tiny) {   // S-077: a frog of 12 cm is found by a look anywhere over him (as something tall is, below)
        cand(out, n, 'npc', n.pos.x, n.pos.y + this.lookOver(n.pos.x, n.pos.y, n.pos.z, -0.3, 1), n.pos.z, 0.4, TC.npcRange, n.pos.x, n.pos.y, n.pos.z, h + 0.3);
        continue;
      }
      cand(out, n, 'npc', n.pos.x, n.pos.y + A.npc[0] * h, n.pos.z, A.npc[1], TC.npcRange, n.pos.x, n.pos.y, n.pos.z, h + 0.3);
    }
    const bell = this.skyride?.bell;
    if (S?.introDone && !this.fight && pl.grounded && !pl.frozen && !this.toolHeld && this.market) {
      for (const s of this.market.stalls) {
        if (Math.abs(pl.pos.x - s.x) > 4 || Math.abs(pl.pos.z - s.z) > 4) continue;
        cand(out, s, 'market', s.x, s.y + 1.41, s.z, 0.94, 2.32, s.x, s.y, s.z, 2.12);
      }
    }
    if (bell && S?.introDone && !this.fight && !pl.frozen && pl.grounded && Math.abs(pl.pos.x - bell.x) < 4 && Math.abs(pl.pos.z - bell.z) < 4) {
      cand(out, bell, 'skybell', bell.x, bell.y + 1.26, bell.z, 0.75, 2.3, bell.x, bell.y, bell.z, 2.4);
    }
    // Nell's note on the old mooring post (S-068b, js/jetty-mod.js)
    if (this.jetty) for (const s of this.jetty.spots) {
      if (Math.abs(s.x - pl.pos.x) > 5 || Math.abs(s.z - pl.pos.z) > 5) continue;
      cand(out, s, 'mooring', s.x, s.y + s.h, s.z, 0.4, 1.6, s.x, s.y, s.z, s.h + 0.5);
    }
    // the sled run's start and finish posts and the Sledding Times board (S-158a; none before the ending or mid-run)
    if (this.sled && !this.fight && pl.grounded) for (const s of this.sled.spots) {
      if (Math.abs(s.x - pl.pos.x) > 5 || Math.abs(s.z - pl.pos.z) > 5) continue;
      cand(out, s, 'sled', s.x, s.y + s.h, s.z, s.R, 1.7, s.x, s.y, s.z, s.h + 0.35);
    }
    // Hoot's vistas (S-076, js/vistas-mod.js): by a post with the look on its view, Sketch (the look is the test, so there is no
    // aim point: aimCheck), or before its card with the look on the easel itself, aimed at as a sign is; but not while a sketch is being drawn or shown. His Board in the plaza: Read
    if (S && this.vistas && !this.vistas.card) {
      for (const o of this.world.vistas || []) {
        if (!vista(o.id) || Math.abs(o.y - pl.pos.y) > TC.reachY || Math.abs(o.x - pl.pos.x) > 5 || Math.abs(o.z - pl.pos.z) > 5) continue;
        if (inView(o, pl.pos.x, pl.pos.z, this.view.yaw, this.view.pitch)) cand(out, o, 'vista', o.to[0], o.to[1], o.to[2], 0, SKETCH.near, o.x, o.y, o.z, 1.6);
        else { const a = A.vista; cand(out, o, 'vista', o.x, o.y + a[0], o.z, a[1], TC.vistaRange, o.x, o.y, o.z, 1.6); }
      }
      const b = this.world.hootsBoard;
      if (b && Math.abs(b.x - pl.pos.x) < 5 && Math.abs(b.z - pl.pos.z) < 5) { const a = A.hootsboard; cand(out, b, 'hootsboard', b.x, b.y + a[0], b.z, a[1], TC.boardRange, b.x, b.y, b.z, 2.5); }
    }
    // use portals (S-026, W.portals how 'use'; how 'sail', S-068b): offered while open or locked (js/portals.js portalState). One standing on
    // an interactable (the well, a door) takes its place, aim and reach; while hidden, that interactable is as shipped.
    // A house door's (S-054, DOOR_PORTALS) also waits until the door has said its line (flag seen:door:<n>)
    const ports = this._ports || (this._ports = []);
    ports.length = 0;
    if (S) {
      let ctx = null;
      for (const p of this.world.portals || []) {
        if ((p.how !== 'use' && p.how !== 'sail') || Number.isInteger(p.door) || Math.abs(p.x - pl.pos.x) > 5 || Math.abs(p.z - pl.pos.z) > 5) continue;
        if (portalState(p, S, ctx || (ctx = this.talkCtx())) !== 'hidden') ports.push(p);
      }
    }
    for (const it of this.world.interact || []) {
      if (Math.abs(it.x - pl.pos.x) > 5 || Math.abs(it.z - pl.pos.z) > 5) continue;
      if (it.kind === 'chest' && (S.chests[it.chest.id] || it.chest._opening)) continue;   // open, or in its lid beat
      const kept = it.kind === 'chest' && it.chest.gate && this.keptBy ? this.keptBy(it.chest) : null;
      if (kept && kept.type !== 'dark_mouth') continue;   // S-086a: under soft earth, inside a heap of rock
      if (it.off) continue;   // a dungeon door already open (S-052), a blank plaque (S-056b)
      const a = A[it.kind] || [0.8, 0.5];
      let port = it.kind === 'door' && S && S.flags[doorSeen(it.n)] ? doorPortal(it, S, this.talkCtx()) : null;
      for (let k = 0; k < ports.length; k++) {
        const p = ports[k];
        if (Math.abs(p.x - it.x) < 0.01 && Math.abs(p.z - it.z) < 0.01) { port = p; ports.splice(k, 1); break; }
      }
      // S-057: something tall (a lantern high on a wall, a bud as tall as its arch) is aimed at where the look meets it
      let up = a[0], R = a[1];
      if (it.tall) {
        up = this.lookOver(it.x, it.y, it.z, it.tall[0], it.tall[1]); R = it.tall[2];
      }
      // S-077: the open well: who looks down into it Peeks, else it is the way down (what is held stays held a little longer)
      if (it.kind === 'well' && S && S.flags.lanternGot) {
        const h = this.lookOver(it.x, it.y, it.z, -9, 9);
        up = clamp(h, 0.3, 1.4);   // (a look down at the water finds it, too)
        if (port && h < WELL_LOOK + (this._tgt && this._tgt.o === it ? 0.12 : -0.03)) port = null;
      }
      cand(out, port || it, port ? 'portal' : it.kind, it.x, it.y + up, it.z, R, it.r, it.x, it.y, it.z, it.h);
    }
    // a use portal on nothing (the lighthouse door, the root-gate): aimed like a door
    for (const p of ports) {
      const a = A.portal || A.door, y = p.y ?? this.world.ground(p.x, p.z);
      cand(out, p, 'portal', p.x, y + (p.aim ?? a[0]), p.z, a[1], TC.portalRange || 1.6, p.x, y, p.z, p.h ?? 2.2);
    }
    ports.length = 0;
    // a boss napping for a rematch (fight.js): woken with Use, never by walking in; or a boss sitting after its handover
    // (S-005, S-045): Talk. Aimed at its body (TUNE.combat.aimPts.guardian: fraction of its height,
    // radius), offered within its own radius + guardianRange
    if (!this.fight) for (const id in this.bosses) {
      const b = this.bosses[id];
      if (!(b.sat || (b.rematch && b.state === 'sleep')) || Math.abs(b.pos.x - pl.pos.x) > 6 || Math.abs(b.pos.z - pl.pos.z) > 6) continue;
      const a = A.guardian, y = b.pos.y;
      cand(out, b, 'guardian', b.pos.x, y + a[0] * b.height, b.pos.z, a[1], b.r + TC.guardianRange, b.pos.x, y, b.pos.z, b.height + 0.3);
    }
    // errand items picked up with Use (ERRANDS how 'use': Clover's rainbow shells, W.shells), offered like a chest while
    // the errand has them out. Items lit by walking past (Ribbit's parade lanterns) are never a Use target
    if (S) for (const e of ERRANDS) {
      if (e.how !== 'use') continue;
      for (const sh of this.world[e.list] || []) {
        if (Math.abs(sh.x - pl.pos.x) > 5 || Math.abs(sh.z - pl.pos.z) > 5 || !errands.itemOut(S, e, sh.id)) continue;
        const a = A[e.item] || [0.25, 0.45];
        cand(out, sh, e.item, sh.x, sh.y + a[0], sh.z, a[1], TC[e.item + 'Range'] || 1.6, sh.x, sh.y, sh.z, 0.8);
      }
    }
    // S-082b: a curio (W.curios: { id, kind: 'curio', prop, verb, label, lines, x, y, z, rot }): a thing to look at or read, for its line
    // alone. Aimed at its own height (`aim`, else its prop's), within reach of its edge; one of several solids (the ruined arch: its
    // middle is thin air) at the first of them (`at`, js/realms/dress.js dressKit)
    if (S) for (const it of this.world.curios || []) {
      if (it.off || Math.abs(it.x - pl.pos.x) > 5 || Math.abs(it.z - pl.pos.z) > 5) continue;
      const a = A['curio:' + it.prop] || A.curio, c = it.at || it, q = it.at ? it.at.r : it.solid && it.solid.body !== false ? it.solid.r || it.solid.hz || 0 : 0;
      cand(out, it, 'curio', c.x, it.y + (it.aim ?? a[0] * (it.s ?? 1)), c.z, a[1], TC.curioRange + q, c.x, it.y, c.z, a[2] ?? a[0] + 0.55);
    }
    // the keepsakes not found yet (W.secrets, data.js SECRETS and content/keepsakes.js): read with Use, before and after the bloom
    if (S) for (const it of this.world.secrets || []) {
      if (Math.abs(it.x - pl.pos.x) > 5 || Math.abs(it.z - pl.pos.z) > 5 || secrets.got(S, it.id)) continue;
      const a = A.secret || [0.25, 0.5];
      cand(out, it, 'secret', it.x, it.y + a[0], it.z, a[1], TC.secretRange || 1.6, it.x, it.y, it.z, 0.8);
    }
    // a bottle of the Bottle Chain and a Lamp Log in its niche (W.bottles, W.logs; S-075a, js/letters-mod.js) until found
    if (S) for (const list of LETTER_LISTS) for (const it of this.world[list] || []) {
      if (Math.abs(it.x - pl.pos.x) > 5 || Math.abs(it.z - pl.pos.z) > 5 || hasFound(S, it.kind, it.key) || (it.gate && this.letterShut(it))) continue;
      const a = A[it.kind], y = it.kind === 'bottle' ? Math.max(it.y, 0) : it.y;   // (afloat: at the water's surface)
      cand(out, it, it.kind, it.x, y + a[0], it.z, a[1], TC.secretRange, it.x, y, it.z, 0.8);
    }
    // one of Mote's traces (S-090b, js/mote-traces.js): his scrap lamp, and the spiral it stands on
    if (S && this.moteTraces) for (const s of this.moteTraces.spots) {
      if (Math.abs(s.x - pl.pos.x) > 5 || Math.abs(s.z - pl.pos.z) > 5) continue;
      const a = A[s.kind];
      cand(out, s, s.kind, s.x, s.y + a[0], s.z, a[1], TC.secretRange, s.x, s.y, s.z, a[2]);
    }
    // the Catchers' reasons (W.reasons, S-004): the middle night-light, the door tally and the snow cradle answer Look,
    // before and after the bloom. Aimed 0.3 m up (the tally: at the decal's centre, its stored y)
    if (S) for (const it of this.world.reasons || []) {
      if (it.x == null || Math.abs(it.x - pl.pos.x) > 5 || Math.abs(it.z - pl.pos.z) > 5 || !reasonFor(it)) continue;
      const py = it.kind === 'tally' ? it.y : it.y + 0.3;
      cand(out, it, 'reason', it.x, py, it.z, 0.4, 1.6, it.x, it.y, it.z, it.kind === 'tally' ? 0.6 : 0.8);
    }
    // the gem pouch at the centre of a thornvine ring (W.thorns, S-013): offered once its ring is cut, until it is opened
    // (S.chests[id]). Aimed at the pouch on its stump
    if (S) for (const it of this.world.thorns || []) {
      if (Math.abs(it.x - pl.pos.x) > 5 || Math.abs(it.z - pl.pos.z) > 5 || !thornCut(S, it.id) || S.chests[it.id]) continue;
      const a = A.pouch || [0.42, 0.35];
      cand(out, it, 'pouch', it.x, it.y + a[0], it.z, a[1], TC.pouchRange || 1.6, it.x, it.y, it.z, 0.8);
    }
    // S-048: a closed gate object whose type has a Use verb (js/gates.js; glowbud doors) once its need holds (gates-mod.js
    // game.gateNeedMet): Use opens it. Aimed at its middle, offered within its half width + 1.6 m
    if (S && this.gateNeedMet) for (const g of this.world.gates || []) {
      const T = GATES[g.type];
      if (!T || !T.verb || Math.abs(g.x - pl.pos.x) > 5 || Math.abs(g.z - pl.pos.z) > 5 || this.gateIsOpen(g) || !this.gateNeedMet(g)) continue;
      const y = this.world.ground(g.x, g.z), h = T.size ? T.size[1] : 1, w = T.size ? T.size[0] / 2 : 0.5;
      cand(out, g, 'gate', g.x, y + Math.min(h / 2, 1.2), g.z, Math.max(w, 0.4), w + 1.6, g.x, y, g.z, h);
    }
    return out;
  },
  /** how high over (x, y, z) the look passes it (the eye's, or the third-person camera's), from lo to hi (m) */
  lookOver(x, y, z, lo, hi) {
    const e = this.view.bodyOut ? this.camera.position : this.view.eye, dx = x - e.x, dz = z - e.z;
    return clamp(e.y + Math.tan(clamp(this.view.pitch, -1.2, 1.2)) * Math.sqrt(dx * dx + dz * dz) - y, lo, hi);
  },
  /** angle (rad) from the ray (o, d) to the aim point and its distance ({ ang, dist }: a shared record, read it before
   *  the next call), or null when out of range / blocked / behind */
  aimCheck(c, o, d, keep) {
    const pl = this.player;
    if (c.kind === 'vista' && !c.R) {   // (in view already: interactables)
      const L = c.o.look, k = Math.cos(L.pitch);
      _ac.ang = Math.acos(clamp(Math.sin(L.yaw) * k * d.x + Math.sin(L.pitch) * d.y + Math.cos(L.yaw) * k * d.z, -1, 1)); _ac.dist = 1;
      return _ac;
    }
    const qx = c.px - pl.pos.x, qz = c.pz - pl.pos.z, xz = Math.sqrt(qx * qx + qz * qz);
    if (xz > c.range + TC.rangeAdd + (keep ? TC.keepDist : 0) || Math.abs(c.y - pl.pos.y) > TC.reachY) return null;
    const own = c.kind === 'chest' || c.kind === 'log' || c.kind === 'vista' || c.kind === 'portal' && c.o.front == null;
    if ((own || c.o.front != null) && !frontOk(c, pl.pos.x, pl.pos.z) || !own && !frontOk(c, o.x, o.z)) return null;
    const dx = c.px - o.x, dy = c.py - o.y, dz = c.pz - o.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-3;
    const ang = Math.acos(clamp((dx * d.x + dy * d.y + dz * d.z) / dist, -1, 1));
    const touch = this.input && this.input.lastDevice === 'touch' ? TC.touchTol : 1;
    const tol = clamp(Math.atan(c.R / dist) / D2R + TC.tolAdd, TC.tolMin, TC.tolCap) * touch * D2R + (keep ? TC.keepDeg * D2R : 0);
    if (ang > tol || !(c.kind === 'vista' && this.view.bodyOut) && !this.losClear(o, c, dist)) return null;   // (he is right before an easel, whatever a wall at his back puts before the camera)
    _ac.ang = ang; _ac.dist = dist;
    return _ac;
  },
  /** angle (rad) between the ray (o, d) and an interactable's aim point */
  rayAngle(c, o, d) {
    const dx = c.px - o.x, dy = c.py - o.y, dz = c.pz - o.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-3;
    return Math.acos(clamp((dx * d.x + dy * d.y + dz * d.z) / l, -1, 1));
  },
  /** line of sight from the ray origin to (just short of) the aim point: terrain in 0.25 m steps, then collider cylinders.
   *  A collider around the aim point itself (the sign's post, the well, the house of a door) never blocks it, nor one
   *  whose top is below the higher of Pip's eye (also in TP: never the camera's height) and the aim point: a counter, a
   *  fence, a pot or a rock up to Pip's eye height, which he talks / reaches over; walls, trees, tall props do */
  losClear(o, c, dist) {
    const W = this.world, n = Math.floor(Math.max(0, dist - 0.3) / 0.25);
    for (let i = 1; i <= n; i++) {
      const k = (i * 0.25) / dist, x = o.x + (c.px - o.x) * k, y = o.y + (c.py - o.y) * k, z = o.z + (c.pz - o.z) * k;
      if (y < W.hAt(x, z)) return false;
    }
    if (!W.probeSegment) return true;
    _probe.terrain = false; _probe.water = false; _probe.decks = false; _probe.top = 'body';
    _lcLow = Math.max(this.player.pos.y + TV.eyeH, c.py) + 0.05; _lcX = c.px; _lcZ = c.pz;
    _probe.ignore = losIgnore;
    const k = Math.max(0, (dist - 0.15) / dist);
    return W.probeSegment(o.x, o.y, o.z, o.x + (c.px - o.x) * k, o.y + (c.py - o.y) * k, o.z + (c.pz - o.z) * k, 0.02, _probe) >= 1;
  },
  findTarget() {
    const pl = this.player, v = this.view;
    if (!this.playing || (pl.state !== 'normal' && pl.state !== 'attack')) { this._tgt = null; return null; }
    const now = this.time, tp = v.bodyOut;
    // the crosshair ray: FP from the eye, TP from the camera (both along the look)
    if (tp) _o.copy(this.camera.position); else _o.copy(v.eye);
    dir3(v.yaw, v.pitch, _d);
    const list = this.interactables(this._ilist || (this._ilist = []));
    const cur = this._tgt;
    let best = null, bestAng = Infinity, curHit = null;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const isCur = !!cur && cur.o === c.o;
      const r = this.aimCheck(c, _o, _d, isCur);
      if (!r) continue;
      c.ang = r.ang; c.dist = r.dist;
      if (isCur) curHit = c;
      if (r.ang < bestAng) { bestAng = r.ang; best = c; }
    }
    let pick = best;
    if (cur) {
      // lostAt: −1 = not lost (a number field, never null: no boxing on this per-frame path)
      if (curHit) { if (!best || best === curHit || best.ang > curHit.ang - TC.beatDeg * D2R) pick = curHit; cur.lostAt = -1; }
      else if (!best && this.graceHolds(list, cur)) {
        // grace: the current target survives a short near-miss look-away while still in reach (no prompt flicker); a
        // snap turn drops it at once (nothing behind the view may answer E)
        if (cur.lostAt < 0) cur.lostAt = now;
        if (now - cur.lostAt < TC.keepT) return cur;
      }
    }
    // TP: nothing under the crosshair → the nearest thing just in front of Pip's body
    if (!pick && tp) {
      let bd = Infinity;
      for (const c of list) {
        if (!this.byBody(c)) continue;
        const surf = Math.hypot(c.px - pl.pos.x, c.pz - pl.pos.z) - c.R;
        if (surf < bd) { bd = surf; pick = c; }
      }
      if (pick) { pick.ang = null; pick.dist = bd; }
    }
    if (!pick) { this._tgt = null; return null; }
    // whoever shows him the way hovers beside the dark lamp (Flick in the Lamp Round, js/lamps-mod.js): the lamp he looks at, too, comes first
    if (pick.o instanceof NPC && pick.o.flight) {
      const p = pick;
      let l = null;
      for (let i = 0; i < list.length; i++) { const c = list[i]; if (c.kind === 'kindle' && (p.ang == null ? this.byBody(c) : this.aimCheck(c, _o, _d, !!cur && cur.o === c.o)) && (!l || this.rayAngle(c, _o, _d) < this.rayAngle(l, _o, _d))) l = c; }
      if (l) { l.ang = p.ang; l.dist = p.dist; pick = l; }
    }
    // the chalk marks and the door they are on: the one nearer the crosshair, the one held for markDeg longer. (In third person
    // the marks are never beatDeg nearer than the door, and close to it the crosshair reaches neither: the door kept them)
    if (pick.kind === 'portal' || pick.kind === 'reason') {
      const p = pick;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (!marksOnDoor(c, p)) continue;
        const hold = !cur ? 0 : cur.o === c.o ? TC.markDeg : cur.o === p.o ? -TC.markDeg : 0;
        if (this.rayAngle(c, _o, _d) < this.rayAngle(p, _o, _d) + hold * D2R) { c.ang = p.ang; c.dist = p.dist; pick = c; }
      }
    }
    // Mote's lamp and the spiral it stands on (S-090b): the lamp, unless one looks clearly at the spiral
    if (pick.kind === 'scorch') {
      const p = pick, l = list.find((c) => c.kind === 'scraplamp' && c.o.it === p.o.it), dx = l ? l.px - pl.pos.x : 0, dz = l ? l.pz - pl.pos.z : 0;
      if (l && Math.sqrt(dx * dx + dz * dz) <= l.range + TC.rangeAdd && (p.ang == null ? Math.abs(angDiff(pl.facing, yawOf(dx, dz))) <= TC.tpNearDeg * D2R : this.rayAngle(l, _o, _d) < p.ang + TC.lampDeg * D2R)) { l.ang = p.ang; l.dist = p.dist; pick = l; }
    }
    if (cur && cur.o === pick.o) { copyCand(cur, pick); cur.lostAt = -1; if (LOCKS[cur.kind] || cur.kind === 'plaque' || cur.kind === 'kindle' || cur.kind === 'stair' || cur.kind === 'pedestal' || cur.kind === 'scraplamp' || (cur.kind === 'chest' && cur.o.chest.gate)) this.labelTarget(cur); return cur; }   // a key picked up meanwhile: Look → Unlock
    const t = copyCand({ o: null, kind: '', px: 0, py: 0, pz: 0, R: 0, range: 0, x: 0, y: 0, z: 0, h: 0, ang: 0, dist: 0, lostAt: -1, since: now, verb: '', name: '', label: '', key: '' }, pick);
    return (this._tgt = this.labelTarget(t));
  },
  /** third person's fallback: is c just in front of Pip's body? (an easel asks for the look: he may stand by it and look about) */
  byBody(c) {
    const pl = this.player, dx = c.px - pl.pos.x, dz = c.pz - pl.pos.z, d = Math.sqrt(dx * dx + dz * dz);
    if (c.kind === 'vista') return false;
    return d - c.R <= TC.tpNear && d <= c.range + TC.rangeAdd && Math.abs(c.y - pl.pos.y) <= TC.reachY && Math.abs(angDiff(pl.facing, yawOf(dx, dz))) <= TC.tpNearDeg * D2R && frontOk(c, pl.pos.x, pl.pos.z);
  },
  /** the held target's grace test: still listed, in reach (+keepDist) and the look within keepGrace of it */
  graceHolds(list, cur) {
    const pl = this.player;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.o !== cur.o) continue;
      const dx = c.px - pl.pos.x, dz = c.pz - pl.pos.z;
      if (Math.sqrt(dx * dx + dz * dz) <= c.range + TC.rangeAdd + TC.keepDist && this.rayAngle(c, _o, _d) <= TC.keepGrace * D2R) return true;
    }
    return false;
  },
  /** prompt data for the HUD: verb + name ('Talk · Elder Shellby'); key = the action token (C7) WP6 turns into a glyph */
  labelTarget(t) {
    const o = t.o;
    if (o instanceof NPC) {
      t.verb = o.def.shop ? 'Shop' : 'Talk'; t.name = o.name;
      const does = o.def.talk && !o.def.shop && this.S ? pickDialogue(o.id, this.S, this.talkCtx())?.main.prompt : null;
      if (does) { t.verb = does.verb; t.name = text(does.name); }   // 'Give · Lily pad' (S-077)
    }
    else if (isBoss(o)) { t.verb = o.sat ? 'Talk' : (o.def && o.def.rematch && o.def.rematch.verb) || VERB.guardian; t.name = o.name; }   // 'Wake · Grumble Shroom' napping (def.rematch.verb), 'Talk · Grumble Shroom' sat
    else if (t.kind === 'reason') { const r = reasonFor(o); t.verb = 'Look'; t.name = (r && r.name) || 'Something'; }   // 'Look · Night-lights'
    else if (t.kind === 'portal') { t.verb = o.verb || 'Enter'; t.name = o.name || 'Somewhere'; }   // 'Enter · Puddle's Grotto'
    else if (t.kind === 'sled') { t.verb = o.verb; t.name = o.name; }   // 'Use · Sled run' (S-158a)
    else if (t.kind === 'skybell') { t.verb = 'Ride'; t.name = 'Nori the sky ray'; }
    else if (t.kind === 'market') {
      t.verb = o.kind === 'flowers' ? 'Try on' : 'Snack';
      t.name = o.kind === 'flowers' ? 'Tansy’s flower crowns' : 'Fig’s sunpears';
    }
    else if (t.kind === 'gardenbell') { t.verb = 'Ring'; t.name = o.name; }
    else if (t.kind === 'harp') { t.verb = 'Play'; t.name = o.name; }
    else if (t.kind === 'gate') { const T = GATES[o.type]; t.verb = T.verb; t.name = hasText(T.name) ? text(T.name) : T.name; }   // 'Kindle · Glowbud door' (S-048)
    else if (t.kind === 'kindle') { t.verb = hasAbility(this.S, 'lantern') && !o.wont ? VERB.kindle : 'Look'; t.name = text(o.name); }   // S-057, a dungeon's wall-lantern or glowbud door: 'Kindle · Lantern', without the Lantern (S-060b: or one it cannot light) 'Look · Lantern'
    else if (t.kind === 'stair') { t.verb = o.verb; t.name = o.name; }   // S-060b, a dungeon's stair (js/dungeon-mod.js): 'Enter · The Wick Room', a shut hatch 'Look · Root hatch'; its flip's prop, 'Use · Wick Wheel'
    else if (LOCKS[t.kind]) {
      const D = this.S && this.S.dungeons && this.S.dungeons[this.world.realm], has = t.kind === 'bigdoor' ? !!(D && D.bigKey === true) && !o.barred : !!(D && D.keys > 0);
      t.verb = has ? VERB[t.kind] : 'Look'; t.name = LOCKS[t.kind][has ? 0 : 1];
    }
    else if (t.kind === 'chest' && o.chest.gate && this.keptBy && this.keptBy(o.chest)) { t.verb = 'Look'; t.name = text('ui.find.dark'); }   // S-086a, a chest in a dark zone without the Lantern: 'Look · Something in the dark'
    else if (t.kind === 'plaque') { const p = plaqueOf(this.S, o.land); t.verb = p ? p.verb : 'Look'; t.name = text('ui.nook.plaque.read'); }   // 'Look · Plaque', 'Read · Plaque' (S-056b)
    else if (t.kind === 'vista') { t.verb = 'Sketch'; t.name = text(vista(o.id).text); }   // 'Sketch · The Isle from the Bridge' (S-076)
    else if (t.kind === 'hootsboard') { t.verb = 'Read'; t.name = text('ui.vista.board'); }   // 'Read · Hoot's Board'
    else if (t.kind === 'secret') { const s = secrets.get(o.id); t.verb = (s && s.verb) || 'Look'; t.name = (s && txt(s.label)) || 'Something'; }   // 'Look · Something glowing'
    else if (t.kind === 'curio') { t.verb = o.verb || 'Look'; t.name = txt(o.label); }   // 'Look · An empty lamp-stand' (S-082b)
    else if (t.kind === 'bottle' || t.kind === 'log') { t.verb = VERB[t.kind]; t.name = text('ui.letter.' + t.kind); }   // 'Open · A bottle', 'Read · Lamp Log' (S-075a)
    else if (t.kind === 'scraplamp') { t.verb = o.it.note ? 'Read' : 'Look'; t.name = text(o.it.note ? o.it.note.label || 'mote.lamp' : 'mote.lamp.empty.name'); }   // 'Read · A note', 'Look · A jam jar' (S-090b); in a Deep Hollow 'Read · Note' (S-093b)
    else if (t.kind === 'scorch') { t.verb = VERB[t.kind]; t.name = text('mote.scorch.name'); }   // 'Look · A toasted spiral'
    else if (t.kind === 'item') { t.verb = 'Pick up'; t.name = text(o.name); }   // 'Pick up · Lily pad' (S-077)
    else if (t.kind === 'look') { t.verb = VERB.look; t.name = text(o.name); }   // 'Look · Hammock' (S-075b)
    else if (t.kind === 'shelfbottle') { t.verb = VERB[t.kind]; t.name = text('ui.letter.shelf', { n: o.n }); }   // 'Read · Bottle 12'
    else if (t.kind === 'pedestal' && this.S.flags.wennaAwake && !(progress.carried(this.S) > 0)) { t.verb = 'Talk'; t.name = text('home.wenna.prompt'); }   // 'Talk · the Great Tree' (S-065)
    else {
      t.verb = t.kind === 'pedestal' ? (progress.carried(this.S) > 0 ? 'Place' : 'Look') : VERB[t.kind] || 'Use';
      t.name = (t.kind === 'door' && o.name) || NAME[t.kind] || o.name || t.kind;   // 'Knock · Tower Door' (S-090)
    }
    t.label = t.verb + ' · ' + t.name;
    t.key = '{interact}';
    return t;
  },

  // ------------------------------------------------------------------ lock-on (C1)
  /** where the lock aims (and WP1 frames, WP6 draws the reticle): enemy hurt-volume centre, boss at 0.45 of its height */
  lockPoint(t, out = new THREE.Vector3()) {
    const hb = t.hurtbox(_hb), k = isBoss(t) ? TC.lockPt.boss : TC.lockPt.enemy;
    return out.set(hb.x, hb.y0 + (hb.y1 - hb.y0) * k, hb.z);
  },
  /** the crosshair ray's origin: FP the eye, TP the camera (picks, angles and friction are measured from it) */
  lockEye(out = _e) { return this.view.bodyOut ? out.copy(this.camera.position) : this.view.simEye(out); },
  /** WP1 frames TP locks (view.feel.lockOn) and the setting lets it turn the camera: then mouse X / the stick only flick
   *  between targets while locked in TP. Without it the TP camera turns freely, so no flicks and no lock behind it */
  lockFramed() {
    const f = this.view.feel;
    return !!(f && typeof f.lockOn === 'function') && this.settings.get('lockTurnsCamera') !== false;
  },
  /** terrain line of sight from the eye to the lock point in lockLosN samples */
  lockLos(t) {
    const W = this.world, e = this.view.simEye(_e), p = this.lockPoint(t, _p), n = TC.lockLosN;
    for (let i = 1; i < n; i++) {
      const k = i / n, x = e.x + (p.x - e.x) * k, z = e.z + (p.z - e.z) * k;
      if (e.y + (p.y - e.y) * k < W.hAt(x, z) - 0.05) return false;
    }
    return true;
  },
  /** a target that may stay locked: alive, still in the game, a boss only while it is this fight's and not dying */
  lockValid(t) {
    if (!t) return false;
    if (isBoss(t)) return !!(this.fight && this.fight.boss === t && !t.dying && this.fight.phase !== 'won');
    // Enemy.remove() marks removed, and every way out of game.enemies goes through it: no O(n) includes per frame
    return !!(t.alive && !t.removed && t.targetable !== false);
  },
  /** lock candidates: { o, ang (deg off the crosshair ray, 3D), yawOff (deg, + = left), dist (m from Pip), score }; the
   *  angles are measured from the crosshair ray's origin (lockEye: TP the camera), LOS from Pip's eye.
   *  o: { exclude, cone (deg), range (m), near (m: inside it the cone is nearCone, default anywhere), bossAnywhere } */
  lockCandidates(o = {}) {
    const out = [], pl = this.player, v = this.view, cone = o.cone ?? TC.lockCone, range = o.range ?? (this.world && this.world.palette && this.world.palette.interior ? TV.interior.lockRange : TC.lockRange), near = o.near ?? 0, nearCone = o.nearCone ?? 180;
    const e = this.lockEye(_ce);
    dir3(v.yaw, v.pitch, _d);
    const add = (t, boss) => {
      if (t === o.exclude) return;
      const p = this.lockPoint(t, _p), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z, qx = p.x - pl.pos.x, qz = p.z - pl.pos.z, dist = Math.sqrt(qx * qx + qz * qz);
      if (!boss && dist > range) return;
      const ang = Math.acos(clamp((dx * _d.x + dy * _d.y + dz * _d.z) / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1), -1, 1)) * R2D;
      const yawOff = angDiff(v.yaw, yawOf(dx, dz)) * R2D;
      const inCone = Math.abs(yawOff) <= cone || (dist <= near && Math.abs(yawOff) <= nearCone) || (boss && o.bossAnywhere);
      if (!inCone || !this.lockLos(t)) return;
      out.push({ o: t, ang, yawOff, dist, score: ang + TC.lockDistW * dist - (boss ? TC.lockBossBonus : 0) });
    };
    for (const en of this.enemies) if (en.alive && !en.removed && !(en.spawnT < 0.5) && !en.emerging && en.targetable !== false) add(en, false);
    const b = this.fight && this.fight.boss;
    if (b && !b.dying && this.fight.phase !== 'won') add(b, true);
    out.sort((a, b2) => a.score - b2.score);
    return out;
  },
  /** best target for a fresh lock: inside the cone; TP falls back to the nearest within lockNear (anywhere when WP1
   *  frames the lock, else only within ±lockFreeDeg of the camera: Pip would face away from it); a fight boss anywhere */
  pickLock(exclude = null) {
    const b = this.fight && this.fight.boss;
    if (b && b !== exclude && this.lockValid(b)) return b;                // a fight: one press always picks the boss
    let c = this.lockCandidates({ exclude });
    if (!c.length && this.view.bodyOut) c = this.lockCandidates({ exclude, near: TC.lockNear, cone: 0, nearCone: this.lockFramed() ? 180 : TC.lockFreeDeg });
    if (!c.length && this.fight) c = this.lockCandidates({ exclude, cone: 0, bossAnywhere: true });
    return c.length ? c[0].o : null;
  },
  lockS() { return this._lock || (this._lock = { target: null, src: null, losT: 0, offT: 0, holdPrev: false, flickAcc: 0, flickT: 0, flickCD: 0, padPrev: 0 }); },
  /** set / clear the lock (C1): view.lockOn + EV.LOCK { target, prev }; src 'toggle' | 'hold' | 'holdKey' | 'auto' | 'debug' */
  setLock(t, src = 'toggle') {
    const L = this.lockS(), prev = this.view.lockTarget || null;
    t = t || null;
    L.target = t; L.src = t ? src : null; L.losT = 0; L.offT = 0;
    if (t) hudFields(t);
    if (t === prev) return t;
    this.view.lockOn(t);
    this.events.emit(EV.LOCK, { target: t, prev });
    return t;
  },
  releaseLock() { if (this.view.lockTarget) this.setLock(null); },
  /** TP flick / pad: the nearest candidate on that side of the current target (dir +1 = left, −1 = right) */
  switchLock(dir) {
    const L = this.lockS(), cur = this.view.lockTarget;
    if (!cur) return null;
    const e = this.lockEye(_se), cp = this.lockPoint(cur, _p), base = yawOf(cp.x - e.x, cp.z - e.z);
    let best = null, bd = Infinity;
    for (const c of this.lockCandidates({ exclude: cur, cone: 180 })) {
      const p = this.lockPoint(c.o, _p), off = angDiff(base, yawOf(p.x - e.x, p.z - e.z));
      if (Math.sign(off) !== Math.sign(dir) || Math.abs(off) < 2 * D2R) continue;
      if (Math.abs(off) < bd) { bd = Math.abs(off); best = c.o; }
    }
    if (best) this.setLock(best, L.src || 'toggle');
    return best;
  },
  /** per frame (module frameInput): lock / unlock / switch inputs, then the lifetime rules */
  updateLock(input, dt) {
    const L = this.lockS(), pl = this.player, v = this.view;
    L.flickCD = Math.max(0, L.flickCD - dt);
    // (not in a frame that began with dialogue, the shop or a menu open: the press that closed it, A / B in the pad's
    // menu layout, may be a remapped lock button: input.modal)
    const free = this.playing && !input.modal && pl.state !== 'dizzy';
    const holdMode = this.settings.get('lockMode') === 'hold';
    const holdNow = input.held('lockHold');
    if (free) {
      if (holdNow && !L.holdPrev) this.setLock(this.pickLock(), 'hold');
      else if (!holdNow && L.holdPrev && L.src === 'hold') this.releaseLock();
      if (input.pressed('lockOn')) {
        if (holdMode && input.held('lockOn')) this.setLock(this.pickLock(), 'holdKey');        // Q / R3 held
        else if (!v.lockTarget) this.setLock(this.pickLock(), 'toggle');
        else {
          // FP: another candidate clearly nearer the crosshair → switch to it; else unlock
          const cur = v.lockTarget, c = this.lockCandidates({ exclude: cur })[0], curAng = this.lockAngle(cur);
          if (c && c.ang + TC.lockSwitchDeg < curAng) this.setLock(c.o, 'toggle'); else this.releaseLock();
        }
      } else if (holdMode && L.src === 'holdKey' && !input.held('lockOn')) this.releaseLock();
    }
    L.holdPrev = holdNow;
    // lifetime
    const t = v.lockTarget;
    if (!t) return;
    if (this.state !== 'play' || pl.state === 'dizzy') { this.releaseLock(); return; }
    if (!this.lockValid(t)) {
      const dead = isBoss(t) ? t.dying : !t.alive;
      const next = dead ? this.lockCandidates({ exclude: t, cone: TC.lockRetargetDeg, range: TC.lockRetarget })[0] : null;
      this.setLock(next ? next.o : null, L.src);
      return;
    }
    const p = this.lockPoint(t, _p), qx = p.x - pl.pos.x, qz = p.z - pl.pos.z, d = Math.sqrt(qx * qx + qz * qz), e = this.lockEye(_se), bearing = yawOf(p.x - e.x, p.z - e.z);
    if (!isBoss(t) && d > TC.lockBreak) { this.releaseLock(); return; }
    if (!this.playing) return;                         // dialogue / menus / cutscenes: the lock waits
    L.losT = this.lockLos(t) ? 0 : L.losT + dt;
    if (L.losT > TC.lockLosT) { this.releaseLock(); return; }
    // the look held away from it: FP > lockOffDeg; TP without WP1's framing (the camera turns freely) > lockFreeDeg, so
    // Pip never faces a target far off camera (he would walk backwards toward the camera)
    const off = v.mode === 'fp' && !v.bodyOut ? TC.lockOffDeg : this.lockFramed() ? 0 : TC.lockFreeDeg;
    if (off) {
      L.offT = Math.abs(angDiff(v.yaw, bearing)) > off * D2R ? L.offT + dt : 0;
      if (L.offT > TC.lockOffT) this.releaseLock();
    } else L.offT = 0;
  },
  /** degrees between the crosshair ray (from lockEye) and a target's lock point */
  lockAngle(t) {
    const e = this.lockEye(_e), p = this.lockPoint(t, _p), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z;
    dir3(this.view.yaw, this.view.pitch, _d);
    return Math.acos(clamp((dx * _d.x + dy * _d.y + dz * _d.z) / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1), -1, 1)) * R2D;
  },
  /** TP lock framed by WP1 (lockFramed: mouse X / the stick no longer turn the camera): a quick horizontal mouse flick
   *  (counts) or a horizontal stick flick switches the lock toward that side (look mod, observes). The stick counts
   *  only when its horizontal part crosses lockFlickPad while it is ≥ lockFlickHoriz × its vertical part (pushing it up
   *  or down to look at a leaping boss never switches) */
  lockFlick(Lk) {
    const L = this.lockS(), v = this.view, st = this.input && this.input.lookStick;
    const hx = st && st.m > 0 ? (Math.abs(st.x) / (Math.sqrt(st.x * st.x + st.y * st.y) || 1)) * st.m : 0; // horizontal stick magnitude
    if (!v.lockTarget || v.mode !== 'tp' || !this.playing || !this.lockFramed()) { L.flickAcc = 0; L.flickT = 0; L.padPrev = hx; return; }
    // + = mouse right, as the hand moved: the look delta carries the invertX sign, a pick on the screen must not (the
    // stick below is read raw for the same reason, so padInvertX does not turn it either)
    const counts = Lk.mouse > 0 ? (-Lk.dyaw / (MOUSE_K * (this.settings.get('sens') || 1))) * (this.settings.get('invertX') ? -1 : 1) : 0;
    if (counts && Math.sign(counts) !== Math.sign(L.flickAcc)) { L.flickAcc = 0; L.flickT = 0; }
    L.flickT += Lk.dt; L.flickAcc += counts;
    if (L.flickT > TC.lockFlickT) { L.flickAcc = counts; L.flickT = Lk.dt; }
    let dir = 0;
    if (Math.abs(L.flickAcc) >= TC.lockFlick) dir = -Math.sign(L.flickAcc);           // mouse right → the target on the right
    if (hx > TC.lockFlickPad && L.padPrev <= TC.lockFlickPad && Math.abs(st.x) >= TC.lockFlickHoriz * Math.abs(st.y)) dir = st.x < 0 ? 1 : -1;
    L.padPrev = hx;
    if (dir && L.flickCD <= 0) { this.switchLock(dir); L.flickCD = TC.lockFlickCD; L.flickAcc = 0; L.flickT = 0; }
  },
  /** module intent hook: TP lock-on turns the body to the target (movement strafes) and aims swings at its lock point.
   *  While WP1 frames the lock (lockFramed) the stick is read relative to Pip → target, not to the camera: the framing
   *  yaw is the pivot → target bearing plus a shoulder parallax that grows near the target (46–64° at 1 m), so a
   *  camera-relative W turned tangential close in and Pip orbited the target at ≈ 250°/s with the camera spinning along.
   *  Now W walks at the target and stops at contact (enemies are not solid for Pip: the part of the stick toward the
   *  target fades out over the last lockStop m before the two bodies touch), S backs off, A / D circle it (feel §10.4)
   *  at a steady radius (the strafe leans in by the angle it sweeps in half a step: each step's chord spiralled Pip out)
   *  and never faster than lockOrbit °/s around it (at contact a full-speed strafe swung Pip and the framing camera
   *  round at ≈ 300°/s). Unframed (setting lockTurnsCamera off) the camera turns freely and the wish stays
   *  camera-relative */
  lockIntent(it, canAct) {
    const t = this.view.lockTarget;
    if (!t || it.mode !== 'tp' || !canAct || !this.lockValid(t)) return;
    const pl = this.player, p = this.lockPoint(t, _p), tr = _hb.r || 0.4, dx = p.x - pl.pos.x, dz = p.z - pl.pos.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.05) return;
    const yaw = yawOf(dx, dz);
    it.bodyYaw = yaw; it.faceYaw = yaw;
    it.facePitch = clamp(Math.atan2(p.y - (pl.pos.y + TV.eyeH), d), -60 * D2R, 60 * D2R);
    if (!(it.ml > 0) || !this.lockFramed()) return;
    const a = angDiff(it.lookYaw, yaw), c = Math.cos(a), s = Math.sin(a);                 // camera → target basis
    const mx = it.mx * c + it.mz * s, mz = it.mz * c - it.mx * s, ux = dx / d, uz = dz / d, vs = TM.run * TM.strafeK;
    let rad = mx * ux + mz * uz, tx = mx - ux * rad, tz = mz - uz * rad, tl = Math.sqrt(tx * tx + tz * tz);
    const tmax = (TC.lockOrbit * D2R * d) / vs;                                           // orbit rate cap
    if (tl > tmax) { tx *= tmax / tl; tz *= tmax / tl; tl = tmax; }
    if (rad > 0) rad *= clamp((d - tr - pl.r) / TC.lockStop, 0, 1);                       // contact: stop walking in
    rad += tl * Math.tan((0.5 * STEP * tl * vs) / Math.max(d, 0.5));                      // circle-strafe lean
    it.mx = tx + ux * rad; it.mz = tz + uz * rad; it.ml = Math.min(1, Math.sqrt(it.mx * it.mx + it.mz * it.mz));
  },
  /** boss fight started: auto-lock per settings.autoLockBosses (auto = pad / touch players) */
  autoLockBoss() {
    const s = this.settings.get('autoLockBosses'), dev = this.input.lastDevice;
    if (s === 'off' || (s === 'auto' && dev !== 'pad' && dev !== 'touch')) return null;
    const b = this.fight && this.fight.boss;
    return b && !b.dying ? this.setLock(b, 'auto') : null;
  },

  // ------------------------------------------------------------------ aim friction (feel §3.3; pad / touch only)
  aimFriction(Lk) {
    if (!(Lk.pad > 0 || Lk.touch > 0) || Lk.mouse > 0 || this.settings.get('aimAssist') === 'off' || !this.playing) return;
    const v = this.view, e = this.lockEye(_e), pl = this.player.pos;   // the crosshair ray (TP: from the camera)
    dir3(v.yaw, v.pitch, _d);
    const lim = Math.cos(TC.frictionDeg * D2R);
    for (const en of this.enemies) {
      if (!en.alive) continue;
      const p = this.lockPoint(en, _p), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const fx = p.x - pl.x, fy = p.y - pl.y, fz = p.z - pl.z;
      if (Math.sqrt(fx * fx + fy * fy + fz * fz) > TC.frictionRange || l < 1e-3) continue;   // range from Pip
      if ((dx * _d.x + dy * _d.y + dz * _d.z) / l >= lim) { Lk.dyaw *= TC.friction; Lk.dpitch *= TC.friction; return; }
    }
  },

  // ------------------------------------------------------------------ touch auto-face (feel §8.7)
  /** at a swing start on touch with aim assist high (auto on touch is high), FP, not locked and no other look assist
   *  running: the view turns toward the best emerged enemy within ±faceDeg of the look and faceRange m (LOS), at a peak
   *  of faceSpeed °/s (≤ faceDeg of correction). The FP blade follows the view, so the sweep lands on it. Any look input
   *  cancels it (view.faceTo). TP is left to the swing magnetism (the TP swing latches its aim at the start). → target */
  touchAutoFace() {
    const v = this.view, a = this.settings.get('aimAssist');
    if (this.input.lastDevice !== 'touch' || (a !== 'high' && a !== 'auto') || v.mode !== 'fp' || v.bodyOut || v.lockTarget || v.assist || !this.playing) return null;
    const e = this.view.simEye(_se);
    let best = null, bd = Infinity;
    for (const en of this.enemies) {
      if (!en.alive || en.removed || en.spawnT < 0.5 || en.emerging || en.targetable === false) continue;
      const p = this.lockPoint(en, _p), dx = p.x - e.x, dz = p.z - e.z, d = Math.sqrt(dx * dx + dz * dz), off = Math.abs(angDiff(v.yaw, yawOf(dx, dz)));
      if (d > TC.faceRange || off > TC.faceDeg * D2R || !this.lockLos(en)) continue;
      if (off < bd) { bd = off; best = en; }
    }
    if (!best || bd < 0.5 * D2R) return best;
    const p = this.lockPoint(best, _p);
    v.faceTo(p.x, p.y, p.z, { dur: (bd * Math.PI) / 2 / (TC.faceSpeed * D2R), pitch: false });   // inOutSine peak = π/2 × mean
    return best;
  },
};

/** module `wp4-targeting` (modules.js): lock-on input / lifetime / intent, aim friction, HUD fields, sim-time timers */
export default {
  name: 'wp4-targeting',
  attach(game) {
    this.game = game;
    // observers first (they read the raw deltas before WP1's lock framing may zero them), friction after them
    game.view.lookMods.unshift((L) => game.lockFlick(L));
    game.view.addLookMod((L) => game.aimFriction(L));
    game.events.on(EV.BOSS_FIGHT, () => game.autoLockBoss());
    game.events.on(EV.FIGHT_END, () => { const t = game.view.lockTarget; if (t && isBoss(t)) game.releaseLock(); });
    game.events.on(EV.RESPAWN, () => game.releaseLock());
    game.events.on(EV.DOWN, () => game.releaseLock());
    // a swing starts: remember Pip's ground (the ledge rules measure from it) and run the touch auto-face
    game.events.on(EV.SWING, (p) => { game.noteSwingStart(p.id); game.touchAutoFace(); });
    game.registerDebug('lockOn', (arg) => {
      if (arg === null || arg === false) { game.releaseLock(); return null; }
      const t = arg && typeof arg === 'object' ? arg : game.pickLock();
      game.setLock(t, 'debug');
      return game.debugLockInfo();
    });
    game.debugLockInfo = () => {
      const t = game.view.lockTarget, L = game.lockS();
      if (!t) return { target: null };
      const p = game.lockPoint(t), pl = game.player.pos;
      return { target: t.id || t.type, boss: isBoss(t), src: L.src, dist: +Math.hypot(p.x - pl.x, p.z - pl.z).toFixed(3), point: [p.x, p.y, p.z].map((v) => +v.toFixed(3)), ang: +game.lockAngle(t).toFixed(2), losT: +L.losT.toFixed(3), offT: +L.offT.toFixed(3) };
    };
    game.registerDebug('lockInfo', () => game.debugLockInfo());
    game.registerDebug('lockCandidates', () => game.lockCandidates().map((c) => ({ type: c.o.id || c.o.type, ang: +c.ang.toFixed(2), yawOff: +c.yawOff.toFixed(2), dist: +c.dist.toFixed(2), score: +c.score.toFixed(2) })));
  },
  onSession() { this.game.releaseLock(); if (this.game.clearLater) this.game.clearLater(); },
  onTitle() { this.game.releaseLock(); if (this.game.clearLater) this.game.clearLater(); },
  frameInput(input, dt) { this.game.updateLock(input, dt); },
  intent(it, canAct) { this.game.lockIntent(it, canAct); },
  afterStep(dt) {
    const g = this.game;
    for (const e of g.enemies) if (e.maxHp == null || e.name == null || e.hp < 0) hudFields(e);
    if (g.tickLater) g.tickLater(dt);
  },
};
