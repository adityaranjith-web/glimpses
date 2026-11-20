import Phaser from 'phaser';
import { DEBUG, GAME_HEIGHT, GAME_WIDTH, SCENE, CLOCK } from '../config';
import { AmbientAudio } from '../systems/AmbientAudio';
import { gameState } from '../systems/GameState';

const TEXT = { fontFamily: 'monospace', fontSize: '8px', color: '#e8e2f4', stroke: '#000000', strokeThickness: 2 };

const TASK_TEXT = {
  none: '',
  active: 'Task: find Moss\'s file (Academic courtyard)',
  hasFile: 'Task: bring the file back to Moss',
  done: '',
} as const;

// Runs on top of the Game and Interior scenes: ticks the clock, draws it, shows banners,
// runs the "you survived the night" sequence and owns the ambient audio.
export class HudScene extends Phaser.Scene {
  private clockText!: Phaser.GameObjects.Text;
  private icon!: Phaser.GameObjects.Rectangle;
  private taskText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private fade!: Phaser.GameObjects.Rectangle;
  private fadeText!: Phaser.GameObjects.Text;
  private ambient: AmbientAudio | null = null;
  private nextFirework = 0;

  constructor() {
    super(SCENE.Hud);
  }

  create(): void {
    this.clockText = this.add.text(GAME_WIDTH - 4, 3, '', TEXT).setOrigin(1, 0);
    this.icon = this.add.rectangle(GAME_WIDTH - 4, 14, 6, 6, 0xf0d060).setOrigin(1, 0);
    this.taskText = this.add.text(4, 3, '', { ...TEXT, color: '#f0d060' });
    this.banner = this.add.text(GAME_WIDTH / 2, 22, '', { ...TEXT, align: 'center' }).setOrigin(0.5).setAlpha(0);
    this.fade = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setAlpha(0).setDepth(100);
    this.fadeText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '', { ...TEXT, fontSize: '12px', align: 'center' })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(101);

    this.ambient = AmbientAudio.create(this);

    const onBanner = (text: string, ms: number) => this.showBanner(text, ms);
    const onNight = () => this.showBanner(`11:00 PM\nNight ${gameState.day} begins`, 4000);
    const onDawn = () => this.dawnSequence();
    gameState.events.on('banner', onBanner);
    gameState.events.on('night', onNight);
    gameState.events.on('dawn', onDawn);
    this.events.once('shutdown', () => {
      gameState.events.off('banner', onBanner);
      gameState.events.off('night', onNight);
      gameState.events.off('dawn', onDawn);
    });

    if (DEBUG) {
      // T: jump to 5 minutes before the next day/night change
      this.input.keyboard!.on('keydown-T', () => {
        gameState.setMinutes(gameState.isNight ? CLOCK.nightEnd - 5 : CLOCK.nightStart - 5);
      });
    }
  }

  update(_time: number, delta: number): void {
    gameState.tick(delta);

    this.clockText.setText(`Day ${gameState.day}  ${gameState.timeText}`);
    const night = gameState.isNight;
    const late = gameState.minutes >= CLOCK.nightStart - 60 && !night; // the last hour before 11 PM
    this.clockText.setColor(night ? '#9ab4ff' : late ? '#ffb060' : '#e8e2f4');
    this.icon.setFillStyle(night ? 0x9ab4ff : 0xf0d060);
    this.taskText.setText(TASK_TEXT[gameState.task]);

    this.ambient?.setNight(gameState.darkness);
    this.ambient?.setIndoors(gameState.indoors);
    this.fireworks(_time);
  }

  // Distant fireworks from the villages outside, at dusk and night: a flash, then the bang arrives later.
  private fireworks(time: number): void {
    if (gameState.darkness < 0.4 || gameState.paused) return;
    if (this.nextFirework === 0) this.nextFirework = time + 2000;
    if (time < this.nextFirework) return;
    this.nextFirework = time + 3000 + Math.random() * 9000;
    const strength = 0.4 + Math.random() * 0.6;
    gameState.events.emit('firework', { strength });
    this.time.delayedCall(300 + Math.random() * 1200, () => this.ambient?.crack(strength));
  }

  private showBanner(text: string, ms: number): void {
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setAlpha(0);
    this.tweens.add({ targets: this.banner, alpha: 1, duration: 300, yoyo: true, hold: ms, ease: 'Linear' });
  }

  // 5 AM: the night is over. Fade out, show the summary, start the next day, fade in.
  private dawnSequence(): void {
    gameState.paused = true;
    gameState.inputLocked = true;
    const night = gameState.day;
    this.tweens.killTweensOf([this.fade, this.fadeText]);
    this.tweens.add({ targets: this.fade, alpha: 1, duration: 1000 });
    this.fadeText.setText(`5:00 AM\nYou survived Night ${night}`);
    this.tweens.add({ targets: this.fadeText, alpha: 1, duration: 800, delay: 1000, hold: 2200, yoyo: true });
    this.time.delayedCall(4800, () => {
      gameState.day += 1;
      this.fadeText.setText(`Day ${gameState.day}`);
      this.tweens.add({ targets: this.fadeText, alpha: 1, duration: 500, hold: 900, yoyo: true });
    });
    this.time.delayedCall(6700, () => {
      this.tweens.add({
        targets: this.fade,
        alpha: 0,
        duration: 1000,
        onComplete: () => {
          gameState.paused = false;
          gameState.inputLocked = false;
        },
      });
    });
  }
}
