import { packKits } from '../pack-kit.mjs';

await packKits(process.argv[2], {
  kit_pip: ['tailoring', 'sleeve', 'steelTP', 'shinyTP', 'steelFP', 'shinyFP'],
});
