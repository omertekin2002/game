// HTML/CSS overlay UI (WP6): play HUD (hearts / gems / potions, pickup feed, compass + objective + seed tray, boss bar,
// region card, heading-up minimap, crosshair + prompt pill, damage petals, threat chevrons, hit markers, lock reticle,
// enemy pips, speed lines, low-HP beat, coach marks + hints), dialogue, shop, pause / settings / controls / map /
// Hoot's Field Notes (S-037a, hud/journal.js) / ending cards, title + loading screens, the "Click to play" veil. Parts
// live in js/hud/*.js; the wp6-hud module (js/hud/hud.js) wires the events. Every player-facing string goes through
// fmtKeys (key tokens, contract C7).
// Layout: one scale unit --u (desktop) or the phone layouts (#ui.lay-land / .lay-port), set by layout().
import * as THREE from 'three';
import { G, sfx, spriteUrl, isMuted, toggleMute } from './core.js';
import { FACES, isFace, faceHtml } from './hud/portraits.js';
import { SEED_ORDER, SEEDS, CFG } from './data.js';
import { SHOPS, check as checkBuy } from './shops.js';
import { PETALS_PER_HEART, petalsHeld } from './content/collect.js';
import { clamp } from './util.js';
import { project, refreshViewport } from './hud/projector.js';
import { settings } from './settings.js';
import { Assets } from './assets.js';
import { hud as TH } from './tune.js';
import { fmtKeys, keyParts, deviceKind, esc } from './hud/keys.js';
import { iconAgain, iconReady, iconHtml, iconUrl, leafHtml, preloadIcons, splitKey, CELL_GLYPH } from './hud/icons.js';
import { Feedback, sty } from './hud/feedback.js';
import { uiSfx } from './hud/sound.js';
import { Feed, Notices, Coach, KeyHints, hudMem } from './hud/notify.js';
import { Compass, Minimap, MapCard, STAIRS, landMapKey, navMarkers, objective, placeWaypoint, markerStore } from './hud/nav.js';
import { MAP_DOOR, MAP_ROOM } from './dungeon-puzzle.js';
import { MenuList, SettingsCard, ControlsCard, Nav } from './hud/menus.js';
import { trackerHtml } from './hud/tracker.js';
import { ChartCard } from './hud/chart-card.js';
import { chartHere, chartKnown, sailable, setLandProgress, darkBeacons } from './chart.js';
import { completionV2 } from './completion.js';
import { benchLabel, foundBenches, travelBlock } from './travel.js';
import { REALMS } from './realms/index.js';
import { STATS } from './realms/stats.js';
import { Journal } from './hud/journal.js';
import './hud/journal-items.js';   // registers the journal's Items tab (S-037b)
import './hud/journal-best.js';    // registers the journal's Bestiary tab (S-046)
import './hud/journal-lore.js';    // registers the journal's Lore tab (S-038a)
import './hud/journal-completion.js';   // registers the journal's Completion tab (S-074)
import { BoardCard, SketchCard } from './hud/sketches.js';
import { LetterCard } from './hud/letter.js';
import { equipped, item as itemDef, itemText } from './items.js';
import { t as text } from './text/index.js';
import { ACT_CARDS } from './content/cards.js';

const $ = (sel, root = document) => root.querySelector(sel);
function el(tag, cls, html, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
// a sprite that 404s or fails to decode hides instead of showing a broken-image icon (every asset may be missing)
const img = (key, cls = '') => { const u = spriteUrl(key); return u ? `<img class="${cls}" src="${u}" alt="" draggable="false" onerror="this.style.visibility='hidden'">` : ''; };
// HUD heart: the sprites over a drawn heart that shows instead when a heart sprite is absent or fails to load
const HEART_PATH = 'M16 27.5C5 19.5 1 14 1 8.8 1 4.6 4.3 1.5 8.4 1.5c3.2 0 6 1.8 7.6 4.5 1.6-2.7 4.4-4.5 7.6-4.5 4.1 0 7.4 3.1 7.4 7.3 0 5.2-4 10.7-15 18.7z';
const heartSvg = (c) => `<svg class="hg ${c}" viewBox="0 0 32 29" aria-hidden="true"><path d="${HEART_PATH}"/></svg>`;
const heartImg = (key, cls) => { const u = spriteUrl(key); return u ? `<img class="${cls}" src="${u}" alt="" draggable="false" onerror="this.parentNode.classList.add('nosprite')">` : ''; };
const heartSprites = () => !!(spriteUrl('heart') && spriteUrl('heart_empty')) && !(G.assets && (G.assets.failed.has('sprites.heart') || G.assets.failed.has('sprites.heart_empty')));
// gem / potion counters: sprite with a drawn fallback
const gemFb = '<svg class="cfb" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 9 12 22 3 9Z" fill="#7fe3d6" stroke="#4a2c1a" stroke-width="2" stroke-linejoin="round"/></svg>';
const potFb = '<svg class="cfb" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v4l4 5v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-7l4-5Z" fill="#ff9fb6" stroke="#4a2c1a" stroke-width="2" stroke-linejoin="round"/></svg>';
const cimg = (key, fb) => { const u = spriteUrl(key); return u ? `<span class="ci">${fb}<img src="${u}" alt="" draggable="false" onerror="this.remove()"></span>` : `<span class="ci">${fb}</span>`; };
const NAME_COL = { npc_turtle: '#7a9a4a', npc_frog: '#d84a3a', npc_cat: '#f59a50', npc_bunny: '#f08aa0', npc_owl: '#8a5a7a', npc_mole: '#8a5a3a', ...Object.fromEntries(Object.entries(FACES).map(([k, f]) => [k, f[0]])) };
/** the counter sells only once it has been left alone this long (ms, UI.hurried) */
const SHOP_QUIET = 600;
/** a shop row's picture without the art (S-092; a plushie's is a ♡, an atlas cell has its own) */
const SHOP_GLYPH = { potion: '◉', heart_container: '♥', sword_shiny: '⚔' };
const TIPS = ['Look at something and press {interact} to talk or read.', 'Your compass knows where the next guardian is.', 'Hop over shockwave rings!',
  'Pip\'s shadow has fox ears. Look down on a sunny day.', 'Keep swinging: the third hit of a combo is a big chop.', 'Lost? Open the map with {map} and drop a marker.'];
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _p = new THREE.Vector3(), _scr = {};
/** the title sparkle's drift (the CSS @keyframes sparkle, as a Web Animation on pooled nodes) */
const SPARKLE = [{ offset: 0, opacity: 0, transform: 'translateY(0) scale(0.4) rotate(0deg)' }, { offset: 0.2, opacity: 1 }, { offset: 1, opacity: 0, transform: 'translateY(-120px) scale(1.1) rotate(180deg)' }];
/** the low-HP heart beat over one period: scale 1 + 0.16·max(0, sin 2πp)² (the vignette's pulse), sampled every 1/16 */
const BEAT = (() => { const k = []; for (let i = 0; i <= 16; i++) { const p = i / 16, s = Math.max(0, Math.sin(p * Math.PI * 2)); k.push({ offset: p, transform: 'scale(' + (1 + 0.16 * s * s).toFixed(4) + ')' }); } return k; })();
/** dialogue text cells: graphemes when the engine can split them (an emoji or an accent stays whole), else code points */
const graphemes = (() => { try { const g = new Intl.Segmenter(undefined, { granularity: 'grapheme' }); return (s) => Array.from(g.segment(s), (x) => x.segment); } catch (e) { return (s) => Array.from(s); } })();
/** this frame's dt (the clock's clamped, snapped frame time; 1/60 before the clock exists) */
const frameDt = () => { const c = G.clock; return c && c.dt > 0 ? Math.min(c.dt, 0.1) : 1 / 60; };
const reduceQ = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
/** hearts to a row (S-072: 14 hearts are two of them), and on a window too narrow for that */
export const HEART_COLS = 7, HEART_COLS_NARROW = 4;
/** where the petal ring stands among n hearts in rows of c: right of the last one → [column, row], from 0 */
export const ringAt = (n, c) => [((n - 1) % c) + 1, Math.floor((n - 1) / c)];
/** the top-row fit (pure, so tests can try any viewport): hearts columns, compass size, boss bar width (0 = CSS).
 *  lay, w (CSS px), u (scale unit), n (heart containers), mini (minimap shown), hs (HUD size), cnt (the gem + potion
 *  counters' width in px; they sit just under one row of hearts, level with the compass's lower edge), ring (the petal ring
 *  is shown: one more place right of the last heart), left (px from the left edge to the hearts, on a sideways phone), right (px
 *  from the right edge that a sideways phone's top row of touch buttons takes, 0 without them)
 *  → { cols, cw, ch, bw, ow }, ow: the widest objective line on a sideways phone (level with the counters and the lower row of touch
 *  buttons, one place shorter than the top one; 0 = CSS) */
export function topFit(lay, w, u, n, mini, hs = 1, cnt = 160 * u, ring = false, left = 24 * u, right = 0) {
  // a portrait phone's compass is a row of its own, under two rows of hearts
  if (lay === 'port') return { cols: HEART_COLS, cw: Math.min(w - 28, 420), ch: 28 * hs, bw: 0, ow: 0 };
  const land = lay === 'land', hw = land ? 20 : 39 * u, gap = land ? 10 : 12;   // (styles.css --hw + --hg)
  const full = land ? 360 * hs : TH.compassW * u, minimap = mini && !land ? (24 + TH.miniSize) * u : 0, min = land ? 160 : 200 * u;
  const heartsW = (c) => Math.max(Math.min(n, c), ring ? ringAt(n, c)[0] + 1 : 0) * hw;
  // the widest centred compass that fits: beside one row of hearts and the counters under it (two rows of hearts push
  // the counters below the compass), and the minimap
  const room = (c) => (w / 2 - Math.max(left + Math.max(heartsW(c), n > c ? 0 : cnt), land ? right : minimap) - gap) * 2;
  if (land) {
    // the boss bar is level with the counters here too, whatever the hearts do, and with the lower edge of the touch buttons
    const low = left + Math.max(heartsW(HEART_COLS), cnt), bar = (w / 2 - Math.max(low, right) - gap) * 2, line = (w / 2 - Math.max(low, right - 46) - gap) * 2;
    return { cols: HEART_COLS, cw: Math.max(min, Math.min(full, room(HEART_COLS))), ch: 28 * hs, bw: Math.max(min, Math.min(360, bar)), ow: Math.max(min, line) };
  }
  const cols = room(HEART_COLS) >= full ? HEART_COLS : HEART_COLS_NARROW;
  const cw = Math.max(200 * u, Math.min(full, room(cols)));
  // the boss bar sits a row lower: beside the counters and a second row of hearts
  const bw = Math.max(200 * u, Math.min(640 * u, w - 32, (w / 2 - left - Math.max(heartsW(cols), cnt) - gap) * 2));
  return { cols, cw, ch: TH.compassH * u, bw, ow: 0 };
}

export class UI {
  constructor(root) {
    this.root = root;
    this.floaters = [];
    this.dlg = null;
    this.shop = null;
    this.menu = null; // 'pause' | 'settings' | 'controls' | 'map' | 'log' | 'journal' | 'chart' | 'letter' | 'board' | 'bench' | 'ending' | null
    this.shown = { hp: -1, maxHp: -1, petals: -1, coins: -1, potions: -1, seeds: -1, tool: -1 };
    this.vw = window.innerWidth; this.vh = window.innerHeight;
    this.frameMs = []; this.markers = [];
    this.build();
    this.layout();
    // the counters are measured only when the fit's inputs change (fitTop): once more when the HUD font has arrived
    try { if (document.fonts) document.fonts.ready.then(() => { if (this.fit) this.fitTop(true); }); } catch (e) { /* ignore */ }
    window.addEventListener('resize', () => this.layout());
    settings.on('*', (v, k) => this.onSetting(k, v));
    this.applySettings();
  }
  build() {
    const R = this.root;
    // ---- play HUD (#hud: everything here hides with showHud(false) / G.debug.hud(false))
    this.hud = el('div', 'off', null, R); this.hud.id = 'hud';
    const tl = el('div', 'col', null, this.hud); tl.id = 'tl';
    this.hearts = el('div', '', null, tl); this.hearts.id = 'hearts';
    // the petals held toward the next heart (S-072): a six-petal flower right of the last heart, hidden with none
    this.petalRing = el('div', 'hidden', '<div></div>'.repeat(PETALS_PER_HEART), tl); this.petalRing.id = 'petalring';
    this.counters = el('div', '', `<div class="counter gems">${cimg('coin', gemFb)}<b>0</b></div><div class="counter pots">${cimg('potion', potFb)}<b>0/${CFG.potionMax}</b></div>`, tl); this.counters.id = 'counters';
    this.feedEl = el('div', '', null, tl); this.feedEl.id = 'feed';
    this.feed = new Feed(this.feedEl);
    const tc = el('div', 'col', null, this.hud); tc.id = 'tc';
    this.compassEl = el('div', '', null, tc); this.compassEl.id = 'compass';
    this.compass = new Compass(this.compassEl);
    this.objEl = el('div', '', `<div id="seeds">${SEED_ORDER.map((k) => `<div class="seed-slot" data-k="${k}">${img(SEEDS[k].key)}<i class="sfb"></i></div>`).join('')}</div><div class="obj"></div>`, tc); this.objEl.id = 'objline';
    this.seedsEl = $('#seeds', this.objEl); this.objText = $('.obj', this.objEl);
    this.bossbar = el('div', 'hidden', '<div class="bn"></div><div class="track"><div class="lag"></div><div class="fill"></div></div><div class="now">Now!</div>', tc); this.bossbar.id = 'bossbar';
    this.banner = el('div', 'panel', '<div class="vista none"></div><div class="btx"><div class="t"></div><div class="s"></div></div>', tc); this.banner.id = 'banner';
    this.mini = el('div', '', null, this.hud); this.mini.id = 'minimap';
    this.minimap = new Minimap(this.mini);
    this.coachEl = el('div', '', null, this.hud); this.coachEl.id = 'coach';
    this.keyHintsEl = el('div', '', null, this.hud); this.keyHintsEl.id = 'keyhints';
    // the equipped-tool slot (S-035b): bottom right above the key hints; hidden with no tool owned (updateHud)
    this.toolEl = el('div', 'hidden', null, this.hud); this.toolEl.id = 'toolslot';
    // a view being sketched (S-076, js/vistas-mod.js): a paper card in the lower right
    this.sketchCard = new SketchCard(el('div', '', null, this.hud), R); this.sketchCard.el.id = 'sketchcard';
    // ---- world-anchored + overlays (DOM order = stacking, ARCHITECTURE §6)
    this.promptEl = el('div', 'prompt hidden', '<span class="pk"></span><span class="pv"></span><span class="pn"></span>', R);
    this.promptEl.id = 'prompt';
    this.floatRoot = el('div', '', null, R);
    this.toastEl = this.feedEl;    // toasts are feed lines now (G.debug.hud hides it with the HUD)
    this.bosscard = el('div', '', '<div class="badge"></div><div class="bw"><div class="bt"></div><div class="bs"></div></div>', R); this.bosscard.id = 'bosscard';
    this.vignette = el('div', '', null, R); this.vignette.id = 'vignette';
    this.wennaGlow = el('div', '', null, R); this.wennaGlow.id = 'wenna-glow';   // lit while Wenna speaks (S-065, js/wenna-mod.js)
    this.dizzyEl = el('div', '', '<div class="stars"><i>✦</i><i>✦</i><i>✦</i><i>✦</i><i>✦</i></div><div class="dt">Pip got dizzy!</div>', R); this.dizzyEl.id = 'dizzy';
    this.flashEl = el('div', '', null, R); this.flashEl.id = 'flash';
    // dialogue
    this.dlgEl = el('div', 'panel interactive', '<div class="portrait"></div><div class="body"><div class="name"></div><div class="text"></div><div class="arrow"></div></div>', R); this.dlgEl.id = 'dialogue';
    this.dlgEl.addEventListener('pointerdown', (e) => { e.preventDefault(); this.dlgClick = true; });
    this.dlgEl.addEventListener('contextmenu', (e) => e.preventDefault());   // (a finger held on the portrait skips a scene: no picture menu, S-066)
    this.dlgText = $('.text', this.dlgEl);
    // shop: a full-screen backdrop (no click reaches the world) holding the panel
    this.shopWrap = el('div', 'overlay hidden', '<div class="panel" id="shop"></div>', R); this.shopWrap.id = 'shopwrap';
    this.shopEl = $('#shop', this.shopWrap);
    this.shopWrap.addEventListener('pointerdown', () => { if (this.shop) this.hurried(); });   // (beside a row, or its click still to come, it counts too)
    // overlay cards
    this.pauseEl = this.overlay('pause', `<div class="card panel"><h2>Paused</h2><div class="pseeds"></div><div class="track ptrack" aria-label="Completion"></div><div class="small sub"></div><div class="menu">
      <button class="btn" data-i="0">Resume</button><button class="btn" data-i="1">Settings</button><button class="btn" data-i="2">Controls</button>
      <button class="btn" data-i="3">Map</button><button class="btn" data-i="4">${esc(text('ui.pause.journal'))}</button><button class="btn" data-i="5">Chat log</button>
      <button class="btn" data-i="6">Save &amp; Quit</button></div></div>`);
    this.settingsEl = this.overlay('settings', `<div class="card panel wide"><div class="chead">${iconHtml('act_settings', '', 'hico')}<h2>Settings</h2></div><div class="tabs"></div>
      <div class="sbody"></div><div class="scue"><button class="smore" tabindex="-1" aria-label="More settings below">more ▾</button></div>
      <div class="cfoot"><span class="small fkeys"></span><button class="btn sm" data-reset>Reset tab</button><button class="btn sm" data-back>Back</button></div></div>`);
    this.controlsEl = this.overlay('controls', `<div class="card panel wide"><div class="chead">${iconHtml('pic_keycap', '', 'hico')}<h2>Controls</h2></div><div class="tabs"></div>
      <div class="controls-grid"></div><div class="small goal">Find the three Starseeds and bring them home to the altar under the Great Tree.</div>
      <div class="cfoot"><span class="small fkeys"></span><button class="btn sm sel" data-close>Back</button></div></div>`);
    // chat log: the last 20 lines anyone said (art §12.3 backlog), from the pause menu
    this.logEl = this.overlay('chatlog', `<div class="card panel wide"><div class="chead">${iconHtml('icon_talk', '', 'hico')}<h2>Chat log</h2></div>
      <div class="lbody"></div><div class="cfoot"><span class="small fkeys"></span><button class="btn sm sel" data-close>Back</button></div></div>`);
    this.chatLog = [];
    // the map card: the title, a strip of tabs (S-037a "Map · Field Notes"; S-080 "World · This land · Field Notes" once there is a
    // chart, openMap), and under it This land's map or the World's chart. {tabPrev} / {tabNext}, Q / E, a click or a tap switch;
    // Field Notes leaves for the journal
    this.mapEl = this.overlay('mapview', `<div class="card panel paper"><div class="mhead"><h2>Starseed Isle</h2><div class="mtabs"></div><button class="btn sm x" data-close aria-label="Close">✕</button></div>
      <div class="mframe"><canvas></canvas><div class="mbar hidden"><b></b><button class="btn sm" data-travel></button><small></small></div></div>
      <div class="cframe"><canvas class="cchart"></canvas></div><div class="ccap"></div>
      <div class="legend"></div><div class="track mtrack" aria-label="Completion"></div><div class="small mhint"></div></div>`);
    // the sea chart at a jetty (S-068b, `Sail · the Dandelion`): js/hud/chart-card.js's view, and a line that says where the chosen land is and why nobody sails there;
    // of an open one picked, the question whether to sail stands in that line's place (S-081: sailAsk)
    this.sailEl = this.overlay('sailview', `<div class="card panel paper"><div class="mhead"><h2></h2><button class="btn sm x" data-close aria-label="Close">✕</button></div>
      <div class="cframe"><canvas class="cchart"></canvas></div><div class="ccap" role="status"></div><div class="sask hidden" role="alertdialog"><b></b><button class="btn sm"></button><button class="btn sm"></button></div><div class="small mhint"></div></div>`);
    // Hoot's Field Notes (S-037a): two pages, the list and the detail with Hoot's margin note (js/hud/journal.js)
    const more = (c) => `<button class="jmore" data-for="${c}" tabindex="-1" aria-label="${esc(text('ui.journal.more.' + c))}">${esc(text('ui.journal.more'))}</button>`;
    this.journalEl = this.overlay('journal', `<div class="card panel journal"><div class="jhead"><h2></h2><div class="jtabs" role="tablist"></div></div>
      <div class="jbody"><div class="jlist"></div><div class="jdetail"><div class="jdbody"></div><div class="jmargin"></div></div>${more('jlist')}</div>
      <div class="cfoot"><span class="small fkeys"></span>${more('jdbody')}<button class="btn sm" data-close>Back</button></div></div>`);
    this.boardEl = this.overlay('board', '<div class="card panel bcard"></div>');   // Hoot's Board (S-076, js/hud/sketches.js)
    // a letter or a page of the Lamplighters' Book (S-075a, js/hud/letter.js): one sheet of paper
    this.letterEl = this.overlay('lettercard', `<div class="card lcard"><div class="lview"></div><div class="lfoot"><span class="small fkeys"></span><button class="btn sm" data-close>${esc(text('ui.letter.close'))}</button></div></div>`);
    this.endingEl = this.overlay('ending', `<div class="eart"></div><div class="card panel"><div class="et"></div><div class="es"></div><div class="ex"></div></div>`);
    this.fadeEl = el('div', '', null, R); this.fadeEl.id = 'fade';
    // the realm loading card (S-021: showRealmCard), over the fade: the boot card's backdrop and title font
    this.realmCardEl = el('div', '', `<div class="lback"></div><div class="lbg"></div><div class="lveil"></div><div class="lstack"><div class="lt"></div></div><div class="ltip"></div>`, R);
    this.realmCardEl.id = 'realmcard';
    this.cards = new Map(); this.cardIn = new Set();   // cardArt: file → its promise; the files that are here
    // title + loading
    this.titleEl = el('div', 'gone away', `<div class="bgw"><div class="bg"></div></div><div class="shade"></div>
      <div class="logo"><div class="l1">Starseed <span class="s">Isle</span></div><div class="l2">a cozy little adventure</div></div>
      <div class="menu"><button class="btn" data-a="new">New Adventure</button><button class="btn" data-a="continue">Continue</button><button class="btn" data-a="settings">Settings</button><div class="confirm"></div></div>
      <div class="foot">Mouse + keyboard · gamepad · touch</div>`, R);
    this.titleEl.id = 'title';
    // first-person helpers: crosshair (feedback.js fills it) and the "Click to play" veil (pointer lock missing while wanted)
    this.crossEl = el('div', 'hidden', null, R); this.crossEl.id = 'crosshair';
    this.veilEl = el('div', 'hidden', `<div class="panel chip">${iconHtml('pic_mouse', '', 'vico')}<span class="vt">Click to play</span></div>`, R); this.veilEl.id = 'veil';
    this.veilEl.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onVeilClick && this.onVeilClick(); });
    this.loadingEl = el('div', '', `<div class="lbg"></div><div class="lveil"></div><div class="lstack"><div class="lt">Starseed <span>Isle</span></div>
      <div class="bar"><div class="fill"><i class="sprout"><b></b><b></b></i></div></div><div class="ls">Gathering sparkles...</div><div class="tip"></div></div>`, R);
    this.loadingEl.id = 'loading';
    this.debugEl = el('div', 'hidden', '', R); this.debugEl.id = 'debug';
    // ---- parts
    this.fx = new Feedback(this);
    // r4: the coach pill stacks over the world-anchored HUD Feedback just added (lock reticle, enemy pips, petals): on a
    // phone mid-fight the reticle corners and a heart pip drew over its text
    this.hud.appendChild(this.coachEl);
    this.notices = new Notices(this);
    this.coach = new Coach(this, this.coachEl);
    this.keyHints = new KeyHints(this.keyHintsEl);
    this.settingsCard = new SettingsCard($('.card', this.settingsEl), this);
    this.controlsCard = new ControlsCard($('.card', this.controlsEl), this);
    this.mapCard = new MapCard($('.card', this.mapEl));
    this.mapCard.onChange = (wp) => { uiSfx(wp ? 'waypoint' : 'uiBack'); this.markersDirty = true; };
    this.journal = new Journal($('.card', this.journalEl), this);
    this.board = new BoardCard($('.card', this.boardEl), this);
    this.letter = new LetterCard($('.card', this.letterEl), this);
    // S-080: the found benches on it, and the chart on its World tab
    this.mapCard.onSelect = () => this.mapBar();
    $('[data-travel]', this.mapEl).addEventListener('click', () => this.travelTo(this.mapCard.sel));
    this.mapCard.onTravel = (b) => this.travelTo(b);
    this.chart = new ChartCard($('.cchart', this.mapEl), () => this.chartPick());
    setLandProgress((S, id) => { const g = completionV2(S, STATS, REALMS).groups.find((q) => q.id === id); return g && g.visited && g.total ? g.found / g.total : null; });   // S-074: the share of a land's finds
    $('.mtabs', this.mapEl).addEventListener('click', (e) => { const b = e.target.closest('[data-mt]'); if (b) this.setMapTab(b.dataset.mt); });
    this.sailChart = new ChartCard($('.cchart', this.sailEl), (n) => this.sailPick(n));
    this.sailTo = null; this.sailT = 0;
    this.sailList = new MenuList([...this.sailEl.querySelectorAll('.sask .btn')], (i) => this.sailAnswer(i === 0));
    $('[data-close]', this.sailEl).addEventListener('click', () => this.closeMenu());
    // (a press beside the card, not one that only ends there)
    this.sailEl.addEventListener('pointerdown', (e) => { this.sailEl.armed = e.target === this.sailEl; });
    this.sailEl.addEventListener('click', (e) => { if (this.sailEl.armed && e.target === this.sailEl) this.closeMenu(); this.sailEl.armed = false; });
    this.pauseList = new MenuList([...this.pauseEl.querySelectorAll('.menu button')], (i) => this.onPauseChoice(i));
    this.menuNav = new Nav();
    $('[data-close]', this.mapEl).addEventListener('click', () => this.closeMenu());
    $('[data-close]', this.logEl).addEventListener('click', () => this.closeMenu());
    this.tapClose(this.endingEl, () => this.closeEnding());
    this.initLoading();
    this.bootTitle();
    // a mouse-clicked button must not keep focus: Enter/Space (interact, dialogue) would click it again natively
    R.addEventListener('click', (e) => { const b = e.target && e.target.closest && e.target.closest('button'); if (b) b.blur(); });
    // ghost clicks: a tap that made the game open a card (the tap that ends Miso's dialogue opens the shop) delivers its
    // click a moment later onto the new card; clicks on a card in its first 350 ms are dropped
    R.addEventListener('click', (e) => {
      const o = e.target && e.target.closest && e.target.closest('.overlay');
      if (o && e.isTrusted && performance.now() - (o.shownAt || 0) < 350) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    // last pointer position (the shop tells a real hover from a re-render under a resting cursor): listened to only while
    // the shop is open (openShop / closeShop), so play never pays for a document-wide mousemove handler
    this.onPtr = (e) => { this.ptrX = e.clientX; this.ptrY = e.clientY; };
    preloadIcons(['icon_tree', 'icon_woods', 'icon_peaks', 'icon_shores', 'icon_shop', 'icon_waypoint']);
  }
  /** generated art with drawn fallbacks, neither seen before play: the painted hurt vignette and the parchment behind the
   *  map. Probed once the loading card goes (hideLoading), so they never compete with the boot. Each probe's load is the
   *  only fetch: the vignette art is a CSS mask, which browsers fetch in CORS mode, so its probe asks in CORS mode too
   *  (a plain no-cors Image is a different request and the mask fetched the file a second time). */
  loadUiArt() {
    if (this.uiArtOn) return;
    this.uiArtOn = true;
    const vu = Assets.url('ui', 'ui_vignette_hurt');
    if (vu) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { this.vignette.style.setProperty('--vig', `url("${vu}")`); this.vignette.classList.add('art'); }; im.src = vu; }
    const pu = Assets.url('ui', 'ui_paper');
    if (pu) { const im = new Image(); im.onload = () => { for (const o of [this.mapEl, this.sailEl]) $('.card', o).style.backgroundImage = `url("${pu}")`; }; im.src = pu; }
    this.cardArt(null);   // what stands in for a land's loading card
  }
  /** S-065: Wenna's art, once she is awake (js/wenna-mod.js asks as her first words come near, and as the journal opens): the
   *  glow round the screen and her frame's corner of golden leaves. Without them the glow is a CSS gradient and the corner
   *  stays plain (styles.css) */
  loadWennaArt() {
    if (this.wennaArtOn) return;
    this.wennaArtOn = true;
    for (const [key, name] of [['ui_wenna_glow', '--wglow'], ['ui_frame_wenna_corner', '--wcorner']]) {
      const u = Assets.url('ui', key);
      if (u) { const im = new Image(); im.onload = () => this.root.style.setProperty(name, `url("${u}")`); im.src = u; }
    }
  }
  overlay(id, html) {
    const o = el('div', 'overlay hidden', html, this.root);
    o.id = id;
    return o;
  }
  /** click-anywhere-to-close overlay: only a press that began on it after it opened counts. A touch button that opens
   *  it is hidden under the finger, and that same tap's click would otherwise land here and close it again */
  tapClose(o, fn) {
    o.addEventListener('pointerdown', () => { o.armed = true; });
    o.addEventListener('click', () => { if (o.armed) { o.armed = false; fn(); } });
  }
  showOverlay(o, on) {
    o.armed = false;
    if (on && o.classList.contains('hidden')) o.shownAt = performance.now();
    o.want = on;                                       // a quick open → close (or close → open) never strands a card
    if (on) { o.classList.remove('hidden'); requestAnimationFrame(() => { if (o.want) o.classList.add('show'); }); }
    else { o.classList.remove('show'); setTimeout(() => { if (!o.want) o.classList.add('hidden'); }, 250); }
  }

  // ---------------------------------------------------------------- layout + settings
  /** desktop: --u = clamp(min(w/1920, h/1080)·1.12, 0.72, 1.2) × hudScale; phones (short landscape / narrow portrait)
   *  use fixed-px layouts (art §13) × hudScale. Sizes the canvases. Called on resize and when hudScale changes */
  layout() {
    const w = window.innerWidth, h = window.innerHeight, hs = settings.get('hudScale') || 1;
    this.vw = w; this.vh = h;
    refreshViewport();                         // the projector's cached size (whoever calls layout first)
    const lay = h <= 500 && w > h ? 'land' : w <= 600 && h > w ? 'port' : 'desk';
    this.lay = lay;
    for (const k of ['desk', 'land', 'port']) this.root.classList.toggle('lay-' + k, k === lay);
    const u = lay === 'desk' ? clamp(Math.min(w / 1920, h / 1080) * TH.uK, TH.uMin, TH.uMax) * hs : hs;
    this.u = u;
    this.root.style.setProperty('--u', u.toFixed(4));
    this.fitTop(true);
    this.minimap.size(lay === 'desk' ? TH.miniSize * u : 96 * hs);
    this.feed.max = lay === 'desk' ? TH.feedMax : 2;
    this.markersDirty = true;
    this.promptSized = false;                   // the pill's size is measured again at the new scale (placePrompt)
    if (this.settingsCard && this.settingsCard.open) this.settingsCard.cue();
    if (this.menu === 'map' && this.mapTab === 'land') { this.mapCard.fit(); this.placeBar(); }   // (a phone turned with the map open)
    if (this.journal && this.journal.open) this.journal.fitTabs();
    if (G.input && G.input.layoutTouch) G.input.layoutTouch();
  }
  /** the top row on a desktop layout: hearts (rows of 7) at the left, the compass centred, the minimap at the right. On
   *  narrow windows (portrait tablets, split screens: 601–900 px) the hearts wrap to rows of 4, and there and on a sideways
   *  phone the compass and the boss bar narrow to the room between them, so late-game hearts and the petal ring (one more
   *  place in their last row, S-072) never slide under the compass, nor on that phone the compass under the touch buttons. Then the free
   *  band under the compass + objective line is measured (safeTop: edge indicators, pips, the anchored prompt and the
   *  coach's top slot stay below it). Runs on resize, on a new heart container and when the minimap setting changes */
  fitTop(force) {
    const lay = this.lay, u = this.u, w = this.vw, hs = settings.get('hudScale') || 1;
    const S = G.game && G.game.S, n = Math.max(3, Math.round((S && S.maxHp ? S.maxHp : 6) / 2)), mini = this.miniMode !== 'off', ring = !!(S && petalsHeld(S));
    const I = G.input, touch = lay === 'land' && !!(I && I.touchVisible && I.lockBtn);
    // everything the fit depends on, checked before the counters are measured: a settings change that moves none of it
    // (a volume slider dragged: applySettings on every input event) returns here without forcing a layout
    const pre = lay + '|' + w + '|' + u + '|' + n + '|' + mini + '|' + hs + '|' + this.coinDigits + '|' + ring + '|' + touch;
    if (!force && pre === this.fitPre) return;
    this.fitPre = pre;
    const f = lay === 'port' ? topFit(lay, w, u, n, mini, hs) : topFit(lay, w, u, n, mini, hs, this.counters.offsetWidth || 160 * u, ring, lay === 'land' ? this.hearts.parentNode.offsetLeft : undefined,
      touch ? (parseFloat(getComputedStyle(I.lockBtn).right) || 0) + 40 : 0);   // (the Lock button is the row's last: it comes with a fight, and the compass keeps its size)

    const at = ringAt(n, f.cols), rs = this.petalRing.style;
    rs.setProperty('--rx', at[0]); rs.setProperty('--ry', at[1]);
    const cols = Math.min(n, f.cols), key = cols + '|' + f.cw.toFixed(1) + '|' + f.bw.toFixed(1) + '|' + f.ch.toFixed(1) + '|' + f.ow.toFixed(1);
    if (!force && key === this.fitKey) return;
    this.fitKey = key; this.fit = f;
    this.hearts.style.setProperty('--hcols', String(cols));       // the grid is only as wide as its hearts
    this.bossbar.style.width = f.bw ? Math.round(f.bw) + 'px' : '';
    this.objEl.style.maxWidth = f.ow ? Math.floor(f.ow) + 'px' : '';   // (a long line wraps)
    this.compass.size(f.cw, f.ch);
    this.measureSafe();
  }
  /** safeTop: the bottom of the compass + objective line (or boss bar) + 6 px; safeBottom: the key chips' band (a layout
   *  read, only from fitTop) */
  measureSafe() {
    let top = 0;
    try { for (const e of [this.compassEl, this.objEl, this.bossbar]) { const r = e.getBoundingClientRect(); if (r.height > 1) top = Math.max(top, r.bottom); } } catch (e) { /* ignore */ }
    this.safeTop = Math.round((top || 90 * this.u) + 6);
    this.safeBottom = this.lay === 'desk' ? Math.round(56 * this.u) : 24;
  }
  applySettings() {
    const s = (k) => settings.get(k);
    const X = this.crossEl;
    X.dataset.kind = s('crosshair'); X.dataset.size = s('crosshairSize'); X.dataset.col = s('crosshairColor');
    this.root.classList.toggle('calm', !!s('reduceMotion') || reduceQ());
    this.reduced = this.root.classList.contains('calm');
    this.miniMode = s('minimap');
    this.mini.classList.toggle('off', this.miniMode === 'off');
    if (this.fit) this.fitTop();
    this.applyVolumes();
  }
  onSetting(k) {
    if (k === 'hudScale') this.layout();
    this.applySettings();
    if (k === 'touchLeftHanded' && G.input && G.input.layoutTouch) G.input.layoutTouch();
  }
  /** volumes go to audio.js until an audio layer reads the settings itself: one that sets G.audio.ownsVolumes or has
   *  setVolumes (WP5's: it multiplies musicVol / sfxVol in; pushing them here too would square the curve) */
  applyVolumes() {
    const a = G.audio;
    if (!a || a.ownsVolumes || typeof a.setVolumes === 'function') return;
    try { if (typeof a.setMusicVolume === 'function') a.setMusicVolume(0.35 * settings.get('musicVol')); if (typeof a.setSfxVolume === 'function') a.setSfxVolume(0.7 * settings.get('sfxVol')); } catch (e) { /* audio never breaks the UI */ }
  }

  // ---------------------------------------------------------------- loading / title
  initLoading() {
    const L = this.loadingEl;
    let i = Math.floor(Math.random() * TIPS.length);
    const tip = () => { $('.tip', L).innerHTML = fmtKeys(TIPS[i++ % TIPS.length], { html: true }); };
    tip(); this.tipT = setInterval(tip, 4000);
  }
  setLoading(p, text) {
    $('.fill', this.loadingEl).style.width = Math.round(clamp(p, 0, 1) * 100) + '%';
    if (text) $('.ls', this.loadingEl).textContent = text;
  }
  hideLoading() { this.loadingEl.classList.add('gone'); clearInterval(this.tipT); setTimeout(() => this.loadingEl.remove(), 600); this.loadUiArt(); }
  /** the realm swap's loading card (S-021, realms/manager.js): the realm's name in the title font, on its painted card
   *  (ui `load_<id>`, S-081; a Hollow's or a dungeon's is its land's: cardOf in js/realms/place.js) when the manifest has one, else on the boot's loading backdrop, else on the plain card. While its own
   *  painting is on its way (a first visit, before the bundle is cached) or when it does not come, the boot's backdrop stands behind:
   *  the painting fades in over it once it is whole. `tip`: a line in the card's calm bottom fifth, the name over it (S-081: the sailing card) */
  showRealmCard(name, id = null, tip = '') {
    const C = this.realmCardEl, own = this.cardUrl(id), back = this.cardUrl(null), late = !!own && !this.cardIn.has(own);
    const put = (s, u) => { $(s, C).style.backgroundImage = u ? `url("${u}")` : ''; };
    put('.lbg', own || back); put('.lback', late ? back : null);
    const e = own && Assets.entry('ui', 'load_' + id); $('.lbg', C).style.backgroundPosition = e && e.at && own !== e.tall ? e.at + ' 50%' : '';
    C.classList.toggle('art', !!(own || back) && !late); C.classList.toggle('own', !!own);
    this.cardShown = own;
    if (late) this.cardArt(id).then((im) => { if (im && this.cardShown === own) C.classList.add('art'); });
    $('.lt', C).textContent = name; $('.ltip', C).textContent = tip;
    C.classList.toggle('tipped', !!tip);
    C.classList.add('show');
  }
  hideRealmCard() { this.realmCardEl.classList.remove('show'); }
  /** the file of realm id's own loading card (null: the shared one; 'sailing': the Dandelion's), or null. The small one on phones and at low quality;
   *  on an upright screen the `tall` one, when it has one: Nell and Pip both, where the wide one's height would fill the screen with him alone */
  cardUrl(id) {
    const e = Assets.entry('ui', id ? 'load_' + id : 'loading_bg');
    let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (err) { /* ignore */ }
    return e ? (e.tall && window.innerHeight > window.innerWidth ? e.tall : (coarse || Assets.lowRes) && e.lo ? e.lo : e.src) : null;
  }
  /** realm id's own loading card (null: the shared one) fetched ahead of the rest of its land and decoded, kept for the next swap (S-062:
   *  js/realms/manager.js asks as soon as Pip can go there, for the swap blocks the page long before a file of its size would arrive) → a
   *  promise of its image, or of null (none, or it did not come: the next ask tries again) */
  cardArt(id) {
    const u = this.cardUrl(id), M = this.cards;
    if (!u) return Promise.resolve(null);
    if (!M.has(u)) { const im = new Image(); if (id) im.fetchPriority = 'high'; im.src = u; M.set(u, im.decode().then(() => { this.cardIn.add(u); return im; }, () => { M.delete(u); return null; })); }
    return M.get(u);
  }
  /** the title background: title_fp_v2, else title_fp, else title, else the drawn sky (each probed, a 404 falls through) */
  titleArt(cb) {
    const keys = ['title_fp_v2', 'title_fp', 'title'];
    const next = (i) => {
      if (i >= keys.length) return cb(null);
      const u = G.assets ? G.assets.url('ui', keys[i]) : null;
      if (!u) return next(i + 1);
      const pre = G.assets && G.assets.images[keys[i]];
      if (pre && pre.complete && pre.naturalWidth) return cb(u);
      const im = new Image(); im.onload = () => cb(u); im.onerror = () => next(i + 1); im.src = u;
    };
    next(0);
  }
  /** the boot's screen: the title painting and logo at once (its menu hidden and inert until showTitle), the loading
   *  card only its bar, status and tip along the bottom over it (#loading.ontitle). game.state stays 'boot' meanwhile */
  bootTitle() {
    const t = this.titleEl;
    this.prepTitle();
    t.classList.add('boot');
    t.style.transition = 'none'; t.classList.remove('gone', 'away'); void t.offsetHeight; t.style.transition = '';
    t.inert = true;
    this.loadingEl.classList.add('ontitle');
  }
  /** the title's painting (titleArt) and its parallax, once */
  prepTitle() {
    const t = this.titleEl;
    const bg = $('.bg', t);
    if (!this.titleArtDone) {
      this.titleArtDone = true;
      bg.style.backgroundImage = 'linear-gradient(#9fd8f0, #d8f0c0)';
      this.titleArt((u) => { if (u) { bg.style.backgroundImage = `url("${u}")`; t.classList.add('art'); } });
      // parallax: the last pointer position, written once per animation frame (mice report faster than the display)
      const bgw = $('.bgw', t);
      let px = 0, py = 0, raf = 0;
      const put = () => { raf = 0; bgw.style.transform = `translate(${px.toFixed(2)}%, ${py.toFixed(2)}%)`; };
      t.addEventListener('mousemove', (e) => {
        if (this.reduced) return;
        px = (e.clientX / this.vw - 0.5) * -2.4; py = (e.clientY / this.vh - 0.5) * -2.4;
        if (!raf) raf = requestAnimationFrame(put);
      }, { passive: true });
    }
  }
  showTitle(hasSave, cb) {
    const t = this.titleEl;
    this.prepTitle();
    t.classList.remove('boot');   // (the boot's screen: the menu fades in as the loading strip fades out)
    // boot: the loading card is still on top (fading out). The title comes in at full opacity under it, with no fade of its
    // own, so the two never stack half-transparent over the raw WebGL canvas; the loading card's fade is the transition
    clearTimeout(this.titleAwayT);
    if (this.loadingEl.isConnected) { t.classList.remove('away'); t.style.transition = 'none'; t.classList.remove('gone'); void t.offsetHeight; t.style.transition = ''; }
    else if (t.classList.contains('away')) { t.classList.remove('away'); void t.offsetHeight; t.classList.remove('gone'); }   // back in the render tree at opacity 0, then the 0.6 s fade in
    else t.classList.remove('gone');
    t.inert = false;
    this.titleCb = cb;
    const cont = t.querySelector('[data-a="continue"]');
    cont.style.display = hasSave ? '' : 'none';
    if (!this.titleList) this.titleList = new MenuList([...t.querySelectorAll('.menu button')], (i) => { this.titleList.sel = i; this.titleActivate(); });
    this.titleBtns = this.titleList.btns.filter((b) => b.style.display !== 'none');
    this.titleList.sel = hasSave ? this.titleList.btns.indexOf(cont) : 0;
    this.titleConfirm = false;
    this.hasSave = hasSave;
    $('.confirm', t).textContent = '';
    this.titleList.mark();
    this.titleOn = true;
    clearInterval(this.sparkTimer);
    this.sparkTimer = setInterval(() => this.sparkle(), 260);
  }
  /** one title sparkle from a pool of 18 (a sparkle lives ≤ 4.5 s, one every 260 ms): the same nodes are reused, the
   *  drift a Web Animation (no node made, parsed or removed per sparkle) */
  sparkle() {
    if (!this.titleOn || this.reduced) return;
    const P = this.sparks || (this.sparks = []);
    let s = P[this.sparkI = ((this.sparkI || 0) + 1) % 18];
    if (!s) { s = P[this.sparkI] = el('div', 'sparkle', '✦', this.titleEl); s.style.animation = 'none'; s.style.opacity = '0'; }
    s.style.left = (Math.random() * 100) + '%';
    s.style.top = (40 + Math.random() * 60) + '%';
    s.style.fontSize = (8 + Math.random() * 14) + 'px';
    if (s.animate) s.animate(SPARKLE, { duration: (2 + Math.random() * 2.5) * 1000, easing: 'linear', fill: 'forwards' });
  }
  get titleSel() { return this.titleList ? this.titleList.sel : 0; }
  set titleSel(v) { if (this.titleList) this.titleList.sel = v; }
  markTitle() { if (this.titleList) this.titleList.mark(); }
  titleActivate() {
    if (!this.titleOn) return;            // hidden title (#title.gone): its buttons never start a session again
    const b = this.titleList.btns[this.titleList.sel];
    const a = b.dataset.a;
    if (a === 'settings') { uiSfx('uiOpen'); this.openSettings(true); return; }
    if (a === 'new' && this.hasSave && !this.titleConfirm) {
      this.titleConfirm = true;
      $('.confirm', this.titleEl).textContent = 'This will replace your saved adventure. Press again to start fresh!';
      sfx('menu');
      return;
    }
    sfx('select');
    this.titleCb && this.titleCb(a);
  }
  titleInput(input) {
    if (!this.titleOn) return;
    if (this.menu === 'settings') { this.settingsCard.input(input, frameDt()); return; }
    const nav = input.menuNav();
    if (nav) { this.titleList.move(nav); this.titleConfirm = false; $('.confirm', this.titleEl).textContent = ''; }
    if (input.menuPressed('attack') || input.menuPressed('interact') || input.menuPressed('jump')) this.titleActivate();
  }
  hideTitle() {
    this.titleOn = false; this.titleEl.classList.add('gone'); this.titleEl.inert = true; clearInterval(this.sparkTimer);
    // once faded (0.6 s), out of the render tree: the painting and its endless pan / bob stop costing frames in play
    clearTimeout(this.titleAwayT);
    this.titleAwayT = setTimeout(() => { if (!this.titleOn) this.titleEl.classList.add('away'); }, 650);
    if (this.menu === 'settings') this.closeSettings(true);
  }

  // ---------------------------------------------------------------- HUD frame
  /** one HUD frame while playing (Game.render, after the camera and game.target): crosshair states, petals, chevrons,
   *  pips, reticle, prompt pill, hearts / counters, feed, floaters, compass + objective, minimap, vignette + low-HP
   *  beat, flash, boss bar, coach marks. Only transform / opacity / text writes, each on change. CPU time is recorded
   *  in ui.frameMs (G.debug.hud.state().cpu) */
  frame(g, dt) {
    const t0 = performance.now();
    const tg = g.target, cam = g.camera, v = g.view, S = g.S;
    try { this.fx.frame(g, dt); } catch (e) { this.err(e); }
    const busy = !!(this.dlg || this.menu || this.shop || g.cutscene || g.trans || v.shotW > 0.5);
    // context first (S-035b): a targeted gate object that needs an owned tool shows [{tool}] Verb · Object
    const tt = g.toolTarget, pt = tt || tg;
    if (pt && !busy) this.setPrompt(_v.set(pt.x, pt.y + Math.min(pt.h, 1.6), pt.z), pt, cam, v.bodyOut ? 'world' : 'fp', tt ? 'tool' : 'interact');
    else this.setPrompt(null);
    this.updateHud(S);
    this.feed.frame(this.menu === 'letter');
    this.updateFloaters(dt, cam);
    // way-finding: markers (rebuilt when something changed), compass every frame it changes, objective 4×/s
    const pl = g.player.root.position;
    if (this.markersDirty || (this.mkT = (this.mkT || 0) + dt) > 0.5) {
      const dirty = this.markersDirty;
      this.markersDirty = false; this.mkT = 0;
      const o = objective(g.world, S, g.player.pos, g.npcs), was = this.obj;
      if ((o && o.id) !== (was && was.id)) this.objT = 1;     // the line follows the compass at once
      this.obj = o;
      this.rest = o || !S.ending ? '' : darkBeacons(S, REALMS) ? text('ui.tbc') : 'The isle is blooming ✿';   // (the line when there is nothing to do next; S-091: the story waits for a land that is not there yet)
      // the marker list is rebuilt only when what it reads changed (the world, the objective, beaten guardians, seeds,
      // the map marker), not on every 0.5 s objective check while Pip walks
      const sk = this.markerKey(g.world, S, o);
      if (dirty || sk !== this.mkKey) {
        this.mkKey = sk;
        navMarkers(g.world, S, this.markers, o);
        let sig = ''; for (const m of this.markers) sig += m.id + (m.beaten ? '+' : '') + m.x + ',' + m.z + ';';
        if (sig !== this.mkSig) { this.mkSig = sig; this.markersVer = (this.markersVer || 0) + 1; }
      }
    }
    const heading = (Math.atan2(Math.sin(v.yaw), -Math.cos(v.yaw)) * 180) / Math.PI;
    this.compass.draw(heading, pl, this.markers, this.obj);
    if ((this.objT = (this.objT || 0) + dt) > 0.25) { this.objT = 0; this.updateObjective(g); }
    if (this.miniMode !== 'off' && this.lay === 'desk' && !this.mapImg) this.ensureMap();
    if (this.miniMode !== 'off' && this.lay === 'desk') this.minimap.draw(pl, v.yaw, g.player.facing, (v.fovH * Math.PI) / 360, this.miniMode === 'heading', this.markers, this.obj, this.markersVer);
    // hurt flash + low-HP beat (one 0.9 s clock for the heart, the vignette and the heartbeat)
    const low = S.hp > 0 && S.hp <= 2, crit = S.hp > 0 && S.hp <= 1;
    const ph = this.beatPhase(), pulse = Math.max(0, Math.sin(ph * Math.PI * 2)) ** 2;
    // motion comfort: a flash is capped (photosensitivity); the steady low-HP tint is no flash and stays as it is
    const flash = (a) => (this.reduced ? Math.min(a, TH.flashCap) : a);
    this.setVignette(Math.min(1, flash(g.redFlash * 0.9) + (low ? TH.lowBase + (this.reduced ? 0 : TH.lowPulse * (pulse * 2 - 1)) : 0)));
    if (this.lowOn !== low) { this.lowOn = low; this.vignette.classList.toggle('low', low); }
    if (this.critOn !== crit) { this.critOn = crit; if (G.renderer) G.renderer.domElement.classList.toggle('crit', crit); }
    if (low !== this.beatOn || (low && this.reduced !== this.beatCalm)) this.syncBeat(low);
    // half a heart left: a heartbeat on the same beat, just before the pulse peaks (silent until the audio layer has it).
    // An audio layer with its own heartbeat(k) (WP5's audio-bus drives it from hp) is the one source: no second beat here
    if (crit && !this.menu && !this.dlg && !(G.audio && typeof G.audio.heartbeat === 'function')) { const n = Math.floor(performance.now() / 1000 / TH.beat - 0.15); if (n !== this.beatN) { if (this.beatN != null) uiSfx('heartbeat'); this.beatN = n; } }
    else this.beatN = null;
    this.setFlash(flash(g.whiteFlash));
    if (g.fight && g.fight.phase === 'fight') this.bossBar(g.fight.boss);
    this.coach.frame(g, dt);
    this.notices.frame(g);
    this.keyHints.frame(g);
    this.updateDialogueLayout();
    const ms = performance.now() - t0;
    const fm = this.frameMs; if (fm.length < 240) fm.push(ms); else { fm[this.fmI = ((this.fmI || 0) + 1) % 240] = ms; }
  }
  err(e) { if ((this.errs = (this.errs || 0) + 1) <= 5 && G.debugOn) console.error('[Starseed] hud', e); }
  /** a number for what navMarkers reads from the save and the world besides the objective (one string at most per 0.5 s) */
  markerKey(W, S, o) {
    let b = 0, i = 0;
    for (const id of SEED_ORDER) { b |= ((S.bosses && S.bosses[id] ? 1 : 0) | ((S.seeds && S.seeds[id]) | 0) << 1) << (i * 3); i++; }
    const wp = markerStore(S, W).waypoint;
    return (o ? o.id + ',' + o.x + ',' + o.z + ',' + (o.short || o.text || '') : '') + '|' + b + '|' + (wp ? wp.x + ',' + wp.z : '') + '|' + (W ? W.realm || 'home' : '') + (W && W.wayOut ? '|' + W.wayOut.x + ',' + W.wayOut.z : '');
  }
  /** the low-HP heart beat: a Web Animation on each low heart's transform (a compositor layer, .heart.low in
   *  styles.css), its start time pinned to the document clock's zero so it beats in phase with beatPhase() (the
   *  vignette and the heartbeat sound) wherever it starts; none under motion comfort. Runs when low turns on or off,
   *  the motion setting changes, or the hearts were rebuilt / changed state (updateHud) */
  syncBeat(low) {
    this.beatOn = low; this.beatCalm = this.reduced;
    const on = low && !this.reduced;
    for (const h of this.hearts.children) {
      const want = on && h.classList.contains('low');
      for (const e of h.querySelectorAll('.full, .hg.f')) {
        if (want && !e._beat && e.animate) { try { const a = e.animate(BEAT, { duration: TH.beat * 1000, iterations: Infinity }); a.startTime = 0; e._beat = a; } catch (err) { /* no beat */ } }
        else if (!want && e._beat) { e._beat.cancel(); e._beat = null; }
      }
    }
  }
  /** 0..1 phase of the shared low-HP beat (wall clock, so CSS, audio and the vignette agree) */
  beatPhase() { return (performance.now() / 1000 / TH.beat) % 1; }
  updateObjective(g) {
    const fight = !!(g.fight && g.fight.phase !== 'won');
    if (this.fightOn !== fight) { this.fightOn = fight; this.objEl.classList.toggle('infight', fight); }
    const o = this.obj, pl = g.player.pos;
    // no-break spaces: the distance stays whole ("117 m"), on the line of its "·" (the portrait line wraps: a lone "m" did)
    // a quest step with no target (S-036): its text alone, no distance; nor one in another realm, whose way there is all the compass can point at (S-067: `way`)
    const far = o && !o.way && Number.isFinite(o.x) && Number.isFinite(o.z);
    const txt = !o ? this.rest || '' : !far ? o.text : o.text + '\u00a0· ' + Math.round(Math.hypot(o.x - pl.x, o.z - pl.z, o.y != null ? o.y - pl.y : 0)) + '\u00a0m';
    if (txt !== this.objShown) {
      this.objShown = txt;
      const tn = this.objText.firstChild;
      if (txt && tn && tn.nodeType === 3 && !tn.nextSibling) tn.data = txt;   // the same Text node: no node churn
      else this.objText.textContent = txt;
      const goal = o ? o.text : txt;   // another goal may take one line more, or less, on a phone (a layout read; never for the distance alone)
      if (goal !== this.objGoal) { this.objGoal = goal; if (this.fit && this.lay !== 'desk') this.measureSafe(); }
    }
  }
  showHud(on) { this.hud.classList.toggle('off', !on); if (on) this.markersDirty = true; }
  /** a scene script begins or ends (js/cutscenes.js): from its first frame on the hint pills, the tool slot, the crosshair, the banner and the feed's old lines are gone, and in a filmed one
   *  (js/scenes.js) the hearts, the compass and the map too (styles.css). What the scene itself says in the feed shows; the rest comes back after it */
  sceneUp(on, filmed = false) {
    this.root.classList.toggle('scene-on', on);
    this.root.classList.toggle('in-scene', on && filmed);
    this.feed.keep(on);
    if (on) this.notices.park();
  }
  updateHud(S, force) {
    const sh = this.shown;
    if (force || sh.hp !== S.hp || sh.maxHp !== S.maxHp) {
      const n = S.maxHp / 2;
      if (force || this.hearts.children.length !== n) {
        this.hearts.innerHTML = '';
        const cls = heartSprites() ? 'heart' : 'heart nosprite';
        for (let i = 0; i < n; i++) el('div', cls, `${heartSvg('e')}${heartSvg('f')}${heartImg('heart_empty', 'emp')}${heartImg('heart', 'full')}`, this.hearts);
        this.fitTop();                           // a new heart container may need the narrow-window fit
      }
      [...this.hearts.children].forEach((h, i) => {
        const v = S.hp - i * 2;
        h.classList.toggle('empty', v <= 0);
        h.classList.toggle('half', v === 1);
        h.classList.toggle('low', S.hp <= 2 && v > 0);
      });
      if (this.beatOn) this.syncBeat(S.hp > 0 && S.hp <= 2);   // new / changed hearts join (or leave) the beat
      if (sh.hp !== -1 && S.hp > sh.hp) this.bumpHearts();
      if (sh.hp !== -1 && S.hp < sh.hp && this.hearts.animate) {
        this.hearts.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 180 });
        // i-frame shimmer: the hearts glow cream for 1 s after a hit (art §12.2)
        this.hearts.animate([{ filter: 'drop-shadow(0 3px 0 rgba(74,44,26,0.35)) drop-shadow(0 0 7px #fff6e2) brightness(1.2)' }, { filter: 'drop-shadow(0 3px 0 rgba(74,44,26,0.35)) drop-shadow(0 0 0 #fff6e2) brightness(1)' }], { duration: 1000, easing: 'ease-in' });
      }
      sh.hp = S.hp; sh.maxHp = S.maxHp;
    }
    const pt = petalsHeld(S);
    if (force || sh.petals !== pt) {
      const R = this.petalRing;
      R.classList.toggle('hidden', !pt);
      [...R.children].forEach((e, i) => e.classList.toggle('on', i < pt));
      this.fitTop();                             // one more place beside the hearts, or one less
      if (!force && pt) this.bumpPetals();
      sh.petals = pt;
    }
    if (force || sh.coins !== S.coins) {
      const c = $('.gems', this.counters);
      $('b', c).textContent = S.coins;
      const dg = String(S.coins).length;
      if (dg !== this.coinDigits) { this.coinDigits = dg; if (this.fit) this.fitTop(); }   // a wider counter may narrow the compass
      if (sh.coins !== -1 && c.animate) c.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.3,1.8,.6,1)' });
      sh.coins = S.coins;
    }
    const tool = equipped(S);
    if (force || sh.tool !== tool) {
      const it = tool && itemDef(tool), name = it ? text(itemText(S, tool, 'name')) : '';
      this.toolEl.classList.toggle('hidden', !it);
      this.toolEl.innerHTML = it ? iconHtml(it.icon, CELL_GLYPH[it.icon] || name, 'tico') : '';   // 'sheet:cell' (js/hud/icons.js)
      this.toolEl.title = name;
      sh.tool = tool;
    }
    // the slot steps aside while a line is open (the dialogue box spans the bottom on phones), and above the touch
    // thumb cluster on a desktop-size touch screen
    const I = G.input, tq = !!this.dlg, tt = !!(I && I.touchVisible && I.touchOn);   // touch controls on screen
    if (tq !== this.toolQuiet) { this.toolQuiet = tq; this.toolEl.classList.toggle('quiet', tq); }
    if (tt !== this.toolTouch) { this.toolTouch = tt; this.toolEl.classList.toggle('touch', tt); }
    if (force || sh.potions !== S.potions) {
      const c = $('.pots', this.counters);
      $('b', c).textContent = S.potions + '/' + CFG.potionMax;
      if (sh.potions !== -1 && c.animate) c.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.3,1.8,.6,1)' });
      sh.potions = S.potions;
    }
    const sd = S.seeds, sk = (sd.woods | 0) + (sd.peaks | 0) * 3 + (sd.shores | 0) * 9;
    if (force || sh.seeds !== sk) {
      for (const root of [this.seedsEl, $('.pseeds', this.pauseEl)]) {
        root.querySelectorAll('.seed-slot').forEach((s) => {
          const v = S.seeds[s.dataset.k];
          s.classList.toggle('got', v === 1);
          s.classList.toggle('placed', v === 2);
        });
      }
      if (sh.seeds !== -1 && sk !== sh.seeds) this.markersDirty = true;
      sh.seeds = sk;
    }
  }
  /** the petal ring pops: one more petal in it */
  bumpPetals() { const R = this.petalRing; if (R.animate) R.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'cubic-bezier(.3,1.8,.6,1)' }); }
  bumpHearts() { [...this.hearts.children].forEach((h, i) => { setTimeout(() => { if (h.animate) h.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'cubic-bezier(.3,1.8,.6,1)' }); }, i * 30); }); }

  // ---------------------------------------------------------------- minimap & map
  /** the world W and its map image: a canvas, or a function that makes it (the boot: built when the map is first
   *  needed, ensureMap, instead of before the title) */
  setMap(mapCanvas, W) {
    if (this.mapCard) this.mapCard.ctx = null; // release the previous realm and its canvas
    this.W = W;
    if (W.realm && W.realm !== 'home') iconAgain(landMapKey(W));   // S-085: a land's painted map, on its way before the card is first opened
    this.root.classList.toggle('in-house', !!W.dungeon);   // (the minimap: dark round the rooms, no sea)
    this.mapMake = typeof mapCanvas === 'function' ? mapCanvas : null;
    this.mapImg = this.mapMake ? null : mapCanvas;
    this.miniArt = null;
    if (this.mapImg) this.minimap.setMap(this.mapImg, W);
    if (!W.realm || W.realm === 'home') {
      iconAgain('minimap_home');
      iconReady('minimap_home').then((img) => {
        if (img && this.W === W) {
          // Home is painted at 3 px/m. The 1024 px file omits an equal strip of open water on each side.
          img.style.boxSizing = 'border-box';
          img.style.padding = (W.size - img.naturalWidth / 3) / 2 + 'px';
          img.style.backgroundColor = '#62bdb4';
          this.miniArt = img;
          this.minimap.setMap(img, W);
        }
      });
    }
    // region label positions (centroids) from the world's own region table (S-027); key: the region's S.visited key
    const { half, n } = W, RS = W.regions || [], home = !W.realm || W.realm === 'home', acc = RS.map(() => ({ x: 0, z: 0, n: 0 }));
    for (let j = 0; j < n; j += 3) for (let i = 0; i < n; i += 3) {
      const k = j * n + i;
      if (W.H[k] < 0.5) continue;
      const a = acc[W.reg[k]]; if (!a) continue;
      a.x += i - half; a.z += j - half; a.n++;
    }
    this.regionLabels = acc.map((a, r) => ({ name: RS[r].name, key: home ? r : W.realm + ':' + RS[r].id, x: a.n ? a.x / a.n : 0, z: a.n ? a.z / a.n : 0 }));
    if (home && this.regionLabels[0]) this.regionLabels[0].z += 14;   // home's village name off the Tree
    this.markersDirty = true;
  }
  /** the map image of the world shown, made now if setMap was handed its maker (idle after the title, or the first map
   *  or minimap draw) → the canvas or null */
  ensureMap() {
    if (!this.mapImg && this.mapMake) {
      const make = this.mapMake;
      this.mapMake = null;
      this.mapImg = make();
      if (this.mapImg) this.minimap.setMap(this.miniArt || this.mapImg, this.W);
    }
    return this.mapImg;
  }
  /** the minimap (kept for callers): heading-up per the setting; the wedge is the real horizontal FOV */
  drawMinimap(pl, facing, viewYaw, S, halfFov = 0.45) {
    if (!this.mapImg) this.ensureMap();
    this.markersVer = (this.markersVer || 0) + 1; this.minimap.draw(pl, viewYaw, facing, halfFov, this.miniMode !== 'north', navMarkers(this.W, S, this.markers, this.obj), this.obj, this.markersVer); }
  /** the parchment map card: north-up, markers, opened chests, Pip + view cone; click / tap or cursor + confirm places
   *  a waypoint (shown on the compass), on the waypoint removes it */
  openMap(pl, facing, S, tab = 'land') {
    if (!this.mapImg) this.ensureMap();
    this.menu = 'map';
    this.mapTab = tab === 'world' && chartKnown(S) ? tab : 'land';
    const known = chartKnown(S), tabs = [...(known ? [['world', 'ui.map.tab.world']] : []), ['land', known && !this.W.dungeon ? 'ui.map.tab.land' : 'ui.map.tab.map'], ['journal', 'ui.pause.journal']];
    $('.mtabs', this.mapEl).innerHTML = tabs.map(([k, id]) => `<button class="mtab" data-mt="${k}">${esc(text(id))}</button>`).join('');
    this.showTab();
    this.journal.loadCover();                 // (its Field Notes tab: the cover starts loading)
    this.showOverlay(this.mapEl, true);
    const g = G.game, v = G.view, garden = this.W.realm === 'cloudbell', dng = this.W.dungeon || null;
    // S-052b: a dungeon's card is titled with its name (dungeons.md R8), its legend the rooms' colours; a house's
    // (S-054: one to three rooms, never a boss) and a Hollow's (S-073: one room, nothing locked) have none
    const home = !this.W.realm || this.W.realm === 'home';
    this.landTitle = dng ? dng.name || (this.W.R && this.W.R.name) || this.W.realm : home ? 'Starseed Isle' : this.W.R.name;
    this.obj = objective(this.W, S, pl, g && g.npcs);
    navMarkers(this.W, S, this.markers, this.obj);
    this.mapCard.open({ mapImg: dng ? null : this.mapImg, labels: garden || dng ? [] : this.regionLabels, W: this.W, S, pl: { x: pl.x, z: pl.z }, facing: g ? g.player.facing : facing, viewYaw: facing, halfFov: v ? (v.fovH * Math.PI) / 360 : 0.8, list: this.markers.slice(), obj: this.obj,
      benches: foundBenches(S, this.W.realm || 'home', this.W).map((b) => ({ id: b.id, x: b.x, z: b.z, name: benchLabel(this.W, b) })) });
    const L = [['icon_tree', '✿', 'Great Tree'], ['icon_woods', '!', 'Guardian'], ['icon_shop', '$', 'Miso\'s shop'], ['icon_chest', '▣', 'Chest found'], ['icon_waypoint', '★', 'Your marker']].slice(home ? 0 : 3);   // (the first three are home's)
    if (this.mapCard.ctx.benches.length) L.push(['icons_hud:marker_bench', '@', text('ui.map.bench')]);
    const has = (g) => Object.values(dng.ents).some((e) => e.glyph === g);
    const swatch = (col, n, cls = '') => `<span><i class="lsw ${cls}" style="background:${col}"></i>${esc(text('ui.map.dungeon.' + n))}</span>`;
    $('.legend', this.mapEl).innerHTML = dng ? this.W.R && ['interior', 'hollow'].includes(this.W.R.kind) ? '' : [swatch(MAP_ROOM, 'room'), swatch(MAP_DOOR.L, 'locked'), has('g') ? swatch(MAP_DOOR.g, 'bud', 'bud') : '', swatch(MAP_DOOR.B, 'boss'), has('^') ? swatch(STAIRS[0], 'stairs', 'stairs') : '', `<span><i class="lsw star">★</i>${esc(text('ui.map.dungeon.treasure'))}</span>`].join('')
      : garden ? esc(this.obj.text) : L.map(([k, f, n]) => `<span>${iconHtml(k, f, 'lico')}${esc(n)}</span>`).join('');
    $('.mtrack', this.mapEl).innerHTML = garden || dng ? '' : trackerHtml((g && g.homeFinds) || this.W, S);   // (the island's nine rows, on another land's map too)
    this.setMapTab(this.mapTab, true);
    uiSfx('uiOpen');
  }
  showTab() {
    const world = this.mapTab === 'world';
    $('.card', this.mapEl).classList.toggle('world', world);
    this.mapEl.querySelectorAll('.mtab').forEach((b) => b.classList.toggle('on', b.dataset.mt === this.mapTab));
  }
  /** S-080: the map card's tab: 'land' (this land's map), 'world' (the sea chart) or 'journal' (leaves for the Field Notes) */
  setMapTab(tab, quiet) {
    if (tab === 'journal') { this.openJournal('quests', 'map'); return; }
    if (!quiet && tab === this.mapTab) return;
    const S = G.game.S, dev = deviceKind(), world = tab === 'world', known = chartKnown(S);
    this.mapTab = tab;
    this.showTab();
    if (world) {
      this.chart.open({ S, realms: REALMS, here: chartHere(this.W.realm || 'home', REALMS) });
      this.chartLine(this.chartCap(this.chart));
    } else { this.chart.close(); this.mapCard.fit(); this.placeBar(); }
    $('.mhead h2', this.mapEl).textContent = world ? text(this.chart.view.title) : this.landTitle;
    $('.mhint', this.mapEl).innerHTML = fmtKeys(text(`ui.map.hint.${tab}.${dev}`) + (!world && known && dev !== 'touch' ? ' · ' + text('ui.map.hint.chart.' + dev) : ''), { html: true });
    if (!quiet) uiSfx('uiTab');
  }
  /** where that bar goes, settled as the map shows: over its foot, else over its head, else off it (over the legend), so that it lies
   *  on no bench found here, the chosen one or another: a player who changes his mind taps the next one (S-082a) */
  placeBar() {
    const c = this.mapCard, L = c.ctx.benches, bar = $('.mbar', this.mapEl), y = L.map((b) => c.cw / 2 + b.z * c.sc), R = 16;   // (R: a bench's touch, as MapCard.benchAt)
    bar.classList.remove('hidden', 'top', 'under');
    const h = Math.max(0, ...L.map((b) => { this.mapBar(b); return bar.offsetHeight; })) + 8;   // (its tallest, 8 px in from the edge)
    const top = y.some((q) => q + R > c.cw - h), under = top && y.some((q) => q - R < h);
    bar.classList.toggle('top', top && !under);
    bar.classList.toggle('under', under);
    bar.parentNode.classList.toggle('open', under);
    this.mapBar();
  }
  /** the bar on This land's map while a found bench is chosen: its name, Travel, or why not now */
  mapBar(b = this.mapCard.sel) {
    const bar = $('.mbar', this.mapEl), why = b && travelBlock(G.game);
    bar.classList.toggle('hidden', !b);
    if (!b) return;
    $('b', bar).textContent = b.name;
    $('button', bar).innerHTML = fmtKeys(text(deviceKind() === 'pad' ? 'ui.travel.go.pad' : 'ui.travel.go'), { html: true });
    $('button', bar).disabled = !!why;
    $('small', bar).textContent = why ? text('ui.travel.no.' + why) : '';
  }
  travelTo(b) {
    const T = G.game.travel, row = b && T.menu().find((r) => r.id === b.id);
    if (!row || !T.go(row)) sfx('error');
  }
  /** the line under a chart (the World tab's, or the jetty's): what it is opened with (its caption), then the chosen land's name, and why nobody sails there
   *  while it is behind fog */
  landLine(C, el, line) {
    const n = C.node(), here = n.id === C.ctx.here;
    $('.ccap', el).textContent = line || (here ? text('ui.chart.here', { name: n.name }) : n.state === 'fog' && n.line ? n.name + ' · ' + text(n.line) : n.name);
  }
  /** a chart's caption, for landLine: at home only. "Nell knows the way to Duskwick" says nothing to whoever stands in Duskwick: there it is where he is */
  chartCap(C) { return C.ctx.here === 'home' && C.view.caption ? text(C.view.caption) : null; }
  chartLine(line = null) { this.landLine(this.chart, this.mapEl, line); }
  /** a land picked on the map card's chart: named, and no more (Pip sails from a jetty) */
  chartPick() { this.chartLine(); uiSfx('uiMove'); }
  /** the sea chart at a jetty (S-068b): how far the player knows the lands across the water (js/chart.js), from land `realm`, whose jetty it is */
  openChart(S, realm) {
    const dev = deviceKind(), C = this.sailChart;
    this.menu = 'chart';
    this.sailAsk(null);
    this.showOverlay(this.sailEl, true);
    C.sel = null;
    C.open({ S, realms: REALMS, here: realm, at: realm });
    $('.mhead h2', this.sailEl).textContent = text(C.view.title);
    this.sailLine(this.chartCap(C));
    $('.mhint', this.sailEl).innerHTML = fmtKeys(text('ui.sail.hint.' + dev), { html: true });
    this.cardArt('sailing');   // (on its way before the crossing starts)
    uiSfx('uiOpen');
  }
  sailLine(line = null) { this.landLine(this.sailChart, this.sailEl, line); }
  /** a land picked: the one Pip is in closes the chart, one across the sea asks whether to sail (S-081), one in the fog says why nobody does, in the feed too */
  sailPick(n) {
    const here = this.sailChart.ctx.here;
    if (n.id === here) { this.closeMenu(); return; }
    this.sailLine();
    this.sailAsk(sailable(n, here) ? n : null);
    if (!this.sailTo && n.line) { this.toast(text(n.line)); uiSfx('uiBack'); } else uiSfx('uiMove');
  }
  /** S-081: "Sail to {land}?" under the chart, for node n (null: the question goes, the line is back). It opens on Yes, and neither button answers in its first
   *  quarter of a second: whoever presses twice to pick a land has not said so */
  sailAsk(n) {
    this.sailTo = n; this.sailT = performance.now();
    const Q = $('.sask', this.sailEl), L = this.sailList;
    for (const e of [$('.ccap', this.sailEl), $('.mhint', this.sailEl)]) e.classList.toggle('hidden', !!n);
    Q.classList.toggle('hidden', !n);
    if (!n) return;
    $('b', Q).textContent = text('ui.sail.ask', { name: n.name });
    L.btns.forEach((b, i) => { b.textContent = text(i ? 'ui.sail.no' : 'ui.sail.yes'); });
    L.sel = 0; L.mark();
  }
  sailAnswer(yes) {
    const n = this.sailTo;
    if (!n || this.menu !== 'chart' || performance.now() - this.sailT < 250) return;
    if (yes) { G.game.sail.go(n.id); return; }
    this.sailAsk(null); this.sailLine(); uiSfx('uiBack');
  }
  /** drop the map marker at (x, z) through the map card's waypoint code (placeWaypoint, as its confirm does), without
   *  the confirm's "again on it removes it": the journal's Show on map → the marker, or null outside the island */
  setWaypoint(x, z) {
    const S = G.game && G.game.S;
    if (!S || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    const wp = placeWaypoint(S, this.W, x, z, false);
    if (wp) this.mapCard.onChange(wp);
    return wp;
  }

  // ---------------------------------------------------------------- banner / toast / prompt / floaters
  /** region chapter card in the notification slot (never together with the boss card) */
  showBanner(title, sub, o) { return this.notices.showBanner(title, sub, o); }
  /** gameplay toasts are pickup-feed lines now (top-left), never over the dialogue, boss bar or thumbs */
  toast(msg, life) { return this.feed.push(msg, { kind: /^✿/.test(msg) ? 'note' : 'warn', key: 't:' + msg, life }); }   // (life: s, S-060b; the feed's own without it)
  /** EV.HINT / anyone: a hint in the coach slot (queued, one at a time; the same id not again within a minute) */
  hint(id, text, life) { return this.coach.pushHint(id, text, life); }
  /** world point → CSS px through the HUD projector (hud/projector.js; behind the eye: null, never NaN). The record is
   *  written into out (a fresh object by default), so results kept from earlier calls stay valid */
  project(pos, camera, out = {}) {
    if (G.view) { const s = project(pos, out); return s.behind ? null : s; }
    _p.copy(pos).project(camera);
    if (_p.z > 1) return null;
    out.x = (_p.x * 0.5 + 0.5) * window.innerWidth; out.y = (-_p.y * 0.5 + 0.5) * window.innerHeight;
    return out;
  }
  /** interaction prompt `[key] Verb · Name` (the key follows the last input device; touch shows the hand). First person:
   *  the pill under the crosshair. Third person (mode 'world', arch §10): it sits on the target marker above the
   *  target's head (feedback.js projects it), above the crosshair when the target is off screen, and never on Pip (his
   *  projected box: above his hood, else beside him). pos / camera are kept for callers; label: a string or the target
   *  ({ verb, name, label }); key: the action whose glyph leads it ('interact', or 'tool' for game.toolTarget) */
  setPrompt(pos, label, camera, mode = 'world', key = 'interact') {
    const P = this.promptEl;
    if (!label) { if (!this.promptHidden) { this.promptHidden = true; P.classList.add('hidden'); this.root.classList.remove('prompting'); } return; }
    if (this.promptHidden !== false) { this.promptHidden = false; P.classList.remove('hidden'); this.root.classList.add('prompting'); }
    const dev = deviceKind();
    const str = typeof label === 'string', verb = str ? label : label.verb || label.label || '', name = str ? '' : label.verb ? label.name || '' : '';
    const anch = mode !== 'fp';
    if (this.pDev !== dev || this.pVerb !== verb || this.pName !== name || this.pAnch !== anch || this.pAct !== key || this.promptKey !== 'set') {
      this.pDev = dev; this.pVerb = verb; this.pName = name; this.pAnch = anch; this.pAct = key; this.promptKey = 'set';
      $('.pk', P).innerHTML = fmtKeys('{' + key + '}', { html: true });
      $('.pv', P).textContent = fmtKeys(verb);
      $('.pn', P).textContent = name ? fmtKeys(name) : '';
      P.classList.toggle('noname', !name);
      P.classList.toggle('fp', !anch);
      P.classList.toggle('anch', anch);
      if (!anch) P.style.transform = '';
      this.pX = this.pY = null;
      this.promptSized = false;                  // one layout read per new label (placePrompt), none per frame
      // the pop: FP rises 4 px and grows about its centre; anchored (TP) it only fades in (its translate places it)
      if (P.animate) P.animate(anch ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, translate: '0 4px', scale: '0.92' }, { opacity: 1, translate: '0 0', scale: '1' }], { duration: 120, easing: 'ease-out' });
    }
    if (anch) this.placePrompt();
  }
  /** TP: the pill's bottom-centre on the target marker (or above the crosshair), moved off Pip's box, inside the free area */
  placePrompt() {
    if (!this.promptSized) { this.promptSized = true; this.promptW = this.promptEl.offsetWidth; this.promptH = this.promptEl.offsetHeight; }
    const fx = this.fx, tm = fx.tm, W = this.vw, H = this.vh, u = this.u, pw = this.promptW || 120, ph = this.promptH || 30, gap = 8 * u;
    let x = tm.on ? tm.x : W / 2, y = tm.on ? tm.y - 16 * u : H / 2 - 26 * u;
    const B = fx.pipBox;
    if (B && x + pw / 2 > B.l - gap && x - pw / 2 < B.r + gap && y > B.t - gap && y - ph < B.b + gap) {
      if (B.t - gap - ph >= this.safeTop) y = B.t - gap;
      else x = (B.l + B.r) / 2 < W / 2 ? B.r + gap + pw / 2 : B.l - gap - pw / 2;
    }
    const xq = Math.round(clamp(x, pw / 2 + 8, W - pw / 2 - 8)), yq = Math.round(clamp(y, this.safeTop + ph, H - 8));
    if (xq !== this.pX || yq !== this.pY) { this.pX = xq; this.pY = yq; this.promptEl.style.transform = 'translate(' + xq + 'px,' + yq + 'px)'; }
  }
  /** a gain about Pip himself ('Refreshed!', '+5 gems'): a pickup-feed line in both views (gems come from EV.COLLECT) */
  selfFloater(text, color = '#fff6e2') {
    const t = String(text);
    if (/^\+\d+ gems?!?$/.test(t)) return null;       // gem gains: the feed counts the real pickups (EV.COLLECT)
    if (/^Refreshed!?$/.test(t)) return this.feed.push('Refreshed! ♥ full', { kind: 'gain', icon: 'potion' });
    const l = this.feed.push(t, { kind: 'gain', key: 's:' + t });
    if (l && color) l.e.style.setProperty('--fc', color);
    return l;
  }
  /** EV.COLLECT → the feed (gems merge into one counting line) */
  collected(p) {
    if (!p) return;
    if (p.kind === 'gem') this.feed.push('', { key: 'gems', n: p.value || 1, fmt: (n) => '+' + n + (n === 1 ? ' gem' : ' gems'), icon: 'coin' });
    else if (p.kind === 'heart') this.feed.push('+1 heart', { key: 'hearts', n: 1, fmt: (n) => '♥ +' + n, icon: 'heart' });
  }
  /** world floaters ('Clink!', TP chest gems): only for points ≥ 1.5 m in front of the eye. One that lives over 1 s is there to be read
   *  (S-061a): it hardly rises, keeps on the screen, under the compass, the boss bar and a phone's hint pill, and goes along with
   *  `at()` (a world point, or null: it stays where it was) */
  floater(pos, text, color = '#fff6e2', size = 20, life = 1.0, at = null) {
    const cp = G.camera && G.camera.position;
    if (cp && pos.distanceTo && pos.distanceTo(cp) < 1.5) return;
    const e = el('div', 'floater', esc(fmtKeys(text)), this.floatRoot);
    e.style.color = color;
    e.style.visibility = 'hidden';                    // until the first projection
    e.style.fontSize = size + 'px';
    this.floaters.push({ e, pos: pos.clone(), t: 0, life, at, w: 0, h: 0, top: 0, pill: null });
    if (this.floaters.length > 16) { const f = this.floaters.shift(); f.e.remove(); }
  }
  updateFloaters(dt, camera) {
    const F = this.floaters;
    let j = 0;
    for (let i = 0; i < F.length; i++) {          // in place: no new array per frame
      const f = F[i];
      f.t += dt;
      if (f.t > f.life) { f.e.remove(); continue; }
      F[j++] = f;
      const read = f.life > 1, to = f.at && f.at();
      if (to) f.pos.copy(to);
      _v2.copy(f.pos); _v2.y += f.t * (read ? 0.15 : 1.2);
      // behind the eye or off the screen: hidden (never NaN, never pinned to an edge)
      const s = this.project(_v2, camera, _scr);
      const on = !!s && (read || s.onScreen !== false) && isFinite(s.x) && isFinite(s.y);
      sty(f.e, 'visibility', on ? '' : 'hidden');
      if (!on) continue;
      if (read) {
        // (a phone docks the hint pill under the bars: under that too. A layout read each, and one as the pill comes or goes)
        const pill = this.coach.shownKey && this.coachEl.classList.contains('ctop') ? this.coach.shownKey : '';
        if (f.pill !== pill) { f.pill = pill; f.top = pill ? this.coachEl.offsetHeight + 4 : 0; f.w = f.e.offsetWidth / 2 + 8; f.h = f.e.offsetHeight / 2; }
        s.x = clamp(s.x, f.w, Math.max(f.w, this.vw - f.w)); s.y = clamp(s.y, this.safeTop + f.top + f.h, this.vh - 8 - f.h);
      }
      // placed by transform alone (never left / top: those re-lay-out #ui every frame), each property on change only
      const k = f.t < 0.12 ? Math.round((0.6 + f.t * 4) * 1000) / 1000 : 1;
      sty(f.e, 'transform', 'translate(' + Math.round(s.x * 10) / 10 + 'px, ' + Math.round(s.y * 10) / 10 + 'px) translate(-50%, -50%) scale(' + k + ')');
      const out = f.life - 0.3;
      sty(f.e, 'opacity', f.t < out ? '1' : String(Math.round((1 - (f.t - out) / 0.3) * 1000) / 1000));
    }
    F.length = j;
  }

  // ---------------------------------------------------------------- dialogue
  /** open the dialogue box: o = { name?, portrait?, frame?, onDone?, hold?: seconds at its start in which a press does nothing } */
  say(lines, o = {}) {
    const frame = typeof o.frame === 'string' && /^[a-z]+$/.test(o.frame) ? o.frame : 'default';
    this.dlg = { lines: lines.slice(), i: 0, chars: 0, t: 0, blip: 0, onDone: o.onDone || null, name: o.name || null, portrait: o.portrait || null, frame, hold: o.hold || 0, shown: -1, parts: null, dev: '' };
    // a dialogue frame (S-032b; systems.md#dialogue): any but default adds frame-<name> to #dialogue, and the last
    // box's frame never carries over to the next
    for (const c of [...this.dlgEl.classList]) if (c.startsWith('frame-')) this.dlgEl.classList.remove(c);
    if (frame !== 'default') this.dlgEl.classList.add('frame-' + frame);
    const P = $('.portrait', this.dlgEl);
    // S-052b: an atlas cell ('icons_items:key_small') shows through js/hud/icons.js, its glyph while the sheet is absent
    // (?noassets, a 404) or loading; any other key is a sprite (an NPC's or a boss's face, an item's sprite)
    // (S-057: a tool's item-get names its cell alone, 'lantern')
    const key = o.portrait && !spriteUrl(o.portrait) && CELL_GLYPH['icons_items:' + o.portrait] ? 'icons_items:' + o.portrait : o.portrait;
    const sp = key ? splitKey(key) : null, cell = !!(sp && sp[0] !== 'sprites');
    const u = key && !cell ? spriteUrl(sp ? sp[1] : key) : null, leaf = frame === 'wenna';   // S-065: hers is a gold leaf
    const face = isFace(key);   // (S-062: a painted portrait, portrait_<castId>)
    P.innerHTML = leaf ? leafHtml() : face ? faceHtml(key) : cell ? iconHtml(key, CELL_GLYPH[key] || '✦', 'pcell') : u ? `<img src="${u}" alt="" onerror="this.parentNode.parentNode.classList.add('noportrait')">` : '';
    this.dlgEl.classList.toggle('noportrait', !u && !cell && !leaf && !face);
    // an NPC speaking in first person: the real face is framed in view, the portrait hides (C14) — r4: unless the speaker
    // stands more than TUNE.hud.dlgFar m from the eye (Elder Shellby's opening, 7.6 m off: a 60 px face)
    this.dlg.who = o.portrait && G.game && G.game.npcs ? G.game.npcs.find((n) => n.key === o.portrait || n.def.portrait === o.portrait) || null : null;   // (S-068a: or her painted face)
    this.dlg.npc = !!this.dlg.who || !!(o.portrait && /^npc_/.test(o.portrait));
    const nm = $('.name', this.dlgEl);
    nm.textContent = o.name ? fmtKeys(o.name) : '';
    nm.style.display = o.name ? '' : 'none';
    nm.style.background = NAME_COL[o.portrait] || '';
    this.dlgText.textContent = ''; this.dlgCells = null;
    this.dlgFp = null;
    this.updateDialogueLayout();
    this.dlgEl.classList.add('show');
    this.dlgClick = false;
  }
  /** the share of the picture's height, from its foot, that the box and its name plate will take with the longest of `lines` in it: for a shot that keeps
   *  somebody's feet over a box not open yet (S-066, js/cutscenes.js sceneShot). One layout */
  dlgShare(lines) {
    const E = this.dlgEl, T = this.dlgText, nm = $('.name', E), kept = [...T.childNodes], cls = E.className, shown = nm.style.display;
    if (!this.dlg) { E.classList.remove('noportrait', 'fpnpc'); nm.style.display = ''; T.textContent = lines.reduce((a, l) => (l.length > a.length ? l : a), ''); }
    const top = E.offsetTop + Math.min(0, nm.offsetParent ? nm.offsetTop + nm.offsetParent.offsetTop : 0), H = this.root.clientHeight;
    if (!this.dlg) { T.replaceChildren(...kept); E.className = cls; nm.style.display = shown; }
    return H > 0 ? clamp(1 - top / H, 0, 1) : 0;
  }
  get dialogueOpen() { return !!this.dlg; }
  /** close the open dialogue at once without running its onDone (a skipped cutscene) */
  closeDialogue() {
    if (!this.dlg) return false;
    this.dlg = null;
    this.dlgEl.classList.remove('show');
    return true;
  }
  updateDialogueLayout() {
    const d = this.dlg;
    if (!d) return;
    const v = G.view, w = d.who, far = !!(w && v && Math.hypot(w.pos.x - v.eye.x, w.pos.z - v.eye.z) > TH.dlgFar);
    const fp = !!(d.npc && v && v.blend < 0.5 && v.shotW < 0.5 && !far);
    if (this.dlgFp !== fp) { this.dlgFp = fp; this.dlgEl.classList.toggle('fpnpc', fp); }
  }
  updateDialogue(dt, input) {
    const d = this.dlg;
    if (!d) return;
    const dev = deviceKind();
    if (!d.parts || d.dev !== dev) { d.parts = keyParts(d.lines[d.i] || '', dev); d.dev = dev; d.len = d.parts.reduce((a, p) => a + (p.html ? 1 : p.s.length), 0); d.shown = -1; }
    const len = d.len;
    const adv = (input.confirm() || this.dlgClick) && d.t >= d.hold;
    this.dlgClick = false;
    if (d.chars < len) {
      d.chars = Math.min(len, d.chars + dt * (settings.get('textSpeed') || 52));
      d.blip += dt;
      if (d.blip > 0.075) { d.blip = 0; sfx('talk'); }
      if (adv && d.t > 0.12) d.chars = len;
    } else if (adv) {
      d.i++;
      d.chars = 0; d.parts = null;
      if (d.i >= d.lines.length) {
        this.dlg = null;
        this.dlgEl.classList.remove('show');
        sfx('select');
        if (d.onDone) d.onDone();
        return;
      }
      sfx('menu');
      d.parts = keyParts(d.lines[d.i] || '', dev); d.dev = dev; d.len = d.parts.reduce((a, p) => a + (p.html ? 1 : p.s.length), 0); d.shown = -1;
    }
    d.t += dt;
    if (d.logged !== d.i) { d.logged = d.i; this.logLine(d, d.lines[d.i]); }
    const n = Math.floor(d.chars);
    if (n !== d.shown) {
      if (d.shown < 0 || this.dlgCells !== d.cells) this.buildLine(d);
      d.shown = n;
      // reveal the cells whose last character is in: a visibility flip (paint only), the line laid out once when built
      const C = d.cells, E = d.ends;
      while (d.rev < C.length && E[d.rev] <= n) C[d.rev++].className = '';
      const idle = d.chars >= d.len;
      if (idle !== this.dlgIdle) { this.dlgIdle = idle; this.dlgEl.classList.toggle('idle', idle); }
    }
  }
  /** a new line (or the device changed its key glyphs): its whole text laid out once, each character (grapheme) and key
   *  cap in a cell hidden by .h until the typewriter reaches it (so a word never jumps lines as it is typed) */
  buildLine(d) {
    const T = this.dlgText, frag = document.createDocumentFragment(), cells = [], ends = [];
    let at = 0;
    for (const p of d.parts) {
      if (p.html) {
        const c = document.createElement('span'); c.className = 'h'; c.innerHTML = p.html;
        frag.appendChild(c); cells.push(c); ends.push(at += 1);
        continue;
      }
      for (const ch of graphemes(p.s)) {
        const c = document.createElement('span'); c.className = 'h'; c.textContent = ch;
        frag.appendChild(c); cells.push(c); ends.push(at += ch.length);
      }
    }
    T.textContent = '';
    T.appendChild(frag);
    d.cells = cells; d.ends = ends; d.rev = 0; this.dlgCells = cells;
    this.dlgIdle = null;
  }

  // ---------------------------------------------------------------- shop
  /** the counter of `seller` (js/shops.js: 'miso', 'kinako') */
  openShop(S, onBuy, onClose, seller = 'miso') {
    if (!this.ptrOn) { this.ptrOn = true; document.addEventListener('mousemove', this.onPtr, { passive: true }); }
    this.shop = { S, onBuy, onClose, seller, sel: 0, msg: SHOPS[seller].open, mx: this.ptrX, my: this.ptrY, quiet: performance.now() + SHOP_QUIET };
    this.renderShop();
    this.showOverlay(this.shopWrap, true);
    uiSfx('uiOpen');
  }
  renderShop() {
    const sh = this.shop;
    if (!sh) return;
    const S = sh.S, dev = deviceKind(), who = SHOPS[sh.seller], items = who.items(S), was = $('.items', this.shopEl), top = was ? was.scrollTop : 0;
    sh.sel = Math.min(Math.max(0, sh.sel), items.length - 1);
    const hint = dev === 'touch' ? 'Tap an item to buy it' : dev === 'pad' ? '↑↓ choose · {ok} buy · {back} leave' : '↑↓ choose · {interact} or click to buy · {pause} leave';
    this.shopEl.innerHTML = `<div class="shead"><h2>${isFace(who.face) ? `<span class="sface">${faceHtml(who.face)}</span>` : img(who.face)}<span>${esc(who.title)}</span></h2><div class="counter wallet">${cimg('coin', gemFb)}<b>${S.coins}</b></div></div>
      <div class="items${items.length > 3 ? ' many' : ''}${items.length > 6 ? ' more' : ''}">${items.map((it, i) => {
        const st = who.state(it, S), cell = it.icon.includes(':');
        const pr = st === 'sold' ? 'SOLD OUT' : st === 'full' ? 'FULL' : `${cimg('coin', gemFb)}${it.price}`;
        return `<div class="shop-item ${i === sh.sel ? 'sel' : ''} ${st !== 'ok' ? 'out' : ''} ${st === 'ok' && S.coins < it.price ? 'poor' : ''}" data-i="${i}">${cell ? iconHtml(it.icon, CELL_GLYPH[it.icon] || '✦', 'sico') : img(it.icon) || iconHtml(it.icon, it.key ? '♡' : SHOP_GLYPH[it.icon] || '✦', 'sico')}<div class="info"><div class="nm">${esc(it.name)}</div><div class="ds">${esc(it.desc)}</div></div><div class="pr">${pr}</div></div>`;
      }).join('')}</div><div class="sfoot"><div class="msg">${esc(fmtKeys(sh.msg))}</div><div class="hint">${fmtKeys(hint, { html: true })}</div>
      <button class="btn sm" data-leave>${esc(who.bye)}</button></div>`;
    this.shopEl.dataset.seller = sh.seller;
    $('.items', this.shopEl).scrollTop = top;   // (on a phone the list scrolls by itself)
    this.shopEl.querySelectorAll('.shop-item').forEach((e) => {
      e.addEventListener('click', () => { sh.sel = +e.dataset.i; if (this.hurried()) this.renderShop(); else this.buySelected(); });
      // hover selects only when the pointer really moved: re-rendered rows appearing under a resting cursor (arrow keys,
      // purchases) get synthetic hover events, which used to snap the keyboard selection back to that row
      e.addEventListener('mousemove', (ev) => {
        if (ev.clientX === sh.mx && ev.clientY === sh.my) return;
        sh.mx = ev.clientX; sh.my = ev.clientY;
        if (sh.sel !== +e.dataset.i) { sh.sel = +e.dataset.i; this.renderShop(); }
      });
    });
    $('[data-leave]', this.shopEl).addEventListener('click', () => this.closeShop());
  }
  /** is this press one more of those that hurried through his or her words? The counter opens on the press that closes the last box, under the same finger, and nothing bought can be given back: so
   *  it sells once SHOP_QUIET has gone by since it opened, or since the last such press */
  hurried() {
    const sh = this.shop, now = performance.now(), is = now < sh.quiet;
    if (is) sh.quiet = now + SHOP_QUIET;
    return is;
  }
  buySelected() {
    const sh = this.shop;
    if (!sh) return;
    const who = SHOPS[sh.seller], it = who.items(sh.S)[sh.sel];
    if (!it) return;
    const st = checkBuy(sh.seller, it, sh.S);
    if (st !== 'ok') { sh.msg = who[st]; sfx('error'); }
    else { sh.msg = sh.onBuy(it); sfx('buy'); }
    this.renderShop();
    $('.shop-item.sel', this.shopEl).scrollIntoView({ block: 'nearest' });
    $('.msg', this.shopEl).scrollIntoView({ block: 'nearest' });   // (a tall list on a small phone: her answer is under it)
  }
  updateShop(input) {
    const sh = this.shop;
    if (!sh) return;
    const nav = input.menuNav();
    if (nav) { const n = SHOPS[sh.seller].items(sh.S).length; sh.sel = (((sh.sel + nav) % n) + n) % n; uiSfx('uiMove'); this.renderShop(); const r = this.shopEl.querySelector('.shop-item.sel'); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); }   // wraps over the rows on show; a tall list scrolls to the row
    if (input.menuPressed('attack') || input.menuPressed('interact') || input.menuPressed('jump')) { if (!this.hurried()) this.buySelected(); } // keys/pad; canvas clicks never reach here
    else if (input.cancel()) this.closeShop();
  }
  closeShop() {
    if (!this.shop) return;
    const cb = this.shop.onClose;
    this.shop = null;
    if (this.ptrOn) { this.ptrOn = false; document.removeEventListener('mousemove', this.onPtr); }
    this.showOverlay(this.shopWrap, false);
    uiSfx('uiClose');
    cb && cb();
  }

  // ---------------------------------------------------------------- pause / settings / controls / map / ending
  /** sub: optional subtitle; given when the pointer lock was lost (then the pause key is ignored for 200 ms so a
   *  delivered Esc cannot close the pause it caused) */
  openPause(sub) {
    this.menu = 'pause';
    this.journal.loadCover();                 // Field Notes is a row away: its cover painting starts loading now
    this.pauseList.sel = 0;
    $('.sub', this.pauseEl).textContent = sub || '';
    const ps = $('.pseeds', this.pauseEl);
    if (!ps.children.length) { ps.innerHTML = this.seedsEl.innerHTML; }
    if (G.game && G.game.S) this.updateHud(G.game.S, true);
    $('.ptrack', this.pauseEl).innerHTML = G.game && G.game.S ? trackerHtml(G.game.homeFinds || this.W, G.game.S) : '';   // (the island's, in a dungeon too)
    this.pauseGuardUntil = sub ? performance.now() + 200 : 0;
    this.syncPause();
    this.showOverlay(this.pauseEl, true);
    uiSfx('uiOpen');
  }
  /** the pointer lock was lost in play (Esc, alt-tab, browser UI): pause with the way back (Game calls it) */
  openLockPause() { this.openPause('click Resume to keep playing'); }
  get pauseSel() { return this.pauseList.sel; }
  set pauseSel(v) { this.pauseList.sel = v; }
  syncPause() { this.pauseList.mark(); }
  /** 0 Resume · 1 Settings · 2 Controls · 3 Map · 4 Field Notes · 5 Chat log · 6 Save & Quit */
  onPauseChoice(i) {
    this.pauseList.sel = i;
    if (i === 0) { this.closeMenu(); return; }
    if (i === 1) { this.showOverlay(this.pauseEl, false); this.openSettings(false); return; }
    if (i === 2) { this.showOverlay(this.pauseEl, false); this.openControls(true); return; }
    if (i === 3) { this.showOverlay(this.pauseEl, false); const g = G.game; this.mapFromPause = true; this.openMap(g.player.pos, g.view.yaw, g.S); return; }
    if (i === 4) { this.showOverlay(this.pauseEl, false); this.openJournal('quests', 'pause'); return; }
    if (i === 5) { this.showOverlay(this.pauseEl, false); this.openLog(); return; }
    if (i === 6) { this.closeMenu(true); this.onSaveQuit && this.onSaveQuit(); }
  }
  openSettings(fromTitle) {
    this.settingsFrom = fromTitle ? 'title' : 'pause';
    this.menu = 'settings';
    this.settingsEl.classList.toggle('over', !!fromTitle);
    this.settingsCard.show(fromTitle);
    $('.fkeys', this.settingsEl).innerHTML = this.footKeys();
    this.showOverlay(this.settingsEl, true);
    this.settingsCard.cue();                  // measured once the card is displayed (rows below the fold → the cue)
    uiSfx('uiOpen');
  }
  closeSettings(silent) {
    this.settingsCard.hide();
    this.showOverlay(this.settingsEl, false);
    if (!silent) uiSfx('uiBack');
    settings.flush && settings.flush();
    if (this.settingsFrom === 'title') { this.menu = null; return; }
    this.menu = 'pause'; this.showOverlay(this.pauseEl, true); this.syncPause();
  }
  footKeys() {
    const d = deviceKind();
    return fmtKeys(d === 'touch' ? '' : d === 'pad' ? '↑↓ choose · ◂▸ change · {tabPrev} {tabNext} tabs · {back} back' : '↑↓ choose · ←→ change · {pause} back', { html: true });
  }
  /** fromPause: the controls reference card. The first-run call (fromPause false) starts the in-play coach marks instead
   *  of a modal card (the pointer stays locked); onControlsClosed fires when the three steps are done */
  openControls(fromPause) {
    if (!fromPause) { this.coach.start(() => this.onControlsClosed && this.onControlsClosed()); return; }
    this.menu = 'controls';
    this.controlsFromPause = !!fromPause;
    this.controlsCard.show();
    $('.fkeys', this.controlsEl).innerHTML = fmtKeys(deviceKind() === 'touch' ? '' : '◂▸ device · {pause} back', { html: true });
    this.showOverlay(this.controlsEl, true);
    this.controlsT = performance.now();
    uiSfx('uiOpen');
  }
  closeControls() {
    if (this.menu !== 'controls') { if (this.coach.active) { this.coach.stop(); this.onControlsClosed && this.onControlsClosed(); } return; }
    this.showOverlay(this.controlsEl, false);
    sfx('select');
    if (this.controlsFromPause) { this.menu = 'pause'; this.showOverlay(this.pauseEl, true); this.syncPause(); }
    else { this.menu = null; this.onControlsClosed && this.onControlsClosed(); }
  }
  /** a line as it is first shown (raw: its key tokens are formatted when the log opens, for the device in use then) */
  logLine(d, text) {
    if (!text) return;
    this.chatLog.push({ name: d.name || '', col: NAME_COL[d.portrait] || '', text: String(text) });
    if (this.chatLog.length > TH.logMax) this.chatLog.shift();
  }
  openLog() {
    this.menu = 'log';
    const L = this.chatLog, body = $('.lbody', this.logEl);
    body.innerHTML = L.length ? L.map((l) => `<div class="lline">${l.name ? `<b class="lname"${l.col ? ` style="background:${l.col}"` : ''}>${esc(fmtKeys(l.name))}</b>` : ''}<span>${fmtKeys(l.text, { html: true })}</span></div>`).join('')
      : '<div class="lempty small">Nobody has said anything yet. Go say hi!</div>';
    const d = deviceKind();
    $('.fkeys', this.logEl).innerHTML = fmtKeys(d === 'touch' ? '' : d === 'pad' ? '↑↓ scroll · {back} back' : '↑↓ scroll · {pause} back', { html: true });
    this.showOverlay(this.logEl, true);
    requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
    uiSfx('uiOpen');
  }
  /** Hoot's Field Notes (S-037a) on `tab`; the caller is 'play' (the journal key / touch Notes), 'pause' (Field Notes) or
   *  'map' (the map card's {tabNext} or its Field Notes tab). The world pauses like under any menu; closing goes back
   *  to where it was opened from (closeMenu) */
  openJournal(tab = 'quests', from = 'play') {
    const S = G.game && G.game.S;
    if (!S) return;
    if (from === 'map') this.showOverlay(this.mapEl, false);
    if (from === 'pause') this.showOverlay(this.pauseEl, false);
    this.menu = 'journal';
    this.journalFrom = from === 'pause' || from === 'map' ? from : 'play';
    this.journal.show(tab, S, this.journalFrom);
    this.showOverlay(this.journalEl, true);
    this.journal.fitTabs();                   // measured once the card is displayed
    uiSfx('uiOpen');
  }
  /** Hoot's Board (S-076), read in the plaza */
  openBoard() {
    const S = G.game && G.game.S;
    if (!S) return;
    this.menu = 'board';
    this.board.show(S);
    this.showOverlay(this.boardEl, true);
    this.board.top();
    uiSfx('uiOpen');
  }
  /** the letter card (S-075a) with letter n of 'bottle' or 'log', from play or over the journal, which waits under it and
   *  comes back as it was; onClose runs once it is closed (not on a silent close) → false without its text */
  openLetter(kind, n, { onClose = null } = {}) {
    if (!this.letter.show(kind, n)) return false;
    this.letterFrom = this.menu === 'journal' ? 'journal' : 'play';
    this.letterDone = onClose;
    if (this.menu === 'journal') this.showOverlay(this.journalEl, false);
    this.menu = 'letter';
    this.showOverlay(this.letterEl, true);
    this.letter.hints();
    sfx('ambPage');
    return true;
  }
  /** the end of an act: card `id` of js/content/cards.js on its painting (S-067) */
  openEnding(id = 'act1') {
    const C = ACT_CARDS[id], E = this.endingEl;
    this.menu = 'ending';
    const a = $('.eart', E), u = G.assets ? G.assets.url('ui', C.art) : null;
    if (u && a.dataset.u !== u) { a.dataset.u = u; const im = new Image(); im.onload = () => { a.style.backgroundImage = `url("${u}")`; E.classList.add('art'); }; im.src = u; }
    $('.et', E).textContent = C.et; $('.es', E).textContent = C.es;
    $('.ex', E).textContent = (C.ex ? C.ex + '\n' : '') + (deviceKind() === 'touch' ? 'Tap to continue.' : 'Press any button to continue.');
    this.showOverlay(this.endingEl, true); this.endingT = performance.now();
  }
  closeEnding() {
    if (performance.now() - (this.endingT || 0) < 1500) return;
    this.menu = null; this.showOverlay(this.endingEl, false); sfx('select');
    this.onEndingClosed && this.onEndingClosed();
  }
  /** close whatever cursor menu is open (back to play; Resume, map close, tests) */
  closeMenu(silent) {
    const m = this.menu;
    this.menu = null;
    for (const o of [this.pauseEl, this.mapEl, this.sailEl, this.settingsEl, this.controlsEl, this.logEl, this.journalEl, this.letterEl, this.boardEl]) if (o.classList.contains('show') || !o.classList.contains('hidden')) this.showOverlay(o, false);
    if (m === 'settings') this.settingsCard.hide();
    if (m === 'skyride') this.rideMenu.close();
    if (m === 'chart') { this.sailChart.close(); this.sailTo = null; }
    if (m === 'fitting') this.fitting.close();
    if (m === 'bench') this.benchCard.close();
    if (m === 'map') this.chart.close();
    if (m === 'letter') {
      const done = this.letterDone, back = this.letterFrom === 'journal';
      this.letterDone = this.letterFrom = null;
      if (back && !silent) { this.menu = 'journal'; this.showOverlay(this.journalEl, true); uiSfx('uiBack'); return; }
      if (back) { this.journal.hide(); this.journalFrom = null; }
      if (done && !silent) done();
    }
    if (m === 'journal') {
      this.journal.hide();
      const from = this.journalFrom; this.journalFrom = null;
      if (from === 'pause' && !silent) { this.menu = 'pause'; this.showOverlay(this.pauseEl, true); this.syncPause(); uiSfx('uiBack'); return; }
      // back on the map card (its own way back to the pause menu, mapFromPause, is kept)
      if (from === 'map' && !silent && G.game) { const g = G.game; this.openMap(g.player.pos, g.view.yaw, g.S, this.mapTab); return; }
    }
    if (m === 'log' && !silent) { this.menu = 'pause'; this.showOverlay(this.pauseEl, true); this.syncPause(); uiSfx('uiBack'); return; }
    if (m === 'map' && this.mapFromPause && !silent) { this.mapFromPause = false; this.menu = 'pause'; this.showOverlay(this.pauseEl, true); this.syncPause(); uiSfx('uiBack'); return; }
    this.mapFromPause = false;
    if (!silent) uiSfx('uiClose');
  }
  menuInput(input) {
    const m = this.menu, dt = frameDt();          // the real frame time: slider repeat and the map cursor run at any refresh rate
    if (m === 'fitting') {
      this.fitting.input(input, dt);
    } else if (m === 'skyride') {
      this.rideMenu.input(input, dt);
    } else if (m === 'bench') {
      this.benchCard.input(input, dt);
    } else if (m === 'pause') {
      const nav = input.menuNav();
      if (nav) this.pauseList.move(nav);
      if (input.menuPressed('attack') || input.menuPressed('interact') || input.menuPressed('jump')) this.pauseList.pick();
      else if ((input.menuPressed('pause') || input.menuPressed('dash')) && performance.now() >= (this.pauseGuardUntil || 0)) this.closeMenu();
    } else if (m === 'settings') {
      this.settingsCard.input(input, dt);
    } else if (m === 'controls') {
      if (performance.now() - this.controlsT > 200) this.controlsCard.input(input, dt);
    } else if (m === 'map') {
      if (input.menuPressed('map') || input.menuPressed('pause') || input.menuPressed('dash')) { this.closeMenu(); return; }
      // the tabs' own buttons, and Q / E between the two maps (on This land E stays Use: it drops the marker)
      // (Q or E bound to walking moves the cursor instead)
      const o = this.menuNav.read(input, dt), world = this.mapTab === 'world', free = !['up', 'down', 'left', 'right'].some((a) => input.menuPressed(a));
      if (o.next || (world && free && input.keyPressed('KeyE'))) { this.setMapTab(world ? 'land' : 'journal'); return; }
      if (o.prev || (free && input.keyPressed('KeyQ'))) { if (!world && chartKnown(G.game.S)) this.setMapTab('world'); return; }
      if (world) {
        if ((o.x || o.y) && this.chart.move(o.x, o.y)) { this.chartLine(); uiSfx('uiMove'); }
        if (o.ok) this.chart.pick();
        return;
      }
      const a = input.axis();
      if (a.l > 0.05) this.mapCard.nudge(a.x, a.y, dt);
      if (input.menuPressed('interact') || input.menuPressed('jump') || (input.menuPressed('attack') && input.lastDevice !== 'mouse')) this.mapCard.confirm();
    } else if (m === 'chart') {
      const o = this.menuNav.read(input, dt);
      if (this.sailTo) {   // S-081: the question first; back takes it away, not the chart
        if (o.back) { this.sailT = 0; this.sailAnswer(false); return; }
        if (o.x || o.y) this.sailList.move(o.x || o.y);
        if (o.ok) this.sailList.pick();
        return;
      }
      if (o.back) { this.closeMenu(); return; }
      if ((o.x || o.y) && this.sailChart.move(o.x, o.y)) { this.sailLine(); uiSfx('uiMove'); }
      if (o.ok) this.sailChart.pick();
    } else if (m === 'journal') {
      if (this.journal.input(input, dt)) this.closeMenu();   // 'close', or 'map' ({tabPrev} on the first tab: back to it)
    } else if (m === 'board') {
      if (this.board.input(input, dt)) this.closeMenu();
    } else if (m === 'letter') {
      if (this.letter.input(input, dt)) this.closeMenu();
    } else if (m === 'log') {
      if (input.cancel() || input.menuPressed('interact') || input.menuPressed('jump') || input.menuPressed('pause')) { this.closeMenu(); return; }
      const nav = input.menuNav(); if (nav) $('.lbody', this.logEl).scrollTop += nav * 70;
    } else if (m === 'ending') {
      if (input.anyPressed) this.closeEnding();
    }
  }

  // ---------------------------------------------------------------- boss
  /** boss lower-third card (fight.js: on at the intro, off at the fight) */
  showBossCard(name, title, on, delay) { this.notices.bossCard(name, title, on, delay); }
  bossBar(boss) {
    if (!boss) { if (this.bossShown !== null) { this.bossbar.classList.add('hidden'); this.bossShown = null; } return; }
    if (this.bossShown !== boss) {
      this.bossShown = boss;
      this.bossbar.classList.remove('hidden');
      $('.bn', this.bossbar).textContent = (boss.def && boss.def.name) || boss.name || '';
      this.bossK = -1; this.bossFillIn = performance.now();
      this.markersDirty = true;
    }
    // the bar fills 0 → 100 % over 0.6 s as the fight starts, then follows hp
    const k = clamp(boss.hp / (boss.maxHp || 1), 0, 1) * Math.min(1, (performance.now() - this.bossFillIn) / 600);
    const kk = Math.round(k * 1000) / 1000;
    if (kk !== this.bossK) {
      this.bossK = kk;
      $('.fill', this.bossbar).style.transform = `scaleX(${kk})`;
      $('.lag', this.bossbar).style.transform = `scaleX(${kk})`;
    }
    // "Now!": WP5's free-hit window (boss.opening: stunned, or recovering after a big attack), as the world's gold pulse
    const en = !!boss.enraged, now = !boss.dying && (!!boss.opening || boss.state === 'stunned');
    if (this.bossEn !== en) { this.bossEn = en; this.bossbar.classList.toggle('enraged', en); }
    if (this.bossNow !== now) { this.bossNow = now; this.bossbar.classList.toggle('vuln', now); }
  }

  // ---------------------------------------------------------------- overlays
  // the full-screen tints write their opacity on change only; .lit (a compositor layer, painted) only while above 0
  setVignette(a) { const q = a <= 0.004 ? 0 : Math.round(a * 1000) / 1000; if (this.vigA !== q) { if ((q > 0) !== (this.vigA > 0)) this.vignette.classList.toggle('lit', q > 0); this.vigA = q; this.vignette.style.opacity = String(q); } }
  setFlash(a) { const q = a <= 0.004 ? 0 : Math.round(a * 1000) / 1000; if (this.flA !== q) { if ((q > 0) !== (this.flA > 0)) this.flashEl.classList.toggle('lit', q > 0); this.flA = q; this.flashEl.style.opacity = String(q); } }
  setFade(a) {
    a = +a || 0;
    if (a === this.fadeA) return;
    if ((a > 0) !== (this.fadeA > 0)) this.fadeEl.classList.toggle('lit', a > 0);
    this.fadeA = a;
    if (!a) this.setLeaves(false);
    this.fadeEl.style.opacity = String(a);
    const pe = a > 0.5 ? 'auto' : 'none';
    if (pe !== this.fadePE) { this.fadePE = pe; this.fadeEl.style.pointerEvents = pe; }
  }
  /** S-080: this fade is drifting leaves on cream (fast travel), not the plain brown one; it is over with the fade (setFade 0) */
  setLeaves(on) {
    if (!!this.leaves === !!on) return;
    this.leaves = !!on;
    this.fadeEl.classList.toggle('leafy', this.leaves);
    let h = '';
    if (on) for (let i = 0; i < 26; i++) h += `<i style="left:${(i * 37) % 104 - 4}%;top:${(i * 61) % 108 - 8}%;--s:${(0.7 + ((i * 7) % 10) / 9).toFixed(2)};--r:${(i * 83) % 360}deg;background:${['#8aa83c', '#b9c95a', '#e0a63c', '#c9793c'][i % 4]}"></i>`;
    this.fadeEl.innerHTML = h;
  }
  setDizzy(on) { this.dizzyEl.classList.toggle('show', on); }
  /** "Click to play" (a tap on touch screens): the pointer lock is wanted but missing; a press on it asks again */
  setVeil(on) {
    if (this.veilOn === on) return;
    this.veilOn = on; this.veilEl.classList.toggle('hidden', !on);
    const touch = deviceKind() === 'touch';
    if (on && this.veilDev !== touch) { this.veilDev = touch; $('.chip', this.veilEl).innerHTML = `${iconHtml(touch ? 'pic_phone' : 'pic_mouse', '', 'vico')}<span class="vt">${touch ? 'Tap to play' : 'Click to play'}</span>`; }
  }
  setCrosshair(on) { if (this.crossOn !== on) { this.crossOn = on; this.crossEl.classList.toggle('hidden', !on); } }
  /** the ?debug=1 readout: written on change only, through its one Text node (it changes most frames: kept cheap) */
  setDebug(text) {
    const D = this.debugEl;
    if (text == null) { if (this.debugOn !== false) { this.debugOn = false; D.classList.add('hidden'); } return; }
    if (this.debugOn !== true) { this.debugOn = true; D.classList.remove('hidden'); }
    text = String(text);
    if (text === this.debugText) return;
    this.debugText = text;
    const n = D.firstChild;
    if (text && n && n.nodeType === 3 && !n.nextSibling) n.data = text; else D.textContent = text;
  }
}
export { isMuted, toggleMute, iconUrl, hudMem };
