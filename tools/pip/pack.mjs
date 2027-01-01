import { packKits } from '../pack-kit.mjs';

await packKits(process.argv[2], {
  kit_pip: ['tailoring', 'sleeve', 'fist', 'paw', 'potion', 'steelTP', 'shinyTP', 'steelFP', 'shinyFP'],
});
