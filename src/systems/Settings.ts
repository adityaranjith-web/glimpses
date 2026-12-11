// Player settings, kept in this browser (localStorage). Sound volumes are 0..1.
//  - master: everything (Phaser's master volume)
//  - music: the music tracks
//  - effects: sound effects, ambience (wind, hum, heartbeat) and cutscene sounds
//  - muted: silences everything without losing the levels

type Listener = () => void;
const KEY = 'glimpses-settings-v1';

class Settings {
  master = 0.8;
  music = 0.8;
  effects = 0.9;
  muted = false;
  private listeners: Listener[] = [];

  constructor() {
    try {
      Object.assign(this, JSON.parse(localStorage.getItem(KEY) ?? '{}'));
    } catch {
      /* storage blocked: defaults */
    }
  }

  get masterVolume(): number {
    return this.muted ? 0 : this.master;
  }
  get musicVolume(): number {
    return this.music;
  }
  get effectsVolume(): number {
    return this.effects;
  }

  set(changes: Partial<Pick<Settings, 'master' | 'music' | 'effects' | 'muted'>>): void {
    Object.assign(this, changes);
    try {
      localStorage.setItem(KEY, JSON.stringify({ master: this.master, music: this.music, effects: this.effects, muted: this.muted }));
    } catch {
      /* not saved */
    }
    for (const l of this.listeners) l();
  }

  onChange(l: Listener): void {
    this.listeners.push(l);
  }
}

export const settings = new Settings();
