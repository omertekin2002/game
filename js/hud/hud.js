// Module wp6-hud: wires the event bus to the HUD parts built by ui.js (petals ← EV.HURT, chevrons ← EV.TELEGRAPH,
// hit marker / kill star ← EV.HIT / EV.CLINK / EV.KILL, pickup feed ← EV.COLLECT, hints ← EV.HINT, coach steps ←
// EV.SWING / EV.JUMP / EV.DASH_START), resets per session, the portrait "turn sideways" tip, and G.debug.hud.* helpers
// (state, simulate providers, the overlap audit used by the wp6 suite and the tour scripts).
import { G } from '../core.js';
import { EV } from '../events.js';
import { fmtKeys, deviceKind } from './keys.js';
import { hudMem } from './notify.js';
import { sty } from './feedback.js';

const D2R = Math.PI / 180;

/** visible rect of an element (display / visibility / effective opacity ≥ 0.05 / in the DOM), else null */
function visRect(e) {
  if (!e || !e.isConnected) return null;
  let o = 1;
  for (let n = e; n && n !== document.documentElement; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    o *= +cs.opacity;
  }
  if (o < 0.05) return null;
  const r = e.getBoundingClientRect();
  return r.width >= 1 && r.height >= 1 ? r : null;
}
const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** a CSS color string ('rgb(…)' / 'rgba(…)') → [r, g, b, a], or null */
function rgba(c) {
  const m = /rgba?\(([^)]+)\)/.exec(c || '');
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  return p.length >= 3 ? [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] : null;
}
/** color a over opaque color b → [r, g, b] */
const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
/** WCAG relative luminance of an opaque [r, g, b] */
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast ratio of two opaque colors */
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** the minimum text contrast of a dialogue / page frame (systems.md#dialogue frames, charter: readable at any size) */
export const FRAME_CONTRAST = 4.5;
/** the opaque background behind element e: its own background-color, composited over its ancestors' (white at the root) */
function backdrop(e) {
  const stack = [];
  for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
    const c = rgba(getComputedStyle(n).backgroundColor);
    if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; }
  }
  let bg = [255, 255, 255];
  for (let i = stack.length - 1; i >= 0; i--) bg = over(stack[i], bg);
  return bg;
}
/** the text contrast of every visible .frame-* element (S-038a): its computed color over its background (a painted sheet
 *  names the paper its ink is read on: data-paper, js/hud/letter.js) →
 *  [[name, ratio]], ratio to two decimals */
export function frameContrast() {
  const out = [];
  for (const e of document.querySelectorAll('[class*="frame-"]')) {
    const f = [...e.classList].find((c) => c.startsWith('frame-'));
    if (!f || !visRect(e)) continue;
    const fg = rgba(getComputedStyle(e).color);
    if (!fg) continue;
    const bg = rgba(e.dataset.paper) || backdrop(e);
    out.push([(e.id || e.className.split(' ')[0]) + '.' + f, Math.round(contrast(over(fg, bg), bg) * 100) / 100]);
  }
  return out;
}

/** forbidden overlaps on screen right now: HUD widgets with each other, touch controls with anything, dialogue with
 *  HUD widgets, any card / HUD widget leaving the viewport, and any .frame-* element whose text contrast is under
 *  FRAME_CONTRAST:1 (S-038a: [name, 'contrast', ratio]) → { count, list: [[a, b, px² | ratio]], rects, frames } */
export function audit() {
  const ui = G.ui, q = (s) => [...document.querySelectorAll(s)];
  const named = (list) => list.map(([n, e]) => [n, e, visRect(e)]).filter((x) => x[2]);
  const hud = named([['hearts', ui.hearts], ['counters', ui.counters], ['feed', ui.feedEl], ['compass', ui.compassEl], ['objective', ui.objEl], ['bossbar', ui.bossbar],
    ['banner', ui.banner], ['minimap', ui.mini], ['coach', ui.coachEl], ['keyhints', ui.keyHintsEl], ['toolslot', ui.toolEl], ['sketchcard', ui.sketchCard.el], ['prompt', ui.promptEl], ['bosscard', ui.bosscard], ['dizzy', ui.dizzyEl.querySelector('.dt')], ['crosshair', ui.crossEl.querySelector('.xdot')]]);
  // the petal ring (S-072) stands in the hearts' last row, inside their block: it may cover no heart, nor anything else
  const ring = named([['petalring', ui.petalRing]]), each = named([...ui.hearts.children].map((e) => ['heart', e]));
  const touch = named(q('#touch .tb, #touch .stick').map((e) => ['touch.' + (e.dataset.a || e.className.split(' ').join('.')), e]));
  const dlg = named([['dialogue', ui.dlgEl]]);
  const cards = named([['shop', ui.shopEl], ['pause', ui.pauseEl.querySelector('.card')], ['settings', ui.settingsEl.querySelector('.card')], ['controls', ui.controlsEl.querySelector('.card')],
    ['map', ui.mapEl.querySelector('.card')], ['chart', ui.sailEl.querySelector('.card')], ['bench', ui.benchCard && ui.benchCard.card], ['chatlog', ui.logEl.querySelector('.card')], ['journal', ui.journalEl.querySelector('.card')], ['letter', ui.letterEl.querySelector('.card')], ['board', ui.boardEl.querySelector('.card')], ['ending', ui.endingEl.querySelector('.card')], ['veil', ui.veilEl.querySelector('.chip')], ['title-menu', ui.titleEl.querySelector('.menu')]]);
  const list = [], W = innerWidth, H = innerHeight;
  const pair = (A, B, same) => { for (let i = 0; i < A.length; i++) for (let j = same ? i + 1 : 0; j < B.length; j++) { const a = inter(A[i][2], B[j][2]); if (a > 4) list.push([A[i][0], B[j][0], Math.round(a)]); } };
  pair(hud, hud, true); pair(ring, each); pair(ring, hud.filter((x) => x[0] !== 'hearts')); pair(ring, touch); pair(ring, dlg); pair(touch, touch, true); pair(touch, hud); pair(touch, dlg); pair(touch, cards); pair(dlg, hud);
  for (const [n, , r] of [...hud, ...ring, ...cards, ...dlg, ...touch]) if (r.left < -2 || r.top < -2 || r.right > W + 2 || r.bottom > H + 2) list.push([n, 'viewport', Math.round(Math.max(-r.left, -r.top, r.right - W, r.bottom - H))]);
  const frames = frameContrast();
  for (const [n, k] of frames) if (k < FRAME_CONTRAST) list.push([n, 'contrast', k]);
  const rects = {};
  for (const [n, , r] of [...hud, ...ring, ...touch, ...dlg, ...cards]) rects[n] = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
  return { count: list.length, list, rects, frames, size: [W, H] };
}

export default {
  name: 'wp6-hud',
  attach(game) {
    this.game = game;
    const ui = game.ui, E = game.events, on = (t, f) => E.on(t, (p) => { try { f(p || {}); } catch (e) { ui.err(e); } });
    // a wind-up or a hurt: the region card (upper centre, where flyers rise) gives the screen to the fight
    on(EV.HURT, (p) => { ui.fx.hurt(p); ui.notices.hideBanner(); });
    on(EV.TELEGRAPH, (p) => { ui.fx.telegraph(p); ui.notices.hideBanner(); });
    on(EV.HIT, (p) => ui.fx.hit(p, 'hit'));
    on(EV.CLINK, (p) => ui.fx.hit(p, 'clink'));
    on(EV.KILL, (p) => ui.fx.hit(p, 'kill'));
    on(EV.COLLECT, (p) => ui.collected(p));
    on(EV.HINT, (p) => ui.hint(p.id, p.text, p.life));
    on(EV.SWING, () => ui.coach.action('swing'));
    on(EV.JUMP, () => ui.coach.action('jump'));
    on(EV.DASH_START, () => ui.coach.action('dash'));
    on(EV.DOWN, () => ui.notices.hideBanner());       // "Pip got dizzy!" owns the upper screen
    for (const t of [EV.REGION, EV.BOSS_DEFEATED, EV.FIGHT_END, EV.BOSS_FIGHT, EV.SAVE]) on(t, () => { ui.markersDirty = true; });
    // rebound keys or buttons (Settings → Controls → Keys / Buttons): text formatted once per device shows the new caps
    on(EV.SETTINGS, (p) => {
      if (p.key !== 'keys' && p.key !== 'pad') return;
      ui.promptKey = ''; ui.keyHints.dev = ''; ui.coach.shownKey = null;
      if (ui.dlg) ui.dlg.dev = '';
      if (ui.shop) ui.renderShop();
    });
    on(EV.DEVICE, () => {
      if (ui.shop) ui.renderShop();
      ui.promptKey = '';
      // (the "Controller ready" line waits for play: frameInput below)
    });
    this.ui = ui;
    game.registerDebug('hud', {
      /** HUD snapshot for tests */
      state: () => {
        const f = ui.frameMs.slice().sort((a, b) => a - b), p = (k) => (f.length ? +f[Math.min(f.length - 1, Math.floor(k * f.length))].toFixed(4) : 0);
        return { lay: ui.lay, u: +ui.u.toFixed(3), cross: ui.crossEl.dataset.st || 'idle', crossOn: ui.crossOn, prompt: ui.promptHidden ? null : ui.promptEl.textContent,
          petals: ui.fx.petals.filter((s) => s.on).length, chevrons: ui.fx.chevs.filter((s) => s.on).length, lookUp: !!ui.fx.upOn, pips: ui.fx.pips.filter((s) => s.on).length,
          reticle: !!ui.fx.retOn, speed: ui.fx.speedO || 0, feed: ui.feed.lines.filter((l) => !l.out).map((l) => l.e.textContent), objective: ui.objShown || '',
          coach: ui.coach.step, coachText: ui.coach.shownKey ? ui.coach.ct.textContent : '', hints: ui.coach.hints.length, banner: ui.banner.classList.contains('show'),
          bossCard: ui.bosscard.classList.contains('show'), bossBar: !ui.bossbar.classList.contains('hidden'), menu: ui.menu, cpu: { p50: p(0.5), p95: p(0.95), n: f.length },
          compassDraws: ui.compass.draws, miniDraws: ui.minimap.draws, markers: ui.markers.map((m) => m.id), writes: ui.fx.writes, chatLog: ui.chatLog.length, veil: !!ui.veilOn };
      },
      audit,
      /** simulate providers: a hurt from relDeg (+ = left), a telegraph at relDeg / dist, a lock target */
      petal: (relDeg = 90, dist = 3) => { const pl = G.player, a = G.view.yaw + relDeg * D2R; G.events.emit(EV.HURT, { dmg: 1, fromX: pl.pos.x + Math.sin(a) * dist, fromY: pl.pos.y, fromZ: pl.pos.z + Math.cos(a) * dist, knock: 0, source: 'enemy', hurtDir: { x: Math.sin(a), z: Math.cos(a) }, rel: relDeg * D2R }); },
      telegraph: (relDeg = 120, dist = 6, t = 1, y = null) => { const pl = G.player, a = G.view.yaw + relDeg * D2R; G.events.emit(EV.TELEGRAPH, { kind: 'lunge', x: pl.pos.x + Math.sin(a) * dist, y: y ?? pl.pos.y + 0.5, z: pl.pos.z + Math.cos(a) * dist, t, source: null }); },
      hint: (id, text) => G.events.emit(EV.HINT, { id, text }),
      fmt: (text, device) => fmtKeys(text, { device }),
      coach: (step) => { if (step == null) return ui.coach.step; ui.coach.start(() => ui.onControlsClosed && ui.onControlsClosed()); ui.coach.step = step; return step; },
      layout: () => { ui.layout(); return ui.lay; },
    });
  },
  onSession(isNew) {
    const ui = this.ui;
    ui.fx.reset(); ui.notices.reset(); ui.feed.clear(); ui.markersDirty = true;
    ui.coach.stop();
    if (isNew) ui.chatLog.length = 0;     // Continue keeps the chat log of this page visit
    ui.keyHints.session();
    // portrait phones start in third person: a one-time tip about the comfier sideways first-person view
    if (ui.lay === 'port' && deviceKind() === 'touch' && !hudMem.get().sideways) {
      hudMem.set({ sideways: true });
      clearTimeout(this.sideT);     // (kept, so the title and the wp6 suite can drop a tip that has not queued yet)
      this.sideT = setTimeout(() => ui.hint('sideways', 'Turn your phone sideways for the comfiest first-person view', 6), 2500);
    }
  },
  onTitle() {
    const ui = this.ui;
    ui.coach.stop(); ui.fx.reset(); ui.notices.reset(); ui.feed.clear(); clearTimeout(this.sideT);
    // play-only overlays off (the HUD frame does not run on the title)
    ui.setVignette(0); ui.setFlash(0); ui.lowOn = ui.critOn = false; ui.vignette.classList.remove('low'); ui.syncBeat(false);
    if (G.renderer) G.renderer.domElement.classList.remove('crit');
    sty(ui.fx.speed, 'opacity', '0'); ui.fx.speed.classList.remove('on'); ui.fx.speedO = 0;   // (through sty: its write cache stays true)
  },
  onResize() { this.ui.layout(); },
  /** the first controller use: a system line (art §12.2 system chip), so the new glyphs make sense. It waits for the
   *  first moment Pip is free and the HUD is up (not the title, the wake-up fade, the intro talk, a cutscene or a menu):
   *  a pad player usually picks the pad up on the title, where EV.DEVICE fires once, while there is no feed to show it */
  frameInput(input) {
    if (this.padNoted || !input || input.lastDevice !== 'pad') return;
    const g = this.game, ui = this.ui;
    if (!g.playing || ui.hud.classList.contains('off')) return;
    this.padNoted = true;
    ui.feed.push('Controller ready ✿', { kind: 'note', key: 'pad' });
  },
};
