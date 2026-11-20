import Phaser from 'phaser';
import { DEPTH, Facing, PLAYER_SPEED, TILE } from '../config';
import { gameState } from '../systems/GameState';

const NOSE: Record<Facing, [number, number]> = { up: [0, -5], down: [0, 5], left: [-5, 0], right: [5, 0] };

// 16x16 placeholder player. Moves in 4 directions only (no diagonals) and remembers which way it faces.
export class Player {
  readonly sprite: Phaser.GameObjects.Rectangle;
  facing: Facing;
  private readonly nose: Phaser.GameObjects.Rectangle; // small mark on the facing edge
  private readonly body: Phaser.Physics.Arcade.Body;
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private readonly wasd: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

  constructor(scene: Phaser.Scene, x: number, y: number, facing: Facing = 'down') {
    this.facing = facing;
    this.sprite = scene.add.rectangle(x, y, TILE, TILE, 0xe8c36a).setDepth(10);
    this.nose = scene.add.rectangle(x, y, 4, 4, 0x6a4a1a).setDepth(11);
    scene.physics.add.existing(this.sprite);
    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(12, 12); // slightly smaller than the sprite so 2-tile doors are forgiving

    const kb = scene.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D') as typeof this.wasd;
    this.placeNose();
  }

  update(): void {
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;

    // Horizontal wins over vertical, so there are no diagonals.
    let vx = 0;
    let vy = 0;
    if (!gameState.inputLocked) {
      if (left !== right) {
        vx = left ? -PLAYER_SPEED : PLAYER_SPEED;
        this.facing = left ? 'left' : 'right';
      } else if (up !== down) {
        vy = up ? -PLAYER_SPEED : PLAYER_SPEED;
        this.facing = up ? 'up' : 'down';
      }
    }
    this.body.setVelocity(vx, vy);
    this.placeNose();
  }

  private placeNose(): void {
    const depth = DEPTH.entity(this.sprite.y + TILE / 2);
    this.sprite.setDepth(depth);
    this.nose.setDepth(depth + 0.001);
    const [nx, ny] = NOSE[this.facing];
    this.nose.setPosition(this.sprite.x + nx, this.sprite.y + ny);
  }
}
