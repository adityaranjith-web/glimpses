import Phaser from 'phaser';
import { DEPTH, Facing, GAME_HEIGHT, GAME_WIDTH, LIGHT } from '../config';
import { gameState } from './GameState';

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  warm: boolean; // warm glow (lamps, diyas) vs plain cut-out
  flicker: boolean;
}

export interface FireworkFlash {
  strength: number; // 0..1
}

const FACING: Record<Facing, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const PAD = 16; // the overlay is a little larger than the screen so camera movement never shows an edge
const STAMP = 64;
// Palette colours: night #262d2f, warm #a56850, cold #83b3b0
const NIGHT = [0x26, 0x2d, 0x2f];
const WARM = [0xa5, 0x68, 0x50];

// Builds a stepped radial stamp: 3 rings of the given alphas, inner to outer.
function stamp(rgbCol: number[], alphas: number[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = STAMP;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(STAMP, STAMP);
  const radii = [0.55, 0.8, 1];
  for (let y = 0; y < STAMP; y++)
    for (let x = 0; x < STAMP; x++) {
      const d = Math.hypot(x + 0.5 - STAMP / 2, y + 0.5 - STAMP / 2) / (STAMP / 2);
      const ring = radii.findIndex((r) => d <= r);
      if (ring < 0) continue;
      const o = (y * STAMP + x) * 4;
      img.data.set([rgbCol[0], rgbCol[1], rgbCol[2], Math.round(255 * alphas[ring])], o);
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Night: a dark overlay with holes for every light (street lamps, diyas, the player's torch) and a
// warm glow around lamps and diyas. Drawn into a canvas each frame, in world space, so lights stay
// glued to the map. Also shows distant firework flashes on the horizon (outdoors only).
export class Lighting {
  private readonly image: Phaser.GameObjects.Image;
  private readonly tex: Phaser.Textures.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly cut = stamp([0, 0, 0], [1, 0.62, 0.3]);
  private readonly glow = stamp(WARM, [0.2, 0.12, 0.06]);
  private readonly sky = stamp(WARM, [0.5, 0.3, 0.15]);
  private facing: Facing;
  private flash = { start: -1, strength: 0, x: 0, y: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly target: Phaser.GameObjects.Rectangle,
    facing: Facing,
    private readonly sources: LightSource[],
    private readonly outdoors: boolean,
  ) {
    this.facing = facing;
    const key = `night-${scene.scene.key}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.tex = scene.textures.createCanvas(key, GAME_WIDTH + PAD * 2, GAME_HEIGHT + PAD * 2)!;
    this.ctx = this.tex.getContext();
    this.ctx.imageSmoothingEnabled = false;
    this.image = scene.add.image(0, 0, key).setOrigin(0).setDepth(DEPTH.night).setVisible(false);

    const onFirework = (f: FireworkFlash) => this.onFirework(f);
    gameState.events.on('firework', onFirework);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.draw, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameState.events.off('firework', onFirework);
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.draw, this);
    });
  }

  setFacing(facing: Facing): void {
    this.facing = facing;
  }

  private onFirework(f: FireworkFlash): void {
    if (!this.outdoors) return;
    const cam = this.scene.cameras.main;
    // Villages are outside the campus: flash just beyond the top or right edge of the view.
    const top = Math.random() < 0.6;
    this.flash = {
      start: this.scene.time.now,
      strength: f.strength,
      x: top ? cam.scrollX + Math.random() * GAME_WIDTH : cam.scrollX + GAME_WIDTH + 30,
      y: top ? cam.scrollY - 30 : cam.scrollY + Math.random() * GAME_HEIGHT * 0.6,
    };
  }

  private draw(): void {
    const darkness = gameState.darkness;
    this.image.setVisible(darkness > 0);
    if (darkness <= 0) return;

    const cam = this.scene.cameras.main;
    const ox = Math.floor(cam.scrollX) - PAD;
    const oy = Math.floor(cam.scrollY) - PAD;
    this.image.setPosition(ox, oy);
    const ctx = this.ctx;
    const w = GAME_WIDTH + PAD * 2, h = GAME_HEIGHT + PAD * 2;
    const now = this.scene.time.now;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(${NIGHT[0]},${NIGHT[1]},${NIGHT[2]},${darkness * LIGHT.nightAlpha})`;
    ctx.fillRect(0, 0, w, h);

    const visible: { x: number; y: number; r: number; warm: boolean }[] = [];
    for (const s of this.sources) {
      let r = s.radius;
      if (s.flicker) {
        const n = Math.sin(Math.floor(now / 90) * 12.9898 + s.x * 78.233 + s.y) * 43758.5453;
        r *= 1 + 0.06 * (Math.round((n - Math.floor(n)) * 2) - 1); // 3 steps: -6%, 0, +6%
      }
      const x = s.x - ox, y = s.y - oy;
      if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue;
      visible.push({ x, y, r, warm: s.warm });
    }

    // Cut holes: world lights, then the player's light (small glow + torch circle ahead).
    ctx.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number) => ctx.drawImage(this.cut, Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
    for (const l of visible) hole(l.x, l.y, l.r);
    const px = this.target.x - ox, py = this.target.y - oy;
    const [fx, fy] = FACING[this.facing];
    hole(px, py, LIGHT.playerAmbient);
    hole(px + fx * LIGHT.beamOffset, py + fy * LIGHT.beamOffset, LIGHT.beamRadius);

    // Firework flash: a brief warm lift of the darkness near one edge, in 3 steps.
    let flashLevel = 0;
    if (this.flash.start >= 0) {
      const p = (now - this.flash.start) / 700;
      if (p >= 1) this.flash.start = -1;
      else flashLevel = this.flash.strength * (p < 0.15 ? 1 : p < 0.45 ? 0.6 : 0.3);
    }
    if (flashLevel > 0) {
      ctx.globalAlpha = 0.35 * flashLevel;
      const R = 220;
      ctx.drawImage(this.cut, this.flash.x - ox - R, this.flash.y - oy - R, R * 2, R * 2);
    }

    // Warm glow on top
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = darkness;
    for (const l of visible) if (l.warm) ctx.drawImage(this.glow, Math.round(l.x - l.r), Math.round(l.y - l.r), Math.round(l.r * 2), Math.round(l.r * 2));
    if (flashLevel > 0) {
      ctx.globalAlpha = 0.25 * flashLevel;
      const R = 200;
      ctx.drawImage(this.sky, this.flash.x - ox - R, this.flash.y - oy - R, R * 2, R * 2);
    }
    ctx.globalAlpha = 1;
    this.tex.refresh();
  }
}
