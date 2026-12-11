import Phaser from 'phaser';
import { CLOCK, DEBUG, GAME_HEIGHT, GAME_WIDTH, SCENE } from '../config';
import { AmbientAudio } from '../systems/AmbientAudio';
import { dayLabel, gameState } from '../systems/GameState';
import { music } from '../systems/Music';
import { sfx } from '../systems/Sfx';
import { homeStart } from '../systems/places';
import { saveGame } from '../systems/SaveSystem';

// Palette colours only (ART.md)
const TEXT = { fontFamily: 'monospace', fontSize: '8px', color: '#83b3b0', stroke: '#262d2f', strokeThickness: 2 };
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const TOTAL_DISKS = 5;

const TASK_TEXT = {
  none: '',
  active: "Task: find Moss's file (Academic courtyard)",
  hasFile: 'Task: bring the file back to Moss',
  done: '',
  goToRoom: 'Go to your room: Hostel Block 3',
  takeBath: 'Have a bath (bucket in the last room)',
  goToMess: 'Breakfast: the mess (Hostel Block 4)',
} as const;

// Runs on top of the Game and Interior scenes: ticks the clock, draws the HUD (clock, health, task,
// disks), shows banners, runs the dawn / sleep / blackout sequences and owns the ambient audio.
export class HudScene extends Phaser.Scene {
  private clockText!: Phaser.GameObjects.Text;
  private icon!: Phaser.GameObjects.Rectangle;
  private hearts!: Phaser.GameObjects.Graphics;
  private shownHealth = -1;
  private taskText!: Phaser.GameObjects.Text;
  private diskText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private hurtFlash!: Phaser.GameObjects.Rectangle;
  private fade!: Phaser.GameObjects.Rectangle;
  private fadeText!: Phaser.GameObjects.Text;
  private ambient: AmbientAudio | null = null;
  private nextFirework = 0;
  private nextBeat = 0;

  constructor() {
    super(SCENE.Hud);
  }

  create(): void {
    this.clockText = this.add.text(GAME_WIDTH - 4, 3, '', TEXT).setOrigin(1, 0);
    this.icon = this.add.rectangle(GAME_WIDTH - 4, 14, 6, 6, 0xa18463).setOrigin(1, 0);
    this.hearts = this.add.graphics();
    this.taskText = this.add.text(4, 12, '', { ...TEXT, color: '#a56850' });
    this.diskText = this.add.text(4, 21, '', TEXT);
    this.banner = this.add.text(GAME_WIDTH / 2, 34, '', { ...TEXT, align: 'center' }).setOrigin(0.5).setAlpha(0);
    this.hurtFlash = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x7b383a).setOrigin(0).setAlpha(0).setDepth(90);
    this.fade = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x262d2f).setOrigin(0).setAlpha(0).setDepth(100);
    this.fadeText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '', { ...TEXT, fontSize: '12px', align: 'center' })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(101);

    this.ambient = AmbientAudio.create(this);

    const handlers: [string, (...a: never[]) => void][] = [
      ['banner', (text: string, ms: number) => this.showBanner(text, ms)],
      ['night', () => this.showBanner(`11:00 PM\nNight ${gameState.day} begins`, 4000)],
      ['dawn', () => this.dawnSequence()],
      ['hurt', () => this.flashHurt()],
      ['death', () => this.blackoutSequence()],
      ['sleep', () => this.sleepSequence()],
      ['bath', () => this.blackScreen(['You take a cold bucket bath.', 'Very cold. Very awake.'], () => {
        gameState.task = 'goToMess';
        gameState.banner('Breakfast at the mess:\nHostel Block 4', 3500);
        void saveGame();
      })],
    ];
    for (const [e, h] of handlers) gameState.events.on(e, h);
    this.events.once('shutdown', () => handlers.forEach(([e, h]) => gameState.events.off(e, h)));

    if (DEBUG) {
      // T: jump to 5 minutes before the next day/night change
      this.input.keyboard!.on('keydown-T', () => gameState.setMinutes(gameState.isNight ? CLOCK.nightEnd - 5 : CLOCK.nightStart - 5));
    }
  }

  update(time: number, delta: number): void {
    gameState.tick(delta);
    this.cameras.main.setVisible(!gameState.mapOpen);

    this.clockText.setText(`${dayLabel(gameState.day)}  ${gameState.timeText}`);
    const night = gameState.isNight;
    const late = gameState.minutes >= CLOCK.nightStart - 60 && !night; // the last hour before 11 PM
    this.clockText.setColor(night ? '#61a19f' : late ? '#a56850' : '#83b3b0');
    this.icon.setFillStyle(night ? 0x83b3b0 : 0xa18463);
    this.taskText.setText(TASK_TEXT[gameState.task]);
    const found = gameState.disksFound.length;
    this.diskText.setText(found ? `Disks ${found}/${TOTAL_DISKS}  (watched ${gameState.disksWatched.length})` : '');
    if (this.shownHealth !== gameState.health) this.drawHearts();

    this.ambient?.setNight(gameState.darkness);
    this.ambient?.setIndoors(gameState.indoors);
    this.ambient?.setDread(gameState.dread);
    this.fireworks(time);
    this.pickMusic();
    this.heartbeat(time);
  }

  // Your heartbeat: starts when something is near, faster and louder the closer it gets.
  private heartbeat(time: number): void {
    const d = gameState.dread;
    if (d < 0.2 || gameState.paused || time < this.nextBeat) return;
    this.nextBeat = time + 1100 - d * 600;
    sfx.heartbeat(0.5 + d * 0.7);
  }

  // Day and night sound like opposites: light music by day, a party fading out at dusk, the horror
  // ambience at night (under the wind and the dread pulse), and the fear track while you're hunted.
  private pickMusic(): void {
    if (gameState.musicOverride) return;
    if (gameState.chasing) music.play('chase_fear', 1500, true);
    else if (gameState.isNight) music.play('night_ambience');
    else if (gameState.darkness > 0.15) music.play('dusk_party');
    else music.play('day_campus');
  }

  private drawHearts(): void {
    this.shownHealth = gameState.health;
    const g = this.hearts.clear();
    for (let i = 0; i < gameState.maxHealth; i++) {
      const full = i < gameState.health;
      HEART.forEach((row, y) =>
        [...row].forEach((c, x) => {
          if (c !== '#') return;
          g.fillStyle(full ? (y === 1 && x === 1 ? 0xa56850 : 0x7b383a) : 0x48313b);
          g.fillRect(4 + i * 9 + x, 3 + y, 1, 1);
        }),
      );
    }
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

  private flashHurt(): void {
    this.cameras.main.shake(180, 0.01);
    this.hurtFlash.setAlpha(0.45);
    this.tweens.add({ targets: this.hurtFlash, alpha: 0, duration: 400 });
  }

  /** Fade to black, show lines one after another, run `middle` while black, fade back in. */
  private blackScreen(lines: string[], middle: () => void, fadeMs = 900): void {
    gameState.paused = true;
    gameState.inputLocked = true;
    this.tweens.killTweensOf([this.fade, this.fadeText]);
    this.tweens.add({ targets: this.fade, alpha: 1, duration: fadeMs });
    const per = 2200;
    lines.forEach((line, i) =>
      this.time.delayedCall(fadeMs + i * per, () => {
        this.fadeText.setText(line).setAlpha(0);
        this.tweens.add({ targets: this.fadeText, alpha: 1, duration: 400, hold: per - 1000, yoyo: true });
      }),
    );
    this.time.delayedCall(fadeMs + 200, middle);
    this.time.delayedCall(fadeMs + lines.length * per, () =>
      this.tweens.add({
        targets: this.fade,
        alpha: 0,
        duration: 900,
        onComplete: () => {
          gameState.paused = false;
          gameState.inputLocked = false;
        },
      }),
    );
  }

  // 5 AM: the night is over.
  private dawnSequence(): void {
    const night = gameState.day;
    this.blackScreen([`5:00 AM\nYou survived Night ${night}`, `Day ${night + 1}`], () => {
      this.endArrivalNight();
      gameState.day += 1;
      void saveGame();
    });
  }

  // The first night (arrival) ends when you sleep or reach dawn: the normal days begin.
  private endArrivalNight(): void {
    if (!gameState.flags.arrivalNight) return;
    delete gameState.flags.arrivalNight;
    gameState.task = 'takeBath'; // Saturday morning: bath, then breakfast at the mess
  }

  // Your bed (after 8 PM): sleep until 7 AM. Saves the game.
  private sleepSequence(): void {
    const night = gameState.isNight;
    const lines = night ? ['You sleep.', `Night ${gameState.day} passes.`] : ['You sleep.'];
    lines.push(`Day ${gameState.day + 1}`);
    this.blackScreen(lines, () => {
      this.endArrivalNight();
      gameState.skipTo(7 * 60, gameState.day + 1);
      gameState.heal(gameState.maxHealth);
      void saveGame();
    });
  }

  // Health reached 0: black out, wake up in your room the next morning.
  private blackoutSequence(): void {
    this.blackScreen(['...', 'You wake up in your room.\nYou do not remember walking back.'], () => {
      gameState.deaths += 1;
      gameState.skipTo(7 * 60, gameState.day + 1);
      gameState.heal(gameState.maxHealth);
      gameState.dread = 0;
      void saveGame();
      this.scene.stop(SCENE.Game);
      this.scene.stop(SCENE.Interior);
      this.scene.launch(SCENE.Interior, homeStart(this));
      this.scene.bringToTop();
    }, 400);
  }
}
