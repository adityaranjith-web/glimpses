import Phaser from 'phaser';
import { CAMPUS_MAP, DEBUG, DEPTH, Facing, SCENE } from '../config';
import { NPCS } from '../data/npcs';
import { Npc } from '../entities/Npc';
import { Wanderer } from '../entities/Wanderer';
import { RESIDENTS } from '../data/residents';
import { Player } from '../entities/Player';
import { gameState } from '../systems/GameState';
import { Lighting } from '../systems/Lighting';
import { buildMap } from '../systems/MapVisuals';
import { Particles } from '../systems/Particles';
import type { TileAnimator } from '../systems/TileAnimator';
import { DialogueBox } from '../ui/DialogueBox';
import { Minimap } from '../ui/Minimap';

interface SpawnData {
  spawnX?: number;
  spawnY?: number;
  facing?: Facing;
}

const prop = (obj: Phaser.Types.Tilemaps.TiledObject, name: string) =>
  (obj.properties as { name: string; value: unknown }[] | undefined)?.find((p) => p.name === name)?.value;

const OUTWARD: Record<string, Facing> = { S: 'down', N: 'up', E: 'right', W: 'left' };
const TALK_DISTANCE = 26; // px between centres

// The campus: one big tilemap (src/maps/campus.json) with doors leading to interior scenes.
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private lighting!: Lighting;
  private particles!: Particles;
  private animator!: TileAnimator;
  private minimap?: Minimap;
  private dialogue!: DialogueBox;
  private npcs: Npc[] = [];
  private wanderers: Wanderer[] = [];
  private fileItem?: Phaser.GameObjects.Rectangle;
  private talkKeys!: Phaser.Input.Keyboard.Key[];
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
    gameState.indoors = false;
    if (!this.scene.isActive(SCENE.Hud)) this.scene.launch(SCENE.Hud);

    const { map, ground, animator, lights } = buildMap(this, CAMPUS_MAP);
    this.animator = animator;

    // Player start: coming back out of a building, or the start point at the Main Gate.
    const start = map.findObject('spawns', (o) => o.name === 'player_start');
    this.player = new Player(
      this,
      this.spawn?.spawnX ?? start?.x ?? 0,
      this.spawn?.spawnY ?? start?.y ?? 0,
      this.spawn?.facing ?? 'left',
    );
    this.physics.add.collider(this.player.sprite, ground);

    // Doors: overlap zones that start the matching interior scene.
    for (const d of map.getObjectLayer('doors')?.objects ?? []) {
      const zone = this.add.zone(d.x! + d.width! / 2, d.y! + d.height! / 2, d.width!, d.height!);
      this.physics.add.existing(zone, true);
      this.physics.add.overlap(this.player.sprite, zone, () => this.enter(d));
    }

    // NPCs (day only) and the task item.
    this.npcs = [];
    for (const o of map.getObjectLayer('npcs')?.objects ?? []) {
      const def = NPCS[String(prop(o, 'id'))];
      if (!def) continue;
      const npc = new Npc(this, def, o.x!, o.y!);
      this.physics.add.collider(this.player.sprite, npc.sprite);
      this.npcs.push(npc);
    }
    this.spawnWanderers(ground);

    const item = map.getObjectLayer('items')?.objects.find((o) => prop(o, 'id') === 'lost_file');
    if (item) {
      this.fileItem = this.add.rectangle(item.x!, item.y!, 8, 10, 0x438b88).setStrokeStyle(1, 0x83b3b0).setDepth(DEPTH.entity(item.y! + 5));
      this.physics.add.existing(this.fileItem, true);
      this.physics.add.overlap(this.player.sprite, this.fileItem, () => this.collectFile());
    }

    this.dialogue = new DialogueBox(this);
    const kb = this.input.keyboard!;
    this.talkKeys = [kb.addKey('E'), kb.addKey('SPACE')];

    this.lighting = new Lighting(this, this.player.sprite, this.player.facing, lights, true);
    this.particles = new Particles(this, lights.filter((l) => !l.flicker), true);

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    (this.player.sprite.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.startFollow(this.player.sprite, true);
    this.cameras.main.fadeIn(200);

    if (DEBUG) {
      this.minimap = new Minimap(this, map, this.player.sprite);
      kb.on('keydown-M', () => this.minimap!.toggle());
    }
  }

  private enter(door: Phaser.Types.Tilemaps.TiledObject): void {
    if (this.entering || this.dialogue.isOpen) return;
    this.entering = true;
    const data = {
      id: String(prop(door, 'interior')),
      title: String(prop(door, 'title')),
      returnX: Number(prop(door, 'exitX')),
      returnY: Number(prop(door, 'exitY')),
      returnFacing: OUTWARD[String(prop(door, 'side'))] ?? 'down',
    };
    this.cameras.main.fadeOut(150);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(SCENE.Interior, data));
  }

  private collectFile(): void {
    if (gameState.task !== 'active') return;
    gameState.task = 'hasFile';
    gameState.banner('Got the file.\nBring it back to Moss.', 3000);
  }

  // Residents and animals start on random open tiles: people on paths, animals on paths or grass.
  private spawnWanderers(ground: Phaser.Tilemaps.TilemapLayer): void {
    const paths: [number, number][] = [];
    const open: [number, number][] = [];
    ground.forEachTile((t) => {
      if (t.index === 2) paths.push([t.pixelX + 8, t.pixelY + 8]);
      if (t.index === 1 || t.index === 5) open.push([t.pixelX + 8, t.pixelY + 8]);
    });
    this.wanderers = RESIDENTS.map((def) => {
      const pool = def.kind === 'human' || Math.random() < 0.4 ? paths : open;
      const [x, y] = pool[Math.floor(Math.random() * pool.length)];
      const w = new Wanderer(this, def, x, y, ground);
      this.physics.add.collider(w.sprite, ground);
      return w;
    });
  }

  private nearestNpc(): Npc | Wanderer | undefined {
    let best: Npc | Wanderer | undefined;
    let bestDist = TALK_DISTANCE;
    for (const n of [...this.npcs, ...this.wanderers]) {
      if (!n.present) continue;
      const d = Phaser.Math.Distance.Between(n.sprite.x, n.sprite.y, this.player.sprite.x, this.player.sprite.y);
      if (d < bestDist) {
        best = n;
        bestDist = d;
      }
    }
    return best;
  }

  private talk(npc: Npc | Wanderer): void {
    if (npc instanceof Wanderer) {
      const lines = npc.def.lines[Math.floor(Math.random() * npc.def.lines.length)];
      npc.talkTo(this.player.sprite.x, this.player.sprite.y, true);
      gameState.inputLocked = true;
      const speaker = npc.def.kind === 'human' ? npc.def.name : `${npc.def.name} (${npc.def.kind})`;
      this.dialogue.open(speaker, lines, () => {
        if (!gameState.paused) gameState.inputLocked = false;
        npc.talkTo(0, 0, false);
      });
      return;
    }
    const before = gameState.task;
    const { pages, task } = npc.def.talk(before, npc.timesTalked);
    npc.timesTalked += 1;
    gameState.inputLocked = true;
    this.dialogue.open(npc.def.name, pages, () => {
      if (!gameState.paused) gameState.inputLocked = false; // paused = dawn sequence owns the lock
      if (task && task !== before) {
        gameState.task = task;
        if (task === 'active') gameState.banner('New task:\nfind Moss\'s file', 3000);
        if (task === 'done') gameState.banner('Task complete', 3000);
      }
    });
  }

  update(time: number, delta: number): void {
    this.animator.update(time);
    this.particles.update(time, delta);
    const day = !gameState.isNight;
    for (const n of this.npcs) n.setPresent(day);
    // People stay in after dark; the cats and dogs don't.
    for (const w of this.wanderers) {
      w.setPresent(day || w.def.kind !== 'human');
      w.update(time);
    }
    this.fileItem?.setVisible(gameState.task === 'active');

    this.player.update();
    this.lighting.setFacing(this.player.facing);
    this.minimap?.update();

    // Talking: E / Space
    const pressed = this.talkKeys.some((k) => Phaser.Input.Keyboard.JustDown(k));
    this.dialogue.update(delta);
    const near = this.dialogue.isOpen ? undefined : this.nearestNpc();
    for (const n of [...this.npcs, ...this.wanderers]) n.prompt.setVisible(n === near);
    if (pressed) {
      if (this.dialogue.isOpen) this.dialogue.next();
      else if (near && !gameState.inputLocked) this.talk(near);
    }
  }
}
