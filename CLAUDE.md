# GLIMPSES — Game Design Rules

**Always read STORY.md and ART.md before building any story, level, or art feature.**

## Concept
- 2D TOP-DOWN pixel horror exploration game (NOT a platformer).
- Inspired in feel by top-down pixel RPG exploration and short 8-bit interlude minigames between nights. All characters, art, music, names and UI must be 100% original.
- Setting: a fictional residential business school campus called GLIMPSES. Title is styled "GLIMpses".
- Structure: the game runs over a term. Each in-game week has a DAY phase (bright, NPCs, small tasks) and a NIGHT phase (same map, dark, corrupted, dangerous).
- Between nights: a short 8-bit "memory" interlude minigame that reveals the lore of a missing earlier batch.

## Core mechanics
- GLIMPSE: hold a key to see the "other" version of campus (hidden doors, notes, entities). Drains a battery meter that recharges slowly.
- RULES: each night a "Rules for residents after 11 PM" notice appears. Breaking a rule triggers danger. Rules change slightly each night.
- Flashlight radius at night, darkness everywhere else.
- Jump scares are rare (max 8 in the whole game). Dread is built with sound, silence and anticipation.

## Map
- Reference image: reference/campus-layout.png. Use it ONLY as a rough layout guide. Never load it as a game asset.
- Zones: Hostel Blocks (north row), Hostel Complex (west), Academic Blocks (south, with inner courtyard), Central Complex (east, ring-shaped building around a circular courtyard), Main Gate (far east).
- The game map must be stylised and distorted: compressed distances, merged buildings, fictional extra rooms. Not a 1:1 copy.
- The Central Complex ring corridor is the final area.

## Legal and safety rules (always follow)
- Never use names, characters, sprites, sounds, music, fonts, quotes or signature UI from FNAF, Undertale, Inscryption or any other game.
- No real institution logos, no "Great Lakes" text, no real people (faculty, staff, students) as characters.
- No security details: no CCTV positions, guard routes or real side gates.
- Only use assets that are original, CC0 / OFL licensed, or (for audio only) under the Pixabay Content License. Log every external asset with its source and licence in CREDITS.md.

## Tech
- Phaser (latest stable) + Vite + TypeScript.
- Internal resolution 320x180, pixel-perfect scaling, no smoothing.
- Placeholder art = coloured rectangles until real art is ready.
- Keep code simple and readable. One scene per file.
- After every feature: run the game, fix errors, then git commit with a clear message.
- Keep a PROGRESS.md file updated with what is done and what is next.
