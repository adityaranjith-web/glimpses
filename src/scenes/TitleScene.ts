import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, SCENE } from '../config';
import { gameState } from '../systems/GameState';
import { homeStart } from '../systems/places';
import { applySave, loadSave } from '../systems/SaveSystem';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super(SCENE.Title);
  }

  async create(): Promise<void> {
    this.cameras.main.setBackgroundColor('#262d2f');
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 24, 'GLIMpses', { fontFamily: 'monospace', fontSize: '32px', color: '#83b3b0' })
      .setOrigin(0.5);

    const save = await loadSave();
    const lines = save ? `Enter  Continue (Day ${save.day})\nN  New game` : 'Press Enter';
    const prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30, lines, { fontFamily: 'monospace', fontSize: '10px', color: '#7e8d87', align: 'center' })
      .setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });

    const kb = this.input.keyboard!;
    const newGame = () => {
      gameState.reset(); // Day 1, 8:00 AM at the Main Gate
      this.scene.start(SCENE.Game);
    };
    kb.once('keydown-ENTER', () => {
      if (!save) return newGame();
      applySave(save);
      this.scene.start(SCENE.Interior, homeStart(this)); // continue in your room
    });
    if (save) kb.once('keydown-N', newGame);
  }
}
