// Pinch's Lighthouse in the page (S-075b; js/realms/interiors/lighthouse.js, js/lighthouse-mod.js, js/dungeon-mod.js climb): part of the
// `collect` suite (js/debug/tests/collect.js): its door on the Sunny Shores, the stair between its rooms, the bottle shelf, the
// great lamp and the cameras. The `realm` suite has its budgets, fog and leaks.
import * as THREE from 'three';
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { shapeDist } from '../../world-collide.js';
import { BOTTLES } from '../../content/letters.js';
import { BOTTLE_SHELF, BOTTLE_SLOTS } from '../../content/lighthouse.js';
import { GLASS } from '../../props-interior-lighthouse.js';
import { nightAmount } from '../../sky.js';
import { has, t as say } from '../../text/index.js';

/** a text, '' when the game does not have it */
const text = (id) => (has(id) ? say(id) : '');
const _m = new THREE.Matrix4(), _c = new THREE.Color();
const feed = (ui) => ui.feed.lines.filter((l) => !l.out).map((l) => l.e.textContent);
const label = (game) => (game.target ? game.target.label : null);
const mod = (game, name) => game.modules.find((m) => m && m.name === name);
/** the centre of a tile: of l1 (c, r), of l2 (its own c, r) */
const l1 = (c, r) => [2 * c - 15, 2 * r - 15], l2 = (c, r) => [2 * c + 3, 2 * r - 15];

/** frames until a swap (and its fades) are over */
async function settle(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) {
    if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0));
  }
  t.frames(2);
}
/** the save act1-bloomed Continued at home with these flags, noon, first person */
async function bloomed(t, flags = {}, more = {}) {
  const { game, D } = t;
  if (game.realms.id !== 'home') await D.realm('home');
  const S = await (await fetch(new URL('../../../tests/fixtures/saves/act1-bloomed.json', import.meta.url))).json();
  D.loadSave({ ...S, flags: { ...S.flags, ...flags }, ...more });
  await settle(t);
  if (game.ui.dlg) t.dlgDone();
  D.setTime(12); D.freezeTime(true); D.freezeAI(true); D.god(true); D.setView('fp', { instant: true });
  t.frames(2);
}
/** Pip inside, in room l1 or l2 → its World */
async function inside(t, room = 'l1') {
  const { game, D } = t;
  const r = game.realms.id === 'lighthouse' ? null : await D.realm('lighthouse');
  if (!t.ok(game.realms.id === 'lighthouse', 'in the lighthouse', r)) throw new Error('not in the lighthouse: ' + JSON.stringify(r));
  D.setView('fp', { instant: true });
  const [x, z] = room === 'l1' ? l1(3, 5) : l2(2, 4);
  D.teleport(x, z, Math.PI, 0); t.frames(3);
  return game.world;
}
/** Pip `d` m before the shelf's slot n, looking at its bottle */
function before(t, n, d = 1.1) {
  const { D, view, game } = t, f = game.world.furniture.find((q) => q.piece === 'lh_shelf'), s = BOTTLE_SLOTS[n - 1], x = f.x + s.x, z = f.z + BOTTLE_SHELF.d + d;
  D.teleport(x, z, Math.PI, 0); t.frames(2);
  D.teleport(x, z, Math.PI, Math.atan2(f.y + s.y + 0.2 - view.eye.y, d + BOTTLE_SHELF.d / 2)); t.frames(3);
}
/** the size and the tint slot n's bottle is drawn with */
function bottle(game, n) {
  const sl = mod(game, 'dungeon').view.kit.slots['bottle:' + n][0];
  sl.mesh.getMatrixAt(sl.i, _m); sl.mesh.getColorAt(sl.i, _c);
  return { s: _m.getMaxScaleOnAxis(), y: _m.elements[13], tint: '#' + _c.getHexString() };
}
/** Use on what Pip looks at, and the swap it starts, to its end */
async function use(t) { t.press('interact'); t.frames(1); await settle(t); }
/** where Pip's middle is across the picture, -1 (left edge) to 1, on a screen of this shape (default: this one), once the
 *  third-person camera has settled over the shoulder s */
function across(t, s, w = innerWidth, h = innerHeight) {
  const { game, view, settings } = t, p = game.player.pos;
  settings.set('tpShoulder', s); view.onResize(w, h); view.snap(); t.frames(90);
  const x = new THREE.Vector3(p.x, p.y + 0.5, p.z).project(game.camera).x;
  settings.set('tpShoulder', 'right'); view.onResize(innerWidth, innerHeight); view.snap(); t.frames(1);
  return +x.toFixed(2);
}
const climb = (t) => { t.press('interact'); for (let i = 0; i < 90; i++) { t.frames(1); if (i > 2 && !t.game.trans) break; } t.frames(2); };

export const lighthouseTests = [
  ['the lighthouse door: as shipped until lanternGot, then Enter · Pinch\'s Lighthouse, in by the door and back onto the sand in under 100 ms, the name card once', async (t) => {
    const { game, D } = t, cards = [], banner = game.ui.showBanner, events = [];
    await bloomed(t);
    // s: the doorstep, 1.5 m before the door, where the prompt is; he comes out further on (sp), where a camera behind him has room
    const W = game.world, sp = W.spawns.lighthouse_door, door = W.portals.find((p) => p.id === 'home:lighthouse'), s = { x: door.x + Math.sin(door.facing) * 1.5, z: door.z + Math.cos(door.facing) * 1.5, facing: door.facing }, at = (pitch) => { D.teleport(s.x, s.z, s.facing + Math.PI, pitch); t.frames(4); };
    const off = game.events.on(EV.REALM, (e) => events.push(e));
    game.ui.showBanner = function (...a) { cards.push(a.slice(0, 2).join(' / ')); return banner.apply(this, a); };
    try {
      for (const q of [s, sp]) t.ok(W.walkable(q.x, q.z) && W.hAt(q.x, q.z) > 0, 'its doorstep and where he comes out are dry sand', [q.x, q.z]);
      at(0);
      t.ok(!game.interactables([]).some((c) => c.o === door), 'nothing new at the door', label(game));
      at(0.45);
      t.eq(label(game), 'Look · Chalk marks', 'only Pinch\'s chalk marks, higher up');
      D.flags.set('lanternGot', true);
      for (const mode of ['tp', 'fp']) {   // walking up to it with the look a session starts with, as far as it lets him
        D.setView(mode, { instant: true });
        D.teleport(s.x + Math.sin(s.facing) * 3, s.z + Math.cos(s.facing) * 3, s.facing + Math.PI, game.defaultPitch()); t.frames(5);
        D.move(0, 1); t.frames(90); D.move(0, 0); t.frames(20);
        t.eq(label(game), 'Enter · Pinch\'s Lighthouse', mode + ': the prompt, up against the door');
        D.teleport(s.x, s.z, s.facing + Math.PI, game.defaultPitch()); t.frames(40);
        t.eq(label(game), 'Enter · Pinch\'s Lighthouse', mode + ': and on the doorstep');
      }
      // the marks can still be read: from the doorstep, up against the door or to a side of it, he has only to look up at them, and
      // looking level again there is the door
      const sin = Math.sin(s.facing), cos = Math.cos(s.facing), RAD = Math.PI / 180, looks = [];
      for (const mode of ['tp', 'fp']) for (const [near, side] of [[0, 0], [0.6, 0], [0.9, 0], [0, 0.6], [0, -0.6], [0.6, 0.5], [0.6, -0.5]]) {
        const where = `${mode}, ${near} m nearer, ${side} m aside: `, x = s.x - sin * near + cos * side, z = s.z - cos * near - sin * side, yaw = Math.atan2(door.x - x, door.z - z), from = Math.round(game.defaultPitch() / RAD);
        D.setView(mode, { instant: true });
        D.teleport(x, z, yaw, from * RAD); t.frames(30);
        t.eq(label(game), 'Enter · Pinch\'s Lighthouse', where + 'level, the door');
        let up = null;
        for (let p = from; p <= 45 && up === null; p++) { game.view.setLook(yaw, p * RAD); t.frames(3); if (label(game) === 'Look · Chalk marks') up = p; }
        looks.push([mode, near, side, up]);
        t.ok(up !== null && up > 4, where + `looking up, the marks (from ${up} degrees)`);
        for (let p = up || 45; p >= from; p--) { game.view.setLook(yaw, p * RAD); t.frames(3); }
        t.eq(label(game), 'Enter · Pinch\'s Lighthouse', where + 'and the door again');
      }
      t.note('marks from (degrees up)', looks);
      D.setView('fp', { instant: true });
      at(0.45);
      t.eq(label(game), 'Look · Chalk marks', 'looking up at the marks');
      at(0);
      t.eq(label(game), 'Enter · Pinch\'s Lighthouse', 'looking level again, the door');
      // S-087: what home builds again as he comes back (the arenas' vines, the sled run) it does not work out again: a third of the swap was that
      const sled = game.modules.find((m) => m.name === 'sled'), shapes = () => [...Object.values(game.vines).flatMap((v) => v.g.children), ...sled.halves.flatMap((h) => [h.strip, ...h.post.children])], first = shapes().map((o) => [o, o.geometry]);
      await use(t);
      const N = game.world, e = N.spawns.entry, p = game.player.pos;
      if (!t.eq(game.realms.id, 'lighthouse', 'Use took Pip in')) return;
      t.ok(Math.hypot(p.x - e.x, p.z - e.z) < 0.05 && Math.abs(Math.abs(game.view.yaw) - Math.PI) < 0.1, 'at the entry, looking in', [p.x, p.z]);
      t.ok(events.at(-1).how === 'door' && game.realms.resident === W, 'by the door; home waits outside');
      t.frames(90);
      const X = N.portals.find((q) => q.id === 'lighthouse:exit');
      const out = async () => { D.teleport(X.x, X.z - 1.6, 0, 0); t.frames(3); t.eq(label(game), 'Enter · Starseed Isle', 'the prompt at the way out'); await use(t); };
      await out();
      const last = game.realms.last;
      t.ok(game.world === W && last.genMs === 0, 'the same home, nothing generated', last);
      t.ok(Math.hypot(p.x - sp.x, p.z - sp.z) < 0.05, 'on the sand before it', [p.x, p.z]);
      const again = shapes();
      t.ok(first.length >= 10 && again.length === first.length && again.every((o, i) => o !== first[i][0] && o.geometry === first[i][1]), 'new vines and a new sled run, of the shapes they had', [first.length, again.length]);
      const mine = () => cards.filter((c) => /^Pinch's Lighthouse/.test(c)).join('|');
      t.eq(mine(), 'Pinch\'s Lighthouse / Mind the stairs', 'its name card');
      at(0); await use(t); t.frames(60);
      t.ok(game.realms.id === 'lighthouse' && mine().split('|').length === 1, 'in again: no second card', mine());
      t.ok(t.G.audio.track() === 'nook' && t.G.audio.info().bed === 'nook', 'the little houses\' music and room bed', [t.G.audio.track(), t.G.audio.info().bed]);
      const back = [last.ms];   // (the quickest of up to three: other work on the machine shows in one)
      while (back.length < 3 && Math.min(...back) >= 100) { await out(); back.push(game.realms.last.ms); at(0); await use(t); }
      t.note('back', back);
      t.ok(Math.min(...back) < 100, `back at the door in ${Math.min(...back)} ms < 100`, back);
    } finally { off(); game.ui.showBanner = banner; D.flags.set('lanternGot', null); if (game.realms.id !== 'home') await D.realm('home'); }
  }],

  ['the stair: Climb · Stairs up from the Keeper\'s Room and down from the Lamp Room with a fade; solid, slid round, never fallen into; shut by its `when`; left mid-climb or upstairs, a Continue is where Pip was', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await bloomed(t, { lanternGot: true });
    const W = await inside(t), up = W.dungeon.ents['l1:^1'], down = W.dungeon.ents['l2:^1'], room = () => { const r = W.roomAt(p.x, p.z); return r < 0 ? null : W.dungeon.rooms[r].id; };
    try {
      const [ux, uz] = l1(4, 3), [dx, dz] = l2(2, 4);
      const face = (x, z, e, pitch) => { D.teleport(x, z, Math.atan2(e.x - x, e.z - z), pitch); t.frames(3); };
      for (const mode of ['tp', 'fp']) { D.setView(mode, { instant: true }); face(ux, uz, up, -0.05); t.eq(label(game), 'Climb · Stairs', mode + ': the prompt at the foot'); }
      // solid: walked at from every side Pip stops at it or slides off, and is never inside
      const box = (e) => W.solids.find((c) => c.id === e.id);
      for (const [e, sides] of [[up, [[0, 1], [1, 0], [-1, 0], [0, -1]]], [down, [[0, -1], [1, 0], [-1, 0]]]]) for (const [sx, sz] of sides) {
        let near = 9;
        const go = (off, hop) => {
          D.teleport(e.x + sx * 1.7 + sz * off, e.z + sz * 1.7 + sx * off, Math.atan2(-sx, -sz), 0); t.frames(1);
          D.move(0, 1); t.frames(12); if (hop) t.press('jump');
          for (let i = 0; i < 60; i++) { t.frames(1); near = Math.min(near, shapeDist(box(e), p.x, p.z)); }
          D.move(0, 0); t.frames(2);
        };
        go(0, false); go(0, true);
        t.ok(near > 0.25 && Math.abs(p.y - e.y) < 0.05, `${e.id} from (${sx}, ${sz}): never inside, not even with a hop (${near.toFixed(2)} m)`, [p.x, p.y, p.z]);
      }
      for (const s of [-1, 1]) {   // at a corner he slides on
        D.teleport(up.x + s * 0.8, up.z + 1.6, Math.PI, 0); t.frames(1);
        D.move(s * 0.5, 0.85); t.frames(70); D.move(0, 0); t.frames(1);
        t.ok(p.z < up.z + 0.4, `past its ${s < 0 ? 'left' : 'right'} corner he slides on (z ${p.z.toFixed(2)})`, [p.x, p.z]);
      }
      // up
      face(ux, uz, up, -0.05);
      const heard = [], play = t.G.audio.sfx;
      t.G.audio.sfx = function (n, ...r) { heard.push(n); return play.call(this, n, ...r); };
      let mid = null;
      t.press('interact');
      for (let i = 0; i < 90 && (i < 3 || game.trans); i++) { t.frames(1); D.move(0, 1); if (game.trans && game.trans.phase === 'in' && !mid) mid = i; }
      D.move(0, 0); t.G.audio.sfx = play;
      t.near(mid / 60, 0.35, 0.06, 'dark after 0.35 s');
      t.ok(room() === 'l2' && Math.hypot(p.x - dx, p.z - dz) < 0.1 && Math.abs(p.y - 3.2) < 0.02, 'he steps off in the Lamp Room', [p.x, p.y, p.z]);
      t.ok(Math.abs(Math.abs(game.view.yaw) - Math.PI) < 0.05, 'looking at the lamp and the shelf', game.view.yaw);
      t.ok(heard.filter((n) => n === 'step_wood').length >= 3, 'his steps on the treads', heard);
      t.frames(3);
      t.ok(game.S.dungeons.lighthouse.rooms.l1 && game.S.dungeons.lighthouse.rooms.l2, 'both rooms on the map card');
      // down, in both cameras; in third person he is in the picture as he steps off, on a wide screen and on a phone, over either shoulder
      const seen = (end) => {
        const at = [[1280, 720], [390, 844], [360, 640]].flatMap(([w, h]) => ['right', 'left', 'center'].map((s) => across(t, s, w, h)));
        t.note(end, at);
        t.ok(at.every((x) => Math.abs(x) <= 0.6), `${end}: Pip is in the picture (his middle within 0.6 of its middle)`, at);
      };
      for (const mode of ['tp', 'fp']) {
        D.setView(mode, { instant: true });
        face(dx, dz, down, mode === 'fp' ? -0.45 : -0.2);
        t.eq(label(game), 'Climb · Stairs', mode + ': the prompt at the well');
        climb(t);
        t.ok(room() === 'l1' && Math.hypot(p.x - ux, p.z - uz) < 0.05 && Math.abs(game.view.yaw + Math.PI / 2) < 0.05, mode + ': down again, looking across the room', [p.x, p.z, game.view.yaw]);
        if (mode === 'tp') seen('down');
        face(ux, uz, up, -0.05); climb(t);
        t.eq(room(), 'l2', mode + ': and up');
        if (mode === 'tp') seen('up');
      }
      // Save & Quit in the middle of the fade: nobody is moved, and the next climb works
      D.setView('fp', { instant: true });
      face(dx, dz, down, -0.45);
      t.press('interact'); t.frames(6);
      t.ok(!!game.trans && room() === 'l2', 'on his way');
      game.saveAndQuit();
      for (let i = 0; i < 200 && game.state === 'play'; i++) t.frames(1);
      const S = structuredClone(store.get(SAVE_KEY));
      t.ok(game.state !== 'play' && S.realm.id === 'lighthouse' && Math.hypot(S.px - dx, S.pz - dz) < 0.1, 'the save has him upstairs', [S.realm, S.px, S.pz]);
      D.loadSave(S); await settle(t); if (game.ui.dlg) t.dlgDone();
      D.freezeTime(true); D.god(true); D.setView('fp', { instant: true }); t.frames(3);
      const V = game.world;
      t.ok(game.realms.id === 'lighthouse' && V.dungeon.rooms[V.roomAt(p.x, p.z)].id === 'l2' && Math.hypot(p.x - dx, p.z - dz) < 0.3 && Math.abs(p.y - 3.2) < 0.02, 'Continue: upstairs, where he was', [p.x, p.y, p.z]);
      face(dx, dz, down, -0.45); climb(t);
      t.ok(V.dungeon.rooms[V.roomAt(p.x, p.z)].id === 'l1', 'and the stair still takes him down', [p.x, p.z]);
      // a stair with a condition (the dungeons' hatches) is offered only while it holds
      const e = V.dungeon.ents['l1:^1'];
      e.when = 'flag:test:stair'; t.frames(2); face(ux, uz, e, -0.05);
      t.eq(label(game), null, 'shut: no prompt');
      D.flags.set('test:stair', true); t.frames(2); face(ux, uz, e, -0.05);
      t.eq(label(game), 'Climb · Stairs', 'its condition met: the prompt');
      D.flags.set('test:stair', null); delete e.when; t.frames(2);
      t.eq(mod(game, 'dungeon').view.chunks.reduce((n, c) => n + ((c[3] || c[0].geometry.index).count - c[0].geometry.index.count) / 3, 0), 8, 'the well is cut out of the floor, and nothing else');
    } finally { D.move(0, 0); D.flags.set('test:stair', null); await D.realm('home'); }
  }],

  ['the bottle shelf: slot 12 from home:12, slot 1 once duskwick:1 is found, nothing in the rest; Read · Bottle n opens each letter again, twelve slots each told from its neighbours in both cameras', async (t) => {
    const { game, ui, D } = t;
    await bloomed(t, { lanternGot: true }, { collect: { bottle: { 'home:12': true } } });
    await inside(t, 'l2');
    const S = game.S, state = () => D.lighthouse.state();
    try {
      t.frames(20);
      t.eq(JSON.stringify([state().slots, state().read]), '[[12],[12]]', 'one bottle, Shellby\'s');
      t.ok(BOTTLE_SLOTS.every(({ n }) => (n === 12 ? bottle(game, n).s > 0.9 && bottle(game, n).y > 3.5 : bottle(game, n).s < 0.01 && bottle(game, n).y < 0)), 'drawn in slot 12 and nowhere else', BOTTLE_SLOTS.map(({ n }) => bottle(game, n).s));
      before(t, 1);
      t.eq(label(game), null, 'an empty slot says nothing');
      before(t, 12);
      t.eq(label(game), 'Read · Bottle 12', 'the prompt');
      const lines = feed(ui).length, was = JSON.stringify(S.collect), gems = S.coins;
      for (let i = 0; i < 2; i++) {
        t.press('interact'); t.frames(2);
        const s = ui.letterEl.querySelector('.lsheet');
        t.ok(ui.menu === 'letter' && /\bhand_shellby\b/.test(s.className) && s.querySelector('.ltext').textContent === text('lore.bottle.12.body'), 'Shellby\'s letter, in his hand', [ui.menu, s && s.className]);
        t.frames(20); t.press('interact'); t.frames(3);
        t.eq(ui.menu, null, 'folded up again');
      }
      t.ok(feed(ui).length === lines && JSON.stringify(S.collect) === was && S.coins === gems, 'read again, and nothing more: no toast, nothing found twice, no gems', feed(ui));
      // Oona's: found, but this build may not have its text yet
      ui.letter.art = {};
      S.collect.bottle['duskwick:1'] = true; t.frames(20);
      t.eq(JSON.stringify(state().slots), '[1,12]', 'a second bottle stands in slot 1');
      t.ok(ui.letter.art.bottle, 'and the letter paper is asked for before it is read', ui.letter.art);
      const here = !!text('lore.bottle.1.body');
      t.eq(state().read.includes(1), here, 'to be read only once its letter is in the game');
      before(t, 1);
      t.eq(label(game), here ? 'Read · Bottle 1' : null, 'and offered only then');
      // the whole chain (test letters planted out of the way)
      for (const b of BOTTLES) { S.collect.bottle[b.key] = true; D.collect.place('bottle', b.n, ...l1(1, 1)); }
      t.frames(20);
      t.eq(state().read.length, 12, 'the whole chain stands there');
      for (const b of BOTTLES) t.ok(bottle(game, b.n).s > 0.9 && bottle(game, b.n).tint === b.paper, `bottle ${b.n} is tinted with its paper`, bottle(game, b.n));
      for (const b of BOTTLES) { before(t, b.n); t.eq(label(game), 'Read · Bottle ' + b.n, 'fp: slot ' + b.n); }
      // from one spot in the middle, by turning the look alone
      const f = game.world.furniture.find((q) => q.piece === 'lh_shelf'), wrong = [];
      for (const mode of ['fp', 'tp']) {
        D.setView(mode, { instant: true });
        for (const s of BOTTLE_SLOTS) {
          const z = f.z + BOTTLE_SHELF.d + (mode === 'fp' ? 1.2 : 0.8);
          D.teleport(f.x, z, Math.PI, 0); t.frames(20);
          D.aimAt(f.x + s.x, f.y + s.y + 0.2, f.z + BOTTLE_SHELF.d); t.frames(20);
          if (label(game) !== 'Read · Bottle ' + s.n) wrong.push([mode, s.n, label(game)]);
        }
      }
      t.eq(JSON.stringify(wrong), '[]', 'each slot found by looking at it');
      D.setView('fp', { instant: true });
      before(t, 1); t.press('interact'); t.frames(2);
      t.ok(ui.menu === 'letter' && /\bhand_oona\b/.test(ui.letterEl.querySelector('.lsheet').className), 'Oona\'s letter opens', ui.menu);
      ui.closeMenu(true); t.frames(2);
      // a wiped save: the shelf follows
      delete S.collect.bottle['duskwick:1']; t.frames(20);
      t.ok(!state().slots.includes(1) && bottle(game, 1).s < 0.01, 'what the save no longer has is gone');
    } finally { if (ui.menu) ui.closeMenu(true); D.collect.clear(); await D.realm('home'); }
  }],

  ['the great lamp burns as it does outside: at night, and by day until Nell is home; lit it turns and lights the room, out it does neither; the hammock and the ship say their lines', async (t) => {
    const { game, D } = t;
    await bloomed(t, { lanternGot: true, nellHome: true });
    await inside(t, 'l2');
    try {
      const st = () => D.lighthouse.state(), rec = () => game.world.lamps.find((l) => l.id === 'l2:O1').power, glow = () => mod(game, 'lighthouse').view.glass.glow.x;
      const lit = () => Math.max(...game.sky.lampLights.filter((L) => Math.hypot(L.position.x - 9, L.position.z + 9) < 2).map((L) => L.intensity), 0);
      const [x, z] = l2(1, 3);
      const angle = () => { mod(game, 'lighthouse').view.glass.im.getMatrixAt(0, _m); return Math.atan2(_m.elements[8], _m.elements[0]); };   // (of the glass that is drawn)
      const at = (h) => { D.setTime(h); D.teleport(x, z, Math.PI / 2, 0); t.frames(5, { draw: true }); return { k: st().lamp, power: rec(), glow: glow(), lit: lit(), turned: (() => { const a = angle(); t.frames(60); return ((angle() - a) + Math.PI * 2) % (Math.PI * 2); })() }; };
      const noon = at(12), night = at(23), dusk = at(18.6);
      D.flags.set('nellHome', null);
      const day = at(12);
      t.note('lamp', { noon, dusk, night, day });
      t.ok(noon.k === 0 && noon.power === 0 && noon.lit === 0 && noon.turned === 0 && noon.glow < 0.2, 'noon with Nell home: dark, still', noon);
      t.ok(night.k === 1 && night.lit > 4 && night.glow > noon.glow + 0.3, 'at night: lit', night);
      t.near(night.turned, 0.2, 0.01, 'and its glass turning 0.2 rad a second');
      const H = game.halos.points.geometry.attributes.position, L = game.world.lamps.findIndex((l) => l.id === 'l2:O1');
      t.ok(Math.hypot(H.getX(L) - 9, H.getZ(L) + 9) < 0.01 && Math.abs(H.getY(L) - 3.2 - GLASS.y) < 0.05, 'its halo is round the glass, not beside it', [H.getX(L), H.getY(L), H.getZ(L)]);
      t.ok(dusk.k > 0.1 && dusk.k < 0.95 && Math.abs(nightAmount(18.6) - 0.5) < 0.01, 'at dusk it comes up with the lamp outside', dusk);
      t.ok(day.k === 1 && day.lit > 4, 'by day while it waits for her: lit too', day);
      // Pinch's things
      await inside(t);
      for (const [piece, what, id] of [['lh_hammock', 'Look · Hammock', 'home.lh.hammock'], ['lh_ship', 'Look · Ship in a bottle', 'home.lh.ship']]) {
        const f = game.world.furniture.find((q) => q.piece === piece), s = piece === 'lh_ship' ? -1 : 1;
        for (const mode of ['tp', 'fp']) { D.setView(mode, { instant: true }); D.teleport(f.x + s * 1.35, f.z, -s * Math.PI / 2, piece === 'lh_ship' ? 0 : -0.3); t.frames(20); t.eq(label(game), what, mode + ': the prompt'); }
        t.press('interact'); t.frames(2);
        t.eq((game.ui.dlg ? game.ui.dlg.lines : []).join('|'), text(id), 'its line');
        t.dlgDone(); t.frames(3);
      }
    } finally { D.setTime(12); D.flags.set('nellHome', null); await D.realm('home'); }
  }],

  ['lighthouse cameras: both stay in the rooms, under the ceilings and out of the walls, the chamfers and the tall furniture; Pip walks into no piece', async (t) => {
    const { game, D } = t;
    await bloomed(t, { lanternGot: true });
    const W = await inside(t), cam = game.camera.position, walls = W.colliders.filter((c) => c.kind === 'dwall' || c.kind === 'dexit' || c.kind === 'dsolid'), furn = W.solids, spots = [];
    try {
      for (const q of W.dungeon.ceilings) for (let x = q.x - 4.5; x < q.x + 5; x += 1.5) for (let z = q.z - 4.5; z < q.z + 5; z += 1.5) if (W.walkable(x, z) && W.clearAt(x, z)) spots.push([x, z, q.y]);
      t.ok(spots.length > 50, 'spots over both floors', spots.length);
      for (const mode of ['tp', 'fp']) {
        D.setView(mode, { instant: true });
        let ceil = 9, wall = 9, piece = 9, where = null;
        for (const [x, z, top] of spots) for (const pitch of [-25, 20]) for (let deg = 0; deg < 360; deg += 45) {
          D.teleport(x, z, deg * Math.PI / 180, pitch * Math.PI / 180); t.frames(4);
          ceil = Math.min(ceil, top - cam.y);
          for (const c of walls) if (cam.y > c.y0 && cam.y < c.y1) wall = Math.min(wall, shapeDist(c, cam.x, cam.z));
          for (const c of furn) if (cam.y > c.y0 && cam.y < c.camTop - 0.05) { const d = shapeDist(c, cam.x, cam.z); if (d < piece) { piece = d; where = [mode, x, z, deg, pitch, c.id, +cam.y.toFixed(2)]; } }
        }
        t.note(mode, { ceil: +ceil.toFixed(2), wall: +wall.toFixed(2), piece: +piece.toFixed(2), where });
        t.ok(ceil >= 0.1 && wall >= 0 && piece >= 0, `${mode}: ${ceil.toFixed(2)} m under the ceiling, ${wall.toFixed(2)} m out of the walls, ${piece.toFixed(2)} m out of the furniture`, where);
      }
      // walked at from the middle of its room, every piece stops him outside it
      let worst = 9;
      const p = game.player.pos;
      for (const c of furn) {
        const q = W.dungeon.ceilings[c.x < 0 ? 0 : 1], z0 = q.z + (c.x < 0 ? 0 : 2);
        D.teleport(q.x, z0, Math.atan2(c.x - q.x, c.z - z0), 0); D.move(0, 1); t.frames(80); D.move(0, 0); t.frames(1);
        for (const k of furn) if (k.x < 0 === p.x < 0) worst = Math.min(worst, shapeDist(k, p.x, p.z));
      }
      t.ok(worst > 0.2, `Pip's middle stays ${worst.toFixed(2)} m out of every piece`);
    } finally { D.move(0, 0); await D.realm('home'); }
  }],
];
