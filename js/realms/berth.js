// A land's own jetty (S-081; docs/roadmap/bible/systems.md#travel, atlas-isles.md): where the Dandelion lies, her portal on the bollard and Nell beside it. No
// Three.js, no DOM: a recipe's postPasses() calls it with the coordinates its atlas gives, and nothing the land's frozen print holds is touched (portals, spots and
// berths are not in it; the grids are done by then).
//  addBerth(W, { boat: [x, z, bearing of her bow], bollard: [x, z], y (of the deck or the ground it stands on), nell: [x, z, bearing she looks], drawn: false when
//    no deck of the land draws the bollard })
//  addBazaar(W, { boat: [x, z, bearing of her bow], tie: [x, z] (the bollard), y }): Kinako's Floating Bazaar (S-092): W.bazaar, what js/bazaar-mod.js moors while he is in (js/content/bazaar.js). Its
//    solid is for the third-person camera alone: nobody can get at the hull from the planks.
//  Every other field of the record: js/sail-mod.js. `<land>:jetty` leads to no realm: it opens the sea chart. `<land>:spot-nell`: js/content/folk.js (`ferry`)
import { PORTAL_R } from '../content/portals.js';

const facingOf = (deg) => Math.PI - (deg * Math.PI) / 180;
/** the bollard: its height (m), and where Use aims at on it */
const TOP = 0.5, AIM = 0.35;

export function addBerth(W, { boat, bollard, y, nell, drawn = true }) {
  const id = W.realm, [bx, bz] = bollard;
  W.portals.push({ id: id + ':jetty', x: bx, y, z: bz, r: PORTAL_R, facing: facingOf(boat[2]), to: null, how: 'sail', verb: 'Sail', name: 'the Dandelion', needs: null, locked: null, bundle: null, back: W.R.arrive, aim: AIM, h: TOP + 0.3 });
  (W.spots = W.spots || []).push({ id: id + ':spot-nell', x: nell[0], y, z: nell[1], rot: facingOf(nell[2]) });
  W.berth = { id: id + ':boat', x: boat[0], y: 0, z: boat[1], rot: facingOf(boat[2]), solid: { hx: 0.8, hz: 2.4, h: 1.2 }, tie: { x: bx, y: y + 0.1, z: bz }, bollard: !drawn };
  return W;
}

export function addBazaar(W, { boat, tie, y }) {
  W.bazaar = { id: W.realm + ':bazaar', x: boat[0], y: 0, z: boat[1], rot: facingOf(boat[2]) - Math.PI / 2, solid: { hx: 6.1, hz: 2.6, h: 3.4, body: false }, tie: { x: tie[0], y: y + 0.4, z: tie[1] } };   // (her model lies along x)
  return W;
}
