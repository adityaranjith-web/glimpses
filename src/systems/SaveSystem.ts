import { CLOCK } from '../config';
import { gameState, TaskState } from './GameState';

// What gets saved. Position is not saved: you always continue in your room (Hostel Block 3).
export interface SaveData {
  version: 1;
  savedAt: string;
  day: number;
  minutes: number;
  task: TaskState;
  health: number;
  deaths: number;
  disksFound: number[];
  disksWatched: number[];
  flags: Record<string, number | boolean | string>;
}

// Where saves go. Today: the browser (localStorage). Later: Supabase, by adding a backend with the
// same two methods (e.g. a `saves` table keyed by user id) and switching `backend` below.
export interface SaveBackend {
  load(): Promise<SaveData | null>;
  save(data: SaveData): Promise<void>;
}

const KEY = 'glimpses-save-v1';
class LocalSave implements SaveBackend {
  async load(): Promise<SaveData | null> {
    try {
      const raw = localStorage.getItem(KEY);
      const data = raw ? (JSON.parse(raw) as SaveData) : null;
      return data?.version === 1 ? data : null;
    } catch {
      return null;
    }
  }
  async save(data: SaveData): Promise<void> {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // storage blocked (private window): play on without saving
    }
  }
}

const backend: SaveBackend = new LocalSave();

export async function saveGame(): Promise<void> {
  const s = gameState;
  await backend.save({
    version: 1,
    savedAt: new Date().toISOString(),
    day: s.day,
    minutes: s.minutes,
    task: s.task,
    health: s.health,
    deaths: s.deaths,
    disksFound: [...s.disksFound],
    disksWatched: [...s.disksWatched],
    flags: { ...s.flags },
  });
}

export async function loadSave(): Promise<SaveData | null> {
  return backend.load();
}

/** Puts a save into gameState. */
export function applySave(d: SaveData): void {
  const s = gameState;
  s.reset();
  s.skipTo(d.minutes ?? CLOCK.startMinutes, d.day);
  s.task = d.task;
  s.health = d.health;
  s.deaths = d.deaths;
  s.disksFound = [...d.disksFound];
  s.disksWatched = [...d.disksWatched];
  s.flags = { ...d.flags };
}
