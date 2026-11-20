# PROGRESS

## Done
- Project setup: Phaser 4 + Vite + TypeScript, git, .gitignore.
- Scenes (one per file in `src/scenes/`): Boot -> Title ("GLIMpses", "Press Enter") -> Game.
- Game: 16x16 placeholder player (WASD / arrows, 4-direction only), test room with walls and
  arcade-physics collision, camera follows the player and is clamped to the room.
- Internal resolution 320x180, `pixelArt: true`, `roundPixels`, FIT scaling with CSS `image-rendering: pixelated`.

## Next
- Integer-only (pixel-perfect) scaling instead of FIT.
- Tilemap / data-driven map for the campus zones (use reference/campus-layout.png as a rough guide only).
- Day/night phases, flashlight radius at night.
- GLIMPSE mechanic + battery meter.
- Night rules notice.

## Notes
- `window.__game` is exposed in dev mode only, for console debugging.
- No external assets yet; CREDITS.md will be created when the first one is added.
