import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SCENE } from '../config';
import { PanelArt, TAPES } from '../data/tapes';

// Palette (ART.md)
const P = {
  black: 0x262d2f, night: 0x2a3c3d, tealDeep: 0x295555, teal: 0x30716f, sea: 0x438b88, pale: 0x83b3b0,
  sand: 0xa18463, terracotta: 0xa56850, rust: 0x904a40, brick: 0x7b383a, plum: 0x655269, plumDeep: 0x48313b,
  grey: 0x70706e, greyWarm: 0x5e5356, sage: 0x7e8d87,
};
const SCREEN = { x: 40, y: 18, w: 240, h: 120 }; // the CRT picture area
const CHARS_PER_SEC = 30;

export interface TapeData {
  disk: number;
  returnTo: string; // scene to resume afterwards
}

// Plays a floppy disk on a TV: an 8-bit slideshow inside a CRT frame, with scanlines and a
// typewriter caption. E / Space advances. Runs on top of the paused scene that launched it.
export class TapeScene extends Phaser.Scene {
  private data_!: TapeData;
  private art!: Phaser.GameObjects.Graphics;
  private caption!: Phaser.GameObjects.Text;
  private panel = 0;
  private shown = 0;
  private started = 0;

  constructor() {
    super(SCENE.Tape);
  }

  init(data: TapeData): void {
    this.data_ = data;
    this.panel = 0;
    this.shown = 0;
  }

  create(): void {
    const tape = TAPES.find((t) => t.disk === this.data_.disk) ?? TAPES[0];
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, P.black).setOrigin(0);
    // TV case
    this.add.rectangle(SCREEN.x - 10, SCREEN.y - 10, SCREEN.w + 20, SCREEN.h + 20, P.plumDeep).setOrigin(0);
    this.add.rectangle(SCREEN.x - 4, SCREEN.y - 4, SCREEN.w + 8, SCREEN.h + 8, P.greyWarm).setOrigin(0);
    this.art = this.add.graphics();
    // scanlines
    const lines = this.add.graphics();
    lines.fillStyle(P.black, 0.35);
    for (let y = SCREEN.y; y < SCREEN.y + SCREEN.h; y += 2) lines.fillRect(SCREEN.x, y, SCREEN.w, 1);
    this.add.text(SCREEN.x + 4, SCREEN.y + 3, tape.title, { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0' });
    this.caption = this.add.text(GAME_WIDTH / 2, SCREEN.y + SCREEN.h + 14, '', {
      fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0', align: 'center', wordWrap: { width: GAME_WIDTH - 40 },
    }).setOrigin(0.5, 0);
    this.add.text(GAME_WIDTH - 6, GAME_HEIGHT - 4, 'E', { fontFamily: 'monospace', fontSize: '8px', color: '#5e5356' }).setOrigin(1, 1);

    const kb = this.input.keyboard!;
    const next = () => this.next(tape.panels.length);
    kb.on('keydown-E', next);
    kb.on('keydown-SPACE', next);
    this.started = this.time.now;
    this.cameras.main.fadeIn(300);
  }

  private next(count: number): void {
    const tape = TAPES.find((t) => t.disk === this.data_.disk) ?? TAPES[0];
    const text = tape.panels[this.panel].caption;
    if (this.shown < text.length) {
      this.shown = text.length;
      return;
    }
    if (this.panel + 1 < count) {
      this.panel += 1;
      this.shown = 0;
      return;
    }
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.events.emit('tape-done', this.data_.disk);
      this.scene.stop();
    });
  }

  update(time: number, delta: number): void {
    const tape = TAPES.find((t) => t.disk === this.data_.disk) ?? TAPES[0];
    const p = tape.panels[this.panel];
    this.shown = Math.min(p.caption.length, this.shown + (delta / 1000) * CHARS_PER_SEC);
    this.caption.setText(p.caption.slice(0, Math.floor(this.shown)));
    this.draw(p.art, time - this.started);
  }

  // ---- the pictures: simple pixel scenes drawn with rectangles ----
  private draw(art: PanelArt, t: number): void {
    const g = this.art.clear();
    const { x: X, y: Y, w: W, h: H } = SCREEN;
    const r = (x: number, y: number, w: number, h: number, c: number) => {
      g.fillStyle(c);
      g.fillRect(X + x, Y + y, w, h);
    };
    const blink = Math.floor(t / 400) % 2 === 0;
    const flicker = Math.floor(t / 90) % 3;
    r(0, 0, W, H, P.night); // sky / background
    const figure = (x: number, y: number, c: number) => { r(x + 1, y, 3, 3, P.sand); r(x, y + 3, 5, 5, c); r(x + 1, y + 8, 1, 2, c); r(x + 3, y + 8, 1, 2, c); };
    const diya = (x: number, y: number, lit = true) => {
      r(x, y + 3, 6, 2, P.rust); r(x + 1, y + 5, 4, 1, P.brick);
      if (lit) { r(x + 2, y + (flicker === 1 ? 0 : 1), 2, 3 - (flicker === 1 ? 0 : 1), P.terracotta); r(x + 2, y + 2, 2, 1, P.sand); }
    };
    switch (art) {
      case 'gate': {
        r(0, 80, W, 40, P.tealDeep);
        r(150, 40, 10, 40, P.plumDeep); r(210, 40, 10, 40, P.plumDeep); r(150, 36, 70, 6, P.plum); // gate
        const walk = (t / 60) % 200;
        for (let i = 0; i < 5; i++) figure(10 + ((walk + i * 22) % 200), 70, [P.teal, P.rust, P.plum, P.sea, P.brick][i]);
        r(225, 62, 14, 10, P.sand); r(239, 64, 1, 2, P.terracotta); // bus
        break;
      }
      case 'window': {
        r(30, 30, 180, 90, P.plumDeep);
        for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) r(42 + i * 28, 42 + j * 24, 14, 12, i === 4 && j === 1 ? (flicker ? P.terracotta : P.sand) : P.black);
        break;
      }
      case 'photo':
      case 'scratch': {
        r(40, 20, 160, 90, P.sand); r(44, 24, 152, 82, P.tealDeep);
        for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
          const fx = 56 + i * 17, fy = 40 + j * 30;
          r(fx, fy, 8, 8, P.sand); r(fx - 2, fy + 8, 12, 10, [P.teal, P.plum, P.rust, P.sea][(i + j) % 4]);
          if (art === 'scratch' && i === 5 && j === 0) for (let k = 0; k < 9; k++) r(fx - 1 + k, fy + (k % 3) * 2 + (blink ? 0 : 1), 2, 1, P.black);
        }
        break;
      }
      case 'caretaker': {
        r(0, 90, W, 30, P.greyWarm);
        const cx = 20 + ((t / 50) % 200);
        figure(cx, 76, P.grey);
        r(cx + 6, 80, 3, 3, P.terracotta);
        for (let i = 0; i < 6; i++) if (20 + i * 36 < cx) diya(20 + i * 36, 96);
        break;
      }
      case 'diyas': {
        r(0, 70, W, 50, P.plumDeep);
        for (let i = 0; i < 9; i++) diya(20 + i * 24, 86);
        break;
      }
      case 'fireworks':
      case 'blackout': {
        const frozen = art === 'blackout' || t > 1500;
        r(0, 90, W, 30, P.black);
        for (const [fx, fy, c] of [[60, 30, P.terracotta], [140, 22, P.sea], [190, 40, P.sand]] as const) {
          const s = frozen ? 10 : Math.min(10, (t / 80) % 14);
          for (let a = 0; a < 8; a++) r(fx + Math.round(Math.cos((a * Math.PI) / 4) * s), fy + Math.round(Math.sin((a * Math.PI) / 4) * s), 2, 2, c);
        }
        if (art === 'blackout') for (let i = 0; i < 8; i++) r(20 + i * 26, 96, 10, 8, P.black);
        else for (let i = 0; i < 8; i++) r(20 + i * 26, 96, 10, 8, i % 3 ? P.terracotta : P.black);
        break;
      }
      case 'roll':
      case 'cursor': {
        const names = ['A. ______', 'B. ______', 'D. ______', 'K. ______', 'M. ______', 'R. ______'];
        const shown = art === 'cursor' ? names.length : Math.min(names.length, Math.floor(t / 900) + 1);
        g.fillStyle(P.sea);
        for (let i = 0; i < shown; i++) for (let c = 0; c < 9; c++) if (names[i][c] !== ' ') r(70 + c * 6, 24 + i * 12, 4, 6, i === shown - 1 && art === 'roll' ? P.pale : P.teal);
        if (art === 'cursor' && blink) r(70, 24 + names.length * 12, 4, 6, P.pale);
        break;
      }
    }
  }
}
