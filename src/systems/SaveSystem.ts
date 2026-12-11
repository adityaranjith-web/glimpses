import { createClient, SupabaseClient } from '@supabase/supabase-js';
import Phaser from 'phaser';
import { CLOCK, Facing, SCENE } from '../config';
import { gameState, TaskState } from './GameState';
import { homeStart, InteriorStart } from './places';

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
  /** Set by a checkpoint save (pause menu): where you were. Auto-saves leave it out (you wake in your room). */
  where?: { scene: 'Game'; x: number; y: number; facing: Facing } | { scene: 'Interior'; interior: InteriorStart };
}

// Where saves go: Supabase when it is configured (.env.local, see .env.example), otherwise only the
// browser (localStorage). With Supabase, a local copy is kept too, so the game still saves offline.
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

// Supabase: one row per player in public.saves (supabase/migrations). Players sign in anonymously,
// so there is no login screen; the session lives in this browser.
class SupabaseSave implements SaveBackend {
  private readonly client: SupabaseClient;
  private userId: Promise<string | null> | null = null;

  constructor(url: string, key: string) {
    this.client = createClient(url, key);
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

  async load(): Promise<SaveData | null> {
    const id = await this.user();
    if (!id) return null;
    const { data, error } = await this.client.from('saves').select('data').eq('user_id', id).maybeSingle();
    if (error) console.warn('Supabase load failed:', error.message);
    const save = data?.data as SaveData | undefined;
    return save?.version === 1 ? save : null;
  }

  async save(save: SaveData): Promise<void> {
    const id = await this.user();
    if (!id) return;
    const { error } = await this.client.from('saves').upsert({ user_id: id, data: save, updated_at: save.savedAt });
    if (error) console.warn('Supabase save failed:', error.message);
  }
}

// Local always; cloud too when configured. Loading takes whichever copy is newer.
class SyncedSave implements SaveBackend {
  constructor(private readonly local: SaveBackend, private readonly cloud: SaveBackend) {}
  async load(): Promise<SaveData | null> {
    const [l, c] = await Promise.all([this.local.load(), this.cloud.load().catch(() => null)]);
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

export async function saveGame(where?: SaveData['where']): Promise<void> {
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
    where,
  });
}

/** Starts the game from a save: at the checkpoint if it has one, otherwise in your room. */
export function startFromSave(scene: Phaser.Scene, save: SaveData): void {
  applySave(save);
  const w = save.where;
  if (w?.scene === 'Game') scene.scene.start(SCENE.Game, { spawnX: w.x, spawnY: w.y, facing: w.facing });
  else if (w?.scene === 'Interior') scene.scene.start(SCENE.Interior, w.interior);
  else scene.scene.start(SCENE.Interior, homeStart(scene));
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
