import Phaser from 'phaser';
import { DEPTH, SCENE, TILE } from '../config';
import { Line, SNEHA } from '../data/cutscenes';
import { ensureAnims, playPose, sheetKey } from '../entities/anims';
import type { DialogueBox } from '../ui/DialogueBox';
import { gameState } from './GameState';
import { saveGame } from './SaveSystem';

const SNEHA_SHEET = 'char6_b'; // placeholder look until Sneha gets her own sprite
const TRIGGER = 44; // px: she calls out when you get this close

/** Plays a list of lines through the dialogue box, one speaker block at a time. */
export function converse(box: DialogueBox, lines: Line[], done: () => void): void {
  if (!lines.length) return done();
  const who = lines[0].who ?? '';
  let n = 0;
  while (n < lines.length && (lines[n].who ?? '') === who) n++;
  box.open(who, lines.slice(0, n).map((l) => l.text), () => converse(box, lines.slice(n), done));
}

// The arrival night (new game): Sneha waits on the road past the Main Gate. Getting close starts her
// conversation, the legend of the Karadi (a cutscene), and then she walks off into the dark.
export class ArrivalNight {
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private started = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly dialogue: DialogueBox,
    private readonly player: Phaser.GameObjects.Sprite,
    ground: Phaser.Tilemaps.TilemapLayer,
    near: { x: number; y: number },
  ) {
    if (!gameState.flags.arrivalNight || gameState.flags.metSneha) return;
    // A path tile about 7 tiles west of the start point
    let spot: [number, number] | null = null;
    for (let d = 0; d < 6 && !spot; d++)
      for (const dy of [0, d, -d]) {
        const t = ground.getTileAtWorldXY(near.x - TILE * 7, near.y + dy * TILE);
        if (t?.index === 2) { spot = [t.pixelX + 8, t.pixelY + 8]; break; }
      }
    const [x, y] = spot ?? [near.x - TILE * 7, near.y];
    ensureAnims(scene, SNEHA_SHEET);
    this.sprite = scene.add.sprite(x, y, sheetKey(SNEHA_SHEET), 4).setDepth(DEPTH.entity(y + 8));
    playPose(this.sprite, SNEHA_SHEET, 'idle', 'right');
  }

  update(): void {
    if (!this.sprite || this.started) return;
    if (Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, this.player.x, this.player.y) > TRIGGER) return;
    this.started = true;
    gameState.inputLocked = true;
    converse(this.dialogue, SNEHA.before, () => this.legend());
  }

  private legend(): void {
    gameState.paused = true;
    const cut = this.scene.scene.get(SCENE.Cutscene);
    this.scene.scene.launch(SCENE.Cutscene, { id: 'legend' });
    this.scene.scene.bringToTop(SCENE.Cutscene);
    cut.events.once('cutscene-done', () => {
      gameState.paused = false;
      this.scene.scene.resume();
      converse(this.dialogue, SNEHA.after, () => this.leave());
    });
    this.scene.scene.pause();
  }

  private leave(): void {
    const s = this.sprite!;
    playPose(s, SNEHA_SHEET, 'walk', 'left');
    this.scene.tweens.add({
      targets: s,
      x: s.x - TILE * 5,
      alpha: 0,
      duration: 2600,
      onComplete: () => s.destroy(),
    });
    gameState.flags.metSneha = true;
    gameState.task = 'goToRoom';
    gameState.inputLocked = false;
    gameState.banner('Go to your room:\nHostel Block 3', 3500);
    void saveGame();
  }
}
