# Audio prompts (Suno, Gemini / Lyria, Udio, etc.)

Prompts for background music and ambience to generate with an AI music tool. Generate, pick the best
take, and send the files back: drop them in `assets/audio/music/` with the **file name given** and they
are picked up automatically (any `.mp3` there loads as a track). Tell me which ones you made and I'll
wire up the new names.

General rules for every prompt (add these to each one):
- **Instrumental only, no vocals, no lyrics, no spoken words.**
- **Seamless loop** (the end flows into the start), no fade-in or fade-out, 1:30 to 3:00 long.
- Original composition. Don't ask for "in the style of" any named game, film, composer or band.
- Export as MP3, 44.1 kHz, stereo.

Check the licence of each generator's output before shipping (free tiers often don't allow commercial
use), and log each file in `CREDITS.md`.

The world: a residential business-school campus near Chennai, an empty campus at the end of the Diwali
break. Warm and lonely by day, cold and wrong at night. 8-bit / chiptune touches fit the pixel art.

---

## Replacements / main loops

### `title_theme.mp3` (title screen)
> Lonely chiptune theme for a pixel-art horror game title screen. Slow 70 BPM, a soft square-wave melody
> over warm pad chords, a faint music-box countermelody, distant firework crackles mixed very low. Nostalgic,
> a little sad, quietly unsettling in the last bars. Instrumental, seamless loop.

### `day_campus_2.mp3` (daytime exploring, a second day track)
> Gentle lo-fi chiptune for exploring an almost empty college campus on a sunny holiday morning. 85 BPM,
> plucked square-wave arpeggios, soft triangle bass, light brushed drums, a touch of South Indian flavour
> (a veena-like pluck or a soft mridangam pattern, played on 8-bit sounds). Warm, calm, slightly too quiet.
> Instrumental, seamless loop.

### `dusk_campus.mp3` (9 PM to 11 PM, the light fading)
> Dusk ambience music: the last warm light over an empty campus. 60 BPM, a slow detuned synth pad, a single
> square-wave note that bends slightly flat, crickets starting up, very distant festival crackers. Starts
> warm and gradually feels colder. Instrumental, seamless loop.

### `night_ambience_2.mp3` (night, a second variation)
> Dark ambient drone for a horror game at night. No melody. Low sub-bass drone, wind through empty
> corridors, a tube light buzzing, occasional far-away metallic creaks and a faint heartbeat-like pulse
> every few seconds. Sparse, cold, lots of silence. Seamless loop.

### `chase_2.mp3` (being hunted)
> Tense chase music for a pixel horror game. 140 BPM, pounding low tom drums, a fast square-wave ostinato,
> dissonant string stabs, breathing-like noise sweeps, building pressure that never resolves. Short phrases
> that loop cleanly. Instrumental, seamless loop.

---

## Cutscenes

### `cut_home_diwali.mp3` (Arun's home, the last night of Diwali)
> Warm family festival music heard from another room: soft shehnai-like synth lead and tabla-style 8-bit
> percussion, firecrackers outside, a slightly melancholy chord underneath, like someone smiling at a
> dinner table while thinking about something else. 75 BPM. Instrumental, 1:30, seamless loop.

### `cut_bus_journey.mp3` (bus to Chennai at sunset)
> Road-trip chiptune at sunset: steady 90 BPM, rolling triangle bass like an engine, a wistful square-wave
> melody, wind noise. Hopeful on the surface, tired underneath. Instrumental, seamless loop.

### `cut_city_night.mp3` (Chennai bus stand and the cab at night)
> Night city ambience music: distant traffic, autos, horns, a muffled film song from a far-away shop
> (instrumental, no words), a slow pulsing synth bass, streetlights humming. 80 BPM. Seamless loop.

### `cut_legend.mp3` (Sneha tells the Karadi legend)
> Creepy storytelling score: a slow music box melody slightly out of tune, low cello drones, water drips,
> a flickering fluorescent hum, sudden silences. Builds from quiet unease to dread, ends on an unresolved
> low note. 1:30 to 2:30. Instrumental, no loop needed.

### `sting_karadi.mp3` (a short scare, 2 to 4 seconds)
> A short horror stinger: a muffled thump, a choked breath-like noise, a rising dissonant string screech
> that cuts off. Not too loud. 3 seconds.

---

## Characters

### `theme_sneha.mp3` (when Sneha is around)
> A fragile, beautiful but wrong theme: a slow piano or celesta melody with notes that sometimes don't
> resolve, soft tape wobble, a faint choir pad (no words), as if remembered rather than heard. 65 BPM.
> Instrumental, seamless loop.

### `theme_kaapi.mp3` (Professor Kaapi talks)
> Playful jazzy chiptune for a smug, philosophical campus cat. Walking bass on a triangle wave, brushed
> 8-bit drums, a lazy square-wave sax-like lead, a little swing. 100 BPM. Funny but a tiny bit uncanny.
> Instrumental, seamless loop.

### `mess_morning.mp3` (breakfast in the empty mess)
> Quiet morning in a big empty canteen: steel plates clinking, a pressure cooker whistle far away, a soft
> chiptune tune on top, slightly sleepy. 80 BPM. Instrumental, seamless loop.

---

## Ambience beds (no music, just sound)

### `amb_hostel_corridor.mp3`
> Ambience: a long empty hostel corridor at night. A ceiling fan ticking, a dripping tap, a door far away
> creaking shut, wind outside, tube light buzz. No music. Seamless loop.

### `amb_washroom.mp3`
> Ambience: an old tiled washroom at night. Water dripping into a bucket, pipes groaning, a flickering tube
> light buzz, faint echo. Unsettling but quiet. No music. Seamless loop.

### `amb_rain_campus.mp3`
> Ambience: steady monsoon rain on a campus at night, on tin roofs and leaves, distant thunder, water
> running in drains. No music. Seamless loop.

---

## Voiceover (later)

When we add AI voices, each line already has a speaker in `src/data/cutscenes.ts`. For each speaker:
- **Arun:** young man, early 20s, Indian English, tired and dry, a little guarded.
- **Sneha:** young woman, early 20s, Indian English, warm but slightly distant, as if remembering.
- **Amma:** woman in her 50s, Tamil-accented English, affectionate, worried.
- **Professor Kaapi:** a smug, theatrical older voice, like a visiting professor who loves his own jokes.
- **Guard / Driver / Cook:** older men, Tamil-accented English, short and matter-of-fact.
