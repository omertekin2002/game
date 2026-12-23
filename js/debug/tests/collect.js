// The `collect` in-page suite: the collectible kinds (docs/roadmap/bible/systems.md#collectibles; registered by js/debug/tests.js,
// loaded only with ?debug=1). Each kind's tests are in a file of their own:
//   js/debug/tests/letters.js   the Bottle Chain and the Lamp Logs (S-075a)
import { letterTests } from './letters.js';

export default function register(suite) {
  suite('collect', [...letterTests], { desc: 'collectibles: bottles and Lamp Logs, found, read and listed', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
