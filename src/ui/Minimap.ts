import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, TILE, TILESET_IMAGE } from '../config';

type ZoneLabel = { outline: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.Text };

// Debug overlay: the whole map at 1 pixel per tile, zone names, and the player position.
export class Minimap {
  private readonly container: Phaser.GameObjects.Container;
  private readonly marker: Phaser.GameObjects.Rectangle;
  private readonly labels: ZoneLabel[];
  private readonly ox: number;
  private readonly oy: number;

  constructor(scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap, private readonly target: Phaser.GameObjects.Rectangle) {
    const mapW = map.width;
    const mapH = map.height;
    this.ox = Math.floor((GAME_WIDTH - mapW) / 2);
    this.oy = Math.floor((GAME_HEIGHT - mapH) / 2);

    // One pixel per tile, coloured by sampling the middle of each tile in the tileset image.
    const key = `minimap-${scene.scene.key}`;
    const colors: number[] = [];
    for (let i = 0; i < 16; i++) {
      const c = scene.textures.getPixel(i * TILE + TILE / 2, TILE / 2, TILESET_IMAGE);
      colors.push(c ? c.color : 0x000000);
    }
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, mapW, mapH)!;
    const ctx = tex.getContext();
    const layer = map.getLayer('ground')!;
    for (let y = 0; y < mapH; y++)
      for (let x = 0; x < mapW; x++) {
        const col = colors[layer.data[y][x].index - 1] ?? 0;
        ctx.fillStyle = `rgb(${(col >> 16) & 255},${(col >> 8) & 255},${col & 255})`;
        ctx.fillRect(x, y, 1, 1);
      }
    tex.refresh();

    const bg = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.75).setOrigin(0);
    const img = scene.add.image(this.ox, this.oy, key).setOrigin(0);
    const frame = scene.add
      .rectangle(this.ox - 1, this.oy - 1, mapW + 2, mapH + 2)
      .setOrigin(0)
      .setStrokeStyle(1, 0xffffff, 0.6);
    this.container = scene.add.container(0, 0, [bg, img, frame]).setScrollFactor(0).setDepth(DEPTH.minimap).setVisible(false);
    this.marker = scene.add.rectangle(0, 0, 3, 3, 0xff4040).setScrollFactor(0).setDepth(DEPTH.minimap + 1).setVisible(false);

    const zones = map.getObjectLayer('zones')?.objects ?? [];
    this.labels = zones.map((z) => {
      const x = this.ox + (z.x ?? 0) / TILE;
      const y = this.oy + (z.y ?? 0) / TILE;
      const w = (z.width ?? 0) / TILE;
      const h = (z.height ?? 0) / TILE;
      const outline = scene.add
        .rectangle(x, y, w, h)
        .setOrigin(0)
        .setStrokeStyle(1, 0xffffff, 0.35)
        .setScrollFactor(0)
        .setDepth(DEPTH.minimap + 1)
        .setVisible(false);
      const text = scene.add
        .text(x + w / 2, y + h / 2, z.name, { fontFamily: 'monospace', fontSize: '8px', color: '#ffffff', stroke: '#000000', strokeThickness: 2 })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(DEPTH.minimap + 2)
        .setVisible(false);
      return { outline, text };
    });
  }

  toggle(): void {
    const v = !this.container.visible;
    this.container.setVisible(v);
    this.marker.setVisible(v);
    for (const l of this.labels) {
      l.outline.setVisible(v);
      l.text.setVisible(v);
    }
  }

  update(): void {
    if (!this.container.visible) return;
    this.marker.setPosition(this.ox + this.target.x / TILE, this.oy + this.target.y / TILE);
    this.marker.setAlpha(Math.floor(performance.now() / 250) % 2 ? 1 : 0.4);
  }
}
