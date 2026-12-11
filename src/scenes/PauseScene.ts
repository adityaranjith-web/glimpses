import Phaser from 'phaser';
import { GAME_HEIGHT as H, GAME_WIDTH as W, SCENE } from '../config';
import { startNewGame, stopPlay } from '../systems/flow';
import { dayLabel, gameState } from '../systems/GameState';
import { saveGame, SaveData, startFromSave } from '../systems/SaveSystem';
import { sfx } from '../systems/Sfx';
import { Menu } from '../ui/Menu';

/** Scenes that can be paused tell the menu where you are, for checkpoints. */
export interface Pausable {
  checkpoint(): SaveData['where'];
}

interface PauseData {
  from: string; // the paused scene's key
}

// Esc in the game: Resume, Save checkpoint (pick a slot), Load checkpoint (pick a slot), Restart game,
// Quit to title. Overwriting, loading, restarting and quitting ask "Are you sure?" first.
export class PauseScene extends Phaser.Scene {
  private from!: string;
  private menu!: Menu;
  private wasPaused = false;

  constructor() {
    super(SCENE.Pause);
  }

  init(data: PauseData): void {
    this.from = data.from;
  }

  create(): void {
    this.wasPaused = gameState.paused;
    gameState.paused = true; // the clock stops while paused
    this.add.rectangle(0, 0, W, H, 0x262d2f, 0.82).setOrigin(0); // dims the game behind
    this.menu = new Menu(this);
    this.showMain();
  }

  private showMain(): void {
    this.menu.show(
      'PAUSED',
      [
        { label: 'Resume', act: () => this.resume() },
        { label: 'Save checkpoint', act: () => void this.pickSave() },
        { label: 'Load checkpoint', act: () => void this.pickLoad() },
        { label: 'Sound', act: () => this.menu.sound(() => this.showMain()) },
        { label: 'Restart game', act: () => this.menu.confirm('Restart the game?', `Back to the very beginning,\nin slot ${gameState.slot}. Other slots are kept.`, () => this.restart(), () => this.showMain()) },
        { label: 'Quit to title', act: () => this.menu.confirm('Quit to the title?', 'Anything since your last save\nwill be lost.', () => this.quit(), () => this.showMain()) },
      ],
      `Playing in slot ${gameState.slot}`,
      () => this.resume(),
    );
  }

  private resume(): void {
    gameState.paused = this.wasPaused;
    this.scene.resume(this.from);
    this.scene.stop();
  }

  private async pickSave(): Promise<void> {
    if (gameState.flags.arrivalNight && !gameState.flags.metSneha) {
      this.menu.note("You can't save yet.\nFinish arriving first.");
      return;
    }
    await this.menu.slots('SAVE TO WHICH SLOT?', (slot, save) => {
      const go = () => void this.save(slot);
      if (save && slot !== gameState.slot) this.menu.confirm(`Overwrite slot ${slot}?`, `${dayLabel(save.day)} will be lost.`, go, () => void this.pickSave());
      else go();
    }, () => this.showMain(), true);
  }

  private async save(slot: number): Promise<void> {
    const scene = this.scene.get(this.from) as unknown as Pausable;
    this.menu.busy = true;
    this.menu.note('Saving...');
    await saveGame(scene.checkpoint(), slot);
    this.menu.busy = false;
    sfx.pickup();
    this.showMain();
    this.menu.note(`Checkpoint saved in slot ${slot}.\n${dayLabel(gameState.day)}, ${gameState.timeText}`);
  }

  private async pickLoad(): Promise<void> {
    await this.menu.slots('LOAD WHICH SLOT?', (slot, save) => {
      const where = save!.where ? 'at the checkpoint' : 'in your room';
      this.menu.confirm(`Load slot ${slot}?`, `${dayLabel(save!.day)}, ${where}.\nAnything unsaved is lost.`, () => {
        stopPlay(this);
        startFromSave(this, save!);
      }, () => void this.pickLoad());
    }, () => this.showMain(), false);
  }

  private restart(): void {
    stopPlay(this);
    startNewGame(this, gameState.slot);
  }

  private quit(): void {
    stopPlay(this);
    this.scene.start(SCENE.Title);
  }
}
