import Phaser from 'phaser';
import { SCENE } from '../config';

// Loads assets (none yet: placeholder art is coloured rectangles), then starts the title.
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE.Boot);
  }

  create(): void {
    this.scene.start(SCENE.Title);
  }
}
