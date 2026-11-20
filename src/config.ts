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
} as const;

// Asset keys
export const TILESET_IMAGE = 'tileset-image'; // the tileset.png texture
export const TILESET_NAME = 'placeholder'; // tileset name inside the Tiled JSON
export const CAMPUS_MAP = 'campus';
export const interiorKey = (id: string) => `interior_${id}`;
