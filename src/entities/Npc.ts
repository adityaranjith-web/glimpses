import Phaser from 'phaser';
import { TILE } from '../config';
import type { NpcDef } from '../data/npcs';

// Placeholder NPC: a coloured 16x16 rectangle that blocks movement. Only present during the day.
export class Npc {
  readonly sprite: Phaser.GameObjects.Rectangle;
  readonly prompt: Phaser.GameObjects.Text;
  timesTalked = 0;

  constructor(scene: Phaser.Scene, readonly def: NpcDef, x: number, y: number) {
    this.sprite = scene.add.rectangle(x, y, TILE, TILE, def.color).setDepth(9).setStrokeStyle(1, 0x000000, 0.5);
    scene.physics.add.existing(this.sprite, true);
    this.prompt = scene.add
      .text(x, y - 14, 'E', { fontFamily: 'monospace', fontSize: '8px', color: '#ffffff', backgroundColor: '#120e1c', padding: { x: 2, y: 0 } })
      .setOrigin(0.5)
      .setDepth(12)
      .setVisible(false);
  }

  get present(): boolean {
    return this.sprite.visible;
  }

  setPresent(present: boolean): void {
    if (present === this.sprite.visible) return;
    this.sprite.setVisible(present);
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).enable = present;
    if (!present) this.prompt.setVisible(false);
  }
}
