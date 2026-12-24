// S-086a: the in-page tests of Duskwick's finds (js/realms/isle-finds.js, js/finds-mod.js): findsTests({ enter, put, walk, settle }) → the test list, with the helpers of
// js/debug/tests/duskwick.js. Where they lie and what the solver says of them is tests/isle-finds.test.js; here Pip goes to them with the stick and uses them.
//   on foot          from the nearest path or plank to each bench, open chest, keepsake and the root-gate, in both cameras by turns: its prompt, a real Use, what it gives and what
//                    is saved; under the root's arch and out before its door
//   in the dark      the two chests of the Tube and the Cupboard: `Look` and a line without the Lantern; with it the Lantern raises itself there by day, and they open
//   out of reach     c5 to c10 from every place near them: no prompt; the earth, the heap and the banks are as solid as they look
//   once a tool opens them   the earth's and the heap's gates in the save: the chest stands there and opens, and does after a Continue; not before
//   the prizes       the Lantern String, the trim and the sticker, each with its box; the sticker on the map card's corner, in the Field Notes' Keepsakes; G.debug.prizes
//   seen             each group drawn (pixels: there and not there), the round doors silent, the star door's line by day
import { EV } from '../../events.js';
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { has, count } from '../../items.js';
import { BENCH_FRONT } from '../../world-const.js';
import { ROOT_DOOR } from '../../props-kit.js';
import { stickerOf } from '../../hud/nav.js';
import { t as text } from '../../text/index.js';
import { REALMS } from '../../realms/index.js';

const ID = 'duskwick';
const label = (game) => (game.target ? game.target.label : null);
const ahead = (q, d, u = 0) => { const a = q.rot ?? q.facing; return [q.x + Math.sin(a) * d + Math.cos(a) * u, q.z + Math.cos(a) * d - Math.sin(a) * u]; };
/** the way on foot over the walk grid from (x, z) to a cell for which end(cx, cz) holds → [[x, z], …] or null. Cells with a wall beside them cost more */
function route(W, x, z, end) {
  const n = W.size, h = W.half, walk = W._route || (W._route = W.buildWalk()), at = (a, b) => (Math.floor(b + h) * n + Math.floor(a + h)), from = new Map(), cost = new Map(), s = at(x, z), heap = [[0, s]];
  const tight = (k) => !walk[k - 1] || !walk[k + 1] || !walk[k - n] || !walk[k + n];
  cost.set(s, 0);
  while (heap.length) {
    let i = 0; for (let j = 1; j < heap.length; j++) if (heap[j][0] < heap[i][0]) i = j;
    const [c, k] = heap.splice(i, 1)[0], cx = (k % n) - h + 0.5, cz = Math.floor(k / n) - h + 0.5;
    if (c > cost.get(k)) continue;
    if (end(cx, cz)) { const out = []; for (let q = k; q !== undefined; q = from.get(q)) out.push([(q % n) - h + 0.5, Math.floor(q / n) - h + 0.5]); return out.reverse(); }
    for (const o of [1, -1, n, -n]) { const q = k + o, e = c + 1 + (tight(q) ? 3 : 0); if (walk[q] && !(cost.get(q) <= e)) { cost.set(q, e); from.set(q, k); heap.push([e, q]); } }
  }
  return null;
}
/** the point nearest to (x, z) on a path or on the planks of the walks */
function nearestWay(W, x, z) {
  let best = null, bd = Infinity;
  const see = (a, b) => { const d = Math.hypot(a - x, b - z); if (d < bd && d > 4 && W.isReached(W.reach, a, b, false)) { bd = d; best = [a, b]; } };
  for (const id in W.paths) for (const p of W.paths[id]) see(p.x, p.z);
  for (const b of W.decks) if (!b.high && b.deck.group !== 'vault') for (let k = 1; k < b.len; k += 1) see(b.ax + b.dx * k, b.az + b.dz * k);
  return best;
}
/** stand still, look at (x, y, z) → the prompt */
function lookAt(t, x, y, z) { t.D.move(0, 0); t.frames(6); t.D.lookAt(x, y, z); t.frames(14); t.D.lookAt(x, y, z); t.frames(4); return label(t.game); }
/** run until fn() holds → did it */
function till(t, fn, n = 300) { for (let i = 0; i < n; i++) { if (fn()) return true; t.frames(1); } return fn(); }
/** the boxes of the dialogue that is up, read to its end */
function read(t) { const d = t.ui.dlg, out = d ? d.lines.slice() : []; t.dlgDone(); t.frames(4); return out; }
/** every gem on the ground picked up */
function gather(t) { t.frames(40); for (let i = 0; i < 40 && t.game.pickups.length; i++) { const p = t.game.pickups[0]; t.D.teleport(p.pos.x, p.pos.z, 0, 0); t.frames(6); } }

export function findsTests({ enter, put, walk, settle }) {
  /** the test in the land with a save where nothing of it is found; everything put back */
  const run = (fn) => async (t) => {
    const S = t.game.S, had = structuredClone({ chests: S.chests, secrets: S.secrets, travel: S.travel, flags: S.flags, items: S.items, abilities: S.abilities, coins: S.coins });
    try {
      for (const k of Object.keys(S.chests)) if (k.startsWith(ID)) delete S.chests[k];
      for (const k of Object.keys(S.secrets || {})) if (k.startsWith(ID)) delete S.secrets[k];
      for (const k of Object.keys(S.travel)) if (k.includes(ID)) delete S.travel[k];
      for (const k of Object.keys(S.flags)) if (k.includes(ID)) delete S.flags[k];
      S.items = {}; S.abilities = {}; delete S.flags.equip;
      const W = await enter(t);
      if (W) await fn(t, W, t.game.S);
    } finally {
      const { game } = t;
      t.D.release(); t.D.move(0, 0); if (t.ui.dlg) t.ui.closeDialogue(); if (t.ui.menu) t.ui.closeMenu(true);
      game.beatQ = []; Object.assign(game.S, had); t.resetPlayer(); t.D.setView('fp', { instant: true }); t.frames(1);
    }
  };
  /** on foot from the nearest path to within `near` m of find (x, z) → null or where he got stuck */
  const goTo = (t, W, x, z, near) => {
    const s = nearestWay(W, x, z), line = route(W, s[0], s[1], (a, b) => Math.hypot(a - x, b - z) < near);
    if (!line) return 'no way on the grid';
    put(t, s[0], s[1], line[Math.min(3, line.length - 1)][0], line[Math.min(3, line.length - 1)][1]);
    return walk(t, line.filter((_, i) => i % 2 === 0 || i === line.length - 1), { near: 0.5 });
  };
  const chestAt = (W, n) => W.chests.find((c) => c.id === `${ID}:c${n}`), gateAt = (W, id) => W.gates.find((g) => g.id === id);
  /** Pip on top of a stack, by a chest (he cannot walk there) */
  const before = (t, c, d = 1.4) => { const [x, z] = ahead(c, d); put(t, x, z, c.x, c.z); return lookAt(t, c.x, c.y + 0.45, c.z); };

  return [
    ['its finds on foot (S-086a): each bench, open chest and keepsake and the root-gate from the nearest path, in both cameras, used and saved', run(async (t, W, S) => {
      const { game, D, ui, pl } = t, p = pl.pos;
      let cam = 'fp';
      const turn = () => { cam = cam === 'fp' ? 'tp' : 'fp'; D.setView(cam, { instant: true }); t.frames(2); };
      // the benches: sat on, saved, up again
      for (const b of W.waystones) {
        const [fx, fz] = ahead(b, BENCH_FRONT);
        t.eq(JSON.stringify(goTo(t, W, fx, fz, 0.75)), 'null', `${b.id} by ${cam}: on foot to its front`);
        t.eq(lookAt(t, b.x, b.y + 0.6, b.z), 'Sit · Bench', `${b.id} by ${cam}: its prompt`);
        t.press('interact');
        t.ok(till(t, () => ui.menu === 'bench'), `${b.id}: he sits`);
        t.ok(S.travel[`bench:${ID}:${b.id}`] === true && store.get(SAVE_KEY).travel[`bench:${ID}:${b.id}`] === true, `${b.id}: found, and saved`);
        t.eq(ui.menuEl && ui.benchCard ? ui.benchCard.card.textContent.includes(b.name) : true, true, `${b.id}: the card says ${b.name}`);
        t.frames(20); t.press('pause'); t.ok(till(t, () => !ui.menu && pl.state === 'normal' && !game.trans), `${b.id}: and up again`);
        t.ok(Math.cos(pl.facing - b.facing) > 0.999 && (cam === 'tp' || Math.cos(t.view.yaw - b.facing) > 0.999), `${b.id}: looking at its landmark`, [pl.facing, t.view.yaw, b.facing]);
        turn();
      }
      t.eq(S.flags['wake:duskwick'], 5, 'dizzy, he would wake at the last one');
      // the two chests that need no tool
      for (const [n, gems, box] of [[1, 30, null], [4, 0, 'You found Wickhaven Lantern String!']]) {
        const c = chestAt(W, n), [fx, fz] = ahead(c, 1.3), coins = S.coins;
        t.eq(JSON.stringify(goTo(t, W, fx, fz, 0.75)), 'null', `c${n} by ${cam}: on foot to its front`);
        t.eq(lookAt(t, c.x, c.y + 0.45, c.z), 'Open · Chest', `c${n} by ${cam}: its prompt`);
        t.press('interact'); t.frames(4); t.ok(pl.frozen, `c${n}: its lid is on the way up`);
        t.ok(till(t, () => S.chests[c.id] === true), `c${n}: opened`);
        t.eq(store.get(SAVE_KEY).chests[c.id], true, `c${n}: and saved`);
        if (box) { t.eq(read(t).join(' / '), box + ' / Moth-made! Every lantern hand-folded.', `c${n}: a prize`); t.ok(count(S, 'nook:lantern-string') === 1 && store.get(SAVE_KEY).items['nook:lantern-string'] === 1, 'Pip\'s, and saved'); }
        gather(t);
        t.eq(S.coins - coins, gems, `c${n}: ${gems} gems`);
        t.ok(!label(game) || !/Chest/.test(label(game)), `c${n}: not offered again`);
        turn();
      }
      // the four keepsakes: the two lines, 25 gems, the count, gone
      const said = []; const fl = ui.selfFloater; ui.selfFloater = function (m, ...r) { said.push(m); return fl.call(this, m, ...r); };
      try {
        for (const [i, k] of W.secrets.entries()) {
          const coins = S.coins, name = `k${i + 1}`, deck = W.bridgeAt(k.x, k.z) !== null;
          t.eq(JSON.stringify(goTo(t, W, k.x, k.z, 1.3)), 'null', `${name} by ${cam}: on foot to it`);
          t.near(p.y, k.y, 0.6, `${name}: on its own ground`);
          t.eq(lookAt(t, k.x, k.y + 0.2, k.z), 'Look · ' + text(`cc.keep.${name}.label`), `${name} by ${cam}: its prompt`);
          t.press('interact'); t.frames(2);
          t.eq(read(t).join(' / '), text(`cc.keep.${name}.1`) + ' / ' + text(`cc.keep.${name}.2`), `${name}: its two lines`);
          t.eq(S.coins - coins, 25, `${name}: 25 gems, once`);
          t.ok(S.secrets[k.id] === true && store.get(SAVE_KEY).secrets[k.id] === true, `${name}: saved`);
          t.ok(!game.scenery.secrets.get(k.id).group.visible && lookAt(t, k.x, k.y + 0.2, k.z) !== 'Look · ' + text(`cc.keep.${name}.label`), `${name}: gone`);
          t.eq(deck, i === 1, `${name}: ${deck ? 'on the planks' : 'on the ground'}`);
          turn();
        }
      } finally { ui.selfFloater = fl; }
      const own = said.filter((m) => /Secret found/.test(m)).map((m) => m.match(/(\d+)\/(\d+)$/).slice(1).map(Number));
      t.ok(own.length === 4 && own.every(([n, N], i) => N === own[0][1] && n === own[0][0] + i), 'Secret found n/N, one more each time', said);
      // the root-gate: under its arch, and up to its door
      const G = W.rootGates[0], look = W.curios.find((c) => c.id === ID + ':rootgate:look');
      for (const c of ['fp', 'tp']) {
        D.setView(c, { instant: true });
        const a = ahead(G, 1.5, 2.8), b = ahead(G, 1.5, -4);
        put(t, ...a, ...b); t.eq(JSON.stringify(walk(t, [b], { near: 0.6 })), 'null', c + ': through under the root'); t.ok(Math.hypot(p.x - b[0], p.z - b[1]) < 0.7, c + ': and out on the other side');
      }
      const [dx, dz] = ahead(G, ROOT_DOOR.face + 1.7);
      t.eq(JSON.stringify(goTo(t, W, dx, dz, 0.75)), 'null', 'on foot to the root-gate\'s door');
      t.eq(lookAt(t, look.x, look.y + 1.1, look.z), 'Look · A great root', 'its prompt');
      t.press('interact'); t.frames(2); t.eq(read(t).join(), text('cc.rootgate.sealed'), 'and line');
      put(t, ...ahead(G, ROOT_DOOR.face + 3), look.x, look.z); D.move(0, 1); t.frames(90); D.move(0, 0);
      t.ok(Math.hypot(p.x - look.x, p.z - look.z) > 0.9, 'the earth holds him off');
      t.eq(JSON.stringify([...(game.modErrs || [])]), '[]', 'no module error');
    })],

    ['in the dark (S-086a): the chests of the Tube and the Cupboard wait for the Lantern, which raises itself in there by day', run(async (t, W, S) => {
      const { game, D } = t, L = game.lantern;
      D.setTime(12);
      for (const n of [2, 3]) {
        const c = chestAt(W, n), [fx, fz] = ahead(c, 1.3), cam = n === 2 ? 'tp' : 'fp', coins = S.coins;
        delete S.items.lantern; delete S.abilities.lantern; delete S.flags.equip;
        D.setView(cam, { instant: true });
        t.eq(JSON.stringify(goTo(t, W, fx, fz, 0.75)), 'null', `c${n} by ${cam}: on foot`);
        t.eq(lookAt(t, c.x, c.y + 0.45, c.z), 'Look · Something in the dark', `c${n}: without the Lantern`);
        t.press('interact'); t.frames(2); t.eq(read(t).join(), text('ui.gate.dark_mouth.no'), `c${n}: and a line`);
        t.frames(60); t.ok(!S.chests[c.id], `c${n}: shut`);
        D.give('lantern'); t.frames(3);
        t.ok(L.on && L.auto, `c${n}: with it, it raises itself: it is dark here at noon`, D.lantern());
        t.ok(game.litAt(c.x, c.z), `c${n}: and lights the chest`);
        const i = D.lantern().light;
        t.frames(20, { draw: true }); t.ok(D.lantern().light && D.lantern().light.i > 4, `c${n}: at its full strength`, [i, D.lantern().light]);
        t.eq(lookAt(t, c.x, c.y + 0.45, c.z), 'Open · Chest', `c${n}: now it is a chest`);
        t.press('interact'); t.ok(till(t, () => S.chests[c.id] === true), `c${n}: opened`);
        gather(t); t.eq(S.coins - coins, 30, `c${n}: 30 gems`);
        put(t, 0, 20); t.frames(3); t.ok(!L.on, `c${n}: outside it goes down again`);
      }
    })],

    ['out of reach (S-086a): the chests for later tools from wherever he can stand; earth, heap and banks stop him where they are drawn', run(async (t, W, S) => {
      const { game, D } = t, p = game.player.pos;
      D.give('lantern');
      const grid = W.bfs(W.buildWalk()); let tried = 0;
      for (const n of [5, 6, 7, 8, 9, 10]) {
        const c = chestAt(W, n), near = [];
        for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const x = Math.floor(c.x) + a + 0.5, z = Math.floor(c.z) + b + 0.5; if (W.isReached(grid, x, z, false)) near.push([Math.hypot(x - c.x, z - c.z), x, z]); }
        near.sort((a, b) => a[0] - b[0]);
        for (const cam of ['fp', 'tp']) {
          D.setView(cam, { instant: true });
          for (const [, x, z] of near.slice(0, 14)) { put(t, x, z, c.x, c.z); const l = lookAt(t, c.x, c.y + 0.4, c.z); tried++; if (!t.ok(!/Chest/.test(l || ''), `c${n} by ${cam}: nothing to open from (${x}, ${z})`, l)) return; }
        }
        t.eq(near.length > 0, n >= 8, `c${n}: ${n >= 8 ? 'one stands right by it' : 'nobody gets within 4 m'}`);
      }
      t.ok(tried > 60, 'tried from ' + tried + ' places');
      D.setView('fp', { instant: true });
      // what the heap says
      const c10 = chestAt(W, 10), heap = W.rocks.find((r) => r.kind === 'heap');
      put(t, ...ahead(c10, 2.9), c10.x, c10.z);
      t.eq(lookAt(t, c10.x, c10.y + 0.9, c10.z), 'Look · A heap of coral', 'the heap\'s prompt');
      t.press('interact'); t.frames(2); t.eq(read(t).join(), text('cc.coralheap'), 'and line');
      // round each of them: he comes no nearer than its solid
      for (const [q, r, name] of [[gateAt(W, 'dig-1'), 0.72, 'the earth by the terrace'], [gateAt(W, 'dig-2'), 0.72, 'the earth by the pools'], [heap, 2.3, 'the heap'], [gateAt(W, 'tide-1'), 0.42, 'the tide stone']]) {
        let min = 99, met = 0;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2, x = q.x + Math.sin(a) * (r + 1.6), z = q.z + Math.cos(a) * (r + 1.6);
          if (!W.isReached(grid, x, z, false)) continue;
          put(t, x, z, q.x, q.z); D.look(Math.atan2(q.x - x, q.z - z), 0); D.move(0, 1); t.frames(70); D.move(0, 0); t.frames(4);
          min = Math.min(min, Math.hypot(p.x - q.x, p.z - q.z)); met++;
        }
        t.ok(met >= 4 && min > r + 0.2, `${name}: solid all round`, { min, met });
      }
      // a star door by day, a round door whose Hollow is not built
      const star = gateAt(W, 'star-1'), feed = [], push = game.ui.feed.push; game.ui.feed.push = function (m, ...r) { feed.push(m); return push.call(this, m, ...r); };
      try { D.setTime(12); put(t, ...ahead(star, 6), star.x, star.z); D.move(0, 1); t.frames(150); D.move(0, 0); } finally { game.ui.feed.push = push; }
      t.ok(feed.includes(text('ui.gate.star_door.no')) && Math.hypot(p.x - star.x, p.z - star.z) > 0.4, 'the star door is shut, and says so by day', feed);
      for (const d of W.portals.filter((q) => q.piece)) {
        for (const cam of ['fp', 'tp']) { D.setView(cam, { instant: true }); put(t, ...ahead(d, 1.6), d.x, d.z); const l = lookAt(t, d.x, d.y + 1.1, d.z); t.ok(!!REALMS[d.to.realm] === /Enter · Spiral door/.test(l || ''), `${d.id} by ${cam}: offered only once its Hollow is there`, l); }
        put(t, ...ahead(d, 3), d.x, d.z); D.look(Math.atan2(d.x - p.x, d.z - p.z), 0); D.move(0, 1); t.frames(80); D.move(0, 0);
        t.ok((p.x - d.x) * Math.sin(d.facing) + (p.z - d.z) * Math.cos(d.facing) > 0.4, d.id + ': solid');
      }
    })],

    ['once a tool has opened them (S-086a): what was under earth and in the heap stands free, opens, and does so after a Continue', run(async (t, W, S) => {
      const { game, D } = t, sc = () => game.scenery, group = (id) => sc().finds.get(id).group, seen = (g) => (g.userData._wp7 ? g.userData._wp7.vis : g.visible),   // (the wish, whatever the distance culler does)
        solid = (W2, post) => W2.colliders.filter((c) => c.post === post && c.active !== false).length;
      const c8 = chestAt(W, 8), c10 = chestAt(W, 10);
      t.ok(!seen(sc().chests.get(c8.id).group) && seen(group('dig-1')) && solid(W, c8.id) === 0 && solid(W, 'dig-1') === 1, 'shut: the mound, and no chest to see or bump into');
      t.ok(seen(sc().chests.get(c10.id).group) && solid(W, ID + ':heap-thorn-1') === 1, 'the heap round a chest one can see');
      for (const id of ['dig-1', 'thorn-1']) t.ok(game.openGate(gateAt(W, id)), id + ' opened');   // (the tools' own steps play the digging and the cut)
      t.frames(3);
      const free = (W2, when) => {
        t.ok(seen(sc().chests.get(c8.id).group) && !seen(group('dig-1')) && solid(W2, c8.id) === 1 && solid(W2, 'dig-1') === 0, when + ': the chest instead of the mound');
        t.ok(!seen(group(ID + ':heap-thorn-1')) && solid(W2, ID + ':heap-thorn-1') === 0, when + ': the heap gone');
        t.ok(seen(group('dig-2')) && !seen(sc().chests.get(ID + ':c9').group), when + ': the other mound as it was');
      };
      free(W, 'at once');
      let coins = S.coins;
      t.eq(before(t, c8), 'Open · Chest', 'c8 is offered'); t.press('interact'); t.ok(till(t, () => S.chests[c8.id]), 'and opens'); gather(t); t.eq(S.coins - coins, 30, 'with 30 gems');
      game.save(true); game.continueGame(); await settle(t); t.frames(3);
      const W2 = game.world, S2 = game.S;
      if (!t.ok(W2.realm === ID, 'Continue: in Duskwick')) return;
      free(W2, 'after a Continue');
      coins = S2.coins; t.eq(before(t, chestAt(W2, 10)), 'Open · Chest', 'c10 is offered'); t.press('interact'); t.ok(till(t, () => S2.chests[c10.id]), 'and opens'); gather(t); t.eq(S2.coins - coins, 30, 'with 30 gems');
      delete S2.flags['gate:duskwick:dig-1']; t.frames(2);
      t.ok(seen(group('dig-1')) && !seen(sc().chests.get(c8.id).group), 'a save without it: the mound again');
    })],

    ['the prize chests (S-086a): each gives its one thing in its own words, once; the sticker on the map card, all of them in the Field Notes', run(async (t, W, S) => {
      const { game, D, ui } = t, rows = () => D.prizes().filter((p) => p.chest.startsWith(ID + ':'));
      t.eq(D.prizes().length + ' ' + rows().map((p) => [p.opened, p.owned]).join(), '24 false,false,false,false,false,false', 'G.debug.prizes: the 24, none of these owned');
      for (const [n, item, lines] of [[4, 'nook:lantern-string', ['You found Wickhaven Lantern String!', 'Moth-made! Every lantern hand-folded.']], [6, 'trim_candle', ['You found Candle Gold!', 'A trim for your hood, warm as a candle in a window.']],
        [7, 'sticker_duskwick', ['You found a sticker for Hoot\'s Field Notes! "Lit Tower"', 'It goes in the corner of this land\'s map.']]]) {
        const c = chestAt(W, n), coins = S.coins, stats = ui.toast;
        D.setView(n === 6 ? 'tp' : 'fp', { instant: true });
        t.eq(before(t, c), 'Open · Chest', `c${n}: its prompt, from beside it`);
        D.clearEvents(); t.press('interact'); t.ok(till(t, () => ui.dlg), `c${n}: a box`);
        t.ok(game.heldItem && game.player.state === 'item' && t.events(EV.ITEM_GET).length === 1, `c${n}: he holds it up`);
        t.frames(2, { draw: true });
        t.eq(read(t).join(' / '), lines.join(' / '), `c${n}: in its own words`);
        t.frames(30);
        t.ok(has(S, item) && count(S, item) === 1 && S.coins === coins && !game.pickups.length && !game.heldItem && game.player.state === 'normal', `c${n}: his, no gems, and he goes on`, [S.items, game.pickups.length]);
        t.ok(store.get(SAVE_KEY).items[item] === 1 && store.get(SAVE_KEY).chests[c.id] === true, `c${n}: both saved together`);
        ui.toast = stats;
      }
      t.eq(rows().map((p) => [p.opened, p.owned]).join(), 'true,true,true,true,true,true', 'and prizes() says so');
      // the map card: the sticker in the corner of this land's page, drawn; on no other's; not without it
      const corner = () => { const cv = ui.mapCard.cv, k = cv.width / ui.mapCard.cw, r = Math.round(0.05 * cv.width), x = Math.round(0.085 * cv.width - r), y = Math.round(cv.height - 0.085 * cv.width - r); return cv.getContext('2d').getImageData(x, y, 2 * r, 2 * r).data.reduce((a, v, i) => (i % 4 === 3 ? a : a + v), 0) / (k * k); };
      t.press('map'); t.frames(2); const withIt = corner(); t.eq(ui.mapCard.sticker && ui.mapCard.sticker.key, 'sticker_duskwick', 'on the map card'); ui.closeMenu(true); t.frames(2);
      delete S.items.sticker_duskwick; t.press('map'); t.frames(2); t.ok(!ui.mapCard.sticker && Math.abs(corner() - withIt) > withIt * 0.03, 'and not without it', [withIt, corner()]); ui.closeMenu(true); S.items.sticker_duskwick = 1; t.frames(2);
      t.eq(stickerOf(S, 'home'), null, 'none at home');
      // the Field Notes: under Keepsakes
      ui.openJournal('items'); t.frames(2);
      const names = [...ui.journalEl.querySelectorAll('.jitem .jtt')].map((e) => e.textContent);
      t.ok(['Wickhaven Lantern String', 'Candle Gold', 'Lit Tower'].every((n) => names.includes(n)), 'all three in the Field Notes', names);
      ui.closeMenu(true);
    })],

    ['its finds are drawn (S-086a): each group on the screen where its record is, the leaf-flag on the Lantern Stack, a mound that twinkles', run(async (t, W, S) => {
      const { game, D } = t, sc = game.scenery, gl = game.renderer.getContext();
      const px = () => { game.renderer.render(game.scene, game.camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const ids = [...sc.finds.keys()];
      t.eq(ids.slice().sort().join(' '), ['tide-1', 'hook-1', 'dig-1', 'dig-2', 'gap-1:pole', ...W.rocks.map((r) => r.id)].sort().join(' '), 'a group for each stand-in and each rock');
      const spots = { 'tide-1': 4, 'dig-1': 3, 'dig-2': 3, 'gap-1:pole': 4, 'hook-1': 9 };
      for (const id of ids) {
        const g = sc.finds.get(id).group, q = g.position, d = spots[id] ?? 7, a = g.rotation.y, x = q.x + Math.sin(a + 0.3) * d, z = q.z + Math.cos(a + 0.3) * d, y = Math.max(W.hAt(x, z), q.y - 0.5) + 1.7;
        const shot = t.view.setShot({ pos: q.clone().set(x, y, z), look: q.clone().setY(q.y + (id === 'hook-1' ? 3 : 0.7)), fov: 60, cut: true, priority: 99 });
        t.frames(2, { draw: true });
        const on = px(); g.visible = false; const off = px(); g.visible = true;
        let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) n++;
        t.ok(n / (on.length / 4) > 0.002, `${id}: seen`, n / (on.length / 4));
        t.view.clearShot(shot, { cut: true });
      }
      const m = gateAt(W, 'dig-1'), put0 = game.fx.sparkle; let near = 0; game.fx.sparkle = function (x, y, z, ...r) { if (Math.hypot(x - m.x, z - m.z) < 1) near++; return put0.call(this, x, y, z, ...r); };
      try { put(t, m.x + 5, m.z + 3); t.frames(200); const by = near; near = 0; put(t, -8, 100); t.frames(200); t.ok(by >= 3 && near === 0, 'the mound twinkles while he is near', [by, near]); } finally { game.fx.sparkle = put0; }
    })],
  ];
}
