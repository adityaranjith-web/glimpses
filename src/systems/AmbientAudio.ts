import Phaser from 'phaser';
import { sfx } from './Sfx';

// Placeholder ambience generated with the Web Audio API (no audio files, nothing to license):
//  - wind: looping brown-ish noise through a low-pass filter whose cutoff and volume drift slowly
//  - hum: a faint low drone (60 Hz plus harmonics) with a very slow wobble
// Replace with real sound design later; the hooks are setNight() and setIndoors().
export class AmbientAudio {
  private readonly ctx: AudioContext;
  private readonly windGain: GainNode;
  private readonly windFilter: BiquadFilterNode;
  private readonly humGain: GainNode;
  private readonly out: AudioNode;
  private readonly dreadGain: GainNode;
  private night = 0;
  private indoors = false;

  static create(scene: Phaser.Scene): AmbientAudio | null {
    const sound = scene.sound as Phaser.Sound.WebAudioSoundManager;
    return sound.context ? new AmbientAudio(sound.context, sfx.bus ?? sound.masterVolumeNode) : null;
  }

  private constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.out = destination;

    // --- wind ---
    const seconds = 4;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown noise
      data[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 500;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    const gust = ctx.createGain(); // slow gusting on top of the base level
    gust.gain.value = 1;
    noise.connect(this.windFilter).connect(gust).connect(this.windGain).connect(destination);
    this.lfo(0.07, 250, this.windFilter.frequency); // cutoff drifts
    this.lfo(0.11, 0.35, gust.gain); // volume swells

    // --- hum ---
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    for (const [freq, level] of [[60, 1], [120, 0.55], [180, 0.2]] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(g).connect(this.humGain);
      osc.start();
    }
    const wobble = ctx.createGain(); // slow wobble so the hum feels alive
    wobble.gain.value = 0.85;
    this.humGain.connect(wobble).connect(destination);
    this.lfo(0.2, 0.15, wobble.gain);

    noise.start();

    // --- dread: a low pulse like a slow heartbeat, louder when something is close ---
    this.dreadGain = ctx.createGain();
    this.dreadGain.gain.value = 0;
    const low = ctx.createOscillator();
    low.type = 'sine';
    low.frequency.value = 52;
    const pulse = ctx.createGain();
    pulse.gain.value = 0.5;
    low.connect(pulse).connect(this.dreadGain).connect(destination);
    this.lfo(1.3, 0.5, pulse.gain);
    low.start();
  }

  private lfo(rateHz: number, depth: number, param: AudioParam): void {
    const osc = this.ctx.createOscillator();
    osc.frequency.value = rateHz;
    const g = this.ctx.createGain();
    g.gain.value = depth;
    osc.connect(g).connect(param);
    osc.start();
  }

  /** A distant cracker / firework bang (filtered noise burst plus a low thump). volume 0..1 */
  crack(volume: number): void {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.indoors ? 500 : 1400; // far away and through walls = duller
    const g = ctx.createGain();
    const level = 0.12 * volume * (this.indoors ? 0.4 : 1);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    src.connect(filter).connect(g).connect(this.out);
    src.start(t);
    const thump = ctx.createOscillator();
    thump.frequency.setValueAtTime(90, t);
    thump.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(level * 0.8, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    thump.connect(tg).connect(this.out);
    thump.start(t);
    thump.stop(t + 0.35);
  }

  /** 0..1: something is near. */
  setDread(level: number): void {
    this.dreadGain.gain.setTargetAtTime(0.09 * level, this.ctx.currentTime, 0.4);
  }

  /** 0 = day, 1 = full night. */
  setNight(level: number): void {
    this.night = level;
    this.apply();
  }

  setIndoors(indoors: boolean): void {
    if (indoors === this.indoors) return;
    this.indoors = indoors;
    this.apply();
  }

  private apply(): void {
    const t = this.ctx.currentTime;
    const wind = (0.015 + 0.11 * this.night) * (this.indoors ? 0.3 : 1);
    const hum = (0.004 + 0.02 * this.night) * (this.indoors ? 1.8 : 1);
    this.windGain.gain.setTargetAtTime(wind, t, 0.8);
    this.humGain.gain.setTargetAtTime(hum, t, 0.8);
    this.windFilter.Q.setTargetAtTime(this.indoors ? 0.2 : 1.2, t, 0.5);
  }
}
