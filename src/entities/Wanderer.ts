import Phaser from 'phaser';
import { DEPTH, Facing, TILE } from '../config';
import type { ResidentDef } from '../data/residents';
import { ensureAnims, playPose, sheetKey } from './anims';

// Logic tile gids in the hidden "ground" layer (tools/generate-maps.mjs)
const GRASS = 1, PATH = 2, COURT = 5;
const DIRS: Record<Facing, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SPEED = { human: 30, cat: 26, dog: 40 };

type State = 'walk' | 'idle' | 'sit' | 'sleep' | 'talk';

// A resident or animal that wanders the campus by itself. Humans keep to paths; cats and dogs go anywhere
// open, and cats like to sit and nap. Stops and faces you while you talk to it.
export class Wanderer {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly prompt: Phaser.GameObjects.Text;
  timesTalked = 0;
  private readonly body: Phaser.Physics.Arcade.Body;
  private facing: Facing;
  private state: State = 'idle';
  private until = 0; // time the current state ends
  /** If set, never wanders further than LEASH tiles from here. */
  home: { x: number; y: number } | null = null;

  constructor(scene: Phaser.Scene, readonly def: ResidentDef, x: number, y: number, private readonly ground: Phaser.Tilemaps.TilemapLayer) {
    ensureAnims(scene, def.sheet);
    this.facing = (['up', 'down', 'left', 'right'] as Facing[])[Math.floor(Math.random() * 4)];
    this.sprite = scene.add.sprite(x, y, sheetKey(def.sheet), 4);
    scene.physics.add.existing(this.sprite);
    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(10, 6).setOffset(3, 10);
    this.prompt = scene.add
      .text(x, y - 14, 'E', { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0', backgroundColor: '#262d2f', padding: { x: 2, y: 0 } })
      .setOrigin(0.5)
      .setDepth(DEPTH.dialogue - 1)
      .setVisible(false);
    // Start a cat already napping sometimes, so the campus feels lived in.
    if (def.kind === 'cat' && !def.home && Math.random() < 0.35) this.enter('sleep', 0);
  }

  get present(): boolean {
    return this.sprite.visible;
  }

  setPresent(present: boolean): void {
    if (present === this.sprite.visible) return;
    this.sprite.setVisible(present);
    this.body.enable = present;
    if (!present) this.prompt.setVisible(false);
  }

  /** Stop and look at the player (true) or go back to wandering (false). */
  talkTo(px: number, py: number, talking: boolean): void {
    if (!talking) {
      this.enter('idle', this.sprite.scene.time.now);
      return;
    }
    const dx = px - this.sprite.x, dy = py - this.sprite.y;
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    this.state = 'talk';
    this.body.setVelocity(0, 0);
  }

  update(time: number): void {
    if (!this.present) return;
    this.sprite.setDepth(DEPTH.entity(this.sprite.y + 8));
    this.prompt.setPosition(this.sprite.x, this.sprite.y - 14);
    if (this.state === 'talk') {
      playPose(this.sprite, this.def.sheet, 'idle', this.facing);
      return;
    }
    if (this.state === 'walk' && (this.body.blocked.none === false || !this.canStep(this.facing))) this.enter('idle', time);
    if (time >= this.until) this.decide(time);
    const pose = this.state === 'walk' ? 'walk' : this.state === 'sit' || this.state === 'sleep' ? this.state : 'idle';
    playPose(this.sprite, this.def.sheet, pose, this.facing);
  }

  private decide(time: number): void {
    const r = Math.random();
    if (this.def.kind === 'cat' && r < 0.2) return this.enter('sleep', time);
    if (this.def.kind !== 'human' && r < 0.4) return this.enter('sit', time);
    if (r < 0.55) return this.enter('idle', time);
    const options = (Object.keys(DIRS) as Facing[]).filter((f) => this.canStep(f));
    if (!options.length) return this.enter('idle', time);
    // Prefer to keep going the same way, so walks look purposeful.
    this.facing = options.includes(this.facing) && Math.random() < 0.6 ? this.facing : options[Math.floor(Math.random() * options.length)];
    this.enter('walk', time);
  }

  private enter(state: State, time: number): void {
    this.state = state;
    const [lo, hi] = { walk: [1200, 4000], idle: [1000, 3500], sit: [3000, 9000], sleep: [8000, 20000], talk: [0, 0] }[state];
    this.until = time + lo + Math.random() * (hi - lo);
    if (state === 'walk') {
      const [dx, dy] = DIRS[this.facing];
      const s = SPEED[this.def.kind];
      this.body.setVelocity(dx * s, dy * s);
    } else this.body.setVelocity(0, 0);
  }

  // Can it take another step that way? Humans stay on paths; animals on any open ground. Nobody walks into doors.
  private canStep(f: Facing): boolean {
    const [dx, dy] = DIRS[f];
    const feetY = this.sprite.y + 6;
    if (this.home) {
      const nx = this.sprite.x + dx * TILE, ny = this.sprite.y + dy * TILE;
      if (Math.hypot(nx - this.home.x, ny - this.home.y) > TILE * 4) return false;
    }
    for (const k of [1, 2]) {
      const t = this.ground.getTileAtWorldXY(this.sprite.x + dx * TILE * k * 0.75, feetY + dy * TILE * k * 0.75);
      if (!t) return false;
      const ok = this.def.kind === 'human' ? t.index === PATH : t.index === PATH || t.index === GRASS || t.index === COURT;
      if (!ok) return false;
    }
    return true;
  }
}
