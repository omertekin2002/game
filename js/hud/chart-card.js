// The sea chart on a canvas (S-080, the map card's World tab; js/chart.js has its rules). A view, not a card: whoever shows it
// owns the frame and the buttons (S-068b's card at the jetty, S-081's sailing) and hears of a picked land through onPick.
//  open({ S, realms, here, at }), draw(), move(dx, dy) (the nearest land that way), pick(), click(event); sel: the chosen node's id;
//  view: chartView's. Node positions are chart units, everything drawn on them CSS pixels, so a phone's small chart reads as
//  well. With item:chart the painting ui_chart_world lies under the lands once it has loaded; without it, drawn parchment.
import { Assets } from '../assets.js';
import { CHART, chartView, landFinds, landProgress } from '../chart.js';
import { drawIcon, sheetReady } from './icons.js';

const TAU = Math.PI * 2;
const C = { paper: '#efe3c8', edge: '#d9c49a', lane: '#b8a07a', isle: '#9cc79a', tree: '#6f8f3a', cream: '#fff6e2', ink: '#5a3a24', fog: '#c9c3d6', ring: '#8aa83c', gold: '#f5c040', here: '#e0607a' };
/** the puffs of a bank over an isle, back to front: their middles in its box, their width in isle widths */
const BANK = [[0.34, 0.24, 0.62], [0.68, 0.28, 0.6], [0.14, 0.56, 0.52], [0.88, 0.58, 0.52], [0.5, 0.5, 0.74], [0.27, 0.76, 0.6], [0.75, 0.78, 0.62]];
const HIT = 24;   // px: how far from a land a click or a tap still means it
let painting = null;   // { im, ok }: loaded once a page, on the first chart opened with the item

export class ChartCard {
  constructor(canvas, onPick) {
    this.cv = canvas; this.x = canvas.getContext('2d'); this.onPick = onPick; this.ctx = null; this.sel = null;
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); this.click(e); });
  }
  open(ctx) {
    this.ctx = ctx;
    this.view = chartView(ctx.S, ctx.realms, ctx.at);
    if (!this.node()) this.sel = (this.view.nodes.find((n) => n.id === ctx.here) || this.view.nodes[0]).id;
    this.cw = this.cv.clientWidth || 800; this.s = this.cw / CHART.w; this.ch = CHART.h * this.s;
    const d = Math.min(2, window.devicePixelRatio || 1);
    this.d = d; this.cv.width = Math.round(this.cw * d); this.cv.height = Math.round(this.ch * d);
    if (this.view.mode === 'chart') this.paint();
    const again = () => { if (this.ctx === ctx) this.draw(); };
    for (const k of ['icons_lands', 'icons_hud']) sheetReady(k).then(again);
    this.draw();
  }
  close() { this.ctx = null; }
  node(id = this.sel) { return (this.view && this.view.nodes.find((n) => n.id === id)) || null; }
  paint() {
    if (painting && painting.ok) return;
    if (!painting) {
      const u = Assets.url('ui', 'ui_chart_world');
      if (!u) return;
      painting = { im: new Image(), ok: false };
      painting.im.onload = () => { painting.ok = true; };
      painting.im.src = u;
    }
    painting.im.addEventListener('load', () => { if (this.ctx) this.draw(); }, { once: true });   // (each card that waits for it: the map's and the jetty's)
  }
  /** the picture under the lands: 'art' (the painting) or 'drawn' (tests) */
  get ground() { return this.view && this.view.mode === 'chart' && painting && painting.ok ? 'art' : 'drawn'; }

  // ---------------------------------------------------------------- input
  /** the land nearest to the way (dx, dy) goes from the chosen one (+y: down the chart) → did the choice move? */
  move(dx, dy) {
    const a = this.node();
    let best = null, bd = Infinity;
    for (const n of this.view.nodes) {
      const x = n.x - a.x, y = n.y - a.y, along = x * dx + y * dy, off = Math.abs(x * dy - y * dx);
      if (n === a || along <= 0 || off > along * 2) continue;
      if (along + off * 1.5 < bd) { bd = along + off * 1.5; best = n; }
    }
    if (!best) return false;
    this.sel = best.id; this.draw();
    return true;
  }
  pick() { const n = this.node(); if (n && this.onPick) this.onPick(n); }
  click(e) {
    if (!this.ctx) return;
    const r = this.cv.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * this.cw, py = ((e.clientY - r.top) / r.height) * this.ch;
    let best = null, bd = HIT;
    for (const n of this.view.nodes) { const d = Math.hypot(n.x * this.s - px, n.y * this.s - py); if (d < bd) { bd = d; best = n; } }
    if (!best) return;
    this.sel = best.id; this.draw(); this.pick();
  }

  // ---------------------------------------------------------------- drawing
  draw() {
    const c = this.ctx, x = this.x, s = this.s, V = this.view;
    if (!c) return;
    x.setTransform(this.d, 0, 0, this.d, 0, 0);
    x.lineCap = x.lineJoin = 'round';
    const art = this.ground === 'art', home = V.nodes[0], at = (n) => [n.x * s, n.y * s], r = Math.max(9, 24 * s);
    if (art) x.drawImage(painting.im, 0, 0, this.cw, this.ch);
    else {
      x.fillStyle = C.paper; x.fillRect(0, 0, this.cw, this.ch);
      x.strokeStyle = C.edge; x.lineWidth = Math.max(2, 10 * s); x.strokeRect(12 * s, 12 * s, this.cw - 24 * s, this.ch - 24 * s);
      this.blob(home.x * s, home.y * s, 60 * s);
    }
    x.strokeStyle = art ? 'rgba(255,246,226,0.8)' : C.lane; x.lineWidth = Math.max(1.5, 3 * s); x.setLineDash([Math.max(5, 10 * s), Math.max(4, 8 * s)]);
    for (const n of V.nodes) if (n.lane === 'sail') { x.beginPath(); x.moveTo(...at(home)); x.lineTo(...at(n)); x.stroke(); }
    x.setLineDash([]);
    this.labels = [];
    if (art) for (const v of V.veiled) this.bank(v.isle.map((q) => q * s));
    for (const n of V.nodes) this.land(n, ...at(n), r);
    for (const n of [...V.nodes].sort((a, b) => (b.id === this.sel) - (a.id === this.sel))) this.name(n, ...at(n), r);
  }
  /** Starseed Isle drawn small: a green isle and its Tree */
  blob(cx, cy, r) {
    const x = this.x;
    x.beginPath();
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, q = r * (1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5)); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.86); }
    x.fillStyle = C.isle; x.fill(); x.strokeStyle = C.tree; x.lineWidth = Math.max(1, r * 0.05); x.stroke();
  }
  /** the fog over a painted isle nobody has named yet: puffs that together hide the whole box [x, y, w, h] (px) */
  bank([bx, by, w, h]) {
    const x = this.x, flat = Math.max(0.6, Math.min(1, h / (w * 0.55)));   // (a low isle has a low bank)
    for (const [u, v, k] of BANK) { x.save(); x.translate(bx + u * w, by + v * h); x.scale(1, flat); this.puff(0, 0, k * w); x.restore(); }
  }
  /** one puff of fog round (cx, cy), q wide */
  puff(cx, cy, q) {
    const x = this.x;
    if (drawIcon(x, 'icons_hud:fog', cx, cy, q)) return;
    x.fillStyle = C.fog;
    for (const [dx, dy, k] of [[-0.24, 0.1, 0.38], [0.23, 0.15, 0.33], [0, -0.1, 0.3]]) { x.beginPath(); x.arc(cx + dx * q, cy + dy * q, k * q, 0, TAU); x.fill(); }
  }
  /** a land's roundel (or its coloured dot), the ring of what is found there, the fog over one that cannot be sailed to */
  land(n, cx, cy, r) {
    const x = this.x, on = n.id === this.sel;
    x.beginPath(); x.arc(cx, cy, r + 2.5, 0, TAU); x.fillStyle = C.cream; x.fill();
    if (!drawIcon(x, 'icons_lands:' + n.id, cx, cy, r * 2.1)) {
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = n.dot; x.fill();
      if (n.state === 'home') { x.beginPath(); x.arc(cx, cy, r * 0.42, 0, TAU); x.fillStyle = C.tree; x.fill(); }
    }
    const p = n.state === 'fog' ? null : landProgress(this.ctx.S, n.id);
    x.lineWidth = Math.max(2.5, r * 0.22);
    x.beginPath(); x.arc(cx, cy, r + 2.5, 0, TAU); x.strokeStyle = on ? C.gold : '#c79a64'; x.stroke();
    if (p != null && p > 0) { x.beginPath(); x.arc(cx, cy, r + 2.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p)); x.strokeStyle = C.ring; x.stroke(); }
    // (on the painting the isle he has heard of looks out of its bank)
    if (n.state === 'fog') this.puff(cx, cy + r * 0.3, Math.max(r * 3, this.ground === 'art' ? 170 * this.s : 0));
    if (on) { x.beginPath(); x.arc(cx, cy, n.state === 'fog' && this.ground === 'art' ? Math.max(r + 7, 66 * this.s) : r + 7, 0, TAU); x.strokeStyle = C.gold; x.lineWidth = 3; x.stroke(); }
    if (n.state !== 'fog') this.finds(n, cx, cy, r);
    if (this.ctx.here === n.id) {   // Pip is here
      const y = cy - r - 9;
      x.beginPath(); x.moveTo(cx, y + 6); x.lineTo(cx - 6, y - 4); x.lineTo(cx + 6, y - 4); x.closePath(); x.fillStyle = C.here; x.fill(); x.strokeStyle = C.cream; x.lineWidth = 1.5; x.stroke();
    }
  }
  /** what he has found there to travel by, beside the land: a bench on its right, its root-gate on its left */
  finds(n, cx, cy, r) {
    const x = this.x, F = landFinds(this.ctx.S, n.id), q = Math.max(9, r * 0.85);
    for (const [on, side, icon, glyph] of [[F.bench, 1, 'marker_bench', '@'], [F.gate, -1, 'marker_rootgate', '∩']]) {
      if (!on) continue;
      const px = cx + side * (r + q + 4), py = cy - r * 0.8;
      x.beginPath(); x.arc(px, py, q, 0, TAU); x.fillStyle = C.cream; x.fill(); x.strokeStyle = C.ink; x.lineWidth = 1.5; x.stroke();
      if (drawIcon(x, 'icons_hud:' + icon, px, py, q * 1.7)) continue;
      x.font = `700 ${Math.round(q * 1.2)}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = C.ink; x.fillText(glyph, px, py);
    }
  }
  /** a land's name under it, else over or beside it: never on another land or name, never off the chart */
  name(n, cx, cy, r) {
    const x = this.x, f = Math.max(12, Math.min(18, 30 * this.s));
    x.font = `700 ${f}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = x.measureText(n.name).width / 2 + 3, h = f / 2 + 2, gap = r + h + 6;
    const spots = [[0, gap], [0, -gap - 6], [w + r + 8, 0], [-w - r - 8, 0], [w * 0.7, gap], [-w * 0.7, gap]].map(([dx, dy]) => ({ x: Math.max(w + 2, Math.min(this.cw - w - 2, cx + dx)), y: cy + dy, w, h }));
    const free = (p) => p.y > h && p.y < this.ch - h && !this.labels.some((q) => Math.abs(q.x - p.x) < q.w + w && Math.abs(q.y - p.y) < q.h + h)
      && !this.view.nodes.some((m) => m !== n && Math.abs(m.x * this.s - p.x) < w + r && Math.abs(m.y * this.s - p.y) < h + r);
    const p = spots.find(free);
    if (!p) return;                 // no room: the caption names it once it is chosen
    this.labels.push({ ...p, id: n.id });
    x.lineWidth = 4; x.strokeStyle = 'rgba(255,246,226,0.92)'; x.strokeText(n.name, p.x, p.y);
    x.fillStyle = C.ink; x.fillText(n.name, p.x, p.y);
  }
}
