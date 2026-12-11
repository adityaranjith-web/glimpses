import Phaser from 'phaser';
import { ART_TILES, CAMPUS_MAP, GAME_HEIGHT, GAME_WIDTH, SCENE, TILESET_IMAGE, interiorKey, particleKey, propKey } from '../config';
import { music } from '../systems/Music';
import { sfx } from '../systems/Sfx';
import { settings } from '../systems/Settings';
import tilesetUrl from '../maps/tileset.png';
import campusUrl from '../maps/campus.json?url';
import artTilesUrl from '../../assets/placeholder/tiles/campus_tiles.png';

// Every interior map in src/maps/interiors/<id>.json is loaded automatically.
const interiorUrls = import.meta.glob<string>('../maps/interiors/*.json', { query: '?url', import: 'default', eager: true });
// Every prop and particle PNG in assets/placeholder/ is loaded automatically (key = file name).
const propUrls = import.meta.glob<string>('../../assets/placeholder/props/*.png', { query: '?url', import: 'default', eager: true });
const particleUrls = import.meta.glob<string>('../../assets/placeholder/particles/*.png', { query: '?url', import: 'default', eager: true });
// Character and animal sheets (16x16 frames, layout in ART.md). Key = sheet-<file name>.
const sheetUrls = {
  ...import.meta.glob<string>('../../assets/characters/**/*.png', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob<string>('../../assets/placeholder/animals/*.png', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob<string>('../../assets/placeholder/entities/*.png', { query: '?url', import: 'default', eager: true }),
};
// Music: assets/audio/music/<name>.mp3 -> key music-<name> (see src/systems/Music.ts)
const musicUrls = import.meta.glob<string>('../../assets/audio/music/*.mp3', { query: '?url', import: 'default', eager: true });
const baseName = (path: string) => path.split('/').pop()!.replace(/\.(json|png|mp3)$/, '');

// Loads assets, then starts the title.
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE.Boot);
  }

  preload(): void {
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Loading...', { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0' })
      .setOrigin(0.5);

    this.load.image(TILESET_IMAGE, tilesetUrl);
    this.load.image(ART_TILES, artTilesUrl);
    this.load.tilemapTiledJSON(CAMPUS_MAP, campusUrl);
    for (const [path, url] of Object.entries(interiorUrls)) this.load.tilemapTiledJSON(interiorKey(baseName(path)), url);
    for (const [path, url] of Object.entries(propUrls)) this.load.image(propKey(baseName(path)), url);
    for (const [path, url] of Object.entries(musicUrls)) this.load.audio(`music-${baseName(path).replace('.mp3', '')}`, url);
    for (const [path, url] of Object.entries(sheetUrls)) this.load.spritesheet(`sheet-${baseName(path)}`, url, { frameWidth: 16, frameHeight: 16 });
    for (const [path, url] of Object.entries(particleUrls)) {
      const name = baseName(path);
      if (name === 'moth') this.load.spritesheet(particleKey(name), url, { frameWidth: 3, frameHeight: 3 });
      else this.load.image(particleKey(name), url);
    }
  }

  create(): void {
    sfx.init(this.game);
    music.init(this.game);
    const applyMaster = () => (this.game.sound.volume = settings.masterVolume);
    applyMaster();
    settings.onChange(applyMaster);
    this.scene.start(SCENE.Title);
  }
}
