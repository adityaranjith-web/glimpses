import Phaser from 'phaser';
import { ART_TILES, ART_TILESET_NAME, DEPTH, DIYA_TILE, LIGHT, TILESET_IMAGE, TILESET_NAME, VISUAL_LAYERS, propKey } from '../config';
import type { LightSource } from './Lighting';
import { TileAnimator } from './TileAnimator';

// Props that give off light at night (offsets from the prop's bottom-left corner).
const PROP_LIGHTS: Record<string, { dx: number; dy: number; radius: number }> = {
  streetlamp: { dx: 8, dy: -26, radius: 44 },
};

export interface BuiltMap {
  map: Phaser.Tilemaps.Tilemap;
  ground: Phaser.Tilemaps.TilemapLayer; // hidden logic layer: collision
  animator: TileAnimator;
  lights: LightSource[];
  props: Phaser.GameObjects.Image[];
  /** Every prop by name, with its bottom-left corner (benches, beds, TVs...) */
  propList: { name: string; x: number; y: number; w: number; h: number }[];
}

// Builds a Tiled map: the hidden logic layer, the art layers, animated tiles, y-sorted props and light sources.
export function buildMap(scene: Phaser.Scene, key: string): BuiltMap {
  const map = scene.make.tilemap({ key });
  const logic = map.addTilesetImage(TILESET_NAME, TILESET_IMAGE)!;
  const art = map.addTilesetImage(ART_TILESET_NAME, ART_TILES)!;

  const ground = map.createLayer('ground', logic, 0, 0) as Phaser.Tilemaps.TilemapLayer;
  ground.setVisible(false);
  ground.setCollisionByProperty({ collides: true });

  const layers: Phaser.Tilemaps.TilemapLayer[] = [];
  VISUAL_LAYERS.forEach((name, i) => {
    if (!map.getLayer(name)) return;
    const layer = map.createLayer(name, art, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    layer.setDepth(i);
    layers.push(layer);
  });

  const lights: LightSource[] = [];
  // Diyas painted on the decor layer
  const decor = layers.find((l) => l.layer.name === 'decor');
  if (decor) {
    const diyaGid = art.firstgid + DIYA_TILE;
    for (const row of decor.layer.data)
      for (const tile of row)
        if (tile.index === diyaGid) lights.push({ x: tile.pixelX + 8, y: tile.pixelY + 10, radius: LIGHT.diyaRadius, warm: true, flicker: true });
  }
  const animator = new TileAnimator(map, layers);

  // Props: Tiled tile objects from the "props" image collection. Texture key = PNG file name.
  const props: Phaser.GameObjects.Image[] = [];
  const propList: BuiltMap['propList'] = [];
  const raw = scene.cache.tilemap.get(key)?.data as {
    tilesets: { firstgid: number; tiles?: { id: number; image?: string }[] }[];
    layers: { name: string; objects?: { gid?: number; x: number; y: number }[] }[];
  };
  const propLayer = raw?.layers.find((l) => l.name === 'props');
  for (const o of propLayer?.objects ?? []) {
    if (!o.gid) continue;
    const ts = [...raw.tilesets].reverse().find((t) => t.firstgid <= o.gid!);
    const image = ts?.tiles?.find((t) => t.id === o.gid! - ts.firstgid)?.image;
    if (!image) continue;
    const name = image.split('/').pop()!.replace('.png', '');
    if (!scene.textures.exists(propKey(name))) continue;
    const img = scene.add.image(o.x, o.y, propKey(name)).setOrigin(0, 1).setDepth(DEPTH.entity(o.y));
    props.push(img);
    propList.push({ name, x: o.x, y: o.y, w: img.width, h: img.height });
    const l = PROP_LIGHTS[name];
    if (l) lights.push({ x: o.x + l.dx, y: o.y + l.dy, radius: l.radius, warm: true, flicker: false });
  }

  return { map, ground, animator, lights, props, propList };
}
