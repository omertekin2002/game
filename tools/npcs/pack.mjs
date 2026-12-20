import { packKits } from '../pack-kit.mjs';

await packKits(process.argv[2], {
  kit_npc_mole: ['digby_body', 'digby_head', 'digby_armL', 'digby_armR'],
  kit_npc_frog: ['ribbit_body', 'ribbit_head', 'ribbit_armL', 'ribbit_armR'],
  kit_npc_bunny: ['clover_body', 'clover_head', 'clover_armL', 'clover_armR'],
  kit_npc_owl: ['hoot_body', 'hoot_head', 'hoot_armL', 'hoot_armR'],
});
