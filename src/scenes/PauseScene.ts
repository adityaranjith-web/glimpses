import Phaser from 'phaser';
import { GAME_HEIGHT as H, GAME_WIDTH as W, SCENE } from '../config';
import { startNewGame, stopPlay } from '../systems/flow';
import { gameState } from '../systems/GameState';
import { loadSave, saveGame, SaveData, startFromSave } from '../systems/SaveSystem';
import { sfx } from '../systems/Sfx';

/** Scenes that can be paused tell the menu where you are, for checkpoints. */
export interface Pausable {
  checkpoint(): SaveData['where'];
}

interface PauseData {
  from: string; // the paused scene's key
}

type Item = { label: string; act: () => void };

// Esc in the game: Resume, Save checkpoint, Load checkpoint, Restart game, Quit to title.
// Loading, restarting and quitting ask "Are you sure?" first. W/S or arrows to move, Enter/E to pick.
export class PauseScene extends Phaser.Scene {
  private from!: string;
  private items: Item[] = [];
  private index = 0;
  private texts: Phaser.GameObjects.Text[] = [];
  private title!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private wasPaused = false;
  private busy = false;

  constructor() {
    super(SCENE.Pause);
  }

  init(data: PauseData): void {
    this.from = data.from;
    this.index = 0;
    this.busy = false;
  }

  create(): void {
    this.wasPaused = gameState.paused;
    gameState.paused = true; // the clock stops while paused
    this.add.rectangle(0, 0, W, H, 0x262d2f, 0.82).setOrigin(0); // dims the game behind
    this.add.rectangle(W / 2 - 90, 20, 180, 144, 0x2a3c3d).setOrigin(0).setStrokeStyle(1, 0x7e8d87);
    this.title = this.add.text(W / 2, 27, '', { fontFamily: 'monospace', fontSize: '10px', color: '#a56850' }).setOrigin(0.5, 0);
    this.note = this.add.text(W / 2, 126, '', { fontFamily: 'monospace', fontSize: '8px', color: '#7e8d87', align: 'center' }).setOrigin(0.5, 0);
    this.add.text(W / 2, H - 10, 'W/S move   Enter select   Esc back', { fontFamily: 'monospace', fontSize: '8px', color: '#5e5356' }).setOrigin(0.5, 0);
    this.showMain();

    const kb = this.input.keyboard!;
    const move = (d: number) => {
      if (this.busy) return;
      this.index = (this.index + d + this.items.length) % this.items.length;
      sfx.blip(440);
      this.refresh();
    };
    kb.on('keydown-W', () => move(-1));
    kb.on('keydown-UP', () => move(-1));
    kb.on('keydown-S', () => move(1));
    kb.on('keydown-DOWN', () => move(1));
    const pick = () => {
      if (this.busy) return;
      sfx.blip(660);
      this.items[this.index].act();
    };
    kb.on('keydown-ENTER', pick);
    kb.on('keydown-E', pick);
    kb.on('keydown-SPACE', pick);
    kb.on('keydown-ESC', () => (this.title.text === 'PAUSED' ? this.resume() : this.showMain()));
  }

  private setMenu(title: string, items: Item[], note = ''): void {
    for (const t of this.texts) t.destroy();
    this.title.setText(title);
    this.note.setText(note);
    this.items = items;
    this.index = 0;
    this.texts = items.map((it, i) =>
      this.add.text(W / 2, 44 + i * 15, it.label, { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0' }).setOrigin(0.5, 0),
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

  private showMain(): void {
    this.setMenu('PAUSED', [
      { label: 'Resume', act: () => this.resume() },
      { label: 'Save checkpoint', act: () => void this.saveCheckpoint() },
      { label: 'Load checkpoint', act: () => void this.askLoad() },
      { label: 'Restart game', act: () => this.confirm('Restart the game?', 'You go back to the very beginning.\nYour saved checkpoint is kept.', () => this.restart()) },
      { label: 'Quit to title', act: () => this.confirm('Quit to the title?', 'Anything since your last save\nwill be lost.', () => this.quit()) },
    ]);
  }

  /** Are you sure? No is selected first, so a stray Enter does nothing harmful. */
  private confirm(question: string, note: string, yes: () => void): void {
    this.setMenu('ARE YOU SURE?', [
      { label: 'No', act: () => this.showMain() },
      { label: 'Yes', act: yes },
    ], `${question}\n${note}`);
  }

  private resume(): void {
    gameState.paused = this.wasPaused;
    this.scene.resume(this.from);
    this.scene.stop();
  }

  private async saveCheckpoint(): Promise<void> {
    if (gameState.flags.arrivalNight && !gameState.flags.metSneha) {
      this.note.setText('You can\'t save yet.\nFinish arriving first.');
      return;
    }
    const scene = this.scene.get(this.from) as unknown as Pausable;
    this.busy = true;
    this.note.setText('Saving...');
    await saveGame(scene.checkpoint());
    this.busy = false;
    sfx.pickup();
    this.note.setText(`Checkpoint saved.\nDay ${gameState.day}, ${gameState.timeText}`);
  }

  private async askLoad(): Promise<void> {
    this.busy = true;
    const save = await loadSave();
    this.busy = false;
    if (!save) {
      this.note.setText('No checkpoint saved yet.');
      return;
    }
    const where = save.where ? 'at your checkpoint' : 'in your room';
    this.confirm('Load your checkpoint?', `Day ${save.day}, ${where}.\nAnything since then will be lost.`, () => {
      stopPlay(this);
      startFromSave(this, save);
    });
  }

  private restart(): void {
    stopPlay(this);
    startNewGame(this);
  }

  private quit(): void {
    stopPlay(this);
    this.scene.start(SCENE.Title);
  }
}
