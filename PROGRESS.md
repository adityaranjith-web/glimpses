# PROGRESS

## Done
- Project setup: Phaser 4 + Vite + TypeScript, git, .gitignore.
- Scenes (one per file in `src/scenes/`): Boot (loads all maps) -> Title -> Game (campus) <-> Interior.
- Player: 16x16 placeholder, WASD / arrows, 4-direction only (`src/entities/Player.ts`).
- Campus blockout (Tiled JSON, 16x16 tiles, 300x170 tiles = 4800x2720 px) in `src/maps/campus.json`:
  - All 5 zones from the reference, simplified and compressed: Hostel Blocks (north row), Hostel Complex (west),
    Academic Blocks (south, U-shaped with inner courtyard and two walk-through passages), Central Complex
    (east, ring corridor around a circular courtyard plus 8 wings), Main Gate (far east).
  - Placeholder tiles: grass, path, building wall, building floor, courtyard (+ door, forest as the solid border).
  - Layers: `ground` (tiles), `zones` (named rectangles), `doors` (object per door), `spawns`.
  - Tile properties: `collides` on wall and forest.
- 20 enterable buildings -> small separate maps in `src/maps/interiors/*.json` (hostel corridor+rooms,
  classroom, hall, gate house). Doors fade into an Interior scene and back out to the same door.
- Walking time from the Main Gate start to the far-west Hostel Complex door: about 67 s at 70 px/s
  (Hostel Block 1: 64 s). The generator prints all door times.
- Debug minimap on **M** (dev builds only): whole map, zone names and player position.
- `tools/generate-maps.mjs` (`npm run gen:maps`) builds the tileset, campus and interiors.

## Notes
- The generator is a one-off bootstrap: it OVERWRITES `src/maps/`. Once you edit in Tiled, don't re-run it.
- To edit in Tiled: open `src/maps/campus.json` (tileset `tileset.png` is in the same folder). New interiors
  dropped into `src/maps/interiors/<id>.json` load automatically; link a campus door to one with the door
  object's `interior` property (and `exitX`/`exitY` for the return point).
- Keep PLAYER_SPEED in `src/config.ts` and `tools/generate-maps.mjs` in sync.
- `window.__game` is exposed in dev mode only, for console debugging.
- `reference/` is git-ignored (reference image only, never loaded by the game).
- No external assets yet; CREDITS.md will be created when the first one is added.

## Next
- Integer-only (pixel-perfect) scaling instead of FIT.
- Day/night phases, flashlight radius at night.
- GLIMPSE mechanic + battery meter.
- Night rules notice.
- Decide how much of the campus is open at the start (the Central ring is the final area).
