import Phaser from 'phaser';
import { DEPTH } from '../config';
import { MESS } from '../data/cutscenes';
import { ensureAnims, playPose, sheetKey } from '../entities/anims';
import type { DialogueBox } from '../ui/DialogueBox';
import { converse } from './ArrivalNight';
import { gameState } from './GameState';
import { saveGame } from './SaveSystem';

const SNEHA_SHEET = 'char6_b';
const COOK_SHEET = 'char5_a';

// Saturday morning in the mess (Hostel Block 4): Sneha is at a table. Talking to her ends with a
// warning about sleep; then she is gone, and the cook says you were alone the whole time.
export class MessMorning {
  private sneha: Phaser.GameObjects.Sprite | null = null;
  private cook: Phaser.GameObjects.Sprite | null = null;
  private started = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly dialogue: DialogueBox,
    private readonly player: Phaser.GameObjects.Sprite,
    counter: { x: number; y: number; w: number } | undefined,
    table: { x: number; y: number; w: number } | undefined,
  ) {
    // The cook is always behind the counter in the mess; Sneha only on Saturday morning.
    if (counter) {
      ensureAnims(scene, COOK_SHEET);
      this.cook = scene.add.sprite(counter.x + counter.w / 2, counter.y - 30, sheetKey(COOK_SHEET), 4).setDepth(DEPTH.entity(counter.y - 22));
      playPose(this.cook, COOK_SHEET, 'idle', 'down');
    }
    if (gameState.task !== 'goToMess' || !table) return;
    ensureAnims(scene, SNEHA_SHEET);
    this.sneha = scene.add.sprite(table.x + table.w / 2, table.y + 4, sheetKey(SNEHA_SHEET), 4).setDepth(DEPTH.entity(table.y + 12));
    playPose(this.sneha, SNEHA_SHEET, 'idle', 'up');
  }

  update(): void {
    if (!this.sneha || this.started) return;
    if (Phaser.Math.Distance.Between(this.sneha.x, this.sneha.y, this.player.x, this.player.y) > 30) return;
    this.started = true;
    gameState.inputLocked = true;
    playPose(this.sneha, SNEHA_SHEET, 'idle', this.player.x < this.sneha.x ? 'left' : 'right');
    converse(this.dialogue, MESS.talk, () => {
      // she is simply not there any more
      this.scene.cameras.main.flash(250, 0x26, 0x2d, 0x2f);
      this.sneha?.destroy();
      this.sneha = null;
      converse(this.dialogue, MESS.cook, () => {
        gameState.inputLocked = false;
        gameState.task = 'none';
        gameState.flags.metSnehaMess = true;
        gameState.banner('Saturday. The campus is yours.\nThe others come back on Monday.', 4500);
        void saveGame();
      });
    });
  }
}
