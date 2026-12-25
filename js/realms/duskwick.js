// Duskwick's sound (S-085; docs/roadmap/bible/art-audio.md#track-data and #ambience): pure data for its REALMS row, handed to G.audio before the
// land is first built (js/realms/manager.js registerRealmAudio). A dusk theme in B flat whose signature voice is the marimba, and two ambience
// beds: the town over the water and every other shore. Until the Tower's lamp burns again (REALMS.duskwick.lit) the land is dim: the
// theme plays at layer 0, without the marimba, and the town's bed at the rates of its `dim` row (js/game.js updateMusic, js/audio-bus.js)

export const TRACKS = {
  duskwick: {
    bpm: 96, bpb: 4, sp: 8, swing: 0.2, rev: 0.3,
    chords: 'Bb Gm Eb F Bb Dm Eb F Gm Eb Bb F Eb F Bb Bb',
    melody: [
      'D5:1 F5:1 Bb5:2 F5:1 D5:1 F5:2', 'D5:1 G5:1 Bb5:2 A5:1 G5:1 D5:2',
      'Eb5:1 G5:1 Bb5:2 G5:2 Eb5:2', 'F5:2 A5:2 C6:3 -:1',
      'D6:1 C6:1 Bb5:2 F5:2 D5:2', 'F5:1 A5:1 D6:2 C6:1 A5:1 F5:2',
      'G5:2 Bb5:2 Eb6:2 D6:1 C6:1', 'C6:4 A5:2 -:2',
      'Bb5:1 D6:1 G6:2 F6:1 D6:1 Bb5:2', 'G5:2 Bb5:1 Eb6:1 D6:2 Bb5:2',
      'F5:1 Bb5:1 D6:2 F6:2 D6:2', 'C6:2 A5:2 F5:2 -:2',
      'Eb6:2 D6:1 C6:1 Bb5:2 G5:2', 'A5:2 C6:2 F6:2 Eb6:2',
      'D6:3 C6:1 Bb5:4', 'F5:2 D5:2 Bb4:2 -:2',
    ],
    lead: 'pluck', leadVol: 0.7, lead2: 'marimba', lead2Vol: 1, layers: { lead2: 1 }, startLayer: 0,
    bass: { pat: 'r . . f r . f .', voice: 'bassSoft', vol: 0.85 },
    comp: { pat: '1 . 3 . 2 . 3 .', voice: 'harp', vol: 0.35, oct: 1 },
    pad: { voice: 'pad', vol: 0.4 },
    perc: [{ pat: '. . x . . . x .', vol: 0.35 }, { pat: 'w . . w . . w .', vol: 0.3 }], sparkle: true,
  },
};

export const BEDS = {
  duskwick_town: { waves: [480, 0.07], wind: [520, 0.6, 0.03, 0.02], ev: [['ambMoth', 0.3, 1], ['ambBird', 0.2, 0], ['ambChime', 0.03, -1]], dim: { ev: 0.3 } },
  duskwick_shore: { waves: [520, 0.1], wind: [450, 0.6, 0.04, 0.03], ev: [['ambGull', 0.08, 0], ['ambCricket', 0.3, 1], ['ambBubble', 0.1, -1]] },
};
