import Phaser from 'phaser';
import { settings } from './Settings';

// Small 8-bit style sound effects, generated with square and noise waves (no files).
// Used by the game and the cutscenes: footsteps, doors, pickups, dialogue blips, an 8-bit heartbeat.
class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  /** Effects bus: sound effects, ambience and cutscene sounds all go through this (effects volume). */
  bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  /** Call once (BootScene). */
  init(game: Phaser.Game): void {
    const sm = game.sound as Phaser.Sound.WebAudioSoundManager;
    if (this.ctx || !sm.context) return;
    this.ctx = sm.context;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = settings.effectsVolume;
    this.bus.connect(sm.masterVolumeNode);
    settings.onChange(() => this.bus!.gain.setTargetAtTime(settings.effectsVolume, this.ctx!.currentTime, 0.05));
    this.out = this.ctx.createGain();
    this.out.gain.value = 0.8;
    this.out.connect(this.bus);
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    // 8-bit noise: held random steps rather than pure white noise
    let v = 0;
    for (let i = 0; i < len; i++) { if (i % 6 === 0) v = Math.random() * 2 - 1; d[i] = v; }
  }

  /** One square-wave note. */
  private note(freq: number, start: number, dur: number, level: number, slideTo?: number, type: OscillatorType = 'square'): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + start;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private crunch(start: number, dur: number, level: number, cutoff: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + start;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out!);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  step(indoors: boolean): void {
    this.crunch(0, 0.05, indoors ? 0.05 : 0.035, indoors ? 1400 : 900);
  }

  door(): void {
    this.note(220, 0, 0.08, 0.05);
    this.note(165, 0.07, 0.12, 0.05);
    this.crunch(0, 0.12, 0.04, 600);
  }

  pickup(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.note(f, i * 0.07, 0.12, 0.05));
  }

  blip(pitch: number): void {
    this.note(pitch * (0.95 + Math.random() * 0.1), 0, 0.035, 0.022);
  }

  /** 8-bit heartbeat: a low "lub-dub" made of two short square thumps. */
  heartbeat(level = 1): void {
    this.note(70, 0, 0.1, 0.09 * level, 40);
    this.note(60, 0.16, 0.12, 0.07 * level, 35);
  }

  /** A short, unpleasant 8-bit stab (use rarely: CLAUDE.md allows at most 8 jump scares). */
  stab(): void {
    this.note(880, 0, 0.5, 0.05, 220, 'sawtooth');
    this.note(932, 0, 0.5, 0.05, 233, 'sawtooth');
    this.crunch(0, 0.4, 0.06, 3000);
  }
}

export const sfx = new Sfx();
