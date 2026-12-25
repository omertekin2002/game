// The painted faces of the dialogue box (S-062; docs/roadmap/bible/art-audio.md#portraits): manifest `ui` keys portrait_<castId>
// (512², a face on a soft round ground). js/ui.js say() shows one for a `portrait` of that name; any other key is still a sprite or
// an atlas cell there. Without the art (?noassets, a 404) a disc in the character's own colour with the initial, in Fredoka.
import { Assets } from '../assets.js';

/** portrait key → [the disc's colour (the first of the cast entry's palette), the initial] */
export const FACES = {
  portrait_rollo: ['#5d7391', 'R'],
  portrait_puddle: ['#8a5a30', 'P'],   // (S-077: his acorn cap: his name reads on it, and not on the green of his skin)
  portrait_wick: ['#5a3d6b', 'W'],   // (S-088: her shawl; Flick's is her cap)
  portrait_flick: ['#2b2238', 'F'],
  portrait_kinako: ['#6b4a8c', 'K'],   // (S-092: his waistcoat)
  portrait_nell: ['#c2563f', 'N'],   // (her scarf: her name reads on it at 4.5:1, and her feathers are the box's own cream)
};
export const isFace = (key) => typeof key === 'string' && Object.hasOwn(FACES, key);

/** the box's inside for face `key` */
export function faceHtml(key) {
  const [col, ini] = FACES[key], u = Assets.url('ui', key);
  return `<b class="pdisc" style="background:${col}">${ini}</b>` + (u ? `<img class="pface" src="${u}" alt="" onerror="this.remove()">` : '');
}
