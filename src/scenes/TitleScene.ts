import Phaser from 'phaser';
import { GAME_WIDTH, SCENE } from '../config';
import { startNewGame } from '../systems/flow';
import { music } from '../systems/Music';
import { dayLabel } from '../systems/GameState';
import { listSaves, startFromSave } from '../systems/SaveSystem';
import { Menu } from '../ui/Menu';

// Title: Continue (pick a save slot) or New game (pick a slot; a used slot asks before overwriting).
export class TitleScene extends Phaser.Scene {
  private menu!: Menu;

  constructor() {
    super(SCENE.Title);
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#262d2f');
    music.play('retro_journey');
    this.add.text(GAME_WIDTH / 2, 6, 'GLIMpses', { fontFamily: 'monospace', fontSize: '16px', color: '#83b3b0' }).setOrigin(0.5, 0);
    this.menu = new Menu(this, 28);
    void this.main();
  }

  private async main(): Promise<void> {
    this.menu.busy = true;
    const saves = await listSaves();
    this.menu.busy = false;
    const latest = saves.filter((s) => s).sort((a, b) => (a!.savedAt < b!.savedAt ? 1 : -1))[0];
    const items = [
      ...(latest ? [{ label: 'Continue', act: () => void this.pickLoad() }] : []),
      { label: 'New game', act: () => void this.pickNew() },
      { label: 'Sound', act: () => this.menu.sound(() => void this.main()) },
    ];
    this.menu.show('', items, latest ? `Last played: slot ${latest.slot}, ${dayLabel(latest.day)}` : 'A story about not going home.');
  }

  private async pickLoad(): Promise<void> {
    await this.menu.slots('CONTINUE WHICH SLOT?', (_slot, save) => startFromSave(this, save!), () => void this.main(), false);
  }

  private async pickNew(): Promise<void> {
    await this.menu.slots(
      'NEW GAME IN WHICH SLOT?',
      (slot, save) => {
        if (!save) return startNewGame(this, slot);
        this.menu.confirm(`Overwrite slot ${slot}?`, `${dayLabel(save.day)} will be lost.`, () => startNewGame(this, slot), () => void this.pickNew());
      },
      () => void this.main(),
      true,
    );
  }
}
