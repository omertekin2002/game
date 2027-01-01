// Generated UI icons (manifest section "ui": icon_*, act_*, pic_*) as DOM images and canvas sources. Every key may be
// missing or 404: html() then returns the fallback glyph, draw() returns false and the caller draws its own shape.
// A key may name one cell of an atlas as 'sheet:cell' (S-037b): sheet is a `ui` manifest key with an `atlas` JSON
// ({ cells: { name: { x, y, w, h } }, size: [W, H] }, the tools/pack_atlas.py format), e.g. 'icons_journal:tab_quests'.
// iconHtml draws the cell as a CSS background scaled to the icon box once the sheet's JSON and image have loaded (each
// sheet is fetched once and cached; boxes built while it loads show the fallback and fill in place when it arrives).
// 'sprites:<key>' is a whole sprite. When the sheet is absent (no such key, ?noassets, a 404) or has no such cell, the
// cell name resolves as a whole key (iconUrl), else the fallback glyph shows.
import { Assets } from '../assets.js';
import { spriteUrl } from '../core.js';
import { esc } from './keys.js';
export { CELL_GLYPH } from '../realms/fallbacks.js';   // S-052b: an atlas cell's own glyph (the item-get portraits)

const cache = new Map();   // key → HTMLImageElement | null (failed / absent)
/** URL of a ui key, else of a sprite key (potion, coin, boss_*), else null */
export function iconUrl(key) { return Assets.url('ui', key) || spriteUrl(key) || null; }
/** a loaded image for canvas drawing, or null (starts loading on first ask) */
export function iconImg(key) {
  let im = cache.get(key);
  if (im === undefined) {
    const u = iconUrl(key);
    if (!u) { cache.set(key, null); return null; }
    im = new Image();
    im.decoding = 'async';
    im.onerror = () => cache.set(key, null);
    im.src = u;
    cache.set(key, im);
  }
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}
/** iconImg, asked for once more when it had failed: for a picture of a land's bundle, on every visit */
export function iconAgain(key) { if (cache.get(key) === null) cache.delete(key); return iconImg(key); }
/** 'ok' (loaded) | 'loading' | 'none' (absent or failed) */
export function iconState(key) { iconImg(key); const im = cache.get(key); return !im ? 'none' : im.complete && im.naturalWidth > 0 ? 'ok' : 'loading'; }
/** wait until an icon's image can be drawn, or has failed → iconImg(key) */
export function iconReady(key) { iconImg(key); const im = cache.get(key), done = () => iconImg(key); return im ? im.decode().then(done, done) : Promise.resolve(null); }
/** draw an icon (a key or an atlas cell, 'sheet:cell') centred at (cx, cy) with size s on a 2D context; false when it is not
 *  available (draw a fallback) */
export function drawIcon(x, key, cx, cy, s) {
  const sp = splitKey(key);
  if (sp && sp[0] !== 'sprites') {
    const r = loadSheet(sp[0]), c = r.state === 'ok' && Object.hasOwn(r.atlas.cells, sp[1]) ? r.atlas.cells[sp[1]] : null;
    if (c) x.drawImage(r.img, c.x, c.y, c.w, c.h, cx - s / 2, cy - s / 2, s, s);
    return !!c;
  }
  const im = iconImg(key);
  if (!im) return false;
  x.drawImage(im, cx - s / 2, cy - s / 2, s, s);
  return true;
}

// ------------------------------------------------------------------ atlas cells ('sheet:cell')
const sheets = new Map();   // sheet key → { state: 'loading' | 'ok' | 'none', atlas, url, done }
/** 'sheet:cell' → [sheet, cell], or null for a plain key */
export function splitKey(key) {
  const i = typeof key === 'string' ? key.indexOf(':') : -1;
  return i > 0 && i < key.length - 1 ? [key.slice(0, i), key.slice(i + 1)] : null;
}
/** start loading an atlas sheet (idempotent) → its cache record. Absent, not an atlas, or failed: state 'none' */
export function loadSheet(sheet) {
  let r = sheets.get(sheet);
  if (r) return r;
  const e = Assets.entry('ui', sheet);
  r = { state: 'none', atlas: null, url: null, img: null, done: null };
  sheets.set(sheet, r);
  if (!e || !e.src || !e.atlas || typeof fetch !== 'function' || typeof Image === 'undefined') return r;
  r.state = 'loading'; r.url = e.src;
  const img = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('image')); im.src = e.src; });
  const json = fetch(e.atlas).then((x) => { if (!x.ok) throw new Error(String(x.status)); return x.json(); });
  r.done = Promise.all([json, img]).then(([a, im]) => {
    if (!a || !a.cells || typeof a.cells !== 'object' || !Array.isArray(a.size)) throw new Error('bad atlas');
    r.atlas = a; r.img = im; r.state = 'ok';
  }).catch((err) => {
    r.state = 'none';
    Assets.missing.push('ui.' + sheet + ' atlas (' + (err && err.message) + ')');
  }).then(() => settle(sheet));
  return r;
}
/** a sheet's state: 'ok' (JSON and image loaded) | 'loading' | 'none'; the first ask starts loading it */
export const sheetState = (sheet) => loadSheet(sheet).state;
/** wait until a sheet has loaded or failed → its state */
export async function sheetReady(sheet) { const r = loadSheet(sheet); if (r.done) await r.done; return r.state; }
/** the inline CSS that shows one cell of a loaded sheet filling its box, or null (not loaded, or no such cell) */
export function cellStyle(sheet, cell) {
  const r = sheets.get(sheet), c = r && r.state === 'ok' && Object.hasOwn(r.atlas.cells, cell) ? r.atlas.cells[cell] : null;
  if (!c || !(c.w > 0 && c.h > 0)) return null;
  const [W, H] = r.atlas.size, pct = (v) => +(v * 100).toFixed(4) + '%';
  const px = W > c.w ? c.x / (W - c.w) : 0, py = H > c.h ? c.y / (H - c.h) : 0;
  return `background-image:url(${r.url});background-size:${pct(W / c.w)} ${pct(H / c.h)};background-position:${pct(px)} ${pct(py)}`;
}
const imgTag = (u) => (u ? `<img src="${u}" alt="" draggable="false" onerror="this.parentNode.classList.add('noimg');this.remove()">` : '');
/** an icon box's picture for key with nothing pending: an atlas cell, an <img>, or '' (the fallback shows) */
function picture(key) {
  const sp = splitKey(key);
  if (!sp) return imgTag(iconUrl(key));
  const [sheet, cell] = sp;
  if (sheet === 'sprites') return imgTag(spriteUrl(cell));
  const st = cellStyle(sheet, cell);
  return st ? `<i class="icell" style="${st}"></i>` : imgTag(iconUrl(cell));
}
/** fill the boxes built while sheet was loading */
function settle(sheet) {
  if (typeof document === 'undefined') return;
  for (const el of document.querySelectorAll('.ico.iwait')) {
    const sp = splitKey(el.dataset.ikey);
    if (!sp || sp[0] !== sheet) continue;
    el.classList.remove('iwait');
    const h = picture(el.dataset.ikey);
    if (h) { el.classList.remove('noimg'); el.insertAdjacentHTML('afterbegin', h); }
  }
}
/** an icon box for key ('key', 'sheet:cell' or 'sprites:key') with a text fallback that shows while the picture is
 *  absent, loading or failed */
export function iconHtml(key, fallback = '', cls = '') {
  const fb = `<span class="ifb">${esc(fallback)}</span>`;
  const sp = splitKey(key);
  if (sp && sp[0] !== 'sprites' && loadSheet(sp[0]).state === 'loading') return `<span class="ico ${cls} noimg iwait" data-ikey="${esc(key)}">${fb}</span>`;
  const h = picture(key);
  return `<span class="ico ${cls}${h ? '' : ' noimg'}">${h}${fb}</span>`;
}
/** Wenna's place where a portrait would be (S-065): a gold leaf, painted (ui.portrait_wenna) or, without the picture, drawn. She has no portrait */
export const leafHtml = () => { const u = Assets.url('ui', 'portrait_wenna'); return (u ? `<img class="wleaf" src="${u}" alt="" draggable="false" onerror="this.remove()">` : '') + LEAF; };
const LEAF = '<svg class="wleaf" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 40C5 21 17 7 42 6c1 25-13 36-31 32" fill="#f0c95a" stroke="#a8792e" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 42C14 31 22 22 34 14M17 29l1-9M24 22l9 1M14 34l11-1" fill="none" stroke="#a8792e" stroke-width="2" stroke-linecap="round"/></svg>';
/** warm the browser cache for icons shown later (compass, map, touch buttons); a 'sheet:cell' key loads its sheet */
export function preloadIcons(keys) { for (const k of keys) { const sp = splitKey(k); if (sp && sp[0] !== 'sprites') loadSheet(sp[0]); else iconImg(sp ? sp[1] : k); } }
