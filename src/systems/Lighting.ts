import Phaser from 'phaser';
import { Facing, GAME_HEIGHT, GAME_WIDTH, LIGHT, lightKey } from '../config';
import { gameState } from './GameState';

const W = GAME_WIDTH * 2;
const H = GAME_HEIGHT * 2;
const FACINGS: Record<Facing, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// Bakes one 640x360 darkness texture per facing direction: opaque everywhere except stepped
// light rings around the player and a beam circle ahead of them. Call once (from BootScene).
export function createLightTextures(scene: Phaser.Scene): void {
  for (const facing of Object.keys(FACINGS) as Facing[]) {
    const key = lightKey(facing);
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, W, H)!;
    const ctx = tex.getContext();
    const img = ctx.createImageData(W, H);
    const [fx, fy] = FACINGS[facing];
    const cx = W / 2, cy = H / 2;
    const bx = cx + fx * LIGHT.beamOffset, by = cy + fy * LIGHT.beamOffset;
    const steps = [1, 0.65, 0.3]; // how clear each ring is
    const level = (d: number, radii: number[]) => {
      for (let i = 0; i < radii.length; i++) if (d <= radii[i]) return steps[i];
      return 0;
    };
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const visible = Math.max(level(Math.hypot(x - cx, y - cy), LIGHT.ambient), level(Math.hypot(x - bx, y - by), LIGHT.beam));
        const o = (y * W + x) * 4;
        img.data[o] = 4; img.data[o + 1] = 3; img.data[o + 2] = 10;
        img.data[o + 3] = Math.round(255 * (1 - visible));
      }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
  }
}

// Night darkness with a flashlight that points where the player faces. It is a world-space image
// centred on the player (640x360 always covers the 320x180 screen), faded in by the clock.
export class Lighting {
  private readonly overlay: Phaser.GameObjects.Image;
  private facing: Facing = 'down';

  constructor(scene: Phaser.Scene, private readonly target: Phaser.GameObjects.Rectangle, facing: Facing) {
    this.facing = facing;
    this.overlay = scene.add.image(target.x, target.y, lightKey(facing)).setDepth(500);
    // Position after physics has synced the player, so the light never lags behind by a frame.
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.follow, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.follow, this));
  }

  setFacing(facing: Facing): void {
    if (facing === this.facing) return;
    this.facing = facing;
    this.overlay.setTexture(lightKey(facing));
  }

  private follow(): void {
    const darkness = gameState.darkness;
    this.overlay.setVisible(darkness > 0);
    this.overlay.setAlpha(darkness * LIGHT.darkness);
    this.overlay.setPosition(this.target.x, this.target.y);
  }
}
