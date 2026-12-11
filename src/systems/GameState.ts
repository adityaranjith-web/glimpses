import Phaser from 'phaser';
import { CLOCK } from '../config';

export type Phase = 'day' | 'night';
export type TaskState = 'none' | 'active' | 'hasFile' | 'done' | 'goToRoom' | 'takeBath' | 'goToMess';

// The game starts on a Friday night (Day 1). Classes start Monday (Day 4), when the students come back.
const WEEKDAYS = ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
export const weekday = (day: number) => WEEKDAYS[(((day - 1) % 7) + 7) % 7];
export const dayLabel = (day: number) => `${weekday(day)} Day ${day}`;
export const STUDENTS_BACK_DAY = 4;

// Global game state that survives scene changes (Game <-> Interior). One instance, below.
class GameState {
  readonly events = new Phaser.Events.EventEmitter();

  day = 1;
  slot = 1; // which save slot this game saves into (kept across reset)
  minutes = CLOCK.startMinutes;
  paused = false; // clock stops (e.g. during the dawn sequence)
  inputLocked = false; // player can't move (dialogue, cutscenes)
  indoors = false; // set by the scenes; used by ambient audio
  mapOpen = false;
  chasing = false; // the night thing is hunting you (music)
  musicOverride = false; // a cutscene is choosing the music // the HUD hides while the map is open
  dread = 0; // 0..1, how close something is (not saved); drives the dread audio
  task: TaskState = 'none';

  // Survival
  readonly maxHealth = 5;
  health = 5;
  private invulnerableUntil = 0;

  // Story progress (saved). STORY.md section 8 lists the flags the ending will need.
  deaths = 0;
  disksFound: number[] = [];
  disksWatched: number[] = [];
  flags: Record<string, number | boolean | string> = {};

  /** Lose health (with a short grace period). Emits 'hurt', or 'death' at 0. */
  damage(amount: number, now: number): void {
    if (now < this.invulnerableUntil || this.health <= 0) return;
    this.invulnerableUntil = now + 1500;
    this.health = Math.max(0, this.health - amount);
    this.events.emit(this.health > 0 ? 'hurt' : 'death');
  }

  heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  /** Jump the clock without the night/dawn events (sleeping, waking up after a blackout). */
  skipTo(minutes: number, day: number): void {
    this.minutes = minutes;
    this.day = day;
  }

  reset(): void {
    this.day = 1;
    this.minutes = CLOCK.startMinutes;
    this.paused = false;
    this.inputLocked = false;
    this.indoors = false;
    this.task = 'none';
    this.health = this.maxHealth;
    this.invulnerableUntil = 0;
    this.deaths = 0;
    this.disksFound = [];
    this.disksWatched = [];
    this.flags = {};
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
