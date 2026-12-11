// Shared constants. Internal resolution is fixed at 320x180 (see CLAUDE.md).
export const GAME_WIDTH = 320;
export const GAME_HEIGHT = 180;
export const TILE = 16;

// Keep in sync with PLAYER_SPEED in tools/generate-maps.mjs (it reports walking times).
export const PLAYER_SPEED = 70; // px/sec

// Debug helpers (T: skip to next day/night change) are only available in `npm run dev`.
export const DEBUG = import.meta.env.DEV;

export const SCENE = {
  Boot: 'Boot',
  Title: 'Title',
  Game: 'Game',
  Interior: 'Interior',
  Hud: 'Hud',
  Tape: 'Tape',
  Cutscene: 'Cutscene',
  Pause: 'Pause',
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

// Night lighting (px). Lights are drawn in 3 stepped rings so they look pixel-art, not smooth.
export const LIGHT = {
  nightAlpha: 0.93, // opacity of the night overlay at full darkness
  playerAmbient: 22, // radius of the small light around the player
  beamRadius: 34, // the player's torch circle...
  beamOffset: 28, // ...centred this far ahead in the facing direction
  diyaRadius: 24,
};

export type Facing = 'up' | 'down' | 'left' | 'right';

// Draw order. Map layers use 0-5; characters and props are y-sorted in between; then the night.
export const DEPTH = {
  entity: (bottomY: number) => 10 + bottomY / 100, // feet position decides who is in front
  dust: 790,
  night: 800,
  aboveNight: 801, // moths, firework sparks (they glow)
  dialogue: 900,
  minimap: 1000,
};

// Asset keys
export const TILESET_IMAGE = 'tileset-image'; // src/maps/tileset.png: logic tiles (collision, minimap)
export const TILESET_NAME = 'placeholder'; // its name inside the Tiled JSON
export const ART_TILES = 'campus-tiles'; // assets/placeholder/tiles/campus_tiles.png
export const ART_TILESET_NAME = 'campus_tiles';
export const DIYA_TILE = 88; // slot of the animated diya in campus_tiles (tools/lib/layout.mjs)
export const VISUAL_LAYERS = ['base', 'paths', 'courtyards', 'forest', 'decor', 'buildings'];
export const propKey = (name: string) => `prop-${name}`;
export const particleKey = (name: string) => `particle-${name}`;
export const CAMPUS_MAP = 'campus';
export const interiorKey = (id: string) => `interior_${id}`;
