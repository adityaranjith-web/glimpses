import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config';
import { gameState } from './systems/GameState';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { InteriorScene } from './scenes/InteriorScene';
import { HudScene } from './scenes/HudScene';
import { TapeScene } from './scenes/TapeScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { PauseScene } from './scenes/PauseScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#000000',
  pixelArt: true, // nearest-neighbour, no smoothing
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false }, // top-down: no gravity
  },
  scene: [BootScene, TitleScene, GameScene, InteriorScene, HudScene, TapeScene, CutsceneScene, PauseScene],
});

// Dev-only handle for debugging in the browser console.
if (import.meta.env.DEV) Object.assign(window, { __game: game, __state: gameState });
