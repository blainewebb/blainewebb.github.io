# Webb Academy: preschool section

Six short games with monster trucks and superheroes, for a 4 to 5 year old on a tablet, phone or touchscreen desktop. A voice says everything, so a kid can play without reading.

Open it from Webb Academy: add a player and choose "Preschool (4 to 5)". It starts past letter names and counting, which Monster Truck Smash (`/monster-truck/`) already covers.

## The games

| Game | Skill | Levels |
|---|---|---|
| Sound Smash | Letter sounds, then first and last sounds in words | 6 |
| Tire Loader | Counting out, making a number, taking away, comparing, ten and some more, hidden addition | 7 |
| Ramp Builder | Fitting and turning shapes | 5 |
| Word Rescue | Hearing a slow word, blending three sounds into a word, building and reading words | 6 |
| Power Writer | Tracing capitals, a name, lowercase and numbers with the right strokes | 7 |
| Hero Helper | Feelings, what would help, putting things in order | 4 |

The exact levels are the `levels` lists in `js/games.js`.

- The green button plays the day's 4 rounds: one reading, one math and two others. Any game can also be picked freely.
- A game moves up after 4 right in a row on the first try, or 5 of the last 6. It steps down when 3 of the last 4 are missed. Sound Smash levels 1 to 4 also wait until every letter in the group was right the last time.
- The third question of a round looks back one level.
- Each finished round earns a bolt. Bolts open trucks and heroes in the garage.

## Silent mode

The speaker button on the home screen turns off the voice and all sounds for that player. Games that work by sight stay open: Tire Loader, Ramp Builder, Power Writer and Hero Helper (as the picture-order game). Sound Smash and Word Rescue are grayed out, except for Word Rescue's last level, where the kid reads alone. The day's missions swap in the open games. A hand button shows what to do in place of the voice. In the code, each game's `quiet` value says how it behaves.

## Grown-ups

Press and hold the lock for 1.5 seconds. It shows each game's level (you can change it), which letter sounds are known, and three recordings of every letter sound to choose from. If a PIN is set in the main app, it is asked for here. Progress is saved in the browser on that device only.

## Where to edit

| What | File |
|---|---|
| Words, pictures, stories, choices, everything spoken | `tools/content.py`, then run `python3 tools/content.py` |
| Game rules and levels | `js/games.js` |
| Trucks, heroes, unlock prices, letter strokes | `js/art.js` |
| When a game moves up or down | `L.record` in `js/core.js` |

The site's service worker keeps old files. After any change, raise `VERSION` in `js/core.js` and every `?v=` in `index.html`.

## Voice

Emma (ElevenLabs voice `oClOrzqamOXmtcB8iqTj`, model eleven_v4), recorded ahead of time. The site never calls ElevenLabs and holds no key. If spoken text changes, that clip has to be recorded again.

Lines were recorded in the batches listed in `tools/batches.json`, joined with `[long pause]`. `tools/cut_lines.py` cuts them into clips. `tools/cut_sounds.py` cuts the letter sounds and trims the extra "uh" from sounds like b and t. `s_x.mp3`, `s_x_2.mp3` and `s_x_3.mp3` are the three recordings of a letter sound. `v_WORD.mp3` is each three-letter word said slowly ("caaat"), stretched from `w_WORD.mp3` by `tools/make_slow.py`, which also writes when each sound starts to `data/slow.json`. K uses the C recordings, S has two different recordings (3 is a copy of 2), and recordings 1 and 2 of I were swapped by hand.

The words were checked with a speech recognizer (Whisper small.en), which hears every word right at both speeds. The single letter sounds (`s_`) are too short for that, so they were only measured, not checked by ear. The `hen` and `hut` clips (`w_` and `v_`) are no longer used.

## Test

`python3 scripts/test_little.py ../.. /tmp/shots` (needs Playwright for Python and Chrome at `/usr/bin/google-chrome`). It plays every level of every game with a mistake along the way at tablet, phone, sideways phone and desktop size, then silent mode, a full day, the garage, the grown-up page and the PIN. Add part names to run less, such as `static` or `games:phone:trace`.
