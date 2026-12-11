import Phaser from 'phaser';
import { DEPTH, Facing, TILE } from '../config';
import { gameState } from '../systems/GameState';
import { ensureAnims, playPose, sheetKey } from './anims';

const SHEET = 'shade';
const SPEED = 54; // the player walks at 70: you can outrun it, just
const WALKABLE = new Set([1, 2, 4, 5]); // grass, path, floor, courtyard (never doors: indoors is safe)
const REPATH_MS = 350;

type Mode = 'gone' | 'watching' | 'chasing' | 'leaving';

// The thing at night. Night 1 it only watches from the edge of the light and is gone when you look
// closer. From Night 2 it sometimes hunts you: it follows the paths towards you, hurts you on contact,
// and gives up if you get far enough away, hide indoors, or keep away long enough.
// It is drawn under the night overlay (you only really see it in light), but its eyes show in the dark.
export class Chaser {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly eyes: Phaser.GameObjects.Graphics;
  private readonly body: Phaser.Physics.Arcade.Body;
  private mode: Mode = 'gone';
  private modeUntil = 0;
  private nextVisit = 0;
  private nextPath = 0;
  private dist: Int16Array | null = null; // distance field towards the player, in tiles
  private facing: Facing = 'down';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly ground: Phaser.Tilemaps.TilemapLayer,
    private readonly target: Phaser.GameObjects.Sprite,
  ) {
    ensureAnims(scene, SHEET);
    this.sprite = scene.add.sprite(0, 0, sheetKey(SHEET), 4).setVisible(false);
    scene.physics.add.existing(this.sprite);
    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(10, 6).setOffset(3, 10);
    this.body.enable = false;
    scene.physics.add.collider(this.sprite, ground);
    this.eyes = scene.add.graphics().setDepth(DEPTH.aboveNight);
    this.nextVisit = scene.time.now + 20000; // never right after you step outside
  }

  /** Where it is, while it is out (for the map). */
  get position(): { x: number; y: number } | null {
    return this.mode === 'watching' || this.mode === 'chasing' ? { x: this.sprite.x, y: this.sprite.y } : null;
  }

  get active(): boolean {
    return this.mode !== 'gone';
  }

  update(time: number): void {
    gameState.chasing = this.mode === 'chasing';
    // Only at night, from 11:30 PM to 4:30 AM, outdoors.
    const m = gameState.minutes;
    const deepNight = m >= 23 * 60 + 30 || m < 4 * 60 + 30;
    if (gameState.flags.arrivalNight) return; // the arrival night is quiet
    if (this.mode === 'gone') {
      gameState.dread = Math.max(0, gameState.dread - 0.01);
      if (deepNight && !gameState.paused && time >= this.nextVisit) this.appear(time);
      this.drawEyes(time);
      return;
    }
    if (!gameState.isNight) return this.vanish(time, true);

    const dx = this.target.x - this.sprite.x, dy = this.target.y - this.sprite.y;
    const d = Math.hypot(dx, dy);
    gameState.dread = Phaser.Math.Clamp(1 - d / (TILE * 14), 0, 1) * (this.mode === 'chasing' ? 1 : 0.5);

    if (this.mode === 'watching') {
      this.face(dx, dy);
      playPose(this.sprite, SHEET, 'idle', this.facing);
      if (d < TILE * 5 || time >= this.modeUntil) this.vanish(time, false);
    } else if (this.mode === 'chasing') {
      if (time >= this.modeUntil || d > TILE * 24) return this.vanish(time, false);
      this.chase(time);
      if (d < 11) gameState.damage(1, time);
    } else if (this.mode === 'leaving' && time >= this.modeUntil) {
      this.mode = 'gone';
      this.sprite.setVisible(false);
      this.body.enable = false;
    }
    this.sprite.setDepth(DEPTH.entity(this.sprite.y + 8));
    this.drawEyes(time);
  }

  private appear(time: number): void {
    const spot = this.findSpawn();
    this.nextVisit = time + 45000 + Math.random() * 60000;
    if (!spot) return;
    // Night 1: it only watches. Later nights: it hunts more often the deeper the night goes.
    const hunt = gameState.day >= 2 && Math.random() < (gameState.minutes < 5 * 60 ? 0.75 : 0.5);
    this.mode = hunt ? 'chasing' : 'watching';
    this.modeUntil = time + (hunt ? 22000 : 4000);
    this.sprite.setPosition(spot[0], spot[1]).setVisible(true).setAlpha(1);
    this.body.reset(spot[0], spot[1]);
    this.body.enable = true;
    this.dist = null;
    if (hunt) gameState.banner('Something is coming.', 1800);
  }

  private vanish(time: number, instant: boolean): void {
    this.mode = 'leaving';
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    this.modeUntil = time + (instant ? 0 : 600);
    this.scene.tweens.add({ targets: this.sprite, alpha: 0, duration: instant ? 1 : 600 });
  }

  // A walkable tile 9-13 tiles from the player: near the edge of the screen, outside the torch.
  private findSpawn(): [number, number] | null {
    for (let tries = 0; tries < 40; tries++) {
      const a = Math.random() * Math.PI * 2, r = TILE * (9 + Math.random() * 4);
      const x = this.target.x + Math.cos(a) * r, y = this.target.y + Math.sin(a) * r;
      const t = this.ground.getTileAtWorldXY(x, y);
      if (t && WALKABLE.has(t.index)) return [t.pixelX + 8, t.pixelY + 8];
    }
    return null;
  }

  // Follow a distance field (breadth-first search from the player's tile) downhill.
  private chase(time: number): void {
    const layer = this.ground.layer;
    const W = layer.width, H = layer.height;
    if (!this.dist || time >= this.nextPath) {
      this.nextPath = time + REPATH_MS;
      const dist = this.dist ?? new Int16Array(W * H);
      dist.fill(-1);
      const px = Math.floor(this.target.x / TILE), py = Math.floor((this.target.y + 4) / TILE);
      const q = [py * W + px];
      dist[q[0]] = 0;
      const R = 28; // search radius in tiles
      for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % W, y = (i / W) | 0;
        if (dist[i] > R * 2) break;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + ax, ny = y + ay;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || Math.abs(nx - px) > R || Math.abs(ny - py) > R) continue;
          const j = ny * W + nx;
          if (dist[j] !== -1 || !WALKABLE.has(layer.data[ny][nx].index)) continue;
          dist[j] = dist[i] + 1;
          q.push(j);
        }
      }
      this.dist = dist;
    }
    const cx = Math.floor(this.sprite.x / TILE), cy = Math.floor((this.sprite.y + 4) / TILE);
    let best: [number, number] | null = null, bestD = this.dist[cy * W + cx];
    if (bestD < 0) bestD = 9999;
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + ax, ny = cy + ay;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const v = this.dist[ny * W + nx];
      if (v >= 0 && v < bestD) { bestD = v; best = [ax, ay]; }
    }
    // On the player's tile (or no route): head straight for them.
    let vx: number, vy: number;
    if (best && bestD > 0) {
      const tx = (cx + best[0]) * TILE + 8, ty = (cy + best[1]) * TILE + 4;
      const len = Math.hypot(tx - this.sprite.x, ty - this.sprite.y) || 1;
      vx = ((tx - this.sprite.x) / len) * SPEED;
      vy = ((ty - this.sprite.y) / len) * SPEED;
    } else {
      const len = Math.hypot(this.target.x - this.sprite.x, this.target.y - this.sprite.y) || 1;
      vx = ((this.target.x - this.sprite.x) / len) * SPEED;
      vy = ((this.target.y - this.sprite.y) / len) * SPEED;
    }
    this.body.setVelocity(vx, vy);
    this.face(vx, vy);
    playPose(this.sprite, SHEET, 'walk', this.facing);
  }

  private face(dx: number, dy: number): void {
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  }

  // Two pale pixels that show through the darkness (not when it faces away).
  private drawEyes(time: number): void {
    const g = this.eyes.clear();
    if (this.mode === 'gone' || this.facing === 'up' || !this.sprite.visible) return;
    if (Math.floor(time / 1700) % 6 === 0 && time % 1700 < 120) return; // it blinks
    g.fillStyle(0x83b3b0, this.sprite.alpha);
    const x = Math.round(this.sprite.x), y = Math.round(this.sprite.y) - 5;
    if (this.facing === 'down') { g.fillRect(x - 3, y, 1, 1); g.fillRect(x + 2, y, 1, 1); }
    else g.fillRect(this.facing === 'right' ? x + 3 : x - 4, y, 1, 1);
  }
}
