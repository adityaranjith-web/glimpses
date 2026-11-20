import Phaser from 'phaser';
import { CAMPUS_MAP, DEBUG, SCENE, TILESET_IMAGE, TILESET_NAME } from '../config';
import { Player } from '../entities/Player';
import { Minimap } from '../ui/Minimap';

interface SpawnData {
  spawnX?: number;
  spawnY?: number;
}

const prop = (obj: Phaser.Types.Tilemaps.TiledObject, name: string) =>
  (obj.properties as { name: string; value: unknown }[] | undefined)?.find((p) => p.name === name)?.value;

// The campus: one big tilemap (src/maps/campus.json) with doors leading to interior scenes.
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private minimap?: Minimap;
  private entering = false;
  private spawn?: SpawnData;

  constructor() {
    super(SCENE.Game);
  }

  init(data: SpawnData): void {
    this.spawn = data;
  }

  create(): void {
    this.entering = false;
    const map = this.make.tilemap({ key: CAMPUS_MAP });
    const tileset = map.addTilesetImage(TILESET_NAME, TILESET_IMAGE)!;
    const ground = map.createLayer('ground', tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    ground.setCollisionByProperty({ collides: true });

    // Player start: coming back out of a building, or the start point at the Main Gate.
    const start = map.findObject('spawns', (o) => o.name === 'player_start');
    const sx = this.spawn?.spawnX ?? start?.x ?? 0;
    const sy = this.spawn?.spawnY ?? start?.y ?? 0;
    this.player = new Player(this, sx, sy);
    this.physics.add.collider(this.player.sprite, ground);

    // Doors: overlap zones that start the matching interior scene.
    for (const d of map.getObjectLayer('doors')?.objects ?? []) {
      const zone = this.add.zone(d.x! + d.width! / 2, d.y! + d.height! / 2, d.width!, d.height!);
      this.physics.add.existing(zone, true);
      this.physics.add.overlap(this.player.sprite, zone, () => this.enter(d));
    }

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    (this.player.sprite.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.startFollow(this.player.sprite, true);
    this.cameras.main.fadeIn(200);

    if (DEBUG) {
      this.minimap = new Minimap(this, map, this.player.sprite);
      this.input.keyboard!.on('keydown-M', () => this.minimap!.toggle());
    }
  }

  private enter(door: Phaser.Types.Tilemaps.TiledObject): void {
    if (this.entering) return;
    this.entering = true;
    const data = {
      id: String(prop(door, 'interior')),
      title: String(prop(door, 'title')),
      returnX: Number(prop(door, 'exitX')),
      returnY: Number(prop(door, 'exitY')),
    };
    this.cameras.main.fadeOut(150);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(SCENE.Interior, data));
  }

  update(): void {
    this.player.update();
    this.minimap?.update();
  }
}
