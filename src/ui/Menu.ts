import Phaser from 'phaser';
import { GAME_HEIGHT as H, GAME_WIDTH as W } from '../config';
import { dayLabel, gameState } from '../systems/GameState';
import { listSaves, SaveData } from '../systems/SaveSystem';
import { sfx } from '../systems/Sfx';
import { settings } from '../systems/Settings';

export type MenuItem = { label: string; act: () => void; adjust?: (dir: -1 | 1) => void };

// A keyboard menu in a panel: W/S or arrows to move, Enter/E/Space to pick, Esc for `back`.
// Used by the title screen and the pause menu.
export class Menu {
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly noteText: Phaser.GameObjects.Text;
  private texts: Phaser.GameObjects.Text[] = [];
  private items: MenuItem[] = [];
  private index = 0;
  private back: (() => void) | null = null;
  busy = false;

  constructor(private readonly scene: Phaser.Scene, private readonly top = 20) {
    scene.add.rectangle(W / 2 - 110, top, 220, 144, 0x2a3c3d, 0.96).setOrigin(0).setStrokeStyle(1, 0x7e8d87);
    this.titleText = scene.add.text(W / 2, top + 7, '', { fontFamily: 'monospace', fontSize: '10px', color: '#a56850' }).setOrigin(0.5, 0);
    this.noteText = scene.add.text(W / 2, top + 106, '', { fontFamily: 'monospace', fontSize: '8px', color: '#7e8d87', align: 'center' }).setOrigin(0.5, 0);
    scene.add.text(W / 2, H - 10, 'W/S move   Enter select   Esc back', { fontFamily: 'monospace', fontSize: '8px', color: '#5e5356' }).setOrigin(0.5, 0);
    const kb = scene.input.keyboard!;
    const move = (d: number) => {
      if (this.busy || !this.items.length) return;
      this.index = (this.index + d + this.items.length) % this.items.length;
      sfx.blip(440);
      this.refresh();
    };
    kb.on('keydown-W', () => move(-1));
    kb.on('keydown-UP', () => move(-1));
    kb.on('keydown-S', () => move(1));
    kb.on('keydown-DOWN', () => move(1));
    const pick = () => {
      if (this.busy || !this.items.length) return;
      sfx.blip(660);
      this.items[this.index].act();
    };
    kb.on('keydown-ENTER', pick);
    kb.on('keydown-E', pick);
    kb.on('keydown-SPACE', pick);
    kb.on('keydown-ESC', () => this.back?.());
    const adjust = (d: -1 | 1) => {
      const it = this.items[this.index];
      if (this.busy || !it?.adjust) return;
      it.adjust(d);
      sfx.blip(d > 0 ? 700 : 500);
    };
    kb.on('keydown-A', () => adjust(-1));
    kb.on('keydown-LEFT', () => adjust(-1));
    kb.on('keydown-D', () => adjust(1));
    kb.on('keydown-RIGHT', () => adjust(1));
  }

  get title(): string {
    return this.titleText.text;
  }

  note(text: string): void {
    this.noteText.setText(text);
  }

  show(title: string, items: MenuItem[], note = '', back: (() => void) | null = null, start = 0): void {
    for (const t of this.texts) t.destroy();
    this.titleText.setText(title);
    this.noteText.setText(note);
    this.items = items;
    this.back = back;
    this.index = Math.min(start, items.length - 1);
    this.texts = items.map((it, i) =>
      this.scene.add.text(W / 2, this.top + 24 + i * 14, it.label, { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0' }).setOrigin(0.5, 0),
    );
    this.refresh();
  }

  private refresh(): void {
    this.texts.forEach((t, i) => {
      const on = i === this.index;
      t.setText(on ? `> ${this.items[i].label} <` : this.items[i].label);
      t.setColor(on ? '#a56850' : '#83b3b0');
    });
  }

  /** Changes one item's label in place (sliders). */
  relabel(i: number, label: string): void {
    this.items[i].label = label;
    this.refresh();
  }

  /** Sound settings: master, music and effects volume (A/D or Enter), and mute. */
  sound(back: () => void): void {
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const bar = (v: number) => '#'.repeat(Math.round(v * 10)).padEnd(10, '.');
    const row = (name: string, v: number) => `${name.padEnd(7)} ${bar(v)} ${pct(v).padStart(4)}`;
    const step = (v: number, d: number) => Math.round(Math.min(1, Math.max(0, v + d * 0.1)) * 10) / 10;
    const items: MenuItem[] = [
      { label: '', act: () => {}, adjust: (d) => { settings.set({ master: step(settings.master, d) }); draw(); } },
      { label: '', act: () => {}, adjust: (d) => { settings.set({ music: step(settings.music, d) }); draw(); } },
      { label: '', act: () => {}, adjust: (d) => { settings.set({ effects: step(settings.effects, d) }); draw(); } },
      { label: '', act: () => { settings.set({ muted: !settings.muted }); draw(); } },
      { label: 'Back', act: back },
    ];
    for (const it of items.slice(0, 3)) it.act = () => it.adjust!(1);
    const draw = () => {
      this.relabel(0, row('Master', settings.master));
      this.relabel(1, row('Music', settings.music));
      this.relabel(2, row('Effects', settings.effects));
      this.relabel(3, `Mute: ${settings.muted ? 'ON' : 'off'}`);
    };
    this.show('SOUND', items, 'A / D to turn down / up', back);
    draw();
  }

  /** Are you sure? No is selected first, so a stray Enter does nothing harmful. */
  confirm(question: string, note: string, yes: () => void, no: () => void): void {
    this.show('ARE YOU SURE?', [{ label: 'No', act: no }, { label: 'Yes', act: yes }], `${question}\n${note}`, no);
  }

  /** Lists the save slots and calls `pick` with the chosen slot and what is in it. */
  async slots(title: string, pick: (slot: number, save: SaveData | null) => void, back: () => void, emptyOk: boolean): Promise<void> {
    this.busy = true;
    this.show(title, [], 'Loading saves...');
    const saves = await listSaves();
    this.busy = false;
    const items = saves.map((s, i) => ({
      label: s ? `${i + 1}: ${dayLabel(s.day)} ${fmtTime(s.minutes)} - ${s.place ?? 'Your room'}` : `${i + 1}: - empty -`,
      act: () => (s || emptyOk ? pick(i + 1, s) : this.note('That slot is empty.')),
    }));
    const start = Math.max(0, gameState.slot - 1);
    this.show(title, items, '', back, start);
  }
}

const fmtTime = (minutes: number) => {
  const total = Math.floor(minutes) % 1440, h = Math.floor(total / 60), m = total % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
};
