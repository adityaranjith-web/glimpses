import Phaser from 'phaser';
import { Facing, SCENE, interiorKey } from '../config';
import { Player } from '../entities/Player';
import { gameState } from '../systems/GameState';
import { Lighting } from '../systems/Lighting';
import { buildMap } from '../systems/MapVisuals';
import { Particles } from '../systems/Particles';
import type { TileAnimator } from '../systems/TileAnimator';

interface InteriorData {
  id: string;
  title: string;
  returnX: number; // where to put the player back on the campus map
  returnY: number;
  returnFacing: Facing;
}

// A small separate map (src/maps/interiors/<id>.json) for one building.
export class InteriorScene extends Phaser.Scene {
  private player!: Player;
  private lighting!: Lighting;
  private particles!: Particles;
  private animator!: TileAnimator;
  private info!: InteriorData;
  private leaving = false;

  constructor() {
    super(SCENE.Interior);
  }

  init(data: InteriorData): void {
    this.info = data;
  }

  create(): void {
    this.leaving = false;
    gameState.indoors = true;
    if (!this.scene.isActive(SCENE.Hud)) this.scene.launch(SCENE.Hud);

    const { map, ground, animator, lights } = buildMap(this, interiorKey(this.info.id));
    this.animator = animator;
    this.cameras.main.setBackgroundColor('#000000');

    const start = map.findObject('spawns', (o) => o.name === 'player_start')!;
    const exit = map.findObject('exits', (o) => o.name === 'exit')!;
    const ex = exit.x! + exit.width! / 2;
    const ey = exit.y! + exit.height! / 2;
    // Face away from the exit when arriving.
    const dx = start.x! - ex;
    const dy = start.y! - ey;
    const facing: Facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    this.player = new Player(this, start.x!, start.y!, facing);
    this.physics.add.collider(this.player.sprite, ground);

    const zone = this.add.zone(ex, ey, exit.width!, exit.height!);
    this.physics.add.existing(zone, true);
    this.physics.add.overlap(this.player.sprite, zone, () => this.leave());

    this.lighting = new Lighting(this, this.player.sprite, this.player.facing, lights, false);
    this.particles = new Particles(this, [], false);

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.startFollow(this.player.sprite, true);
    this.cameras.main.fadeIn(200);

    this.add
      .text(4, 14, this.info.title, { fontFamily: 'monospace', fontSize: '8px', color: '#d8d2e8', stroke: '#000000', strokeThickness: 2 })
      .setScrollFactor(0)
      .setDepth(600);
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(150);
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start(SCENE.Game, { spawnX: this.info.returnX, spawnY: this.info.returnY, facing: this.info.returnFacing }),
    );
  }

  update(time: number, delta: number): void {
    this.animator.update(time);
    this.particles.update(time, delta);
    this.player.update();
    this.lighting.setFacing(this.player.facing);
  }
}
