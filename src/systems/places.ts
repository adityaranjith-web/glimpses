import Phaser from 'phaser';
import { CAMPUS_MAP, Facing } from '../config';

export const HOME_INTERIOR = 'h3'; // the player's hostel block (your room is the first room)

export interface InteriorStart {
  id: string;
  title: string;
  returnX: number;
  returnY: number;
  returnFacing: Facing;
  spawn?: 'door' | 'bed';
  /** Exact spot inside (loading a checkpoint). */
  at?: { x: number; y: number; facing: Facing };
}

/** Data to start the Interior scene in your room, next to your bed. */
export function homeStart(scene: Phaser.Scene): InteriorStart {
  const raw = scene.cache.tilemap.get(CAMPUS_MAP)?.data as { layers: { name: string; objects?: { name: string; properties?: { name: string; value: unknown }[] }[] }[] };
  const door = raw.layers.find((l) => l.name === 'doors')?.objects?.find((o) => o.name === `door_${HOME_INTERIOR}`);
  const p = (n: string) => door?.properties?.find((q) => q.name === n)?.value;
  return { id: HOME_INTERIOR, title: String(p('title') ?? 'Hostel Block 3'), returnX: Number(p('exitX')), returnY: Number(p('exitY')), returnFacing: 'down', spawn: 'bed' };
}
