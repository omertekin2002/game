// Keep local metre coordinates and pivots. Recentring the kit would unseat the lids.
import { packKits } from '../pack-kit.mjs';

const kits = {
  kit_village: ['pedestal', 'lamp', 'pot'],
  kit_chests: ['coin', 'coinLid', 'heart', 'heartLid'],
  prop_home_well: ['well'],
};

await packKits(process.argv[2], kits, {
  well: .005, coin: .0033, coinLid: .0033, heart: .0033, heartLid: .0033,
});
