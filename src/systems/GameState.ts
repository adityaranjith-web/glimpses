import Phaser from 'phaser';
import { CLOCK } from '../config';

export type Phase = 'day' | 'night';
export type TaskState = 'none' | 'active' | 'hasFile' | 'done';

// Global game state that survives scene changes (Game <-> Interior). One instance, below.
class GameState {
  readonly events = new Phaser.Events.EventEmitter();

  day = 1;
  minutes = CLOCK.startMinutes;
  paused = false; // clock stops (e.g. during the dawn sequence)
  inputLocked = false; // player can't move (dialogue, cutscenes)
  indoors = false; // set by the scenes; used by ambient audio
  task: TaskState = 'none';

  reset(): void {
    this.day = 1;
    this.minutes = CLOCK.startMinutes;
    this.paused = false;
    this.inputLocked = false;
    this.indoors = false;
    this.task = 'none';
  }

  static phaseAt(minutes: number): Phase {
    return minutes >= CLOCK.nightStart || minutes < CLOCK.nightEnd ? 'night' : 'day';
  }

  get phase(): Phase {
    return GameState.phaseAt(this.minutes);
  }

  get isNight(): boolean {
    return this.phase === 'night';
  }

  // 0 = full daylight, 1 = full night. Fades in between dusk and 11 PM.
  get darkness(): number {
    if (this.isNight) return 1;
    if (this.minutes >= CLOCK.duskStart) return (this.minutes - CLOCK.duskStart) / (CLOCK.nightStart - CLOCK.duskStart);
    return 0;
  }

  get timeText(): string {
    const total = Math.floor(this.minutes) % 1440;
    const h24 = Math.floor(total / 60);
    const m = total % 60;
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
  }

  // Advance the clock. Emits 'night' when 11 PM is reached and 'dawn' when 5 AM is reached.
  tick(deltaMs: number): void {
    if (this.paused) return;
    const rate = this.isNight ? CLOCK.nightMinutesPerSecond : CLOCK.dayMinutesPerSecond;
    this.setMinutes(this.minutes + (Math.min(deltaMs, 100) / 1000) * rate);
  }

  setMinutes(value: number): void {
    const before = this.phase;
    this.minutes = ((value % 1440) + 1440) % 1440;
    const after = this.phase;
    if (before !== after) this.events.emit(after === 'night' ? 'night' : 'dawn');
  }

  banner(text: string, ms = 3000): void {
    this.events.emit('banner', text, ms);
  }
}

export const gameState = new GameState();
