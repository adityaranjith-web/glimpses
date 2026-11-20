import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, SCENE } from '../config';
import { gameState } from '../systems/GameState';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super(SCENE.Title);
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#08060c');

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, 'GLIMpses', {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#d8d2e8',
      })
      .setOrigin(0.5);

    const prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30, 'Press Enter', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#8a8498',
      })
      .setOrigin(0.5);

    this.tweens.add({ targets: prompt, alpha: 0.2, duration: 900, yoyo: true, repeat: -1 });

    this.input.keyboard?.once('keydown-ENTER', () => {
      gameState.reset(); // new game: Day 1, 8:00 AM
      this.scene.start(SCENE.Game);
    });
  }
}
