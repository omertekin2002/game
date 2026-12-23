// The `collect` in-page suite: the collectible kinds (docs/roadmap/bible/systems.md#collectibles; registered by js/debug/tests.js,
// loaded only with ?debug=1). Each kind's tests are in a file of their own:
//   js/debug/tests/letters.js      the Bottle Chain and the Lamp Logs (S-075a)
//   js/debug/tests/lighthouse.js   Pinch's Lighthouse inside, with the bottle shelf (S-075b)
import { letterTests } from './letters.js';
import { lighthouseTests } from './lighthouse.js';

export default function register(suite) {
  suite('collect', [...letterTests, ...lighthouseTests], { desc: 'collectibles: bottles and Lamp Logs, found, read and listed; Pinch\'s Lighthouse and its bottle shelf', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
