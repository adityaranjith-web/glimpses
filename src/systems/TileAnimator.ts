import Phaser from 'phaser';

interface Group {
  tiles: Phaser.Tilemaps.Tile[];
  frames: number[]; // gids
  ends: number[]; // cumulative frame end times (ms)
  offset: number; // phase offset so not every tuft sways in sync
  current: number;
}

// Plays the tile animations defined in the Tiled tileset (grass sway, diya flicker).
// Phaser reads the animation data but does not play it, so this swaps tile indexes over time.
export class TileAnimator {
  private readonly groups: Group[] = [];

  constructor(map: Phaser.Tilemaps.Tilemap, layers: Phaser.Tilemaps.TilemapLayer[]) {
    for (const ts of map.tilesets) {
      const data = ts.tileData as Record<string, { animation?: { tileid: number; duration: number }[] }>;
      for (const [id, d] of Object.entries(data)) {
        if (!d.animation?.length) continue;
        const base = ts.firstgid + Number(id);
        const frames = d.animation.map((f) => ts.firstgid + f.tileid);
        let t = 0;
        const ends = d.animation.map((f) => (t += f.duration));
        const buckets: Phaser.Tilemaps.Tile[][] = [[], [], []];
        for (const layer of layers)
          for (const row of layer.layer.data) for (const tile of row) if (tile.index === base) buckets[(tile.x * 7 + tile.y * 3) % 3].push(tile);
        buckets.forEach((tiles, k) => {
          if (tiles.length) this.groups.push({ tiles, frames, ends, offset: (t / 3) * k, current: 0 });
        });
      }
    }
  }

  update(time: number): void {
    for (const g of this.groups) {
      const total = g.ends[g.ends.length - 1];
      const t = (time + g.offset) % total;
      let f = 0;
      while (t >= g.ends[f]) f++;
      if (f === g.current) continue;
      g.current = f;
      for (const tile of g.tiles) tile.index = g.frames[f];
    }
  }
}
