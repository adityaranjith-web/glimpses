import Phaser from 'phaser';
import { SCENE } from '../config';
import { gameState } from './GameState';

/** Stops every scene that belongs to playing (not Boot / Title), except the one calling (it is replaced by
 * its own scene.start next). */
export function stopPlay(scene: Phaser.Scene): void {
  for (const key of [SCENE.Game, SCENE.Interior, SCENE.Hud, SCENE.Tape, SCENE.Cutscene, SCENE.Pause]) {
    if (key === scene.scene.key) continue;
    if (scene.scene.isActive(key) || scene.scene.isPaused(key) || scene.scene.isSleeping(key)) scene.scene.stop(key);
  }
  gameState.paused = false;
  gameState.inputLocked = false;
  gameState.mapOpen = false;
  gameState.musicOverride = false;
}

/** A new game: the intro cutscene, then you arrive at the Main Gate at 11:40 PM (the arrival night). */
export function startNewGame(scene: Phaser.Scene, slot: number): void {
  gameState.reset();
  gameState.slot = slot;
  gameState.skipTo(23 * 60 + 40, 1);
  gameState.flags.arrivalNight = true;
  scene.scene.start(SCENE.Cutscene, { id: 'intro', next: { scene: SCENE.Game } });
}
