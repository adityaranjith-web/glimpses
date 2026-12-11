import Phaser from 'phaser';
import { DEPTH, Facing, GAME_HEIGHT, SCENE, interiorKey } from '../config';
import { Player } from '../entities/Player';
import { gameState } from '../systems/GameState';
import { Lighting } from '../systems/Lighting';
import { buildMap, BuiltMap } from '../systems/MapVisuals';
import { Particles } from '../systems/Particles';
import type { InteriorStart } from '../systems/places';
import { saveGame, SaveData } from '../systems/SaveSystem';
import type { Pausable } from './PauseScene';
import type { TileAnimator } from '../systems/TileAnimator';
import { Prompt } from '../ui/Prompt';
import { DialogueBox } from '../ui/DialogueBox';
import { MessMorning } from '../systems/MessMorning';
import { Wanderer } from '../entities/Wanderer';
import { RESIDENTS } from '../data/residents';
import { STUDENTS_BACK_DAY } from '../systems/GameState';
import { sfx } from '../systems/Sfx';
import { CampusMap } from '../ui/CampusMap';

const USE_DISTANCE = 26;
const SLEEP_FROM = 20 * 60; // you can go to bed from 8 PM (or any time at night)

const title0 = (map: Phaser.Tilemaps.Tilemap, fallback: string) =>
  (map.properties as { name: string; value: string }[] | undefined)?.find((p) => p.name === 'title')?.value ?? fallback;

// A small separate map (src/maps/interiors/<id>.json) for one building. Your bed (sleep, saves the
// game) is in Hostel Block 3; TVs play floppy disks you found at night.
export class InteriorScene extends Phaser.Scene implements Pausable {
  private player!: Player;
  private lighting!: Lighting;
  private particles!: Particles;
  private animator!: TileAnimator;
  private info!: InteriorStart;
  private leaving = false;
  private prompt!: Prompt;
  private useKeys!: Phaser.Input.Keyboard.Key[];
  private furniture: BuiltMap['propList'] = [];
  private campusMap!: CampusMap;
  private dialogue!: DialogueBox;
  private mess: MessMorning | null = null;
  private people: Wanderer[] = [];

  constructor() {
    super(SCENE.Interior);
  }

  init(data: InteriorStart): void {
    this.info = data;
  }

  create(): void {
    this.leaving = false;
    if (!gameState.paused) gameState.inputLocked = false; // never start a scene stuck from a previous one
    gameState.indoors = true;
    if (!this.scene.isActive(SCENE.Hud)) this.scene.launch(SCENE.Hud);

    const { map, ground, animator, lights, propList } = buildMap(this, interiorKey(this.info.id));
    this.animator = animator;
    this.furniture = propList.filter((p) => ['bed', 'tv', 'bucket', 'serving_counter'].includes(p.name));
    this.mess = null;
    this.cameras.main.setBackgroundColor('#262d2f');

    const start = map.findObject('spawns', (o) => o.name === 'player_start')!;
    const exit = map.findObject('exits', (o) => o.name === 'exit')!;
    const ex = exit.x! + exit.width! / 2;
    const ey = exit.y! + exit.height! / 2;
    let sx = start.x!, sy = start.y!;
    let facing: Facing;
    const bed = this.furniture.find((f) => f.name === 'bed');
    if (this.info.at) {
      sx = this.info.at.x;
      sy = this.info.at.y;
      facing = this.info.at.facing;
    } else if (this.info.spawn === 'bed' && bed) {
      sx = bed.x + 16;
      sy = bed.y + 10;
      facing = 'down';
    } else {
      // Face away from the exit when arriving.
      const dx = sx - ex, dy = sy - ey;
      facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    }
    this.player = new Player(this, sx, sy, facing);
    this.physics.add.collider(this.player.sprite, ground);

    const zone = this.add.zone(ex, ey, exit.width!, exit.height!);
    this.physics.add.existing(zone, true);
    this.physics.add.overlap(this.player.sprite, zone, () => this.leave());

    this.lighting = new Lighting(this, this.player.sprite, this.player.facing, lights, false);
    this.particles = new Particles(this, [], false);
    this.prompt = new Prompt(this);
    this.dialogue = new DialogueBox(this);
    this.placePeople(ground);
    if (this.info.id === 'h4') {
      const counter = propList.find((p) => p.name === 'serving_counter');
      const table = propList.filter((p) => p.name === 'mess_table')[5];
      this.mess = new MessMorning(this, this.dialogue, this.player.sprite, counter, table);
    }
    this.input.keyboard!.on('keydown-ESC', () => this.openPause());
    // Indoors the map shows you at this building's door; nothing hunts you inside.
    this.campusMap = new CampusMap(this, () => ({ x: this.info.returnX, y: this.info.returnY, facing: this.player.facing }), () => [], title0(map, this.info.title));
    const kb = this.input.keyboard!;
    this.useKeys = [kb.addKey('E'), kb.addKey('SPACE')];

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.startFollow(this.player.sprite, true);
    this.cameras.main.fadeIn(200);

    const title = (map.properties as { name: string; value: string }[] | undefined)?.find((p) => p.name === 'title')?.value ?? this.info.title;
    this.add
      .text(4, GAME_HEIGHT - 4, title, { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0', stroke: '#262d2f', strokeThickness: 2 })
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.dialogue);
  }

  /** Where you are, for a checkpoint save. */
  checkpoint(): SaveData['where'] {
    const p = this.player.sprite;
    return { scene: 'Interior', interior: { ...this.info, spawn: undefined, at: { x: Math.round(p.x), y: Math.round(p.y), facing: this.player.facing } } };
  }

  private openPause(): void {
    if (this.campusMap.open || this.leaving || this.scene.isActive(SCENE.Tape)) return;
    this.scene.launch(SCENE.Pause, { from: this.scene.key });
    this.scene.bringToTop(SCENE.Pause);
    this.scene.pause();
  }

  /** Students who are back (by now) and live in this hostel, standing about in the rooms. */
  private placePeople(ground: Phaser.Tilemaps.TilemapLayer): void {
    const living = RESIDENTS.filter((r) => r.hostel === this.info.id && gameState.day >= (r.arrives ?? STUDENTS_BACK_DAY));
    const spots: [number, number][] = [];
    ground.forEachTile((t) => {
      if (t.index === 4 && (t.y < 6 || t.y > 8) && t.x > 6) spots.push([t.pixelX + 8, t.pixelY + 8]); // rooms, not the corridor or your room
    });
    this.people = living.map((def, i) => {
      const [x, y] = spots[(i * 37 + gameState.day * 11) % Math.max(1, spots.length)];
      const w = new Wanderer(this, def, x, y, ground);
      this.physics.add.collider(w.sprite, ground);
      return w;
    });
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx.door();
    this.cameras.main.fadeOut(150);
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start(SCENE.Game, { spawnX: this.info.returnX, spawnY: this.info.returnY, facing: this.info.returnFacing }),
    );
  }

  private near(): BuiltMap['propList'][number] | undefined {
    const p = this.player.sprite;
    // From the prop's bottom edge to the player's feet
    return this.furniture.find((f) => Phaser.Math.Distance.Between(f.x + f.w / 2, f.y, p.x, p.y + 8) < USE_DISTANCE);
  }

  private use(f: BuiltMap['propList'][number]): void {
    if (f.name === 'bucket') {
      if (gameState.task === 'takeBath') gameState.events.emit('bath');
      else gameState.banner('You already had a bath.\nUnlike some people.', 2500);
      return;
    }
    if (f.name === 'serving_counter') {
      if (gameState.flags.breakfastDay === gameState.day) return gameState.banner('Seconds? The cook glares at you.', 2500);
      gameState.flags.breakfastDay = gameState.day;
      gameState.heal(gameState.maxHealth);
      gameState.banner('Idli, sambar, chutney.\nYou feel human again.', 3000);
      return;
    }
    if (f.name === 'bed') {
      if (!gameState.isNight && gameState.minutes < SLEEP_FROM) {
        gameState.banner('Not tired yet.\n(You can sleep from 8 PM.)', 2500);
        return;
      }
      gameState.events.emit('sleep');
      return;
    }
    // TV: play the lowest-numbered disk you found but have not watched.
    const disk = [...gameState.disksFound].sort((a, b) => a - b).find((d) => !gameState.disksWatched.includes(d));
    if (!disk) {
      gameState.banner(gameState.disksFound.length ? 'You have watched every disk you found.' : 'Static. You need a floppy disk.', 2500);
      return;
    }
    gameState.paused = true;
    gameState.inputLocked = true;
    this.scene.launch(SCENE.Tape, { disk, returnTo: SCENE.Interior });
    this.scene.bringToTop(SCENE.Tape);
    this.scene.get(SCENE.Tape).events.once('tape-done', () => {
      gameState.disksWatched.push(disk);
      gameState.paused = false;
      gameState.inputLocked = false;
      void saveGame();
      this.scene.resume();
    });
    this.scene.pause();
  }

  update(time: number, delta: number): void {
    this.animator.update(time);
    this.particles.update(time, delta);
    this.player.update();
    this.lighting.setFacing(this.player.facing);
    this.campusMap.update(time);

    this.mess?.update();
    for (const w of this.people) w.update(time);
    const near = this.dialogue.isOpen ? undefined : this.people.find((w) => Phaser.Math.Distance.Between(w.sprite.x, w.sprite.y, this.player.sprite.x, this.player.sprite.y) < 24);
    for (const w of this.people) w.prompt.setVisible(w === near);
    const pressed = this.useKeys.some((k) => Phaser.Input.Keyboard.JustDown(k));
    this.dialogue.update(delta);
    if (this.dialogue.isOpen) {
      this.prompt.hide();
      if (pressed) this.dialogue.next();
      return;
    }
    const f = gameState.inputLocked ? undefined : this.near();
    const label: Record<string, string> = { bed: 'Sleep', tv: 'Insert disk', bucket: 'Bath', serving_counter: 'Eat' };
    if (f) this.prompt.show(f.x + f.w / 2, f.y - f.h - 2, label[f.name]);
    else this.prompt.hide();
    if (near && pressed && !gameState.inputLocked) {
      const lines = near.def.lines[Math.floor(Math.random() * near.def.lines.length)];
      near.talkTo(this.player.sprite.x, this.player.sprite.y, true);
      gameState.inputLocked = true;
      this.dialogue.open(near.def.name, lines, () => { gameState.inputLocked = false; near.talkTo(0, 0, false); });
      return;
    }
    if (f && pressed) this.use(f);
  }
}
