// The keepsakes of every land but home (S-082b; docs/roadmap/bible/systems.md#collectibles, #ids). Home's four are SECRETS in
// js/data.js, whose `secrets` rules serve these too: found once, 25 gems, in the save as S.secrets['<realm>:k<n>']. Pure data.
// A land's finds step adds its four rows here, in the order of its shelf (js/content/nook.js KEEPSAKE_SHELVES), and puts each in the
// world as a W.secrets record { id, x, z, rot? } (js/realms/dress.js dressKit fills in the rest):
//   { id: '<realm>:k<n>', name, verb: 'Look' | 'Open', label, gems: 25, lines: [id, id?], model?, keep? }
//   name: the box's name plate and its row in Field Notes; label: the prompt ('Look · Something waxy': the name stays a surprise);
//   name, label and lines are text ids (js/text/en), in a table that is loaded at home as well: the shelf and Field Notes are there;
//   model: a builder of js/props.js SECRET_MODELS other than the id's own; keep: stays in the world once found, opened.
import { SECRET_IDS } from './registry.js';

/** a land's `n` keepsakes: text ids <short>.keep.k<n>.name / .label / .1 / .2 */
const land = (realm, short, n) => Array.from({ length: n }, (_, i) => { const t = `${short}.keep.k${i + 1}`; return { id: `${realm}:k${i + 1}`, name: t + '.name', verb: 'Look', label: t + '.label', gems: 25, lines: [t + '.1', t + '.2'] }; });

export const KEEPSAKES = [
  // the sandbox's, to test with: a debug realm, so no player ever counts it
  { id: 'sandbox:k1', name: 'ui.sandbox.keep.name', verb: 'Look', label: 'ui.sandbox.keep.label', gems: 25, lines: ['ui.sandbox.keep.1', 'ui.sandbox.keep.2'], model: 'pouch' },
  ...land('duskwick', 'cc', 4),   // S-086a: round the backs of its four landmarks
];
for (const k of KEEPSAKES) SECRET_IDS.add(k.id);

/** the KEEPSAKES row with this id, or null */
export const landKeepsake = (id) => KEEPSAKES.find((k) => k.id === id) || null;
/** the realm a keepsake belongs to: home's have bare ids */
export const keepsakeRealm = (id) => (id.includes(':') ? id.slice(0, id.indexOf(':')) : 'home');
