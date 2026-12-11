import Phaser from 'phaser';
import { GAME_HEIGHT as H, GAME_WIDTH as W, SCENE } from '../config';
import { CUTSCENES, Shot, ShotArt } from '../data/cutscenes';

// Palette (ART.md)
const P = {
  black: 0x262d2f, night: 0x2a3c3d, tealDeep: 0x295555, teal: 0x30716f, sea: 0x438b88, tealLight: 0x61a19f, pale: 0x83b3b0,
  sand: 0xa18463, terracotta: 0xa56850, rust: 0x904a40, brick: 0x7b383a, maroon: 0x5e363e, plum: 0x655269, plumDark: 0x553e4d,
  plumDeep: 0x48313b, dusk: 0x6f6d7f, grey: 0x70706e, greyWarm: 0x5e5356, sage: 0x7e8d87, greyBlue: 0x778c96,
  leaf: 0x445d46, moss: 0x5b6d4e, greenDark: 0x32453b, olive: 0x7a7b59,
};
const BOX_H = 44;
// How far each picture is moved up so its subject sits above the dialogue box (only the sky is lost).
const LIFT: Partial<Record<ShotArt, number>> = { busOutside: 26, busInside: 10, cabNight: 34, gateNight: 26, washroom: 24, choke: 26 };
const CHARS_PER_SEC = 40;

export interface CutsceneData {
  id: string;
  /** Scene to start afterwards. Leave out when the cutscene runs on top of a paused scene. */
  next?: { scene: string; data?: object };
}

// Plays a cutscene from src/data/cutscenes.ts: full-screen pixel pictures drawn with rectangles, plus
// a dialogue box. E / Space: next line. Esc: skip the whole cutscene. Emits 'cutscene-done' and stops.
export class CutsceneScene extends Phaser.Scene {
  private shots: Shot[] = [];
  private shot = 0;
  private line = 0;
  private shown = 0;
  private shotStart = 0;
  private g!: Phaser.GameObjects.Graphics;
  private card!: Phaser.GameObjects.Text;
  private box!: Phaser.GameObjects.Container;
  private who!: Phaser.GameObjects.Text;
  private text!: Phaser.GameObjects.Text;
  private ending = false;
  private next?: CutsceneData['next'];

  constructor() {
    super(SCENE.Cutscene);
  }

  init(data: CutsceneData): void {
    this.shots = CUTSCENES[data.id] ?? [];
    this.shot = 0;
    this.line = 0;
    this.shown = 0;
    this.ending = false;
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

    const kb = this.input.keyboard!;
    kb.on('keydown-E', () => this.advance());
    kb.on('keydown-SPACE', () => this.advance());
    kb.on('keydown-ENTER', () => this.advance());
    kb.on('keydown-ESC', () => this.finish());
    this.shotStart = this.time.now;
    this.cameras.main.fadeIn(400);
  }

  private get current(): Shot | undefined {
    return this.shots[this.shot];
  }

  private advance(): void {
    const s = this.current;
    if (!s?.lines?.length) return;
    const full = s.lines[this.line].text.length;
    if (this.shown < full) {
      this.shown = full;
      return;
    }
    if (this.line + 1 < s.lines.length) {
      this.line++;
      this.shown = 0;
    } else this.nextShot();
  }

  private nextShot(): void {
    if (this.shot + 1 >= this.shots.length) return this.finish();
    this.shot++;
    this.line = 0;
    this.shown = 0;
    this.shotStart = this.time.now;
  }

  private finish(): void {
    if (this.ending) return;
    this.ending = true;
    this.cameras.main.fadeOut(500);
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
    this.g.y = s.lines?.length ? -(LIFT[s.art] ?? 0) : 0;
    this.draw(s.art, t);
    this.card.setText(s.card ?? '');
    const line = s.lines?.[this.line];
    this.box.setVisible(!!line);
    if (line) {
      this.shown = Math.min(line.text.length, this.shown + (delta / 1000) * CHARS_PER_SEC);
      this.who.setText(line.who ?? '');
      this.text.setText(line.text.slice(0, Math.floor(this.shown)));
    } else if (t >= (s.ms ?? 2000)) this.nextShot();
  }

  // ------------------------------------------------------------------ pictures
  private draw(art: ShotArt, t: number): void {
    const g = this.g.clear();
    const r = (x: number, y: number, w: number, h: number, c: number, a = 1) => {
      g.fillStyle(c, a);
      g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const disc = (cx: number, cy: number, rad: number, c: number) => {
      for (let y = -rad; y <= rad; y++) {
        const half = Math.round(Math.sqrt(rad * rad - y * y));
        r(cx - half, cy + y, half * 2, 1, c);
      }
    };
    const line = (x0: number, y0: number, x1: number, y1: number, c: number, w = 2) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i++) r(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, w, c);
    };
    const person = (x: number, y: number, body: number, hair = P.plumDeep, skin = P.sand) => {
      // 10x22 standing figure, feet at y
      r(x + 2, y - 22, 6, 6, skin);
      r(x + 2, y - 22, 6, 2, hair);
      r(x, y - 16, 10, 9, body);
      r(x + 1, y - 7, 3, 7, P.greyWarm);
      r(x + 6, y - 7, 3, 7, P.greyWarm);
    };
    const flick = (period: number, seed = 0) => Math.sin(Math.floor(t / period) * 12.9898 + seed) * 43758.5453 % 1;
    const tiles = (x0: number, y0: number, w: number, h: number, a: number, b: number, size = 12) => {
      for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) r(x0 + x, y0 + y, size - 1, size - 1, ((x + y) / size) % 2 ? a : b);
    };
    const teddy = (cx: number, cy: number, s: number, back: boolean) => {
      // a sitting teddy bear, scale s (1 = about 20px tall)
      disc(cx - 6 * s, cy - 13 * s, 3 * s, P.rust); // ears
      disc(cx + 6 * s, cy - 13 * s, 3 * s, P.rust);
      disc(cx, cy + 3 * s, 8 * s, P.sand); // body
      disc(cx, cy - 8 * s, 6 * s, P.sand); // head
      disc(cx - 8 * s, cy + 1 * s, 3 * s, P.sand); // arms
      disc(cx + 8 * s, cy + 1 * s, 3 * s, P.sand);
      disc(cx - 5 * s, cy + 10 * s, 3 * s, P.terracotta); // feet
      disc(cx + 5 * s, cy + 10 * s, 3 * s, P.terracotta);
      if (!back) {
        disc(cx, cy - 6 * s, 2.5 * s, P.terracotta); // muzzle
        r(cx - 1 * s, cy - 7 * s, 2 * s, 1.5 * s, P.black);
        r(cx - 3.5 * s, cy - 10 * s, 1.5 * s, 1.5 * s, P.black); // button eyes
        r(cx + 2 * s, cy - 10 * s, 1.5 * s, 1.5 * s, P.black);
      } else {
        // stitched marks all over the back
        const marks: [number, number][] = [[-5, -9], [3, -10], [-2, -1], [4, 2], [-6, 4], [1, 7], [5, -4]];
        for (const [mx, my] of marks) {
          r(cx + mx * s, cy + my * s, 3 * s, 0.6 * s + 1, P.maroon);
          r(cx + (mx + 1) * s, cy + (my - 1) * s, 0.6 * s + 1, 2 * s, P.maroon);
        }
      }
    };

    switch (art) {
      case 'black':
        r(0, 0, W, H, P.black);
        break;

      case 'busOutside': {
        r(0, 0, W, 30, P.plumDeep); r(0, 30, W, 30, P.plum); r(0, 60, W, 18, P.rust); r(0, 78, W, 14, P.terracotta);
        disc(250, 80, 11, P.sand);
        for (let x = 0; x < W; x += 2) {
          const h = 12 + 7 * Math.sin((x + t * 0.008) / 28) + 4 * Math.sin((x + t * 0.008) / 9);
          r(x, 92 - h, 2, h, P.plumDark);
        }
        r(0, 92, W, 44, P.greenDark);
        for (let k = 0; k < 6; k++) {
          const px = ((k * 80 - t * 0.09) % 480 + 480) % 480 - 80;
          r(px, 70, 3, 60, P.greyWarm);
          for (const [dx, dy] of [[-10, -2], [-6, -6], [0, -8], [6, -6], [10, -2]]) r(px + dx, 70 + dy, 8, 3, P.leaf);
        }
        r(0, 136, W, 44, P.greyWarm);
        for (let x = -40; x < W; x += 40) r(x + ((-t * 0.2) % 40 + 40) % 40, 156, 18, 2, P.sand);
        const by = 104 + (Math.floor(t / 180) % 2);
        r(90, by, 140, 36, P.teal); r(90, by, 140, 4, P.sea); r(90, by + 28, 140, 3, P.tealDeep);
        for (let i = 0; i < 7; i++) r(98 + i * 18, by + 7, 14, 11, P.night);
        r(98 + 2 * 18 + 4, by + 10, 6, 5, P.sand); r(98 + 2 * 18 + 4, by + 9, 6, 2, P.plumDeep); // Arun at the window
        r(220, by + 8, 8, 20, P.tealDeep); // door
        r(226, by + 22, 6, 4, P.terracotta); // headlight
        for (const wx of [112, 200]) {
          disc(wx, by + 37, 7, P.black);
          const a = t * 0.02;
          r(wx + Math.cos(a) * 4 - 1, by + 37 + Math.sin(a) * 4 - 1, 2, 2, P.grey);
        }
        break;
      }

      case 'busInside': {
        r(0, 0, W, H, P.plumDark);
        r(40, 24, 240, 80, P.plumDeep);
        // landscape through the window
        r(44, 28, 232, 30, P.rust); r(44, 58, 232, 14, P.terracotta);
        for (let x = 44; x < 276; x += 2) {
          const h = 10 + 6 * Math.sin((x + t * 0.03) / 20);
          r(x, 80 - h, 2, h, P.plumDark);
        }
        r(44, 80, 232, 20, P.greenDark);
        for (let k = 0; k < 4; k++) {
          const px = 44 + (((k * 70 - t * 0.25) % 280) + 280) % 280;
          if (px < 270) { r(px, 60, 2, 30, P.greyWarm); r(px - 6, 58, 14, 3, P.leaf); }
        }
        r(40, 60, 240, 2, P.greyWarm); // window bar
        // seats
        for (let i = 0; i < 3; i++) { r(20 + i * 100, 110, 70, 50, P.teal); r(20 + i * 100, 110, 70, 6, P.sea); }
        // Arun, side profile, looking out, phone in hand
        r(150, 84, 16, 18, P.sand); r(150, 82, 18, 6, P.plumDeep); r(146, 102, 26, 30, P.rust);
        const buzz = Math.floor(t / 300) % 2 && t < 2500 ? 1 : 0;
        r(170 + buzz, 112, 8, 12, P.black); r(171 + buzz, 113, 6, 9, Math.floor(t / 500) % 2 ? P.pale : P.tealLight);
        break;
      }

      case 'cabNight': {
        r(0, 0, W, H, P.black); r(0, 0, W, 60, P.night);
        for (let i = 0; i < 30; i++) r((i * 73) % W, (i * 37) % 55, 1, 1, P.pale, 0.6);
        // skyline
        for (let i = 0; i < 16; i++) {
          const bx = (((i * 40 - t * 0.02) % 640) + 640) % 640 - 40, bh = 30 + ((i * 17) % 40);
          r(bx, 110 - bh, 34, bh, P.plumDeep);
          for (let wy = 110 - bh + 6; wy < 104; wy += 8) for (let wx = bx + 4; wx < bx + 30; wx += 8) if ((wx * 7 + wy * 3 + i) % 3 === 0) r(wx, wy, 3, 3, flick(400, wx) > 0.3 ? P.terracotta : P.rust);
        }
        // a firework far away now and then
        const fwT = t % 5000;
        if (fwT < 900) for (let a = 0; a < 8; a++) r(240 + Math.cos(a) * fwT * 0.02, 30 + Math.sin(a) * fwT * 0.02, 2, 2, a % 2 ? P.terracotta : P.pale);
        r(0, 110, W, 70, P.black);
        for (let x = -60; x < W; x += 60) r(x + ((-t * 0.35) % 60 + 60) % 60, 150, 24, 2, P.grey);
        // streetlights
        for (let k = 0; k < 3; k++) {
          const lx = (((k * 160 - t * 0.35) % 480) + 480) % 480 - 60;
          r(lx, 60, 3, 70, P.greyWarm); r(lx, 60, 14, 3, P.greyWarm); r(lx + 10, 63, 6, 3, P.terracotta);
          r(lx - 10, 120, 40, 14, P.terracotta, 0.12);
        }
        // the cab
        const cy = 128 + (Math.floor(t / 150) % 2);
        r(100, cy - 12, 56, 13, P.sand); r(80, cy, 110, 18, P.sand); r(80, cy + 8, 110, 3, P.black);
        for (let x = 82; x < 188; x += 6) r(x, cy + 8, 3, 3, P.sand);
        r(106, cy - 9, 20, 9, P.night); r(130, cy - 9, 20, 9, P.night);
        r(110, cy - 7, 6, 7, P.sand); r(110, cy - 8, 6, 2, P.plumDeep); // Arun in the back seat
        r(186, cy + 2, 4, 4, P.terracotta); r(190, cy + 2, 40, 8, P.terracotta, 0.15); // headlight
        for (const wx of [100, 170]) disc(wx, cy + 19, 6, P.greyWarm);
        break;
      }

      case 'gateNight': {
        r(0, 0, W, H, P.night); r(0, 120, W, 60, P.greenDark); r(0, 128, W, 26, P.greyWarm);
        // gate house
        r(210, 70, 70, 58, P.plumDeep); r(206, 64, 78, 8, P.rust);
        r(222, 84, 22, 16, flick(700) > -0.6 ? P.terracotta : P.rust);
        person(228, 104, P.grey, P.plumDeep); // guard behind the window
        r(222, 100, 22, 4, P.greyWarm); // counter
        // pillars and the barrier
        for (const px of [180, 296]) { r(px, 84, 12, 48, P.greyWarm); r(px - 2, 80, 16, 4, P.grey); }
        for (let i = 0; i < 7; i++) r(192 + i * 14, 112, 14, 4, i % 2 ? P.rust : P.sand);
        // diyas on the pillars (Diwali)
        for (const px of [184, 300]) {
          r(px, 76, 6, 3, P.rust);
          r(px + 2, 72 - (flick(110, px) > 0 ? 1 : 0), 2, 4, P.terracotta);
          r(px - 10, 66, 26, 16, P.terracotta, 0.12);
        }
        // Arun walks in with his bag
        const ax = Math.min(150, -20 + t * 0.05);
        person(ax, 150, P.rust);
        r(ax + 9, 136, 6, 8, P.teal);
        break;
      }

      case 'washroom': {
        const on = flick(140) > -0.7;
        tiles(0, 0, W, 120, P.sage, P.greyBlue, 12);
        tiles(0, 120, W, 60, P.grey, P.greyWarm, 16);
        if (!on) r(0, 0, W, H, P.black, 0.55);
        r(120, 4, 80, 4, on ? P.pale : P.grey); // tube light
        for (let i = 0; i < 3; i++) { r(20 + i * 50, 40, 44, 82, P.plumDeep); r(56 + i * 50, 80, 3, 3, P.sand); }
        r(240, 70, 44, 10, P.pale); r(258, 62, 4, 8, P.grey); // sink
        teddy(230, 152, 0.9, false);
        // the worker walks in
        const wx = Math.min(190, -20 + t * 0.06);
        person(wx, 160, P.sea, P.plumDeep);
        r(wx - 6, 150, 4, 12, P.greyWarm); // mop
        break;
      }

      case 'teddy':
      case 'teddyBack': {
        tiles(0, 0, W, H, P.grey, P.greyWarm, 20);
        r(0, 0, W, H, P.black, 0.25);
        const turn = art === 'teddyBack';
        teddy(160, 86, 4, turn);
        // the worker's hands holding it
        r(98, 92, 22, 14, P.sand); r(200, 92, 22, 14, P.sand);
        r(86, 98, 16, 40, P.sea); r(218, 98, 16, 40, P.sea);
        break;
      }

      case 'sigil': {
        r(0, 0, W, H, P.black);
        disc(160, 84, 62, P.sand);
        // other marks, faint
        for (const [mx, my] of [[115, 50], [200, 60], [120, 120], [205, 118], [160, 140]]) {
          r(mx, my, 10, 2, P.maroon); r(mx + 4, my - 4, 2, 10, P.maroon);
        }
        // THE sigil: an X, and from its centre a line up that curls to the right, like a fishing rod
        const pulse = Math.floor(t / 300) % 2 ? P.pale : P.tealLight;
        const c = t > 600 ? pulse : P.maroon;
        line(136, 64, 176, 104, c, 3);
        line(176, 64, 136, 104, c, 3);
        line(156, 84, 158, 40, c, 3);
        line(158, 40, 170, 34, c, 3);
        line(170, 34, 178, 40, c, 3);
        line(178, 40, 178, 48, c, 3);
        break;
      }

      case 'choke': {
        const on = flick(80) > -0.2;
        tiles(0, 0, W, 120, P.sage, P.greyBlue, 12);
        tiles(0, 120, W, 60, P.grey, P.greyWarm, 16);
        r(0, 0, W, H, P.black, on ? 0.2 : 0.6);
        if (Math.floor(t / 700) % 2) r(0, 0, W, H, P.brick, 0.18);
        const x = 150, phase = t < 1600 ? 0 : t < 3200 ? 1 : 2;
        if (phase === 0) {
          person(x, 150, P.sea);
          r(x - 2, 130, 4, 6, P.sand); r(x + 8, 130, 4, 6, P.sand); // hands at the throat
          r(x + 2 + (Math.floor(t / 90) % 2), 128, 6, 6, P.sand);
        } else if (phase === 1) {
          r(x + 2, 128, 6, 6, P.sand); r(x, 134, 10, 8, P.sea); r(x - 2, 142, 14, 6, P.greyWarm);
          r(x + 1, 132, 8, 2, P.sand);
        } else {
          r(x - 10, 144, 6, 6, P.sand); r(x - 4, 144, 20, 7, P.sea); r(x + 16, 145, 14, 5, P.greyWarm);
          r(x - 12, 150, 4, 2, P.sand);
        }
        teddy(214, 150, 0.9, true);
        break;
      }

      case 'bearhead': {
        r(0, 0, W, H, P.black);
        r(110, 20, 100, 160, P.night); // a dark doorway
        const near = Math.min(1, t / 6000);
        const s = 1 + near * 0.8, cx = 160, fy = 150 + near * 20;
        // a man's body, a bear's head
        r(cx - 12 * s, fy - 50 * s, 24 * s, 34 * s, P.black);
        r(cx - 12 * s, fy - 50 * s, 2 * s, 34 * s, P.night); // a little edge light
        r(cx - 10 * s, fy - 16 * s, 8 * s, 16 * s, P.black); r(cx + 2 * s, fy - 16 * s, 8 * s, 16 * s, P.black);
        disc(cx - 10 * s, fy - 72 * s, 4 * s, P.plumDeep); disc(cx + 10 * s, fy - 72 * s, 4 * s, P.plumDeep);
        disc(cx, fy - 62 * s, 12 * s, P.plumDeep);
        disc(cx, fy - 58 * s, 4 * s, P.maroon);
        r(cx - 1 * s, fy - 52 * s, 2 * s, 6 * s, P.maroon); // a split seam down to the neck
        r(cx - 8 * s, fy - 51 * s, 16 * s, 1 * s + 1, P.maroon); // stitches where the head meets the neck
        if (!(Math.floor(t / 1900) % 5 === 0 && t % 1900 < 140)) {
          r(cx - 6 * s, fy - 66 * s, 2 * s, 2 * s, P.pale); r(cx + 4 * s, fy - 66 * s, 2 * s, 2 * s, P.pale);
        }
        break;
      }
    }
  }
}
