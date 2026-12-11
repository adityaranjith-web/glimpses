import Phaser from 'phaser';
import { DEPTH } from '../config';

// A small floating "E  Sleep" style hint above something you can use.
export class Prompt {
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.text = scene.add
      .text(0, 0, '', { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0', backgroundColor: '#262d2f', padding: { x: 2, y: 0 } })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.dialogue - 1)
      .setVisible(false);
  }

  show(x: number, y: number, label: string): void {
    this.text.setText(`E  ${label}`).setPosition(Math.round(x), Math.round(y)).setVisible(true);
  }

  hide(): void {
    this.text.setVisible(false);
  }
}
