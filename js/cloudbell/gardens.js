// One description for the walkable islands, their art, and the map. In the
// gardens, a saved visit is independent of the Starseeds and main quest.
export const PASS = 'skyride.pass';
export const SONG = 'cloudbell.song';
export const HARP = { id: 'harp', x: 0, z: 0, r: 13.6, y: 10.5, name: 'Star harp', color: 0xffb13e };
export const DOCK = { id: 'dock', x: 0, z: 29, r: 8.6, y: 8, name: 'Sprout Village', color: 0x28b6be };
export const BELLS = [
  { id: 'peach', x: -30, z: 0, r: 8.8, y: 11.7, color: 0xff6255, name: 'Peach bell', note: 0 },
  { id: 'iris', x: 0, z: -32, r: 9.9, y: 14.2, color: 0x9774f0, name: 'Iris bell', note: 4 },
  { id: 'mint', x: 30, z: 0, r: 8.6, y: 9.4, color: 0x25cbbc, name: 'Mint bell', note: 7 },
];
export const ISLANDS = [HARP, DOCK, ...BELLS];
export const HOME = { x: DOCK.x, z: DOCK.z + 4.1 };
export const flag = b => 'cloudbell.' + b.id;
export const rung = S => BELLS.filter(b => S.flags[flag(b)]).length;
export const plazaRadius = island => island === HARP ? 7.78 : 4.75;

// Signed distance to the nearest avenue edge or circular mosaic. The
// garden paths, footfalls and planted borders use the same measurements.
export function pavingDistance(x, z) {
  const I = x < -HARP.r ? BELLS[0] : x > HARP.r ? BELLS[2]
    : z < -HARP.r ? BELLS[1] : z > HARP.r ? DOCK : HARP;
  const dx = x - I.x, dz = z - I.z;
  const circle = Math.hypot(dx, dz) - plazaRadius(I);
  if (I.x * dx + I.z * dz > 0) return circle;
  return Math.min(circle, (I === HARP ? Math.min(Math.abs(x), Math.abs(z)) : Math.abs(I.x ? dz : dx)) - 1.99);
}

// Guide the player over the bridges. Once a bell is lit, the next bridge
// is on the central island, even if the next instrument is closer in XZ.
export function gardenGoal(S, pl) {
  const count = rung(S);
  const next = BELLS.find(b => !S.flags[flag(b)]);
  const finished = S.flags[SONG];
  const goal = finished ? HOME : next || HARP;
  const text = finished ? 'Return to Sprout Village' : next ? 'Ring the bells · ' + count + '/3' : 'Play the star harp';
  const short = finished ? DOCK.name : goal.name;
  const across = pl && (Math.abs(pl.x) > HARP.r || Math.abs(pl.z) > HARP.r)
    && Math.hypot(pl.x - goal.x, pl.z - goal.z) > Math.hypot(pl.x, pl.z);
  const target = across ? HARP : goal;
  return { id: 'quest-cloudbell-' + (target.id || 'home'), text, short: across ? HARP.name : short, x: target.x, z: target.z };
}
