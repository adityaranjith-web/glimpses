import Phaser from 'phaser';
import { PLAYER_SPEED, TILE } from '../config';

// 16x16 placeholder player. Moves in 4 directions only (no diagonals).
export class Player {
  readonly sprite: Phaser.GameObjects.Rectangle;
  private readonly body: Phaser.Physics.Arcade.Body;
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private readonly wasd: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.sprite = scene.add.rectangle(x, y, TILE, TILE, 0xe8c36a).setDepth(10);
    scene.physics.add.existing(this.sprite);
    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(12, 12); // slightly smaller than the sprite so 2-tile doors are forgiving

    const kb = scene.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D') as typeof this.wasd;
  }

  update(): void {
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;

    // Horizontal wins over vertical, so there are no diagonals.
    let vx = 0;
    let vy = 0;
    if (left !== right) vx = left ? -PLAYER_SPEED : PLAYER_SPEED;
    else if (up !== down) vy = up ? -PLAYER_SPEED : PLAYER_SPEED;
    this.body.setVelocity(vx, vy);
  }
}
