import Phaser from 'phaser';
import { DEPTH, Facing, PLAYER_SPEED } from '../config';
import { PLAYER_SHEET } from '../data/residents';
import { gameState } from '../systems/GameState';
import { sfx } from '../systems/Sfx';
import { ensureAnims, playPose, sheetKey } from './anims';

// The player: a 16x16 animated sprite. Moves in 4 directions only (no diagonals).
export class Player {
  readonly sprite: Phaser.GameObjects.Sprite;
  facing: Facing;
  private readonly body: Phaser.Physics.Arcade.Body;
  private nextStep = 0;
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private readonly wasd: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

  constructor(scene: Phaser.Scene, x: number, y: number, facing: Facing = 'down') {
    this.facing = facing;
    ensureAnims(scene, PLAYER_SHEET);
    this.sprite = scene.add.sprite(x, y, sheetKey(PLAYER_SHEET), 4);
    scene.physics.add.existing(this.sprite);
    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(10, 8).setOffset(3, 8); // feet only, so you can walk close to walls

    const kb = scene.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D') as typeof this.wasd;
    this.refresh(false);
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
    // 8-bit footsteps
    const now = this.sprite.scene.time.now;
    if ((vx || vy) && now >= this.nextStep) {
      this.nextStep = now + 290;
      sfx.step(gameState.indoors);
    }
    this.refresh(vx !== 0 || vy !== 0);
  }

  private refresh(moving: boolean): void {
    playPose(this.sprite, PLAYER_SHEET, moving ? 'walk' : 'idle', this.facing);
    this.sprite.setDepth(DEPTH.entity(this.sprite.y + 8));
  }
}
