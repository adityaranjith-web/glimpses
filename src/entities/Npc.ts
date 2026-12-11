import Phaser from 'phaser';
import { DEPTH } from '../config';
import type { NpcDef } from '../data/npcs';
import { STORY_SHEETS } from '../data/residents';
import { ensureAnims, playPose, sheetKey } from './anims';

// A story NPC: stands still, idles, blocks movement. Only present during the day.
export class Npc {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly prompt: Phaser.GameObjects.Text;
  timesTalked = 0;

  constructor(scene: Phaser.Scene, readonly def: NpcDef, x: number, y: number) {
    const sheet = STORY_SHEETS[def.id] ?? 'char5';
    ensureAnims(scene, sheet);
    this.sprite = scene.add.sprite(x, y, sheetKey(sheet), 4).setDepth(DEPTH.entity(y + 8));
    playPose(this.sprite, sheet, 'idle', 'down');
    scene.physics.add.existing(this.sprite, true);
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).setSize(10, 8).setOffset(3, 8);
    this.prompt = scene.add
      .text(x, y - 14, 'E', { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0', backgroundColor: '#262d2f', padding: { x: 2, y: 0 } })
      .setOrigin(0.5)
      .setDepth(DEPTH.dialogue - 1)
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
