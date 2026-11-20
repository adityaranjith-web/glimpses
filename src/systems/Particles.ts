import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, particleKey } from '../config';
import { gameState } from './GameState';
import type { FireworkFlash, LightSource } from './Lighting';

interface Mote { img: Phaser.GameObjects.Image; vx: number; phase: number }
interface Moth { img: Phaser.GameObjects.Sprite; angle: number; speed: number; radius: number; lamp: LightSource | null }
interface Spark { img: Phaser.GameObjects.Image; vx: number; vy: number; born: number }

const DUST = 22;
const MOTHS_PER_LAMP = 3;
const MOTH_POOL = 24;

// Small ambient particles: drifting dust everywhere, moths around lit lamps at night,
// and spark bursts at the top edge of the view when a distant firework goes off.
export class Particles {
  private readonly dust: Mote[] = [];
  private readonly moths: Moth[] = [];
  private readonly sparks: Spark[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly lamps: LightSource[], private readonly outdoors: boolean) {
    const cam = scene.cameras.main;
    for (let i = 0; i < DUST; i++) {
      const img = scene.add
        .image(cam.scrollX + Math.random() * GAME_WIDTH, cam.scrollY + Math.random() * GAME_HEIGHT, particleKey('dust'))
        .setDepth(DEPTH.dust)
        .setAlpha(0.35 + Math.random() * 0.3);
      this.dust.push({ img, vx: 2 + Math.random() * 4, phase: Math.random() * Math.PI * 2 });
    }
    if (outdoors) {
      for (let i = 0; i < MOTH_POOL; i++) {
        const img = scene.add.sprite(0, 0, particleKey('moth'), 0).setDepth(DEPTH.aboveNight).setVisible(false);
        this.moths.push({ img, angle: Math.random() * Math.PI * 2, speed: 2 + Math.random() * 3, radius: 5 + Math.random() * 6, lamp: null });
      }
      const onFirework = (f: FireworkFlash) => this.burst(f);
      gameState.events.on('firework', onFirework);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => gameState.events.off('firework', onFirework));
    }
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;
    const cam = this.scene.cameras.main;
    const x0 = cam.scrollX - 8, y0 = cam.scrollY - 8, w = GAME_WIDTH + 16, h = GAME_HEIGHT + 16;

    // Dust: slow drift, wraps around the view.
    for (const m of this.dust) {
      m.img.x += m.vx * dt;
      m.img.y += Math.sin(time / 1400 + m.phase) * 3 * dt;
      if (m.img.x < x0) m.img.x += w;
      if (m.img.x > x0 + w) m.img.x -= w;
      if (m.img.y < y0) m.img.y += h;
      if (m.img.y > y0 + h) m.img.y -= h;
    }

    // Moths: only at night, a few around each lamp on screen.
    if (this.outdoors) {
      const night = gameState.darkness > 0.5;
      const onScreen = night
        ? this.lamps.filter((l) => l.x > x0 - 20 && l.x < x0 + w + 20 && l.y > y0 - 20 && l.y < y0 + h + 20)
        : [];
      this.moths.forEach((m, i) => {
        const lamp = onScreen[Math.floor(i / MOTHS_PER_LAMP)] ?? null;
        m.lamp = lamp;
        m.img.setVisible(!!lamp);
        if (!lamp) return;
        m.angle += m.speed * dt;
        const jitter = Math.sin(time / 97 + i) * 2;
        m.img.setPosition(Math.round(lamp.x + Math.cos(m.angle) * (m.radius + jitter)), Math.round(lamp.y + Math.sin(m.angle * 1.3) * (m.radius * 0.6)));
        m.img.setFrame(Math.floor(time / 70 + i) % 2);
      });
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      const age = (time - s.born) / 900;
      if (age >= 1) {
        s.img.destroy();
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy += 14 * dt; // gentle fall
      s.img.x += s.vx * dt;
      s.img.y += s.vy * dt;
      s.img.setAlpha(age < 0.5 ? 1 : age < 0.75 ? 0.6 : 0.3);
    }
  }

  // A tiny burst along the top edge of the view: the "horizon" in top-down.
  private burst(f: FireworkFlash): void {
    const cam = this.scene.cameras.main;
    const cx = cam.scrollX + 20 + Math.random() * (GAME_WIDTH - 40);
    const cy = cam.scrollY + 6 + Math.random() * 10;
    const n = 6 + Math.round(f.strength * 6);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const sp = 10 + Math.random() * 14;
      const img = this.scene.add.image(cx, cy, particleKey('spark')).setDepth(DEPTH.aboveNight);
      this.sparks.push({ img, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, born: this.scene.time.now });
    }
  }
}
