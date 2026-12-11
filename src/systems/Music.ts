import Phaser from 'phaser';

// Music tracks (assets/audio/music/<name>.mp3, loaded in BootScene as music-<name>).
export type Track = 'retro_journey' | 'day_campus' | 'dusk_party' | 'night_ambience' | 'chase_fear' | 'horror_legend';

// How loud each track sits under everything else.
const LEVEL: Record<Track, number> = {
  retro_journey: 0.45,
  day_campus: 0.28,
  dusk_party: 0.3,
  night_ambience: 0.55,
  chase_fear: 0.6,
  horror_legend: 0.55,
};
const FADE_MS = 1800;

// One music player for the whole game: play() crossfades from whatever is on to the new track.
// Scenes and the HUD ask for tracks; the same request twice does nothing.
class MusicPlayer {
  private game: Phaser.Game | null = null;
  private current: { track: Track; sound: Phaser.Sound.BaseSound } | null = null;
  private fading: { sound: Phaser.Sound.BaseSound; from: number; to: number; start: number; ms: number; stopAfter: boolean }[] = [];

  /** Call once (BootScene). */
  init(game: Phaser.Game): void {
    if (this.game) return;
    this.game = game;
    game.events.on(Phaser.Core.Events.STEP, (time: number) => this.step(time));
  }

  get track(): Track | null {
    return this.current?.track ?? null;
  }

  play(track: Track | null, fadeMs = FADE_MS): void {
    if (!this.game) return;
    if ((this.current?.track ?? null) === track) return;
    const now = this.game.loop.time;
    if (this.current) this.fadeTo(this.current.sound, 0, fadeMs, true, now);
    this.current = null;
    if (!track) return;
    const key = `music-${track}`;
    if (!this.game.cache.audio.exists(key)) return;
    const sound = this.game.sound.add(key, { loop: true, volume: 0 });
    sound.play();
    this.current = { track, sound };
    this.fadeTo(sound, LEVEL[track], fadeMs, false, now);
  }

  private fadeTo(sound: Phaser.Sound.BaseSound, to: number, ms: number, stopAfter: boolean, now: number): void {
    this.fading = this.fading.filter((f) => f.sound !== sound);
    const from = (sound as Phaser.Sound.WebAudioSound).volume ?? 0;
    this.fading.push({ sound, from, to, start: now, ms: Math.max(1, ms), stopAfter });
  }

  private step(time: number): void {
    this.fading = this.fading.filter((f) => {
      const p = Math.min(1, (time - f.start) / f.ms);
      (f.sound as Phaser.Sound.WebAudioSound).setVolume(f.from + (f.to - f.from) * p);
      if (p < 1) return true;
      if (f.stopAfter) {
        f.sound.stop();
        f.sound.destroy();
      }
      return false;
    });
  }
}

export const music = new MusicPlayer();
