import Phaser from 'phaser';
import { sfx } from './Sfx';
import type { ShotArt } from '../data/cutscenes';

// Generated sound for cutscenes (Web Audio, no files): a looping ambience per shot that crossfades
// when the shot changes, one-off effects scheduled over time (drips, crackers, footsteps, heartbeat...)
// and a short voice blip per character while dialogue types out. Replace with real recordings later:
// the hooks are setBed() for ambiences and the effect methods.

type Bed = { out: GainNode; stop: () => void };

const VOICE: Record<string, number> = { Arun: 220, Amma: 330, Driver: 150, Guard: 130, Sneha: 380 };

export class CutsceneAudio {
  private readonly ctx: AudioContext | null;
  private readonly master: GainNode | null;
  private bed: Bed | null = null;
  private bedArt: ShotArt | null = null;
  private next: Record<string, number> = {};
  private noise: AudioBuffer | null = null;

  constructor(scene: Phaser.Scene) {
    const sm = scene.sound as Phaser.Sound.WebAudioSoundManager;
    this.ctx = sm.context ?? null;
    if (!this.ctx) {
      this.master = null;
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(sfx.bus ?? sm.masterVolumeNode);
    // one shared buffer of noise
    const len = this.ctx.sampleRate * 3;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  // ------------------------------------------------------------------ building blocks
  private now(): number {
    return this.ctx!.currentTime;
  }

  private noiseSource(loop = true): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = loop;
    return s;
  }

  private filter(type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  private gain(v: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = v;
    return g;
  }

  private osc(type: OscillatorType, freq: number): OscillatorNode {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    return o;
  }

  private lfo(rate: number, depth: number, param: AudioParam): OscillatorNode {
    const o = this.osc('sine', rate);
    const g = this.gain(depth);
    o.connect(g).connect(param);
    o.start();
    return o;
  }

  /** A short enveloped sound. */
  private hit(build: (out: GainNode) => AudioScheduledSourceNode[], level: number, attack: number, decay: number): void {
    if (!this.ctx) return;
    const t = this.now();
    const env = this.gain(0);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    env.connect(this.master!);
    for (const s of build(env)) {
      s.start(t);
      s.stop(t + attack + decay + 0.05);
    }
  }

  // ------------------------------------------------------------------ ambience beds
  setBed(art: ShotArt): void {
    if (!this.ctx || art === this.bedArt) return;
    this.bedArt = art;
    const old = this.bed;
    if (old) {
      old.out.gain.setTargetAtTime(0, this.now(), 0.35);
      setTimeout(() => old.stop(), 1500);
    }
    this.next = {};
    this.bed = this.makeBed(art);
    if (this.bed) {
      const target = this.bed.out.gain.value;
      this.bed.out.gain.value = 0;
      this.bed.out.gain.setTargetAtTime(target, this.now(), 0.4);
      this.bed.out.connect(this.master!);
    }
  }

  private makeBed(art: ShotArt): Bed | null {
    const nodes: AudioScheduledSourceNode[] = [];
    const start = (...n: AudioScheduledSourceNode[]) => { for (const x of n) { x.start(); nodes.push(x); } };
    const out = this.gain(1);
    const stop = () => { for (const n of nodes) try { n.stop(); } catch { /* already stopped */ } out.disconnect(); };

    if (art === 'busOutside' || art === 'busInside' || art === 'cabNight' || art === 'busStand') {
      const inside = art !== 'busOutside' && art !== 'busStand';
      const bus = art !== 'cabNight';
      // engine: a low growl with a slow wobble
      const eng = this.osc('sawtooth', bus ? 48 : 68);
      const engF = this.filter('lowpass', inside ? 160 : 260);
      const engG = this.gain(bus ? 0.12 : 0.07);
      eng.connect(engF).connect(engG).connect(out);
      nodes.push(this.lfo(bus ? 0.7 : 1.1, bus ? 3 : 4, eng.frequency));
      // road and tyres: rumbling noise
      const road = this.noiseSource();
      const roadF = this.filter('lowpass', inside ? 300 : 700);
      const roadG = this.gain(inside ? 0.05 : 0.08);
      road.connect(roadF).connect(roadG).connect(out);
      nodes.push(this.lfo(0.3, inside ? 0.02 : 0.03, roadG.gain));
      // wind past the windows
      const wind = this.noiseSource();
      const windF = this.filter('bandpass', bus ? 900 : 1200, 0.6);
      const windG = this.gain(inside ? 0.015 : 0.03);
      wind.connect(windF).connect(windG).connect(out);
      start(eng, road, wind);
      out.gain.value = 0.9;
    } else if (art === 'gateNight' || art === 'black' || art === 'village') {
      // night air: wind and crickets
      const wind = this.noiseSource();
      const wf = this.filter('lowpass', 450);
      const wg = this.gain(art === 'black' ? 0.02 : 0.05);
      wind.connect(wf).connect(wg).connect(out);
      nodes.push(this.lfo(0.08, 0.02, wg.gain));
      start(wind);
      if (art === 'gateNight') {
        const cr = this.osc('sine', 4400);
        const gate = this.gain(0);
        const crG = this.gain(0.012);
        cr.connect(gate).connect(crG).connect(out);
        const chirp = this.osc('square', 18); // fast on/off
        const chirpG = this.gain(0.5);
        chirp.connect(chirpG).connect(gate.gain);
        nodes.push(this.lfo(0.6, 0.012, crG.gain)); // the chirping swells and fades
        start(cr, chirp);
      }
      out.gain.value = 1;
    } else {
      // washroom and the legend: room tone, a fluorescent buzz, low dread for the later shots
      const room = this.noiseSource();
      const rf = this.filter('lowpass', 250);
      const rg = this.gain(0.03);
      room.connect(rf).connect(rg).connect(out);
      start(room);
      if (art === 'washroom' || art === 'choke') {
        const buzz = this.osc('square', 120);
        const bf = this.filter('bandpass', 240, 4);
        const bg = this.gain(0.025);
        buzz.connect(bf).connect(bg).connect(out);
        nodes.push(this.lfo(7, 0.012, bg.gain)); // the tube flickers
        start(buzz);
      }
      if (art === 'sigil' || art === 'choke' || art === 'bearhead') {
        // two low tones a little out of tune: an uneasy beating drone
        for (const f of [41, 43.5]) {
          const o = this.osc('sine', f);
          const g = this.gain(art === 'bearhead' ? 0.12 : 0.08);
          o.connect(g).connect(out);
          start(o);
        }
        const whine = this.osc('sine', 2600);
        const wg = this.gain(0.004);
        whine.connect(wg).connect(out);
        nodes.push(this.lfo(0.15, 0.004, wg.gain));
        start(whine);
      }
      out.gain.value = 1;
    }
    return { out, stop };
  }

  // ------------------------------------------------------------------ effects
  /** Call every frame with the time since the shot began (ms). */
  update(t: number, art: ShotArt): void {
    if (!this.ctx) return;
    const every = (key: string, min: number, max: number, fn: () => void) => {
      if (this.next[key] === undefined) this.next[key] = t + min * 0.5 + Math.random() * min;
      if (t >= this.next[key]) {
        fn();
        this.next[key] = t + min + Math.random() * (max - min);
      }
    };
    if (art === 'village') every('bird', 900, 2600, () => this.bird());
    if (art === 'home') every('cracker', 1800, 4000, () => this.cracker(0.4));
    if (art === 'busStand') { every('horn', 2500, 6000, () => this.horn(0.8)); every('crowd', 400, 900, () => this.murmur()); }
    if (art === 'cabNight' || art === 'gateNight') every('cracker', 2500, 7000, () => this.cracker(art === 'cabNight' ? 0.5 : 0.8));
    if (art === 'cabNight') every('horn', 6000, 12000, () => this.horn());
    if (art === 'busOutside') every('horn', 7000, 14000, () => this.horn(0.6));
    if (art === 'washroom' || art === 'teddy' || art === 'teddyBack' || art === 'choke') every('drip', 900, 2600, () => this.drip());
    if (art === 'washroom') every('step', 520, 560, () => this.footstep(0.5));
    if (art === 'choke') every('heart', 650, 700, () => this.heartbeat());
    if (art === 'choke' && t < 3200) every('gasp', 700, 1100, () => this.gasp());
    if (art === 'bearhead') every('heavy', 1300, 1400, () => this.footstep(1.4));
    if (art === 'busInside' && t < 2500) every('buzz', 600, 650, () => this.phoneBuzz());
  }

  /** Voice blip for one typed character (pitch per speaker). */
  blip(who: string | undefined): void {
    if (!this.ctx) return;
    const f = (who ? VOICE[who] ?? 260 : 520) * (0.92 + Math.random() * 0.16);
    this.hit((out) => {
      const o = this.osc('square', f);
      const lp = this.filter('lowpass', 1800);
      o.connect(lp).connect(out);
      return [o];
    }, who ? 0.025 : 0.012, 0.002, 0.04);
  }

  bird(): void {
    const f0 = 2600 + Math.random() * 1200;
    for (let k = 0; k < 3; k++)
      setTimeout(() => this.hit((out) => {
        const o = this.osc('sine', f0);
        o.frequency.exponentialRampToValueAtTime(f0 * 1.3, this.now() + 0.06);
        o.connect(out);
        return [o];
      }, 0.02, 0.005, 0.07), k * 110);
  }

  /** A snatch of distant crowd talk: a short band of noise at voice pitch. */
  murmur(): void {
    this.hit((out) => {
      const n = this.noiseSource(false);
      const f = this.filter('bandpass', 300 + Math.random() * 500, 2);
      n.connect(f).connect(out);
      return [n];
    }, 0.025, 0.05, 0.3);
  }

  cracker(level = 1): void {
    this.hit((out) => {
      const n = this.noiseSource(false);
      const f = this.filter('lowpass', 1200);
      n.connect(f).connect(out);
      const th = this.osc('sine', 80);
      th.frequency.exponentialRampToValueAtTime(35, this.now() + 0.25);
      th.connect(out);
      return [n, th];
    }, 0.18 * level, 0.003, 0.35);
  }

  horn(level = 1): void {
    this.hit((out) => {
      const a = this.osc('sawtooth', 330), b = this.osc('sawtooth', 415);
      const f = this.filter('lowpass', 900);
      a.connect(f); b.connect(f); f.connect(out);
      return [a, b];
    }, 0.03 * level, 0.02, 0.45);
  }

  drip(): void {
    const f0 = 1100 + Math.random() * 900;
    this.hit((out) => {
      const o = this.osc('sine', f0);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.8, this.now() + 0.05);
      o.connect(out);
      return [o];
    }, 0.05, 0.002, 0.12);
  }

  footstep(level = 1): void {
    this.hit((out) => {
      const n = this.noiseSource(false);
      const f = this.filter('lowpass', 380);
      n.connect(f).connect(out);
      const th = this.osc('sine', 70);
      th.connect(out);
      return [n, th];
    }, 0.06 * level, 0.004, 0.16);
  }

  heartbeat(): void {
    const beat = (delay: number, lvl: number) =>
      setTimeout(() => this.hit((out) => {
        const o = this.osc('sine', 55);
        o.frequency.exponentialRampToValueAtTime(38, this.now() + 0.15);
        o.connect(out);
        return [o];
      }, lvl, 0.005, 0.18), delay);
    beat(0, 0.22);
    beat(170, 0.14);
  }

  gasp(): void {
    this.hit((out) => {
      const n = this.noiseSource(false);
      const f = this.filter('bandpass', 700 + Math.random() * 300, 3);
      n.connect(f).connect(out);
      return [n];
    }, 0.05, 0.08, 0.25);
  }

  phoneBuzz(): void {
    this.hit((out) => {
      const o = this.osc('square', 150);
      const f = this.filter('lowpass', 400);
      o.connect(f).connect(out);
      return [o];
    }, 0.05, 0.01, 0.3);
  }

  /** A sharp sting (for scares). Counts towards the max-8 jump scares in CLAUDE.md, so use it rarely. */
  sting(): void {
    this.hit((out) => {
      const a = this.osc('sawtooth', 880), b = this.osc('sawtooth', 932);
      const f = this.filter('highpass', 400);
      a.connect(f); b.connect(f); f.connect(out);
      return [a, b];
    }, 0.06, 0.005, 0.9);
  }

  stop(): void {
    if (!this.ctx || !this.bed) return;
    const b = this.bed;
    b.out.gain.setTargetAtTime(0, this.now(), 0.25);
    setTimeout(() => b.stop(), 1200);
    this.bed = null;
    this.bedArt = null;
  }
}
