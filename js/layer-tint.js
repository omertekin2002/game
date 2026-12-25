// A land's ground before its paintings land (S-083): a palette's `tint` names the average colour each splat slot should have while
// its own texture is missing, and home's texture in that slot is multiplied to it (js/terrain.js), the grass cards follow it
// (js/perf/grass.js) and the map takes it (buildMapCanvas). A slot whose own art is loaded, and every palette without a tint, is
// left as it is.
import { Assets } from './assets.js';
import { HOME_LAYERS, hexOf } from './realms/palettes.js';

const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** average linear colour of a texture's image (null when it cannot be read): a compressed .ktx2 texture has no image to
 *  draw, its manifest entry's avg (userData.avg, the same mean of lin() over the file's pixels) stands in */
export function texAvg(tex) {
  if (tex && tex.userData && Array.isArray(tex.userData.avg) && tex.userData.avg.length === 3) return tex.userData.avg.slice();
  const img = tex && tex.image;
  if (!img) return null;
  try {
    let d;
    if (img.data && img.width) d = img.data;   // DataTexture (solid fallback)
    else {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, 16, 16);
      d = x.getImageData(0, 0, 16, 16).data;
    }
    const a = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < d.length; i += 4) { a[0] += lin(d[i]); a[1] += lin(d[i + 1]); a[2] += lin(d[i + 2]); n++; }
    return n ? a.map((v) => v / n) : null;
  } catch (e) { return null; }
}

/** '#rrggbb' → [r, g, b] 0-255 | null */
const rgb = (v) => { const h = hexOf(v); return h == null ? null : [(h >> 16) & 255, (h >> 8) & 255, h & 255]; };
/** the average colour (linear) palette P asks of `slot` ('grass' … 'rock', 'cliff'), or null */
export function tintOf(P, slot) { const c = P && P.tint && rgb(P.tint[slot]); return c ? c.map(lin) : null; }
/** what to multiply texture `tex` (home's, in `slot`) by so that it averages what P asks → [r, g, b]; [1, 1, 1] without a tint */
export function slotTint(P, slot, tex) {
  const want = tintOf(P, slot), have = want && texAvg(tex);
  return have ? want.map((v, i) => Math.min(6, v / Math.max(0.004, have[i]))) : [1, 1, 1];
}
/** the map's colour of each splat slot (0-255), P's own, or null (home's) */
export function mapColours(P) {
  const L = P && P.tint ? HOME_LAYERS.map((k) => rgb(P.tint[k])) : null;
  return L && L.every(Boolean) ? L : null;
}
