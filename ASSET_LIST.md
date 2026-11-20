# GLIMpses — Asset List: Act 1 (Arrival, day)

Scope: everything needed to play Act 1 from STORY.md: arrival at the Main Gate on the empty real campus by day, meeting
the Caretaker, Meera and the Dog, small tasks, "normal but slightly off". Plus the first evening/night look, because the
day/night clock already runs in Act 1.

Rules: ART.md palette only, 16x16 tiles, characters 16x24, 3/4 top-down. Frame counts are per direction unless noted.
Sheet sizes assume one row, frames left to right.

Draw in tier order. Each tier is playable on its own and replaces placeholders in the current build.

---

## Tier 1 — Must have (replaces the coloured rectangles)

### 1.1 Player
| Asset | Frame size | Frames | Sheet size | Notes |
|---|---|---|---|---|
| Player idle (down, up, left, right) | 16x24 | 2 x 4 dirs = 8 | 128x24 | Blink / breathe. |
| Player walk (down, up, left, right) | 16x24 | 4 x 4 dirs = 16 | 256x24 | 8 fps. Right may mirror left only if the design is symmetrical. |
| Player shadow | 12x4 | 1 | 12x4 | Under the feet, `#262d2f` with transparency. Shared by all characters. |

### 1.2 Campus tileset — day (outdoor)
One tileset image, 16x16 tiles. Suggested sheet: 256x256 (16x16 tiles).
| Group | Tiles | Notes |
|---|---|---|
| Grass | 4 variants + 1 flowered | Plain, light noise. |
| Path | 1 fill, 4 edges, 4 outer corners, 4 inner corners (13) | Autotile-friendly (path on grass). |
| Forest / tree mass (solid border) | 1 fill, 4 edges, 4 outer corners, 4 inner corners (13) | Canopy seen from above, trunks on the south edge (3/4 view). |
| Courtyard lawn | 1 fill + 4 edges + 4 corners (9) | Trimmed, lighter than grass, with a kerb. |
| Building wall — roof top | 1 fill, 4 edges, 4 outer corners, 4 inner corners (13) | What you see from above. |
| Building wall — front face (south-facing) | 3 (left end, middle, right end) x 2 rows tall = 6 | 3/4 view: the visible wall under the roof edge. 2 tiles tall. |
| Front face with window | 2 (lit-off, plain) | Windows dark by day. |
| Door (outdoor, building entrance) | 2 tiles wide x 2 tall = 4 tiles | Matches the 2-wide doors in the map. Closed look. |
| Steps / threshold | 2 | In front of doors. |
| Ring building wall (curved) | 8 (curve pieces for the central ring) | Used for the Central Complex ring. |
| Kerb / low wall | 6 (straight H, straight V, 4 corners) | Edges of courtyards. |
| Gate house wall + barrier | 6 | Main Gate. |

### 1.3 Characters (Act 1 cast)
| Asset | Frame size | Frames | Sheet size | Notes |
|---|---|---|---|---|
| Meera idle (4 dirs) | 16x24 | 2 x 4 = 8 | 128x24 | |
| Meera walk (4 dirs) | 16x24 | 4 x 4 = 16 | 256x24 | |
| Caretaker idle (4 dirs) | 16x24 | 2 x 4 = 8 | 128x24 | Older, slower posture. |
| Caretaker walk (4 dirs) | 16x24 | 4 x 4 = 16 | 256x24 | 6 fps (slower than others). |
| Dog idle (4 dirs) | 16x16 | 4 x 4 = 16 | 256x16 | Tail wag, ear twitch. Livelier than human idles. |
| Dog walk / trot (4 dirs) | 16x16 | 4 x 4 = 16 | 256x16 | 10 fps. It follows the player. |
| Dog sit | 16x16 | 2 (down only) | 32x16 | When the player stops. |

### 1.4 Dialogue UI
| Asset | Size | Frames | Notes |
|---|---|---|---|
| Dialogue box frame (9-slice) | 24x24 source (8 px corners) | 1 | Stretches to 312x46. |
| Portrait frame | 52x52 | 1 | Holds a 48x48 portrait. |
| "Next" arrow | 6x6 | 2 | Blinks. |
| Interact prompt ("E" bubble) | 10x10 | 2 | Bobs above NPCs. |
| Pixel font | 5x7 or 6x8 glyphs | — | Original or OFL; log in CREDITS.md. |

### 1.5 Portraits (48x48, 1 frame each)
| Character | Expressions | Count |
|---|---|---|
| Player | neutral, tired, small smile | 3 |
| Meera | neutral, smirk, deadpan, quiet (joke landed too close) | 4 |
| Caretaker | neutral, warm, knowing | 3 |
| Dog | happy, alert (ears up) | 2 |
| **Total** | | **12** |

---

## Tier 2 — Act 1 story props and tasks

| Asset | Size | Frames | Notes |
|---|---|---|---|
| Diya (unlit) | 8x8 | 1 | Clay lamp. Placed by the Caretaker around campus. |
| Diya (lit) | 8x8 | 4 | Flame flicker, 10 fps, warm ramp `#a56850`/`#904a40`. |
| Diya light pool | 32x32 | 2 | Stepped ground glow under a lit diya. |
| Dog food bowl (empty / full) | 16x16 | 2 | For `fedDog`. |
| Dog biscuit packet (pickup) | 8x8 | 1 | |
| Phone (in-hand / UI icon) | 12x12 | 2 (idle, ringing shake) | Act 1 call from home (`answeredMomCall`). |
| Phone call UI panel | 120x40 | 1 | "Mom calling" panel with Answer / Ignore. Text drawn in-engine. |
| Task item: file / folder | 8x10 | 1 | Replaces the current blue rectangle. |
| Placement prep books (stack) | 16x16 | 1 | Player's room / cover story. |
| Backpack / suitcase (player's) | 16x16 | 1 | Arrival at the gate. |
| Notice board | 32x32 | 1 | Outdoors near hostels; holiday notices. |
| Batch photo (framed, intact) | 32x24 | 1 | Corridor wall. In Act 1 it still looks normal from a distance. **(Act 2+ needs the scratched version.)** |
| Rangoli (finished, decorative) | 32x32 | 2 designs | Original geometric/floral. Outside the Caretaker's spot. Not a puzzle yet. |
| Lantern / string lights (unlit) | 16x16 | 2 | Hostel balconies; festival decoration with nobody home. |

---

## Tier 3 — Campus dressing (makes it feel like a real campus)

### Outdoor props
| Asset | Size | Frames |
|---|---|---|
| Tree (single, 3/4) | 32x48 | 1 (+1 sway frame optional) |
| Bush | 16x16 | 2 variants |
| Bench | 32x16 | 1 |
| Streetlamp (off / on) | 16x32 | 2 |
| Bicycle (parked) | 16x16 | 1 |
| Bicycle stand (row) | 48x16 | 1 |
| Dustbin | 16x16 | 1 |
| Signpost (zone names, blank sign, text in-engine) | 16x32 | 1 |
| Water cooler (outdoor) | 16x24 | 1 |
| Chai stall (closed for the holiday) | 48x32 | 1 |
| Parked scooter | 32x16 | 1 |
| Circular courtyard fountain / plinth (centre of the ring) | 32x32 | 1 |
| Gate barrier (closed / open) | 48x16 | 2 |
| Fallen leaves overlay | 16x16 | 3 variants |

### Interior tileset (hostel rooms, classrooms, halls, gate house)
One tileset, 16x16. Suggested sheet 256x128.
| Group | Tiles |
|---|---|
| Floor (tile, wood, stone) | 3 fills x 2 variants = 6 |
| Interior wall top + front face | 13 (autotile) + 3 front-face pieces x 2 rows = 19 |
| Interior door (2 wide, open / closed) | 4 x 2 states = 8 |
| Window (interior side) | 2 |
| Skirting / rug edges | 6 |

### Interior props
| Asset | Size | Frames |
|---|---|---|
| Hostel bed (made / messy) | 16x32 | 2 |
| Study desk + chair | 32x24 | 1 |
| Cupboard | 16x32 | 1 |
| Laptop (closed / open glow) | 16x16 | 2 |
| Kettle + mugs | 16x16 | 1 |
| Clothes on a drying rack | 16x24 | 1 |
| Classroom desk (2-seat) | 32x16 | 1 |
| Whiteboard (blank) | 48x24 | 1 |
| Projector screen | 48x32 | 1 |
| Gate house counter | 64x16 | 1 |
| Ceiling fan (seen from above, slow spin) | 16x16 | 4 |
| PA speaker (wall) | 8x8 | 1 |

---

## Tier 4 — Night look and atmosphere (Act 1 evening/night)

| Asset | Size | Frames | Notes |
|---|---|---|---|
| Campus tileset — night version | same as 1.2 | — | Palette swap to the cold ramp (ART.md). Do this as a recolour of the finished day sheet. |
| Interior tileset — night version | same as Tier 3 | — | Recolour. |
| Window (lit, warm) | 16x16 | 2 (steady, flicker) | The only warm windows at night. |
| Phone torch cone overlays | 640x360 | 4 (one per facing) | Stepped bands, cold edge. Replaces the generated placeholder. |
| Fireworks in the far sky (moving, real campus) | 32x32 | 6 | Distant bursts from the villages. Warm. |
| Moon | 16x16 | 1 | |
| Dust / moth near a lamp | 4x4 | 4 | Ambient life. |
| Night clock icon (moon) / day icon (sun) | 8x8 | 1 each | HUD. |

---

## Tier 5 — Polish

| Asset | Size | Frames |
|---|---|---|
| Player interact / reach | 16x24 | 2 x 4 dirs = 8 |
| Player phone pose (talking) | 16x24 | 2 (down only) |
| Meera sitting on a bench | 16x24 | 2 |
| Caretaker lighting a diya (crouch) | 16x24 | 4 (down/left/right; 12 total) |
| Dog bark | 16x16 | 3 x 4 dirs = 12 |
| Dog stare at nothing (the "slightly off" beat) | 16x16 | 2 (up only) |
| Footstep dust puff | 8x8 | 3 |
| Door open transition | 32x32 | 3 |
| Title screen logo "GLIMpses" | about 160x40 | 1 (+4 frame flicker) |
| Day / night transition banner frame (9-slice) | 24x24 | 1 |

---

## Totals (Act 1)
- Characters: 4 (player, Meera, Caretaker, Dog). Core sprite frames: 136 (Tier 1) + 50 (Tier 5).
- Portraits: 12.
- Tilesets: 2 (campus, interior), each also in a night version.
- Props: about 55.
- UI pieces: about 10, plus the font.

## Not in Act 1 (later lists)
Other-campus tileset, scratched batch photo, rangoli seal puzzle pieces, frozen fireworks, PA roll call effects, the
entity, the diya-as-light overlay with wind states, memory interlude 8-bit sprites, the mother's ending scene.
