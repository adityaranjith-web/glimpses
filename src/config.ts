// Shared constants. Internal resolution is fixed at 320x180 (see CLAUDE.md).
export const GAME_WIDTH = 320;
export const GAME_HEIGHT = 180;
export const TILE = 16;

// Keep in sync with PLAYER_SPEED in tools/generate-maps.mjs (it reports walking times).
export const PLAYER_SPEED = 70; // px/sec

// Debug helpers (minimap on M) are only available in `npm run dev`.
export const DEBUG = import.meta.env.DEV;

export const SCENE = {
  Boot: 'Boot',
  Title: 'Title',
  Game: 'Game',
  Interior: 'Interior',
  Hud: 'Hud',
} as const;

// In-game clock. All times are minutes since midnight.
export const CLOCK = {
  startMinutes: 8 * 60, // Day 1 begins at 8:00 AM
  duskStart: 21 * 60, // light starts fading
  nightStart: 23 * 60, // 11 PM
  nightEnd: 5 * 60, // 5 AM: surviving until here ends the night
  dayMinutesPerSecond: 3, // 1 real second = 3 in-game minutes by day
  nightMinutesPerSecond: 1, // ... and 1 in-game minute at night (a night lasts 6 real minutes)
};

// Flashlight (px). Each ring is a visibility step, so the light looks pixel-art rather than smooth.
export const LIGHT = {
  beamOffset: 30, // distance from the player to the centre of the beam circle
  beam: [30, 46, 58], // radii of the clear / dim / faint rings
  ambient: [12, 18, 24], // small light around the player
  darkness: 0.97, // opacity of the night overlay
};

export const lightKey = (facing: Facing) => `light-${facing}`;
export type Facing = 'up' | 'down' | 'left' | 'right';

// Asset keys
export const TILESET_IMAGE = 'tileset-image'; // the tileset.png texture
export const TILESET_NAME = 'placeholder'; // tileset name inside the Tiled JSON
export const CAMPUS_MAP = 'campus';
export const interiorKey = (id: string) => `interior_${id}`;
