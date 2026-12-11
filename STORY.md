# GLIMpses — Story Bible

**Status: draft. Subject to change.** This file is the source of truth for all story, dialogue and level decisions.
If a story decision changes, edit this file first, then the game. Anything marked **(proposal)** is a suggestion that
has not been confirmed yet; everything else comes straight from the original story draft.

All names below are placeholders. All characters, places and text must be fictional and original (see CLAUDE.md,
legal rules).

---

## 1. Premise

Core idea: **Anyone who isn't home on Diwali night belongs to the campus.**

An empty campus during a festival everyone else is celebrating is lonely by itself. The horror comes from that
loneliness.

### Setup
The player comes back to GLIMPSES **three days early** during the Diwali break. He tells his parents it is for
placement prep. Later we learn the real reason: after a bad result he felt like a disappointment and did not want to
face home. This is the emotional core of the game. A lot of MBA students will feel it.

### Setting notes
- A fictional residential business school campus (the campus map in CLAUDE.md).
- The campus is near the coast. Wind is part of the atmosphere and becomes a mechanic (see Diya).
- Time of year: the Diwali break. Almost everyone has gone home.

### Inciting moment
Diwali night. There is a power cut, and fireworks go off in the villages outside. Diyas are burning in the courtyard of
the ring building, but nobody lit them. The player walks in and is in **the other campus**.

---

## 1b. Opening sequence (agreed 2026-12-11, overrides the setup above where they differ)

- **The player is Arun.** He comes back to campus after a long Diwali break (not three days early). He is
  avoiding a question from home: his results came three weeks ago and he has told Amma they are "still coming".
- **New game** plays the intro (src/data/cutscenes.ts, `intro`): title cards, the bus ride to Chennai (Amma's
  call), the cab to campus at night (the driver's cousin "worked there once, housekeeping, night shift"), checking
  in at the Main Gate at 11:40 PM (the guard: "use the washroom in your own block, not the common one").
- **The arrival night:** Arun meets **Sneha** by the gate road. He doesn't remember her in his batch ("Nobody
  does"). She tells him the legend of **the Karadi** (`legend`): a night-shift housekeeper from the village found
  a teddy bear in the common washroom of the old block, its back stitched with sigils; he touched one (an X with a
  line from its centre that curls right, like a fishing rod) and choked on the floor. The bear was gone; the head
  became his head. If you are alone in an empty washroom at night, he follows you "until you're not alone
  anymore". She walks off into the dark. Task: go to your room (Hostel Block 3) and sleep. Day 2 begins.
- **Name:** "the Karadi" (Tamil for bear; what the old staff call him) replaces the working name "TeddyMan".
  Change `MONSTER_NAME` and the lines in src/data/cutscenes.ts to rename.
- **Open questions:** is Sneha Meera (section 3), or a new character, or the scratched-out student? Is the night
  chaser the Karadi, and should washrooms be where he hunts? Sneha currently uses a placeholder sprite.

## 1c. Saturday (agreed 2026-12-11)

- **The calendar:** the arrival night is **Friday** (Day 1). Classes start **Monday** (Day 4), when all the
  students come back. Until then the campus is empty of people (only cats, dogs, the cook, Sneha).
- **Saturday morning (Day 2):** Arun wakes at 7 AM in his room, has a cold **bucket bath** (the bucket in the last
  room of Hostel Block 3), then goes to **the mess** (Hostel Block 4) for breakfast.
- **Professor Kaapi** (optional): a tabby on the road between Block 3 and the mess who answers in MBA memes ("Cost
  and Management Accounting, huh? COMA, huh? Well, that will do that to you", "Convince me this is not your first
  rodeo", "Convince me. Right now.", "Tamas. Rajas. Sattva."...). About one time in four he says something he
  should not know: the real date and time on the player's device, how long they have been playing, their screen
  size, that he knows it's a simulation. (Read on the device only; nothing is sent anywhere.)
- **Breakfast with Sneha:** small talk about Monday's COMA midterm, the marketing professor, the library. Arun
  asks which room she's in: she isn't on the hostel list, and she doesn't know ("I remember the corridor. The light
  at the end of it. I don't remember the door."). She hasn't touched her plate. She warns him: **"Be careful the
  next time you sleep. Sleep is when this place comes closest. Don't follow anyone you meet there. Not even me."**
  Then she is gone, and the cook asks who he was talking to: "Only you have come in since morning. I made idli for
  one." Saturday is then free to explore.
- **Professor Kaapi's conversations** (one a day): simulations (Sat), the MBA and the results Arun hasn't told
  Amma about (Sun), life and the Karadi (Mon on: "his head is on backwards on Tuesdays"; "never be the last one in
  a washroom, never open a box you did not pack, and call your mother").
- **Students return gradually** (Sat, Sun, Mon). Hostel Blocks 1 and 2 are the girls' hostels.
- **Next (to be written):** the Saturday night sleep, given Sneha's warning.

## 2. Tone rules (always follow)

- **The horror lives in the empty campus and in the entity, never in the festival or in religious imagery.** Diyas,
  rangoli, fireworks and festival sounds are warm, human and sometimes the only safe thing in the scene. They are
  never corrupted, bloodied, desecrated or used as the threat. No deity imagery in anything frightening.
- This keeps the game respectful and more original.
- The emotional subject (feeling like a disappointment, avoiding home) is handled with care and kindness. No graphic
  content about self-harm. The player is never told they are worthless; the game's answer to loneliness is
  connection. **(proposal)** Consider a short content note on the title or about screen.
- Dread comes from sound, silence and anticipation (see CLAUDE.md: max 8 jump scares in the whole game).
- Humour is part of the tone, especially Meera, and makes the sad and scary parts land harder.

---

## 3. Characters

All three are on campus at the start of the game. Names are placeholders.

### The Caretaker (night caretaker)
- An old man who lights diyas across campus every Diwali "so the place is never fully empty".
- He knows more than he says.
- Gives the player the rules for the night (Act 2).
- Voice: calm, short sentences, practical, never explains the whole truth. Warm, a little tired.
- Name: TBD.

### Meera
- A second-year who never goes home for Diwali.
- Sarcastic, funny, hiding something.
- Her room becomes important to the neutral ending (it is empty).
- Voice: dry, quick, deflects with jokes, gets quiet when a joke lands too close.

### The Dog (campus dog)
- It follows the player everywhere and barks at things the player cannot see.
- The emotional anchor of the game: players should care about this dog more than anyone.
- It does not speak. Everything is communicated through barks, behaviour, posture and what it chooses to do.
- Must be completely original in design and behaviour. Do not model it on any dog character from another game.
- Gameplay hook: the dog's barks are an early-warning system that the player has to interpret. **(proposal)**

### The Player
- An MBA student, male. Year and name TBD. **(open question: player-entered name or a fixed placeholder name?
  The roll call in Act 6 says "your name is next", so this must be decided.)**
- Told his parents the visit is for placement prep. The real reason is revealed late.
- His mother is the voice of the true ending (phone call).

### The missing batch / the scratched-out student
- The other campus is populated by students from an earlier batch who never went home.
- One face in the batch photo is scratched out. That student never went home either. Their truth is revealed in Act 5.
- Their name must be fictional. No real people. **(open question: how does this student connect to Meera, the
  Caretaker and the entity? See section 10.)**

---

## 4. The other campus

- The **same map**, frozen on a Diwali night from years ago.
- **Fireworks hang still in the sky.**
- Every room is empty, but **people's things are still there** (bags, half-written notes, tea gone cold, diyas
  burned low).
- The **PA system calls the roll**, slowly, one name at a time.
- The entity lives here. **(open question: what is it, and what does it want? The draft says "the entity" but does
  not define it. Suggested direction, not confirmed: it is the campus's loneliness given a shape, and the roll call is
  how it keeps people.)**

### Relationship to the real campus
- The real campus (days, nights, NPCs) is the normal world. The other campus is entered at the crossing (Act 3).
- GLIMPSE (CLAUDE.md core mechanic) lets the player peek at the other campus before the crossing (Act 2).

---

## 5. Mechanics that grow out of the story

| Mechanic | What it is | Notes |
|---|---|---|
| **Diya instead of flashlight** | In the other campus the player's light is a diya. The coastal wind can blow it out and the player has to shield it. | Replaces the flashlight radius there. **(proposal)** In the real campus at night the light stays a phone torch, so the diya is special to the other world. Needs a "shield" action (e.g. hold a key, move slower) and a relight source (other diyas). |
| **Cracker sounds** | Bangs in the distance. The player can never tell if it is a cracker or something knocking. | Sound-design driven. Use real-sounding ambiguity: some bangs are harmless festival sound, some are the entity. Placeholder audio is generated in code; real sounds must be original or CC0/OFL. |
| **Rangoli seals** | The puzzles. Complete a pattern to open a sealed door. | Rangoli stays beautiful and respectful (tone rules). Design as a pattern-completion puzzle on a small grid. |
| **The scratched photo** | A batch photo in the corridor has one face scratched out. That student never went home either. | Readable object. Reading it sets a story flag and pays off in Act 5. |
| **Rules for the night** | The Caretaker gives rules each night (Act 2). | Ties into the existing CLAUDE.md "Rules for residents after 11 PM" mechanic. The Caretaker is the one who delivers them. |
| **Memory interludes** | Short 8-bit minigames that show the lore of the missing batch. | In this story each hostel room that is visited unlocks one (Act 4). |

---

## 6. Acts and levels

Map zones come from CLAUDE.md. Each act is tied to where it plays.

### Act 1 — Arrival (day)
- **Where:** real campus, starting at the Main Gate. Empty campus.
- **What:** meet the three characters. Small tasks. Everything is normal but slightly off.
- **Emotional beats:** the player's cover story ("placement prep") is established; an early phone call from home that
  the player can answer warmly, answer shortly, or ignore (see flags).
- **Tone:** quiet, funny, a bit lonely. No danger yet.

### Act 2 — First glimpses
- **Where:** real campus, days and nights before Diwali.
- **What:** flickers of the other campus (GLIMPSE). The Caretaker gives the rules for the night.
- **Beats:** the dog barks at empty corners; the PA crackles once; first look at the batch photo area.

### Act 3 — The crossing
- **Where:** Central Complex, the ring building's courtyard (the circular courtyard in the map).
- **When:** Diwali night. Power cut, fireworks in the villages outside.
- **What:** diyas are burning in the courtyard that nobody lit. The player walks in and crosses over. **The dog followed
  the player in.**

### Act 4 — Hostels
- **Where:** other campus, Hostel Blocks and Hostel Complex.
- **What:** rooms of students who never went home. **Each room unlocks a memory interlude.** Rangoli seals start here.
- **Beats:** things left behind, small human details, the first real threat.

### Act 5 — Academic blocks
- **Where:** other campus, Academic Blocks (including the inner courtyard).
- **What:** attendance and exam horror. The truth about the scratched-out student.
- **Beats:** the scratched photo pays off; the player's own fear of being "a disappointment" is mirrored here.

### Act 6 — The ring building
- **Where:** other campus, Central Complex ring corridor (the final area, CLAUDE.md).
- **What:** the roll call. **Your name is next.** The ending is decided here.

### Timeline in the current build **(proposal)**
- Acts 1 and 2 span three in-game days and nights (Night 1, Night 2), ending on Diwali night (Night 3, Act 3).
- Acts 4 to 6 happen in the other campus, which is frozen on one night. The in-game clock should stop or be replaced
  by story progress there; the roll call can act as the clock.

---

## 6b. Gameplay loop (agreed 2026-12-11)

- **Day and night are polar opposites.** Day: free exploration, people, cats, small tasks, learning what is going on
  (especially Days 1 and 2). Night: the campus empties, the cats sit and watch you, and you slowly realise something
  is wrong.
- **Night 1:** something only watches you from the edge of the light. **From Night 2:** it sometimes chases you.
  It hurts you on contact; outrun it, get far away, or get indoors.
- **Health:** 5 hearts. **Rest on a bench** to get health back (one heart every 2 seconds), even at night (risky).
- **Sleep** in your bed in your hostel room (Hostel Block 3) from 8 PM: skips to 7 AM next day, full health, saves.
- **Blacking out** (0 health): you wake up in your room the next morning and do not remember walking back. Counted
  in `deaths` (story flag).
- **Floppy disks** lie around campus, only visible at night. Put one into a **TV or monitor** to watch a short
  8-bit animation of part of the story (src/data/tapes.ts).
- **Progress is saved** (day, time, task, health, deaths, disks, flags) and you continue in your room. Saves are
  local for now; Supabase comes later.

## 7. Endings

Choices are remembered across the game. Three endings:

1. **Bad ending — answer the roll.** The player answers when their name is called and stays forever.
2. **Neutral ending — escape alone.** The player wakes up on campus, but **Meera's room is empty.**
3. **True ending — bring everyone out and call home.** Requires kindness choices throughout the game. The last scene
   is a **phone call from the player's mother**, and **the player lights the last diya himself.**

Ending selection logic is in section 9.

---

## 8. Story flags

The game **must remember** these choices. They decide the ending and how characters react along the way. Names are
suggestions for code; types are bool, int or enum.

### Core flags (from the draft)
| Flag | Type | Set when | Used for |
|---|---|---|---|
| `fedDog` | int (times) | Player feeds the dog (Act 1 onwards) | Kindness score; dog's trust; dog behaviour in the other campus |
| `helpedMeera` | int (times) | Player helps Meera with tasks or choices | Kindness score; whether Meera can be brought out in the true ending |
| `readScratchedPhoto` | bool | Player reads the scratched batch photo | Unlocks the full truth in Act 5; required for the true ending |
| `deaths` | int | Each time the player dies or is caught | Dog and Caretaker reactions; the ending text; tone of the final call **(proposal: high death count never blocks the true ending, it only changes dialogue)** |

### Supporting flags (proposed)
| Flag | Type | Set when | Used for |
|---|---|---|---|
| `answeredMomCall` | enum: ignored / short / warm | Early phone call from home in Act 1 (and later calls) | Mother's lines in the true ending; player's emotional state |
| `tookCaretakerRules` | bool | Player reads or listens to the Caretaker's rules | Caretaker's trust |
| `brokeRule` | int | Player breaks a night rule | Danger; Caretaker's reactions |
| `helpedCaretaker` | int | Player helps light or carry diyas, or keeps a diya lit | Kindness score |
| `dogFollowedIn` | bool | Act 3 crossing (should always be true unless the dog is intentionally left behind) | Dog is in the other campus |
| `dogHealth` or `dogSafe` | int / bool | Dog is hurt or lost during the other campus | Can the dog be brought out in the true ending |
| `memoriesSeen` | int (count of hostel interludes) | Each hostel room interlude is watched | Understanding of the missing batch; required count for the true ending |
| `sealsSolved` | int | Each rangoli seal completed | Progress; some doors skipped if solved |
| `scratchedStudentTruth` | bool | Act 5 reveal reached | Required for the true ending |
| `toldTheTruth` | bool | Player says the real reason (disappointment, avoiding home) to Meera, the Caretaker, or aloud | Required for the true ending; changes the last call |
| `leftSomeoneBehind` | int | Player chooses to abandon someone in the other campus | Blocks the true ending |
| `answeredRoll` | bool | Player answers the roll call in Act 6 | Bad ending |
| `endingReached` | enum: none / bad / neutral / true | Set at the end | Save data, credits, replay hints |

### Derived values
- `kindness` = a weighted sum of `fedDog`, `helpedMeera`, `helpedCaretaker`, `toldTheTruth`,
  `memoriesSeen` and similar. Exact weights and the threshold for the true ending are TBD.
- Flags are saved with the game and survive scene changes, nights and the move to the other campus.

---

## 9. Ending logic **(proposal, subject to change)**

- **Bad:** `answeredRoll` is true.
- **True:** all of the following:
  - `kindness` is at or above the threshold,
  - `readScratchedPhoto` and `scratchedStudentTruth` are true,
  - `toldTheTruth` is true,
  - no one is left behind (`leftSomeoneBehind` is 0),
  - the player chooses "bring everyone out" and then calls home.
- **Neutral:** the player escapes without answering the roll, but fails any of the true-ending conditions. Escape
  alone: Meera's room is empty.

"Everyone" means the surviving people and the dog. **(open question: exactly who is "everyone"? Candidates: Meera, the
Caretaker, the dog, and the missing batch.)**

---

## 10. Open questions

1. What is the entity, and what does it want?
2. Who is the scratched-out student, and how do they connect to Meera and the Caretaker? What is Meera hiding?
3. Why is Meera's room empty in the neutral ending: was she taken, or was she a memory all along? (Decide before
   writing her scenes. Whatever the answer, the player should still feel the loss.)
4. What exactly does the Caretaker know, and why does he light the diyas?
5. Player name: entered by the player, or fixed?
6. What counts as "everyone" in the true ending?
7. How many deaths, if any, are possible, and what does a death cost? (CLAUDE.md: danger is triggered by breaking rules.)
8. How does the diya's wind mechanic work in practice (shield key, slow movement, relighting at other diyas)?
9. How long is each act in real play time?

---

## 11. Differences from the current build and CLAUDE.md

Written here so nothing is lost. None of these have been changed yet.

- **Placeholder NPCs.** The current build has Pip, Moss and Wren (and Moss's "find the file" task). These are throwaway
  placeholders. They should be replaced by the Caretaker, Meera and the Dog. The "fetch the file" task can be reworked
  into an Act 1 task for Meera or the Caretaker.
- **Structure.** CLAUDE.md describes a game over a term with weekly day/night phases. The story is about three days
  before Diwali, then one long night in the other campus. The day/night clock still fits Acts 1 and 2; Acts 4 to 6
  need a different pacing (section 6).
- **Light.** CLAUDE.md and the current build use a flashlight at night. The story makes the light a diya in the other
  campus. Proposed: phone torch in the real campus, diya in the other.
- **Interludes.** CLAUDE.md says interludes play between nights. The story ties them to hostel rooms in Act 4.
- **Map.** The map zones already match the acts (Main Gate, Hostel Blocks / Complex, Academic Blocks, Central ring).
  The ring courtyard is the crossing point (Act 3) and the ring corridor is the final area (Act 6).
- **Legal.** The original story draft described the endings and the dog with references to another game. In this
  project those are only a feel to aim for; nothing from any other game's characters, names, text, music or UI
  may be used (CLAUDE.md, legal rules).

---

## 12. Dialogue guidelines

- Original text only. No real people. No quotes from any game, film or book.
- Short lines. The text box is small (320x180 screen). One or two sentences per page.
- Each character keeps their voice (section 3).
- Humour first, then let the sad line land quietly.
- Festival references are warm and specific (sweets, diyas, family calls, crackers, power cuts, the quiet hostel),
  never frightening.
- The Dog has no dialogue, only barks and described actions.
- The mother's voice in the true ending should be simple and loving, not a speech.
