// The shipped home sky's colours by hour (S-027; js/sky-home.js re-exports them). Pure data with no imports: js/realms/palettes.js
// reads it, so the world worker's bundle carries this file and not the save rules and conditions of js/sky-home.js (S-064).
// hour, sky top, horizon, sun colour, sun intensity, hemi sky, hemi ground, hemi intensity (the fog colour is derived)
export const KEYS = [
  [0.0, 0x1c2a63, 0x3d4c8f, 0x9fb4ff, 0.6, 0x5f70bf, 0x343a5c, 1.3],
  [4.8, 0x1c2a63, 0x3d4c8f, 0x9fb4ff, 0.6, 0x5f70bf, 0x343a5c, 1.3],
  [6.0, 0x7a8fd8, 0xffb7c6, 0xffb48a, 1.4, 0xd6b6dd, 0x7a6670, 1.35],
  [7.6, 0x5aaef2, 0xd4f0fc, 0xfff1dc, 2.6, 0xd8ecff, 0x8a9a6a, 1.45],
  [16.4, 0x5aaef2, 0xd4f0fc, 0xfff1dc, 2.6, 0xd8ecff, 0x8a9a6a, 1.45],
  [16.9, 0x6aa6e6, 0xffe2b0, 0xffd49a, 2.3, 0xf0dcc0, 0x8a8a5a, 1.4],  // golden hour (art §5.5)
  [18.0, 0x7484cc, 0xffc890, 0xffc08a, 1.5, 0xe8ccc0, 0x7a6658, 1.35],
  [19.5, 0x2c3778, 0x6a5aa8, 0xb4a8ff, 0.75, 0x6a6ab8, 0x3a3456, 1.3],
  [24.0, 0x1c2a63, 0x3d4c8f, 0x9fb4ff, 0.6, 0x5f70bf, 0x343a5c, 1.3],
];
// cloud tint by hour (art §5.3), displayed colours
export const CLOUD = [[0, 0x7d89c4], [4.8, 0x7d89c4], [5.6, 0xffdcd4], [6.8, 0xffe4dc], [7.6, 0xffffff], [16.4, 0xffffff], [16.9, 0xfff2e0],
  [17.6, 0xffd8c8], [18.6, 0xffcfc0], [19.8, 0x7d89c4], [24, 0x7d89c4]];
// the water plane's colours (js/terrain.js buildWater; the deep colour is also the far sea, js/sky.js WATER_DEEP)
export const WATER = { deep: 0x1b86c8, shallow: 0x46dcd2, foam: 0xffffff };
