// Tile ids inside assets/placeholder/tiles/campus_tiles.png (16 columns of 16x16 tiles).
// Shared by generate-art.mjs (draws them) and generate-maps.mjs (places them). If you redraw the
// sheet by hand, keep tiles in these slots.
//
// Corner masks (wang corners): TL = 1, TR = 2, BR = 4, BL = 8. Mask 0 = empty.

export const SHEET_COLUMNS = 16;
export const SHEET_ROWS = 6;

export const T = {
  grass: [0, 1, 2, 3], // base variants (common -> rare)
  tuftA: 4, // 4-frame animation 4..7
  tuftB: 8, // 4-frame animation 8..11
  flowers: [12, 13],
  leaves: [14, 15],
  path: (mask) => 15 + mask, // 16..30
  corridorFloor: 31,
  court: (mask) => 31 + mask, // 32..46
  interiorFloor: 47,
  forest: (mask) => 47 + mask, // 48..62
  stoneFloor: 63,
  roof: (mask) => 63 + mask, // 64..78
  roofCap: 79, // a building cell with no roof neighbours
  facadeLeft: 80,
  facadeMid: 81,
  facadeWindow: 82,
  facadeRight: 83,
  facadeSingle: 84,
  doorLeft: 85, // south-facing door, left half
  doorRight: 86,
  doorSide: 87, // any other doorway, seen from above
  diya: 88, // 4-frame animation 88..91
};

export const ANIMATIONS = [
  { tile: T.tuftA, frames: [4, 5, 6, 5], duration: 260 },
  { tile: T.tuftB, frames: [8, 9, 10, 11], duration: 340 },
  { tile: T.diya, frames: [88, 89, 90, 91], duration: 110 },
];

export const PROPS = {
  bench: { w: 32, h: 16, foot: [2, 1], solid: true },
  bicycle_teal: { w: 16, h: 16, foot: [1, 1], solid: true },
  bicycle_red: { w: 16, h: 16, foot: [1, 1], solid: true },
  notice_board: { w: 32, h: 32, foot: [2, 1], solid: true },
  chappals: { w: 16, h: 16, foot: [1, 1], solid: false },
  clothesline: { w: 48, h: 32, foot: [3, 1], solid: false },
  potted_plant: { w: 16, h: 24, foot: [1, 1], solid: true },
  streetlamp: { w: 16, h: 32, foot: [1, 1], solid: true, light: { radius: 44, dy: -26, warm: true } },
  bed: { w: 32, h: 16, foot: [2, 1], solid: true }, // your bed in your hostel room: sleep here
  tv: { w: 16, h: 24, foot: [1, 1], solid: true }, // insert floppy disks here
  floppy: { w: 10, h: 10, foot: [1, 1], solid: false }, // night pickup (placed via the items layer)
  bucket: { w: 16, h: 16, foot: [1, 1], solid: true }, // bath: bucket and mug
  mess_table: { w: 32, h: 16, foot: [2, 1], solid: true },
  serving_counter: { w: 48, h: 24, foot: [3, 1], solid: true }, // breakfast
};
