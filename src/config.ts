// Shared constants. Internal resolution is fixed at 320x180 (see CLAUDE.md).
export const GAME_WIDTH = 320;
export const GAME_HEIGHT = 180;
export const TILE = 16;

export const SCENE = {
  Boot: 'Boot',
  Title: 'Title',
  Game: 'Game',
} as const;
