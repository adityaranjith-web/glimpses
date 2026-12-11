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
- `tools/generate-maps.mjs` (`npm run gen:maps`) builds the tileset, campus and interiors.

- Day/night system:
  - In-game clock (`src/systems/GameState.ts`, constants in `CLOCK` in `src/config.ts`). Day 1 starts 8:00 AM.
    By day 1 real second = 3 game minutes; at night 1 second = 1 minute (night = 6 real minutes).
  - DAY: full brightness, 3 NPCs (Pip, Moss, Wren; dialogue in `src/data/npcs.ts`), talk with E / Space.
    Task: Moss asks you to fetch his file from the Academic courtyard (walk through a wing passage),
    then return it. Task line shows top-left.
  - DUSK: light fades from 9 PM to 11 PM. NIGHT (11 PM - 5 AM): NPCs gone, screen dark except stepped
    flashlight rings that follow the facing direction (also inside buildings). Facing is shown by a dark nub on the player.
  - Clock top-right (turns orange in the last hour before 11 PM, blue at night). Banners for night start and tasks.
  - Reaching 5:00 AM ends the night: fade, "You survived Night N", then Day N+1.
  - Ambient audio is generated with Web Audio (no files, nothing to license): drifting wind + faint 60 Hz hum,
    louder at night; indoors the wind is muffled and the hum louder. Hooks: `AmbientAudio.setNight/setIndoors`.
  - Debug (dev only): **T** jumps to 5 min before the next day/night change; M = minimap.
- Placeholder pixel art (palette-only, ART.md) generated into `assets/placeholder/` by `npm run gen:art`
  (never overwrites existing files; `--force` regenerates). Replace any PNG with your own art, same size/slots.
  - `tiles/campus_tiles.png`: grass (4 tones), tufts, flowers, leaves, path with edge stones, courtyard lawn,
    forest canopy, roofs, 3/4 front faces with windows, doors, floors, diya. Slots: `tools/lib/layout.mjs`.
  - `props/*.png`: bench, bicycles, notice board, chappals, clothesline, potted plant, street lamp.
  - `particles/*.png`: dust, moth (2 frames), spark.
  - `npm run check:palette` fails if any PNG under assets/ uses a colour outside the palette.
- Maps now have art layers on top of the hidden logic layer `ground` (collision + minimap):
  base, paths, courtyards, forest, decor, buildings. Paths / courtyards / forest / roofs are corner autotiles
  with Tiled terrain sets (Terrain Brush). Grass tufts sway and diyas flicker (Tiled tile animations, played by
  `TileAnimator`). Props are tile objects in a `props` layer (image collection), y-sorted with characters.
- Props scattered by the generator: 64 street lamps, 27 benches, 27 bicycles, 9 notice boards, 8 chappals,
  8 clotheslines, 21 potted plants, 28 diyas (doors and a ring around the central courtyard).
- Night lighting rewritten: dark overlay (palette night colour) with stepped light circles from street lamps,
  diyas (flicker) and the player's torch, plus a warm glow. Distant firework flashes on the view edge with
  spark bursts and a delayed cracker sound (generated). Moths circle lamps at night; dust drifts all day.
- Real character sprites: the CC0 "10chars" pack is recoloured to the palette and converted by
  `tools/import-characters.mjs` (30 sheets: 10 characters x 3 palette-swapped looks). Player = char1;
  story NPCs Pip/Moss/Wren = char5/char10/char6. Walk and idle animations in 4 directions.
- Cats and dogs: `tools/generate-animals.mjs` draws 6 cat coats and 2 dogs (walk, idle, sit, sleep).
- Campus residents (`src/data/residents.ts`): 12 students, 20 cats, 2 dogs, each with a stable id and name
  for future character work. They wander by day (students keep to paths, animals go anywhere open; cats nap),
  stop and face you when you talk (E), and only the animals stay out at night. Lines are shared placeholders.
- Gameplay loop (STORY.md 6b):
  - Health (5 hearts, HUD top-left). Rest on any bench (E) to heal; E again to stand.
  - Your room: Hostel Block 3, first room. Bed (E) from 8 PM: sleep to 7 AM next day, full health, saves.
  - Night entity (`src/entities/Chaser.ts`, art `assets/placeholder/entities/shade.png`): from 11:30 PM to
    4:30 AM, outdoors. Night 1 it only watches; from Night 2 it can hunt (follows paths, 54 px/s vs your 70,
    gives up after 22 s or 24 tiles). Its eyes show in the dark. A low pulse in the audio rises as it gets close.
  - Blackout at 0 health: wake up in your room next morning, `deaths` +1, saved.
  - 5 floppy disks around campus (night only). TVs in your room, the gate house, Academic Central and Central
    Wing 3 play them as 8-bit slideshows (`TapeScene`, content in `src/data/tapes.ts`).
  - At night, cats within 6 tiles stop and stare at you.
  - Save system (`src/systems/SaveSystem.ts`): localStorage today; `SaveBackend` interface ready for Supabase.
    Title screen shows Continue when a save exists (N = new game).
- Supabase cloud saves live (project `glimpses`, ap-south-1): anonymous sign-in, `public.saves` (one row per
  player, row-level security). Saves go to the browser and Supabase; Continue loads the newer copy. Tested:
  save -> delete local copy -> reload -> Continue restored day, disks and deaths from Supabase.
  Local setup: `.env.local` (git-ignored; template in `.env.example`).
- Opening sequence (STORY.md 1b): New game -> intro cutscene (bus, cab, gate) -> arrival night at 11:40 PM ->
  Sneha by the gate road -> the Karadi legend cutscene -> "Go to your room" -> sleep -> Day 2. Cutscene engine:
  `CutsceneScene` (pixel pictures + dialogue, Esc skips), script in `src/data/cutscenes.ts`. No chaser on the
  arrival night.
- Campus map on **M** for players (`src/ui/CampusMap.ts`): zoom with **+ / -** or the mouse wheel through
  whole campus, 2x, 3x, 4x and 6x (Z jumps between whole campus and close-up). Zone names when far out,
  building names and street lamps when close; centred on you with your facing.
  A ring shows the danger range (18 tiles); the night thing shows as a blinking diamond only inside it.
  Indoors it shows you at the building's door. Opening it stops you moving; the clock keeps running.
- Cutscenes are now pseudo-3D and play by themselves like a film (E hurries a line, Esc skips):
  perspective highway behind the bus, the bus aisle, the cab's windscreen with streetlights rushing past, the
  gate in depth, a perspective washroom corridor for the legend. Generated sound (`src/systems/CutsceneAudio.ts`):
  engine and road, night air and crickets, crackers and horns, fluorescent buzz, drips, footsteps, heartbeat,
  a low drone, one sting (counts towards the 8 jump scares), and a voice blip per speaker.
- Music (`src/systems/Music.ts`, files in `assets/audio/music/`): title and journey = retro_journey, day =
  day_campus, dusk = dusk_party, night = night_ambience (with the generated wind and dread pulse kept),
  being hunted = chase_fear, the legend = horror_legend. Crossfades; cutscenes pick music per shot.
- 8-bit sound effects (`src/systems/Sfx.ts`): footsteps, doors, floppy pickup, dialogue voice blips per
  speaker, and an 8-bit heartbeat (in tense cutscene shots, and in game when the thing is near).
- Cutscenes expanded: Diwali at home (Periyappa's questions), the Chennai bus stand, Mani's village at dawn,
  the night shift, the morning he was found; more lines throughout. Shots: `src/data/cutscenes.ts`.
- Ready for AI voiceover/music later: lines have speakers (one file per line can be played from
  CutsceneScene), music tracks are swappable by name.
- Pause menu on **Esc** (`src/scenes/PauseScene.ts`): Resume, Save checkpoint, Load checkpoint, Restart
  game, Quit to title. Load / Restart / Quit ask "Are you sure?" (No is selected first). The clock stops while
  paused. A checkpoint saves your exact position (campus or inside a building) plus everything else; it goes
  to the browser and Supabase like other saves, and Continue on the title resumes from it. Automatic saves
  (sleeping, dawn, disks) clear the position, so you wake in your room. No saving before you meet Sneha.
- **3 save slots** (local + Supabase; `saves` key is now user + slot). Title: Continue (pick a slot) or New game
  (pick a slot; overwriting asks first). Pause menu: save / load into any slot. Old single saves became slot 1.
- Weekdays on the clock (Fri Day 1 ... Mon Day 4). Students (and Pip/Moss/Wren) only appear from Monday.
- Saturday morning (STORY.md 1c): bucket bath in Block 3, Professor Kaapi the meme cat, breakfast at the mess
  (Hostel Block 4 is now the mess: tables, serving counter, the cook) with Sneha's warning; eating at the counter
  restores health once a day.
- Music crossfades are now long equal-power fades with a short settle delay (no flip-flopping at dusk or
  when a chase starts and stops). Sound settings (Title and Pause > Sound): master, music, effects (A/D), mute;
  saved in the browser.
- Professor Kaapi has three real conversations (Saturday: simulations; Sunday: the MBA and Arun's results;
  Monday on: life and the Karadi). An "!" over his head and "Kaapi wants to speak with you" when one is waiting.
- Students come back gradually: 2 on Saturday, 4 more on Sunday, the rest on Monday. They show up on campus by
  day and in the rooms of their hostel. Hostel Blocks 1 and 2 are the girls' hostels (Arun is turned away).
- `docs/AUDIO_PROMPTS.md`: prompts for generating more music, ambience and (later) voices.

## Notes
- The map generator is a one-off bootstrap: it OVERWRITES `src/maps/` (not assets/). Once you edit in Tiled, don't re-run it.
- To edit in Tiled: open `src/maps/campus.json` (tileset `tileset.png` is in the same folder). New interiors
  dropped into `src/maps/interiors/<id>.json` load automatically; link a campus door to one with the door
  object's `interior` property (and `exitX`/`exitY` for the return point).
- Keep PLAYER_SPEED in `src/config.ts` and `tools/generate-maps.mjs` in sync.
- `window.__game` and `window.__state` are exposed in dev mode only, for console debugging.
- `reference/` is git-ignored (reference image only, never loaded by the game).
- No external assets yet; CREDITS.md will be created when the first one is added.

## Next
- Sneha's own sprite; decide whether the chaser is the Karadi and add washroom hunts.
- Night rules notice (the Caretaker's rules) and what breaking them does.
- Integer-only (pixel-perfect) scaling instead of FIT.
- Night danger: rules notice, entities, what happens if you break a rule.
- 8-bit memory interlude minigame after each night (hook: the 'dawn' event in HudScene).
- GLIMPSE mechanic + battery meter.
- Give each resident a personality, schedule and own dialogue (STORY.md); Meera, the Caretaker and the Dog sprites; real sound design, NPC art replace the placeholders.
- Decide how much of the campus is open at the start (the Central ring is the final area).
