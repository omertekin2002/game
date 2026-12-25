// Gameplay input routing, potions, pickups, item-get, talking, shop, chests, pedestal, errands (Game mixin). Event names and
// function names here are hooks for WP1 (camera), WP2 (hands) and WP6 (UI): keep them stable. Timed beats (the chest
// freeze) run on sim time (later / tickLater), so they hold while a menu or the shop pauses the world.
import * as THREE from 'three';
import { sfx } from './core.js';
import { BOSSES, CFG, SEED_ORDER, SEEDS, ERRANDS, HANDOVER, CATCHER_TALK, progress, errands, secrets, reasonFor } from './data.js';
import { apply, test as condTest } from './cond.js';
import { NPC } from './npcs.js';
import { Boss } from './bosses.js';
import { Pickup } from './entities.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { seedBuilt, heartContainerBuilt } from './models.js';
import { rand, pick, len2, LAYER, setLayer, angDiff, yawOf } from './util.js';
import { EV } from './events.js';
import { GATES, thornCut } from './gates.js';
import { prizeIn, prizeLines } from './content/prizes.js';
import { builtFor, portraitOf } from './tool-run.js';
import { give, item } from './items.js';
import { SHOPS, sellerOf } from './shops.js';
import { portalState, doorPortal, doorSeen } from './portals.js';
import { HOME_REALM } from './save.js';
import { plaqueOf } from './shelves.js';
import { mark } from './content/collect.js';
import { PEEKED, QUEST, peek } from './content/grotto.js';
import { wennaName, wennaNight, wennaPick, wennaText, wennaTold } from './content/wenna.js';
import { afterTalk, introLines, pick as pickDialogue, textOf } from './dialogue.js';
import { t as text, txt } from './text/index.js';
import { keepsakeRealm } from './content/keepsakes.js';
import { REALMS } from './realms/index.js';
import { reachable } from './completion.js';
import { combat as TC, actors as TA, vm as TV } from './tune.js';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), D2R = Math.PI / 180;
/** degrees: how far round the pedestal from her front, and how far a turn, the look still goes up to Wenna's face (S-065); how
 *  much of the player's own turning it takes along before it is his */
const WENNA_LOOK = { cone: 60, give: 15 };

export const InteractMixin = {
  gameplayInput(input) {
    const pl = this.player, p = this.presses;
    if (input.pressed('pause')) { this.ui.openPause(); return; }
    if (this.cloudbell?.concert) {
      if (input.pressed('interact')) this.cloudbell.finish();
      return;
    }
    if (this.skyride?.flight) {
      if (input.pressed('interact')) this.skyride.land();
      return;
    }
    if (input.pressed('map')) { this.ui.openMap(pl.pos, this.view.yaw, this.S); return; }
    if (input.pressed('journal')) { this.ui.openJournal('quests', 'play'); return; }   // L, touch Notes (S-037a)
    if (this.sled?.run) {   // on the tea tray (S-158a): Roll boosts, Use hops off, nothing else
      if (input.pressed('interact')) this.sled.hopOff();
      if (input.pressed('dash')) p.dash = true;
      return;
    }
    if (input.pressed('potion')) this.drinkPotion();
    if (input.pressed('tool')) this.useTool();   // S-035b (tool-run.js): the context tool, else the equipped one
    const tgt = this.target;
    // E / F / Enter, pad Y, touch Use or a tap in the look zone; attack never interacts (RULINGS)
    if (tgt && (input.pressed('interact') || input.pressed('tap'))) { this.interact(tgt); return; }
    if (performance.now() - this.modalClosedAt < 120) return; // the press that closed a modal never swings or rolls
    if (input.pressed('attack')) p.attack = true;
    if (input.pressed('dash')) p.dash = true;
    if (input.pressed('jump')) p.jump = true;
  },
  /** turn toward something Pip interacts with: FP eases the view onto it; TP turns the body (look unchanged) */
  faceSubject(x, y, z, dur = 0.35) {
    const pl = this.player;
    if (this.view.mode === 'fp') this.view.faceTo(x, y, z, { dur });
    else pl.turnTo(Math.atan2(x - pl.pos.x, z - pl.pos.z));
  },
  drinkPotion() {
    const S = this.S;
    if (S.potions <= 0) { this.ui.toast('No potions! Miso sells them.'); sfx('error'); return; }
    if (S.hp >= S.maxHp) { this.ui.toast('Already full of hearts!'); sfx('error'); return; }
    S.potions--; S.hp = S.maxHp;
    sfx('potion');
    this.events.emit(EV.POTION, {});
    const a = this.view.selfAnchor('chest', _a);
    for (let i = 0; i < 14; i++) this.fx.sparkle(a.x, a.y, a.z, pick([0xff9fb6, 0xffffff, 0xfff4a0]), 1, 0.6);
    this.ui.selfFloater('Refreshed!', '#ffb6c8');
  },
  collect(p) {
    if (p.kind === 'seed') return this.giveSeed(p.seedId);
    const S = this.S;
    const a = this.view.selfAnchor('chest', _a);
    if (p.kind === 'gem') S.coins += p.value;
    else if (p.kind === 'heart') S.hp = Math.min(S.maxHp, S.hp + 2);
    this.events.emit(EV.COLLECT, { kind: p.kind, value: p.value });
    if (p.kind === 'gem') {
      sfx('coin');
      this.fx.sparkle(a.x, a.y, a.z, 0xb8fff0, 3, 0.4);
      if (p.value > 1) this.ui.selfFloater('+' + p.value + ' gems', '#c8fbff', 18);
    } else if (p.kind === 'heart') {
      sfx('heart');
      this.fx.sparkle(a.x, a.y, a.z, 0xff9fb6, 4, 0.4);
    }
  },
  /** Pip gets a Starseed: the shipped seed item-get (fanfare, the two lines), from a seed pickup (collect) or at the end
   *  of a Catcher's handover (cutscenes.js); `after` runs when the item-get closes */
  giveSeed(id, after) {
    const S = this.S;
    S.seeds[id] = 1;
    this.player.state = 'item';   // reserve Pip's item-get before EV.COLLECT so any reward beat queues behind the seed box
    this.events.emit(EV.COLLECT, { kind: 'seed' });
    sfx('seed'); sfx('fanfare');
    const left = 3 - progress.found(S);
    this.itemGet(seedBuilt(SEEDS[id].color), SEEDS[id].key, [
      'You got the ' + SEEDS[id].name + '!',
      left > 0 ? 'Bring it to the pedestal by the Great Tree. ' + left + ' more to find!' : 'That\'s all three! Hurry back to the Great Tree!',
    ], after);
    this.save(true);
    this.updateMusic(true);
  },
  /** Talk to a Catcher sitting after its handover (S-005): the placed line once its seed is in the pedestal, else the
   *  `before` lines in turn. A save with a beaten Catcher and no seed (written mid-handover, or migrated from v2–v6
   *  before the seed was picked up) plays its handover scene from its first line instead, so the Starseed is never
   *  missed. The lines are text ids (js/text/en/home.js, S-034). Any other boss sitting after its handover (S-045): a save
   *  with it beaten and its handover unplayed (flag handover:<key>) resumes the scene the same way, else its def's
   *  after.talk lines in turn */
  talkCatcher(b) {
    const S = this.S, id = b.id, T = CATCHER_TALK[id];
    if (S.bosses[id] && !S.seeds[id] && HANDOVER[id]) return this.startHandover(b, { resume: true });
    if (!T) return this.talkSatBoss(b);
    const n = (this.catcherTalks || (this.catcherTalks = {}))[id] || 0;
    const line = S.seeds[id] === 2 ? T.placed[0] : T.before[n % T.before.length];
    if (S.seeds[id] !== 2) this.catcherTalks[id] = n + 1;
    sfx('talk');
    this.ui.say([text(line.t)], { name: BOSSES[id].name, portrait: BOSSES[id].key });
    return true;
  },
  /** Talk to a non-Catcher boss sitting after its handover (S-045): its handover scene from its first line while
   *  handover:<key> is unset, else its def's after.talk lines in turn (a runtime counter, not saved) */
  talkSatBoss(b) {
    const S = this.S, id = b.id, def = b.def, lines = ((def && def.after && def.after.talk) || []).map((l) => (typeof l === 'string' ? { t: l } : l)).filter((l) => condTest(S, l.when ?? null));
    if (def && def.handover && S.bosses[id] && !condTest(S, 'flag:handover:' + id)) return this.startHandover(b, { resume: true });
    if (!lines.length) return false;
    const n = (this.catcherTalks || (this.catcherTalks = {}))[id] || 0;
    this.catcherTalks[id] = n + 1;
    sfx('talk');
    this.ui.say([text(lines[n % lines.length].t)], { name: def.name, portrait: def.portrait || def.model });
    return true;
  },
  /** Use on a napping boss: the rematch (fight.js wakeRematch), after what it has to say first, if its def has something (S-067: after.wake, each line once) */
  wakeBoss(b) {
    const S = this.S, def = b.def, l = ((def && def.after && def.after.wake) || []).find((q) => !condTest(S, 'flag:seen:' + q.t) && condTest(S, q.when ?? null));
    if (!l || !b.rematch || b.state !== 'sleep') return this.wakeRematch(b);
    sfx('talk');
    this.ui.say([text(l.t)], { name: def.name, portrait: def.portrait || def.model, onDone: () => { apply(S, 'set:seen:' + l.t); this.save(true); this.wakeRematch(b); } });
    return true;
  },
  /** item-get: Pip holds the item up. FP never turns the view: the item is presented in front of the eye (viewmodel.js);
   *  TP turns the body to the camera and raises it overhead. o: more of ui.say's options (hold) */
  itemGet(built, portrait, lines, after, o = {}) {
    const pl = this.player;
    pl.state = 'item';
    pl.vel.set(0, 0);
    if (this.view.mode === 'tp') pl.turnTo(this.view.yaw + Math.PI); // TP: show the item to the camera
    this.clearHeldItem();
    const mat = toonMat({ glow: true, glowBase: 0.4, rim: 0.6, lightMin: TV.heldLight });
    const g = meshWithOutline(built, mat, sharedOutline('char'));
    g.traverse((m) => { m.castShadow = false; });
    g.scale.setScalar(1.3);
    setLayer(g, LAYER.BODY);
    pl.held.add(g);
    this.heldItem = g;
    // the burst: over Pip's head in TP; in FP well past the held item (never inside 0.6 m of the eye)
    if (this.view.bodyOut) this.fx.burst(pl.pos.x, pl.pos.y + 1.5, pl.pos.z, 0xfff4a0, 18, 4);
    else { const e = this.view.simEye(_a), f = this.view.forward(); this.fx.burst(e.x + f.x * 1.6, e.y + 0.35, e.z + f.z * 1.6, 0xfff4a0, 18, 4); }
    const ev = { built, portrait, kind: portrait };   // itemDone carries the same payload, so overlapping item-gets stay apart
    this.events.emit(EV.ITEM_GET, ev);
    this.ui.say(lines, { ...o, portrait, onDone: () => { this.clearHeldItem(); pl.state = 'normal'; this.ui.updateHud(this.S); this.events.emit(EV.ITEM_DONE, ev); if (after) after(); if (this.beatQ && this.beatQ.length && !this.ui.dlg && !this.ui.shop && !this.ui.menu && pl.state !== 'item') this.nextBeat(); } });
  },
  /** after the session fade-in: Shellby's intro (new game / intro not done), else the controls card once or a greeting */
  sessionIntro(isNew) {
    const S = this.S;
    if (isNew || !S.introDone) {
      const sh = this.npcs.find((n) => n.id === 'shellby');
      if (!sh) return;
      sh.talkStart();
      this.events.emit(EV.TALK_START, { npc: sh });
      this.faceSubject(sh.pos.x, sh.pos.y + TC.aimPts.npc[0] * sh.height, sh.pos.z, 0.6);
      this.ui.say(introLines(sh.def), { name: sh.name, portrait: sh.key, onDone: () => { sh.talkEnd(); this.events.emit(EV.TALK_END, { npc: sh }); S.introDone = true; this.save(true); if (!S.controlsSeen) this.ui.openControls(false); } });
    } else if (!S.controlsSeen) this.ui.openControls(false);
    else this.ui.toast('Welcome back, Pip!');
  },
  /** run fn after sec of sim time (ticked by the wp4-targeting module's afterStep: holds under menus / the shop, and is
   *  dropped at session start and on the title) */
  later(sec, fn, cancel = null) { const j = { t: sec, fn, cancel }; (this._later || (this._later = [])).push(j); return j; },
  tickLater(dt) {
    const L = this._later;
    if (!L || !L.length) return;
    // compact the list in place (no two filtered arrays per step); the due jobs run after, so a job that schedules
    // another (later) or clears them (clearLater) sees the list as before
    let due = null, j = 0;
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      q.t -= dt;
      if (q.t > 0) L[j++] = q;
      else (due || (due = [])).push(q);
    }
    L.length = j;
    if (due) for (const q of due) { try { q.fn(); } catch (e) { this.modError({ name: 'wp4-later' }, 'fn', e); } }
  },
  clearLater() { if (this._later && this._later.length) { for (const j of this._later) if (j.cancel) j.cancel(); } this._later = []; },
  clearHeldItem() {
    if (this.heldItem) this.heldItem.removeFromParent();
    this.heldItem = null;
    this.player.held.clear();
  },
  interact(t) {
    const o = t.o;
    const pl = this.player;
    pl.endSwing();          // E mid-swing: the swing stops here (talking pauses the world; no hits during it)
    pl.vel.set(0, 0);
    if (t.kind === 'skybell') return this.skyride.board();
    if (t.kind === 'market') return this.market.use(o);
    if (t.kind === 'sled') return this.sled.use(o);   // the sled run's posts and its board (S-158a)
    if (t.kind === 'bench') return this.travel.sit(o.bench);   // S-080, js/travel-mod.js
    if (t.kind === 'vista') return this.vistas.sketch(o);   // S-076 (js/vistas-mod.js): a view, and Hoot's Board
    if (t.kind === 'hootsboard') return this.vistas.read(o);
    if (t.kind === 'mooring') return this.jetty.read(o);   // Nell's note on the old mooring post (S-068b)
    if (t.kind === 'portal') return this.usePortal(o);
    if (t.kind === 'gate') return this.openGate(o);   // S-048: a gate object with a Use verb (gates-mod.js)
    this.faceSubject(t.px ?? t.x, t.py ?? (t.y ?? pl.pos.y) + 0.8, t.pz ?? t.z); // FP eases onto the aim point (NPC face, sign board, lid…)
    this.events.emit(EV.INTERACT, { kind: o instanceof NPC ? (o.def.shop ? 'shop' : 'npc') : o instanceof Boss ? 'guardian' : t.kind === 'reason' || t.kind === 'pouch' ? t.kind : o.kind, target: o });
    if (o instanceof NPC) return this.talkTo(o);
    if (o instanceof Boss) return o.sat ? this.talkCatcher(o) : this.wakeBoss(o);   // a sat Catcher, or a napping rematch guardian (fight.js)
    switch (t.kind === 'reason' || t.kind === 'pouch' ? t.kind : o.kind) {
      case 'reason': { const r = reasonFor(o); if (r) { sfx('talk'); this.ui.say([r.text], {}); } break; }   // a Catcher's reason: no flag, no gems
      case 'sign': sfx('talk'); this.ui.say(o.lines, { name: 'Sign' }); break;
      case 'door':
        // a door with a name of its own (S-090, js/realms/duskwick/tower.js): its line by text id, its effects once the line is read
        sfx('door'); this.ui.say(this.doorLines(o), o.set ? { onDone: () => { apply(this.S, o.set); this.events.emit(EV.TALK_END, { npc: null }); this.save(true); } } : {});
        // S-054: a house door whose portal is offered: its line was heard, so from the next Use on it is the portal
        if (doorPortal(o, this.S, this.talkCtx())) { this.S.flags[doorSeen(o.n)] = true; this.save(true); }
        break;
      case 'well': this.peekWell(o); break;
      case 'harp':
      case 'gardenbell': this.cloudbell.use(o); break;
      case 'chest': { const kept = o.chest.gate && this.keptBy ? this.keptBy(o.chest) : null; if (kept) { sfx('talk'); this.ui.say([text(GATES[kept.type].no)], {}); } else this.openChest(o.chest); break; }   // (S-086a: too dark to see, js/finds-mod.js)
      case 'lever':                                 // a dungeon's reset lever (S-053), locked door / boss door (S-052, js/dungeon-mod.js)
      case 'lock':
      case 'stair':                                 // a stair to another level of the dungeon, or its shut hatch, or its flip's prop (S-060b)
      case 'item':                                  // a thing that lies in one (S-077)
      case 'bigdoor': if (this.dungeonUse) this.dungeonUse(o); break;
      case 'kindle': if (this.kindle) this.kindle(o); break;   // S-057: a lantern or a glowbud door (js/tools/lantern.js)
      case 'pedestal': this.usePedestal(); break;
      case 'bed':                                   // Pip's, in his Nook (S-056a)
      case 'look':                                  // a piece of furniture with a line (S-075b)
      case 'shutdoor': sfx('talk'); this.ui.say([text(o.say)], {}); break;   // a dungeon `D` with a line, while shut
      case 'plaque': { const p = plaqueOf(this.S, o.land); if (p) { sfx('talk'); this.ui.say([p.line], { frame: p.frame }); } break; }   // a keepsake shelf's (S-056b)
      case 'secret': this.findSecret(o); break;   // a keepsake
      case 'curio': sfx('talk'); this.ui.say(o.lines.map((l) => txt(l)), {}); break;   // S-082b: its line or two; no reward, nothing saved
      case 'bottle':
      case 'log': if (this.openLetter) this.openLetter(o); break;   // the Bottle Chain, a Lamp Log (S-075a, js/letters-mod.js)
      case 'scraplamp': this.moteTraces.read(o); break;   // a note signed M (S-090b, js/mote-traces.js)
      case 'scorch': sfx('talk'); this.ui.say([text('mote.scorch')], {}); break;
      case 'shelfbottle': this.ui.openLetter('bottle', o.n); break;   // on the shelf in Pinch's Lamp Room (S-075b): read again, no more
      case 'pouch': this.openPouch(o); break;     // the gem pouch in a cut thornvine ring (S-013)
      default: { const e = errands.forItem(o.kind); if (e && e.how === 'use') this.findErrandItem(e, o); }   // a rainbow shell
    }
  },
  /** Peek into the well: its shipped lines, and from the Lantern on Puddle's side story (S-077, js/content/grotto.js), which the first one begins. What it
   *  begins is saved after its box, as a villager's Talk is */
  peekWell(o) {
    const S = this.S, p = peek(S, this.talkCtx());
    sfx('splash');
    if (!p) { this.ui.say(o.lines, {}); return; }
    if (this.grotto) this.grotto.peeked(p);
    this.ui.say([text(p.t)], { onDone: () => {
      if (!p.first) return;
      apply(S, 'set:' + PEEKED);
      if (this.quests) { this.quests.begin(QUEST); this.quests.step({ type: 'TALK_END' }); }
      this.save(true);
    } });
  },
  /** a door's line: its own by text id, `later.say` once `later.when` holds (S-088, Wickhaven's); at home js/data.js DOOR_LINES, but the second cottage's note is Nell's new one once she is home (I.6, S-066) */
  doorLines(o) {
    if (o.say) return [text(o.later && condTest(this.S, o.later.when) ? o.later.say : o.say)];
    return o.n === 1 && this.S.flags.nellHome && (this.world.realm || HOME_REALM) === HOME_REALM ? [text('home.door.nell.back')] : o.lines;
  },
  /** Use on a portal (S-026, js/portals.js): an open one goes straight into the realm swap (no look assist: the swap sets
   *  the look); a jetty's opens the sea chart (S-068b); a locked one says its locked.say line; one hidden since it was targeted does nothing */
  usePortal(p) {
    const st = portalState(p, this.S, this.talkCtx());
    if (st === 'hidden') return;
    this.events.emit(EV.INTERACT, { kind: 'portal', target: p });
    if (st === 'locked') {
      const y = p.y ?? this.world.ground(p.x, p.z);
      this.faceSubject(p.x, y + 1.1, p.z);
      sfx('error');
      this.ui.say([p.locked.say], {});
      return;
    }
    if (p.how === 'sail') { this.ui.openChart(this.S, (this.world.realm || HOME_REALM)); return; }
    if (!this.realms) return;
    if (p.door != null && !this.realms.refuse()) sfx('door');   // (a refused swap, in mid-air say, opens nothing)
    this.realms.usePortal(p);
  },
  /** the ctx dialogue conditions read (js/cond.js in:, tod:, hour): the realm Pip is in (the save says so only from its next
   *  save on: ?realm=, a save from a realm this build lacks), the current region (at home a
   *  REGIONS index, -1 before the first region check; elsewhere the region's id in the world's own table, S-027, or null)
   *  and the game hour */
  talkCtx() {
    const S = this.S, realm = (this.world && this.world.realm) || HOME_REALM;
    const RS = (this.world && this.world.regions) || [], R = RS[this.curRegion];
    return { realm, region: realm === HOME_REALM ? this.curRegion : R ? R.id : null, hour: ((S && S.tod) || 0) * 24 };
  },
  talkTo(npc) {
    sfx('talk');
    const scene = this.talkScene(npc.id);
    if (scene && this.startNow(scene)) return;   // (S-091: what somebody has to say first is a scene)
    npc.talkStart();
    this.events.emit(EV.TALK_START, { npc });
    const S = this.S;
    // after the last box: his or her shop opens (js/shops.js), or the talk ends; then an errand's villager starts or finishes it
    const after = () => {
      const seller = sellerOf(npc.def);
      if (seller) {
        this.ui.openShop(S, (it) => this.buy(it, seller), () => { npc.talkEnd(); this.events.emit(EV.SHOP_CLOSE, {}); this.events.emit(EV.TALK_END, { npc }); this.ui.updateHud(S); this.save(true); }, seller);
        this.events.emit(EV.SHOP_OPEN, { seller });
      } else { npc.talkEnd(); this.events.emit(EV.TALK_END, { npc }); }
      const e = picked && picked.main.errand === false ? null : errands.forNpc(npc.id);   // (S-068b: his call to the beach is no Talk about the parade)
      if (e && this.state === 'play' && !this.leaving) this.errandTalk(npc, e);
    };
    // an NPC with `talk` (a realm short) speaks from the dialogue tables (js/dialogue.js, S-032b): the picked entry's
    // lines, then its effects. A prepend entry is the one box before the lines: Shellby's myth instalments (S-008) or
    // Hoot's star (S-011b) in the COUNT band, else the villager's memory line for this act (S-012) in the MEMORY band,
    // so an instalment or the star wins and the memory line waits for the next Talk (S-033a/b)
    const picked = npc.def.talk ? pickDialogue(npc.id, S, this.talkCtx()) : null;
    if (picked && picked.lines.length) {
      this.ui.say(textOf(picked), {
        name: npc.name, portrait: npc.def.portrait || npc.key, frame: picked.main.frame,
        onDone: () => {
          const evs = afterTalk(picked, S);
          if (evs.length) this.save(true);
          after();
          this.itemBeats(evs);   // a give: of a beat item shows its item-get (S-035b)
        },
      });
      return;
    }
    // no entry holds: the shipped lines(S). Every home villager has a catch-all entry, so in normal play an NPC with
    // `talk` never gets here; G.debug.dialogue.fallbacks() counts the Talks that do
    if (npc.def.talk) this.dlgFallbacks = (this.dlgFallbacks || 0) + 1;
    this.ui.say(npc.def.lines(S), { name: npc.name, portrait: npc.key, onDone: after });
  },
  /** a talk with an errand's villager ended: start the errand (its items appear) or finish it (the reward, once). A
   *  `follow` errand under way sets the villager following Pip (again after a Continue, which sends him home) */
  errandTalk(npc, e) {
    const S = this.S, res = errands.talk(S, e);
    if (e.follow) npc.setFollow(errands.following(S, e));
    if (!res) return;
    if (res === 'start') {
      this.syncErrands();
      this.ui.toast('✿ ' + e.startToast);
    } else {
      const gems = (e.reward && e.reward.gems) || 0;   // errands.talk already added them to S.coins
      sfx('fanfare');
      this.fx.burst(npc.pos.x, npc.pos.y + 1.2, npc.pos.z, 0xb8fff0, 18, 3);
      for (let i = 0; i < 10; i++) this.fx.sparkle(npc.pos.x, npc.pos.y + 1, npc.pos.z, pick([0xb8fff0, 0xfff4a0, 0xffc8f0]), 1, 0.8);
      if (gems) this.events.emit(EV.COLLECT, { kind: 'gem', value: gems });   // the feed's "+50 gems" line and the gem sound
      this.ui.toast('✿ Errand done: ' + e.name);
      this.ui.updateHud(S);
    }
    this.save(true);
  },
  /** Miso's counter: the guardian plushies Pip bought (S.plushies), from the save */
  syncPlushies() {
    if (!this.scenery.setPlushie) return;
    for (const id of Object.keys(BOSSES)) this.scenery.setPlushie(id, !!this.S && !!this.S.plushies && this.S.plushies[id] === true);
  },
  /** every errand item's scenery from the save: shown while it is out (a `keep` item also once found, in its found look:
   *  a lit lantern), hidden otherwise. `instant`: no warm-up (a session start) */
  syncErrands(instant = true) {
    const W = this.world, S = this.S;
    if (!this.scenery.setErrandItem) return;
    for (const e of ERRANDS) for (const it of W[e.list] || []) {
      this.scenery.setErrandItem(e.item, it.id, !!S && errands.itemShown(S, e, it.id), !!S && errands.itemFound(S, e, it.id), instant);
    }
  },
  /** a new session: a villager who was following (the parade) or walking home is back on his spot, not following;
   *  talking to him picks the parade up again */
  resetErrandNpcs() {
    for (const n of this.npcs) if (n.follow || n.homing) n.resetHome();
  },
  /** Pip finds an errand item: a rainbow shell picked up with Use (it disappears) or a parade lantern lit by walking past
   *  (it warms up and stays lit). Counted and saved at once; the last one sends a parade villager home */
  findErrandItem(e, it) {
    const S = this.S;
    const n = e ? errands.pick(S, e, it.id) : null;
    if (n == null) return false;
    this.scenery.setErrandItem(e.item, it.id, !!e.keep, true, false);
    if (e.how === 'use') {
      sfx('coin');
      this.fx.burst(it.x, it.y + 0.3, it.z, 0xfff4a0, 10, 2);
      for (let i = 0; i < 8; i++) this.fx.sparkle(it.x, it.y + 0.3, it.z, pick([0xff9fb6, 0xfff4a0, 0xa8e4ff, 0xb8ffb0, 0xd8b0ff]), 1, 0.5);
    } else {
      // a soft light-up: a warm chime and a few slow motes (fewer with motion comfort), no flash or burst
      sfx('sparkle', it.paper || { x: it.x, y: it.y + 1.1, z: it.z });
      const k = this.calmFx() ? 2 : 5, c = it.paper || { x: it.x, y: it.y + 1.1, z: it.z };
      for (let i = 0; i < k; i++) this.fx.sparkle(c.x + rand(-0.2, 0.2), c.y + rand(-0.1, 0.3), c.z + rand(-0.2, 0.2), pick([0xfff4a0, 0xffd38a]), 1, 0.25);
    }
    this.ui.selfFloater(e.itemLabel + ' ' + n + '/' + e.count, e.itemColor);
    if (n >= e.count) {
      this.ui.toast('✿ ' + e.allToast);
      const npc = e.follow ? this.errandNpc(e) : null;
      if (npc) npc.goHome();
    }
    this.save(true);
    return true;
  },
  /** Motion comfort is on: errand effects stay calm (fewer motes, no lantern sway) */
  calmFx() { return !!(this.settings && this.settings.get('reduceMotion')); },
  /** the villager an errand belongs to (looked up once) */
  errandNpc(e) {
    const m = this._errandNpcs || (this._errandNpcs = new Map());
    if (!m.has(e.id)) m.set(e.id, this.npcs.find((q) => q.id === e.npc) || null);
    return m.get(e.id);
  },
  /** fixed step: a 'walk' errand item lights when Pip passes within TA.paradeLight m (XZ) of it while its villager
   *  follows close behind (within TA.paradeNear m of Pip). Free play only: never during a talk, a menu or a cutscene */
  tickErrands() {
    const S = this.S, W = this.world, pl = this.player;
    if (!S || !this.playing) return;
    for (const e of ERRANDS) {
      if (e.how !== 'walk' || errands.state(S, e.id) !== 1) continue;
      if (e.follow) {
        const npc = this.errandNpc(e);
        if (!npc || !npc.follow || len2(npc.pos.x - pl.pos.x, npc.pos.z - pl.pos.z) > TA.paradeNear) continue;
      }
      for (const it of W[e.list] || []) {
        if (len2(it.x - pl.pos.x, it.z - pl.pos.z) <= TA.paradeLight && errands.itemOut(S, e, it.id)) this.findErrandItem(e, it);
      }
    }
  },
  /** a soft twinkle over each errand item that is still out within 40 m (rainbow over a shell, warm over an unlit
   *  lantern, fewer with Motion comfort). Called each render frame, skipped while the clock holds or a dialogue is up */
  tickErrandFx(dt) {
    const W = this.world, S = this.S, pl = this.player, calm = this.calmFx();
    this.scenery.calm = calm;   // the lanterns' sway
    if (!S) return;
    this._shellT = (this._shellT || 0) - dt;
    if (this._shellT > 0) return;
    this._shellT = 0.35;
    for (const e of ERRANDS) {
      if (errands.state(S, e.id) !== 1) continue;
      const lantern = e.how === 'walk';
      for (const it of W[e.list] || []) {
        if (!errands.itemOut(S, e, it.id) || Math.abs(it.x - pl.pos.x) > 40 || Math.abs(it.z - pl.pos.z) > 40) continue;
        if (lantern) { const c = it.paper || it; if (Math.random() < (calm ? 0.2 : 0.5)) this.fx.sparkle(c.x + rand(-0.12, 0.12), c.y + rand(-0.12, 0.18), c.z + rand(-0.12, 0.12), pick([0xfff4a0, 0xffe2a8]), 1, 0.25); }
        else this.fx.sparkle(it.x + rand(-0.15, 0.15), it.y + rand(0.35, 0.7), it.z + rand(-0.15, 0.15), pick([0xff9fb6, 0xfff4a0, 0xa8e4ff, 0xb8ffb0, 0xd8b0ff]), 1, 0.3);
      }
    }
  },
  /** the world's keepsakes from the save: the found ones gone (an opened bottle stays, without its cork) */
  syncSecrets() {
    if (this._keepNear) this._keepNear.clear();   // (a new session or land: every shimmer is still to be heard)
    if (!this.scenery.setSecret) return;
    for (const it of this.world.secrets || []) { const s = secrets.get(it.id); this.scenery.setSecret(it.id, !!this.S && secrets.got(this.S, it.id), !!(s && s.keep)); }
  },
  /** Pip reads a keepsake with Use, home's or another land's (S-082b): its lines like a sign, and the first time its gems (the usual gem
   *  feedback) and a save. A found one is no longer offered, so a repeat never happens in play; secrets.find gives 0 then anyway.
   *  "Secret found n/N": N counts the keepsakes of the lands open to players, and of the one he is in */
  findSecret(it) {
    const S = this.S, s = secrets.get(it.id);
    if (!s) return false;
    const gems = secrets.find(S, s.id);
    sfx('talk');
    this.ui.say(s.lines.map((l) => txt(l)), { name: txt(s.name) });
    if (!gems) return false;
    if (s.id === 'bottle') mark(S, 'bottle', 'home:12');   // it is Bottle 12 of the chain (S-075a): in the Lore tab at once, its lines and toast as shipped
    this.scenery.setSecret(s.id, true, !!s.keep);
    sfx('sparkle', { x: it.x, y: it.y + 0.3, z: it.z });
    const k = this.calmFx() ? 3 : 8;
    for (let i = 0; i < k; i++) this.fx.sparkle(it.x + rand(-0.15, 0.15), it.y + rand(0.15, 0.45), it.z + rand(-0.15, 0.15), pick([0xfff4a0, 0xb8fff0, 0xffc8f0]), 1, 0.5);
    this.events.emit(EV.COLLECT, { kind: 'gem', value: gems });   // the feed's "+25 gems" line and the gem sound
    const here = this.world.realm || HOME_REALM, { n, total } = secrets.tally(S, (id) => id === here || reachable(S, REALMS, id));   // (S-091: a land across the sea once he may sail there)
    this.ui.selfFloater('Secret found ' + n + '/' + total, '#c8fbff');   // the gems are the feed's (EV.COLLECT)
    this.ui.updateHud(S);
    this.save(true);
    return true;
  },
  /** S-013: Pip opens the gem pouch in a cut thornvine ring (W.thorns) with Use: its gems once (S.chests[id], like a
   *  chest, though it is no W.chests entry), the chest sound, the usual gem feedback (the feed's line from EV.COLLECT;
   *  in TP a floater over the pouch) and a save. The pouch then shows open */
  openPouch(it) {
    const S = this.S, gems = (it && it.cache && it.cache.gems) || 0;
    if (!S || !it || S.chests[it.id] || !thornCut(S, it.id)) return false;
    S.chests[it.id] = true;
    S.coins = (S.coins || 0) + gems;
    sfx('chest');
    if (this.scenery.setPouch) this.scenery.setPouch(it.id, true);
    this.fx.burst(it.x, it.y + 0.5, it.z, 0xbff6ff, 10, 2.5);
    if (this.view.bodyOut) this.ui.floater(_v.set(it.x, it.y + 0.8, it.z), '+' + gems + ' gems!', '#bff6ff', 22);
    else this.ui.selfFloater('+' + gems + ' gems!', '#bff6ff', 22);
    this.events.emit(EV.COLLECT, { kind: 'gem', value: gems });   // the feed's "+15 gems" line and the gem sound
    this.ui.updateHud(S);
    this.save(true);
    return true;
  },
  /** a faint twinkle over each keepsake not found yet, only within TUNE.combat.secretFx m (a secret from afar), fewer
   *  with Motion comfort; another land's (S-082b) also shimmers, two notes, once as Pip comes that near (home's four are as they
   *  shipped). Called with tickErrandFx (each render frame, skipped while the clock holds or a dialogue is up) */
  tickSecretFx(dt) {
    const W = this.world, S = this.S, pl = this.player, R = TC.secretFx || 6;
    if (!S || !(W.secrets && W.secrets.length)) return;
    this._secretT = (this._secretT || 0) - dt;
    if (this._secretT > 0) return;
    this._secretT = 0.4;
    const calm = this.calmFx(), near = this._keepNear || (this._keepNear = new Set());
    for (const it of W.secrets) {
      const d = secrets.got(S, it.id) ? Infinity : len2(it.x - pl.pos.x, it.z - pl.pos.z);
      if (d > R + TC.secretRearm) near.delete(it.id);
      if (d > R) continue;
      if (!near.has(it.id) && keepsakeRealm(it.id) !== HOME_REALM) { near.add(it.id); sfx('keepShimmer', { x: it.x, y: it.y + 0.3, z: it.z, vol: 1.6 }); }
      if (Math.random() < (calm ? 0.25 : 0.7)) this.fx.sparkle(it.x + rand(-0.15, 0.15), it.y + rand(0.3, 0.6), it.z + rand(-0.15, 0.15), pick([0xfff4a0, 0xb8fff0]), 1, 0.25);
    }
  },
  /** row `it` of `seller`'s shop is bought: paid for, given → what he or she says. Kept by the save when the counter closes (talkTo) */
  buy(it, seller = 'miso') {
    const S = this.S;
    S.coins -= it.price;
    let msg = '';
    if (seller !== 'miso') {   // S-092 (js/shops.js)
      const got = SHOPS[seller].buy(it, S);
      if (got.fanfare) sfx('fanfare');
      this.ui.updateHud(S);
      return got.say;
    }
    if (it.id === 'potion') { S.potions++; msg = 'A potion! Bottoms up, later.'; }
    if (it.id === 'heart') { S.shopHeart = true; S.maxHp = Math.min(CFG.maxHp, S.maxHp + 2); S.hp = S.maxHp; msg = 'Max hearts +1! Purr-fect.'; sfx('fanfare'); }
    if (it.id === 'sword') { S.swordLevel = 2; this.player.setSword(2); this._sceneDirty = true; msg = 'The Shiny Sword! Swish swish~'; sfx('fanfare'); }
    if (it.key) { S.plushies = { ...(S.plushies || {}), [it.key]: true }; this.scenery.setPlushie(it.key, true); this._sceneDirty = true; msg = it.got; sfx('fanfare'); }   // data.js plushieRows: a guardian's sits on Miso's counter at once (one with no spot there: none shows)
    this.ui.updateHud(S);
    return msg;
  },
  openChest(c) {
    const S = this.S;
    if (S.chests[c.id] || c._opening) return;
    c._opening = true;                 // in its lid beat: not offered again; S.chests is set only with the reward
    // a dungeon chest (S-052, js/dungeon-mod.js) is the interior kit's: it poses its own lid; home's are the scenery's
    if (c.setOpen) c.setOpen(true); else this.scenery.setChestOpen(c.id, true);
    sfx('chest');
    this.events.emit(EV.CHEST_OPEN, { chest: c, opening: true });
    this.fx.burst(c.x, c.y + 0.8, c.z, 0xfff4a0, 16, 3);
    this.player.frozen = true;
    // the lid's beat: 420 ms of sim time (pauses with the world), then the reward. A beat that never finishes (Save & Quit
    // during it, a session change) grants nothing and leaves the chest closed in the save, so a heart container is never
    // saved as taken without its max-heart bonus
    this.later(0.42, () => {
      c._opening = false;
      this.player.frozen = false;
      if (this.state !== 'play' || this.leaving) return;
      // what a scene gives (S-067, js/scenes.js `chest`): it starts before the chest counts as open, and until its end nothing is saved, so a player who quits
      // in the middle finds the chest shut again. Should something else have the stage, the lid falls shut and the next Use opens it
      const scene = this.chestScene(c);
      if (scene && !this.startNow(scene)) { if (!c.setOpen) this.scenery.setChestOpen(c.id, false); return; }
      S.chests[c.id] = true;
      if (scene) return;
      const prize = c.reward ? null : prizeIn(c.id);
      if (prize) this.givePrize(prize);   // S-086a: one of a land's three prize chests
      else if (c.reward) c.reward(this);   // a dungeon's story chest: the map, the Chime Stone, the Root Key, a `$` item (S-052)
      else if (c.kind === 'heart') {
        sfx('fanfare');
        S.maxHp = Math.min(CFG.maxHp, S.maxHp + 2);
        S.hp = S.maxHp;
        this.itemGet(heartContainerBuilt(), 'heart_container', ['You found a Heart Container!', 'Your max hearts grew by one, and you feel all warm and full.'], () => this.ui.bumpHearts());
      } else {
        const n = Math.max(2, Math.round(c.amount / 5));
        for (let i = 0; i < n; i++) this.pickups.push(new Pickup('gem', c.x, c.z, { value: 5, vy: rand(5, 8), spread: rand(1, 2.4), dir: c.dng ? c.rot : null, owed: true }));   // (a dungeon's stands against a wall: out of its front)
        // TP: over the lid; FP: the feed (a world floater rises out of the eye-level view within a fraction of a second)
        if (this.view.bodyOut) this.ui.floater(_v.set(c.x, c.y + 0.9, c.z), '+' + n * 5 + ' gems!', '#bff6ff', 22);
        else this.ui.selfFloater('+' + n * 5 + ' gems!', '#bff6ff', 22);
      }
      if (this.quests) this.quests.step({ type: 'CHEST_OPEN', chest: c });
      this.save(true);
    }, () => { c._opening = false; this.player.frozen = false; });
  },
  /** a prize chest's one thing (js/content/prizes.js): Pip's, with its item-get in its own words */
  givePrize(p) {
    give(this.S, p.item, 1);
    sfx('fanfare');
    this.itemGet(builtFor(p.item), portraitOf(item(p.item)), prizeLines(p));
  },
  usePedestal() {
    const S = this.S;
    const carried = SEED_ORDER.filter((id) => S.seeds[id] === 1);
    const placed = progress.placed(S);
    if (!carried.length) {
      if (S.flags.wennaAwake) return this.talkWenna();
      if (placed >= 3) this.ui.say(['The three Starseeds hum happily in their sockets. The Great Tree is thriving!'], { name: 'Pedestal' });
      else this.ui.say(['A mossy stone pedestal with three little star-shaped sockets.', placed + ' of 3 Starseeds are home. ' + (placed === 0 ? 'The grumpy guardians still have them...' : 'Find the rest, Pip!')], { name: 'Pedestal' });
      return;
    }
    this.startPlace(carried);   // cutscenes.js: staging, camera and the placing itself
  },
  /** Talk at the pedestal once Wenna is awake (S-065, js/content/wenna.js): her line for where the story stands, in her frame.
   *  The first Talk of a game night opens with the night line (which night, and her last line: runtime only, js/wenna-mod.js
   *  forgets both with the session). What the Talk changes is saved after the last box, as a villager's is. Where her face is
   *  in sight (wennaFace) the look goes up to it, over the seeds, and comes back down to the pedestal after, unless the player
   *  has turned WENNA_LOOK.give from it meanwhile; elsewhere it stays on the pedestal */
  talkWenna() {
    const S = this.S, pick = wennaPick(S, this.wennaLast), night = wennaNight(S, this.talkCtx().hour);
    const view = this.view, P = this.world.pedestal, face = this.wennaFace(_v);
    if (face) view.faceTo(face.x, face.y, face.z, { dur: 0.6, hold: Infinity, give: WENNA_LOOK.give * D2R });
    const up = view.assist;
    const lines = [text(wennaText(pick.line))];
    if (night !== null && night !== this.wennaNight) lines.unshift(text('home.wenna.night'));
    sfx('talk');
    this.ui.say(lines, {
      name: wennaName(S), frame: 'wenna',
      onDone: () => {
        if (night !== null) this.wennaNight = night;
        this.wennaLast = pick.line;
        wennaTold(S, pick.line);
        this.save(true);
        if (face && view.assist === up) view.faceTo(P.x, P.y + P.top, P.z, { dur: 0.4, give: Infinity });
      },
    });
  },
  /** Wenna's face, when the look may go up to it from where Pip stands → out, or null. It looks out over the pedestal: from
   *  beside or behind that there is only bark to see, a long turn away. Motion comfort and "Look at whoever is talking" off
   *  leave the look alone */
  wennaFace(out) {
    const s = this.settings, P = this.world.pedestal, T = this.world.greatTree, p = this.player.pos;
    if (s.get('dialogueLookAt') === false || s.get('reduceMotion') || !T || !this.sceneAnchor(null, 'w:greatTree.face', out)) return null;
    const from = (a, b) => Math.abs(angDiff(a, b)) <= WENNA_LOOK.cone * D2R;
    return from(yawOf(P.x - T.x, P.z - T.z), yawOf(p.x - P.x, p.z - P.z)) && from(this.view.yaw, yawOf(out.x - p.x, out.z - p.z)) ? out : null;
  },
};
