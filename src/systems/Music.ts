import Phaser from 'phaser';
import { settings } from './Settings';

// Music tracks (assets/audio/music/<name>.mp3, loaded in BootScene as music-<name>).
export type Track = 'retro_journey' | 'day_campus' | 'dusk_party' | 'night_ambience' | 'chase_fear' | 'horror_legend';

// How loud each track sits under everything else (before the player's music volume).
const LEVEL: Record<Track, number> = {
  retro_journey: 0.45,
  day_campus: 0.28,
  dusk_party: 0.3,
  night_ambience: 0.55,
  chase_fear: 0.6,
  horror_legend: 0.55,
};
const FADE_MS = 3500; // long, overlapping crossfades
const SETTLE_MS = 1500; // a requested change must hold this long before it happens (no flip-flopping)

type Playing = { track: Track; sound: Phaser.Sound.WebAudioSound; gain: number; target: number; from: number; start: number; ms: number };

// One music player for the whole game. Crossfades are equal-power (the new track rises on a sine
// curve while the old one falls on a cosine curve), so the overall loudness never dips or bumps.
// Requests are debounced: the HUD can ask every frame, and quick flickers (dusk edge, a chase that
// starts and stops) don't cause a track to start and stop. Urgent changes (a chase) can skip the wait.
class MusicPlayer {
  private game: Phaser.Game | null = null;
  private playing: Playing[] = [];
  private current: Track | null = null;
  private wanted: Track | null = null;
  private wantedSince = 0;
  private wantedFade = FADE_MS;

  /** Call once (BootScene). */
  init(game: Phaser.Game): void {
    if (this.game) return;
    this.game = game;
    game.events.on(Phaser.Core.Events.STEP, (time: number) => this.step(time));
    settings.onChange(() => this.applyVolumes());
  }

  get track(): Track | null {
    return this.current;
  }

  /** Ask for a track. `urgent` skips the settle delay (a chase starting). */
  play(track: Track | null, fadeMs = FADE_MS, urgent = false): void {
    if (!this.game) return;
    if (track !== this.wanted) {
      this.wanted = track;
      this.wantedSince = this.game.loop.time - (urgent || this.current === null ? SETTLE_MS : 0);
      this.wantedFade = fadeMs;
    }
  }

  private switchTo(track: Track | null, fadeMs: number, now: number): void {
    this.current = track;
    for (const p of this.playing) if (p.target > 0) this.fade(p, 0, fadeMs, now);
    if (!track) return;
    const again = this.playing.find((p) => p.track === track); // fading out: bring it back
    if (again) return this.fade(again, 1, fadeMs, now);
    const key = `music-${track}`;
    if (!this.game!.cache.audio.exists(key)) return;
    const sound = this.game!.sound.add(key, { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound;
    sound.play();
    const p: Playing = { track, sound, gain: 0, target: 1, from: 0, start: now, ms: fadeMs };
    this.playing.push(p);
  }

  private fade(p: Playing, to: number, ms: number, now: number): void {
    p.from = p.gain;
    p.target = to;
    p.start = now;
    p.ms = Math.max(1, ms);
  }

  private volumeOf(p: Playing): number {
    return LEVEL[p.track] * p.gain * settings.musicVolume;
  }

  private applyVolumes(): void {
    for (const p of this.playing) p.sound.setVolume(this.volumeOf(p));
  }

  private step(now: number): void {
    if (this.wanted !== this.current && now - this.wantedSince >= SETTLE_MS) this.switchTo(this.wanted, this.wantedFade, now);
    this.playing = this.playing.filter((p) => {
      const t = Math.min(1, (now - p.start) / p.ms);
      // equal-power curve between `from` and `target`
      p.gain = p.target > p.from
        ? p.from + (p.target - p.from) * Math.sin((t * Math.PI) / 2) // rising
        : p.target + (p.from - p.target) * Math.cos((t * Math.PI) / 2); // falling
      p.sound.setVolume(this.volumeOf(p));
      if (t >= 1 && p.target === 0) {
        p.sound.stop();
        p.sound.destroy();
        return false;
      }
      return true;
    });
  }
}

export const music = new MusicPlayer();
