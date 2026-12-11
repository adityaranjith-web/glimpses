import Phaser from 'phaser';
import { gameState } from '../systems/GameState';
import { CAMPUS_MAP, DEPTH, Facing, GAME_HEIGHT as H, GAME_WIDTH as W, TILE } from '../config';

// How far the map can sense danger, in tiles. Anything further away is not shown.
export const DANGER_RANGE = 18;
const ZOOM = 3; // pixels per tile in the zoomed view

// Logic tile colours (palette), indexed by gid: grass, path, wall, floor, courtyard, door, forest, prop
const COL: Record<number, [number, number, number]> = {
  1: [0x44, 0x5d, 0x46], 2: [0xa1, 0x84, 0x63], 3: [0x65, 0x52, 0x69], 4: [0x70, 0x70, 0x6e],
  5: [0x5b, 0x6d, 0x4e], 6: [0xa5, 0x68, 0x50], 7: [0x26, 0x2d, 0x2f], 8: [0x90, 0x4a, 0x40],
};
const EDGE: [number, number, number] = [0x48, 0x31, 0x3b]; // building outlines
const LAMP: [number, number, number] = [0xa1, 0x84, 0x63];

interface RawMap {
  width: number;
  height: number;
  tilesets: { firstgid: number; tiles?: { id: number; image?: string }[] }[];
  layers: { name: string; data?: number[]; objects?: { name: string; gid?: number; x: number; y: number; width: number; height: number; properties?: { name: string; value: unknown }[] }[] }[];
}

export interface MapTarget {
  x: number;
  y: number;
  facing: Facing;
}

// Builds the two map textures once per game, straight from the campus Tiled JSON.
function ensureTextures(scene: Phaser.Scene, raw: RawMap): void {
  if (scene.textures.exists('map-overview')) return;
  const { width: mw, height: mh } = raw;
  const ground = raw.layers.find((l) => l.name === 'ground')!.data!;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= mw || y >= mh ? 7 : ground[y * mw + x]);
  const isWall = (x: number, y: number) => at(x, y) === 3;

  for (const [key, s] of [['map-overview', 1], ['map-zoom', ZOOM]] as const) {
    const tex = scene.textures.createCanvas(key, mw * s, mh * s)!;
    const ctx = tex.getContext();
    const img = ctx.createImageData(mw * s, mh * s);
    for (let y = 0; y < mh; y++)
      for (let x = 0; x < mw; x++) {
        let c = COL[at(x, y)] ?? COL[7];
        // outline buildings so they read as shapes
        if (isWall(x, y) && (!isWall(x - 1, y) || !isWall(x + 1, y) || !isWall(x, y - 1) || !isWall(x, y + 1))) c = EDGE;
        for (let j = 0; j < s; j++)
          for (let i = 0; i < s; i++) {
            const o = ((y * s + j) * mw * s + x * s + i) * 4;
            img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
          }
      }
    // street lamps as small warm dots in the zoomed map
    if (s === ZOOM) {
      const props = raw.layers.find((l) => l.name === 'props')?.objects ?? [];
      for (const o of props) {
        if (!o.gid) continue;
        const ts = [...raw.tilesets].reverse().find((t) => t.firstgid <= o.gid!);
        const image = ts?.tiles?.find((t) => t.id === o.gid! - ts.firstgid)?.image ?? '';
        if (!image.includes('streetlamp')) continue;
        const px = Math.floor(((o.x + 8) / TILE) * s), py = Math.floor(((o.y - 8) / TILE) * s);
        const k = (py * mw * s + px) * 4;
        img.data.set([...LAMP, 255], k);
      }
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
  }
}

// The campus map (M): an overview of the whole campus with zone names, or a zoomed view (Z) around you
// with building names. Shows exactly where you are and which way you face, and anything dangerous
// within DANGER_RANGE tiles (the ring around you). Works indoors too: you show at the building's door.
export class CampusMap {
  private readonly root: Phaser.GameObjects.Container;
  private readonly overview: Phaser.GameObjects.Container;
  private readonly zoomed: Phaser.GameObjects.Container;
  private readonly zoomImg: Phaser.GameObjects.Image;
  private readonly marks: Phaser.GameObjects.Graphics;
  private readonly status: Phaser.GameObjects.Text;
  private readonly mw: number;
  private readonly mh: number;
  private readonly ox: number; // overview offset on screen
  private readonly oy: number;
  private zoom = true;

  constructor(
    scene: Phaser.Scene,
    private readonly target: () => MapTarget, // where you are in campus pixels
    private readonly dangers: () => { x: number; y: number }[], // campus pixels
    place = 'Campus',
  ) {
    const raw = scene.cache.tilemap.get(CAMPUS_MAP).data as RawMap;
    ensureTextures(scene, raw);
    this.mw = raw.width;
    this.mh = raw.height;
    this.ox = Math.floor((W - this.mw) / 2);
    this.oy = H - this.mh - 2;
    const txt = (x: number, y: number, s: string, color = '#83b3b0') =>
      scene.add.text(x, y, s, { fontFamily: 'monospace', fontSize: '8px', color, stroke: '#262d2f', strokeThickness: 2 });

    // overview: whole campus, 1 pixel per tile, zone names
    const zones = raw.layers.find((l) => l.name === 'zones')?.objects ?? [];
    this.overview = scene.add.container(0, 0, [
      scene.add.image(this.ox, this.oy, 'map-overview').setOrigin(0),
      ...zones.map((z) => txt(this.ox + (z.x + z.width / 2) / TILE, this.oy + (z.y + z.height / 2) / TILE, z.name, '#a18463').setOrigin(0.5)),
    ]);

    // zoomed: 3 pixels per tile around you, building names at their doors
    this.zoomImg = scene.add.image(0, 0, 'map-zoom').setOrigin(0);
    const doors = raw.layers.find((l) => l.name === 'doors')?.objects ?? [];
    const labels = doors.map((d) => {
      const title = String(d.properties?.find((p) => p.name === 'title')?.value ?? '');
      return txt(((d.x + d.width / 2) / TILE) * ZOOM, ((d.y + d.height / 2) / TILE) * ZOOM - 6, title).setOrigin(0.5, 1).setFontSize(8);
    });
    this.zoomed = scene.add.container(0, 0, [this.zoomImg, ...labels]);

    this.marks = scene.add.graphics();
    const bandTop = scene.add.rectangle(0, 0, W, 11, 0x262d2f).setOrigin(0);
    const title = txt(4, 1, `MAP - ${place}`);
    const help = txt(W - 4, 1, 'Z zoom   M close', '#5e5356').setOrigin(1, 0);
    this.status = txt(4, H - 11, '');
    this.root = scene.add
      .container(0, 0, [scene.add.rectangle(0, 0, W, H, 0x262d2f).setOrigin(0), this.overview, this.zoomed, this.marks, bandTop, title, help, this.status])
      .setScrollFactor(0)
      .setDepth(DEPTH.minimap)
      .setVisible(false);

    const kb = scene.input.keyboard!;
    kb.on('keydown-M', () => this.toggle());
    kb.on('keydown-Z', () => { if (this.root.visible) this.zoom = !this.zoom; });
  }

  get open(): boolean {
    return this.root.visible;
  }

  // Opening the map stops you moving (time keeps running). Not while talking or in a cutscene.
  toggle(): void {
    if (!this.root.visible && gameState.inputLocked) return;
    this.root.setVisible(!this.root.visible);
    gameState.inputLocked = this.root.visible;
    gameState.mapOpen = this.root.visible;
  }

  update(time: number): void {
    if (!this.root.visible) return;
    const me = this.target();
    const tx = me.x / TILE, ty = me.y / TILE; // you, in tiles
    this.overview.setVisible(!this.zoom);
    this.zoomed.setVisible(this.zoom);

    // where a campus tile lands on screen in the current view
    let sx: (x: number) => number, sy: (y: number) => number, scale: number;
    if (this.zoom) {
      scale = ZOOM;
      const cx = Math.round(W / 2 - tx * ZOOM), cy = Math.round(H / 2 - ty * ZOOM);
      this.zoomed.setPosition(cx, cy);
      sx = (x) => cx + x * ZOOM;
      sy = (y) => cy + y * ZOOM;
    } else {
      scale = 1;
      sx = (x) => this.ox + x;
      sy = (y) => this.oy + y;
    }

    const g = this.marks.clear();
    // danger range ring
    g.lineStyle(1, 0x7b383a, 0.7);
    g.strokeCircle(sx(tx), sy(ty), DANGER_RANGE * scale);
    // dangers inside the range
    const near = this.dangers().filter((d) => Math.hypot(d.x / TILE - tx, d.y / TILE - ty) <= DANGER_RANGE);
    const blink = Math.floor(time / 250) % 2 === 0;
    for (const d of near) {
      // a blinking red diamond with a dark outline, so it can't be missed
      const x = Math.round(sx(d.x / TILE)), y = Math.round(sy(d.y / TILE)), s = this.zoom ? 4 : 3;
      g.fillStyle(0x262d2f);
      for (let k = -s - 1; k <= s + 1; k++) g.fillRect(x - (s + 1 - Math.abs(k)), y + k, (s + 1 - Math.abs(k)) * 2 + 1, 1);
      g.fillStyle(blink ? 0x7b383a : 0xa56850);
      for (let k = -s; k <= s; k++) g.fillRect(x - (s - Math.abs(k)), y + k, (s - Math.abs(k)) * 2 + 1, 1);
    }
    // you: a dot with a nub showing which way you face
    const px = Math.round(sx(tx)), py = Math.round(sy(ty));
    const [fx, fy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[me.facing];
    const s = this.zoom ? 5 : 3;
    g.fillStyle(0x262d2f);
    g.fillRect(px - (s >> 1) - 1, py - (s >> 1) - 1, s + 2, s + 2);
    g.fillStyle(blink || !this.zoom ? 0x83b3b0 : 0x61a19f);
    g.fillRect(px - (s >> 1), py - (s >> 1), s, s);
    g.fillStyle(0xa56850);
    g.fillRect(px + fx * ((s >> 1) + 1) - (fx ? 0 : 1), py + fy * ((s >> 1) + 1) - (fy ? 0 : 1), fx ? 1 : 3, fy ? 1 : 3);

    this.status.setText(near.length ? `Something is close. (${near.length})` : 'Nothing within range.');
    this.status.setColor(near.length ? '#a56850' : '#5e5356');
  }
}
