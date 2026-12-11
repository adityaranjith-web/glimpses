import Phaser from 'phaser';
import type { Facing } from '../config';

// Character sheet layout (ART.md "Character sheets"): 16x16 frames, 6 columns.
// Rows: 0 down, 1 up, 2 right (left = mirrored), 3 extras (animals only).
// Columns: walk 0-3, idle 0-1. Extras row: sit 0-1, sleep 0-1.
export const sheetKey = (name: string) => `sheet-${name}`;
const COLS = 6;
const ROW: Record<Facing, number> = { down: 0, up: 1, right: 2, left: 2 };

/** Creates the animations for one sheet (once per game). */
export function ensureAnims(scene: Phaser.Scene, name: string): void {
  const key = sheetKey(name);
  if (scene.anims.exists(`${key}-walk-down`)) return;
  const tex = scene.textures.get(key);
  const hasExtras = tex.frameTotal - 1 >= COLS * 4; // frameTotal includes __BASE
  const make = (anim: string, frames: number[], frameRate: number) =>
    scene.anims.create({ key: `${key}-${anim}`, frames: frames.map((f) => ({ key, frame: f })), frameRate, repeat: -1 });
  (['down', 'up', 'right'] as const).forEach((dir) => {
    const r = ROW[dir] * COLS;
    make(`walk-${dir}`, [r, r + 1, r + 2, r + 3], 8);
    make(`idle-${dir}`, [r + 4, r + 4, r + 4, r + 5], 2);
  });
  if (hasExtras) {
    make('sit', [18, 18, 18, 19], 2);
    make('sleep', [20, 21], 1);
  }
}

export type Pose = 'walk' | 'idle' | 'sit' | 'sleep';

/** Plays the right animation for a pose and facing, mirroring for left. */
export function playPose(sprite: Phaser.GameObjects.Sprite, name: string, pose: Pose, facing: Facing): void {
  const key = sheetKey(name);
  const dir = facing === 'left' ? 'right' : facing;
  const anim = pose === 'sit' || pose === 'sleep' ? `${key}-${pose}` : `${key}-${pose}-${dir}`;
  sprite.setFlipX(facing === 'left' && pose !== 'sit' && pose !== 'sleep');
  if (sprite.anims.currentAnim?.key !== anim) sprite.play(anim, true);
}
