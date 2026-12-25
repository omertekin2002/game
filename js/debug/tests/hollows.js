// The Hollows in the page (S-073; js/hollow-mod.js, js/realms/hollows/*.js, js/dungeon-mod.js bridges, settle): part of the `collect` suite
// (js/debug/tests/collect.js; these alone: INPAGE_OPTS='{"only":"Hollows"}'). The `realm` suite has their budgets, fog and leaks.
//   the panel         in the fairy ring's stump: not there without the Lantern; its line, its glow, open for good; left half open
//   its front         the prompts are offered from before the panel only, not through the hood's sides or back
//   made anew         home left for a land that is not its child, and back: every part of both doors is drawn
//   the hood          out of a Hollow in third person it is not in the picture between the camera and Pip
//   the Glow-Ring     from its ring on foot: the toast, the four lanterns by Use, the two shy lights, the bridge, the caged petal, the stone, the petal, the way back;
//                     solved, it is gold outside and on the map, and rests inside
//   the Moonring      the block leaned on, the live bridge up and down, the lever, the two lanterns by the cage, the second petal, "Heart petal 2/6"
//   left half-way     Save & Quit with two lanterns lit; dizzy; a block on its plate: what is kept, and what is not
//   no way round      the pit is not crossed without its bridge, nor by a roll and a hop; a bridge that sinks under Pip
//   a gem bag         the prize `*`: 60 gems, once
//   the solver        plays both Hollows in the game: the two agree, the live bridge up and down included
//   the light         from the lit lantern (the plate) to the bridge and over it, for as long as the bridge stands: up and down differ from the way in
//   dark, never black the entrances' luminance in both cameras, the way out on the compass, and no shader compiled inside
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { shapeDist } from '../../world-collide.js';
import { navMarkers } from '../../hud/nav.js';
import { t as text } from '../../text/index.js';
import { CAGE } from '../../props-dungeon.js';

const H1 = 'hollow_home_1', H2 = 'hollow_home_2', NORTH = Math.PI, SOUTH = 0;
const mod = (game, name) => game.modules.find((m) => m && m.name === name);
const label = (game) => (game.target ? game.target.label : null);
const feed = (game) => game.ui.feed.lines.map((l) => l.txt.textContent);
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
/** the centre of map tile (col, row) */
export const at = (W, col, row) => [col * TILE + 1 + MARGIN - W.half, row * TILE + 1 + MARGIN - W.half];

/** frames until a swap (and its fades) are over */
async function settle(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) {
    if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0));
  }
  t.frames(2);
}
/** the save act1-bloomed Continued at home, with the Lantern (equipped, lowered) unless told otherwise; noon, first person */
async function start(t, o = {}) {
  const { game, D } = t;
  if (game.realms.id !== 'home') await D.realm('home');
  const S = await (await fetch(new URL('../../../tests/fixtures/saves/act1-bloomed.json', import.meta.url))).json();
  D.loadSave({ ...S, flags: { ...S.flags, ...(o.flags || {}) }, ...(o.more || {}) });
  await settle(t);
  if (game.ui.dlg) t.dlgDone();
  if (o.lantern !== false) D.give('lantern');
  calm(t);
}
/** noon, nobody about, nothing hurts, first person */
function calm(t) { const { D } = t; D.setTime(12); D.freezeTime(true); D.freezeAI(true); D.god(true); D.setView('fp', { instant: true }); t.frames(2); }
async function done(t) { const { game, D } = t; D.move(0, 0); if (game.ui.dlg) t.dlgDone(); if (game.ui.menu) game.ui.closeMenu(true); await settle(t); if (game.realms.id !== 'home') await D.realm('home'); D.setTime(12); D.freezeAI(true); D.god(true); }
/** Pip `k` m before Hollow door n, `side` m to its left, looking at it */
function before(t, n, k, side = 0, pitch = -0.1) {
  const d = t.game.world.hollowDoors[n], s = Math.sin(d.rot), c = Math.cos(d.rot), x = d.x + s * k + c * side, z = d.z + c * k - s * side;
  t.D.teleport(x, z, Math.atan2(d.x - x, d.z - z), pitch);
  t.frames(3);
  return d;
}
/** Pip runs to tile (col, row), looking where he goes → did he get within `near` m of it? */
export function go(t, col, row, near = 0.3, max = 420) {
  const { game, D } = t, p = game.player.pos, [x, z] = at(game.world, col, row);
  const n = until(t, () => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < near || game.ui.dlg) return true;
    D.look(Math.atan2(dx, dz), 0); D.move(0, Math.min(1, 0.35 + d));
    return false;
  }, max);
  D.move(0, 0); t.frames(3);
  return n >= 0;
}
/** Pip turns to wall-lantern e (its glass hangs 1.97 m up), and kindles it with Use → did it light? */
export function kindle(t, id) {
  const { game, D } = t, e = game.world.dungeon.ents[id], p = game.player.pos, l = mod(game, 'dungeon').pz.lanterns.find((q) => q.e.id === id).glass;
  D.look(Math.atan2(l.x - p.x, l.z - p.z), Math.atan2(l.y - (p.y + 1), Math.hypot(l.x - p.x, l.z - p.z)));
  t.frames(4);
  if (!t.eq(label(game), 'Kindle · Lantern', `${id}: its prompt`)) return false;
  t.press('interact'); t.frames(3);
  return D.dungeon.state().lanterns[e.id];
}
/** Pip leans on the block (the `i`th) toward (dx, dz) from the tile behind it, on foot, until it has slid n tiles → did it? */
export function push(t, dx, dz, n, i = 0) {
  const { game, D } = t, b = mod(game, 'dungeon').pz.blocks[i], x0 = b.x, z0 = b.z, p = game.player.pos;
  // round it, never through it
  const [bx, bz] = [b.x - dx * 2, b.z - dz * 2];
  D.teleport(bx, bz, Math.atan2(dx, dz), 0); t.frames(2);
  D.move(0, 1);
  until(t, () => Math.hypot(b.x - x0, b.z - z0) > TILE * n - 0.05 || Math.hypot(p.x - bx, p.z - bz) > TILE * n + 1.5, 90 * n + 60);
  D.move(0, 0); t.frames(4);
  return Math.abs(b.x - x0 - dx * TILE * n) < 0.01 && Math.abs(b.z - z0 - dz * TILE * n) < 0.01;
}
/** the shy lights about here swung at till `n` swings are done or nobody is left → how many are. (They wake for it: one that still rises cannot be hit) */
export function swat(t, n = 30) {
  const { game, D } = t, W = game.world, p = game.player.pos, [x0, z0] = [p.x, p.z], left = () => game.enemies.filter((e) => e.alive && !e.removed);
  D.freezeAI(false); t.frames(90);
  for (let i = 0; i < n && left().length; i++) {
    const e = left()[0], at = Array.from({ length: 16 }, (_, k) => (k / 8) * Math.PI).map((a) => [e.pos.x + Math.sin(a) * 1.1, e.pos.z + Math.cos(a) * 1.1]).find(([x, z]) => W.walkable(x, z) && Math.abs(W.hAt(x, z) - (W.rimY && W.hazard(e.pos.x, e.pos.z) ? W.rimY(e.pos.x, e.pos.z) : W.hAt(e.pos.x, e.pos.z))) < 0.1);
    if (!at) { D.teleport(x0, z0, 0, 0); t.frames(60); continue; }   // (out over a pit: it comes to him)
    D.teleport(...at, Math.atan2(e.pos.x - at[0], e.pos.z - at[1]), 0);
    t.frames(2); t.press('attack'); t.frames(40);
  }
  D.freezeAI(true); D.teleport(x0, z0, game.player.facing, 0); t.frames(3);
  return left().length;
}
/** Pip walks up to the prize at (5,1) from the south and Use is on its shut cage → { prompt, said }: he leans on it for a second and gets nothing */
export function caged(t, col = 5) {
  const { game, D } = t;
  go(t, col, 2.4, 0.3); D.look(NORTH, 0); D.move(0, 1); t.frames(60); D.move(0, 0); t.frames(4);
  const got = !!game.ui.dlg || !D.hollow.state().prize.waits, prompt = label(game);
  t.press('interact'); t.frames(2);
  return { got, prompt, said: (beat(t) || [])[0] };
}
/** the reliquary's four roots as they are drawn → [[how far each is tipped (rad), its size]] */
export function roots(t) {
  return Object.values(mod(t.game, 'dungeon').view.kit.slots).flat().filter((q) => q.piece === 'reliquary').map((q) => {
    const m = q.mesh.instanceMatrix.array, i = q.i * 16, s = Math.hypot(m[i + 4], m[i + 5], m[i + 6]);   // (its own up)
    return [Math.acos(Math.max(-1, Math.min(1, m[i + 5] / s))), s];
  });
}
/** the reliquary's buds as they are drawn now → [r, g, b, over how many points of a picture 320 wide]: they are where the middle of the picture (his hands sway beside it) changes as their colour does */
function budColour(t) {
  const w = 320, h = 180, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h;
  const { color, glow } = Object.values(mod(t.game, 'dungeon').view.kit.slots).flat().find((q) => q.piece === 'reliquary').mesh.geometry.attributes, was = color.array.slice(), top = Math.max(...glow.array);
  const draw = () => { color.needsUpdate = true; t.frames(1, { draw: true }); x.drawImage(t.game.renderer.domElement, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  const paint = (r, g, b) => { for (let i = 0; i < glow.count; i++) if (glow.getX(i) === top) color.setXYZ(i, r, g, b); return draw(); };
  const red = paint(0.2, 0, 0), blue = paint(0, 0, 0.2); color.array.set(was);
  const d = draw(), sum = [0, 0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(((i / 4) % w) / w - 0.5) < 0.12 && red[i] - blue[i] > 60 && blue[i + 2] - red[i + 2] > 60) { for (let k = 0; k < 3; k++) sum[k] += d[i + k]; sum[3]++; }
  return sum.map((v, k) => (k < 3 ? Math.round(v / Math.max(1, sum[3])) : v));
}
/** the shut cage has begun to open: frame by frame until it is → true if its roots were seen half-way at its half, and it took its second and no jump. (Its roots shut at `from`, before) */
export function unfolds(t, id, from) {
  const k = () => t.D.dungeon.state().cages[id], k0 = k(), near = (list, a, s, e) => list.length === 4 && list.every((q) => Math.abs(q[0] - a) < e && Math.abs(q[1] - s) < e);
  let half = null, n = 0;
  for (; n < 90 && k() < 1; n++) { t.frames(1); if (!half && k() >= 0.5) half = [k(), roots(t)]; }
  t.frames(2);
  const open = roots(t), note = { k0, frames: n, from, half, open };
  t.ok(near(from, 0, 1, 0.001), 'its roots stood shut', note);
  t.ok(k0 < 0.4 && Math.abs(n - (1 - k0) * 60) <= 3, 'it takes a second to open', note);
  t.ok(half && near(half[1], CAGE.tip / 2, (1 + CAGE.open) / 2, 0.12), 'half-way at its half', note);
  return t.ok(near(open, CAGE.tip, CAGE.open, 0.001), 'and folded back like a flower', note);
}
/** the gold vein on the floor from entity `from` to the reliquary `id`: → { seen, whole, gap: m from the prize's middle to its near end } or null (there is none) */
export function cageVein(t, from, id) {
  const v = mod(t.game, 'dungeon').view.veins.find((q) => q.id === id && q.sw && q.sw.e.id === from), e = t.game.world.dungeon.ents[id];
  if (!v) return null;
  const y = v.mesh.geometry.attributes.position; let gap = 1e9;
  for (let i = 0; i < y.count; i++) gap = Math.min(gap, Math.hypot(y.getX(i) - e.x, y.getZ(i) - e.z));
  return { seen: v.mesh.visible && !!v.mesh.parent, whole: v.mesh.geometry.drawRange.count >= v.n, gap };
}
/** through the item-get's box → its lines */
export function beat(t) { const { game } = t; until(t, () => !!game.ui.dlg, 60); const l = game.ui.dlg ? game.ui.dlg.lines.map(String) : null; t.dlgDone(); t.frames(4); return l; }
/** the mean luminance (0-1) of the frame as drawn now */
export function luma(t) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = 64; c.height = 36;
  t.frames(1, { draw: true });
  x.drawImage(t.game.renderer.domElement, 0, 0, 64, 36);
  const d = x.getImageData(0, 0, 64, 36).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) n += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
  return n / (64 * 36);
}
/** how much of the picture (0-1; `box`: [x0, y0, x1, y1] of it, 0-1 from the top left) is of a colour `is(r, g, b)` (0-255) holds for, as drawn now */
function share(t, is, box = [0, 0, 1, 1]) {
  const w = 320, h = 180, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h;
  t.frames(1, { draw: true });
  x.drawImage(t.game.renderer.domElement, 0, 0, w, h);
  const [x0, y0, x1, y1] = [box[0] * w, box[1] * h, box[2] * w, box[3] * h].map(Math.round), d = x.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (is(d[i], d[i + 1], d[i + 2])) n++;
  return n / (d.length / 4);
}
/** how much of the picture (0-1) door n's bark covers: drawn once in plain magenta */
function barkShare(t, n) {
  const g = mod(t.game, 'hollow').views[n].g, m = [];
  g.traverse((o) => { if (o.material && o.material.userData.flash && !o.material.map && !m.includes(o.material)) m.push(o.material); });
  const was = m.map((q) => [q.userData.flash.value, q.userData.flashColor.value.clone()]);
  for (const q of m) { q.userData.flash.value = 1; q.userData.flashColor.value.setRGB(1, 0, 1); }
  try { return share(t, (r, g, b) => r > 110 && b > 110 && g < 70); } finally { m.forEach((q, i) => { q.userData.flash.value = was[i][0]; q.userData.flashColor.value.copy(was[i][1]); }); }
}
/** where Pip's middle is across the picture, -1 (left edge) to 1, on a screen of this shape, once the camera has settled over the shoulder s */
export function across(t, s, w, h) {
  const { game, view, settings } = t, p = game.player.pos;
  settings.set('tpShoulder', s); view.onResize(w, h); view.snap(); t.frames(90);
  const x = p.clone().setY(p.y + 0.5).project(game.camera).x;
  settings.set('tpShoulder', 'right'); view.onResize(innerWidth, innerHeight); view.snap(); t.frames(1);
  return +x.toFixed(2);
}
/** into Hollow n through its open door, by Use → its World */
async function enter(t, n) {
  const { game, D } = t;
  if (game.realms.id !== 'home') await D.realm('home');
  game.S.flags[`gate:home:hollow${n + 1}`] = true;
  t.frames(2); before(t, n, 1.5);
  t.eq(label(game), 'Enter · Fairy ring', 'the prompt at the open stump');
  t.press('interact'); t.frames(1); await settle(t);
  if (!t.eq(game.realms.id, [H1, H2][n], 'in the Hollow')) throw new Error('not in the Hollow: ' + game.realms.id);
  D.lantern(true); t.frames(2);
  return game.world;
}

/** the tests of home's two; the helpers above are Duskwick's too (js/debug/tests/duskwick-hollows.js) */
export const hollowTests = [
  ['Hollows: the panel in a fairy ring\'s stump: nothing there without the Lantern; shut, it asks for a light; its Spiral glows for the lit Lantern within 6 m, the panel sinks within 3 m in 0.8 s and stays open; the third ring is plain', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t, { lantern: false });
    const W = game.world, col = W.hollowDoors[0]._col, st = (n = 0) => D.hollow.state().doors[n];
    try {
      before(t, 0, 1.4); t.frames(30);
      t.ok(!st().shown && !col.active && label(game) == null, 'without the Lantern: a plain stump', [st(), label(game)]);
      D.give('lantern'); D.lantern(false);
      before(t, 0, 1.4); t.frames(60);
      t.ok(st().shown && col.active && !st().open && st().glow < 0.01, 'with it on his belt: the panel, shut and dull', st());
      for (const mode of ['tp', 'fp']) { D.setView(mode, { instant: true }); before(t, 0, 1.4, 0, -0.25); t.frames(20); t.eq(label(game), 'Look · Spiral panel', mode + ': its prompt'); }
      t.press('interact'); t.eq((beat(t) || [])[0], text('home.hollow.shut'), 'what it says');
      t.ok(!st().open, 'and no more');
      // a body: walked at from every side, Pip stays out of it, and slides on along it
      for (const [k, side] of [[2, 0], [0.2, 2], [0.2, -2], [1.4, 1.2]]) {
        before(t, 0, k, side); D.move(0, 1);
        let near = 9;
        for (let i = 0; i < 70; i++) { t.frames(1); near = Math.min(near, shapeDist(col, p.x, p.z)); }
        D.move(0, 0);
        t.ok(near > 0.25, `from (${k}, ${side}) he stops ${near.toFixed(2)} m out of it`);
      }
      // the light
      const heard = [], A = t.G.audio, play = A.sfx;
      A.sfx = function (n, ...r) { heard.push(n); return play.call(this, n, ...r); };
      try {
        before(t, 0, 6.3); D.lantern(true); t.frames(60);
        t.ok(st().glow < 0.01 && !heard.includes('cairnHum'), 'lit, a step too far away: dull', st());
        before(t, 0, 5.8); t.frames(60);
        t.ok(st().glow > 0.95 && !st().open && st().k === 0, 'within 6 m the Spiral glows; the panel stays', st());
        t.eq(heard.filter((n) => n === 'cairnHum').length, 1, 'with one hum');
        D.lantern(false); t.frames(90);
        t.ok(st().glow < 0.05, 'the Lantern lowered: dull again', st());
        before(t, 0, 3.2); D.lantern(true); t.frames(60);
        t.ok(!st().open && st().k === 0 && st().glow > 0.95, 'at 3.2 m it glows, and stays shut', st());
        D.lantern(false); before(t, 0, 2.8); t.frames(60);
        t.ok(!st().open && st().k === 0, 'near, but with no light: shut');
        D.lantern(true); heard.length = 0;
        const n = until(t, () => st().open, 120);
        t.near(n / 60, 0.8, 0.05, 'within 3 m of the light the panel is down after 0.8 s');
        t.eq(heard.filter((x) => x === 'door_open').length, 1, 'heard once');
      } finally { A.sfx = play; }
      t.eq(store.get(SAVE_KEY).flags['gate:home:hollow1'], true, 'saved');
      before(t, 0, 1.5); D.lantern(false); t.frames(20);
      for (const mode of ['tp', 'fp']) { D.setView(mode, { instant: true }); before(t, 0, 1.5); t.frames(20); t.eq(label(game), 'Enter · Fairy ring', mode + ': the way in'); }
      t.ok(st().open && st().k === 1 && !st(1).open, 'open without a light from now on; the other ring\'s is not', [st(), st(1)]);
      // left half-way: nothing of it is in the save, and it is shut again
      const S = structuredClone(store.get(SAVE_KEY));
      before(t, 1, 2.8); D.lantern(true); t.frames(20);
      t.ok(st(1).k > 0.2 && st(1).k < 1 && !store.get(SAVE_KEY).flags['gate:home:hollow2'], 'the second panel on its way: not saved yet', st(1));
      D.loadSave(S); await settle(t); if (game.ui.dlg) t.dlgDone(); calm(t); D.lantern(false); t.frames(2);
      t.ok(st(1).k === 0 && !st(1).open && st().k === 1, 'that save read again: shut, and the first open', [st(), st(1)]);
      before(t, 1, 2.8); D.lantern(true);
      t.ok(until(t, () => st(1).open, 120) >= 0, 'it opens the next time');
      // the third ring
      const plain = W.woodsGaps.clearings.find((c) => !W.hollowDoors.some((d) => Math.hypot(d.x - c.ring.x, d.z - c.ring.z) < 2)).ring;
      D.teleport(plain.x, plain.z + 1.6, NORTH, -0.2); D.lantern(true); t.frames(60);
      t.ok(label(game) == null && !game.world.hollowDoors.some((d) => Math.hypot(d.x - plain.x, d.z - plain.z) < 20), 'the third ring has none');
    } finally { await done(t); }
  }],

  ['Hollows: the door answers from its front only: from twelve bearings round the stump, shut and open, in both cameras, no prompt through the hood\'s sides or back', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t);
    D.lantern(false);
    try {
      for (const n of [0, 1]) for (const open of [false, true]) {
        const d = game.world.hollowDoors[n], cx = d.x - Math.sin(d.rot), cz = d.z - Math.cos(d.rot), S = game.S, bad = [], front = {};
        if (open) S.flags[`gate:home:hollow${n + 1}`] = true;
        for (const mode of ['fp', 'tp']) {
          D.setView(mode, { instant: true });
          for (let a = 0; a < 360; a += 30) for (const r of [1.4, 1.8, 2.2, 2.6]) {
            const b = d.rot + (a * Math.PI) / 180, x = cx + Math.sin(b) * r, z = cz + Math.cos(b) * r;
            D.teleport(x, z, Math.atan2(d.x - x, d.z - z), -0.15); t.frames(14);   // (past the hold of the last target)
            const l = label(game), out = (p.x - d.x) * Math.sin(d.rot) + (p.z - d.z) * Math.cos(d.rot);
            if (l && out < 0) bad.push([mode, a, r, l]);
            if (a === 0 && l) (front[mode] = front[mode] || new Set()).add(l);
          }
        }
        const want = open ? 'Enter · Fairy ring' : 'Look · Spiral panel';
        t.eq(JSON.stringify(bad), '[]', `door ${n + 1}, ${open ? 'open' : 'shut'}: nothing from behind the panel`);
        t.eq([...(front.fp || [])].join() + '|' + [...(front.tp || [])].join(), want + '|' + want, `door ${n + 1}, ${open ? 'open' : 'shut'}: and from the front, in both cameras`);
      }
      // by hand from the side: Use does nothing there
      const d = game.world.hollowDoors[0], b = d.rot + Math.PI / 2, x = d.x - Math.sin(d.rot) + Math.sin(b) * 1.4, z = d.z - Math.cos(d.rot) + Math.cos(b) * 1.4;
      D.setView('fp', { instant: true }); D.teleport(x, z, Math.atan2(d.x - x, d.z - z), -0.15); t.frames(14);
      t.press('interact'); t.frames(20);
      t.ok(game.realms.id === 'home' && !game.trans, 'Use on the side of an open door\'s hood: nothing');
    } finally { await done(t); }
  }],

  ['Hollows: home left for a land that is not its child, and made anew: every part of both doors is drawn again from 4 m, and after a visit to a Hollow too', async (t) => {
    const { game, D } = t, H = () => mod(game, 'hollow');
    await start(t, { flags: { 'gate:home:hollow1': true } });
    D.lantern(false);
    /** the meshes of each door that are drawn from 4 m, of all it has */
    const drawn = () => [0, 1].map((n) => {
      before(t, n, 4, 0.5); t.frames(3, { draw: true });
      let on = 0, all = 0;
      H().views[n].g.traverse((o) => { if (!o.isMesh) return; all++; let q = o; while (q && q.visible) q = q.parent; if (!q) on++; });
      return on + '/' + all;
    }).join(' ');
    try {
      D.setView('tp', { instant: true });
      const was = drawn(), W = game.world;
      t.ok(/^[1-9]\d*\/\d+ (\d+)\/\1$/.test(was), 'at first: all of the shut one, the open one without its panel', was);
      for (const [to, anew] of [['sandbox_dark', true], [H1, false]]) {
        D.teleport(0, 9.5, NORTH, 0); t.frames(4, { draw: true });   // (far from both: the culler has put them away)
        await D.realm(to); await settle(t); t.frames(4, { draw: true });
        await D.realm('home'); await settle(t);
        t.eq(game.world !== W, true, `${to} and home again${anew ? ': made anew' : ''}`);
        t.eq(drawn(), was, `after ${to}: the same parts are drawn`);
      }
    } finally { await done(t); }
  }],

  ['Hollows: out of a Hollow in third person the stump\'s hood is not in the picture between the camera and Pip, and Pip is, on a wide screen and on a phone; he turns round and it is there', async (t) => {
    const { game, D } = t, notes = {};
    await start(t);
    try {
      for (const n of [0, 1]) {
        await enter(t, n);
        const [x, z] = at(game.world, 5, 9);
        D.setView('tp', { instant: true }); D.teleport(x, z, SOUTH, 0); D.freezeAI(true); t.frames(10);
        t.eq(label(game), 'Enter · Starseed Isle', 'the way out');
        t.press('interact'); t.frames(1); await settle(t);
        t.ok(game.realms.id === 'home' && game.view.bodyOut, 'outside, in third person');
        const shares = [];
        for (const f of [20, 120]) { t.frames(f); shares.push(+barkShare(t, n).toFixed(4)); }   // (few looks: each is a frame of the island, seconds in software WebGL)
        const yaw = game.view.yaw, where = [[1280, 720], [390, 844], [360, 640]].flatMap(([w, h]) => ['right', 'left', 'center'].map((s) => across(t, s, w, h)));
        for (const a of [-0.8, -0.35, 0, 0.35, 0.8]) {
          D.look(yaw + a, 0); t.frames(40);
          t.eq(label(game), null, `door ${n + 1}: no prompt for the door behind him, though the camera looks through it (${a} rad aside)`);
        }
        D.look(yaw + Math.PI, -0.1); t.frames(60);
        const back = +barkShare(t, n).toFixed(4);
        D.setView('fp', { instant: true }); t.frames(30);
        const fp = +barkShare(t, n).toFixed(4);
        notes[n + 1] = { shares, back, fp, where };
        t.ok(Math.max(...shares) < 0.01, `door ${n + 1}: none of its hood before him`, notes[n + 1]);
        t.ok(where.every((v) => Math.abs(v) <= 0.6), `door ${n + 1}: Pip is in the picture (his middle within 0.6 of its middle)`, where);
        t.ok(back > 0.02 && fp > 0.05, `door ${n + 1}: looked at, it is solid in both cameras`, notes[n + 1]);
      }
      t.note('hood', notes);
    } finally { await done(t); }
  }],

  ['Hollows: the Glow-Ring Hollow on foot: its name in a toast, two shy lights, four lanterns kindled by Use, the bridge grows in 1 s; the petal in its cage until the stone is on its plate; collect.hollow and collect.petal set and the puzzle dropped; out to hollow_1; solved it is gold outside and on the map, and rests inside', async (t) => {
    const { game, D } = t, p = game.player.pos, cards = [], banner = game.ui.showBanner;
    await start(t);
    game.ui.showBanner = function (...a) { cards.push(a[0]); return banner.apply(this, a); };
    try {
      const home = game.world, W = await enter(t, 0), S = () => game.S, ds = () => D.dungeon.state(), cell = (c, r) => W.walkable(...at(W, c, r));
      const e = W.spawns.entry;
      t.ok(Math.hypot(p.x - e.x, p.z - e.z) < 0.05 && Math.abs(Math.abs(game.view.yaw) - NORTH) < 0.1, 'at its entrance, looking in', [p.x, p.z]);
      t.ok(feed(game).includes('✿ The Glow-Ring Hollow') && !cards.includes('The Glow-Ring Hollow'), 'a toast has its name, no name card', [feed(game), cards]);
      t.ok(t.G.audio.track() === 'hollow', 'its own music', t.G.audio.track());
      t.ok(game.darkRoom && !(S().dungeons && S().dungeons[H1]), 'dark, and nothing of it saved yet');
      t.eq(D.dungeon.waves().live.r1 && D.dungeon.waves().live.r1.alive, 2, 'two shy lights');
      const dims = game.enemies.filter((x) => x.homeRoom === 0);
      t.eq(dims.map((x) => x.key || x.type || x.kind).join(), 'dimling,dimling', 'Dimlings');
      t.eq(JSON.stringify(dims.map((x) => [x.pos.x, x.pos.z].map(Math.round)).sort((a, b) => a[0] - b[0])), JSON.stringify([at(W, 3, 6), at(W, 7, 6)]), 'over their tiles');
      t.eq(D.hint(undefined, 1).text, 'Light the four lanterns.', 'Ask the Tree');
      t.ok(D.hollow.state().prize.waits && !cell(5, 3) && !cell(5, 4), 'the petal waits past the pit');
      // its light, in the picture from here: rose where the petal is, and nowhere once it is put out
      const shine = game.scene.getObjectByName('hollow prize light'), rose = (r, g, b) => r > g * 1.2 && b > g && r > 30;
      const spot = () => { const v = shine.position.clone().project(game.camera), [u, w] = [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5]; return [u - 0.03, w - 0.05, u + 0.03, w + 0.05]; };
      D.look(NORTH, 0); t.frames(4, { draw: true });
      const lit0 = share(t, rose, spot());
      shine.layers.set(31); const lit1 = share(t, rose, spot()); shine.layers.set(0);
      t.ok(shine.visible && lit0 > 0.06 && lit0 > lit1 * 3, 'the light over it is seen from the entrance', [shine.visible, lit0, lit1]);
      // the map card in here: its room and its way out, and no list of what a Hollow has not
      D.press('map', 0); t.frames(3);
      t.eq([game.ui.mapEl.querySelector('.mhead h2').textContent, game.ui.mapEl.querySelector('.legend').textContent].join('|'), 'The Glow-Ring Hollow|', 'the map card has its name, and no legend');
      game.ui.closeMenu(true); await t.wait(130); t.frames(2);
      // the four lanterns, by Use, in both cameras
      const spots = { 'r1:l3': [1.4, 8], 'r1:l1': [1.4, 6], 'r1:l2': [8.6, 6], 'r1:l4': [8.6, 8] };
      let lit = 0;
      for (const [id, [c, r]] of Object.entries(spots)) {
        D.setView(lit % 2 ? 'tp' : 'fp', { instant: true });
        t.ok(go(t, c, r, 0.4), `to ${id}`);
        t.ok(ds().bridges['r1:bridge'] === 0 && !cell(5, 4), `with ${lit} lit: no bridge`);
        t.ok(kindle(t, id), `${id} lights`); lit++;
      }
      D.setView('fp', { instant: true });
      t.ok(S().dungeons[H1].open['r1:bridge'] && !cell(5, 4), 'the bridge has begun to grow, and does not carry him yet');
      const n = until(t, () => ds().bridges['r1:bridge'] === 1, 90);
      t.ok(n > 40 && n < 62, `it grows in a second (${n} frames more)`);
      t.ok(cell(5, 3) && cell(5, 4), 'and carries him');
      // across, on his feet, to the pedestal
      t.ok(go(t, 5, 5) && go(t, 5, 2), 'over the bridge'); t.ok(Math.abs(p.y) < 0.05, 'dry-shod', p.y);
      // the second stage (S-093b): the petal is in its cage; the stone goes onto the square plate
      const cage = () => ds().cages['r1:+1'], shut = roots(t);
      for (const m of ['fp', 'tp']) { D.setView(m, { instant: true }); const c = caged(t); t.ok(!c.got && c.prompt === 'Look · Root cage' && c.said === text('dg.hollow.cage.home_1'), m + ': shut, it keeps the petal, and says what it wants', c); }
      D.setView('fp', { instant: true });
      // its buds are gold, not white, beside the petal's light and with the Lantern up
      D.look(NORTH, 0.35); t.frames(3); const bud = budColour(t), [r, g, b, n0] = bud;
      t.ok(game.lantern.on && n0 > 20 && r > 200 && g < r && b < g * 0.75, 'its buds are gold', bud);
      t.eq([cage(), shut.length, D.hint(undefined, 1).text].join(), '0,4,There is a square plate past the bridge.', 'four roots, and Ask the Tree speaks of the plate');
      t.ok(!push(t, 1, 0, 1), 'the stone keeps still while the shy lights are about', ds().blocks);
      t.eq(swat(t), 0, 'both swung at in the Lantern\'s light');
      const heard = [], A = t.G.audio, play = A.sfx; A.sfx = function (n, ...r) { heard.push(n); return play.call(this, n, ...r); };
      const line = () => cageVein(t, 'r1:P1', 'r1:+1');
      t.ok((line() || {}).seen === false, 'nothing runs to the cage yet', line());
      try { t.ok(push(t, 1, 0, 4) && ds().blocks['r1:b1'].join() === '7,2', 'the stone, four steps east', ds().blocks); } finally { A.sfx = play; }
      unfolds(t, 'r1:+1', shut);
      const v = line(); t.ok(v && v.seen && v.whole && v.gap < 0.6, 'a gold vein from the plate to its foot, and it stays', v);
      const m = until(t, () => cage() === 1, 90);
      t.ok(m >= 0 && heard.filter((n) => n === 'chime_up').length === 1, `on the plate: the cage opens, heard once (${m} frames more)`, heard);
      t.eq(JSON.stringify(store.get(SAVE_KEY).dungeons[H1].state), '{"stage":2}', 'and is saved so');
      t.ok(go(t, 6, 2) && go(t, 5, 2.3), 'back to the pedestal');
      D.look(NORTH, 0); D.move(0, 1); until(t, () => !!game.ui.dlg, 90); D.move(0, 0);
      t.eq((beat(t) || [])[0], 'You found a heart petal! Six petals make a whole heart.', 'the petal, walked up to');
      t.ok(S().collect.hollow[H1] === true && S().collect.petal[H1 + ':p1'] === true, 'both marks', S().collect);
      t.ok(!S().dungeons[H1], 'and the puzzle is dropped from the save', S().dungeons);
      const saved = store.get(SAVE_KEY);
      t.ok(saved.collect.hollow[H1] && saved.collect.petal[H1 + ':p1'] && !saved.dungeons[H1], 'saved so');
      t.ok(feed(game).some((l) => l.includes('Heart petal 1/6')), 'its count', feed(game));
      t.frames(60);
      t.ok(cell(5, 3) && ds().bridges['r1:bridge'] === 1 && Object.values(ds().lanterns).every(Boolean) && ds().cages['r1:+1'] === 1, 'the way back is still there, the light, the open cage');
      t.frames(1, { draw: true });
      t.ok(!D.hollow.state().prize.waits && game.pickups.length === 0 && !shine.visible, 'nothing on the pedestal, and no light over it');
      t.ok(go(t, 5, 5) && go(t, 5, 9), 'and he walks it');
      D.look(SOUTH, 0); t.frames(4);
      t.eq(label(game), 'Enter · Starseed Isle', 'the way out');
      t.press('interact'); t.frames(1); await settle(t);
      const s = home.spawns.hollow_1;
      t.ok(game.world === home && Math.hypot(p.x - s.x, p.z - s.z) < 0.05, 'on the ring\'s floor, the same home', [p.x, p.z]);
      t.frames(5);
      const d = D.hollow.state().doors;
      t.ok(d[0].solved && d[0].back === 'gold' && !d[1].solved && d[1].back === 'dull', 'its Spiral is gold, the other\'s is not', d);
      // (the card as sharp as on a real screen: CI's TEST_DPR=0.5 would blur the Spiral's gold away)
      const dpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
      Object.defineProperty(window, 'devicePixelRatio', { value: Math.max(1, window.devicePixelRatio), configurable: true });
      D.press('map', 0); t.frames(3);
      Object.defineProperty(window, 'devicePixelRatio', dpr);
      t.eq(JSON.stringify(game.ui.mapCard.spirals), '["home:hollow1"]', 'and one gold Spiral on the map');
      const M = game.ui.mapCard, px = M.cv.width / M.cw, golden = home.hollowDoors.map((q) => {
        const r = 12 * px, d = M.x.getImageData(Math.round((M.cw / 2 + q.x * M.sc) * px - r), Math.round((M.cw / 2 + q.z * M.sc) * px - r), Math.round(2 * r), Math.round(2 * r)).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && Math.abs(d[i + 1] - 207) < 20 && Math.abs(d[i + 2] - 74) < 40) n++;
        return +(n / (d.length / 4)).toFixed(3);
      });
      t.ok(golden[0] > 0.03 && golden[1] < 0.01, 'drawn on the card at its door, and not at the other\'s', golden);
      game.ui.closeMenu(true); t.frames(2);
      // back in: it rests
      await enter(t, 0); t.frames(90);
      t.ok(game.enemies.length === 0 && Object.values(ds().lanterns).every(Boolean) && ds().bridges['r1:bridge'] === 1 && ds().cages['r1:+1'] === 1 && ds().blocks['r1:b1'].join() === '7,2' && !D.hollow.state().prize.waits, 'solved: lit, the bridge up, the cage open, the stone on its plate, nobody about, nothing to take', [ds(), game.enemies.length]);
      t.ok(roots(t).every((q) => Math.abs(q[0] - CAGE.tip) < 0.001), 'its roots lie back from the first', roots(t));
      t.ok(!S().dungeons[H1], 'and still nothing of it in the save');
      t.ok(go(t, 5, 5) && go(t, 5, 2), 'Pip may walk over all the same');
      t.eq(Object.keys(S().collect.petal).length, 1, 'one petal, once');
    } finally { game.ui.showBanner = banner; await done(t); }
  }],

  ['Hollows: the Moonring Hollow on foot: the block leaned east four times and south twice onto the square plate; the bridge stands only while it is there; the lever; the cage opens for the two lanterns beside it; the second petal reads 2/6; solved it rests with the stone on its plate', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t, { more: { collect: { petal: { [H1 + ':p1']: true }, hollow: { [H1]: true } } } });
    try {
      const W = await enter(t, 1), S = () => game.S, ds = () => D.dungeon.state(), k = () => ds().bridges['r1:bridge'], cell = (c, r) => W.walkable(...at(W, c, r));
      const heard = [], A = t.G.audio, play = A.sfx, saves = [], save = game.save, veins = () => mod(game, 'dungeon').view.veins.filter((v) => v.t > 0).length;
      t.eq(D.hint(undefined, 1).text, 'The square plate wants the stone.', 'Ask the Tree');
      t.ok(game.enemies.length === 0 && k() === 0, 'nobody here, no bridge');
      A.sfx = function (n, ...r) { heard.push(n); return play.call(this, n, ...r); };
      try {
        // Pip on the plate himself: a hold plate takes no notice
        const [px, pz] = at(W, 7, 8); D.teleport(px, pz, NORTH, 0); t.frames(20);
        t.ok(!ds().plates['r1:P1'] && k() === 0, 'Pip\'s own weight does nothing');
        t.ok(push(t, 1, 0, 4), 'leaned on, it goes four tiles east', ds().blocks);
        t.eq(ds().blocks['r1:b1'].join(), '7,6', 'where the bible has it');
        t.ok(push(t, 0, 1, 1) && k() === 0, 'one south: not yet');
        t.ok(push(t, 0, 1, 1), 'two');
        t.ok(ds().plates['r1:P1'] && until(t, () => k() === 1, 90) >= 0 && cell(5, 3) && cell(5, 4), 'on the plate: the bridge grows');
        t.ok(heard.includes('bridge_rise'), 'heard');
        t.ok(S().dungeons[H2].blocks['r1:b1'].join() === '7,8' && !(S().dungeons[H2].open || {})['r1:bridge'], 'the save has the stone, not the bridge', S().dungeons[H2]);
        // the lever: the stone goes home, the bridge down
        t.ok(go(t, 8, 5, 0.35), 'to the lever');
        const r = W.dungeon.ents['r1:r1']; D.look(Math.atan2(r.x - p.x, r.z - p.z), -0.3); t.frames(4);
        t.eq(label(game), 'Use · Lever', 'its prompt');
        heard.length = 0; t.press('interact'); t.frames(4);
        t.ok(!ds().plates['r1:P1'] || k() < 1 || until(t, () => k() < 1, 60) >= 0, 'pulled');
        until(t, () => k() === 0, 120);
        t.ok(k() === 0 && !cell(5, 3) && heard.includes('creak'), 'the bridge sinks, and is a pit again', k());
        t.frames(60);
        t.eq(ds().blocks['r1:b1'].join(), '3,6', 'the stone is back');
        // and once more
        t.ok(push(t, 1, 0, 4) && push(t, 0, 1, 2), 'pushed there again');
        t.ok(veins() === 1, 'a gold vein runs from the plate to the bridge', veins());
        until(t, () => k() === 1, 90);
      } finally { A.sfx = play; }
      t.ok(go(t, 5, 6) && go(t, 5, 5) && go(t, 5, 2), 'over the bridge');
      // the second stage (S-093b): the two lanterns beside the caged petal
      const c = caged(t);
      t.ok(!c.got && c.prompt === 'Look · Root cage' && c.said === text('dg.hollow.cage.home_2'), 'the petal is in its cage', c);
      t.eq(D.hint(undefined, 1).text, 'Two more lanterns, right beside the petal.', 'Ask the Tree');
      t.ok(go(t, 1.5, 1.4, 0.4) && kindle(t, 'r1:l3'), 'the one on the left'); t.frames(70);
      t.eq(ds().cages['r1:+1'], 0, 'is not enough');
      const lines = () => ['r1:l3', 'r1:l4'].map((id) => (cageVein(t, id, 'r1:+1') || {}).seen).join(), shut = roots(t);
      t.eq(lines(), 'true,false', 'a gold vein from this one to the cage');
      t.ok(go(t, 5, 2) && go(t, 8.5, 1.4, 0.4) && kindle(t, 'r1:l4'), 'the one on the right');
      unfolds(t, 'r1:+1', shut);
      t.ok(until(t, () => ds().cages['r1:+1'] === 1, 90) >= 0 && k() === 1, 'the cage opens; the bridge stands', [ds().cages, k()]);
      t.eq(lines(), 'true,true', 'from both');
      t.ok(go(t, 5, 2.3), 'to the petal');
      D.look(NORTH, 0); D.move(0, 1); until(t, () => !!game.ui.dlg, 90); D.move(0, 0);
      beat(t);
      t.ok(feed(game).some((l) => l.includes('Heart petal 2/6')), 'the second petal: 2/6', feed(game));
      t.ok(S().collect.hollow[H2] && S().collect.petal[H2 + ':p1'] && !S().dungeons[H2], 'solved, and dropped');
      const b = mod(game, 'dungeon').pz.blocks[0];
      t.frames(60);
      t.ok(k() === 1 && ds().blocks['r1:b1'].join() === '7,8' && !b.mode, 'the stone does not stir and the bridge stands', ds().blocks);
      t.ok(go(t, 5, 5), 'back over it');
      // it rests: he may play with the stone, the bridge stays, and none of it is saved
      t.ok(push(t, -1, 0, 1) && until(t, () => k() < 1, 90) < 0, 'the stone may be pushed away now: the bridge stays up');
      game.save = function (...a) { saves.push(a); return save.apply(this, a); }; game.save(true); game.save = save;
      t.ok(!store.get(SAVE_KEY).dungeons[H2] && !S().dungeons[H2], 'nothing of that is saved');
      await D.realm('home'); await enter(t, 1); t.frames(30);
      t.ok(ds().blocks['r1:b1'].join() === '7,8' && k() === 1 && Object.values(ds().lanterns).every(Boolean), 'the next time: the stone on its plate, the bridge up, the lanterns lit', ds());
    } finally { await done(t); }
  }],

  ['Hollows: a light tells of the bridge: it runs from each lit lantern (from the plate) to the pit and stays; over the raised bridge it is seen from the entrance and from the last lantern, over a lowered one it is not', async (t) => {
    const { game, D } = t, notes = {}, p = game.player.pos, gold = (r, g, b) => r > 95 && g > 55 && r > b * 1.9 && r > g * 1.1;
    await start(t);
    /** how much gold is in the picture over the pit where the bridge is (from 0.4 m out: the veins end at its rim) */
    const bridge = (W) => {
      const [x, z0] = at(W, 5, 3), z1 = at(W, 5, 4)[1], P = [[x - 1.1, 0.1, z0 - 1], [x + 1.1, 0.1, z0 - 1], [x - 1.1, 0.1, z1 + 0.6], [x + 1.1, 0.1, z1 + 0.6]].map(([X, Y, Z]) => p.clone().set(X, Y, Z).project(game.camera));
      const u = P.map((v) => v.x * 0.5 + 0.5), w = P.map((v) => 0.5 - v.y * 0.5), c = (v) => Math.max(0, Math.min(1, v));
      return +share(t, gold, [c(Math.min(...u)), c(Math.min(...w) - 0.02), c(Math.max(...u)), c(Math.max(...w))]).toFixed(3);
    };
    const veins = () => mod(game, 'dungeon').view.veins.filter((v) => !v.b && v.mesh.visible).length;
    try {
      for (const n of [0, 1]) {
        const W = await enter(t, n), e = W.dungeon.ents['r1:@1'], k = () => D.dungeon.state().bridges['r1:bridge'];
        // from the `@`, and from where he is put down, 1 m on (entryIn): there the near bank's buds, never quite out, are a little way out of the fog
        const views = (o = e) => ['fp', 'tp'].map((m) => { D.setView(m, { instant: true }); D.teleport(o.x, o.z, NORTH, 0); t.frames(40); return bridge(W); });
        const down = views(), down1 = views(W.spawns.entry);
        t.eq(veins(), 0, 'nothing sent yet: no light on the floor');
        if (n === 0) {
          for (const id of ['r1:l1', 'r1:l2', 'r1:l3']) D.dungeon.kindle(id);
          t.frames(90); t.eq(veins(), 3, 'three lanterns lit: their three veins stay');
          D.setView('fp', { instant: true }); go(t, 8.6, 8, 0.4);
          t.ok(kindle(t, 'r1:l4'), 'the last, by Use');
        } else {
          for (const c of 'EEEES') { D.dungeon.push('r1:b1', c); t.frames(30); }
          D.setView('fp', { instant: true }); D.teleport(...at(W, 7, 6), SOUTH, -0.1); t.frames(4);
          D.dungeon.push('r1:b1', 'S');
        }
        t.frames(150);   // long after the old 0.6 s, and the bridge up
        t.ok(k() === 1 && veins() === (n ? 1 : 4), 'the bridge is up, and its veins are still lit', [k(), veins()]);
        const [bx, bz] = at(W, 5, 4); D.look(Math.atan2(bx - p.x, bz - p.z), -0.1); t.frames(30);
        const turned = bridge(W), up = views(), up1 = views(W.spawns.entry);
        notes[W.realm] = { down, up, turned, down1, up1 };
        t.ok(Math.max(...down) < 0.01 && Math.min(...up) > 0.04 && turned > 0.04, `${W.realm}: gold on the bridge that is up, none on the pit`, notes[W.realm]);
        t.ok(up1.every((v, i) => v > 0.04 && v > down1[i] * 3), `${W.realm}: from where he comes in, three times as much and more`, notes[W.realm]);
        if (n) {   // it goes with the plate, and the light with it
          D.dungeon.press('r1:P1', false); t.frames(90);
          t.ok(k() === 0 && veins() === 0 && Math.max(...views()) < 0.01, 'down again: dark again', [k(), veins()]);
          D.dungeon.press('r1:P1', null);
        }
      }
      // read again: there at once
      await D.realm('home'); await enter(t, 0); t.frames(5);
      t.eq(veins(), 4, 'after a walk outside the four are lit');
      t.note('gold', notes);
    } finally { D.dungeon.press('r1:P1', null); await done(t); }
  }],

  ['Hollows: left half-way: two lanterns lit, a Continue is at the entrance with both and without the bridge; dizzy keeps them; the stone on its plate brings the bridge back at once; a save from before the cage finds it shut', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t);
    const quit = async () => {
      game.saveAndQuit();
      for (let i = 0; i < 200 && game.state === 'play'; i++) t.frames(1);
      const S = structuredClone(store.get(SAVE_KEY));
      D.loadSave(S); await settle(t); if (game.ui.dlg) t.dlgDone(); calm(t); D.lantern(true); t.frames(3);
      return S;
    };
    const entrance = () => { const e = game.world.spawns.entry; return Math.hypot(p.x - e.x, p.z - e.z) < 0.1; };
    try {
      await enter(t, 0);
      D.dungeon.kindle('r1:l1'); D.dungeon.kindle('r1:l4'); go(t, 5, 6); t.frames(5);
      const S = await quit();
      t.ok(S.realm.id === H1 && S.dungeons[H1].lit['r1:l1'] && S.dungeons[H1].lit['r1:l4'] && !S.collect.hollow[H1], 'saved: two lanterns', S.dungeons);
      t.ok(game.realms.id === H1 && entrance(), 'Continue: in the Hollow, at its entrance', [game.realms.id, p.x, p.z]);
      const l = D.dungeon.state().lanterns;
      t.ok(l['r1:l1'] && l['r1:l4'] && !l['r1:l2'] && D.dungeon.state().bridges['r1:bridge'] === 0, 'the two still burn, no bridge', l);
      // dizzy
      D.god(false); go(t, 5, 6); D.down();
      t.ok(until(t, () => game.player.state !== 'dizzy' && !game.trans, 600) >= 0, 'he comes round'); t.frames(5);
      t.ok(entrance() && game.player.hp !== 0 && D.dungeon.state().lanterns['r1:l1'], 'at the entrance, the lanterns kept', [p.x, p.z]);
      D.god(true);
      for (const id of ['r1:l2', 'r1:l3']) D.dungeon.kindle(id);
      t.frames(10); // the bridge half up
      const k0 = D.dungeon.state().bridges['r1:bridge'];
      await quit();
      t.ok(k0 > 0 && k0 < 1 && D.dungeon.state().bridges['r1:bridge'] === 1, 'left while the bridge grows: it is up', k0);
      // the stone
      await D.realm('home');
      await enter(t, 1);
      for (const d of 'EEEESS') { D.dungeon.push('r1:b1', d); t.frames(30); }
      t.ok(until(t, () => D.dungeon.state().bridges['r1:bridge'] === 1, 90) >= 0, 'the stone on its plate');
      await quit();
      t.ok(entrance() && D.dungeon.state().blocks['r1:b1'].join() === '7,8' && D.dungeon.state().bridges['r1:bridge'] === 1, 'Continue: there still, and the bridge with it', D.dungeon.state().blocks);
      await D.realm('home'); await enter(t, 1);
      t.eq(D.dungeon.state().bridges['r1:bridge'], 1, 'and after a walk outside');
      // a save from before there was a cage: the stone on its plate, both lanterns there were (by the way in) lit, the petal not taken
      await D.realm('home'); game.S.dungeons[H2] = { lit: { 'r1:l1': true, 'r1:l2': true }, blocks: { 'r1:b1': [7, 8] } };
      const W = await enter(t, 1); t.frames(90);
      const s = D.dungeon.state(), by = (row) => Object.keys(s.lanterns).filter((id) => W.dungeon.ents[id].row === row).map((id) => s.lanterns[id]).join();
      t.eq([by(9), by(1), s.bridges['r1:bridge'], s.cages['r1:+1']].join(' '), 'true,true false,false 1 0', 'an old save: the two by the way in burn, the two by the petal do not, and its cage is shut');
    } finally { await done(t); }
  }],

  ['Hollows: no way round: without its bridge the pit is not crossed, hopped at from a run or a roll; a bridge that sinks under Pip puts him back on the bank', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t);
    try {
      const W = await enter(t, 1), far = at(W, 5, 2)[1] + 1;
      const back = () => { until(t, () => !game.trans && game.player.grounded, 200); t.frames(5); };
      // a roll begun at the very edge, with a held hop k frames on: the timings that cross it where a roll is not slowed over a pit (S-060)
      const pl = game.player, edge = at(W, 5, 5)[1] - 1, falls = () => D.dungeon.info().falls, over = [];
      for (const col of [5, 2]) for (const [d, k] of [[0.02, 3], [0.02, 5], [0.02, 6], [0.1, 4], [0.1, 6], [0.2, 5], [0.2, 6], [0.3, 6], [0.5, 6]]) {
        D.release(); D.move(0, 0); until(t, () => !game.trans && !D.dungeon.info().fading && pl.grounded, 240); t.frames(25);
        D.teleport(at(W, col, 5)[0], edge + d, NORTH, 0); t.frames(2); pl.dashCD = 0; pl.vel.set(0, 0);
        const f0 = falls(); let on = false;
        D.move(0, 1); D.hold('dash');
        for (let i = 0; i < 70 && !on && falls() === f0; i++) { if (i === k) D.hold('jump'); t.frames(1); on = pl.grounded && p.z < far + 0.1 && p.y > -0.1; }
        D.release(); D.move(0, 0);
        if (on) over.push(`${d} m, frame ${k}, column ${col}`);
      }
      t.eq(over.join('; '), '', 'a roll at the edge and a hop out of it: he never lands on the far bank'); back();
      for (const [how, col] of [['run', 5], ['run', 2], ['roll', 5], ['roll', 8]]) for (const lead of [0.05, 0.3]) {
        const [x, z] = at(W, col, 7); D.teleport(x, z, NORTH, 0); t.frames(3);
        D.move(0, 1);
        if (how === 'roll') { until(t, () => p.z < edge + 2.2, 120); t.press('dash'); }
        until(t, () => p.z < edge + lead, 120);
        t.hold('jump'); t.frames(14); t.release('jump');
        let low = 9; until(t, () => { low = Math.min(low, p.z); return !!game.trans; }, 90);
        D.move(0, 0); back();
        t.ok(low > far + 0.05 && p.z > edge - 0.1, `${how} at column ${col}, hop ${lead} m before the edge: he falls short and is back (z ${low.toFixed(2)} of ${far.toFixed(2)})`, [p.x, p.z]);
      }
      // on the bridge as its plate comes up (nobody can do that in play: the stone and the lever are on this side)
      D.dungeon.press('r1:P1', true); until(t, () => D.dungeon.state().bridges['r1:bridge'] === 1, 90);
      t.ok(go(t, 5, 5) && go(t, 5, 4, 0.2), 'out on the bridge'); t.frames(40);
      D.dungeon.press('r1:P1', false); t.frames(10);
      t.ok(until(t, () => !!game.trans, 120) >= 0, 'it goes from under him'); back();
      t.ok(W.walkable(p.x, p.z) && Math.abs(p.y) < 0.05 && p.z > at(W, 5, 5)[1] - 1, 'and he is back on the bank, not on the bridge that is gone', [p.x, p.y, p.z]);
      D.dungeon.press('r1:P1', null);
    } finally { D.move(0, 0); D.dungeon.press('r1:P1', null); await done(t); }
  }],

  ['Hollows: dark, and never black: both entrances with the Lantern down at 0.10 luminance or more, lighter with it up, lighter still with the wall-lanterns lit, in both cameras; the way out on the compass; nothing seen there compiles a shader', async (t) => {
    const { game, D } = t, notes = {};
    await start(t);
    try {
      for (const n of [0, 1]) {
        const W = await enter(t, n), e = W.spawns.entry, had = new Set(game.renderer.info.programs.map((q) => q.cacheKey));
        const view = (mode, up, x = e.x, z = e.z, yaw = NORTH) => { D.setView(mode, { instant: true }); D.teleport(x, z, yaw, 0); D.lantern(up); t.frames(40); D.atmo.snapFog(); return luma(t); };
        // (what a wall-lantern adds is measured 3 m before one: H02's two hang beside the way in, out of the view ahead, which they change
        // by less than the measure's own noise)
        const v = {}, side = {}, wl = Object.values(W.dungeon.ents).filter((q) => q.glyph === 'l').sort((a, b) => a.x - b.x || b.z - a.z)[0], by = (mode) => view(mode, true, wl.x + 3, wl.z, -Math.PI / 2);
        // the charter's other half: the way out is on the compass (in its window, or pinned at its edge), from the way in and from in there
        const wayOut = (what) => {
          const X = W.dungeon.ents['r1:X1'], out = navMarkers(W, game.S).find((m) => m.id === 'way-out'), badge = [...document.querySelectorAll('#compass .k-exit')].filter((q) => q.style.opacity !== '0').length;
          t.ok(out && out.x === X.x && out.z === X.z && badge === 1, `${W.realm} ${what}: the compass shows the way out`, { out, badge });
        };
        for (const mode of ['fp', 'tp']) { v[mode] = [view(mode, false), view(mode, true)]; wayOut(mode); side[mode] = [by(mode)]; wayOut(mode + ', before a wall-lantern'); }
        for (const l of Object.keys(D.dungeon.state().lanterns)) D.dungeon.kindle(l);
        until(t, () => game.lantern.pulse === 0, 90);
        if (n) { D.dungeon.push('r1:b1', 'E'); t.frames(4, { draw: true }); }
        for (const mode of ['fp', 'tp']) { v[mode].push(view(mode, true)); side[mode].push(by(mode)); }
        for (const mode of ['fp', 'tp']) {
          const [down, up, lamps] = v[mode], [unlit, lit] = side[mode]; notes[W.realm + ' ' + mode] = [...v[mode], ...side[mode]].map((k) => +k.toFixed(3));
          t.ok(game.roomDark === 1 && down >= 0.1 && down < 0.4, `${W.realm} ${mode}: ${down.toFixed(3)} with no light of his own`);
          t.ok(up > down * 1.05 && lamps > up * 0.98, `${W.realm} ${mode}: ${up.toFixed(3)} with the Lantern, ${lamps.toFixed(3)} with the wall-lanterns too`);
          t.ok(lit > unlit * 1.05, `${W.realm} ${mode}: before a wall-lantern ${unlit.toFixed(3)} unlit, ${lit.toFixed(3)} lit`);
        }
        const fresh = game.renderer.info.programs.filter((q) => !had.has(q.cacheKey)).map((q) => q.name);
        t.eq(fresh.join(), '', `${W.realm}: no shader compiled in it`);
      }
      t.note('luminance: Lantern down, up, wall-lanterns lit; before one, unlit and lit', notes);
    } finally { await done(t); }
  }],

  ['Hollows: both solutions by G.debug.dungeon.solve: the game and the solver agree after every step, and on the way back too: the stone off its plate, by hand and by the lever, and the bridge is down in both', async (t) => {
    const { game, D } = t;
    await start(t);
    try {
      for (const id of [H1, H2]) {
        const S = game.S; S.collect.petal = {}; S.collect.hollow = {};
        const r = await D.dungeon.solve(id);
        t.ok(r.ok && S.collect.hollow[id] === true, `${id}: its solution`, r.bad);
        if (game.ui.dlg) t.dlgDone();
        delete S.collect.hollow[id]; delete S.collect.petal[id + ':p1'];
      }
      const up = game.world.dungeon.solution.slice(0, 6), down = [];
      const r = await D.dungeon.solve(H2, { steps: [...up, ['push', 'r1:b1', 'N'], ['push', 'r1:b1', 'S'], ['pull', 'r1:r1'], ['goto', 'r1:X1']], step: () => down.push(+(D.dungeon.state().bridges['r1:bridge'] === 1)) });
      t.ok(r.ok, 'up and down again', r.bad);
      t.eq(down.join(''), '0000010100', 'the bridge, step by step');
    } finally { await done(t); }
  }],

  ['Hollows: a gem bag on the pedestal: 60 gems and "+60 gems", the Hollow solved and saved, once', async (t) => {
    const { game, D } = t;
    await start(t);
    try {
      await enter(t, 0);
      const S = game.S, gems = S.coins, ev = [];
      // no Hollow of home has one (H04 is the first): this one's petal is taken away for it
      const bag = () => { const V = game.world; if (V.pickups) V.pickups.length = 0; V.dungeon.ents['r1:+1'].kind = 'gembag'; mod(game, 'hollow').onWorld(V); };
      bag(); t.frames(3);
      t.eq(D.hollow.state().prize.kind, 'gembag', 'a bag');
      t.ok(game.pickups.length === 1 && game.pickups[0].kind === 'gembag', 'on the pedestal', game.pickups.map((q) => q.kind));
      D.dungeon.open('r1:+1'); D.dungeon.open('r1:bridge'); until(t, () => D.dungeon.state().bridges['r1:bridge'] === 1, 90);
      t.ok(go(t, 5, 5) && go(t, 5, 2), 'over the bridge');
      const off = game.events.on(EV.COLLECT, (q) => ev.push(q));
      D.look(NORTH, 0); D.move(0, 1); t.frames(60); D.move(0, 0); off();
      t.eq(S.coins, gems + 60, 'sixty gems');
      t.ok(S.collect.hollow[H1] && !Object.keys(S.collect.petal).length && !S.dungeons[H1], 'solved, no petal', S.collect);
      t.ok(ev.filter((q) => q.kind === 'gem' && q.value === 60).length === 1 && feed(game).some((l) => /60 gems/.test(l)), 'told once', [ev, feed(game)]);
      t.eq(store.get(SAVE_KEY).coins, gems + 60, 'saved');
      t.frames(30);
      t.ok(game.pickups.length === 0 && S.coins === gems + 60, 'gone from the pedestal');
      // the save read back: nothing more to take
      D.loadSave(structuredClone(S)); await settle(t); calm(t); bag(); t.frames(10);
      t.ok(!D.hollow.state().prize.waits && game.pickups.length === 0, 'nor after a Continue');
    } finally { await done(t); }
  }],
];
