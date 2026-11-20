import Phaser from 'phaser';
import { CAMPUS_MAP, GAME_HEIGHT, GAME_WIDTH, SCENE, TILESET_IMAGE, interiorKey } from '../config';
import { createLightTextures } from '../systems/Lighting';
import tilesetUrl from '../maps/tileset.png';
import campusUrl from '../maps/campus.json?url';

// Every interior map in src/maps/interiors/<id>.json is loaded automatically.
const interiorUrls = import.meta.glob<string>('../maps/interiors/*.json', {
  query: '?url',
  import: 'default',
  eager: true,
});

// Loads assets, then starts the title.
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE.Boot);
  }

  preload(): void {
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Loading...', { fontFamily: 'monospace', fontSize: '8px', color: '#8a8498' })
      .setOrigin(0.5);

    this.load.image(TILESET_IMAGE, tilesetUrl);
    this.load.tilemapTiledJSON(CAMPUS_MAP, campusUrl);
    for (const [path, url] of Object.entries(interiorUrls)) {
      const id = path.split('/').pop()!.replace('.json', '');
      this.load.tilemapTiledJSON(interiorKey(id), url);
    }
  }

  create(): void {
    createLightTextures(this);
    this.scene.start(SCENE.Title);
  }
}
