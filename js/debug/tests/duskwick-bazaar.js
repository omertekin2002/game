// The `duskwick` suite's tests of Kinako's Floating Bazaar (S-092; js/debug/tests/duskwick.js spreads them in): he and his boat at the pier, seen and heard; Talk and the counter with and without the Lantern,
// by real presses, one too many of them too; what the heart and the wick do; the pier with the boat at its end, in both cameras; and what it all costs to draw. counterLayout is `travel-layout`'s.
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { Assets } from '../../assets.js';
import { BELL } from '../../content/bazaar.js';
import { NPC_LOOKS } from '../../content/looks.js';
import { REALMS } from '../../realms/index.js';
import { check } from '../../shops.js';
import { t as text } from '../../text/index.js';
import { sharedOutline } from '../../toon.js';
import { filled } from './glb-slots.js';

const len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), errsOf = (game) => JSON.stringify(Object.fromEntries(game.modErrs)), K = (k) => text('cc.shop.kinako.' + k);

export function bazaarTests({ enter, put }) {
  /** Pip in Duskwick at noon with nothing bought and nobody met; back as it was afterwards */
  const visit = async (t, fn) => {
    const { game, D, input } = t, W = await enter(t);
    if (!W) return;
    const S = game.S, keep = JSON.stringify({ flags: S.flags, items: S.items, coins: S.coins, maxHp: S.maxHp, hp: S.hp, potions: S.potions, abilities: S.abilities, travel: S.travel, visited: S.visited, realm: S.realm }), mode = game.view.mode, e0 = errsOf(game), tod = S.tod;
    input.setDevice('keyboard');
    for (const k of ['met:kinako', 'seen:cc.kinako.hello']) delete S.flags[k];
    for (const k of ['kinako_heart', 'bright_wick']) delete S.items[k];
    S.travel['chart:duskwick'] = true;
    D.setTime(12); D.freezeTime(true); t.frames(20); game.syncFolk(true);
    try { await fn(W, () => game.npcs.find((n) => n.id === 'kinako'), S); t.eq(errsOf(game), e0, 'no module error'); }
    finally { if (t.ui.shop) t.ui.closeShop(); if (t.ui.dlg) t.dlgDone(); const q = JSON.parse(keep); for (const k in q) S[k] = q[k]; if (!('realm' in q)) delete S.realm; S.tod = tod; D.freezeTime(false); D.setView(mode, { instant: true }); t.frames(20); }
  };
  /** every sound asked for while fn runs → [name, options] */
  const hearing = async (t, fn) => { const A = t.G.audio, sfx = A.sfx, heard = []; A.sfx = function (k, o) { heard.push([k, o]); return sfx.call(this, k, o); }; try { await fn(heard); } finally { A.sfx = sfx; } };
  /** a Talk with him by the key, all his boxes read → the lines he said */
  const talk = async (t) => {
    const { ui, game } = t, said = [];
    t.frames(4); await t.wait(140); t.eq(game.target && game.target.label, 'Shop · Kinako', 'the prompt');
    t.press('interact'); t.frames(2);
    for (let i = 0; i < 12 && ui.dlg; i++) { const l = ui.dlg.lines[ui.dlg.i]; if (said.at(-1) !== l) said.push(l); t.press('interact'); t.frames(3); }
    return said;
  };
  const rows = (ui) => [...ui.shopEl.querySelectorAll('.shop-item')].map((e) => e.querySelector('.nm').textContent + ' ' + e.querySelector('.pr').textContent.trim() + (e.classList.contains('sel') ? ' *' : ''));
  const msg = (ui) => ui.shopEl.querySelector('.msg').textContent;
  /** the counter sells once it has been left alone for 0.6 s (js/ui.js hurried) */
  const ready = (t) => t.wait(630);

  return [
    ['Kinako\'s Floating Bazaar (S-092): he and his boat are at the pier from the first visit on, and gone while they are elsewhere; the bell clangs every 20 s, is heard across the lagoon and no further than 150 m, and the flags snap with it; not in a Talk', async (t) => visit(t, async (W, him, S) => {
      const { game, D } = t, A = W.bazaar, info = () => D.bazaar(), n = him(), B = game.bazaar;
      t.ok(!!n && info().docked && B.group.visible, 'he is there, and so is she');
      t.ok(len(n.pos, { x: 20, z: 108 }) < 1.25 && Math.abs(n.pos.y - 1.6) < 0.02, 'on the planks of the pier', n.pos.toArray()); t.eq(n.height > 1.05 && n.height < 1.2, true, 'about Miso\'s height');
      t.eq([A.x, A.z].join(), '24,114', 'the boat where the atlas has her'); t.ok(B.solid.length === 1 && B.solid[0].active !== false, 'and the camera keeps out of her');
      const box = new t.THREE.Box3().setFromObject(B.boat); t.ok(box.max.y > 6.6 && box.max.y < 7.4 && box.min.y < -0.5, 'her mast 7 m over the water, her keel in it', [box.min.y, box.max.y]);
      // she bobs, her flags move, his spoon stays up
      put(t, 16, 104, 24, 114); const y = [], f = []; for (let i = 0; i < 200; i++) { t.frames(1); y.push(B.boat.position.y); f.push(B.cloth.geometry.attributes.position.getZ(3)); }
      t.ok(Math.max(...y) - Math.min(...y) > 0.08 && Math.max(...f) - Math.min(...f) > 0.08, 'afloat, in a wind', [Math.max(...y), Math.max(...f)]);
      await hearing(t, async (heard) => {
        const rung = () => heard.filter(([k]) => k === 'bazaarBell').length, G = t.G.audio;
        const spots = [['on the pier', 16, 104, true], ['the square', -8, 88, true], ['the north shore, over the lagoon', -8, 20, true], ['the hot pools, 210 m off', -127, -40, false]];
        for (const [what, x, z, hears] of spots) {
          put(t, x, z, 24, 114); B.wait = 0.05; const c = rung(), r = info().rings; t.frames(6);
          t.eq(info().rings, r + 1, what + ': she rings'); t.eq(rung() - c, hears ? 1 : 0, what + (hears ? ': he hears it' : ': too far'));
          if (hears) { const o = heard.at(-1)[1], g = G.place(o.x, o.y, o.z, o.ref, o.max); t.ok(!g || g.gain > 0.03, what + ': loud enough to be played', g); }
        }
        t.ok(G.place(t.pl.pos.x + BELL.r - 1, t.pl.pos.y, t.pl.pos.z, BELL.ref, BELL.max).gain > 0.03, 'and at 149 m still over what is played at all');
        put(t, 16, 104, 24, 114); B.wait = 0.05; t.frames(4); const swing = [], snap = []; for (let i = 0; i < 80; i++) { t.frames(1); swing.push(Math.abs(info().swing)); snap.push(Math.abs(B.cloth.geometry.attributes.position.getZ(B.cloth.geometry.attributes.position.count - 1))); }
        t.ok(Math.max(...swing.slice(0, 30)) > 0.3 && Math.max(...swing.slice(-8)) < Math.max(...swing.slice(0, 30)) * 0.6, 'the bell swings, and dies away', [Math.max(...swing), Math.max(...swing.slice(-8))]);
        t.ok(Math.max(...snap) > 0.4, 'and the big flag snaps', Math.max(...snap));
        const c = rung(); t.frames(18 * 60); t.eq(rung(), c, 'not again within 18 s'); t.frames(130); t.eq(rung(), c + 1, 'every 20 s');
        D.standAt('kinako'); t.frames(4); await t.wait(140); t.press('interact'); t.frames(2); t.ok(!!t.ui.dlg, 'talking'); B.wait = 0.05; const c1 = rung(); t.frames(90); t.eq(rung(), c1, 'she waits while he talks'); t.dlgDone(); t.frames(4); if (t.ui.shop) t.ui.closeShop(); t.frames(20); t.eq(rung(), c1 + 1, 'and rings when he is done');
      });
      // in another land today (M13's round; and a save that has never been here): neither of them, and no bell
      put(t, 0, 88, -8, 60); delete S.travel['chart:duskwick']; const was = { ...S.visited }, r0 = S.realm; for (const k in S.visited) if (k.startsWith('duskwick:')) delete S.visited[k]; S.realm = { id: 'home', spawn: null };
      game.autosaveT = 0;   // (every 30 s of play; one in here would write down that he is in Duskwick, and bring them back)
      t.frames(40); t.ok(!him() && !info().docked && !B.group.visible && B.solid[0].active === false, 'not in: nobody at the pier, and nothing for the camera to meet'); const r = info().rings; B.wait = 0.01; t.frames(30); t.eq(info().rings, r, 'and no bell');
      S.travel['chart:duskwick'] = true; S.visited = was; S.realm = r0; t.frames(40); t.ok(!!him() && info().docked && B.group.visible, 'and back');
    })],

    ['Kinako\'s counter (S-092): his hello once, then his one line; Potion and Heart Container without the Lantern, the Bright Wick with it, never the fluff or the quick-draw; too few gems; bought once, kept by the save; Miso\'s counter as it was', async (t) => visit(t, async (W, him, S) => {
      const { game, D, ui } = t, hello = [text('cc.npc.kinako.hello.1'), text('cc.npc.kinako.hello.2')], idle = [text('cc.npc.kinako.idle')], had = { ...S.items }, ab = { ...S.abilities };
      delete S.items.lantern; S.abilities = {}; S.coins = 100; S.maxHp = 16; S.hp = 5; S.potions = 0;
      for (const mode of ['fp', 'tp']) {
        D.setView(mode, { instant: true }); t.ok(!!D.standAt('kinako'), mode + ': standAt');
        const said = await talk(t); t.eq(said.join('|'), (mode === 'fp' ? hello : idle).join('|'), mode + ': what he says');
        t.ok(!!ui.shop, mode + ': and the counter opens'); t.eq(ui.shopEl.querySelector('h2').textContent.replace(/^K(?=Kinako)/, ''), 'Kinako\'s Floating Bazaar', 'his name over it');
        t.eq(ui.shopEl.querySelector('.sface .pface') ? 'painted' : 'disc', Assets.url('ui', 'portrait_kinako') ? 'painted' : 'disc', 'and his face');
        t.eq(rows(ui).join(' | '), 'Potion 30 * | Heart Container 300', mode + ': without the Lantern'); t.eq(msg(ui), K('open'), 'his greeting');
        await ready(t); t.press('down'); t.frames(2); t.eq(ui.shop.sel, 1, mode + ': one row down'); t.press('interact'); t.frames(2);
        t.eq([S.coins, S.maxHp, !!S.items.kinako_heart, msg(ui)].join('|'), ['100', '16', 'false', K('poor')].join('|'), mode + ': too few gems for the heart: nothing bought, and he says so');
        ui.closeShop(); t.frames(4); t.ok(!him().talking && game.playing, mode + ': and back to the pier');
      }
      t.eq(store.get(SAVE_KEY).flags['met:kinako'], true, 'met, and saved');
      S.items = { ...had, lantern: 1 }; delete S.items.kinako_heart; delete S.items.bright_wick; S.abilities = { ...ab, lantern: true }; S.coins = 760;
      D.setView('fp', { instant: true }); D.standAt('kinako'); await talk(t); await ready(t);
      t.eq(rows(ui).join(' | '), 'Potion 30 * | Heart Container 300 | Bright Wick 400', 'with the Lantern: the wick too');
      for (const e of ui.shopEl.querySelectorAll('.shop-item')) { const r = e.getBoundingClientRect(), p = ui.shopEl.getBoundingClientRect(); t.ok(r.left >= p.left && r.right <= p.right, 'a row within the card'); t.ok(!!e.querySelector('img, .sico'), 'with its picture'); }
      const click = (i) => { ui.shopEl.querySelector(`.shop-item[data-i="${i}"]`).click(); t.frames(2); };
      click(1); t.eq([S.coins, S.maxHp, S.hp, S.items.kinako_heart, msg(ui)].join('|'), ['460', '18', '18', '1', K('kinako_heart.got')].join('|'), 'a click on the heart: a whole heart more, and all of them full');
      const hs = [...ui.hearts.children].map((h) => Math.round(h.getBoundingClientRect().top)); t.eq(hs.length, 9, 'nine hearts'); t.eq(new Set(ui.hearts.children.length ? [...ui.hearts.children].map((h) => h.offsetTop) : []).size, 2, 'in two rows', hs);
      click(1); t.eq([S.coins, S.maxHp, msg(ui)].join('|'), ['460', '18', K('sold')].join('|'), 'only one of those'); t.eq(rows(ui)[1], 'Heart Container SOLD OUT *', 'and it says so');
      click(2); t.eq([S.coins, S.items.bright_wick, msg(ui)].join('|'), ['60', '1', K('bright_wick.got')].join('|'), 'the wick');
      click(0); click(0); t.eq([S.coins, S.potions, msg(ui)].join('|'), ['0', '2', K('potion.got')].join('|'), 'two potions'); click(0); t.eq([S.coins, S.potions, msg(ui)].join('|'), ['0', '2', K('poor')].join('|'), 'and no gems for a third');
      S.potions = 3; S.coins = 90; click(0); t.eq([S.coins, msg(ui)].join('|'), ['90', K('full')].join('|'), 'pockets full');
      ui.shopEl.querySelector('[data-leave]').click(); t.frames(4); t.ok(!ui.shop && game.playing, 'the button closes it');
      const L = store.get(SAVE_KEY); t.eq([L.maxHp, L.items.kinako_heart, L.items.bright_wick, L.coins].join(), '18,1,1,90', 'all of it in the save');
      ui.openJournal('items'); t.frames(4); const names = [...document.querySelectorAll('#journal')].map((e) => e.textContent).join(' '); t.ok(/Bright Wick/.test(names) && /Heart Container/.test(names), 'and in the Field Notes\' Items'); ui.closeMenu(); t.frames(4);
      // the other counter
      ui.openShop(S, () => '', () => {}); t.eq([ui.shopEl.querySelector('h2').textContent, msg(ui), ui.shopEl.querySelector('[data-leave]').textContent, !!ui.shopEl.querySelector('h2 .sface')].join('|'), 'Miso\'s Shop|What catches your eye?|Bye, Miso!|false', 'Miso\'s is hers'); ui.closeShop();
      t.eq(check('kinako', { id: 'potion', price: 30 }, S), 'full', 'and the rule agrees');
    })],

    ['one press too many at a counter (S-092): the presses that hurry through the last line buy nothing, by key, click or tap, however many; left alone for 0.6 s it sells; Kinako\'s and Miso\'s', async (t) => visit(t, async (W, him, S) => {
      const { game, D, ui } = t, have = () => [S.coins, S.potions, !!S.items.kinako_heart, !!S.items.bright_wick, S.shopHeart, S.swordLevel].join(), was = { shopHeart: S.shopHeart, swordLevel: S.swordLevel };
      S.items.lantern = 1; S.abilities.lantern = true; S.shopHeart = false; S.swordLevel = 1; S.coins = 1000; S.potions = 0; S.maxHp = 16; S.hp = 5;
      const none = have(), point = (e, type) => { const r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType: 'touch', clientX: r.left + 9, clientY: r.top + 9 })); };
      const surplus = {
        key: () => { t.press('interact'); t.frames(2); }, swing: () => { t.press('attack'); t.frames(2); },
        click: () => { ui.shopEl.querySelector('.shop-item[data-i="1"]').click(); t.frames(2); },
        // (a tap whose click the guard for ghost clicks takes away: the finger alone keeps the counter waiting)
        finger: () => { point(ui.shopEl.querySelector('.shop-item[data-i="2"]'), 'pointerdown'); t.frames(2); },
      };
      try {
        D.setView('fp', { instant: true });
        for (const how in surplus) {
          D.standAt('kinako'); await talk(t); t.ok(!!ui.shop, how + ': the counter is open');
          // four at 250 ms: the last of them a second after it opened
          for (let i = 1; i <= 4; i++) { await t.wait(250); surplus[how](); t.eq([have(), !!ui.shop].join(), none + ',true', `${how}: press ${i} too many buys nothing`); }
          if (how === 'finger') { surplus.click(); t.eq(have(), none, 'nor does the click it ends in'); }
          t.eq(msg(ui), K('open'), how + ': he is still asking');
          await ready(t); t.press('interact'); t.frames(2); t.ok(have() !== none && msg(ui) !== K('open'), how + ': left alone, he sells', [have(), msg(ui)]);
          ui.closeShop(); t.frames(4); S.coins = 1000; S.potions = 0; delete S.items.kinako_heart; delete S.items.bright_wick;
        }
        ui.openShop(S, (it) => game.buy(it, 'miso'), () => {}); t.frames(2); for (const how of ['key', 'click']) { await t.wait(250); surplus[how](); t.eq(have(), none, 'Miso, ' + how + ': nothing either'); }
        await ready(t); surplus.click(); t.eq([S.coins, S.shopHeart].join(), '880,true', 'and hers sells too'); ui.closeShop();
      } finally { Object.assign(S, was); }
    })],

    ['the Bright Wick (S-092): the Lantern\'s light reaches 9 m instead of 6, measured, and a Dimling 8.5 m off can be hit by it', async (t) => visit(t, async (W, him, S) => {
      const { game, D } = t, p = t.pl.pos; let e = null;
      try {
        S.items.lantern = 1; S.abilities.lantern = true; S.flags.equip = 1; delete S.items.bright_wick;
        D.light.clear(); D.freezeAI(true); D.setTime(23); put(t, 60, 40, 60, 30); t.clearEnemies(); t.frames(40);
        t.ok(game.lantern.on, 'at night it is up by itself');
        const far = () => { const l = game.sky.lampLights.filter((q) => q.intensity > 0 && Math.hypot(q.position.x - p.x, q.position.z - p.z) < 0.7); return l.length === 1 ? l[0].distance : null; };
        e = D.actors.spawn('dimling', p.x, p.z - 8.5, { face: true }); t.frames(5);
        const hit = () => e.archetype?.hittable?.(e) ?? game.litAt(e.pos.x, e.pos.z), at = (d) => game.litAt(p.x + d, p.z);
        t.near(Math.hypot(e.pos.x - p.x, e.pos.z - p.z), 8.5, 0.35, 'the Dimling, 8.5 m off');
        t.eq([far(), at(5.9), at(6.1), hit()].join(), '6,true,false,false', 'without it: 6 m, and the Dimling is out of its light');
        S.items.bright_wick = 1; t.frames(4);
        t.eq([far(), at(8.9), at(9.1), hit()].join(), '9,true,false,true', 'with it: 9 m, and it can be hit');
        // drawn, too: the ground 7.5 m off is brighter
        const luma = (o) => { D.setView('fp', { instant: true }); D.aimAt(o.x, W.ground(o.x, o.z), o.z); t.frames(6, { draw: true }); const G = game.renderer.getContext(), c = game.renderer.domElement, px = new Uint8Array(40 * 40 * 4); game.renderer.setRenderTarget(null); G.readPixels((G.drawingBufferWidth >> 1) - 20, (G.drawingBufferHeight >> 1) - 20, 40, 40, G.RGBA, G.UNSIGNED_BYTE, px); let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] * 0.21 + px[i + 1] * 0.72 + px[i + 2] * 0.07; return c ? s / 1600 : 0; };
        const o = { x: p.x + 7.2, z: p.z }; delete S.items.bright_wick; const dark = luma(o); S.items.bright_wick = 1; const lit = luma(o); t.note('luma at 7.2 m', { dark, lit }); if (dark + lit > 0) t.ok(lit > dark * 1.02, 'the ground 7.2 m off is lighter with it', { dark, lit });
      } finally { if (e) t.clearEnemies(); D.freezeAI(false); D.light.clear(); }
    })],

    ['the pier with the boat at its end (S-092): past Kinako on foot in both cameras, never aboard and never off the planks, the third-person camera never in her hull, drawn out as far as it goes too; from six places round her at most 200 draw calls in the main pass and 300 in all', async (t) => visit(t, async (W, him) => {
      const { game, D } = t, A = W.bazaar, c = Math.cos(A.rot), s = Math.sin(A.rot), hull = (q) => { const dx = q.x - A.x, dz = q.z - A.z, u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < 5.6 && Math.abs(v) < 2.45 && q.y < 3.3; }, p = t.pl.pos;
      for (const mode of ['fp', 'tp']) {
        D.setView(mode, { instant: true });
        const N = him(), dx = 0.4472, dz = 0.8944, off = 0.95;   // along the pier, by its west rail
        put(t, 12 + dx * 6 - dz * off + 0.0, 96 + dz * 6 + dx * off, 12 + dx * 16 - dz * off, 96 + dz * 16 + dx * off); t.move(0, 1); let near = 9, bad = 0;
        for (let i = 0; i < 190; i++) { t.frames(1); near = Math.min(near, len(p, N.pos)); if (hull(game.camera.position)) bad++; } t.move(0, 0);
        t.ok((p.x - 12) * dx + (p.z - 96) * dz > 16.6, mode + ': past him to the end of the pier', p.toArray()); t.ok(near >= N.berth + t.pl.r - 0.03 && near < 2.2, mode + ': by him, not through him', near);
        for (const a of [0, 0.7, -0.7]) { D.look(Math.atan2(dx, dz) + a, 0); t.move(0, 1); for (let i = 0; i < 40; i++) { if (i === 10) t.press('jump'); t.frames(1); if (hull(game.camera.position)) bad++; } t.move(0, 0); t.frames(30); }
        t.ok(p.y > 1.55 && W.bridgeAt(p.x, p.z) !== null, mode + ': still on the planks, whatever he tries', p.toArray());
        for (let a = 0; a < 6.3; a += 0.35) { D.look(a, -0.1); t.frames(8); if (hull(game.camera.position)) bad++; }
        t.eq(bad, 0, mode + ': the camera is never inside the boat');
      }
      // from the pier's end with the boom at its longest: with her solid never in her, and without it these same views are
      const tp = game.view.tp, boom = tp.boom, solid = game.bazaar.solid[0], inside = (on) => {
        let n = 0; solid.active = on;
        for (const o of [-1, 0, 1]) for (const yaw of [2.45, 2.8, 3.15, 3.5]) for (const pitch of [-0.1, 0.2, 0.5]) { D.teleport(12 + 0.4472 * 17.5 + 0.8944 * o, 96 + 0.8944 * 17.5 - 0.4472 * o, yaw, pitch); D.look(yaw, pitch); t.frames(14); if (hull(game.camera.position)) n++; }
        return n;
      };
      try { D.setView('tp', { instant: true }); game.view.zoom(4000); t.ok(tp.boom > boom, 'the boom drawn out', [tp.boom, boom]); t.eq(inside(true), 0, 'drawn out: never inside the boat'); const n = inside(false); t.ok(n >= 12, 'it is her solid that keeps it out', n); }
      finally { solid.active = true; tp.boom = boom; }
      const R = REALMS.duskwick, views = R.views, f = (x, z) => ({ x, z, yaw: Math.atan2(24 - x, 114 - z), pitch: 0 });
      try {
        R.views = [f(-8, 132), f(-8, 105), f(4, 92), f(14.5, 101), f(-30, 90), f(44, 89)];
        const out = await D.perf.views('duskwick'); t.note('rows', out.map((r) => [r.view, r.cam, r.mainCalls, r.totalCalls, r.totalTris].join(' ')));
        for (const r of out) t.ok(r.mainCalls <= 200 && r.totalCalls <= 300 && r.totalTris <= 1.3e6, `view ${r.view}, ${r.cam}: ${r.mainCalls} and ${r.totalCalls} calls`, r);
      } finally { R.views = views; }
      t.ok(D.bazaar().draws <= 10, 'the boat is few draw calls', D.bazaar().draws);
      const L = NPC_LOOKS.kinako; t.eq(L.acc.includes('captainCap'), true, 'and he has his cap on');
    })],

    ['a GLB for the boat (S-092): it takes the place of the hull and the stall, its keel 0.6 m under the water, rides as she does and is inked near by only; the board, the bell and the flags stay the game\'s', async (t) => visit(t, async (W) => {
      const { game, THREE } = t, B = game.bazaar, A = W.bazaar, ours = () => [B.board, B.bell, B.cloth].map((o) => { let n = 0; B.boat.traverse((q) => { if (q === o || q.material === o) n++; }); return n; }).join(), was = B.boat.children.length, own = B.boat.children[0].children[0].geometry;
      const heights = () => { const lo = new Set(), b = new THREE.Box3(); for (let i = 0; i < 230; i++) { t.frames(1); if (i % 10 === 0) { B.boat.updateMatrixWorld(true); b.setFromObject(B.boat.children[0]); lo.add([b.min.y, b.max.y]); } } return [...lo].reduce((s, v) => [s[0] + v[0] / lo.size, s[1] + v[1] / lo.size], [0, 0]); };
      try {
        await filled(t, { prop_duskwick_bazaar_boat: [7, { hull: [[1.7, 1, 0.7, 0, 0.5, 0]] }] }, async () => {
          B.onWorld(W); put(t, 16, 104, 24, 114); t.frames(4); t.ok(B.docked && B.group.visible, 'she is in');
          const lines = []; B.boat.children[0].traverse((o) => { if (o.material === sharedOutline('prop')) lines.push(o); });
          t.eq([lines.length, lines.every((o) => o.visible), B.boat.children.length, ours()].join(), [1, true, was, '1,1,1'].join(), 'the model in place of ours, inked; the board, the bell and the flags as they were');
          const [lo, hi] = heights(); t.near(lo, -0.6, 0.12, 'its keel under the water'); t.near(hi, 6.4, 0.12, 'as tall as the slot has it');
          put(t, A.x - 70, A.z - 30, A.x, A.z); t.frames(4); t.eq(lines.some((o) => o.visible), false, 'no ink from far off');
        });
      } finally { B.onWorld(W); t.frames(4); }
      t.eq([B.boat.children.length, B.boat.children[0].children[0].geometry === own, ours()].join(), [was, true, '1,1,1'].join(), 'and ours is back');
    })],
  ];
}

/** `travel-layout` (heavy: CI runs it on the desktop, on a phone, at 320 × 568 and at 667 × 375): a counter's card at this viewport. Rows with room for their words, and what the seller says and the way out always in sight */
export const counterLayout = [
  ['the counters on this screen (S-092): Kinako\'s and Miso\'s seven rows, before and after a buy: the title, the words said and the way out in the card and on the screen, no row\'s text squeezed, every row to be scrolled to', async (t) => {
    const { game, ui, input } = t, S = game.S, keep = JSON.stringify(S), was = input.lastDevice;
    if (innerWidth <= 600 || innerHeight <= 500) input.setDevice('touch');
    const seen = (what) => {
      const P = ui.shopEl, box = P.getBoundingClientRect(), I = P.querySelector('.items'), rows = [...P.querySelectorAll('.shop-item')], within = (r, o) => r.top >= o.top - 1 && r.bottom <= o.bottom + 1 && r.left >= o.left - 1 && r.right <= o.right + 1;
      t.ok(within(box, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }), what + ': the card on the screen', box.toJSON());
      for (const q of ['h2 > span:last-child', '.wallet', '.msg', '[data-leave]']) { const r = P.querySelector(q).getBoundingClientRect(); t.ok(r.height > 0 && within(r, box), `${what}: ${q} in sight`, [r.top, r.bottom, box.top, box.bottom]); }
      const list = I.getBoundingClientRect(), sel = P.querySelector('.shop-item.sel').getBoundingClientRect(), low = ui.lay === 'desk' ? box : list;
      t.ok(sel.top >= low.top - 1 && sel.bottom <= low.bottom + 1, what + ': the chosen row in sight', [sel.top, sel.bottom, low.top, low.bottom]);
      for (const e of rows) { const d = e.querySelector('.ds').getBoundingClientRect(), r = e.getBoundingClientRect(), pr = e.querySelector('.pr').getBoundingClientRect(); t.ok(d.width >= 100 && d.right <= pr.left && pr.right <= r.right, `${what}: ${e.querySelector('.nm').textContent}: room for its words`, [d.width, d.right, pr.left, pr.right, r.right]); }
    };
    try {
      Object.assign(S.items, { lantern: 1 }); Object.assign(S.bosses, { woods: true, shores: true, peaks: true, 'under_roots:rollo': true }); S.flags.wennaAwake = true; S.plushies = {}; S.potions = 0; S.maxHp = 16; S.shopHeart = false; S.swordLevel = 1;
      for (const k of ['kinako_heart', 'bright_wick']) delete S.items[k];
      for (const [who, n] of [['kinako', 3], ['miso', 3], ['miso', 7]]) {
        if (n === 7) { S.shopHeart = true; S.swordLevel = 2; }
        S.coins = 2000; ui.openShop(S, (it) => game.buy(it, who), () => {}, who); await t.wait(700); t.frames(2);   // (the card has grown to its size)
        t.eq(ui.shopEl.querySelectorAll('.shop-item').length, n, `${who}: ${n} rows`); seen(`${who}, ${n} rows`);
        for (let i = 0; i < n; i++) { t.press('down'); t.frames(2); await t.wait(140); seen(`${who}, ${n} rows, row ${ui.shop.sel} chosen`); t.press('interact'); t.frames(2); await t.wait(140); seen(`${who}, ${n} rows, row ${ui.shop.sel} asked for`); }
        t.ok([...ui.shopEl.querySelectorAll('.shop-item.out')].length >= (who === 'miso' && n === 3 ? 2 : n - 1), who + ': sold out', S.coins);
        ui.closeShop(); await t.wait(300);
      }
    } finally { if (ui.shop) ui.closeShop(); input.setDevice(was); const q = JSON.parse(keep); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, q); game.player.setSword(S.swordLevel); t.frames(4); }
  }],
];
