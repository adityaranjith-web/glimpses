import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { sfx } from '../systems/Sfx';

// Voice blip pitch per speaker (anyone else gets a mid pitch; cats and dogs squeak).
const PITCH: Record<string, number> = { Arun: 220, Sneha: 380, Amma: 330, Guard: 130, Driver: 150 };

const CHARS_PER_SEC = 45;

// A simple bottom-of-screen dialogue box with a typewriter effect. Advance with next().
export class DialogueBox {
  private readonly container: Phaser.GameObjects.Container;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private pages: string[] = [];
  private page = 0;
  private shown = 0;
  private onClose?: () => void;
  isOpen = false;

  constructor(scene: Phaser.Scene) {
    const h = 46;
    const y = GAME_HEIGHT - h - 4;
    const bg = scene.add.rectangle(4, y, GAME_WIDTH - 8, h, 0x120e1c, 0.94).setOrigin(0).setStrokeStyle(1, 0xd8d2e8);
    this.nameText = scene.add.text(10, y + 4, '', { fontFamily: 'monospace', fontSize: '8px', color: '#f0d060' });
    this.body = scene.add.text(10, y + 15, '', {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: '#e8e2f4',
      wordWrap: { width: GAME_WIDTH - 24 },
      lineSpacing: 2,
    });
    this.hint = scene.add.text(GAME_WIDTH - 10, y + h - 4, 'E', { fontFamily: 'monospace', fontSize: '8px', color: '#8a8498' }).setOrigin(1, 1);
    this.container = scene.add.container(0, 0, [bg, this.nameText, this.body, this.hint]).setScrollFactor(0).setDepth(DEPTH.dialogue).setVisible(false);
  }

  open(speaker: string, pages: string[], onClose?: () => void): void {
    this.pages = pages;
    this.page = 0;
    this.shown = 0;
    this.onClose = onClose;
    this.isOpen = true;
    this.nameText.setText(speaker);
    this.container.setVisible(true);
    this.render();
  }

  /** Call every frame while open (typewriter). */
  update(deltaMs: number): void {
    if (!this.isOpen) return;
    const full = this.pages[this.page].length;
    if (this.shown < full) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(full, this.shown + (deltaMs / 1000) * CHARS_PER_SEC);
      const now = Math.floor(this.shown);
      if (now > before && now % 2 === 0 && this.pages[this.page][now - 1] !== ' ') {
        const who = this.nameText.text;
        sfx.blip(PITCH[who] ?? (who.includes('(cat)') ? 700 : who.includes('(dog)') ? 300 : 260));
      }
      this.render();
    }
    this.hint.setAlpha(this.shown >= full && Math.floor(performance.now() / 400) % 2 ? 0.3 : 1);
  }

  /** E / Space: finish the current page, or go to the next, or close. */
  next(): void {
    if (!this.isOpen) return;
    if (this.shown < this.pages[this.page].length) {
      this.shown = this.pages[this.page].length;
      this.render();
      return;
    }
    if (this.page + 1 < this.pages.length) {
      this.page += 1;
      this.shown = 0;
      this.render();
      return;
    }
    this.isOpen = false;
    this.container.setVisible(false);
    this.onClose?.();
  }

  private render(): void {
    this.body.setText(this.pages[this.page].slice(0, Math.floor(this.shown)));
  }
}
