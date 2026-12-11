import Phaser from 'phaser';
import { GAME_HEIGHT as H, GAME_WIDTH as W, SCENE } from '../config';
import { CUTSCENES, Shot, ShotArt } from '../data/cutscenes';
import { CutsceneAudio } from '../systems/CutsceneAudio';
import { gameState } from '../systems/GameState';
import { music } from '../systems/Music';
import { sfx } from '../systems/Sfx';

// Palette (ART.md)
const P = {
  black: 0x262d2f, night: 0x2a3c3d, tealDeep: 0x295555, teal: 0x30716f, sea: 0x438b88, tealLight: 0x61a19f, pale: 0x83b3b0,
  sand: 0xa18463, terracotta: 0xa56850, rust: 0x904a40, brick: 0x7b383a, maroon: 0x5e363e, plum: 0x655269, plumDark: 0x553e4d,
  plumDeep: 0x48313b, dusk: 0x6f6d7f, grey: 0x70706e, greyWarm: 0x5e5356, sage: 0x7e8d87, greyBlue: 0x778c96,
  leaf: 0x445d46, moss: 0x5b6d4e, greenDark: 0x32453b, olive: 0x7a7b59,
};
const BOX_H = 44;
const STAGE = H - BOX_H - 4; // the picture area above the dialogue box (pictures are composed to read above it)
const CHARS_PER_SEC = 38;
const READ_MS_PER_CHAR = 45; // auto-advance: how long a finished line stays up
const MIN_READ_MS = 1500;

type Pt = { x: number; y: number };

export interface CutsceneData {
  id: string;
  /** Scene to start afterwards. Leave out when the cutscene runs on top of a paused scene. */
  next?: { scene: string; data?: object };
}

// Plays a cutscene from src/data/cutscenes.ts like a short film: pseudo-3D pixel pictures (perspective
// roads, a perspective corridor, things moving in depth), generated sound, and dialogue that types
// itself and moves on by itself. E / Space / Enter: hurry the current line. Esc: skip the cutscene.
export class CutsceneScene extends Phaser.Scene {
  private shots: Shot[] = [];
  private shot = 0;
  private line = 0;
  private shown = 0;
  private lineDoneAt = -1;
  private shotStart = 0;
  private g!: Phaser.GameObjects.Graphics;
  private card!: Phaser.GameObjects.Text;
  private box!: Phaser.GameObjects.Container;
  private who!: Phaser.GameObjects.Text;
  private text!: Phaser.GameObjects.Text;
  private ending = false;
  private next?: CutsceneData['next'];
  private audio!: CutsceneAudio;
  private stung = false;
  private nextBeat = 0;
  private musicShot = -1;

  constructor() {
    super(SCENE.Cutscene);
  }

  init(data: CutsceneData): void {
    this.shots = CUTSCENES[data.id] ?? [];
    this.shot = 0;
    this.line = 0;
    this.shown = 0;
    this.lineDoneAt = -1;
    this.ending = false;
    this.stung = false;
    this.next = data.next;
  }

  create(): void {
    this.g = this.add.graphics();
    this.card = this.add
      .text(W / 2, H / 2, '', { fontFamily: 'monospace', fontSize: '10px', color: '#83b3b0', align: 'center', lineSpacing: 4 })
      .setOrigin(0.5);
    const bg = this.add.rectangle(4, H - BOX_H - 4, W - 8, BOX_H, P.black, 0.94).setOrigin(0).setStrokeStyle(1, P.sage);
    this.who = this.add.text(10, H - BOX_H, '', { fontFamily: 'monospace', fontSize: '8px', color: '#a56850' });
    this.text = this.add.text(10, H - BOX_H + 11, '', {
      fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0', wordWrap: { width: W - 24 }, lineSpacing: 2,
    });
    this.box = this.add.container(0, 0, [bg, this.who, this.text]);
    this.add.text(W - 6, 4, 'Esc skip', { fontFamily: 'monospace', fontSize: '8px', color: '#5e5356' }).setOrigin(1, 0);
    this.audio = new CutsceneAudio(this);

    const kb = this.input.keyboard!;
    kb.on('keydown-E', () => this.hurry());
    kb.on('keydown-SPACE', () => this.hurry());
    kb.on('keydown-ENTER', () => this.hurry());
    kb.on('keydown-ESC', () => this.finish());
    this.shotStart = this.time.now;
    gameState.musicOverride = true;
    this.cameras.main.fadeIn(500);
  }

  private get current(): Shot | undefined {
    return this.shots[this.shot];
  }

  /** Finish typing the line, or go on to the next one straight away. */
  private hurry(): void {
    const s = this.current;
    if (!s?.lines?.length) return this.nextShot();
    const full = s.lines[this.line].text.length;
    if (this.shown < full) this.shown = full;
    else this.nextLine();
  }

  private nextLine(): void {
    const s = this.current!;
    this.lineDoneAt = -1;
    if (s.lines && this.line + 1 < s.lines.length) {
      this.line++;
      this.shown = 0;
    } else this.nextShot();
  }

  private nextShot(): void {
    if (this.shot + 1 >= this.shots.length) return this.finish();
    this.shot++;
    this.line = 0;
    this.shown = 0;
    this.lineDoneAt = -1;
    this.shotStart = this.time.now;
  }

  private finish(): void {
    if (this.ending) return;
    this.ending = true;
    this.audio.stop();
    gameState.musicOverride = false;
    this.cameras.main.fadeOut(600);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.events.emit('cutscene-done');
      if (this.next) this.scene.start(this.next.scene, this.next.data);
      else this.scene.stop();
    });
  }

  update(time: number, delta: number): void {
    const s = this.current;
    if (!s) return;
    const t = time - this.shotStart;
    this.audio.setBed(s.art);
    this.audio.update(t, s.art);
    if (this.musicShot !== this.shot) {
      this.musicShot = this.shot;
      if (s.music) music.play(s.music === 'none' ? null : s.music);
    }
    // the 8-bit heartbeat under tense shots, speeding up the longer the shot runs
    if (s.beat && time >= this.nextBeat) {
      this.nextBeat = time + Math.max(520, 950 - t * 0.04);
      sfx.heartbeat(0.9);
    }
    this.draw(s.art, t);
    this.card.setText(s.card ?? '');
    const line = s.lines?.[this.line];
    this.box.setVisible(!!line);
    if (line) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(line.text.length, this.shown + (delta / 1000) * CHARS_PER_SEC);
      const now = Math.floor(this.shown);
      if (now > before && now % 2 === 0 && line.text[now - 1] !== ' ') this.audio.blip(line.who);
      this.who.setText(line.who ?? '');
      this.text.setText(line.text.slice(0, now));
      if (now >= line.text.length) {
        if (this.lineDoneAt < 0) this.lineDoneAt = time;
        if (time - this.lineDoneAt >= Math.max(MIN_READ_MS, line.text.length * READ_MS_PER_CHAR)) this.nextLine();
      }
    } else if (t >= (s.ms ?? 2000)) this.nextShot();
  }

  // ================================================================== drawing
  private draw(art: ShotArt, t: number): void {
    const g = this.g.clear();
    const r = (x: number, y: number, w: number, h: number, c: number, a = 1) => {
      if (w <= 0 || h <= 0 || a <= 0) return;
      g.fillStyle(c, a);
      g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    };
    const disc = (cx: number, cy: number, rad: number, c: number, a = 1) => {
      rad = Math.max(1, Math.round(rad));
      for (let y = -rad; y <= rad; y++) {
        const half = Math.round(Math.sqrt(Math.max(0, rad * rad - y * y)));
        r(cx - half, cy + y, half * 2, 1, c, a);
      }
    };
    const quad = (pts: Pt[], c: number, a = 1) => {
      if (a <= 0) return;
      g.fillStyle(c, a);
      g.fillPoints(pts.map((p) => new Phaser.Math.Vector2(Math.round(p.x), Math.round(p.y))), true);
    };
    const line = (x0: number, y0: number, x1: number, y1: number, c: number, w = 2) => {
      const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i++) r(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, w, c);
    };
    const hash = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const flick = (period: number, seed = 0) => hash(Math.floor(t / period) + seed * 101);
    // A stepped vignette: three dark frames, so pictures feel lit from the middle.
    const vignette = (strength = 0.22) => {
      const a = strength * 0.5;
      for (let k = 0; k < 3; k++) {
        const m = 6 + k * 8;
        r(0, 0, W, m, P.black, a); r(0, STAGE - m, W, m, P.black, a);
        r(0, m, m, STAGE - 2 * m, P.black, a); r(W - m, m, m, STAGE - 2 * m, P.black, a);
      }
    };
    // A person at some scale, feet at (x, y). Back view hides the face.
    const person = (x: number, y: number, s: number, body: number, back = false, hair = P.plumDeep, skin = P.sand) => {
      r(x - 3 * s, y - 22 * s, 6 * s, 6 * s, skin);
      r(x - 3 * s, y - 22 * s, 6 * s, back ? 5 * s : 2 * s, hair);
      r(x - 5 * s, y - 16 * s, 10 * s, 9 * s, body);
      r(x - 5 * s, y - 16 * s, 2 * s, 9 * s, P.black, 0.25); // shade on one side
      r(x - 4 * s, y - 7 * s, 3 * s, 7 * s, P.greyWarm);
      r(x + 1 * s, y - 7 * s, 3 * s, 7 * s, P.greyWarm);
    };
    const teddy = (cx: number, cy: number, s: number, back: boolean) => {
      disc(cx + 2 * s, cy + 12 * s, 9 * s, P.black, 0.35); // shadow on the floor
      disc(cx - 6 * s, cy - 13 * s, 3 * s, P.rust);
      disc(cx + 6 * s, cy - 13 * s, 3 * s, P.rust);
      disc(cx, cy + 3 * s, 8 * s, P.sand);
      disc(cx + 2 * s, cy + 5 * s, 6 * s, P.terracotta, 0.45); // shaded side (light from the top left)
      disc(cx, cy - 8 * s, 6 * s, P.sand);
      disc(cx + 2 * s, cy - 6 * s, 4 * s, P.terracotta, 0.35);
      disc(cx - 8 * s, cy + 1 * s, 3 * s, P.sand);
      disc(cx + 8 * s, cy + 1 * s, 3 * s, P.terracotta);
      disc(cx - 5 * s, cy + 10 * s, 3 * s, P.terracotta);
      disc(cx + 5 * s, cy + 10 * s, 3 * s, P.rust);
      if (!back) {
        disc(cx, cy - 6 * s, 2.5 * s, P.terracotta);
        r(cx - 1 * s, cy - 7 * s, 2 * s, 1.5 * s, P.black);
        r(cx - 3.5 * s, cy - 10 * s, 1.5 * s, 1.5 * s, P.black);
        r(cx + 2 * s, cy - 10 * s, 1.5 * s, 1.5 * s, P.black);
        r(cx - 3.5 * s, cy - 10 * s, 0.6 * s, 0.6 * s, P.pale); // glints in the button eyes
        r(cx + 2 * s, cy - 10 * s, 0.6 * s, 0.6 * s, P.pale);
      } else {
        const marks: [number, number][] = [[-5, -9], [3, -10], [-2, -1], [4, 2], [-6, 4], [1, 7], [5, -4]];
        for (const [mx, my] of marks) {
          r(cx + mx * s, cy + my * s, 3 * s, 0.6 * s + 1, P.maroon);
          r(cx + (mx + 1) * s, cy + (my - 1) * s, 0.6 * s + 1, 2 * s, P.maroon);
        }
      }
    };

    // ---- a perspective road (bus and cab): scanlines from the horizon down, stripes rushing towards you
    type RoadLook = { grass: [number, number]; road: [number, number]; rumble: [number, number]; lane: number };
    const HY = 74, VX = 160, K = 40, BOTTOM = STAGE + 6;
    const curveAt = (d: number) => 36 * Math.sin(t / 5200) * Math.pow(1 - d / (BOTTOM - HY), 2);
    const road = (speed: number, half: number, look: RoadLook) => {
      for (let y = HY + 1; y <= BOTTOM; y++) {
        const d = y - HY, z = K / d + (t * speed) / 1000;
        const band = Math.floor(z / 1.6) % 2;
        const cx = VX + curveAt(d), hw = (half * d) / (BOTTOM - HY);
        r(0, y, W, 1, look.grass[band]);
        r(cx - hw, y, hw * 2, 1, look.road[band]);
        r(cx - hw, y, hw * 0.1, 1, look.rumble[band]);
        r(cx + hw * 0.9, y, hw * 0.1, 1, look.rumble[band]);
        if (band === 0) r(cx - hw * 0.025, y, Math.max(1, hw * 0.05), 1, look.lane);
      }
    };
    // Something beside the road at depth z (z cycles towards you). Returns where and how big.
    const roadside = (phase: number, side: number, speed: number, half: number) => {
      const range = 30;
      const z = ((((phase - (t * speed) / 1000) % range) + range) % range) + 0.35;
      const d = K / z;
      const y = HY + d, s = d / (BOTTOM - HY);
      const x = VX + curveAt(d) + side * half * s * 1.35;
      return { x, y, s, z };
    };
    const skyBands = (cols: number[], to: number) => {
      const h = to / cols.length;
      cols.forEach((c, i) => r(0, i * h, W, h + 1, c));
    };

    // ---- a one-point perspective corridor (the washroom): slices from the near frame to the back wall
    const NEAR = { x0: -40, y0: -20, x1: W + 40, y1: STAGE + 24 };
    const FAR = { x0: 128, y0: 36, x1: 192, y1: 86 };
    const slice = (f: number) => ({
      x0: NEAR.x0 + (FAR.x0 - NEAR.x0) * f, y0: NEAR.y0 + (FAR.y0 - NEAR.y0) * f,
      x1: NEAR.x1 + (FAR.x1 - NEAR.x1) * f, y1: NEAR.y1 + (FAR.y1 - NEAR.y1) * f,
    });
    const depth = (k: number, n: number) => 1 - 1 / (1 + (k / n) * 6); // slices bunch up towards the back
    const corridor = (lightsOn: (i: number) => boolean, dim: number) => {
      const n = 6;
      r(0, 0, W, STAGE + 4, P.black);
      for (let k = 0; k < n; k++) {
        const a = slice(depth(k, n)), b = slice(depth(k + 1, n));
        const floorQ = [{ x: a.x0, y: a.y1 }, { x: a.x1, y: a.y1 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }];
        const leftQ = [{ x: a.x0, y: a.y0 }, { x: b.x0, y: b.y0 }, { x: b.x0, y: b.y1 }, { x: a.x0, y: a.y1 }];
        const rightQ = [{ x: a.x1, y: a.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: a.x1, y: a.y1 }];
        quad(floorQ, k % 2 ? P.grey : P.greyWarm);
        quad([{ x: a.x0, y: a.y0 }, { x: a.x1, y: a.y0 }, { x: b.x1, y: b.y0 }, { x: b.x0, y: b.y0 }], P.plumDeep);
        quad(leftQ, k % 2 ? P.sage : P.greyBlue);
        quad(rightQ, k % 2 ? P.greyBlue : P.sage);
        // a stall door on the left wall
        const lerp = (p: number, q: number, f: number) => p + (q - p) * f;
        quad([
          { x: lerp(a.x0, b.x0, 0.15), y: lerp(a.y0, a.y1, 0.25) }, { x: lerp(a.x0, b.x0, 0.9), y: lerp(b.y0, b.y1, 0.25) },
          { x: lerp(a.x0, b.x0, 0.9), y: lerp(b.y0, b.y1, 0.95) }, { x: lerp(a.x0, b.x0, 0.15), y: lerp(a.y0, a.y1, 0.95) },
        ], P.plumDark);
        // a mirror over a sink on the right wall
        quad([
          { x: lerp(a.x1, b.x1, 0.2), y: lerp(a.y0, a.y1, 0.3) }, { x: lerp(a.x1, b.x1, 0.85), y: lerp(b.y0, b.y1, 0.3) },
          { x: lerp(a.x1, b.x1, 0.85), y: lerp(b.y0, b.y1, 0.5) }, { x: lerp(a.x1, b.x1, 0.2), y: lerp(a.y0, a.y1, 0.5) },
        ], P.night);
        // the tube light on the ceiling, and how much light reaches this slice
        const on = lightsOn(k);
        const cx = (a.x0 + a.x1) / 2, lw = (a.x1 - a.x0) * 0.12;
        r(cx - lw, lerp(a.y0, b.y0, 0.5), lw * 2, Math.max(1, (b.y0 - a.y0) * 0.15), on ? P.pale : P.grey);
        const dark = Math.min(0.85, dim + (k / n) * 0.35 + (on ? 0 : 0.35));
        quad(floorQ, P.black, dark);
        quad(leftQ, P.black, dark);
        quad(rightQ, P.black, dark);
      }
      const f = slice(1);
      r(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, P.night);
      r(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, P.black, Math.min(0.9, dim + 0.4));
    };
    // where something standing on the corridor floor at depth f (0 near .. 1 back wall) appears
    const onFloor = (f: number, side = 0) => {
      const s = slice(f);
      return { x: (s.x0 + s.x1) / 2 + side * (s.x1 - s.x0) * 0.25, y: s.y1, scale: ((s.x1 - s.x0) / (NEAR.x1 - NEAR.x0)) * 3.2 };
    };

    // ================================================================== the shots
    switch (art) {
      case 'black':
        r(0, 0, W, H, P.black);
        break;

      // Home on the last night of Diwali: a room in perspective, diyas on the sill, fireworks outside,
      // relatives on the sofa, Amma bringing sweets, Arun with his back to us.
      case 'home': {
        const room = { x0: 70, y0: 20, x1: 250, y1: 90 }; // the back wall
        r(0, 0, W, STAGE + 4, P.plumDark);
        quad([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: room.x1, y: room.y0 }, { x: room.x0, y: room.y0 }], P.plumDeep); // ceiling
        quad([{ x: 0, y: STAGE + 4 }, { x: W, y: STAGE + 4 }, { x: room.x1, y: room.y1 }, { x: room.x0, y: room.y1 }], P.rust); // floor
        for (let k = 1; k < 6; k++) { const y = room.y1 + Math.pow(k / 6, 1.7) * (STAGE + 4 - room.y1); r(0, y, W, 1, P.brick); } // floor tiles
        quad([{ x: 0, y: 0 }, { x: room.x0, y: room.y0 }, { x: room.x0, y: room.y1 }, { x: 0, y: STAGE + 4 }], P.plum); // left wall
        quad([{ x: W, y: 0 }, { x: room.x1, y: room.y0 }, { x: room.x1, y: room.y1 }, { x: W, y: STAGE + 4 }], P.plum); // right wall
        r(room.x0, room.y0, room.x1 - room.x0, room.y1 - room.y0, P.maroon); // back wall
        // the window, with fireworks blooming outside
        r(130, 30, 60, 36, P.night); r(158, 30, 4, 36, P.plumDeep); r(130, 46, 60, 3, P.plumDeep);
        for (const [fx, fy, ph] of [[145, 38, 0], [176, 40, 900], [160, 34, 1700]]) {
          const ft = (t + ph) % 2600;
          if (ft < 1200) for (let a = 0; a < 8; a++) r(fx + Math.cos(a * 0.8) * ft * 0.008, fy + Math.sin(a * 0.8) * ft * 0.008, 1, 1, a % 2 ? P.terracotta : P.pale, 1 - ft / 1200);
        }
        // diyas along the sill, flickering, with warm light on the wall
        for (let i = 0; i < 7; i++) {
          const dx = 132 + i * 9;
          disc(dx + 2, 66, 6, P.terracotta, 0.12);
          r(dx, 68, 5, 2, P.rust); r(dx + 2, 64 - (flick(120, i) > 0.5 ? 1 : 0), 1, 3, P.sand);
        }
        // a TV glow on the left wall, the sofa with relatives (back view and side view)
        quad([{ x: 18, y: 50 }, { x: 52, y: 42 }, { x: 52, y: 66 }, { x: 18, y: 76 }], Math.floor(t / 400) % 2 ? P.sea : P.tealLight, 0.35);
        r(200, 74, 70, 20, P.tealDeep); r(200, 70, 70, 6, P.teal); // sofa
        person(214, 82, 1.3, P.sage); person(236, 82, 1.3, P.greyBlue, false, P.grey); // relatives
        person(256, 82, 1.2, P.brick, false, P.greyWarm); // Periyappa, grey hair
        // Amma walking in with a plate of sweets
        const ax = 70 + Math.min(1, t / 3000) * 50;
        person(ax, 104, 1.8, P.terracotta, false, P.plumDeep);
        r(ax + 6, 84, 10, 3, P.grey); r(ax + 7, 82, 2, 2, P.sand); r(ax + 11, 82, 2, 2, P.sand);
        // Arun in the foreground, back to us
        person(150, STAGE + 6, 3.6, P.rust, true);
        vignette(0.25);
        break;
      }

      // Chennai bus stand at night: rows of buses in depth, sodium lights, people moving, Arun with his bag.
      case 'busStand': {
        skyBands([P.black, P.night, P.plumDeep], 50);
        r(0, 50, W, STAGE - 46, P.greyWarm);
        quad([{ x: VX - 30, y: 50 }, { x: VX + 30, y: 50 }, { x: W + 40, y: STAGE + 4 }, { x: -40, y: STAGE + 4 }], P.grey); // the platform
        // buses parked at an angle, receding to the right
        for (let i = 4; i >= 0; i--) {
          const s = 1 - i * 0.17, x = 200 + i * 22, y = 92 - i * 9;
          r(x, y - 34 * s, 70 * s, 34 * s, i % 2 ? P.teal : P.brick);
          for (let w = 0; w < 5; w++) r(x + 4 * s + w * 13 * s, y - 30 * s, 10 * s, 9 * s, flick(600, i * 7 + w) > 0.3 ? P.sand : P.night);
          r(x, y - 8 * s, 70 * s, 3 * s, P.black, 0.4);
        }
        // sodium lamps on poles, in depth on the left
        for (let i = 0; i < 4; i++) {
          const s = 1 - i * 0.2, x = 40 + i * 30, y = 110 - i * 14;
          r(x, y - 60 * s, 2 * s + 1, 60 * s, P.greyWarm);
          disc(x + 4 * s, y - 60 * s, 3 * s + 1, P.terracotta);
          disc(x + 4 * s, y - 20 * s, 26 * s, P.terracotta, 0.1);
        }
        // people walking across, small and far, plus an auto rickshaw rolling past
        for (let i = 0; i < 6; i++) {
          const p = ((t / (6000 + i * 900) + hash(i)) % 1), y = 70 + hash(i + 2) * 30, s = 0.6 + (y - 70) / 60;
          person(-20 + p * (W + 40), y, s, [P.sea, P.brick, P.olive, P.plum, P.sage, P.rust][i], hash(i + 5) > 0.5);
        }
        const ap = (t % 5000) / 5000, axp = W + 30 - ap * (W + 80);
        r(axp, 96, 26, 14, P.olive); r(axp + 4, 90, 18, 7, P.black); r(axp + 2, 98, 6, 6, P.night); disc(axp + 4, 112, 3, P.black); disc(axp + 22, 112, 3, P.black);
        // Arun in front, bag on his shoulder, phone in hand booking a cab
        person(110, STAGE + 6, 3.2, P.rust, true);
        r(110 + 4 * 3.2, STAGE + 6 - 15 * 3.2, 4 * 3.2, 7 * 3.2, P.teal);
        r(96, STAGE - 44, 6, 9, P.pale, Math.floor(t / 600) % 2 ? 1 : 0.7);
        vignette(0.25);
        break;
      }

      // The village at dawn: fields in perspective, palms, tiled roofs, Mani walking towards the campus.
      case 'village': {
        skyBands([P.plumDark, P.plum, P.dusk, P.rust, P.terracotta, P.sand], 62);
        disc(80, 62, 12, P.sand); for (let k = 2; k >= 1; k--) disc(80, 62, 12 + k * 7, P.terracotta, 0.15);
        // the campus far away on the horizon: the ring building's silhouette
        r(228, 52, 50, 10, P.plumDeep); disc(253, 52, 10, P.plumDeep);
        r(0, 62, W, STAGE - 58, P.olive);
        for (let k = -12; k <= 12; k++) line(VX + k * 6, 62, VX + k * 60, STAGE + 4, P.moss, 1); // furrows converging
        quad([{ x: VX + 30, y: 62 }, { x: VX + 36, y: 62 }, { x: VX + 20, y: STAGE + 4 }, { x: VX - 40, y: STAGE + 4 }], P.sand); // the path
        // palms and houses at several depths
        for (const [x, y, s] of [[30, 120, 1.6], [70, 92, 1], [270, 100, 1.2], [300, 78, 0.7], [110, 74, 0.6]] as const) {
          r(x - s, y - 40 * s, 2 * s + 1, 40 * s, P.greyWarm);
          for (const [dx, dy, w] of [[-12, -2, 10], [-8, -6, 9], [-2, -8, 6], [4, -6, 9], [7, -2, 10]]) r(x + dx * s, y - 40 * s + dy * s, w * s, 2.5 * s, P.leaf);
        }
        for (const [x, y, s] of [[40, 86, 1], [260, 80, 0.8]] as const) {
          r(x, y - 14 * s, 26 * s, 14 * s, P.sand); quad([{ x: x - 3 * s, y: y - 14 * s }, { x: x + 29 * s, y: y - 14 * s }, { x: x + 22 * s, y: y - 22 * s }, { x: x + 4 * s, y: y - 22 * s }], P.brick);
          r(x + 10 * s, y - 8 * s, 6 * s, 8 * s, P.plumDeep);
        }
        // birds crossing the sky
        for (let i = 0; i < 4; i++) { const bx = ((t / 30 + i * 70) % (W + 40)) - 20, by = 22 + i * 6 + Math.sin(t / 200 + i) * 2; r(bx, by, 2, 1, P.plumDeep); r(bx + 2, by - 1, 1, 1, P.plumDeep); r(bx - 1, by - 1, 1, 1, P.plumDeep); }
        // Mani walking away down the path with his tiffin box
        const p = Math.min(1, t / 9000), my = STAGE - 2 - p * 60, ms = 3 - p * 2.2;
        person(VX - 20 + p * 46, my, ms, P.sea, true);
        r(VX - 20 + p * 46 + 5 * ms, my - 10 * ms, 3 * ms, 4 * ms, P.grey);
        vignette(0.2);
        break;
      }

      // Morning in the washroom: grey daylight, people crowded at the stall, a sheet over him, the tiffin on the sink.
      case 'morning': {
        corridor(() => false, 0.05);
        r(0, 0, W, STAGE + 4, P.pale, 0.12); // cold daylight wash
        const body = onFloor(0.3);
        const s = body.scale;
        r(body.x - 18 * s, body.y - 5 * s, 36 * s, 5 * s, P.sage); r(body.x - 18 * s, body.y - 5 * s, 36 * s, 1 * s + 1, P.pale);
        for (let i = 0; i < 5; i++) {
          const f = onFloor(0.45 + i * 0.06, (i % 2 ? 1 : -1) * (0.5 + i * 0.1));
          person(f.x + Math.sin(t / 900 + i) * 0.5, f.y, f.scale, [P.teal, P.brick, P.olive, P.plum, P.greyBlue][i], i % 2 === 0);
        }
        const sink = onFloor(0.2, 1.4);
        r(sink.x - 6 * sink.scale, sink.y - 22 * sink.scale, 8 * sink.scale, 6 * sink.scale, P.grey); r(sink.x - 5 * sink.scale, sink.y - 24 * sink.scale, 6 * sink.scale, 2 * sink.scale, P.sage); // the tiffin box
        vignette(0.3);
        break;
      }

      // Chase camera behind the bus, on a highway at sunset.
      case 'busOutside': {
        skyBands([P.plumDeep, P.plumDark, P.plum, P.dusk, P.rust, P.terracotta], HY);
        for (let k = 3; k >= 1; k--) disc(VX + 70, HY - 2, 8 + k * 6, P.terracotta, 0.15); // sun glow
        disc(VX + 70, HY - 2, 9, P.sand);
        for (let x = 0; x < W; x += 2) {
          const far = 10 + 6 * Math.sin((x + t * 0.004) / 23) + 3 * Math.sin((x + t * 0.004) / 7);
          r(x, HY - far, 2, far, P.plumDark);
          const near = 5 + 4 * Math.sin((x + t * 0.01) / 15);
          r(x, HY - near, 2, near, P.plumDeep);
        }
        road(9, 150, { grass: [P.greenDark, P.leaf], road: [P.greyWarm, P.grey], rumble: [P.rust, P.sand], lane: P.sand });
        // palms on both sides, far to near
        const items = [];
        for (let i = 0; i < 10; i++) items.push(roadside(i * 3, i % 2 ? 1 : -1, 9, 150));
        items.sort((a, b) => b.z - a.z);
        for (const it of items) {
          const s = it.s * 2.2, x = it.x, y = it.y;
          r(x - 1.5 * s, y - 34 * s, 3 * s, 34 * s, P.greyWarm);
          r(x, y - 34 * s, 1 * s, 34 * s, P.black, 0.3);
          for (const [dx, dy, w] of [[-14, -2, 12], [-9, -7, 10], [-2, -9, 8], [5, -7, 10], [8, -2, 12]]) r(x + dx * s, y - 34 * s + dy * s, w * s, 3 * s, P.leaf);
          r(x - 2 * s, y - 36 * s, 4 * s, 4 * s, P.moss);
        }
        // the bus, from behind, swaying a little
        const bx = VX - 44 + Math.sin(t / 700) * 2, by = 58 + (Math.floor(t / 160) % 2);
        disc(bx + 44, by + 68, 40, P.black, 0.35);
        r(bx, by, 88, 66, P.teal);
        r(bx, by, 6, 66, P.tealDeep); r(bx + 84, by, 4, 66, P.sea); // side shading
        r(bx + 2, by - 4, 84, 4, P.sea); // roof edge
        r(bx + 10, by + 6, 68, 24, P.night); // rear window
        for (const sx of [16, 30, 50, 64]) r(bx + sx, by + 18, 8, 12, P.tealDeep); // seat backs
        r(bx + 52, by + 12, 6, 6, P.sand); r(bx + 52, by + 11, 6, 3, P.plumDeep); // the back of Arun's head
        r(bx + 12, by + 8, 20, 2, P.tealLight, 0.5); // reflection on the glass
        r(bx + 6, by + 40, 76, 3, P.tealDeep);
        r(bx + 34, by + 46, 20, 8, P.sand); r(bx + 36, by + 48, 16, 4, P.greyWarm); // number plate
        for (const lx of [bx + 6, bx + 74]) { r(lx, by + 38, 8, 10, P.brick); r(lx + 2, by + 40, 4, 6, P.terracotta); disc(lx + 4, by + 43, 10, P.terracotta, 0.12); }
        r(bx - 2, by + 58, 92, 6, P.black);
        r(bx + 4, by + 64, 14, 4, P.black); r(bx + 70, by + 64, 14, 4, P.black); // tyres
        for (let k = 0; k < 4; k++) { const p = (t / 600 + k / 4) % 1; disc(bx + 10 - p * 30, by + 62 - p * 10, 2 + p * 6, P.grey, 0.4 * (1 - p)); } // exhaust
        vignette();
        break;
      }

      // Inside the bus: an aisle in perspective, windows sliding past, Arun in front with his phone.
      case 'busInside': {
        r(0, 0, W, STAGE + 4, P.plumDark);
        const wx = 132, wy = 30, ww = 56, wh = 30;
        quad([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: wx + ww + 8, y: wy - 6 }, { x: wx - 8, y: wy - 6 }], P.plumDeep); // ceiling
        quad([{ x: 0, y: STAGE + 4 }, { x: W, y: STAGE + 4 }, { x: wx + ww + 8, y: wy + wh + 6 }, { x: wx - 8, y: wy + wh + 6 }], P.greyWarm); // floor
        // the windscreen at the far end, with the road in it
        r(wx, wy, ww, wh * 0.5, P.rust); r(wx, wy + wh * 0.5, ww, wh * 0.2, P.terracotta); r(wx, wy + wh * 0.7, ww, wh * 0.3, P.greenDark);
        quad([{ x: wx + ww / 2 - 2, y: wy + wh * 0.7 }, { x: wx + ww / 2 + 2, y: wy + wh * 0.7 }, { x: wx + ww * 0.85, y: wy + wh }, { x: wx + ww * 0.15, y: wy + wh }], P.greyWarm);
        r(wx - 2, wy - 2, ww + 4, 2, P.black); r(wx - 2, wy + wh, ww + 4, 2, P.black);
        // seat rows and side windows getting smaller into the distance
        for (let k = 5; k >= 0; k--) {
          const f = 1 - 1 / (1 + k * 0.7), sc = 1 - f;
          const lx = (wx - 8) * f, rx = W - (W - (wx + ww + 8)) * f;
          const top = (wy - 6) * f + 8 * sc, sh = (STAGE - 8) * sc * 0.5 + 6;
          r(lx - 2, top + 10 * sc, 6 * sc + 2, 14 * sc + 2, Math.floor(t / 300 + k) % 3 ? P.terracotta : P.leaf);
          r(rx - 4 * sc - 2, top + 10 * sc, 6 * sc + 2, 14 * sc + 2, Math.floor(t / 300 + k + 1) % 3 ? P.terracotta : P.leaf);
          r(lx + 6, top + 24 * sc, 46 * sc + 4, sh, P.teal); r(lx + 6, top + 24 * sc, 46 * sc + 4, 4 * sc + 1, P.sea);
          r(rx - 52 * sc - 10, top + 24 * sc, 46 * sc + 4, sh, P.teal); r(rx - 52 * sc - 10, top + 24 * sc, 46 * sc + 4, 4 * sc + 1, P.sea);
        }
        for (let k = 0; k < 4; k++) { const f = 1 - 1 / (1 + k * 0.8); r(VX - 10 * (1 - f) - 2, 4 + (wy - 10) * f, 20 * (1 - f) + 4, 2, P.sand); } // ceiling lights
        // Arun in the foreground: shoulder and the back of his head, phone glowing in his hand
        const buzz = t < 2500 && Math.floor(t / 300) % 2 ? 1 : 0;
        r(18, 64, 70, 70, P.rust); r(18, 64, 70, 6, P.brick);
        disc(52, 54, 18, P.plumDeep);
        r(36, 58, 6, 10, P.sand); // ear
        r(88 + buzz, 92, 12, 20, P.black); r(90 + buzz, 94, 8, 15, Math.floor(t / 500) % 2 ? P.pale : P.tealLight);
        disc(94 + buzz, 102, 16, P.pale, 0.08); // the screen lights his hand
        vignette(0.25);
        break;
      }

      // The cab at night, from the passenger seat: streetlights rushing past, the driver on the right.
      case 'cabNight': {
        skyBands([P.black, P.black, P.night, P.night, P.plumDeep], HY);
        for (let i = 0; i < 40; i++) r(hash(i) * W, hash(i + 50) * (HY - 20), 1, 1, P.pale, 0.5 + hash(i + 9) * 0.5);
        for (let k = 0; k < 3; k++) r(0, HY - 6 - k * 4, W, 4, P.terracotta, 0.06); // city glow on the horizon
        for (let i = 0; i < 22; i++) {
          const bx = hash(i + 3) * W, bh = 4 + hash(i + 7) * 14;
          r(bx, HY - bh, 6 + hash(i) * 10, bh, P.plumDeep);
          if (hash(i + 11) > 0.4) r(bx + 2, HY - bh + 2, 1, 1, flick(500, i) > 0.3 ? P.terracotta : P.rust);
        }
        const fwT = t % 4600; // a firework over the city now and then
        if (fwT < 1000) for (let a = 0; a < 10; a++) r(230 + Math.cos(a * 0.63) * fwT * 0.02, 24 + Math.sin(a * 0.63) * fwT * 0.02, 2, 2, a % 2 ? P.terracotta : P.pale, 1 - fwT / 1000);
        road(16, 140, { grass: [P.black, P.night], road: [P.black, P.greyWarm], rumble: [P.greyWarm, P.grey], lane: P.sage });
        const lights = [];
        for (let i = 0; i < 8; i++) lights.push(roadside(i * 3.75, i % 2 ? 1 : -1, 16, 140));
        lights.sort((a, b) => b.z - a.z);
        let flash = 0;
        for (const l of lights) {
          const s = l.s * 2.4, right = l.x > VX;
          disc(l.x - (right ? 1 : -1) * 20 * s, l.y, 22 * s, P.terracotta, 0.12); // pool of light on the road
          r(l.x - 1 * s, l.y - 50 * s, 2 * s, 50 * s, P.greyWarm);
          r(l.x - (right ? 12 : 0) * s, l.y - 50 * s, 12 * s, 2 * s, P.greyWarm);
          r(l.x + (right ? -12 : 8) * s, l.y - 48 * s, 5 * s, 2 * s, P.sand);
          if (l.z < 1.2) flash = Math.max(flash, 1.2 - l.z);
        }
        const oc = (t % 7000) / 7000; // an oncoming car: two headlights growing in the other lane
        if (oc > 0.6) {
          const z = 30 * (1 - (oc - 0.6) / 0.4) + 0.4, d = K / z, s = d / (BOTTOM - HY);
          const x = VX + curveAt(d) - 140 * s * 0.45, y = HY + d;
          for (const dx of [-6, 6]) { disc(x + dx * s * 2, y - 4 * s, 2 * s + 1, P.sand); disc(x + dx * s * 2, y - 4 * s, 6 * s + 2, P.sand, 0.15); }
        }
        // the cab: windscreen frame, rear-view mirror with a swinging charm, dashboard, the driver on the right
        quad([{ x: 0, y: 0 }, { x: 36, y: 0 }, { x: 0, y: 90 }], P.black);
        quad([{ x: W, y: 0 }, { x: W - 36, y: 0 }, { x: W, y: 90 }], P.black);
        r(0, 0, W, 10, P.black);
        r(0, STAGE - 18, W, 30, P.plumDeep); r(0, STAGE - 18, W, 2, P.greyWarm);
        r(200, STAGE - 14, 16, 6, P.sea, 0.8); // meter glow
        r(VX - 22, 12, 44, 10, P.black); r(VX - 20, 13, 40, 7, P.night);
        const swing = Math.sin(t / 420) * 5;
        line(VX, 22, VX + swing, 34, P.greyWarm, 1);
        disc(VX + swing, 37, 3, P.terracotta); r(VX + swing - 1, 34, 2, 2, P.sand);
        disc(262, 66, 13, P.black); r(240, 76, 50, 60, P.black);
        if (flash > 0) { r(250, 58, 3, 18, P.sand, Math.min(0.6, flash)); r(244, 80, 3, 40, P.sand, Math.min(0.4, flash)); } // streetlight sweeps over him
        r(214, STAGE - 34, 40, 6, P.black); // steering wheel
        vignette(0.2);
        break;
      }

      // The Main Gate: you watch Arun walk away from you, towards the lit gate house.
      case 'gateNight': {
        skyBands([P.black, P.night, P.night], 70);
        for (let i = 0; i < 30; i++) r(hash(i + 3) * W, hash(i + 31) * 50, 1, 1, P.pale, 0.4 + hash(i) * 0.6);
        const fwT = (t + 1500) % 5200;
        if (fwT < 900) for (let a = 0; a < 8; a++) r(60 + Math.cos(a * 0.8) * fwT * 0.025, 20 + Math.sin(a * 0.8) * fwT * 0.025, 2, 2, a % 2 ? P.rust : P.sand, 1 - fwT / 900);
        r(0, 70, W, STAGE - 66, P.greenDark);
        quad([{ x: VX - 18, y: 70 }, { x: VX + 18, y: 70 }, { x: W + 60, y: STAGE + 4 }, { x: -60, y: STAGE + 4 }], P.greyWarm);
        for (let k = 0; k < 8; k++) { const y = 72 + Math.pow(k / 8, 2) * (STAGE - 70); const w = 2 + (k / 8) * 6; r(VX - w / 2, y, w, 1 + k / 3, P.sand); }
        // hedges and trees at three depths on both sides
        for (const [f, sz] of [[0.2, 0.4], [0.5, 0.7], [0.9, 1.2]] as const) {
          const y = 70 + f * (STAGE - 70);
          for (const side of [-1, 1]) {
            const x = VX + side * (40 + f * 170);
            disc(x, y - 22 * sz, 18 * sz, P.greenDark); disc(x - 6 * sz, y - 30 * sz, 12 * sz, P.leaf); r(x - 2 * sz, y - 10 * sz, 4 * sz, 12 * sz, P.plumDeep);
          }
        }
        // the gate: pillars, barrier, the gate house with a lit window and the guard
        const gy = 78, gx = VX;
        r(gx - 46, gy - 30, 8, 32, P.greyWarm); r(gx + 38, gy - 30, 8, 32, P.greyWarm);
        r(gx - 48, gy - 33, 12, 3, P.grey); r(gx + 36, gy - 33, 12, 3, P.grey);
        for (let i = 0; i < 9; i++) r(gx - 38 + i * 9, gy - 12, 9, 3, i % 2 ? P.rust : P.sand);
        r(gx + 52, gy - 36, 44, 38, P.plumDeep); r(gx + 50, gy - 40, 48, 5, P.rust);
        const lit = flick(700) > 0.1;
        r(gx + 60, gy - 28, 18, 12, lit ? P.terracotta : P.rust);
        r(gx + 66, gy - 26, 6, 9, P.black);
        disc(gx + 69, gy - 2, 26, P.terracotta, lit ? 0.12 : 0.06);
        for (const px of [gx - 42, gx + 42]) { r(px - 3, gy - 37, 6, 3, P.rust); r(px - 1, gy - 41 - (flick(110, px) > 0.5 ? 1 : 0), 2, 4, P.terracotta); disc(px, gy - 38, 9, P.terracotta, 0.15); }
        // Arun walking away from us, getting smaller, bag on his shoulder
        const p = Math.min(1, t / 7000);
        const ay = STAGE - 4 - p * (STAGE - 4 - (gy + 4)), as = 2.6 - p * 2.1;
        person(VX + Math.sin(t / 180) * 0.5, ay, as, P.rust, true);
        r(VX + 4 * as, ay - 15 * as, 4 * as, 7 * as, P.teal);
        vignette();
        break;
      }

      // The common washroom in the old block: a perspective row of stalls, tube lights flickering.
      case 'washroom': {
        corridor((k) => !(k === 3 && flick(160, 3) > 0.6) && !(k === 1 && flick(90, 1) > 0.85), 0.1);
        const td = onFloor(0.88, 0.1);
        teddy(td.x, td.y - 3 * td.scale, td.scale * 0.5, false);
        const f = Math.min(0.75, 0.05 + t / 9000);
        const w = onFloor(f, -0.1);
        person(w.x, w.y, w.scale, P.sea, true);
        r(w.x - 8 * w.scale, w.y - 14 * w.scale, 1.5 * w.scale, 16 * w.scale, P.greyWarm); // the mop
        vignette(0.3);
        break;
      }

      case 'teddy':
      case 'teddyBack': {
        // close up: wet floor tiles in perspective, a cone of light from above
        r(0, 0, W, STAGE + 4, P.black);
        for (let k = 0; k < 10; k++) r(0, 30 + Math.pow(k / 10, 1.6) * (STAGE - 26), W, 1, P.greyWarm);
        for (let i = -8; i <= 8; i++) line(VX + i * 8, 30, VX + i * 46, STAGE + 4, P.greyWarm, 1);
        for (let k = 3; k >= 1; k--) disc(VX, 70, 30 + k * 16, P.pale, 0.05);
        const wob = Math.sin(t / 600) * 2;
        teddy(VX + wob, 74, 3.4, art === 'teddyBack');
        r(98 + wob, 80, 22, 14, P.sand); r(98 + wob, 80, 22, 3, P.terracotta); // the worker's hands
        r(200 + wob, 80, 22, 14, P.sand); r(200 + wob, 80, 22, 3, P.terracotta);
        quad([{ x: 60, y: STAGE + 4 }, { x: 100 + wob, y: 90 }, { x: 118 + wob, y: 92 }, { x: 96, y: STAGE + 4 }], P.sea);
        quad([{ x: 260, y: STAGE + 4 }, { x: 220 + wob, y: 90 }, { x: 202 + wob, y: 92 }, { x: 224, y: STAGE + 4 }], P.sea);
        const dp = (t % 1400) / 1400; // a drip falling from the bear
        r(VX + 6 + wob, 104 + dp * 30, 1, 2, P.pale, 1 - dp);
        vignette(0.3);
        break;
      }

      case 'sigil': {
        r(0, 0, W, STAGE + 4, P.black);
        disc(VX, 66, 60, P.sand);
        disc(VX + 10, 74, 52, P.terracotta, 0.25);
        for (let i = 0; i < 60; i++) r(VX - 55 + hash(i) * 110, 12 + hash(i + 3) * 110, 1, 2, P.terracotta, 0.6); // fur
        for (const [mx, my] of [[112, 30], [196, 38], [118, 100], [200, 96], [158, 112]]) {
          r(mx, my, 10, 2, P.maroon); r(mx + 4, my - 4, 2, 10, P.maroon);
        }
        // THE sigil: an X, and from its centre a line up that curls to the right, like a fishing rod.
        // It glows more the longer you look at it.
        const glow = Math.min(1, t / 2500);
        for (let k = 3; k >= 1; k--) disc(VX, 62, 20 + k * 10, P.pale, 0.05 * glow);
        const c = glow > 0.5 && Math.floor(t / 280) % 2 ? P.pale : glow > 0.2 ? P.tealLight : P.maroon;
        line(136, 46, 176, 86, c, 3);
        line(176, 46, 136, 86, c, 3);
        line(156, 66, 158, 22, c, 3);
        line(158, 22, 170, 16, c, 3);
        line(170, 16, 178, 22, c, 3);
        line(178, 22, 178, 30, c, 3);
        vignette(0.3);
        break;
      }

      case 'choke': {
        const hard = flick(70) > 0.45;
        corridor((k) => (k === 2 ? hard : flick(120, k) > 0.3), 0.25);
        if (Math.floor(t / 650) % 2) r(0, 0, W, STAGE + 4, P.brick, 0.16);
        const m = onFloor(0.35);
        const s = m.scale, x = m.x, y = m.y, phase = t < 1700 ? 0 : t < 3400 ? 1 : 2;
        if (phase === 0) {
          person(x + (Math.floor(t / 80) % 2), y, s, P.sea);
          r(x - 6 * s, y - 17 * s, 3 * s, 4 * s, P.sand); r(x + 3 * s, y - 17 * s, 3 * s, 4 * s, P.sand); // hands at the throat
        } else if (phase === 1) {
          r(x - 3 * s, y - 15 * s, 6 * s, 6 * s, P.sand);
          r(x - 5 * s, y - 10 * s, 10 * s, 7 * s, P.sea);
          r(x - 6 * s, y - 3 * s, 12 * s, 3 * s, P.greyWarm);
          r(x - 3 * s, y - 11 * s, 6 * s, 2 * s, P.sand);
        } else {
          r(x - 12 * s, y - 5 * s, 6 * s, 5 * s, P.sand); r(x - 6 * s, y - 6 * s, 16 * s, 6 * s, P.sea); r(x + 10 * s, y - 5 * s, 10 * s, 4 * s, P.greyWarm);
          r(x - 14 * s, y - 1 * s, 4 * s, 2 * s, P.sand);
        }
        const td = onFloor(0.45, 0.6);
        teddy(td.x, td.y - 3 * td.scale, td.scale * 0.45, true);
        vignette(0.35);
        break;
      }

      // The lights go out one by one from the far end, and something walks towards you.
      case 'bearhead': {
        const out = Math.floor(t / 1400);
        corridor((k) => 5 - k > out && flick(110, k) > 0.15, 0.35);
        const f = Math.max(0.3, 0.9 - t / 9000); // stops close enough to fill the doorway, head still in view
        const m = onFloor(f);
        const s = m.scale * 1.25, cx = m.x, fy = m.y;
        if (!this.stung && f <= 0.31) { this.stung = true; this.audio.sting(); }
        r(cx - 6 * s, fy - 34 * s, 12 * s, 18 * s, P.black);
        r(cx - 6 * s, fy - 34 * s, 1 * s + 1, 18 * s, P.night);
        r(cx - 5 * s, fy - 16 * s, 4 * s, 16 * s, P.black); r(cx + 1 * s, fy - 16 * s, 4 * s, 16 * s, P.black);
        r(cx - 9 * s, fy - 32 * s, 3 * s, 14 * s, P.black); r(cx + 6 * s, fy - 32 * s, 3 * s, 14 * s, P.black); // arms hanging
        disc(cx - 5 * s, fy - 45 * s, 2 * s, P.plumDeep); disc(cx + 5 * s, fy - 45 * s, 2 * s, P.plumDeep);
        disc(cx, fy - 40 * s, 6 * s, P.plumDeep);
        disc(cx, fy - 37 * s, 2 * s, P.maroon);
        r(cx - 0.5 * s, fy - 35 * s, 1 * s + 1, 3 * s, P.maroon); // split seam
        r(cx - 5 * s, fy - 34.5 * s, 10 * s, 1, P.maroon); // stitches at the neck
        if (!(Math.floor(t / 1900) % 5 === 0 && t % 1900 < 140)) {
          r(cx - 3 * s, fy - 42 * s, 1 * s + 1, 1 * s + 1, P.pale); r(cx + 2 * s, fy - 42 * s, 1 * s + 1, 1 * s + 1, P.pale);
          disc(cx - 2.5 * s, fy - 41.5 * s, 2 * s, P.pale, 0.12); disc(cx + 2.5 * s, fy - 41.5 * s, 2 * s, P.pale, 0.12);
        }
        vignette(0.4);
        break;
      }
    }
  }
}
