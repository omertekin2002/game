// The act cards (S-067; docs/roadmap/bible/story.md#act-cards): what the shipped ending overlay (js/ui.js openEnding) says at the end of an act. Pure data. et: the
// title, es: the line under it, ex: a last line over "Press any button to continue." ('' for none), art: its painting (manifest `ui`). A card ships in the
// release that has the content behind it: act2 to true come with S-165 and later.
export const ACT_CARDS = {
  act1: { et: '✿ Starseed Isle is blooming again! ✿', es: 'End of Act One · The Sneeze', ex: 'But far across the water, the lights are going out...', art: 'ending_art' },
};
