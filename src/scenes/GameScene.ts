import Phaser from 'phaser';
import { NPCS } from '../data/npcs';
import { Npc } from '../entities/Npc';
import { Wanderer } from '../entities/Wanderer';
import { RESIDENTS } from '../data/residents';
import { Player } from '../entities/Player';
import { gameState, STUDENTS_BACK_DAY } from '../systems/GameState';
import { Lighting } from '../systems/Lighting';
import { buildMap } from '../systems/MapVisuals';
import { Particles } from '../systems/Particles';
import type { TileAnimator } from '../systems/TileAnimator';
import { DialogueBox } from '../ui/DialogueBox';
import { CampusMap } from '../ui/CampusMap';
import { Prompt } from '../ui/Prompt';
import { Chaser } from '../entities/Chaser';
import { CAMPUS_MAP, DEPTH, Facing, SCENE, TILE, propKey } from '../config';
import { saveGame, SaveData } from '../systems/SaveSystem';
import type { Pausable } from './PauseScene';
import { ArrivalNight, converse } from '../systems/ArrivalNight';
import { kaapiPending } from '../data/catMemes';
import { sfx } from '../systems/Sfx';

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
export class GameScene extends Phaser.Scene implements Pausable {
  private player!: Player;
  private lighting!: Lighting;
  private particles!: Particles;
  private animator!: TileAnimator;
  private campusMap!: CampusMap;
  private dialogue!: DialogueBox;
  private npcs: Npc[] = [];
  private wanderers: Wanderer[] = [];
  private fileItem?: Phaser.GameObjects.Rectangle;
  private talkKeys!: Phaser.Input.Keyboard.Key[];
  private chaser!: Chaser;
  private arrival!: ArrivalNight;
  private prompt!: Prompt;
  private benches: { x: number; y: number }[] = []; // seat centres
  private resting: { x: number; y: number } | null = null;
  private nextHeal = 0;
  private floppies: { img: Phaser.GameObjects.Image; disk: number }[] = [];
  private staring = new Set<Wanderer>();
  private girlsNoticeAt = 0;
  private kaapiMark!: Phaser.GameObjects.Text;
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
    if (!gameState.paused) gameState.inputLocked = false; // never start a scene stuck from a previous one
    gameState.indoors = false;
    if (!this.scene.isActive(SCENE.Hud)) this.scene.launch(SCENE.Hud);

    const { map, ground, animator, lights, propList } = buildMap(this, CAMPUS_MAP);
    this.benches = propList.filter((p) => p.name === 'bench').map((p) => ({ x: p.x + p.w / 2, y: p.y - 7 }));
    this.resting = null;
    this.staring.clear();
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

    // Floppy disks: only out at night, gone once picked up.
    this.floppies = [];
    for (const o of map.getObjectLayer('items')?.objects ?? []) {
      if (o.type !== 'floppy') continue;
      const disk = Number(prop(o, 'disk'));
      if (gameState.disksFound.includes(disk)) continue;
      const img = this.add.image(o.x!, o.y!, propKey('floppy')).setDepth(DEPTH.entity(o.y! + 4)).setVisible(false);
      this.physics.add.existing(img, true);
      this.physics.add.overlap(this.player.sprite, img, () => this.pickFloppy(disk, img));
      this.floppies.push({ img, disk });
    }

    this.chaser = new Chaser(this, ground, this.player.sprite);
    this.input.keyboard!.on('keydown-ESC', () => this.openPause());
    this.campusMap = new CampusMap(
      this,
      () => ({ x: this.player.sprite.x, y: this.player.sprite.y, facing: this.player.facing }),
      () => [this.chaser.position].filter((p): p is { x: number; y: number } => !!p),
    );
    this.prompt = new Prompt(this);
    this.kaapiMark = this.add
      .text(0, 0, '!', { fontFamily: 'monospace', fontSize: '10px', color: '#a56850', stroke: '#262d2f', strokeThickness: 3 })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.dialogue - 2)
      .setVisible(false);
    this.dialogue = new DialogueBox(this);
    this.arrival = new ArrivalNight(this, this.dialogue, this.player.sprite, ground, { x: start?.x ?? 0, y: start?.y ?? 0 });
    const kb = this.input.keyboard!;
    this.talkKeys = [kb.addKey('E'), kb.addKey('SPACE')];

    this.lighting = new Lighting(this, this.player.sprite, this.player.facing, lights, true);
    this.particles = new Particles(this, lights.filter((l) => !l.flicker), true);

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    (this.player.sprite.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main.startFollow(this.player.sprite, true);
    this.cameras.main.fadeIn(200);
  }

  private enter(door: Phaser.Types.Tilemaps.TiledObject): void {
    if (this.entering || this.dialogue.isOpen) return;
    // Hostel Blocks 1 and 2 are the girls' hostels: Arun can't go in.
    const id = String(prop(door, 'interior'));
    if (id === 'h1' || id === 'h2') {
      if (this.time.now > this.girlsNoticeAt) {
        this.girlsNoticeAt = this.time.now + 4000;
        gameState.banner("Girls' hostel.\nThe warden's sign: NO BOYS BEYOND THIS POINT.", 3000);
      }
      const body = this.player.sprite.body as Phaser.Physics.Arcade.Body;
      body.reset(Number(prop(door, 'exitX')), Number(prop(door, 'exitY')));
      return;
    }
    this.entering = true;
    sfx.door();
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

  /** Where you are, for a checkpoint save. */
  checkpoint(): SaveData['where'] {
    const p = this.player.sprite;
    return { scene: 'Game', x: Math.round(p.x), y: Math.round(p.y), facing: this.player.facing };
  }

  private openPause(): void {
    if (this.campusMap.open || this.entering || this.scene.isActive(SCENE.Cutscene)) return;
    this.scene.launch(SCENE.Pause, { from: this.scene.key });
    this.scene.bringToTop(SCENE.Pause);
    this.scene.pause();
  }

  private pickFloppy(disk: number, img: Phaser.GameObjects.Image): void {
    if (!img.visible || gameState.disksFound.includes(disk)) return;
    gameState.disksFound.push(disk);
    sfx.pickup();
    img.destroy();
    this.floppies = this.floppies.filter((f) => f.img !== img);
    gameState.banner('You found a floppy disk.\nFind a TV or monitor to play it.', 3500);
    void saveGame();
  }

  // Sitting on a bench restores health, one heart every 2 seconds. E again to stand up.
  private toggleRest(seat: { x: number; y: number } | null): void {
    const body = this.player.sprite.body as Phaser.Physics.Arcade.Body;
    if (this.resting || !seat) {
      this.resting = null;
      gameState.inputLocked = false;
      body.reset(this.player.sprite.x, this.player.sprite.y + 12);
      return;
    }
    this.resting = seat;
    gameState.inputLocked = true;
    body.reset(seat.x, seat.y);
    this.player.facing = 'down';
    this.nextHeal = this.time.now + 2000;
  }

  private nearestBench(): { x: number; y: number } | undefined {
    const p = this.player.sprite;
    return this.benches.find((b) => Math.abs(b.x - p.x) < 20 && Math.abs(b.y - p.y) < 18);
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
    const raw = this.cache.tilemap.get(CAMPUS_MAP).data as { layers: { name: string; objects?: { name: string; properties?: { name: string; value: unknown }[] }[] }[] };
    const doorSpot = (name: string) => {
      const d = raw.layers.find((l) => l.name === 'doors')?.objects?.find((o) => o.name === name);
      const v = (n: string) => Number(d?.properties?.find((p) => p.name === n)?.value);
      return d ? { x: v('exitX') - TILE * 3, y: v('exitY') + TILE } : null;
    };
    this.wanderers = RESIDENTS.map((def) => {
      const pool = def.kind === 'human' || Math.random() < 0.4 ? paths : open;
      const home = def.home ? doorSpot(def.home) : null;
      const [x, y] = home ? [home.x, home.y] : pool[Math.floor(Math.random() * pool.length)];
      const w = new Wanderer(this, def, x, y, ground);
      w.home = home;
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

  /** Kaapi's real conversation, if he has one for you today. */
  private kaapiPending() {
    return kaapiPending(gameState.day, Number(gameState.flags.kaapiHeard ?? 0), gameState.flags.kaapiDay === gameState.day);
  }

  private talk(npc: Npc | Wanderer): void {
    if (npc instanceof Wanderer && npc.def.id === 'cat_kaapi' && this.kaapiPending()) {
      const p = this.kaapiPending()!;
      npc.talkTo(this.player.sprite.x, this.player.sprite.y, true);
      gameState.inputLocked = true;
      converse(this.dialogue, p.lines, () => {
        if (!gameState.paused) gameState.inputLocked = false;
        npc.talkTo(0, 0, false);
        gameState.flags.kaapiHeard = p.index + 1;
        gameState.flags.kaapiDay = gameState.day;
        void saveGame();
      });
      return;
    }
    if (npc instanceof Wanderer) {
      const lines = npc.def.talk ? npc.def.talk() : npc.def.lines[Math.floor(Math.random() * npc.def.lines.length)];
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
    // The students only come back on Monday (Day 4): until then the campus is empty of people.
    const studentsBack = gameState.day >= STUDENTS_BACK_DAY;
    for (const n of this.npcs) n.setPresent(day && studentsBack);
    // People stay in after dark; the cats and dogs don't.
    for (const w of this.wanderers) {
      w.setPresent(w.def.kind !== 'human' || (day && gameState.day >= (w.def.arrives ?? STUDENTS_BACK_DAY)));
      w.update(time);
    }
    this.fileItem?.setVisible(gameState.task === 'active');
    for (const f of this.floppies) f.img.setVisible(!day);
    this.chaser.update(time);
    this.arrival.update();

    // At night the cats stop and watch you.
    for (const w of this.wanderers) {
      if (w.def.kind !== 'cat') continue;
      const close = !day && Phaser.Math.Distance.Between(w.sprite.x, w.sprite.y, this.player.sprite.x, this.player.sprite.y) < TILE * 6;
      if (close) { w.talkTo(this.player.sprite.x, this.player.sprite.y, true); this.staring.add(w); }
      else if (this.staring.delete(w)) w.talkTo(0, 0, false);
    }

    if (this.resting && time >= this.nextHeal) {
      this.nextHeal = time + 2000;
      if (gameState.health < gameState.maxHealth) gameState.heal(1);
    }

    this.player.update();
    this.lighting.setFacing(this.player.facing);
    this.campusMap.update(time);

    // Talking: E / Space
    const pressed = this.talkKeys.some((k) => Phaser.Input.Keyboard.JustDown(k));
    this.dialogue.update(delta);
    const near = this.dialogue.isOpen ? undefined : this.nearestNpc();
    for (const n of [...this.npcs, ...this.wanderers]) n.prompt.setVisible(n === near);
    // Kaapi: an "!" over his head when he has something to tell you
    const kaapi = this.wanderers.find((w) => w.def.id === 'cat_kaapi');
    const pending = !!kaapi?.present && !!this.kaapiPending() && !this.dialogue.isOpen;
    this.kaapiMark.setVisible(pending);
    if (pending && kaapi) {
      this.kaapiMark.setPosition(Math.round(kaapi.sprite.x), Math.round(kaapi.sprite.y - 8 - (Math.floor(time / 300) % 2)));
      if (near === kaapi) { kaapi.prompt.setVisible(false); this.prompt.show(kaapi.sprite.x, kaapi.sprite.y - 24, 'Kaapi wants to speak with you'); }
    }
    const bench = near || this.dialogue.isOpen ? undefined : this.resting ?? this.nearestBench();
    if (bench) this.prompt.show(bench.x, bench.y - 10, this.resting ? 'Stand up' : gameState.health < gameState.maxHealth ? 'Rest' : 'Sit');
    else if (!(pending && near === kaapi)) this.prompt.hide();
    if (pressed) {
      if (this.dialogue.isOpen) this.dialogue.next();
      else if (near && !gameState.inputLocked) this.talk(near);
      else if (this.resting) this.toggleRest(null);
      else if (bench && !gameState.inputLocked) this.toggleRest(bench);
    }
  }
}
