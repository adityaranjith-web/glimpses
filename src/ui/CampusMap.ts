import Phaser from 'phaser';
import { gameState } from '../systems/GameState';
import { CAMPUS_MAP, DEPTH, Facing, GAME_HEIGHT as H, GAME_WIDTH as W, TILE } from '../config';

// How far the map can sense danger, in tiles. Anything further away is not shown.
export const DANGER_RANGE = 18;

// Logic tile colours (palette), indexed by gid: grass, path, wall, floor, courtyard, door, forest, prop
const COL: Record<number, [number, number, number]> = {
  1: [0x44, 0x5d, 0x46], 2: [0xa1, 0x84, 0x63], 3: [0x65, 0x52, 0x69], 4: [0x70, 0x70, 0x6e],
  5: [0x5b, 0x6d, 0x4e], 6: [0xa5, 0x68, 0x50], 7: [0x26, 0x2d, 0x2f], 8: [0x90, 0x4a, 0x40],
};
const EDGE: [number, number, number] = [0x48, 0x31, 0x3b]; // building outlines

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

// Builds the map texture once per game (1 pixel per tile), straight from the campus Tiled JSON.
function ensureTexture(scene: Phaser.Scene, raw: RawMap): void {
  if (scene.textures.exists('map-campus')) return;
  const { width: mw, height: mh } = raw;
  const ground = raw.layers.find((l) => l.name === 'ground')!.data!;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= mw || y >= mh ? 7 : ground[y * mw + x]);
  const isWall = (x: number, y: number) => at(x, y) === 3;
  const tex = scene.textures.createCanvas('map-campus', mw, mh)!;
  const ctx = tex.getContext();
  const img = ctx.createImageData(mw, mh);
  for (let y = 0; y < mh; y++)
    for (let x = 0; x < mw; x++) {
      let c = COL[at(x, y)] ?? COL[7];
      // outline buildings so they read as shapes
      if (isWall(x, y) && (!isWall(x - 1, y) || !isWall(x + 1, y) || !isWall(x, y - 1) || !isWall(x, y + 1))) c = EDGE;
      img.data.set([c[0], c[1], c[2], 255], (y * mw + x) * 4);
    }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
}

const LEVELS = [1, 2, 3, 4, 6]; // pixels per tile; 1 = the whole campus

// The campus map (M). Zoom with + / - or the mouse wheel (Z jumps between the whole campus and close-up).
// Shows exactly where you are and which way you face, and anything dangerous within DANGER_RANGE tiles
// (the ring around you). Zone names when zoomed out, building names and street lamps when zoomed in.
// Works indoors too: you show at the building's door.
export class CampusMap {
  private readonly root: Phaser.GameObjects.Container;
  private readonly image: Phaser.GameObjects.Image;
  private readonly zoneLabels: { t: Phaser.GameObjects.Text; x: number; y: number }[];
  private readonly doorLabels: { t: Phaser.GameObjects.Text; x: number; y: number }[];
  private readonly lamps: { x: number; y: number }[] = []; // tiles
  private readonly marks: Phaser.GameObjects.Graphics;
  private readonly status: Phaser.GameObjects.Text;
  private readonly help: Phaser.GameObjects.Text;
  private readonly mw: number;
  private readonly mh: number;
  private level = 2; // index into LEVELS (starts at 3 px per tile)
  private lastClose = 2;

  constructor(
    scene: Phaser.Scene,
    private readonly target: () => MapTarget, // where you are in campus pixels
    private readonly dangers: () => { x: number; y: number }[], // campus pixels
    place = 'Campus',
  ) {
    const raw = scene.cache.tilemap.get(CAMPUS_MAP).data as RawMap;
    ensureTexture(scene, raw);
    this.mw = raw.width;
    this.mh = raw.height;
    const txt = (s: string, color = '#83b3b0') =>
      scene.add.text(0, 0, s, { fontFamily: 'monospace', fontSize: '8px', color, stroke: '#262d2f', strokeThickness: 2 });

    this.image = scene.add.image(0, 0, 'map-campus').setOrigin(0);
    const zones = raw.layers.find((l) => l.name === 'zones')?.objects ?? [];
    this.zoneLabels = zones.map((z) => ({ t: txt(z.name, '#a18463').setOrigin(0.5), x: (z.x + z.width / 2) / TILE, y: (z.y + z.height / 2) / TILE }));
    const doors = raw.layers.find((l) => l.name === 'doors')?.objects ?? [];
    this.doorLabels = doors.map((d) => ({
      t: txt(String(d.properties?.find((p) => p.name === 'title')?.value ?? '')).setOrigin(0.5, 1),
      x: (d.x + d.width / 2) / TILE,
      y: (d.y + d.height / 2) / TILE - 2,
    }));
    for (const o of raw.layers.find((l) => l.name === 'props')?.objects ?? []) {
      if (!o.gid) continue;
      const ts = [...raw.tilesets].reverse().find((t) => t.firstgid <= o.gid!);
      const image = ts?.tiles?.find((t) => t.id === o.gid! - ts.firstgid)?.image ?? '';
      if (image.includes('streetlamp')) this.lamps.push({ x: (o.x + 8) / TILE, y: (o.y - 8) / TILE });
    }

    this.marks = scene.add.graphics();
    const bandTop = scene.add.rectangle(0, 0, W, 11, 0x262d2f).setOrigin(0);
    const title = txt(`MAP - ${place}`).setPosition(4, 1);
    this.help = txt('', '#5e5356').setOrigin(1, 0).setPosition(W - 4, 1);
    this.status = txt('').setPosition(4, H - 11);
    this.root = scene.add
      .container(0, 0, [
        scene.add.rectangle(0, 0, W, H, 0x262d2f).setOrigin(0),
        this.image,
        this.marks,
        ...this.zoneLabels.map((l) => l.t),
        ...this.doorLabels.map((l) => l.t),
        bandTop, title, this.help, this.status,
      ])
      .setScrollFactor(0)
      .setDepth(DEPTH.minimap)
      .setVisible(false);

    const kb = scene.input.keyboard!;
    kb.on('keydown-M', () => this.toggle());
    kb.on('keydown-Z', () => {
      if (!this.root.visible) return;
      if (this.level > 0) { this.lastClose = this.level; this.level = 0; } else this.level = this.lastClose;
    });
    kb.on('keydown', (e: KeyboardEvent) => {
      if (!this.root.visible) return;
      if (e.key === '+' || e.key === '=') this.zoomBy(1);
      if (e.key === '-' || e.key === '_') this.zoomBy(-1);
    });
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (this.root.visible) this.zoomBy(dy < 0 ? 1 : -1);
    });
  }

  private zoomBy(step: number): void {
    this.level = Phaser.Math.Clamp(this.level + step, 0, LEVELS.length - 1);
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
    const scale = LEVELS[this.level];
    // whole campus centred; any closer zoom follows you
    const ox = this.level === 0 ? Math.floor((W - this.mw) / 2) : Math.round(W / 2 - tx * scale);
    const oy = this.level === 0 ? H - this.mh - 2 : Math.round(H / 2 - ty * scale);
    this.image.setScale(scale).setPosition(ox, oy);
    const sx = (x: number) => ox + x * scale;
    const sy = (y: number) => oy + y * scale;
    this.help.setText(`${scale === 1 ? 'whole campus' : scale + 'x'}   +/- zoom   Z   M close`);

    for (const l of this.zoneLabels) l.t.setVisible(scale <= 2).setPosition(Math.round(sx(l.x)), Math.round(sy(l.y)));
    for (const l of this.doorLabels) l.t.setVisible(scale >= 3).setPosition(Math.round(sx(l.x)), Math.round(sy(l.y)));

    const g = this.marks.clear();
    if (scale >= 3) {
      g.fillStyle(0xa18463);
      const d = scale >= 4 ? 2 : 1;
      for (const l of this.lamps) g.fillRect(Math.round(sx(l.x)), Math.round(sy(l.y)), d, d);
    }
    // danger range ring
    g.lineStyle(1, 0x7b383a, 0.7);
    g.strokeCircle(sx(tx), sy(ty), DANGER_RANGE * scale);
    // dangers inside the range
    const near = this.dangers().filter((d) => Math.hypot(d.x / TILE - tx, d.y / TILE - ty) <= DANGER_RANGE);
    const blink = Math.floor(time / 250) % 2 === 0;
    for (const d of near) {
      // a blinking red diamond with a dark outline, so it can't be missed
      const x = Math.round(sx(d.x / TILE)), y = Math.round(sy(d.y / TILE)), s = scale >= 3 ? 4 : 3;
      g.fillStyle(0x262d2f);
      for (let k = -s - 1; k <= s + 1; k++) g.fillRect(x - (s + 1 - Math.abs(k)), y + k, (s + 1 - Math.abs(k)) * 2 + 1, 1);
      g.fillStyle(blink ? 0x7b383a : 0xa56850);
      for (let k = -s; k <= s; k++) g.fillRect(x - (s - Math.abs(k)), y + k, (s - Math.abs(k)) * 2 + 1, 1);
    }
    // you: a dot with a nub showing which way you face
    const px = Math.round(sx(tx)), py = Math.round(sy(ty));
    const [fx, fy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[me.facing];
    const s = scale >= 3 ? 5 : 3;
    g.fillStyle(0x262d2f);
    g.fillRect(px - (s >> 1) - 1, py - (s >> 1) - 1, s + 2, s + 2);
    g.fillStyle(blink ? 0x83b3b0 : 0x61a19f);
    g.fillRect(px - (s >> 1), py - (s >> 1), s, s);
    g.fillStyle(0xa56850);
    g.fillRect(px + fx * ((s >> 1) + 1) - (fx ? 0 : 1), py + fy * ((s >> 1) + 1) - (fy ? 0 : 1), fx ? 1 : 3, fy ? 1 : 3);

    this.status.setText(near.length ? `Something is close. (${near.length})` : 'Nothing within range.');
    this.status.setColor(near.length ? '#a56850' : '#5e5356');
  }
}
