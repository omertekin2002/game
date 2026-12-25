// S-086a, S-086b: the in-page tests of Duskwick's finds (js/realms/isle-finds.js, js/finds-mod.js, js/acorns-mod.js): findsTests({ enter, put, putUp, walk, settle }) → the test list, with the helpers of
// js/debug/tests/duskwick.js. Where they lie and what the solver says of them is tests/isle-finds.test.js; here Pip goes to them with the stick and uses them.
//   on foot          from the nearest path or plank to each bench, open chest, keepsake and the root-gate, in both cameras by turns: its prompt, a real Use, what it gives and what
//                    is saved; under the root's arch and out before its door
//   in the dark      the two chests of the Tube and the Cupboard: `Look` and a line without the Lantern, and as dark as the rock behind them; with it the Lantern raises itself there by day, they
//                    are in their own colours, and they open
//   out of reach     c5 to c10 from every place near them: no prompt; the earth, the heap and the banks are as solid as they look
//   once a tool opens them   the earth's and the heap's gates in the save: the chest stands there and opens, and does after a Continue; not before
//   the prizes       the Lantern String, the trim and the sticker, each with its box; the sticker on the map card's corner, in the Field Notes' Keepsakes; G.debug.prizes
//   seen             each group drawn (pixels: there and not there), the round doors' prompts, the star door's line by day; the chest on the lagoon's bed from two decks, by day and night
//   left lying       a chest's gems he has not picked up are his when he goes to another land
//   letters          S-086b: on foot to the bottle and Logs 4 and 9, each read and saved, Oona's hand, "(1/2)"; a log behind the star door (a test's: S-208 puts something there) silent and out of reach while that is shut
//   easels           v2 on foot, v1 up on the ledge and not from the ground under it; both cameras, sketched, paid once, on their cards
//   acorns           on foot to all six: a snore every 4 s within 10 m with a z over it, no prompt, breathing; gone once the save has it awake
//   from any side    each easel, bench, open chest, letter and curio: whoever stands before it, near or a step back, and looks at it has its prompt
//   curios           each one's prompt and line, word for word; the site at the Vault out of reach
import { EV } from '../../events.js';
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { has, count } from '../../items.js';
import { BENCH_FRONT } from '../../world-const.js';
import { ROOT_DOOR } from '../../props-kit.js';
import { stickerOf } from '../../hud/nav.js';
import { t as text } from '../../text/index.js';
import { REALMS } from '../../realms/index.js';
import { snoreVol } from '../../acorns-mod.js';

const ID = 'duskwick';
const label = (game) => (game.target ? game.target.label : null);
const ahead = (q, d, u = 0) => { const a = q.rot ?? q.facing; return [q.x + Math.sin(a) * d + Math.cos(a) * u, q.z + Math.cos(a) * d - Math.sin(a) * u]; };
/** the walk grid with the bushes closed too (the game's leaves them open: they can be cut) */
function bushless(W) {
  const G = W.buildWalk().slice(), n = W.size, h = W.half;
  for (const c of W.colliders) if (c.kind === 'bush' && c.active !== false) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = Math.floor(c.x + h) + i, b = Math.floor(c.z + h) + j; if (Math.hypot(a - h + 0.5 - c.x, b - h + 0.5 - c.z) < c.r + 0.3) G[b * n + a] = 0; }
  return G;
}
/** the way on foot over the walk grid from (x, z) to a cell for which end(cx, cz) holds → [[x, z], …] or null. Cells with a wall beside them cost more */
function route(W, x, z, end) {
  const n = W.size, h = W.half, walk = W._route || (W._route = bushless(W)), at = (a, b) => (Math.floor(b + h) * n + Math.floor(a + h)), from = new Map(), cost = new Map(), s = at(x, z), heap = [[0, s]];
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
/** a chest on the screen, the frame with it against the one without: px, the share of the picture it covers, luma its mean luminance there and behind what is there without it (0-1),
 *  far the mean difference (0-255). (A difference of 1.5 or less is noise) */
function onScreen(t, id) {
  t.frames(2, { draw: true });
  const { game } = t, gl = game.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, g = game.scenery.chests.get(id).group, was = g.visible;
  const px = (on) => { g.visible = on; game.renderer.render(game.scene, game.camera); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const a = px(true), b = px(false), L = (q, i) => (0.2126 * q[i] + 0.7152 * q[i + 1] + 0.0722 * q[i + 2]) / 255;
  g.visible = was;
  let n = 0, luma = 0, behind = 0, far = 0;
  for (let i = 0; i < a.length; i += 4) { const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3; if (d > 1.5) { n++; far += d; luma += L(a, i); behind += L(b, i); } }
  return { px: n / (w * h), luma: luma / Math.max(1, n), behind: behind / Math.max(1, n), far: far / Math.max(1, n) };
}
/** the share of the picture that changes when the objects `list` are hidden (each still shown as it was afterwards) */
function shareOf(t, list) {
  t.frames(2, { draw: true });
  const { game } = t, gl = game.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, was = list.map((o) => o.visible);
  const px = () => { game.renderer.render(game.scene, game.camera); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const on = px(); for (const o of list) o.visible = false; const off = px(); list.forEach((o, i) => { o.visible = was[i]; });
  let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) n++;
  return n / (w * h);
}
/** every gem on the ground picked up */
function gather(t) { t.frames(40); for (let i = 0; i < 40 && t.game.pickups.length; i++) { const p = t.game.pickups[0]; t.D.teleport(p.pos.x, p.pos.z, 0, 0); t.frames(6); } }

export function findsTests({ enter, put, putUp, walk, settle }) {
  /** the test in the land with a save where nothing of it is found; everything put back */
  const run = (fn) => async (t) => {
    const S = t.game.S, had = structuredClone({ chests: S.chests, secrets: S.secrets, travel: S.travel, flags: S.flags, collect: S.collect, items: S.items, abilities: S.abilities, coins: S.coins });
    try {
      for (const k of Object.keys(S.chests)) if (k.startsWith(ID)) delete S.chests[k];
      for (const k of Object.keys(S.secrets || {})) if (k.startsWith(ID)) delete S.secrets[k];
      for (const k of Object.keys(S.travel)) if (k.includes(ID)) delete S.travel[k];
      for (const k of Object.keys(S.flags)) if (k.includes(ID)) delete S.flags[k];
      for (const k in S.collect) S.collect[k] = {};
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
        const dim = onScreen(t, c.id);
        t.ok(dim.px > 0.005 && dim.luma < 0.14 && dim.luma < dim.behind * 1.25, `c${n}: and so it looks, at noon: no lighter than the rock behind it`, dim);
        t.press('interact'); t.frames(2); t.eq(read(t).join(), text('ui.gate.dark_mouth.no'), `c${n}: and a line`);
        t.frames(60); t.ok(!S.chests[c.id], `c${n}: shut`);
        D.give('lantern'); t.frames(3);
        t.ok(L.on && L.auto, `c${n}: with it, it raises itself: it is dark here at noon`, D.lantern());
        t.ok(game.litAt(c.x, c.z), `c${n}: and lights the chest`);
        const i = D.lantern().light;
        t.frames(20, { draw: true }); t.ok(D.lantern().light && D.lantern().light.i > 4, `c${n}: at its full strength`, [i, D.lantern().light]);
        t.eq(lookAt(t, c.x, c.y + 0.45, c.z), 'Open · Chest', `c${n}: now it is a chest`);
        t.frames(20); const lit = onScreen(t, c.id);
        t.ok(lit.luma > 0.3 && lit.luma > dim.luma * 3, `c${n}: and looks like one`, [dim, lit]);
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
      // a star door by day, and the round doors of the Hollows (S-093)
      const star = gateAt(W, 'star-1'), feed = [], push = game.ui.feed.push; game.ui.feed.push = function (m, ...r) { feed.push(m); return push.call(this, m, ...r); };
      try { D.setTime(12); put(t, ...ahead(star, 6), star.x, star.z); D.move(0, 1); t.frames(150); D.move(0, 0); } finally { game.ui.feed.push = push; }
      t.ok(feed.includes(text('ui.gate.star_door.no')) && Math.hypot(p.x - star.x, p.z - star.z) > 0.4, 'the star door is shut, and says so by day', feed);
      for (const d of W.portals.filter((q) => q.piece)) {
        for (const cam of ['fp', 'tp']) { D.setView(cam, { instant: true }); put(t, ...ahead(d, 1.6), d.x, d.z); const l = lookAt(t, d.x, d.y + 1.1, d.z); t.ok(!!REALMS[d.to.realm] && /Enter · Spiral door/.test(l || ''), `${d.id} by ${cam}: offered`, l); }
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
        const c = chestAt(W, n), coins = S.coins;
        D.setView(n === 6 ? 'tp' : 'fp', { instant: true });
        t.eq(before(t, c), 'Open · Chest', `c${n}: its prompt, from beside it`);
        D.clearEvents(); t.press('interact'); t.ok(till(t, () => ui.dlg), `c${n}: a box`);
        t.ok(game.heldItem && game.player.state === 'item' && t.events(EV.ITEM_GET).length === 1, `c${n}: he holds it up`);
        t.frames(2, { draw: true });
        t.eq([ui.dlgEl.classList.contains('noportrait'), ui.dlgEl.querySelector('.portrait').textContent].join(), 'true,', `c${n}: no frame round a picture there is not`);
        t.eq(read(t).join(' / '), lines.join(' / '), `c${n}: in its own words`);
        t.frames(30);
        t.ok(has(S, item) && count(S, item) === 1 && S.coins === coins && !game.pickups.length && !game.heldItem && game.player.state === 'normal', `c${n}: his, no gems, and he goes on`, [S.items, game.pickups.length]);
        t.ok(store.get(SAVE_KEY).items[item] === 1 && store.get(SAVE_KEY).chests[c.id] === true, `c${n}: both saved together`);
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
      t.eq(ids.slice().sort().join(' '), ['tide-1', 'hook-1', 'dig-1', 'dig-2', 'gap-1:pole', ...W.rocks.map((r) => r.id), ...W.acorns.filter((a) => a.bed).map((a) => a.id + ':bed'), ...W.curios.filter((c) => c.look).map((c) => c.id)].sort().join(' '), 'a group for each stand-in, each rock, each acorn\'s bed and each small thing to look at');
      const spots = { 'tide-1': 4, 'dig-1': 3, 'dig-2': 3, 'gap-1:pole': 4, 'hook-1': 9 };
      for (const id of ids) {
        const g = sc.finds.get(id).group, q = g.position, small = /:(a\d:bed|chalk|kite|shells|cairn|log-9|fill|tidepool)/.test(id), d = spots[id] ?? (small ? 3.2 : 7), a = g.rotation.y, x = q.x + Math.sin(a + 0.3) * d, z = q.z + Math.cos(a + 0.3) * d, y = Math.max(W.hAt(x, z), q.y - 0.5) + 1.7;
        const shot = t.view.setShot({ pos: q.clone().set(x, y, z), look: q.clone().setY(q.y + (id === 'hook-1' ? 3 : /kite|fill-1/.test(id) ? 2.4 : small ? 0.35 : 0.7)), fov: 60, cut: true, priority: 99 });
        t.frames(2, { draw: true });
        const on = px(); g.visible = false; const off = px(); g.visible = true;
        let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) n++;
        t.ok(n / (on.length / 4) > 0.002, `${id}: seen`, n / (on.length / 4));
        t.view.clearShot(shot, { cut: true });
      }
      // the chest on the lagoon's bed: through the water, from the Long House's deck and from the walk 8 m off
      const c5 = chestAt(W, 5);
      for (const [x, z, cam, hour] of [[-40.4, 112.5, 'fp', 12], [-48.6, 105.5, 'fp', 12], [-48.6, 105.5, 'fp', 23], [-40.4, 112.5, 'tp', 17]]) {
        D.setTime(hour); D.setView(cam, { instant: true });
        put(t, x, z, c5.x, c5.z); t.ok(W.bridgeAt(x, z) !== null, 'on the planks'); lookAt(t, c5.x, c5.y + 0.4, c5.z);
        const q = onScreen(t, c5.id);
        t.ok(q.px > 0.004 && q.far > 14, `c5 from (${x}, ${z}) by ${cam} at ${hour}:00: one sees that a chest lies there`, q);
      }
      D.setTime(12); D.setView('fp', { instant: true });
      const m = gateAt(W, 'dig-1'), put0 = game.fx.sparkle; let near = 0; game.fx.sparkle = function (x, y, z, ...r) { if (Math.hypot(x - m.x, z - m.z) < 1) near++; return put0.call(this, x, y, z, ...r); };
      try { put(t, m.x + 5, m.z + 3); t.frames(200); const by = near; near = 0; put(t, -8, 100); t.frames(200); t.ok(by >= 3 && near === 0, 'the mound twinkles while he is near', [by, near]); } finally { game.fx.sparkle = put0; }
    })],

    ['gems left lying (S-086a): what a chest threw and he has not picked up is his when he goes to another land, once, in the save too', run(async (t, W, S) => {
      const { game, D } = t, c = chestAt(W, 1), coins = S.coins, saved = () => { const s = store.get(SAVE_KEY); return [s.coins - coins, s.owed || 0, s.realm.id].join(); };
      D.setView('fp', { instant: true });
      t.eq(before(t, c), 'Open · Chest', 'c1 is offered'); t.press('interact'); t.ok(till(t, () => S.chests[c.id]), 'and opens');
      put(t, ...ahead(c, 9)); t.frames(60);
      const left = game.pickups.filter((p) => p.alive).length;
      if (!t.ok(left === 6 && S.coins === coins, 'he stands off: six gems on the floor', [left, S.coins - coins])) return;
      game.save(true); t.eq(saved(), '0,30,duskwick', 'the save has them as owed');
      await D.realm('home'); await settle(t); t.frames(3);
      t.eq([game.S.coins - coins, game.pickups.length].join(), '30,0', 'at home: they are his'); t.eq(saved(), '30,0,home', 'and saved so');
      await D.realm(ID); await settle(t); t.frames(3);
      t.eq([game.S.coins - coins, game.pickups.length].join(), '30,0', 'back again: no more of them');
    })],

    ['its letters (S-086b): the bottle and Lamp Logs 4 and 9 on foot with no tool, read and saved; one behind the star door neither heard nor offered while that is shut', run(async (t, W, S) => {
      const { game, D, ui } = t, feed = () => ui.feed.lines.filter((l) => !l.out).map((l) => l.e.textContent), card = () => { const q = ui.letterEl.querySelector('.lsheet'); return { cls: q.className, head: q.querySelector('.ltitle').textContent, body: [...q.querySelectorAll('.ltext p')].map((p) => p.textContent).join(' '), sign: q.querySelector('.lsign').textContent }; };
      const bottle = W.bottles[0], log = (n) => W.logs.find((l) => l.n === n), pageOf = (o) => game.modules.find((m) => m.name === 'letters').items.find((i) => i.o === o).page;
      for (const [o, cam, prompt, head, toast, up] of [[bottle, 'fp', 'Open · A bottle', 'Bottle 1 · about twelve hundred years old', '✿ A letter in a bottle! (1/2)', 0.15], [log(4), 'tp', 'Read · Lamp Log', 'The Firstlight', '✿ Lamp Log 4 (1/4)', 0.28], [log(9), 'fp', 'Read · Lamp Log', 'The Spiral', '✿ Lamp Log 9 (2/4)', 0.28]]) {
        const name = o.key + ' by ' + cam, [fx, fz] = o.kind === 'log' ? ahead(o, 1.35) : [o.x, o.z];
        D.setView(cam, { instant: true });
        t.eq(JSON.stringify(goTo(t, W, fx, fz, o.kind === 'log' ? 0.75 : 1.3)), 'null', name + ': on foot to it');
        t.eq(lookAt(t, o.x, o.y + up, o.z), prompt, name + ': its prompt');
        if (o.kind === 'log') { const s = shareOf(t, [pageOf(o)]); t.ok(s > 0.0005, name + ': its rolled page is to be seen in the niche', s); }
        t.press('interact'); t.frames(2);
        const T = 'lore.' + o.kind + '.' + o.n, c = card();
        t.ok(ui.menu === 'letter' && c.head === head && c.body === text(T + '.body') && c.sign === text(T + '.sign'), name + ': its words, whole', c);
        t.ok(S.collect[o.kind][o.key] === true && store.get(SAVE_KEY).collect[o.kind][o.key] === true, name + ': found, and saved with the card up');
        if (o === bottle) { const e = ui.letterEl.querySelector('.lsheet'), cs = getComputedStyle(e); t.ok(/\bhand_oona\b/.test(c.cls) && cs.color === 'rgb(91, 74, 122)' && parseFloat(getComputedStyle(e.querySelector('.ltext')).fontSize) < parseFloat(cs.fontSize), 'in Oona\'s hand: her ink, small', [c.cls, cs.color]); }
        await t.wait(130); t.frames(20); t.press('interact'); t.frames(2);
        t.ok(ui.menu === null && feed().includes(toast), name + ': folded up, ' + toast, feed());
        t.ok(!/bottle|Lamp Log/.test(lookAt(t, o.x, o.y + up, o.z) || ''), name + ': not offered again');
        await t.wait(130);
      }
      // Log 4's three notes count the height: up on the Tower's ledge, 17 m over the niche, there is nothing to hear, and they are still to come at the niche
      const four = log(4), chimes = [], own = t.G.audio.sfx; delete S.collect.log[four.key]; t.G.audio.sfx = function (n, o) { if (n === 'logChime') chimes.push(o.x); return own.call(this, n, o); };
      try {
        D.setView('fp', { instant: true }); put(t, 40, -60); t.frames(4); putUp(t, 121.6, -119.6, 32, 0); t.frames(30);
        t.ok(game.player.pos.y > 31.9 && Math.hypot(four.x - 121.6, four.z + 119.6) < 8, 'on the ledge, close to it in plan'); t.eq(chimes.length, 0, 'silent up there');
        const [nx, nz] = ahead(four, 1.3); put(t, nx, nz, four.x, four.z); t.frames(4); t.eq(chimes.join(), String(four.x), 'three notes at the niche');
      } finally { t.G.audio.sfx = own; S.collect.log[four.key] = true; }
      // a log put in the empty alcove, as Log 10 lay there before S-093b: from before the star door, both cameras; then as if S-208 had opened it
      const star = gateAt(W, 'star-1'), [lx, lz] = ahead(star, -1.83), L = D.collect.place('log', 10, lx, lz, star.rot); Object.assign(L, { y: star.y + 0.75, gate: 'star-1' }); game.modules.find((m) => m.name === 'letters').onWorld(W); delete S.collect.log[L.key];
      const sfx = t.G.audio.sfx, heard = []; t.G.audio.sfx = function (n, o) { heard.push([n, o && o.x]); return sfx.call(this, n, o); };
      try {
        for (const cam of ['fp', 'tp']) {
          D.setView(cam, { instant: true });
          for (const u of [0, 0.7, -0.7]) { put(t, ...ahead(star, 0.75, u), star.x, star.z); D.look(Math.atan2(L.x - game.player.pos.x, L.z - game.player.pos.z), 0); D.move(0, 1); t.frames(20); t.ok(!/Lamp Log/.test(lookAt(t, L.x, L.y + 0.3, L.z) || ''), cam + ': nothing to read through the door', label(game)); }
        }
        t.frames(60);
        t.ok(!heard.some(([n]) => n === 'logChime') && !S.collect.log[L.key], 'and nothing to be heard behind it');
        // the door itself keeps it, not the way to it: from right before the niche, inside the alcove, there is nothing to read while it is shut, and there is once it is open (below, the same spot)
        const [ix, iz] = ahead(L, 1.1);
        for (const cam of ['tp', 'fp']) { D.setView(cam, { instant: true }); put(t, ix, iz, L.x, L.z); t.eq(lookAt(t, L.x, L.y + 0.28, L.z), null, cam + ': not offered from inside the alcove either'); }
        t.ok(!heard.some(([n]) => n === 'logChime'), 'nor heard there');
        t.ok(game.openGate(star), 'the door opened'); put(t, 100, 0); t.frames(4); heard.length = 0;
        const [x, z] = ahead(L, 1.1); put(t, x, z, L.x, L.z); t.frames(4);
        t.ok(heard.some(([n, at]) => n === 'logChime' && at === L.x), 'then it chimes');
        t.eq(lookAt(t, L.x, L.y + 0.28, L.z), 'Read · Lamp Log', 'and can be read'); const s10 = shareOf(t, [pageOf(L)]); t.ok(s10 > 0.0005, 'its page to be seen', s10); t.press('interact'); t.frames(2); t.eq(card().head, 'Wickhaven', 'the page about the town');
      } finally { t.G.audio.sfx = sfx; if (ui.menu) ui.closeMenu(true); D.collect.clear(); t.frames(1); }
      t.eq(JSON.stringify([...(game.modErrs || [])]), '[]', 'no module error');
    })],

    ['Hoot\'s two easels (S-086b): Steam and Stacks on foot, The Last Light up on the Tower\'s ledge and not from the ground under it; sketched in both cameras, paid once, up on their cards', run(async (t, W, S) => {
      const { game, D, ui } = t, V = game.vistas, [v1, v2] = W.vistas, p = game.player.pos, prompt = () => { game._tgt = null; t.frames(3); return label(game); };
      const back = (v, d = 1.1, u = 0.5) => [v.x - Math.sin(v.look.yaw) * d - Math.cos(v.look.yaw) * u, v.z - Math.cos(v.look.yaw) * d + Math.sin(v.look.yaw) * u];
      S.collect.vista = {}; V.paint();
      const draw = (v, cam, name) => {
        const coins = S.coins;
        D.look(v.look.yaw, v.look.pitch); t.eq(prompt(), 'Sketch · ' + name, `${v.id} by ${cam}: with the look on its view`);
        D.look(v.look.yaw - 0.6, v.look.pitch); t.ok(!/Sketch/.test(prompt() || ''), `${v.id} by ${cam}: not with the look elsewhere`);
        D.aimAt(v.x, v.y + 0.9, v.z); t.eq(prompt(), 'Sketch · ' + name, `${v.id} by ${cam}: with the look on the easel itself`); D.look(v.look.yaw, v.look.pitch); prompt();
        t.press('interact'); t.frames(2); t.ok(V.card && V.card.v.id === v.id, `${v.id} by ${cam}: the pencil`); V.finish(); t.frames(2);
        return S.coins - coins;
      };
      D.setView('fp', { instant: true });
      t.eq(JSON.stringify(goTo(t, W, ...back(v2), 0.8)), 'null', 'v2: on foot to where one sketches');
      D.teleport(...back(v2), v2.look.yaw, v2.look.pitch); t.frames(10);
      t.eq(draw(v2, 'fp', 'Steam and Stacks'), 5, 'v2: five gems');
      t.ok(S.collect.vista[v2.id] === true && store.get(SAVE_KEY).collect.vista[v2.id] === true && V.view.shown.includes(v2.id), 'v2: saved, and on its card');
      D.setView('tp', { instant: true }); t.frames(10); t.eq(draw(v2, 'tp', 'Steam and Stacks'), 0, 'v2 again: nothing');
      // v1: from the top of the last flight over the walkway on to the ledge
      const start = [118.6, -119.9], way = [[120.6, -119.9], [121.6, -119.6], back(v1, 1, 0.45)];
      for (const cam of ['tp', 'fp']) {
        D.setView(cam, { instant: true }); putUp(t, ...start, 32, Math.PI / 2);
        t.eq(JSON.stringify(walk(t, way, { near: 0.35 })), 'null', `v1 by ${cam}: along the walkway to the easel`); t.near(p.y, 32, 0.02, `v1 by ${cam}: up on the ledge`);
        t.eq(draw(v1, cam, 'The Last Light'), cam === 'tp' ? 5 : 0, `v1 by ${cam}: ${cam === 'tp' ? 'five gems' : 'and only once'}`);
        // one goes past it to the ledge's other end, the way to the Lantern Stack; into the easel he does not walk
        D.look(Math.atan2(v1.x - p.x, v1.z - p.z), 0); D.move(0, 1); t.frames(60); D.move(0, 0); t.frames(4); t.ok(Math.hypot(p.x - v1.x, p.z - v1.z) > 0.5, `v1 by ${cam}: solid`, Math.hypot(p.x - v1.x, p.z - v1.z));
      }
      t.ok(S.collect.vista[v1.id] === true && V.view.shown.includes(v1.id), 'v1: saved, on its card');
      // what it looks at is there to be seen: the boardwalks of the town, 214 m off and more, by day, at dusk and at night. Down on the plateau the fog is as it was
      const town = []; game.scene.traverse((o) => { if (/^decks-(square|west|east|north)$/.test(o.name)) town.push(o); });
      t.eq(town.length, 4, 'the decks of the town');
      for (const h of [11, 18.5, 22.5]) {
        D.setTime(h); putUp(t, ...back(v1, 1, 0.45), 32, v1.look.yaw); D.look(v1.look.yaw, v1.look.pitch); t.frames(4); D.atmo.snapFog(); t.frames(3);
        const a = D.atmo.info(), s = shareOf(t, town);
        t.ok(a.aloft === 1 && a.far === 460 && a.drawn.far > 400, `v1 at ${h}:00: the fog is open`, [a.aloft, a.far, a.drawn]); t.ok(s > 0.0004, `v1 at ${h}:00: the town is to be seen`, s);
      }
      D.setTime(12);
      // from the plateau right under it: no prompt, no coach line, nothing in his way
      const under = back(v1, 1, 0.45), H = W.hAt(...under);
      D.teleport(...under, v1.look.yaw, v1.look.pitch); t.frames(10);
      const low = D.atmo.info(); t.ok(low.aloft === 0 && low.far === 300 && low.drawn.far <= 262, 'on the ground the fog and the far plane are the land\'s own', [low.aloft, low.far, low.drawn]);
      t.near(p.y, H, 0.4, 'on the ground under the ledge'); t.ok(!/Sketch/.test(prompt() || ''), 'nothing to sketch from there', label(game));
      t.eq(JSON.stringify([...(game.modErrs || [])]), '[]', 'no module error');
    })],

    ['the Sleeping Acorns (S-086b): on foot to each; a soft snore every 4 s within 10 m and a golden z with it, no prompt; one that is awake is gone', run(async (t, W, S) => {
      const { game, D } = t, p = game.player.pos, mod = game.modules.find((m) => m.name === 'acorns'), of = (a) => mod.items.find((i) => i.o === a), snores = [], sfx = t.G.audio.sfx;
      t.G.audio.sfx = function (n, o) { if (n === 'snore') snores.push({ x: o.x, vol: o.vol, t: game.time }); return sfx.call(this, n, o); };
      try {
        W.acorns.forEach((a, i) => {
          const cam = i % 2 ? 'tp' : 'fp', near = a.bed === 'flowers' ? 1.5 : 1.1;
          D.setView(cam, { instant: true });
          t.eq(JSON.stringify(goTo(t, W, a.x, a.z, near)), 'null', `${a.id} by ${cam}: on foot to it`);
          t.eq(lookAt(t, a.x, a.y + 0.12, a.z), null, `${a.id} by ${cam}: fast asleep, and nothing to press`);
          t.ok(snores.some((s) => s.x === a.x), `${a.id}: heard on the way`);
        });
        // at the first one, from too far off and then from within its reach
        const a = W.acorns[0], it = of(a), out = [a.x + Math.sin(a.rot) * 11.5, a.z + Math.cos(a.rot) * 11.5], by = [a.x + Math.sin(a.rot) * 8.5, a.z + Math.cos(a.rot) * 8.5];
        put(t, ...out, a.x, a.z); t.frames(260); snores.length = 0; t.frames(300); t.ok(!snores.length && !it.puff.visible, 'silent from 11.5 m, no z');
        put(t, ...by, a.x, a.z); const t0 = game.time, ys = [], hs = []; let shown = 0;
        for (let i = 0; i < 60 * 13; i++) { t.frames(1); if (it.puff.visible) { shown++; ys.push(it.puff.position.y - a.y); } hs.push(it.g.scale.y); }
        const mine = snores.filter((s) => s.x === a.x), gaps = mine.slice(1).map((s, i) => s.t - mine[i].t);
        t.ok(mine.length === 4 && mine[0].t - t0 < 1 && gaps.every((g) => Math.abs(g - 4) < 0.1), 'from 8.5 m one soon and then every 4 s', [mine.map((s) => s.t - t0), gaps]);
        t.ok(Math.abs(mine[0].vol - snoreVol(8.5)) < 0.7, 'as loud as is meant from there', mine[0].vol);
        const A = t.G.audio, own = A.stub ? null : await A.render('snore', { x: 0, y: 0, z: 8.5, vol: snoreVol(8.5) }, { sec: 1.6, listener: { x: 0, y: 0, z: 0, yaw: 0 } }), bed = own && await A.render(null, null, { bed: 'duskwick_shore', sec: 3 }), db = (m) => 20 * Math.log10(Math.max(m.rmsL, m.rmsR));
        if (own && bed) t.ok(db(own) > db(bed) - 18 && db(own) < db(bed) - 6, 'soft, but not lost in the surf', [db(own), db(bed)]);
        t.ok(shown > 60 * 8 && Math.min(...ys) < 0.4 && Math.max(...ys) > 0.9, 'a z with each, swelling out of it and drifting up', [shown, Math.min(...ys), Math.max(...ys)]);
        t.ok(Math.abs(Math.max(...hs) - 1.04) < 0.003 && Math.abs(Math.min(...hs) - 0.96) < 0.003, 'it breathes 4 % either way', [Math.min(...hs), Math.max(...hs)]);
        t.eq(D.acorns().map((q) => q.id).join(), W.acorns.map((q) => q.id).join(), 'G.debug.acorns');
        // the z on the screen: from 1.3 m, with it and without it
        D.setView('fp', { instant: true }); put(t, ...ahead(a, 1.3), a.x, a.z); D.lookAt(a.x, a.y + 0.4, a.z); for (let i = 0; i < 400 && !(it.z > 1 && it.z < 1.3); i++) t.frames(1);
        const gl = game.renderer.getContext(), px = () => { game.renderer.render(game.scene, game.camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
        const diff = (o) => { const on = px(); o.visible = false; const off = px(); o.visible = true; let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) n++; return n / (on.length / 4); };
        t.frames(1, { draw: true }); t.ok(diff(it.puff) > 0.003 && diff(it.g) > 0.004, 'both to be seen', [diff(it.puff), diff(it.g)]);
        // awake (S-161a): not here any more; a save without it: asleep again
        S.collect.acorn[a.id] = true; t.frames(3); snores.length = 0; t.frames(300);
        t.ok(!it.g.visible && !it.puff.visible && !snores.some((s) => s.x === a.x), 'awake: gone, and silent'); t.ok(of(W.acorns[1]).g.visible !== undefined && !D.acorns()[1].awake, 'the others sleep on');
        delete S.collect.acorn[a.id]; t.frames(3); t.ok(it.g.visible, 'asleep again without it');
      } finally { t.G.audio.sfx = sfx; }
      t.near(p.y, W.hAt(p.x, p.z), 0.5, 'on the ground');
    })],

    ['from any side (playtest of M12): whoever stands before an easel, a bench, a chest, a letter or a curio, near or a step back, and looks at it has its prompt', run(async (t, W) => {
      const { game, D } = t, p = game.player, V = game.view, eye = p.pos.clone(), out = {}, few = [], bad = [];
      const chests = W.interact.filter((q) => q.kind === 'chest' && !(game.keptBy(q.chest) && game.keptBy(q.chest).type !== 'dark_mouth') && q.y > 0);   // (one lies on the lagoon's bed)
      // [its name, what the prompt is of, x, z, y, how high he looks, how far its body goes, where its front looks (null: every side is one)]
      const all = [
        ...W.vistas.map((o) => [o.id, o, o.x, o.z, o.y, 0.95, 0.3, o.rot]),
        ...chests.map((o) => [o.chest.id, o, o.x, o.z, o.y, 0.4, 0.4, o.chest.rot]),
        ...W.interact.filter((q) => q.kind === 'bench').map((o, i) => ['bench ' + (i + 1), o, o.x, o.z, o.y, 0.5, 0.5, null]),
        ...W.logs.map((o) => ['log ' + o.key, o, o.x, o.z, o.y, 0.28, 0.3, o.rot]), ...W.bottles.map((o) => ['bottle ' + o.key, o, o.x, o.z, o.y, 0.12, 0.3, null]),
        ...W.curios.filter((o) => !/:look$/.test(o.id) && !o.off).map((o) => { const q = o.at || o; return [o.id, o, q.x, q.z, o.y, o.aim ?? { sign: 1.05, kit_ruin_lampstump: 0.8 }[o.prop] ?? 0.35, q.r || (o.solid && o.solid.body !== false && (o.solid.r || o.solid.hz)) || 0.3, o.prop === 'sign' ? o.rot : null]; }),
      ];
      const sees = (a, b) => W.probeSegment(a.x, a.y, a.z, b.x, b.y, b.z, 0.02, { terrain: true, water: false, decks: true, top: 'body', clear: 0, ignore: (q) => Math.hypot(q.x - b.x, q.z - b.z) < q.r + 0.15 || q.y1 < a.y }) >= 1 - 0.35 / a.distanceTo(b);
      for (const cam of ['fp', 'tp']) {
        D.setView(cam, { instant: true });
        for (const [name, o, x, z, y, up, r, front] of cam === 'fp' ? all : all.slice(0, W.vistas.length)) {
          let n = 0, ok = 0;
          for (let i = 0; i < 16; i++) for (const d of [0.5, 0.8, 1.2]) {
            const a = i * Math.PI / 8, px = x + Math.sin(a) * (r + d), pz = z + Math.cos(a) * (r + d), at = { x, y: y + up, z };
            if ((front !== null && Math.cos(a - front) < 0.05) || !W.walkable(px, pz, y)) continue;
            D.teleport(px, pz, a + Math.PI, 0); const f = W.groundFor(px, pz, y + 0.3, true, {}); if (Math.abs(f - y) > 0.9) continue;
            p.pos.y = f; p.prev.copy(p.pos); p._sim.copy(p.pos); V.snap();   // (up on the ledge, not under it)
            if (!sees(V.simEye(eye), at)) continue;
            for (let k = 0; k < (cam === 'tp' ? 5 : 2); k++) { D.aimAt(at.x, at.y, at.z); game._tgt = null; t.frames(2); }
            n++; if (game.target && game.target.o === o) ok++; else bad.push([name, cam, Math.round(i * 22.5), d, label(game)]);
          }
          out[`${name} ${cam}`] = `${ok}/${n}`; if (n < 9) few.push(name);
        }
      }
      t.note('prompts', out); t.ok(all.length > 45, 'all of them', all.length);
      t.eq(few.join(), '', 'each can be stood before'); t.eq(JSON.stringify(bad.slice(0, 8)), '[]', 'its prompt from every one of those places');
    })],
    ['its curios and sites (S-086b): each says its line, by turns in both cameras; the round door at the foot of the cliff is out of reach', run(async (t, W, S) => {
      const { game, D } = t, grid = W.bfs(W.buildWalk()), had = JSON.stringify([S.coins, S.chests, S.collect]); let n = 0;
      for (const c of W.curios) {
        if (!/:(site|lampstand|chalk|coconuts|kite|warmtoes|driftwood|tidepool|palm|gullrock|chalktree|shells|cairn|signpost|fill)-/.test(c.id)) continue;
        const cam = n++ % 2 ? 'tp' : 'fp', q = c.at || c, r = (q.r || (c.solid && (c.solid.r || c.solid.hz)) || 0) + 0.9, front = c.rot || 0, want = c.verb + ' · ' + text(c.label), up = c.aim ?? { sign: 1.05, kit_ruin_lampstump: 0.8 }[c.prop] ?? 0.35;
        D.setView(cam, { instant: true });
        let got = null, ways = 0;
        for (const da of [0, 0.7, -0.7, 1.5, -1.5, 2.4, -2.4, Math.PI]) {
          const x = q.x + Math.sin(front + da) * r, z = q.z + Math.cos(front + da) * r;
          if (!W.isReached(grid, x, z, false) || Math.abs(W.ground(x, z) - c.y) > 1.2) continue;
          ways++; put(t, x, z, q.x, q.z); got = lookAt(t, q.x, c.y + up, q.z); if (got === want) break;
        }
        if (c.site === 'vaultDoor') { t.ok(ways === 0, 'the Vault\'s door: nobody gets there before its stair opens'); continue; }
        if (!t.eq(got, want, `${c.id} by ${cam}: its prompt`)) continue;
        t.press('interact'); t.frames(2); t.eq(read(t).join(' / '), text(c.lines[0]), `${c.id}: its line`);
      }
      t.eq(n, W.curios.filter((c) => !/look$/.test(c.id)).length, 'all of them'); t.ok(n >= 37, 'and that many', n);
      t.eq(JSON.stringify([S.coins, S.chests, S.collect]), had, 'they give nothing and save nothing');
      // the door seen from the ledge at its foot: the line is there for S-297
      const v = W.curios.find((c) => c.site === 'vaultDoor'); put(t, v.x, v.z - 1.4, v.x, v.z); t.eq(lookAt(t, v.x, v.y + 1.2, v.z), 'Look · A round stone door', 'its line waits');
    })],
  ];
}
