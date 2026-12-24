// Home's story beats that wait for the clock (module story-home, S-066; docs/roadmap/bible/story.md#I.6).
// bloomDusk: the first dusk after the bloom, which I.6 "Wenna Wakes" (js/content/scenes/home.js) waits for. It is set
// - as the running clock goes from day into dusk with the bloom's card closed (S.ending): a bloom that itself fell at dusk is given its evening,
//   and she wakes the next one (story decision 6);
// - at once on Continue, when a bloomed save opens at dusk or at night.
// Pip may be anywhere: the scene itself waits until he is in Sprout Village, at dusk or at night, with nothing going on.
import { apply, test, todBand } from './cond.js';

const dark = (hour) => { const b = todBand(hour); return b === 'dusk' || b === 'night'; };
/** may the first dusk come for save S at this hour (0..24): bloomed, not come yet, and it is dusk or night */
export const bloomDuskDue = (S, hour) => !!S && S.ending === true && !test(S, 'flag:bloomDusk') && dark(hour);

export default {
  name: 'story-home',
  attach(game) { this.game = game; this.dark = false; },
  hour() { return (this.game.S.tod || 0) * 24; },
  dusk() { if (bloomDuskDue(this.game.S, this.hour())) apply(this.game.S, 'set:bloomDusk'); },
  onSession() { this.dark = dark(this.hour()); this.dusk(); },
  afterStep() {
    const was = this.dark;
    this.dark = dark(this.hour());
    if (this.dark && !was) this.dusk();
  },
};
