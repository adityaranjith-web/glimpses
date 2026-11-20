import Phaser from 'phaser';
import { TILE, SCENE } from '../config';

const ROOM_W = 30; // tiles
const ROOM_H = 20; // tiles
const SPEED = 70; // px/sec

export class GameScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

  constructor() {
    super(SCENE.Game);
  }

  create(): void {
    const worldW = ROOM_W * TILE;
    const worldH = ROOM_H * TILE;
    this.cameras.main.setBackgroundColor('#1a1620');
    this.physics.world.setBounds(0, 0, worldW, worldH);

    // Floor
    this.add.rectangle(0, 0, worldW, worldH, 0x2a2433).setOrigin(0);

    // Walls: outer border plus a few inner blocks (tile coordinates)
    const walls = this.add.group();
    const addWall = (tx: number, ty: number, tw: number, th: number) => {
      const w = this.add
        .rectangle(tx * TILE, ty * TILE, tw * TILE, th * TILE, 0x5a4e6e)
        .setOrigin(0);
      this.physics.add.existing(w, true); // static body
      walls.add(w);
    };
    addWall(0, 0, ROOM_W, 1);
    addWall(0, ROOM_H - 1, ROOM_W, 1);
    addWall(0, 0, 1, ROOM_H);
    addWall(ROOM_W - 1, 0, 1, ROOM_H);
    addWall(8, 5, 1, 8);
    addWall(14, 10, 8, 1);
    addWall(22, 3, 1, 6);

    // Player (16x16 placeholder)
    this.player = this.add.rectangle(3 * TILE + TILE / 2, 3 * TILE + TILE / 2, TILE, TILE, 0xe8c36a);
    this.physics.add.existing(this.player);
    (this.player.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.physics.add.collider(this.player, walls);

    // Camera
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.player, true);

    // Input
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D') as typeof this.wasd;
  }

  update(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;

    // 4-direction movement only: horizontal wins over vertical, no diagonals.
    let vx = 0;
    let vy = 0;
    if (left !== right) vx = left ? -SPEED : SPEED;
    else if (up !== down) vy = up ? -SPEED : SPEED;

    body.setVelocity(vx, vy);
  }
}
