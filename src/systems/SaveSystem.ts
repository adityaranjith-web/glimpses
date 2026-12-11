import { createClient, SupabaseClient } from '@supabase/supabase-js';
import Phaser from 'phaser';
import { CLOCK, Facing, SCENE } from '../config';
import { gameState, TaskState } from './GameState';
import { homeStart, InteriorStart } from './places';

export const SLOTS = [1, 2, 3] as const;

// One save in one slot.
export interface SaveData {
  version: 1;
  slot: number;
  savedAt: string;
  day: number;
  minutes: number;
  task: TaskState;
  health: number;
  deaths: number;
  disksFound: number[];
  disksWatched: number[];
  flags: Record<string, number | boolean | string>;
  /** Shown in the slot list: where you were. */
  place?: string;
  /** Set by a checkpoint save (pause menu): where you were. Auto-saves leave it out (you wake in your room). */
  where?: { scene: 'Game'; x: number; y: number; facing: Facing } | { scene: 'Interior'; interior: InteriorStart };
}

// Where saves go: Supabase when it is configured (.env.local, see .env.example), otherwise only the
// browser (localStorage). With Supabase, a local copy is kept too, so the game still saves offline.
interface SaveBackend {
  load(slot: number): Promise<SaveData | null>;
  save(data: SaveData): Promise<void>;
}

const key = (slot: number) => `glimpses-save-v1-slot${slot}`;
const valid = (d: SaveData | null | undefined): d is SaveData => d?.version === 1;

class LocalSave implements SaveBackend {
  constructor() {
    // Saves from before slots existed become slot 1.
    try {
      const old = localStorage.getItem('glimpses-save-v1');
      if (old && !localStorage.getItem(key(1))) localStorage.setItem(key(1), old);
      localStorage.removeItem('glimpses-save-v1');
    } catch {
      /* storage blocked */
    }
  }
  async load(slot: number): Promise<SaveData | null> {
    try {
      const raw = localStorage.getItem(key(slot));
      const d = raw ? (JSON.parse(raw) as SaveData) : null;
      return valid(d) ? { ...d, slot } : null;
    } catch {
      return null;
    }
  }
  async save(data: SaveData): Promise<void> {
    try {
      localStorage.setItem(key(data.slot), JSON.stringify(data));
    } catch {
      // storage blocked (private window): play on without saving
    }
  }
}

// Supabase: one row per player per slot in public.saves (supabase/migrations). Players sign in
// anonymously, so there is no login screen; the session lives in this browser.
class SupabaseSave implements SaveBackend {
  private readonly client: SupabaseClient;
  private userId: Promise<string | null> | null = null;

  constructor(url: string, k: string) {
    this.client = createClient(url, k);
  }

  private user(): Promise<string | null> {
    this.userId ??= (async () => {
      const { data } = await this.client.auth.getSession();
      if (data.session) return data.session.user.id;
      const { data: signIn, error } = await this.client.auth.signInAnonymously();
      if (error) console.warn('Supabase sign-in failed, saving locally only:', error.message);
      return signIn.user?.id ?? null;
    })();
    return this.userId;
  }

  async load(slot: number): Promise<SaveData | null> {
    const id = await this.user();
    if (!id) return null;
    const { data, error } = await this.client.from('saves').select('data').eq('user_id', id).eq('slot', slot).maybeSingle();
    if (error) console.warn('Supabase load failed:', error.message);
    const d = data?.data as SaveData | undefined;
    return valid(d) ? { ...d, slot } : null;
  }

  async save(save: SaveData): Promise<void> {
    const id = await this.user();
    if (!id) return;
    const { error } = await this.client.from('saves').upsert({ user_id: id, slot: save.slot, data: save, updated_at: save.savedAt });
    if (error) console.warn('Supabase save failed:', error.message);
  }
}

// Local always; cloud too when configured. Loading takes whichever copy is newer.
class SyncedSave implements SaveBackend {
  constructor(private readonly local: SaveBackend, private readonly cloud: SaveBackend) {}
  async load(slot: number): Promise<SaveData | null> {
    const [l, c] = await Promise.all([this.local.load(slot), this.cloud.load(slot).catch(() => null)]);
    if (!l || !c) return l ?? c;
    return c.savedAt > l.savedAt ? c : l;
  }
  async save(data: SaveData): Promise<void> {
    await this.local.save(data);
    await this.cloud.save(data).catch((e) => console.warn('Supabase save failed:', e));
  }
}

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY_ = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const cloudSaves = Boolean(URL_ && KEY_);
const backend: SaveBackend = cloudSaves ? new SyncedSave(new LocalSave(), new SupabaseSave(URL_!, KEY_!)) : new LocalSave();

/** Saves into the current slot (gameState.slot). `where` makes it a checkpoint at your exact spot. */
export async function saveGame(where?: SaveData['where'], slot = gameState.slot): Promise<void> {
  const s = gameState;
  s.slot = slot;
  const place = where?.scene === 'Interior' ? where.interior.title : where?.scene === 'Game' ? 'Campus' : 'Your room';
  await backend.save({
    version: 1,
    slot,
    savedAt: new Date().toISOString(),
    day: s.day,
    minutes: s.minutes,
    task: s.task,
    health: s.health,
    deaths: s.deaths,
    disksFound: [...s.disksFound],
    disksWatched: [...s.disksWatched],
    flags: { ...s.flags },
    place,
    where,
  });
}

export async function loadSave(slot: number): Promise<SaveData | null> {
  return backend.load(slot);
}

/** Every slot, in order (null = empty). */
export async function listSaves(): Promise<(SaveData | null)[]> {
  return Promise.all(SLOTS.map((s) => backend.load(s)));
}

/** Starts the game from a save: at the checkpoint if it has one, otherwise in your room. */
export function startFromSave(scene: Phaser.Scene, save: SaveData): void {
  applySave(save);
  const w = save.where;
  if (w?.scene === 'Game') scene.scene.start(SCENE.Game, { spawnX: w.x, spawnY: w.y, facing: w.facing });
  else if (w?.scene === 'Interior') scene.scene.start(SCENE.Interior, w.interior);
  else scene.scene.start(SCENE.Interior, homeStart(scene));
}

/** Puts a save into gameState. */
export function applySave(d: SaveData): void {
  const s = gameState;
  s.reset();
  s.slot = d.slot;
  s.skipTo(d.minutes ?? CLOCK.startMinutes, d.day);
  s.task = d.task;
  s.health = d.health;
  s.deaths = d.deaths;
  s.disksFound = [...d.disksFound];
  s.disksWatched = [...d.disksWatched];
  s.flags = { ...d.flags };
}
