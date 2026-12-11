# GLIMpses — Art Direction

Read with STORY.md (tone rules) and CLAUDE.md (legal rules). All art is original. No sprites, tiles, fonts or UI from other games.

## View and sizes
- **3/4 top-down view** (you see the top and the front face of walls, furniture and characters).
- **Tiles: 16x16 px.** Internal resolution 320x180 (20 x 11.25 tiles on screen).
- **Characters: 16x24 px** (one tile wide, 1.5 tiles tall; the feet stand on one 16x16 tile, the head overlaps the tile above). *Assumed: the brief was cut off at "16x". Change here if you meant another height.*
- Collision is always the 16x16 footprint at the feet, never the full sprite.
- Pixel-perfect: no anti-aliasing, no sub-pixel rotation, no scaling of art in-engine except whole numbers.
- Outlines: 1 px, using the darkest palette colour near the object (not pure black, the palette has none).

## Palette (the only colours allowed)
24 colours. Nothing outside this list, including UI, text, light and effects. Transparency is allowed.

| # | Hex | Group |
|---|---|---|
| 1 | `#778c96` | cool grey-blue |
| 2 | `#6f6d7f` | dusk violet-grey |
| 3 | `#655269` | plum |
| 4 | `#553e4d` | dark plum |
| 5 | `#48313b` | deep plum (darkest warm) |
| 6 | `#5e363e` | maroon |
| 7 | `#7b383a` | brick red |
| 8 | `#904a40` | rust |
| 9 | `#a56850` | terracotta (warmest light) |
| 10 | `#a18463` | sand |
| 11 | `#7a7b59` | olive |
| 12 | `#5b6d4e` | moss |
| 13 | `#445d46` | leaf green |
| 14 | `#32453b` | dark green |
| 15 | `#262d2f` | near-black (darkest, outlines / night shadow) |
| 16 | `#2a3c3d` | night teal-black |
| 17 | `#295555` | deep teal |
| 18 | `#30716f` | teal |
| 19 | `#438b88` | sea teal |
| 20 | `#61a19f` | light teal |
| 21 | `#83b3b0` | pale teal (lightest) |
| 22 | `#7e8d87` | sage grey |
| 23 | `#70706e` | neutral grey |
| 24 | `#5e5356` | warm grey |

Keep a `palette.gpl` / `.hex` file of exactly these colours in your art tool. Every PNG is checked against this list before it goes in the game.

### Palette notes (important)
- **There is no bright yellow, orange or white.** The warmest, lightest warm colour is `#a56850` (terracotta), then `#a18463` (sand). Diya flames, firework glow and warm windows must be built from **#a56850 core + #904a40 / #7b383a halo**, made to read as bright by putting them against the darkest colours (`#262d2f`, `#2a3c3d`). Contrast does the work, not brightness.
- The lightest colour overall is `#83b3b0` (pale teal): use it for cold highlights, moonlight on edges, glass, and the "other campus" glow.
- Skin tones: `#a18463` (light), `#a56850` (mid), `#904a40` (shadow), `#7b383a` (deep shadow). Vary per character by which pair is the base.
- Text and UI: `#83b3b0` text on `#262d2f` panels by day/night; warm UI (diya, choices) uses `#a56850`.

## Mood
**Warm diya light vs cold blue night.**

| Phase | Feel | Colour rules |
|---|---|---|
| **Day (real campus)** | Soft, warm, slightly sleepy holiday afternoon. Safe but too quiet. | Ground: sand, olive, moss, leaf green. Buildings: warm grey, plum, terracotta roofs/trim. Shadows: plum and maroon, never teal. Highest warm contrast. |
| **Night (real campus)** | Desaturated, cold, lonely. | Swap to the grey/teal ramp: sage grey, neutral grey, deep teal, night teal-black. Warm colours appear **only** where there is light (diyas, the phone torch edge, a lit window). Night tiles are a palette swap of day tiles where possible. |
| **Other campus** | Frozen and slightly wrong. The same places, but held still. | Teal-dominant: deep teal to pale teal, with plum shadows. Warm colour is rare and precious (the player's diya, the courtyard diyas). "Wrong" details: things a few pixels out of place, repeated props, shadows pointing the wrong way, fireworks frozen as static shapes in the sky. No gore. |

### Light
- The real campus at night: phone torch (current build's flashlight). Its edge is cold (`#83b3b0`/`#61a19f`).
- The other campus: the diya. Its light is warm (`#a56850`/`#904a40`) and flickers in 2-3 stepped rings. When the wind threatens it, the rings shrink and tint toward `#7b383a`.
- Light falloff is stepped (2-3 bands), never smooth gradients.

### Respect rules (from STORY.md)
- Diyas, rangoli, fireworks and festival details are drawn warm and beautiful. They are never corrupted, bloody or the source of the scare.
- No deity imagery. Rangoli designs are original geometric/floral patterns.
- The scary things are emptiness, the PA system, the entity, wrongness in ordinary places.

## Character sheets
- In-game characters are currently **16x16** (the imported CC0 sprites), not the 16x24 planned above. Pick one size before final art.
- One PNG per character or animal, 16x16 frames, 6 columns:
  - Row 0 down, row 1 up, row 2 right (left is mirrored in-game). Columns: walk 0-3, idle 0-1.
  - Animals have a 4th row: sit 0-1, sleep 0-1 (sheet 96x64). People are 96x48.
- Files: `assets/characters/**/<name>.png` (people), `assets/placeholder/animals/<name>.png` (cats, dogs). Every PNG there loads automatically as `sheet-<name>`.
- Who uses which sheet: `src/data/residents.ts`.

## Animation
- Base frame rate: 8 fps for walks, 6 fps for idles, 10-12 fps for flames and short effects.
- Walk cycles: 4 frames per direction. Characters have 4 directions (down, up, left, right). Right can be a mirrored left **only** if the design is symmetrical (bags, hair parts, etc. must not flip wrongly).
- Idles are small (1 px breathing, a blink). The dog's idle is livelier than people's.

## Portraits and UI
- Dialogue portraits: **48x48 px**, framed by the dialogue box. Head and shoulders, 3/4 front view.
- Dialogue box: 312x46 px panel at the bottom of the screen (matches the current build).
- Font: original pixel font or an OFL-licensed one, logged in CREDITS.md. 8 px cap height or smaller.

## File conventions
- `assets/art/<group>/<name>.png`, spritesheets in a single row per animation, frames left to right.
- Name: `char_meera_walk_down.png`, `tile_campus_day.png`, `prop_diya.png`, `portrait_caretaker_neutral.png`.
- Keep the source files (.aseprite / .psd) next to the PNGs or in `art-src/`.
- Every external asset (only CC0/OFL allowed) goes into CREDITS.md with source and licence.
