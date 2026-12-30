// The `collect` in-page suite: the collectible kinds in the world and on the screen (registered by js/debug/tests.js; only
// loaded with ?debug=1). CI runs it at 1920x1080 and on a portrait phone, 390x844. The pure rules are tests/collect.test.js.
// S-072, heart petals and up to 14 hearts:
//   rows of hearts     3, 8, 7, 8 and 14 of them: seven to a row (four on a narrow window), the counters under the last row
//   the top row's fit  every screen from 568 px up: hearts, ring and counters clear of the compass and the minimap
//   the audit          14 hearts, and 13 with the petal ring, with the tool slot and a real boss fight's bar
//   narrow phones      320 to 430 px wide, in a frame of that width: hearts, ring and counters clear of the top row's buttons
//   sideways phones    568 to 932 px wide, in the same frame: a long objective line clear of the counters and the touch buttons
//   the ring           hidden, then one to five petals, right of the last heart in its row
//   a petal in the world   chime and glint once per approach, walked into: the box, the count, the save; gone for good
//   rolled, swung through   taken on the ground as on a walk, in both cameras; the box outlasts the swings still coming
//   what holds it      a menu, a line, a hop, a wrong height, `off`; a realm swap takes it away
//   six petals         "Heart petal 3/6", the sixth a whole heart, the seventh 1/6 again
//   quit at its box    Continue: his, once, and no box
//   beats in turn      petals from an activity's effects wait for the open line and show one after another
//   while dizzy        a petal from an effect waits until Pip has woken at the Tree
//   on a bench         …and until he is up from it (S-080)
// S-074, the Field Notes' Completion tab (the counting is tests/completion-v2.test.js):
//   keyboard and pad   {tabNext} to it, its groups and rows, {ok} folds a land; nothing is saved
//   touch              taps on the tab, a heading and a row, with nothing in the way; every row has its picture
//   the audit          the tab folded, unfolded and on a row, the strip on the card whichever tab is open
//   the keys           a chest, a pouch, a visit and a dungeon's chest count as the game saves them; the tracker's percentage
// S-076, Hoot's vistas (the rules are tests/vistas.test.js, the places tests/world.test.js):
//   the prompt         Sketch by each post with the look on its view; none 25° aside, up, down or two steps off, but with the look on the easel itself; both cameras
//   sketching          the pencil and its sound, the card, "(n/3) · +5 gems", the post's card and the Board; again: nothing paid
//   ends early         a menu, a line, dizziness, quitting and a realm swap under the pencil: paid once, said, nothing left over
//   the tenth          its page and its note in the Field Notes' Lore tab, each sketch large with its caption
//   the Board          read in the plaza by keyboard, pad and touch; thirty places, names in pencil, captions; the audit
//   a full Board       thirty pinned up, in windows of many sizes: no card on the row below, the chosen one scrolled to
//   the first easel    off the Peaks bridge, at its back: the line sends Pip round to its card, and says what it is for there
//   what it costs      draw calls of the posts and the Board; the first sight of a sketch compiles nothing
// In files of their own:
//   js/debug/tests/letters.js      the Bottle Chain and the Lamp Logs (S-075a)
//   js/debug/tests/lighthouse.js   Pinch's Lighthouse inside, with the bottle shelf (S-075b)
//   js/debug/tests/hollows.js      the Hollows, from the fairy rings to the prize (S-073)
//   js/debug/tests/grotto.js       Puddle's Grotto and side story 7, from the first Peek to his uncle's proud line (S-077)
//   js/debug/tests/glb-slots.js    a GLB in the slots of the easel, the Board, the jetty and Puddle (S-079)
import { CFG, SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { apply } from '../../cond.js';
import { PETALS, count, petalsHeld } from '../../content/collect.js';
import { PETAL } from '../../collect-mod.js';
import { Pickup } from '../../entities.js';
import { audit } from '../../hud/hud.js';
import { hud as TH } from '../../tune.js';
import { t as text } from '../../text/index.js';
import { HEART_COLS, HEART_COLS_NARROW, ringAt, topFit } from '../../ui.js';
import { completionV2 } from '../../completion.js';
import { REALMS } from '../../realms/index.js';
import { STATS } from '../../realms/stats.js';
import { BOARD, VISTAS } from '../../content/vistas.js';
import { cellStyle, sheetReady } from '../../hud/icons.js';
import { COLLECT_CELLS } from '../../realms/fallbacks.js';
import { Assets } from '../../assets.js';
import { letterTests } from './letters.js';
import { lighthouseTests } from './lighthouse.js';
import { hollowTests } from './hollows.js';
import { grottoTests } from './grotto.js';
import { slotTests } from './glb-slots.js';

const FIX = {};
/** a save fixture by name (fetched once from the served repo) → a fresh copy */
async function fixture(name) {
  if (!FIX[name]) FIX[name] = await (await fetch(new URL('../../../tests/fixtures/saves/' + name + '.json', import.meta.url))).json();
  return structuredClone(FIX[name]);
}
/** Continue `obj` and run the session's fade and greeting out */
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg || game.ui.menu); i++) { if (game.ui.dlg) t.dlgDone(); if (game.ui.menu === 'controls') game.ui.closeControls(); t.frames(3); }
  t.clearEnemies(); t.resetPlayer();
  game.ui.coach.stop(); game.ui.coach.hints.length = 0; game.ui.feed.clear(); game.ui.notices.reset();
  t.frames(2);
}
/** a save early on, with three hearts and no petals */
const fresh = async (t) => { load(t, await fixture('act1-fresh')); t.D.setTime(12); t.D.freezeTime(true); t.D.freezeAI(true); return t.game.S; };
const box = (e) => e.getBoundingClientRect();
const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const feedLines = (game) => game.ui.feed.lines.filter((l) => !l.out).map((l) => l.txt.textContent);
/** n hearts (all full) and k petals toward the next */
function hearts(t, n, k = 0) {
  const S = t.game.S;
  S.maxHp = S.hp = n * 2;
  S.collect.petal = Object.fromEntries(PETALS.slice(0, k).map((key) => [key, true]));
  t.frames(2);
  still(t.game.ui);
}
/** the pops of the ring and the hearts, finished (they are drawn bigger meanwhile), and the row's shake when he has fewer than before */
const still = (ui) => { for (const e of [ui.petalRing, ui.hearts, ...ui.hearts.children]) for (const a of e.getAnimations()) if (a.effect.getTiming().iterations !== Infinity) a.finish(); };
/** the hearts on the screen, row by row from the top: how many in each */
function rows(ui) {
  const out = new Map();
  for (const e of ui.hearts.children) { const y = Math.round(box(e).top); out.set(y, (out.get(y) || 0) + 1); }
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map((r) => r[1]);
}
/** an empty hidden frame, w × h px, with the game's style sheet, whose window rules look at the frame → { f, doc } */
async function frame(w, h) {
  const f = document.createElement('iframe');
  f.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;border:0;visibility:hidden`;
  document.body.append(f);
  const doc = f.contentDocument, css = doc.createElement('link');
  await new Promise((ok, no) => { css.rel = 'stylesheet'; css.href = document.querySelector('link[rel="stylesheet"][href*="styles.css"]').href; css.onload = ok; css.onerror = () => no(new Error('no style sheet')); doc.head.append(css); });
  return { f, doc };
}
/** the HUD's top as it stands, copied into a frame as a portrait phone's (`lay-land`: a sideways one's): the style sheet's width rules look at the frame
 *  → { width(px), set(n hearts, k petals, gems), line(text, fit) the objective line as fitTop has it, rects() → { name: rect }, done() } */
async function phoneFrame(t, lay = 'lay-port') {
  const { ui } = t.game, KEEP = '#tl, #tc, #toolslot, #touch', { f, doc } = await frame(390, lay === 'lay-port' ? 740 : 360);
  // (copied by way of a page that loads nothing, and only its boxes: a picture still on its way when the frame goes is a failed request)
  const root = document.implementation.createHTMLDocument('').importNode(ui.root, true), q = (s) => root.querySelector(s);
  root.classList.remove('lay-desk', 'lay-land', 'lay-port'); root.classList.add(lay); root.style.setProperty('--u', '1');
  q('#touch').classList.remove('hidden'); q('#touch').style.display = ''; if (lay === 'lay-land') q('.tb.tool').classList.remove('hidden');   // (it comes with the first tool, once the buttons are in use)
  for (const e of root.querySelectorAll('*')) if (e.matches('img, .tico') || !(e.closest(KEEP) || e.querySelector(KEEP))) e.remove();
  doc.body.append(root);
  await doc.fonts.load('700 15px Fredoka', '0123456789/'); await doc.fonts.ready;
  return {
    width(w) { f.style.width = w + 'px'; f.getBoundingClientRect(); },
    set(n, k, gems) {
      const H = q('#hearts'), R = q('#petalring'), at = ringAt(n, HEART_COLS);
      H.replaceChildren(...Array.from({ length: n }, () => { const e = doc.createElement('div'); e.className = 'heart'; return e; }));
      H.style.setProperty('--hcols', Math.min(n, HEART_COLS));
      R.classList.toggle('hidden', !k); R.style.setProperty('--rx', at[0]); R.style.setProperty('--ry', at[1]);
      q('.gems b').textContent = gems; q('.pots b').textContent = '3/3';
    },
    line(txt, fit) { q('#objline').classList.remove('infight'); q('#objline .obj').textContent = txt; q('#objline').style.maxWidth = fit.ow + 'px'; q('#compass').style.width = fit.cw + 'px'; q('#compass').style.height = fit.ch + 'px'; },
    rects() {
      const out = {}, add = (name, e) => { const r = box(e); if (r.width && r.height) out[name] = r; };
      [...q('#hearts').children].forEach((e, i) => add('heart' + (i + 1), e));
      add('petalring', q('#petalring')); add('counters', q('#counters')); add('compass', q('#compass')); add('toolslot', q('#toolslot')); if (lay === 'lay-land') { add('seeds', q('#seeds')); add('objective', q('#objline .obj')); }
      for (const e of root.querySelectorAll('#touch .tb')) add('touch.' + e.dataset.a, e);
      return out;
    },
    done() { f.remove(); },
  };
}
const chunks = (n, c) => Array.from({ length: Math.ceil(n / c) }, (_, i) => Math.min(c, n - i * c));
/** a straight open walk of `len` m on level ground near the plaza → { x, z, yaw } with its unit way dx, dz */
function lane(t, len = 16) {
  const W = t.game.world;
  for (let r = 6; r < 70; r += 4) for (let a = 0; a < 24; a++) {
    const x = Math.sin((a / 24) * Math.PI * 2) * r, z = Math.cos((a / 24) * Math.PI * 2) * r;
    for (let b = 0; b < 12; b++) {
      const yaw = (b / 12) * Math.PI * 2, dx = Math.sin(yaw), dz = Math.cos(yaw);
      let ok = true;
      for (let d = -1; ok && d <= len; d += 0.5) for (const s of [-0.8, 0, 0.8]) {
        const px = x + dx * d + dz * s, pz = z + dz * d - dx * s;
        if (!W.walkable(px, pz) || Math.abs(W.ground(px, pz) - W.ground(x, z)) > 0.5 || W.interact.some((o) => Math.hypot(o.x - px, o.z - pz) < 3)) { ok = false; break; }
      }
      if (ok) return { x, z, yaw, dx, dz };
    }
  }
  return null;
}
/** a petal record `d` m along lane L, in the world's list → the record */
function put(t, L, d, key = PETALS[0], o = {}) {
  const rec = { kind: 'petal', key, x: L.x + L.dx * d, z: L.z + L.dz * d, ...o };
  t.game.world.pickups.push(rec);
  t.frames(2);
  return rec;
}
const petalOf = (game, rec) => game.pickups.find((p) => p.alive && p.rec === rec) || null;
/** stand Pip d m along lane L, looking along it */
const at = (t, L, d) => { t.D.teleport(L.x + L.dx * d, L.z + L.dz * d, L.yaw, 0); t.frames(2); };
/** fn() run, the sounds and the additive sparks it made → { sounds: [{ n, x, z }], sparks: [the particle as spawned] } */
function listen(t, fn) {
  const A = t.G.audio, P = t.game.fx.add, sf = A.sfx, sp = P.spawn, sounds = [], sparks = [];
  A.sfx = function (n, o) { sounds.push({ n, x: o && o.x, z: o && o.z }); return sf.call(this, n, o); };
  P.spawn = function (o) { sparks.push({ x: o.x, y: o.y, z: o.z, color: o.color, size: o.size }); return sp.call(this, o); };
  try { fn(); } finally { A.sfx = sf; P.spawn = sp; }
  return { sounds, sparks };
}
const chimes = (r) => r.sounds.filter((s) => s.n === 'petalChime');
const glints = (r) => r.sparks.filter((s) => s.color === PETAL.color);

// ---- the Completion tab
/** the end of chapter 7, standing on the plaza: some of everything found */
const ch7 = async (t) => { load(t, { ...(await fixture('v8-ch7')), realm: { id: 'home', spawn: null }, px: null, pz: null }); return t.game.S; };
const tally = (S) => completionV2(S, STATS, REALMS);
/** the list as the player reads it → { total, groups: [{ id, title, share, sub, open, rows: { Chests: '8/19' } }] } */
function readTab(ui) {
  const L = ui.journalEl.querySelector('.jlist'), groups = [], tx = (e, s) => (e.querySelector(s) || { textContent: '' }).textContent;
  for (const e of L.querySelectorAll('.jrow')) {
    if (e.dataset.g) groups.push({ id: e.dataset.g, title: tx(e, '.jtt'), share: tx(e, '.jcn').replace(/[▾▸]/, ''), sub: tx(e, '.jist'), open: e.getAttribute('aria-expanded') === 'true', rows: {} });
    else groups[groups.length - 1].rows[tx(e, '.jtt')] = tx(e, '.jcn');
  }
  return { total: tx(L, '.jbcount'), groups };
}
/** open the Field Notes on Completion */
function openTab(t) { t.D.press('journal', 0); t.frames(2); t.game.ui.journal.setTab('completion'); t.frames(1); return readTab(t.game.ui); }
/** unfold every group */
const openRows = (ui, J) => { J.setTab('completion'); for (const g of readTab(ui).groups) if (!g.open) heading(ui, g.id).click(); };
// ---- Hoot's vistas
const V = (game) => game.vistas, post = (game, id) => game.world.vistas.find((o) => o.id === id);
/** by post `id` with the look `yaw`, `pitch` degrees off its view, `back` m on the sketcher's side and `side` m beside it */
function by(t, id, { yaw = 0, pitch = 0, back = 1, side = 0.5 } = {}) {
  const o = post(t.game, id), s = Math.sin(o.look.yaw), c = Math.cos(o.look.yaw), D2R = Math.PI / 180;
  t.D.teleport(o.x - s * back - c * side, o.z - c * back + s * side, o.look.yaw + yaw * D2R, o.look.pitch + pitch * D2R);
  t.game._tgt = null; t.frames(3);
  return t.game.target;
}
/** press Use on the view of `id` and let the pencil run: `sec` seconds of play */
function draw(t, id, sec = 0) { by(t, id); t.press('interact'); t.frames(1 + Math.round(sec * 60)); }
const cardUp = (ui) => !ui.sketchCard.el.classList.contains('hidden');
/** the Board's places as the player sees them → { on: [names pinned up], known: [names in pencil], n } */
function readBoard(ui) {
  const L = [...ui.boardEl.querySelectorAll('.bslot')];
  return { n: L.length, on: L.filter((e) => e.classList.contains('on')).map((e) => e.querySelector('.vsk b').textContent), known: L.filter((e) => e.classList.contains('known')).map((e) => e.textContent) };
}
/** how far (px) a pinned card reaches past the top of the place under it, at worst; below 0: the gap there is */
const overrun = (L) => Math.max(...L.map((e, i) => (e.classList.contains('on') && L[i + BOARD.cols] ? box(e).bottom - box(L[i + BOARD.cols]).top : -99)));
/** the open Board, copied into a frame: a desktop window of w × h px at HUD scale hs → { over, scrolls, last (the last card can be scrolled to) } */
async function boardFrame(t) {
  const { f, doc } = await frame(1280, 720), root = document.implementation.createHTMLDocument('').importNode(t.game.ui.root, false);
  root.className = 'lay-desk';
  // (by way of the page that loads nothing, like phoneFrame's: copied straight into the frame, a picture asks for its file there, and one still on its way when the frame
  // goes is a failed request; the page under it has its size)
  root.append(root.ownerDocument.importNode(t.game.ui.boardEl, true));
  for (const e of root.querySelectorAll('img')) e.remove();
  root.querySelector('.bgrid').style.backgroundImage = '';
  doc.body.append(root);
  await doc.fonts.load('600 15px Fredoka', 'abc'); await doc.fonts.load('400 15px Fredoka', 'abc'); await doc.fonts.ready;
  const g = root.querySelector('.bgrid'), L = [...g.children];
  return {
    at(w, h, hs) {
      f.style.width = w + 'px'; f.style.height = h + 'px';
      root.style.setProperty('--u', String(Math.min(TH.uMax, Math.max(TH.uMin, Math.min(w / 1920, h / 1080) * TH.uK)) * hs));
      g.scrollTop = 0;
      const over = +overrun(L).toFixed(1), scrolls = g.scrollHeight > g.clientHeight + 1;
      g.scrollTop = 1e5;
      const G = box(g), on = L.filter((e) => e.classList.contains('on')), last = on.length > 0 && box(on[on.length - 1]).bottom <= G.bottom;
      return { over, scrolls, last, card: Math.round(box(L[0]).height), tall: Math.round(G.height) };
    },
    done() { f.remove(); },
  };
}
/** what is drawn on the sheet that the posts and the Board in the world show → { 'card <id>' | 'place <1-30>': the mean colours of 6 × 4 patches of it } */
function drawn(game) {
  const { L, x, posts } = V(game).view, out = {}, cw = L.cork[2] / BOARD.cols, ch = L.cork[3] / BOARD.rows, NX = 6, NY = 4;
  const patches = (a, b, w, h) => {
    const W = Math.floor(w), H = Math.floor(h), d = x.getImageData(Math.round(a), Math.round(b), W, H).data, s = new Float64Array(NX * NY * 3), n = new Float64Array(NX * NY);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = Math.floor((j / H) * NY) * NX + Math.floor((i / W) * NX), p = (j * W + i) * 4; n[k]++; for (let c = 0; c < 3; c++) s[k * 3 + c] += d[p + c]; }
    return s.map((v, k) => v / n[Math.floor(k / 3)]);
  };
  posts.forEach((o, i) => { out['card ' + o.id] = patches(...L.cards[i]); });
  for (let i = 0; i < BOARD.slots; i++) out['place ' + (i + 1)] = patches(L.cork[0] + (i % BOARD.cols) * cw, L.cork[1] + Math.floor(i / BOARD.cols) * ch, cw, ch);
  return out;
}
/** the names in b that look different in a (a patch more than 8 of 255 off: the same picture drawn again, by the GPU or not, is within 2) */
const redrawn = (a, b) => Object.keys(b).filter((k) => b[k].some((v, i) => Math.abs(v - a[k][i]) > 8)).join(', ');
/** ... drawn(), once every painting, the cork and the font are in (a late one draws the sheet again) */
async function drawnStill(t) {
  let a = null, b = drawn(t.game);
  for (let i = 0; i < 40 && !(a && !V(t.game).stale && !redrawn(a, b)); i++) { a = b; await t.wait(250); t.frames(1); b = drawn(t.game); }
  return b;
}
const NAMES = ['The Isle from the Bridge', 'The Lighthouse from Islet 1', 'Where the River Starts'], DUSK = ['The Last Light', 'Steam and Stacks'];   // (home's, and Duskwick's: S-086b)
const heading = (ui, id) => ui.journalEl.querySelector(`.jrow[data-g="${id}"]`);
const pct = (ui) => { ui.closeMenu(true); ui.openPause(); const e = ui.pauseEl.querySelector('.tchip[data-k="pct"] b').textContent; ui.closeMenu(true); return e; };

export default function register(suite) {
  suite('collect', [
    ['rows of hearts: 3, 8, 7, 8 and 14 of them, seven to a row, the counters under the last', async (t) => {
      const { ui } = t.game, desk = ui.lay === 'desk';
      await fresh(t);
      if (!desk || innerWidth >= 1280) t.eq(topFit(ui.lay, innerWidth, ui.u, 14, true).cols, HEART_COLS, `seven to a row at ${innerWidth}×${innerHeight}`);
      for (const n of [3, 8, 7, 8, 14]) {
        hearts(t, n);
        const got = rows(ui), want = chunks(n, ui.fit.cols), last = Math.max(...[...ui.hearts.children].map((e) => box(e).bottom));
        t.eq(JSON.stringify(got), JSON.stringify(want), n + ' hearts, row by row');
        t.ok(box(ui.counters).top >= last - 0.5, n + ' hearts: the counters start under them', { last, counters: box(ui.counters).top });
        t.eq(ui.hearts.children.length, n, n + ' hearts on the screen');
        if (n === 14 && ui.fit.cols === HEART_COLS) {
          const e = ui.hearts.children, a = box(e[0]), b = box(e[7]);
          t.near(b.left, a.left, 0.5, 'the 8th heart starts the second row, under the first');
        }
      }
    }],

    ['the top row fits from a small sideways phone to a wide desktop: hearts, petal ring and counters clear of the compass and the minimap, the compass and the boss bar of a phone\'s touch buttons', (t) => {
      const bad = [];
      for (const [w, h] of [[640, 800], [700, 600], [800, 600], [820, 1180], [1024, 768], [1280, 720], [1920, 1080], [2560, 1080]]) {
        const u = Math.min(TH.uMax, Math.max(TH.uMin, Math.min(w / 1920, h / 1080) * TH.uK));
        for (const n of [3, 4, 7, 8, 11, 13, 14]) for (const ring of [false, true]) {
          const f = topFit('desk', w, u, n, true, 1, 160 * u, ring), two = n > f.cols, last = ringAt(n, f.cols)[0];
          const right = 24 * u + Math.max(Math.min(n, f.cols) * 39 * u - 3 * u, ring ? last * 39 * u + 32 * u : 0, two ? 0 : 160 * u);
          if (!(right + 4 <= w / 2 - f.cw / 2 && w / 2 + f.cw / 2 + 4 <= w - (24 + TH.miniSize) * u && f.cw >= 200 * u - 0.01)) bad.push(['desk', w, h, n, ring, f.cols, Math.round(right), Math.round(w / 2 - f.cw / 2)]);
          if (![HEART_COLS, HEART_COLS_NARROW].includes(f.cols)) bad.push(['cols', w, n, f.cols]);
        }
      }
      // a sideways phone, with and without a notch (59 px), the counters 130 px wide; its touch buttons, with Lock, take 192 px of the top row's right end
      for (const [w, notch] of [[568, 0], [640, 0], [667, 0], [740, 0], [844, 47], [932, 59]]) for (const touch of [0, 192 + notch]) for (const n of [3, 7, 8, 13, 14]) for (const ring of [false, true]) {
        const f = topFit('land', w, 1, n, true, 1, 130, ring, 16 + notch, touch), last = ringAt(n, f.cols)[0];
        const right = 16 + notch + Math.max(Math.min(n, f.cols) * 20 - 2, ring ? last * 20 + 16 : 0, n > f.cols ? 0 : 130), low = 16 + notch + Math.max(130, Math.min(n, f.cols) * 20 - 2);
        if (!(f.ow >= 160 && low + 2 <= w / 2 - f.ow / 2 && (!touch || w / 2 + f.ow / 2 + 2 <= w - touch + 46))) bad.push(['land, the objective line', w, n, touch, Math.round(f.ow)]);
        if (!(right + 2 <= w / 2 - f.cw / 2 && low + 2 <= w / 2 - f.bw / 2 && f.cols === HEART_COLS && (!touch || w / 2 + Math.max(f.cw + 4, f.bw) / 2 + 2 <= w - touch))) bad.push(['land', w, n, ring, touch, f.cols, right, Math.round(w / 2 - f.cw / 2), Math.round(w / 2 - f.bw / 2)]);
      }
      t.eq(bad.length, 0, 'fits: ' + JSON.stringify(bad));
    }],

    ['14 hearts and a boss bar: no forbidden overlap at this viewport, nor with the petal ring and the tool slot', async (t) => {
      const { game, D } = t, { ui } = game, out = [];
      const A = async (name) => { await t.wait(380); await t.nextFrame(); t.settle(); const a = audit(); out.push([name, a.count, a.list]); return a; };
      await fresh(t);
      const I = game.input, was = I.touchVisible;
      if (ui.lay !== 'desk') I.showTouch();   // a phone's buttons share the top row
      D.give('lantern'); D.gems(1230); D.pose('plaza-S'); D.god(true); D.freezeAI(false);
      hearts(t, 14); let a = await A('14 hearts');
      t.ok(a.rects.hearts && a.rects.counters && !a.rects.petalring && a.rects.toolslot, 'the hearts, the counters and the tool slot are up, no ring', a.rects);
      hearts(t, 7, 5); a = await A('7 hearts, 5 petals');
      t.ok(!!a.rects.petalring, 'the ring is up beside a full row', a.rects);
      D.cutscene('bossIntro', 'woods'); t.frames(170);
      hearts(t, 14); a = await A('14 hearts, boss');
      t.ok(!!game.fight && !!a.rects.bossbar && a.rects.bossbar[2] > 150, 'a fight, its bar on the screen', { fight: game.fight && game.fight.phase, bar: a.rects.bossbar });
      hearts(t, 13, 5); await A('13 hearts, 5 petals, boss');
      hearts(t, 7, 5); await A('7 hearts, 5 petals, boss');
      ui.feed.push(text('ui.petal.count', { n: 5, total: 6 }), { kind: 'gain' }); t.frames(1); await A('with a line in the feed');
      game.endFight(true); D.pose('spawn');
      if (!was && I.touchRoot) { I.touchVisible = false; I.touchRoot.classList.add('hidden'); I.setDevice('keyboard'); }
      t.frames(2);
      t.note('states', out.map((r) => r[0] + ': ' + r[1]).join(', '));
      t.eq(out.reduce((s, r) => s + r[1], 0), 0, 'forbidden overlaps: ' + JSON.stringify(out.filter((r) => r[1])));
    }],

    ['a portrait phone from 320 to 430 px wide: the hearts, the petal ring and the counters clear of each other, the buttons and the compass', async (t) => {
      await fresh(t); t.D.give('lantern'); t.frames(2);
      const bad = [], size = {}, F = await phoneFrame(t);
      try {
        for (const w of [320, 330, 340, 344, 349, 350, 353, 358, 359, 360, 371, 372, 375, 390, 430]) {
          F.width(w);
          for (const [n, k, gems] of [[3, 0, 180], [7, 0, 1230], [7, 5, 1230], [7, 5, 12345], [8, 1, 12345], [14, 0, 1230], [13, 5, 12345]]) {
            F.set(n, k, gems);
            const r = F.rects(), names = Object.keys(r), mine = names.filter((q) => /^heart|petalring|counters/.test(q));
            if (names.filter((q) => /^touch/.test(q)).length < 8 || !r.toolslot || !r.compass || mine.length !== n + 1 + (k ? 1 : 0) || Math.abs(r['touch.pause'].right - (w - 14)) > 0.5) bad.push([w, n, k, 'not the phone', names]);
            for (const [i, a] of mine.entries()) {
              for (const b of [...mine.slice(i + 1), ...names.filter((q) => !mine.includes(q))]) { const px = inter(r[a], r[b]); if (px > 0.5) bad.push([w, n + 'h' + k + 'p', gems, a, b, Math.round(px)]); }
              if (r[a].left < 4 || r[a].right > w) bad.push([w, n, k, a, 'off the screen']);
            }
            size[w] = +r.heart1.width.toFixed(1);
            if (k) size[w + 'gap'] = Math.min(size[w + 'gap'] ?? 99, +Math.min(r['touch.journal'].left - r.petalring.right, r['touch.journal'].bottom > r.counters.top ? r['touch.journal'].left - r.counters.right : 99).toFixed(1));
          }
        }
      } finally { F.done(); }
      t.note('heart', size);
      t.eq(bad.length, 0, 'overlaps: ' + JSON.stringify(bad.slice(0, 40)));
      t.ok(size[320] >= 14 && size[360] >= 16 && size[390] === 18, 'the hearts stay big enough to read', size);
    }],

    ['a sideways phone from 568 to 932 px wide: a long objective line wraps, clear of the counters, the hearts, the compass and the touch buttons', async (t) => {
      await fresh(t); t.D.give('lantern'); t.frames(2);
      const bad = [], lines = {}, F = await phoneFrame(t, 'lay-land');
      try {
        for (const w of [568, 640, 667, 740, 844, 932]) for (const [n, gems] of [[3, 180], [7, 1230], [14, 12345]]) {
          F.width(w); F.set(n, 0, gems);
          const c = F.rects().counters, fit = topFit('land', w, 1, n, true, 1, c.width, false, c.left, 192);
          F.line('Find the Starseeds · Bridge to Frostbun\u00a0· 137\u00a0m', fit);
          const r = F.rects(), mine = ['seeds', 'objective'];
          if (mine.some((q) => !r[q]) || !r['touch.journal'] || !r['touch.lockOn'] || !r['touch.tool']) { bad.push([w, n, 'not the phone', Object.keys(r)]); continue; }
          for (const a of mine) for (const b of Object.keys(r).filter((q) => !mine.includes(q))) { const px = inter(r[a], r[b]); if (px > 0.5) bad.push([w, n + 'h', gems, a, b, Math.round(px)]); }
          lines[w] = Math.max(lines[w] || 0, Math.round(r.objective.height / 15));
        }
      } finally { F.done(); }
      t.note('lines', lines);
      t.eq(bad.length, 0, 'overlaps: ' + JSON.stringify(bad.slice(0, 40)));
      t.ok(lines[568] <= 3 && lines[640] <= 2 && lines[932] === 1, 'on few lines', lines);
    }],

    ['a longer goal on a phone: the prompts and the coach keep below the objective line, however many lines it takes', async (t) => {
      const { game } = t, { ui } = game, was = ui.obj, low = () => Math.round(Math.max(...[ui.compassEl, ui.objEl].map((e) => box(e).bottom)) + 6);
      await fresh(t);
      try {
        const tops = ['Rest', 'Find the Starseeds · Bridge to Frostbun, then over the long bridge and on up to the Peaks, past the windmill and the second river'].map((text) => {
          ui.obj = { id: 'x', text }; ui.updateObjective(game);
          t.eq(ui.safeTop, low(), `"${text.slice(0, 20)}": the free area starts under the line`);
          return ui.safeTop;
        });
        t.ok(ui.lay === 'desk' ? tops[1] === tops[0] : tops[1] > tops[0], ui.lay + ': lower for the longer one on a phone', tops);
      } finally { ui.obj = was; ui.markersDirty = true; ui.updateObjective(game); t.frames(2); }
    }],

    ['the petal ring: hidden with none, one to five petals, right of the last heart in its row', async (t) => {
      const { ui } = t.game, R = ui.petalRing;
      await fresh(t);
      for (const n of [3, 7, 8, 13]) for (let k = 0; k <= 5; k++) {
        hearts(t, n, k);
        const on = [...R.children].map((e) => getComputedStyle(e).backgroundColor === 'rgb(255, 159, 192)'), shown = getComputedStyle(R).display !== 'none';
        t.eq(shown, k > 0, `${n} hearts, ${k} petals: ${k ? 'shown' : 'hidden'}`);
        t.eq(JSON.stringify(on), JSON.stringify([0, 1, 2, 3, 4, 5].map((i) => i < k)), `${k} petals filled, in order`);
        if (!k) continue;
        const h = box(ui.hearts.lastElementChild), r = box(R), mid = (q) => (q.top + q.bottom) / 2;
        t.ok(r.left >= h.right - 0.5 && r.left - h.right < h.width * 0.5 && Math.abs(mid(r) - mid(h)) < h.height * 0.15, `${n} hearts: beside the last one, in its row`, { ring: [r.left, r.top, r.width], heart: [h.left, h.top, h.width] });
        t.ok(r.width >= 12 && [...ui.hearts.children].every((e) => inter(box(e), r) < 1), 'big enough to count, over no heart', r.width);
      }
      // a new petal pops it; the same count again does not
      hearts(t, 3, 1);
      t.game.S.collect.petal[PETALS[1]] = true; t.frames(1);
      const pop = R.getAnimations();
      t.ok(pop.length === 1 && pop[0].effect.getKeyframes()[0].transform === 'scale(1.4)' && pop[0].effect.getTiming().duration === 350, 'pops from 1.4 in 0.35 s', pop.length);
      for (const a of pop) a.finish();
      t.frames(10);
      t.eq(R.getAnimations().length, 0, 'once');
    }],

    ['a petal in the world: it chimes and glints once per approach; walked into, one box, the count, the save, and it is gone', async (t) => {
      const { game, D } = t, { ui, player: pl } = game;
      const S = await fresh(t), L = lane(t);
      t.ok(!!L, 'an open lane');
      if (!L) return;
      at(t, L, 0);
      const rec = put(t, L, 12), p = petalOf(game, rec);
      t.ok(!!p && p.root.parent === game.scene, 'drawn');
      if (!p) return;
      const y0 = game.world.ground(rec.x, rec.z), ys = [], rot = [];
      for (let i = 0; i < 240; i++) { t.frames(1); if (i % 5 === 0) { p.render(1, game.time); ys.push(p.root.position.y - y0); rot.push(p.root.rotation.y); } }
      t.near(Math.min(...ys), PETAL.up - PETAL.bob, 0.02, 'bobs down to 0.5 m'); t.near(Math.max(...ys), PETAL.up + PETAL.bob, 0.02, 'and up to 0.7 m');
      t.near((rot[rot.length - 1] - rot[0]) / ((rot.length - 1) * 5 / 60), Math.PI / 3, 0.02, '60° a second');
      let r = listen(t, () => t.frames(60));
      t.ok(!chimes(r).length && !glints(r).length, '12 m off: nothing yet', r.sounds);
      r = listen(t, () => { at(t, L, 4.5); t.frames(240); });
      t.eq(chimes(r).length, 1, '7.5 m off: one chime while he stays 4 s');
      t.ok(chimes(r).length && Math.hypot(chimes(r)[0].x - rec.x, chimes(r)[0].z - rec.z) < 0.01, 'from the petal');
      t.ok(glints(r).length === 2 && Math.hypot(glints(r)[0].x - rec.x, glints(r)[0].z - rec.z) < 0.5, 'a pink glint with it, and one more 2.4 s later', glints(r));
      r = listen(t, () => { at(t, L, 3.5); at(t, L, 5); t.frames(5); });
      t.eq(chimes(r).length, 0, 'a step back to 8.5 m is no new approach');
      r = listen(t, () => { at(t, L, 2); at(t, L, 5); t.frames(5); });
      t.eq(chimes(r).length, 1, 'gone 10 m off and back: it chimes again');
      // on foot into it
      const log = [], off = [EV.ITEM_GET, EV.COLLECT].map((k) => game.events.on(k, (q) => log.push([k, q.kind, q.key])));
      let d = 0;
      try {
        at(t, L, 10); t.move(0, 1);
        for (let i = 0; i < 90 && !ui.dlg; i++) { d = Math.hypot(pl.pos.x - rec.x, pl.pos.z - rec.z); t.frames(1); }
        t.move(0, 0);
      } finally { off.forEach((f) => f && f()); }
      t.ok(d < PETAL.r + 0.12 && d > PETAL.r - 0.25, 'taken as he comes within 0.8 m', d);
      t.ok(ui.dlg && ui.dlg.lines.length === 1 && ui.dlg.lines[0] === 'You found a heart petal! Six petals make a whole heart.' && pl.state === 'item', 'held up, one box', ui.dlg && ui.dlg.lines);
      t.eq(JSON.stringify(log.map((q) => q[0])), JSON.stringify([EV.ITEM_GET, EV.COLLECT]), 'one item-get, then one collect event', log);
      t.ok(log[1] && log[1][1] === 'petal' && log[1][2] === rec.key, 'the event names the petal', log);
      t.ok(!petalOf(game, rec) && !p.root.parent, 'not in the world any more');
      t.ok(store.get(SAVE_KEY).collect.petal[rec.key] === true, 'saved before the box closes');
      t.eq(feedLines(game).filter((l) => /petal/.test(l)).length, 0, 'the count waits for the box');
      t.ok(t.dlgDone() && pl.state === 'normal', 'the box closes');
      t.frames(2);
      t.ok(feedLines(game).includes('Heart petal 1/6'), 'then the count', feedLines(game));
      t.ok(petalsHeld(S) === 1 && ui.petalRing.querySelectorAll('.on').length === 1 && S.maxHp === 6, 'one petal in the ring, no heart', { held: petalsHeld(S), maxHp: S.maxHp });
      at(t, L, 0); at(t, L, 12); t.frames(30);
      t.ok(!ui.dlg && !petalOf(game, rec) && count(S, 'petal') === 1, 'nothing more there');
      load(t, store.get(SAVE_KEY)); at(t, L, 12); t.frames(10);
      t.ok(!ui.dlg && !petalOf(game, rec), 'nor after Continue');
      game.world.pickups.length = 0;
    }],

    ['rolled or swung through on the ground, a petal is taken as on a walk, in both cameras; its box outlasts the swings still coming', async (t) => {
      const { game, D } = t, { ui, player: pl } = game, S = await fresh(t), L = lane(t), miss = [], as = {};
      if (!t.ok(!!L, 'an open lane')) return;
      // what he is in the middle of (a roll or a swing in its last frame is over)
      const midst = () => (pl.state === 'dash' && pl.dashT + 0.02 < CFG.dashTime) || (pl.state === 'attack' && pl.attackT + 0.02 < pl.swingDur) ? pl.state : 'normal';
      /** at a run from 9 m along the lane, the petal at 12 m, act(frame, his place) each frame → what he was in the middle of as he took it, or null: past it */
      const run = async (act) => {
        await t.wait(130);   // (presses are dropped for 120 ms after a box closes)
        S.collect.petal = {}; game.world.pickups.length = 0; t.resetPlayer();
        at(t, L, 9); put(t, L, 12); t.move(0, 1);
        try {
          for (let i = 0; i < 200; i++) {
            const d = (pl.pos.x - L.x) * L.dx + (pl.pos.z - L.z) * L.dz;
            if (ui.dlg) return as.now;
            if (d > 14) break;
            as.now = midst(); act(i, d); t.frames(1);
          }
        } finally { t.move(0, 0); }
        return null;
      };
      try {
        for (const v of ['tp', 'fp']) {
          D.setView(v); const seen = [];
          for (const from of [10.2, 10.6, 11]) {
            let done = false;
            const st = await run((i, d) => { if (!done && d >= from) { done = true; t.press('dash'); } });
            if (st) seen.push(st); else miss.push([v, 'roll at', from]);
            t.dlgDone();
          }
          for (const every of [4, 10, 15, 21]) for (const lag of [0, Math.floor(every / 2)]) {
            const st = await run((i) => { if (i % every === lag) t.press('attack'); });
            if (st) seen.push(st); else miss.push([v, 'a swing every', every, lag]);
            if (st === 'attack') t.ok(pl.state === 'item' && !pl.trail.active && !pl.attackActive, v + ': the swing is over', { state: pl.state, trail: pl.trail.active });
            t.dlgDone();
          }
          as[v] = seen.join(' ');
          t.ok(seen.includes('dash') && seen.includes('attack'), v + ': taken in a roll and in a swing', seen);
        }
        t.eq(miss.length, 0, 'passed through: ' + JSON.stringify(miss));
        // the sword key also turns a page: the presses meant for the next swings neither hurry nor close the box
        const st = await run((i) => { if (i % 6 === 0) t.press('attack'); }), d = ui.dlg;
        t.ok(!!st && !!d, 'taken');
        for (let i = 0; i < 42; i++) { if (i % 6 === 0) t.press('attack'); t.frames(1); }
        t.ok(ui.dlg === d && d.chars < d.lines[0].length, 'seven more presses in 0.7 s: the box is up and still writing', { up: ui.dlg === d, chars: d && d.chars });
        t.frames(20); t.press('attack'); t.frames(2); t.press('attack'); t.frames(2);
        t.ok(!ui.dlg && pl.state === 'normal' && count(S, 'petal') === 1, 'after that two close it');
      } finally { game.world.pickups.length = 0; t.move(0, 0); t.note('taken in', { tp: as.tp, fp: as.fp }); }
    }],

    ['a menu, a line, a hop, another height or `off` hold it; a petal in a raised spot has a wider reach; a realm swap takes it away', async (t) => {
      const { game, D } = t, { ui, player: pl } = game, W = game.world;
      const S = await fresh(t), L = lane(t), none = (why) => t.ok(pl.state !== 'item' && count(S, 'petal') === 0, why, { state: pl.state, petals: count(S, 'petal') });
      if (!t.ok(!!L, 'an open lane')) return;
      try {
        at(t, L, 0);
        const rec = put(t, L, 8, PETALS[0], { off: true });
        t.ok(!petalOf(game, rec), 'off: not there'); at(t, L, 8); none('nor to be had');
        at(t, L, 0); rec.off = false; t.frames(2);
        const p = petalOf(game, rec);
        t.ok(!!p, 'there once it is on');
        ui.say(['A line.'], {}); D.teleport(rec.x, rec.z, L.yaw, 0); t.frames(20); t.ok(ui.dlg && ui.dlg.lines[0] === 'A line.', 'the line is still up'); none('under a line of dialogue');
        at(t, L, 0); t.dlgDone(); t.frames(2);
        ui.openPause(); D.teleport(rec.x, rec.z, L.yaw, 0); t.frames(20); none('under the pause menu');
        at(t, L, 0); ui.closeMenu(true); t.frames(2);
        // over it in the air: a hop that comes down beyond it takes nothing (a modal just closed eats a hop for 120 ms)
        await t.wait(130);
        at(t, L, 6.6); t.move(0, 1); t.frames(4); t.press('jump');
        let over = false;
        for (let i = 0; i < 40; i++) { t.frames(1); if (Math.hypot(pl.pos.x - rec.x, pl.pos.z - rec.z) < PETAL.r) { over = over || !pl.grounded; if (!pl.grounded) none('in the air over it'); } else if (over) break; }
        t.move(0, 0); t.ok(over, 'he did fly over it');
        if (pl.state === 'item') t.dlgDone();
        load(t, await fixture('act1-fresh'));
        // out of reach above him, then beside a pedestal
        const S2 = game.S, y = W.ground(L.x + L.dx * 8, L.z + L.dz * 8);
        W.pickups.length = 0;
        const high = put(t, L, 8, PETALS[1], { y: y + 3 });
        t.near(petalOf(game, high).pos.y - y, 3 + PETAL.up, PETAL.bob + 0.01, 'it floats over what the record says');
        at(t, L, 8); t.frames(10); t.eq(count(S2, 'petal'), 0, 'three metres over his head: not his');
        W.pickups.length = 0; at(t, L, 0);
        const wide = put(t, L, 8, PETALS[1], { y: y + 0.8, r: 1.3 });
        at(t, L, 8 - 1.35); t.frames(5); t.eq(count(S2, 'petal'), 0, '1.35 m from one with r 1.3: no');
        at(t, L, 8 - 1.2); t.frames(5); t.ok(count(S2, 'petal') === 1 && !petalOf(game, wide), '1.2 m: yes');
        t.dlgDone();
        // a swap: gone from the scene, and back with the world
        W.pickups.length = 0; at(t, L, 0);
        const here = put(t, L, 8, PETALS[2]), root = petalOf(game, here).root;
        await D.realm('sandbox', 'centre');
        t.ok(!root.parent && !game.pickups.some((q) => q.kind === 'petal'), 'left behind in a realm swap');
        await D.realm('home'); t.frames(2);
        const again = game.world.pickups.includes(here) ? petalOf(game, here) : null;
        t.ok(game.world !== W || (!!again && again.root.parent === game.scene), 'and there when he is back on the same island');
      } finally { W.pickups.length = 0; game.world.pickups.length = 0; t.move(0, 0); if (ui.menu) ui.closeMenu(true); }
    }],

    ['six petals make one whole heart: "Heart petal 3/6" after the third, a heart at the sixth, "Heart petal 1/6" at the seventh', async (t) => {
      const { game, D } = t, { ui } = game, S = await fresh(t), lines = [], ring = [];
      S.hp = 2; t.frames(2);
      const n0 = ui.hearts.children.length;
      for (let i = 0; i < 7; i++) {
        ui.feed.clear();
        const r = D.collect.petal(PETALS[i]);
        t.ok(!!r && !!ui.dlg && ui.dlg.lines[0] === text('ui.petal.get'), 'petal ' + (i + 1) + ': held up');
        t.dlgDone(); t.frames(2);
        lines.push(feedLines(game).join('|'));
        ring.push(getComputedStyle(ui.petalRing).display === 'none' ? 0 : ui.petalRing.querySelectorAll('.on').length);
        if (i === 4) t.ok(S.maxHp === 6 && S.hp === 2, 'five: no heart, nothing healed', { hp: S.hp, maxHp: S.maxHp });
        if (i === 5) t.ok(S.maxHp === 8 && S.hp === 8 && ui.hearts.children.length === n0 + 1 && !ui.hearts.querySelector('.empty, .half'), 'the sixth: one heart more, all of them full', { hp: S.hp, maxHp: S.maxHp, hearts: ui.hearts.children.length });
      }
      t.eq(JSON.stringify(lines), JSON.stringify(['Heart petal 1/6', 'Heart petal 2/6', 'Heart petal 3/6', 'Heart petal 4/6', 'Heart petal 5/6', '✿ Your max hearts grew by one!', 'Heart petal 1/6']), 'the lines');
      t.eq(JSON.stringify(ring), JSON.stringify([1, 2, 3, 4, 5, 0, 1]), 'the ring');
      ui.feed.clear();
      t.ok(D.collect.petal(PETALS[2]) === null && !ui.dlg && S.maxHp === 8 && count(S, 'petal') === 7, 'one he has: nothing happens');
    }],

    ['quit with the box of the sixth still up: Continue finds the heart there, once, and no box', async (t) => {
      const { game, D } = t, { ui } = game, S = await fresh(t);
      hearts(t, 3, 5);
      D.collect.petal(PETALS[5]);
      t.ok(!!ui.dlg && game.player.state === 'item', 'the box is up');
      const kept = store.get(SAVE_KEY);
      t.ok(kept.maxHp === 8 && kept.hp === 8 && Object.keys(kept.collect.petal).length === 6, 'already in the save', { maxHp: kept.maxHp, petals: kept.collect.petal });
      load(t, kept);   // (the page closed here, and opened again)
      const S2 = game.S;
      t.ok(S2 !== S && !ui.dlg && game.player.state === 'normal' && !game.heldItem && !(game.beatQ || []).length, 'no box, nothing held up');
      t.ok(S2.maxHp === 8 && count(S2, 'petal') === 6 && ui.hearts.children.length === 4 && getComputedStyle(ui.petalRing).display === 'none', 'four hearts, an empty ring', { maxHp: S2.maxHp });
      t.eq(D.collect.petal(PETALS[5]), null, 'and that petal is spent');
    }],

    ['petals from effects wait for the open line and show one at a time, each with its own count; a scene shows one once', async (t) => {
      const { game } = t, { ui } = game, S = await fresh(t), said = [];
      ui.say(['Ten hits! Have a petal.'], {});
      const evs = apply(S, ['collect:petal:act-spore-rally', 'collect:petal:act-dash']);
      t.eq(game.itemBeats(evs), 2, 'two beats queued');
      t.frames(2);
      t.ok(ui.dlg && ui.dlg.lines[0] === 'Ten hits! Have a petal.', 'the line stays up', ui.dlg && ui.dlg.lines);
      ui.feed.clear();
      for (let i = 0, d = null; i < 200 && (ui.dlg || i < 5); i++) { if (ui.dlg && ui.dlg !== d) { d = ui.dlg; said.push(d.lines[0], feedLines(game).length); } t.press('interact'); t.frames(2); }
      t.eq(JSON.stringify(said), JSON.stringify(['Ten hits! Have a petal.', 0, text('ui.petal.get'), 0, text('ui.petal.get'), 1]), 'the line, then a box for each');
      t.eq(JSON.stringify(feedLines(game)), JSON.stringify(['Heart petal 1/6', 'Heart petal 2/6']), 'each count its own');
      t.ok(!game.beatOn && game.player.state === 'normal', 'and done');
      const c = {}, one = apply(S, 'collect:petal:act-fishing');
      t.eq(game.sceneBeats(c, one), 1, 'a scene shows it'); t.dlgDone(); t.frames(2);
      t.eq(game.sceneBeats(c, one), 0, 'and not again');
    }],

    ['a petal that comes while Pip is dizzy waits until he has woken at the Tree, hearts full; so does one queued behind a line', async (t) => {
      const { game } = t, { ui, player: pl } = game;
      const down = () => { game.S.hp = 1; pl.iframes = 0; pl.state = 'normal'; game.playerHurt(2, pl.pos.x + 1, pl.pos.z); };
      for (const [why, go] of [
        ['from an effect', (S) => { down(); t.frames(30); game.itemBeats(apply(S, ['collect:petal:act-dash'])); }],
        ['queued behind a line', (S) => { ui.say(['A line.'], {}); game.itemBeats(apply(S, ['collect:petal:act-dash'])); t.frames(2); down(); }],
      ]) {
        const S = await fresh(t), L = lane(t), W = game.world;
        t.D.god(false); at(t, L, 8);
        go(S);
        t.ok(pl.state === 'dizzy' && count(S, 'petal') === 1, why + ': dizzy, the petal is his', { state: pl.state, petals: S.collect.petal });
        let early = 0, i = 0;
        for (; i < 600 && pl.state === 'dizzy'; i++) { if (ui.dlg) early++; t.frames(1); }
        t.ok(!early && i < 600, why + ': no box while he is', { early, frames: i, state: pl.state });
        for (i = 0; i < 300 && !ui.dlg; i++) t.frames(1);
        t.ok(ui.dlg && ui.dlg.lines[0] === text('ui.petal.get') && pl.state === 'item', why + ': held up once he is awake', { dlg: ui.dlg && ui.dlg.lines, state: pl.state });
        t.ok(S.hp === S.maxHp && !ui.dizzyEl.classList.contains('show') && Math.hypot(pl.pos.x - W.spawn.x, pl.pos.z - W.spawn.z) < 3, why + ': at the Tree, hearts full, the sign gone', { hp: S.hp, sign: ui.dizzyEl.className, at: [pl.pos.x, pl.pos.z] });
        ui.feed.clear(); t.dlgDone(); t.frames(60);
        t.ok(pl.state === 'normal' && !ui.dlg && !(game.beatQ || []).length && S.hp === S.maxHp && feedLines(game).includes('Heart petal 1/6'), why + ': then the count, once', { state: pl.state, hp: S.hp, feed: feedLines(game) });
      }
    }],

    ['a petal that comes while Pip sits on a bench waits until he is up from it', async (t) => {
      const { game } = t, { ui, player: pl } = game, S = await fresh(t), b = game.world.waystones[0], s = game.world.spawns.bench_1;
      const front = () => Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z);
      pl.warp(s.x, s.z); t.frames(4);
      t.ok(game.travel.sit(b), 'he sits down', game.target && game.target.label);
      let i = 0;
      for (; i < 120 && pl.state !== 'sit'; i++) t.frames(1);
      game.itemBeats(apply(S, ['collect:petal:act-dash']));
      for (; i < 300 && ui.menu !== 'bench'; i++) t.frames(1);
      t.ok(ui.menu === 'bench' && pl.state === 'sit' && !ui.dlg && count(S, 'petal') === 1, 'seated, the card up, the petal his and no box', { menu: ui.menu, state: pl.state, dlg: !!ui.dlg });
      ui.closeMenu(true);
      for (i = 0; i < 300 && pl.state === 'sit'; i++) { t.frames(1); if (ui.dlg && pl.state === 'sit') break; }
      for (let k = 0; k < 60 && !ui.dlg; k++) t.frames(1);
      t.ok(ui.dlg && ui.dlg.lines[0] === text('ui.petal.get') && pl.state === 'item' && front() < 0.1, 'held up once he stands before it', { dlg: ui.dlg && ui.dlg.lines, state: pl.state, off: front() });
      t.dlgDone(); t.frames(10);
      t.ok(pl.state === 'normal' && !pl.glide && !ui.dlg && !ui.menu, 'and done', { state: pl.state, menu: ui.menu });
    }],

    ['a petal\'s first sight compiles no shader once a gem has been seen', async (t) => {
      const { game } = t, L = (await fresh(t), lane(t)), info = game.renderer.info;
      if (!t.ok(!!L, 'an open lane')) return;
      const gem = new Pickup('gem', L.x + L.dx * 5, L.z + L.dz * 5, { vy: 0, spread: 0 });
      game.pickups.push(gem);
      at(t, L, 0); t.frames(2, { draw: true }); t.frames(1, { draw: true });
      const before = info.programs.length;
      put(t, L, 5); t.frames(1, { draw: true }); t.frames(1, { draw: true });
      t.ok(petalOf(game, game.world.pickups[0]).root.children[0].geometry.attributes.position.count / 3 <= 200, 'at most 200 triangles (the painted petal; the code-built one: tests/collect.test.js)');
      t.eq(info.programs.length, before, 'programs');
      gem.remove(); game.world.pickups.length = 0; t.frames(2);
    }],

    ['the Completion tab by keyboard and pad: a group for each land, the whole game last; {ok} folds a land, and nothing is saved', async (t) => {
      const { game, D } = t, { ui, input } = game, S = await ch7(t), J = ui.journal;
      try {
        D.press('journal', 0); t.frames(2);
        const before = JSON.stringify(S);   // (the world stands still under the card, so nothing else writes either)
        D.clearEvents();
        for (let i = 0; i < 9 && J.tab !== 'completion'; i++) { D.press('view', 0); t.frames(2); }   // {tabNext}, to the last tab
        t.eq(J.tab, 'completion', '{tabNext} comes to it');
        D.press('view', 0); t.frames(2); t.eq(J.tab, 'completion', 'and it is the last');
        let r = readTab(ui);
        t.eq(r.total, `${tally(S).pct}% of everything`, 'the whole percentage');
        t.eq(r.groups.map((g) => [g.id, g.title, g.sub, g.open].join('|')).join(' '), 'home|Starseed Isle||true cloudbell|Cloudbell Gardens|Not yet visited|false duskwick|Duskwick|Not yet visited|false game|Whole game||true', 'home unfolded, the gardens and Duskwick (S-091), which he has not seen, folded, the whole game');
        t.eq(JSON.stringify(r.groups[0].rows), JSON.stringify({ Chests: '10/21', Keepsakes: '2/4', Hollows: '0/2', Vistas: '0/3', Regions: '✓5/5', Benches: '0/5', Guardians: '✓3/3', Errands: '1/2' }), 'home, row by row');
        t.eq(JSON.stringify(r.groups[3].rows), JSON.stringify({ Story: '✓3/3', Hearts: '6/9', 'Side stories': '0/1', Activities: '0/1', Plushies: '0/4', Rematches: '0/4', Bestiary: '✓11/11', Bottles: '1/2', 'Lamp Logs': '0/4' }), 'and the whole game');
        t.eq(ui.journalEl.querySelector('.jmargin').textContent, text('hoot.margin.completion.1'), 'Hoot has a word in the margin (act 2 brings none of its own: js/hints.js marginNote)');
        t.eq(J.sel, 0, 'on the first heading');
        const left = [...ui.journalEl.querySelectorAll('.jcleft li')].map((e) => e.textContent.replace(/^[^A-Za-z]+/, ''));
        t.eq([ui.journalEl.querySelector('.jctogo').textContent, ...left].join('|'), 'Still to go|Chests11|Keepsakes2|Hollows2|Vistas3|Benches5|Errands1', 'whose page says what is left', left);
        D.press('interact', 0); t.frames(1);
        r = readTab(ui);
        t.ok(!r.groups[0].open && !Object.keys(r.groups[0].rows).length && J.sel === 0, '{ok} on the heading folds it', r.groups[0]);
        D.press('down', 0); t.frames(1);
        t.eq(J.rows[J.sel].group.id, 'cloudbell', 'down: the next heading');
        input.setDevice('pad');
        D.press('jump', 0); t.frames(1);                                                             // A
        r = readTab(ui);
        t.ok(r.groups[1].open && r.groups[1].rows.Regions === '0/1', 'A unfolds it: one region to walk into', r.groups[1]);
        D.press('navDown', 0); t.frames(1);
        t.ok(J.rows[J.sel].row && J.rows[J.sel].row.k === 'regions', 'the D-pad goes on to its row');
        t.eq(ui.journalEl.querySelector('.jdbody .jstep').textContent, text('ui.comp.regions.d'), 'which says what counts');
        t.eq([ui.journalEl.querySelector('.jdbody .jstat').textContent, ui.journalEl.querySelector('.jdbody .jchip').textContent].join('|'), '0 of 1|Cloudbell Gardens', 'and how many, and where');
        const n = J.rows.length;
        D.press('jump', 0); t.frames(1); t.ok(J.rows.length === n && ui.menu === 'journal', 'A on a row does nothing');
        D.press('navUp', 0); t.frames(1); D.press('navUp', 0); t.frames(1); D.press('navUp', 0); t.frames(1);
        t.ok(J.rows[J.sel].row && J.rows[J.sel].row.k === 'logs', 'up from the first heading: the last row', J.rows[J.sel]);
        D.press('potion', 0); t.frames(2); t.eq(J.tab, 'lore', 'LB goes back a tab');
        t.ok(JSON.stringify(S) === before && !t.events('save').length, 'the save is as it was, and nothing was saved', t.events('save').length);
        D.press('dash', 0); t.frames(2); t.eq(ui.menu, null, 'B closes');
        input.setDevice('keyboard');
        r = openTab(t);
        t.eq(r.groups.map((g) => g.open).join(), 'false,true,false,true', 'what he folded stays folded');
        ui.closeMenu(true); t.frames(1);
        load(t, JSON.parse(before));
        t.eq(openTab(t).groups.map((g) => g.open).join(), 'true,false,false,true', 'after a load everything is as at first');
      } finally { input.setDevice('keyboard'); if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],

    ['the Completion tab: a group unfolded at the foot of the list comes into view, as much of it as there is room for', async (t) => {
      const { game, D } = t, { ui } = game, J = ui.journal, L = J.listEl;
      await ch7(t);
      const shown = () => { const l = box(L); return [...L.querySelectorAll('.jrow')].filter((e) => { const b = box(e); return b.top >= l.top - 1 && b.bottom <= l.bottom + 1; }).map((e) => e.dataset.k || e.dataset.g); };
      try {
        openTab(t);
        for (const [high, want] of [[230, ['cloudbell', 'regions']], [560, ['game', 'story', 'hearts', 'activities', 'plushies', 'rematches', 'bestiary', 'bottles', 'logs']], [230, ['game', 'story', 'hearts']]]) {
          L.style.cssText = `height:${high}px;max-height:none;align-self:start`;
          const h = want[0];
          if (readTab(ui).groups.find((g) => g.id === h).open) { heading(ui, h).click(); t.frames(1); }
          const i = J.rows.findIndex((r) => !r.row && r.group.id === h);
          J.select(0); t.frames(1);
          while (J.sel !== i) { D.press('down', 0); t.frames(1); }
          t.eq(shown().at(-1), h, `${h}: its heading is the last line of the ${high} px list`);
          D.press('interact', 0); t.frames(1);
          const now = shown();
          t.ok(want.every((k) => now.includes(k)) && J.sel === i, `${h}: {ok} unfolds it and its rows are there to see`, now);
          D.press('interact', 0); t.frames(1);
          t.ok(shown().includes(h), `${h}: folded again, the heading is still in view`, shown());
        }
      } finally { L.style.cssText = ''; if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],

    ['the Completion tab by touch: a tap on the tab, a heading and a row, each with nothing over it; every row has its picture', async (t) => {
      const { game, D } = t, { ui, input } = game, was = input.touchVisible, J = ui.journal;
      await ch7(t);
      /** a finger on the middle of e: what is there gets the click */
      const tap = (e) => { e.scrollIntoView({ block: 'nearest' }); const b = box(e), hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); t.ok(hit && e.contains(hit), 'the finger lands on it', [e.className, hit && hit.className]); if (hit) hit.click(); t.frames(1); };
      try {
        input.showTouch(); input.setDevice('touch'); t.frames(2);
        D.press('journal', 0); t.frames(2); await t.wait(400); await t.nextFrame(); t.settle();
        tap(ui.journalEl.querySelector('.jtab[data-t="completion"]'));
        t.eq(J.tab, 'completion', 'the tab');
        tap(heading(ui, 'home'));
        t.ok(!readTab(ui).groups[0].open, 'a tap on a heading folds it');
        tap(heading(ui, 'cloudbell'));
        t.ok(readTab(ui).groups[1].open && J.rows[J.sel].group.id === 'cloudbell', 'and one on another unfolds that one, selected');
        tap(heading(ui, 'home'));
        for (const k of ['chests', 'bottles']) {
          tap(ui.journalEl.querySelector(`.jrow[data-k="${k}"]`));
          t.eq(ui.journalEl.querySelector('.jdbody .jdt').textContent, text('ui.comp.' + k), k + ': its page');
        }
        const icons = !!Assets.url('ui', 'icons_collect');
        if (icons) {
          t.eq(await sheetReady('icons_collect'), 'ok', 'the sheet of pictures loaded');
          t.eq(COLLECT_CELLS.filter(([c]) => !cellStyle('icons_collect', c)).length, 0, 'every cell is on it');
        }
        const bare = [...ui.journalEl.querySelectorAll('.jcrow')].filter((e) => { const i = e.querySelector('.ico'); return i.classList.contains('noimg') ? !box(i.querySelector('.ifb')).width : !i.querySelector('.icell, img'); }).map((e) => e.dataset.k);
        t.eq(bare.length, 0, 'every row has a picture, or its glyph', bare);
        if (icons) t.ok(ui.journalEl.querySelector('.jrow[data-k="chests"] .icell').style.backgroundImage.includes('icons_collect'), 'the chests\' is the painted one');
        const dot = heading(ui, 'home').querySelector('.jcland .ico');
        t.ok(!dot.classList.contains('noimg') || (box(dot.querySelector('.ifb')).width >= 12 && getComputedStyle(dot.querySelector('.ifb')).backgroundColor === 'rgb(127, 174, 90)'), 'a land has its roundel, or a dot in its colour');
      } finally { if (ui.menu) ui.closeMenu(true); if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); } input.setDevice('keyboard'); t.frames(1); }
    }],

    ['the Completion tab at this viewport: the audit is clean folded, unfolded and on a row, and the tab strip stays on the card', async (t) => {
      const { ui } = t.game, J = ui.journal, out = [];
      await ch7(t);
      const A = async (name) => { await t.wait(300); await t.nextFrame(); t.settle(); const a = audit(); if (a.count) out.push([name, a.list]); };
      try {
        openTab(t); await A('unfolded');
        t.ok(audit().rects.journal, 'the card is up');
        J.select(J.rows.findIndex((r) => r.row && r.row.k === 'bestiary')); t.frames(1); await A('a row');
        for (const id of ['home', 'game']) heading(ui, id).click();
        t.frames(1); await A('folded');
        const strip = ui.journalEl.querySelector('.jtabs'), head = box(strip.parentNode);
        for (const b of strip.querySelectorAll('.jtab')) {
          J.setTab(b.dataset.t); t.frames(1);
          const s = box(strip);
          if (s.left < head.left - 0.5 || s.right > head.right + 0.5) out.push([b.dataset.t, s.left, s.right, head.right]);
        }
        t.eq(out.length, 0, 'clean: ' + JSON.stringify(out));
        // nothing on the list is cut off or runs under its count
        openRows(ui, J); t.frames(1);
        const L = box(J.listEl), over = [...J.listEl.querySelectorAll('.jrow')].filter((e) => { const n = e.querySelector('.jtt'), c = box(e.querySelector('.jcn')); return n.scrollWidth > n.clientWidth + 1 || c.right > L.right + 0.5 || box(n).right > c.left + 0.5; }).map((e) => e.textContent);
        t.eq(over.length, 0, 'every name and count has room', over);
      } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],

    ['the Completion tab counts what the game saves: a chest, a thornvine pouch, a visit to the gardens, a dungeon\'s chest; the tracker has its percentage', async (t) => {
      const { game, D } = t, { ui } = game, S = await fresh(t), row = (id, k) => { const g = [...tally(S).groups].find((x) => x.id === id), r = g.rows.find((x) => x.k === k); return r.found + '/' + r.total; };
      const open = (c) => { D.teleport(c.x, c.z + 1.4, Math.PI, 0); t.frames(2); game.openChest(c); for (let i = 0; i < 90 && (game.player.frozen || ui.dlg || i < 40); i++) { if (ui.dlg) t.dlgDone(); t.frames(1); } };
      const all = STATS.home.chests.length, under = STATS.home.chests.filter((id) => id.startsWith('under_roots:')).length;
      t.eq(row('home', 'chests'), '0/' + (all - under), 'nothing open yet, and nothing said of a place he cannot get into');
      open(game.world.chests.find((c) => c.kind === 'coins'));
      t.eq(row('home', 'chests'), '1/' + (all - under), 'a chest');
      const T = game.world.thorns[0];
      S.flags['gate:' + T.id] = true;   // cut
      game.openPouch(T); t.frames(5);
      t.eq(row('home', 'chests'), '2/' + (all - under), 'a pouch in the thornvine');
      const p1 = tally(S).pct;
      t.eq(pct(ui), p1 + '%', 'the pause menu says the same percentage');
      try {
        await D.realm('cloudbell'); t.frames(40);
        t.ok(S.visited['cloudbell:cloudbell'] === true && row('cloudbell', 'regions') === '1/1', 'a visit to Cloudbell Gardens', S.visited);
        t.ok(tally(S).pct > p1 && pct(ui) === tally(S).pct + '%', 'the percentage grows, and is the same from another land', [p1, tally(S).pct]);
        const g = openTab(t).groups;
        t.eq(g.map((x) => [x.id, x.sub, x.open].join('|')).join(' '), 'home||false cloudbell||true game||true', 'there, the gardens are the page that is open'); ui.closeMenu(true);
        S.flags.wennaAwake = true;
        await D.realm('under_roots', 'entry'); t.frames(10); t.clearEnemies();
        t.eq(row('home', 'chests'), '2/' + all, 'Under the Roots is open to him: its chests are home\'s');
        const c = game.world._puzzle.chests.find((x) => STATS.home.chests.includes(x.id));
        if (t.ok(!!c, 'the chest is there under the id on the page')) { open(c); t.eq(row('home', 'chests'), '3/' + all, 'and counts once it is open'); }
      } finally { if (ui.menu) ui.closeMenu(true); await D.realm('home'); t.frames(5); }
    }],

    ['Sketch is offered by each post with the look on its view, in both cameras; 25° aside, too high, too low or two steps off it is not; the look on the easel itself has it too', async (t) => {
      const { game, D } = t, bad = [];
      await fresh(t);
      for (const mode of ['fp', 'tp']) for (const [i, id] of ['home:v1', 'home:v2', 'home:v3'].entries()) {
        D.setView(mode); t.frames(2);
        const label = (o) => { const g = by(t, id, o); return g ? g.label : null; }, want = 'Sketch · ' + NAMES[i], see = (name, o, yes) => { const l = label(o); if ((l === want) !== yes || (!yes && /Sketch/.test(l || ''))) bad.push([mode, id, name, l]); };
        see('on the view', {}, true); see('15° aside', { yaw: 15 }, true); see('12° down', { pitch: -12 }, true); see('on the other side of the easel', { back: -1 }, true);
        // (he stands 1.1 m back and 0.55 m to the side of it: 25° that way he looks straight at the easel, playtest of M12; the third person's crosshair may be on it or just past it)
        if (mode === 'fp') see('25° aside, on the easel itself', { yaw: 25 }, true);
        for (const yaw of mode === 'fp' ? [-25, 60, 180] : [-25, 180]) see(yaw + '° aside', { yaw }, false);
        see('17° up', { pitch: 17 }, false); see('17° down', { pitch: -17 }, false); see('two steps back', { back: 2.1 }, false);
        if (mode === 'fp') { const g = by(t, id, { yaw: -25 }); if (g) bad.push([id, '25° aside: a prompt', g.label]); }
      }
      t.eq(bad.length, 0, 'wrong: ' + JSON.stringify(bad));
    }],

    ['sketching the three: the pencil, the card, five gems and "(n/3)" once each, drawn on the post\'s card and the Board; again pays nothing', async (t) => {
      const { game } = t, { ui } = game, S = await fresh(t), c0 = S.coins;
      for (const [i, id] of ['home:v3', 'home:v1', 'home:v2'].entries()) {   // (in another order than the Board's)
        const name = NAMES[+id.slice(-1) - 1];
        ui.feed.clear(); by(t, id);
        const blank = await drawnStill(t), sent = V(game).view.map.version;
        const r = listen(t, () => { t.press('interact'); t.frames(2); });
        t.eq(r.sounds.filter((x) => x.n === 'sketch').length, 1, id + ': the pencil is heard');
        const kept = store.get(SAVE_KEY);
        t.ok(S.coins === c0 + 5 * (i + 1) && S.collect.vista[id] === true && kept.coins === S.coins && kept.collect.vista[id] === true, id + ': his at once, and saved', { coins: S.coins, kept: kept.collect.vista });
        t.ok(cardUp(ui) && ui.sketchCard.el.querySelector('.vname').textContent === name && !V(game).view.shown.includes(id), 'the paper is up, the post still blank');
        const im = ui.sketchCard.el.querySelector('.vsk img');
        t.ok(!Assets.url('ui', 'sketch_' + id.replace(':v', '_')) ? !im : im.getAttribute('src') === Assets.url('ui', 'sketch_' + id.replace(':v', '_')), 'its own painting');
        t.frames(20); t.eq(feedLines(game).join(), '', 'no word while he draws');
        t.eq(game.target, null, 'and no prompt under the card');
        t.eq(redrawn(blank, drawn(game)), '', 'nothing drawn in the world yet');
        t.press('interact'); t.frames(60);
        t.eq(feedLines(game).join('|'), text('ui.vista.sketched', { name, n: i + 1, total: 3, gems: 5 }), 'then what it was and paid');
        t.ok(V(game).view.shown.includes(id), 'and it is on the post\'s card');
        t.eq(redrawn(blank, drawn(game)), `card ${id}, place ${id.slice(-1)}`, 'drawn there and in its place on the Board, and nowhere else');
        t.ok(V(game).view.map.version > sent, 'and the picture they show is sent to the screen again');
        t.frames(160); t.ok(cardUp(ui), 'it stays up'); t.frames(30); t.ok(!cardUp(ui) && !V(game).card, 'for three seconds');
        t.eq(S.coins, c0 + 5 * (i + 1), 'a press under the card did nothing');
      }
      const before = JSON.stringify([S.coins, S.collect, S.flags]);
      ui.feed.clear(); draw(t, 'home:v1', 2);
      t.ok(cardUp(ui) && !feedLines(game).length && JSON.stringify([S.coins, S.collect, S.flags]) === before, 'once more: the picture, and nothing paid or said', feedLines(game));
      t.frames(160); t.ok(!cardUp(ui), 'and it goes');
      const b = game.world.hootsBoard;
      t.D.teleport(b.x + Math.sin(b.rot) * 1.7, b.z + Math.cos(b.rot) * 1.7, b.rot + Math.PI, 0.05); t.frames(3);
      t.press('interact'); t.frames(2);
      t.eq(JSON.stringify(readBoard(ui)), JSON.stringify({ n: 30, on: NAMES, known: [] }), 'the Board has the three, in order');
      ui.closeMenu(true); t.frames(1);
    }],

    ['whatever ends a sketch early, it is paid once and said, and nothing is left: a menu, a line, dizziness, a realm swap, quitting', async (t) => {
      const { game, D } = t, { ui } = game, said = (i, n = 1) => text('ui.vista.sketched', { name: NAMES[i], n, total: 3, gems: 5 });
      const clean = (what) => t.ok(!cardUp(ui) && !V(game).card, what + ': the card is gone');
      let S = await fresh(t), c0 = S.coins;
      draw(t, 'home:v1', 0.3); D.press('map', 0); t.frames(3);
      clean('the map'); t.eq(feedLines(game).join(), said(0), 'the map: said'); ui.closeMenu(true); t.frames(2);
      ui.feed.clear(); draw(t, 'home:v2', 0.3); ui.say(['Hello!'], {}); t.frames(2);
      clean('a line'); t.eq(feedLines(game).join(), said(1, 2), 'a line: said'); t.dlgDone(); await t.wait(130);
      ui.feed.clear(); D.god(false); draw(t, 'home:v3', 0.3); S.hp = 1; game.playerHurt(9, game.player.pos.x + 1, game.player.pos.z, 1, 'enemy'); t.frames(4);
      t.ok(game.player.state === 'dizzy', 'dizzy', game.player.state); clean('dizzy');
      for (let i = 0; i < 600 && (game.player.state === 'dizzy' || game.trans); i++) t.frames(1);
      D.god(true); t.eq(S.coins, c0 + 15, 'fifteen gems for three');
      // a realm swap, then quitting: each a new save
      S = await fresh(t); c0 = S.coins;
      ui.feed.clear(); draw(t, 'home:v1', 0.3);
      await D.realm('sandbox', 'centre'); t.frames(5);
      clean('a swap'); t.ok(feedLines(game).includes(said(0)), 'a swap: said', feedLines(game)); t.ok(!V(game).view && !game.target, 'no post there');
      await D.realm('home'); t.frames(5);
      t.ok(V(game).view.shown.join() === 'home:v1' && S.coins === c0 + 5, 'back home it is on its post, paid once', V(game).view.shown);
      draw(t, 'home:v2', 0.3);
      const kept = store.get(SAVE_KEY);
      game.saveAndQuit(); for (let i = 0; i < 200 && game.state !== 'title'; i++) t.frames(3);
      t.eq(game.state, 'title', 'quit'); clean('quit');
      load(t, kept);   // (what the page had saved the moment he pressed)
      t.ok(game.S !== S && game.S.coins === c0 + 10 && V(game).view.shown.join() === 'home:v1,home:v2', 'Continue: both on their posts, both paid', [game.S.coins, V(game).view.shown]);
      ui.feed.clear(); draw(t, 'home:v2', 1.5); t.eq(game.S.coins, c0 + 10, 'and not again'); V(game).finish(); t.frames(1);
    }],

    ['the tenth sketch opens a page: the feed, the Sketchbook in the Lore tab, Hoot\'s note in the margin', async (t) => {
      const { game } = t, { ui } = game, S = await fresh(t), J = ui.journal;
      S.collect.vista = Object.fromEntries(['duskwick:v1', 'duskwick:v2', 'pinewhistle:v1', 'pinewhistle:v2', 'pinewhistle:v3', 'archwater:v1', 'archwater:v2', 'archwater:v3', 'home:v2'].map((k) => [k, true]));
      const c0 = S.coins, rowsOf = () => J.rows.filter((r) => r.sec === 'sketchbook').map((r) => r.title), pick = (title) => { J.select(J.rows.findIndex((r) => r.title === title)); t.frames(1); }, margin = () => ui.journalEl.querySelector('.jmargin').textContent;
      try {
        ui.openJournal('lore'); t.eq(rowsOf().join('|'), [NAMES[1], ...DUSK].join('|'), 'nine: the sketches the game has, home\'s first, no page'); pick(NAMES[1]);
        t.ok(!/sketches/.test(margin()), 'nor a note', margin()); ui.closeMenu(true); t.frames(1); await t.wait(130);
        ui.feed.clear(); draw(t, 'home:v1', 1.4);
        t.eq(feedLines(game).join('|'), [text('ui.vista.sketched', { name: NAMES[0], n: 2, total: 3, gems: 5 }), text('ui.vista.page')].join('|'), 'the tenth: two lines');
        t.ok(S.coins === c0 + 5 && S.flags['vista:ch1'] === true && !S.flags['vista:ch2'], 'five gems, the first page');
        ui.feed.clear(); V(game).finish(); draw(t, 'home:v3', 1.4); t.eq(feedLines(game).length, 1, 'the eleventh opens nothing'); V(game).finish();
        ui.openJournal('lore'); t.eq(rowsOf().join('|'), [...NAMES, ...DUSK, text('lore.vista.ch1.name')].join('|'), 'the Sketchbook: five sketches and the page');
        pick(NAMES[2]);
        const pic = ui.journalEl.querySelector('.jdbody .vsk'), cap = ui.journalEl.querySelector('.jdbody .jstep');
        t.ok(pic && box(pic).width >= 200 && cap.textContent === text('home.vista.v3.caption'), 'a sketch large, with his caption', pic && box(pic).width);
        t.eq(margin(), text('home.hoot.sketch.10'), 'his note on ten');
        pick(text('lore.vista.ch1.name'));
        t.eq(ui.journalEl.querySelector('.jdbody .frame-letter').textContent, text('lore.vista.ch1'), 'the page itself');
        const a = audit(); t.eq(a.count, 0, 'the audit: ' + JSON.stringify(a.list));
      } finally { if (ui.menu) ui.closeMenu(true); V(game).finish(); t.frames(1); }
    }],

    ['Hoot\'s Board in the plaza by keyboard, pad and touch: thirty places, names in pencil, a caption under each sketch; clean at this viewport', async (t) => {
      const { game, D } = t, { ui, input } = game, S = await fresh(t), b = game.world.hootsBoard, was = input.touchVisible, desk = ui.lay === 'desk';
      const stand = () => { D.teleport(b.x + Math.sin(b.rot) * 1.7, b.z + Math.cos(b.rot) * 1.7, b.rot + Math.PI, 0.05); t.frames(3); return game.target && game.target.label; };
      const settle = async () => { await t.wait(300); await t.nextFrame(); t.settle(); };
      try {
        D.teleport(b.x - Math.sin(b.rot) * 1.5, b.z - Math.cos(b.rot) * 1.5, b.rot, 0.05); t.frames(3); t.eq(game.target, null, 'nothing to read on its back');
        t.eq(stand(), 'Read · Hoot\'s Board', 'the prompt');
        const his = () => JSON.stringify([S.coins, S.collect, S.flags, S.quests]), before = his();
        t.press('interact'); t.frames(2);
        t.eq(ui.menu, 'board', 'open');
        t.eq(JSON.stringify(readBoard(ui)), JSON.stringify({ n: 30, on: [], known: NAMES }), 'nothing up yet: the three to be had, in pencil');
        t.eq(ui.boardEl.querySelector('.bcount').textContent, '0 of 30', 'the count');
        t.eq(ui.boardEl.querySelector('.bnote').textContent.includes(text('home.hoot.board.none')) && ui.boardEl.querySelector('.bnote').textContent.includes(text('ui.vista.board.hint')), true, 'and what to look for');
        await settle(); let a = audit(); t.ok(a.rects.board && !a.count, 'the audit, empty: ' + JSON.stringify(a.list));
        t.eq(getComputedStyle(ui.boardEl.querySelector('.bgrid')).gridTemplateColumns.split(' ').length, 6, 'six to a row');
        D.press('interact', 0); t.frames(2); t.eq(ui.menu, null, 'Use puts it away'); t.eq(his(), before, 'the save is as it was');
        S.collect.vista = { 'home:v3': true, 'home:v1': true }; S.collect.vista['pinewhistle:v1'] = true;   // (a land that is not built: no place on the Board yet)
        input.setDevice('pad'); await t.wait(130); stand(); D.press('interact', 0); t.frames(2);
        t.eq(JSON.stringify(readBoard(ui)), JSON.stringify({ n: 30, on: [NAMES[0], NAMES[2]], known: [NAMES[1]] }), 'two up, in id order, a place kept for the third');
        t.eq(ui.boardEl.querySelector('.bcount').textContent, '2 of 30', 'two');
        const sel = () => [...ui.boardEl.querySelectorAll('.bslot')].findIndex((e) => e.classList.contains('sel')), seen = (e) => { const r = box(e); return r.width > 0 && r.height > 0; };
        t.eq(sel(), 0, 'the first is chosen'); D.press('right', 0); t.frames(1); t.eq(sel(), 1, 'right: the place kept');
        if (!desk) t.eq(ui.boardEl.querySelector('.blook').textContent, NAMES[1], 'its name, on a phone');
        D.press('right', 0); t.frames(1); t.eq(sel(), 2, 'the next one up'); D.press('right', 0); t.frames(1); t.eq(sel(), 0, 'and round');
        const cap = [...ui.boardEl.querySelectorAll('.bslot.on p')], look = ui.boardEl.querySelector('.blook');
        t.eq(cap.map((e) => e.textContent).join('|'), [text('home.vista.v1.caption'), text('home.vista.v3.caption')].join('|'), 'Hoot\'s captions');
        t.ok(desk ? cap.every(seen) && !seen(look) : !cap.some(seen) && seen(look) && look.textContent.includes(text('home.vista.v1.caption')), 'to be read under each, or on a phone with the chosen one');
        await settle(); a = audit(); t.eq(a.count, 0, 'the audit, with two: ' + JSON.stringify(a.list));
        const G = box(ui.boardEl.querySelector('.bgrid')), C = box(ui.boardEl.querySelector('.card')); t.ok(G.right <= C.right && G.left >= C.left, 'the cork on the card');
        D.press('dash', 0); t.frames(2); t.eq(ui.menu, null, 'B puts it away');
        input.showTouch(); input.setDevice('touch'); await t.wait(130); stand(); D.press('interact', 0); t.frames(2); await t.wait(400); await settle();
        const third = ui.boardEl.querySelectorAll('.bslot')[2], r = box(third), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        t.ok(hit && third.contains(hit), 'a finger lands on the third'); hit.click(); t.frames(1); t.eq(sel(), 2, 'and chooses it');
        const back = ui.boardEl.querySelector('[data-close]'), q = box(back); t.ok(back.contains(document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2)), 'Back is on the screen');
        back.click(); t.frames(1); t.eq(ui.menu, null, 'and puts it away');
      } finally { if (ui.menu) ui.closeMenu(true); if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); } input.setDevice('keyboard'); t.frames(1); }
    }],

    ['a full Board, as later lands fill it: no card on the row under it in any window, and keys, pad and touch bring the chosen one into sight', async (t) => {
      const { game, D } = t, { ui, input } = game, S = await fresh(t), had = VISTAS.length, was = input.touchVisible;
      const LANDS = { pinewhistle: 3, archwater: 3, threemills: 3, rootdeep: 2, glassway: 3, kettle: 3, saltglass: 3, driftholm: 2, starmeadow: 2 };
      const L = () => [...ui.boardEl.querySelectorAll('.bslot')], grid = () => ui.boardEl.querySelector('.bgrid'), sel = () => L().findIndex((e) => e.classList.contains('sel'));
      const show = async (n) => { if (ui.menu) ui.closeMenu(true); S.collect.vista = Object.fromEntries(VISTAS.slice(0, n).map((v) => [v.id, true])); ui.openBoard(); t.frames(2); await t.wait(400); await t.nextFrame(); t.settle(); };
      const inSight = (e) => { const r = box(e), G = box(grid()); return r.top >= G.top && r.bottom <= G.bottom; };
      let F = null;
      try {
        for (const [land, n] of Object.entries(LANDS)) for (let i = 1; i <= n; i++) VISTAS.push({ ...VISTAS[VISTAS.length % had], id: `${land}:v${i}` });   // (home's words and paintings again)
        t.eq(VISTAS.length, BOARD.slots, 'thirty views');
        await show(30);
        t.eq([ui.boardEl.querySelector('.bcount').textContent, L().filter((e) => e.classList.contains('on')).length].join(), '30 of 30,30', 'all up');
        t.ok(overrun(L()) <= 0, 'every card clear of the one under it', overrun(L()));
        t.ok(sel() === 0 && grid().scrollTop === 0, 'from the top', [sel(), grid().scrollTop]);
        const a = audit(); t.eq(a.count, 0, 'the audit: ' + JSON.stringify(a.list));
        for (const dev of ['keyboard', 'pad']) {
          input.setDevice(dev); await t.wait(130);
          const lost = [];
          for (let i = 1; i <= 30; i++) { D.press('right', 0); t.frames(1); if (sel() !== i % 30 || !inSight(L()[i % 30])) lost.push([i, sel()]); }
          t.eq(lost.length, 0, dev + ': each in sight as it is chosen: ' + JSON.stringify(lost));
          D.press('left', 0); t.frames(1); t.ok(sel() === 29 && inSight(L()[29]), dev + ': left from the first is the last');
          D.press('right', 0); t.frames(1);
        }
        L()[27].scrollIntoView({ block: 'end' }); L()[27].click(); t.frames(1); t.ok(sel() === 27 && inSight(L()[27]), 'a tap on one far down');
        await show(30); t.ok(sel() === 0 && inSight(L()[0]), 'opened again it starts at the first', [sel(), grid().scrollTop]);
        ui.closeMenu(true); S.collect.vista = { [VISTAS[28].id]: true }; ui.openBoard(); await t.wait(400); t.settle();
        t.ok(inSight(L()[sel()]), 'with one far down only, the chosen one is still in sight', sel());
        if (ui.lay === 'desk') {
          const bad = [], seen = {};
          for (const n of [3, 9, 18, 30]) {
            await show(n); F = await boardFrame(t);
            for (const [w, h, hs] of [[1920, 1080, 1], [1920, 1080, 1.2], [1366, 768, 1], [1366, 650, 1.2], [1280, 720, 1], [1280, 600, 1], [1280, 600, 1.2], [1024, 600, 1], [1024, 768, 1.2]]) {
              const r = F.at(w, h, hs), what = `${n} in ${w}x${h} at ${hs}`;
              seen[what] = [r.over, r.scrolls ? 'scrolls' : 'fits', r.card, r.tall].join(' ');
              if (r.card < 60 || r.tall < 200) bad.push([what, 'not the Board', r]);
              if (r.over > 0) bad.push([what, 'on the row under it', r.over]);
              if (!r.last) bad.push([what, 'the last card cannot be reached']);
            }
            F.done(); F = null;
          }
          t.note('windows', seen);
          t.eq(bad.length, 0, 'windows: ' + JSON.stringify(bad));
          t.ok(/scrolls/.test(seen['30 in 1920x1080 at 1']) && /scrolls/.test(seen['3 in 1280x600 at 1.2']), 'and the cork scrolls when they do not fit', seen);
        }
      } finally { VISTAS.length = had; if (F) F.done(); if (ui.menu) ui.closeMenu(true); if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); } input.setDevice('keyboard'); t.frames(1); }
    }],

    ['S-087: after chapter 7, at ten in the evening, the fullest views of the village stay within 200 main-pass draw calls in both cameras', async (t) => {
      const { game, D } = t;
      (await ch7(t)).tod = 22 / 24;
      game.syncFolk(true);   // (Nell goes home from her jetty at six: she stands in both pictures)
      // the places are the fullest of a grid over the island, 8 ways each: past the village's north side, back over it to the south (219 of 200 before the ground, the houses and who stands far off were
      // drawn in fewer pieces). A step that changes the village measures the grid again: other views may have become the fullest
      const v = game.world.vistas.find((o) => o.id === 'home:v1'), P = REALMS.home.views[0], q = Math.PI / 4;
      const from = [['the north-east side, back past the Tree', 24, -11, -1], ['the Peaks path, south', 8, -35, 0], ['behind the Tree, south', 0, -27, 0], ['the plaza, north', P.x, P.z, 4], ['the easel by the Peaks bridge, west', v.x, v.z + 1, -2]];
      const rows = await D.perf.views('home', { views: from.map(([, x, z, k]) => ({ x, z, yaw: k * q, pitch: 0 })), tod: 22, frames: 1 });
      t.note('rows', rows.map((r) => [from[r.view][0], r.cam, r.mainCalls, r.totalCalls].join(' ')));
      const nell = game.npcs.find((n) => n.id === 'nell'), door = game.world.spots.find((q) => q.id === 'home:spot-nell-door');
      t.ok(!!nell && Math.hypot(nell.pos.x - door.x, nell.pos.z - door.z) < 1, 'Nell is by her door', nell && nell.pos);
      for (const r of rows) t.ok(r.mainCalls > 100 && r.mainCalls <= 200 && r.totalCalls <= 300, `from ${from[r.view][0]}, ${r.cam}: ${r.mainCalls} / ${r.totalCalls} ≤ 200 / 300`, r);
    }],
    ['off the Peaks bridge a player comes to the back of the first easel: the line sends him round to its card, and there says what it is for', async (t) => {
      const { game, D } = t, { coach } = game.ui, W = game.world, S = await fresh(t), o = post(game, 'home:v1'), b = W.bridges.find((q) => q.id === 'peaks'), P = game.player.pos;
      const told = () => coach.hints.concat(coach.hint || []).map((h) => h.text), hush = () => { coach.hints.length = 0; coach.hint = null; }, forget = () => { coach.seen.delete('vista'); coach.seen.delete('vista.back'); hush(); };
      const round = (d) => D.teleport(o.x + Math.sin(o.rot) * d, o.z + Math.cos(o.rot) * d, d > 0 ? o.look.yaw : o.rot, 0);   // d m on its card's side (or at its back), the look past it
      try {
        const [x, z] = b.ax > b.bx ? [b.ax, b.az] : [b.bx, b.bz];
        forget(); D.teleport(x, z, Math.atan2(o.x - x, o.z - z), 0); t.move(0, 1);
        for (let i = 0; i < 900 && Math.hypot(o.x - P.x, o.z - P.z) > 1.4; i++) t.frames(1);
        t.move(0, 0);
        t.ok(Math.hypot(o.x - P.x, o.z - P.z) < 1.5 && (P.x - o.x) * Math.sin(o.rot) + (P.z - o.z) * Math.cos(o.rot) < 0, 'he walks up to its back', [P.x, P.z]);
        t.frames(240); t.eq(game.target, null, 'nothing to sketch there, looking at the mountain');
        t.eq(told().join('|'), text('ui.vista.hint.back'), 'go round: said once, and nothing else'); hush(); t.frames(240); t.eq(told().length, 0, 'not again');
        round(1.2); t.frames(3); t.eq(game.target && game.target.label, 'Sketch · ' + NAMES[0], 'at its card, looking back over it: the view');
        t.frames(240); t.eq(told().join('|'), text('ui.vista.hint'), 'and what an easel is for'); hush();
        round(-1.2); t.frames(240); round(1.2); t.frames(240); t.eq(told().length, 0, 'then nothing more');
        load(t, { ...S }); forget(); round(-1.2); t.frames(130); t.eq(told().join('|'), text('ui.vista.hint.back'), 'a new session: the same again');
        round(1.2); t.frames(35); t.eq(told().join('|'), text('ui.vista.hint'), 'gone round while it is up: it goes, and what an easel is for comes');
        load(t, { ...S }); forget(); round(1.2); t.frames(240); t.eq(told().join('|'), text('ui.vista.hint'), 'straight to its card: just that');
        load(t, { ...S, collect: { ...S.collect, vista: { 'home:v2': true } } }); forget(); round(-1.2); t.frames(240); t.eq(told().length, 0, 'who has sketched one knows them from behind');
      } finally { t.move(0, 0); hush(); coach.stop(); t.frames(1); }
    }],

    ['the sketch card at this viewport, with and without touch buttons: clear of everything; the hint shows until the first sketch', async (t) => {
      const { game } = t, { ui, input } = game, was = input.touchVisible, S = await fresh(t);
      const hint = () => ui.coach.hints.concat(ui.coach.hint || []).some((h) => /^vista/.test(h.k));
      try {
        ui.coach.seen.delete('vista');   // (an earlier test's: a hint is not said twice within a minute)
        by(t, 'home:v1', { yaw: 60 }); t.frames(60); t.ok(!hint(), 'not at once'); t.frames(150); t.ok(hint(), 'a moment by an easel: what it is for');
        ui.coach.hints.length = 0; ui.coach.hint = null; ui.coach.stop(); t.frames(5);
        for (const touch of [false, true]) {
          if (touch) { input.showTouch(); input.setDevice('touch'); }
          t.frames(5); draw(t, 'home:v' + (touch ? 2 : 1), 1.5);
          await t.wait(400); await t.nextFrame(); t.settle();
          for (const e of ui.sketchCard.el.getAnimations({ subtree: true })) e.finish();
          const a = audit(); t.ok(a.rects.sketchcard, 'it is up'); t.eq(a.count, 0, (touch ? 'touch: ' : '') + JSON.stringify(a.list));
          V(game).finish();
        }
        load(t, { ...S, collect: { ...S.collect, vista: { 'home:v1': true } } });
        ui.coach.seen.delete('vista');
        by(t, 'home:v3', { yaw: 60 }); t.frames(240); t.ok(!hint(), 'he knows by now');
      } finally { V(game).finish(); if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); } input.setDevice('keyboard'); ui.coach.hints.length = 0; ui.coach.stop(); t.frames(1); }
    }],

    ['a post and the Board are a draw each, and one more within reach of the ink; a sketch\'s first sight compiles no shader', async (t) => {
      const { game, D } = t, W = game.world, S = await fresh(t), info = game.renderer.info, sm = game.renderer.shadowMap, rows = [], root = V(game).view.root;
      const count = () => {
        const was = info.autoReset, drawn = sm.render, sh = { n: 0 };
        info.autoReset = false; info.reset();
        sm.render = function (...a) { const c = info.render.calls; drawn.apply(this, a); sh.n += info.render.calls - c; };
        t.frames(1, { draw: true });
        sm.render = drawn; info.autoReset = was;
        return info.render.calls - sh.n;
      };
      const b = W.hootsBoard, o = post(game, 'home:v1'), views = [[o.id, o.x + Math.sin(o.rot) * 1.6, o.z + Math.cos(o.rot) * 1.6, o.rot + Math.PI, 2], ['Board', b.x + Math.sin(b.rot) * 3, b.z + Math.cos(b.rot) * 3, b.rot + Math.PI, 2], ['plaza', b.x + Math.sin(b.rot) * 24, b.z + Math.cos(b.rot) * 24, b.rot + Math.PI, 1]];
      const show = (on) => { root.visible = on; t.frames(2); return count(); };
      for (const [name, x, z, yaw, most] of views) {
        D.teleport(x, z, yaw, -0.05); t.frames(8); t.clearEnemies();
        let on = 0;
        const more = [0, 1, 2, 3, 4].map(() => (on = show(true)) - show(false)), mid = [...more].sort((a, b) => a - b)[2];   // (a butterfly comes and goes, a villager 25 m off comes into view: the middle one of five)
        root.visible = true;
        rows.push([name, on, more.join('/')]);
        t.ok(mid <= most && (name === 'plaza' || mid >= 1), `${name}: ${mid} calls`, rows[rows.length - 1]);
      }
      t.note('calls', rows);
      by(t, 'home:v1'); t.frames(2, { draw: true });
      const programs = info.programs.length;
      draw(t, 'home:v1', 1.5); t.frames(2, { draw: true });
      t.ok(V(game).view.shown.includes('home:v1') && S.collect.vista['home:v1'], 'sketched'); t.eq(info.programs.length, programs, 'programs');
      V(game).finish(); t.frames(1);
    }],
    ...letterTests, ...lighthouseTests, ...hollowTests, ...grottoTests, ...slotTests,
  ], { desc: 'the collectible kinds: heart petals and rows of hearts (S-072), the Completion tab (S-074), Hoot\'s vistas and his Board (S-076), bottles and Lamp Logs (S-075a), Pinch\'s Lighthouse (S-075b), the Hollows (S-073)', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12 } });
}
