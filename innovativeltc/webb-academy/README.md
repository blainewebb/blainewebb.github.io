# Webb Academy v2

A learning arcade for two kids. Each day has four short stops (about 5 to 8 minutes each, about 30 minutes in all), a separate Chess Club, medals, a streak of right answers, and a shop.

Open it: https://blainewebb.github.io/innovativeltc/webb-academy/

It installs as an app (`manifest.webmanifest`, `icons/`, `sw.js`). The pages and data are saved for when there is no internet; voice clips are not, so reading aloud needs a connection. When a file is added or removed, update `SHELL` and bump `CACHE` in `sw.js`.

## Sync between devices

`js/sync.js` keeps players the same on every device, with the family code and the database Runebreaker uses (rules: `../game/sync-rules.json`). Turn it on in the grown-up area. Players are encrypted with the code before they leave the device. The two games use different folders, so they never see each other's records.

- Two copies are **combined**, never chosen between. Counts (medals, arcade minutes, gems, preschool rounds) add up what each device earned and spent since they last agreed. Lists (pets, critters, requests) keep everything. Best scores take the higher. A game in progress (a town, a camp run) is taken whole from the device used last.
- **A new counter must be added to `ADD`** in `js/sync.js`, or play on two devices at once will keep only one side's count. New lists need an `id` or `at` on each item.
- Players are only swapped on the quest board, the player list and while the preschool page opens. The lab and the arcade just send what was earned.
- Drawings go one at a time, apart from the player. Rewards, arcade limits and unlock settings are shared. The PIN is not.
- Tests: `node tests/sync.test.mjs` (add `ROUNDS=150 SEED=7` for a longer random run) and `node tests/sync-play.test.mjs`.

The old week 1 (Alaska Expedition missions) is kept at `v1/`.

There is also a [preschool section](little/README.md) at `little/`, for a 4 to 5 year old. Add a player with the grade "Preschool (4 to 5)".

[Boom Lab](lab/) (button on the quest board) has ten narrated, animated science experiments: watch, see how it works, predict, run it, explain it. The first time through a lesson pays 3 medals. Words and quiz questions are in `lab/data/labs.json`, the animations in `lab/js/lab.js`, and the voice clips (Todd, ElevenLabs voice id `g14YnDYCsy3k7XLlcKlO`, model eleven_flash_v2_5) in `lab/audio/<lesson>-<line>.mp3`. If you change a spoken line, make its clip again. There is no built-in voice to fall back on: a lesson line with no clip is silent. Test: `python3 lab/scripts/test_lab.py . /tmp/shots` (add lesson ids to run only some).

[Arcade](arcade/) (button on the quest board) has Cocoa Camp Defense (multiplication and division tower defense), 20 Alaska critters to collect, Town Builder, Red Cell Express (7 trips through the body) and Planet Hopper (9 trips through space). See "Arcade" below.

## A day

| Stop | What happens |
|---|---|
| Math Arcade | Two quick games picked for the day's theme: Fact Sprint (beat the clock), Number Line Jump, Pizza Fractions, Function Machine, Build a Rectangle (area and perimeter). Questions are made fresh for the player's math grade, so a replay is new. |
| Word Lab | Spelling Bee (Josh says the word), Fix the Sentence (tap the wrong word, pick the fix), and a word sort. |
| Story Time | Emma reads a short story aloud and the words light up as she reads. Then 3 questions, read aloud. One asks the kid to tap the sentence that proves the answer. True stories are labeled and cite their source. Made-up stories are labeled too. |
| Draw It | A step-by-step drawing lesson on the touchscreen. Each step is read aloud, a dotted guide shows where to draw, and "Show me" animates it. Then coloring. Finished pictures go to My stuff. |

Days unlock in order (finish day 1 to open day 2). The grown-up area can unlock all days.

Themes in week 1: Wild Animals, Soccer, Wizard School, Build Lab, Alaska Expedition.

## Medals

- Each stop gives a gold (3), silver (2) or bronze (1) medal. Replaying only pays the difference if the kid does better.
- Finishing all four stops in a day: +3.
- Streak of right answers in a row: +1 at 5, +2 at 10, +3 at 20, then +3 every 10 after that. A wrong first try resets it.
- Chess Club: 2 medals for a puzzle solved with no hints, 1 with hints, 0 if "Show me" was used. Only the first solve pays.
- Meteor Math (a bonus game bought in the shop): 1 medal for a score of 10 or more, up to 3 a day.

Shop: pets (they hatch from an egg, get named, and grow at 15 and 40 medals earned), characters (change the player's face), bonuses (Meteor Math, rainbow and sparkle brushes, backgrounds) and real rewards.

**Real rewards** (like 15 minutes of extra screen time) take the medals right away and wait for a grown-up. In the grown-up area, Yes approves it and No gives the medals back. The grown-up area also edits the reward list and prices.

## Arcade

Cocoa Camp Defense and Town Builder run on arcade minutes. Red Cell Express and Planet Hopper are science lessons, so they are free.

| Earns | Minutes |
|---|---|
| A daily stop (again on another day) | 5 |
| A new Boom Lab lesson | 5 |
| A new Red Cell Express or Planet Hopper trip | 5, plus 5 gems and a medal for each star |
| 20 right answers in fact practice | 2 |
| A new chess puzzle | 1 |

Each player starts with 10 minutes. The most play in one day is 30 minutes for each player. The grown-up area changes that limit, gives or takes minutes, can make Town Builder free, and lists the math facts each player misses most. The amounts are `PAY`, `FACTS` and `WELCOME` in `js/bank.js`. Gems from the camp and the trips open critter crates, and a crate never repeats a critter.

Files: `arcade/js/arcade.js` (camp, critters, practice), `arcade/js/games.js` (runs the full-screen games in `arcade/games/`), `arcade/audio/body` and `arcade/audio/space` ("Read to me" clips).

Every "Read to me" line is a recording by Todd (ElevenLabs voice id `g14YnDYCsy3k7XLlcKlO`, model eleven_flash_v2_5). `arcade/tools/scripts.json` lists each clip name and its exact words. If you change a spoken line, change it there too and record it again: join lines with `<break time="1.8s" />`, make one take, and cut it with `arcade/tools/split.py` (it also checks the words with speech-to-text). The test fails if a line on screen and its recorded words differ.

Test: `python3 arcade/scripts/test_arcade.py . /tmp/shots` (add `arcade`, `body` or `space` to run one part).

## Grown-up area

Tap "Grown-ups" on the player screen. Set a 4-digit PIN the first time (do this before the kids find it). From there you can:

- approve or refuse reward requests
- edit real rewards
- set each player's grade for math, English and reading separately (grade 3 to 7)
- add or take away medals, reset or delete a player
- unlock all days
- copy a backup of all progress or restore one (progress lives in this browser on this device only)

Grade settings change: math question difficulty (grade 4 and below: times tables to 10x10, fractions with small denominators, one-step rules; grade 5 and up: bigger multiplication, decimals, mixed numbers, two-step rules, area and perimeter together), and spelling words (grade 4 and below get words 1 to 5 of the day, grade 5 and up get words 2 to 6).

## Where to edit

| What | File |
|---|---|
| Days, stories, questions, spelling words, drawing steps | `tools/content.py` builds `data/days.json` (run `python3 tools/content.py`) |
| Pets, characters, bonuses, prices, default real rewards | `data/shop.json` |
| Chess Club puzzles | `data/chess.json` (37 puzzles; each solution checked with python-chess) |
| Math game difficulty | `GEN` in `js/stops.js` |
| Voice scripts | `tools/scripts.json` (written by `content.py`) |

## Voices

All speech is pre-recorded with ElevenLabs (model eleven_v4) and saved as MP3 files in `audio/`. The site never calls ElevenLabs and holds no API key.

- Josh ("Teacher for Kids", voice id `nzFihrBIvB34imQBuxub`) hosts: instructions, praise, spelling words, drawing steps. `audio/josh/`
- Emma ("Bright Kids Educator", voice id `oClOrzqamOXmtcB8iqTj`) reads stories and questions. `audio/emma/`

If you change any text that is spoken, the matching clip has to be made again or it will say the old words. How the clips were made:

1. Josh lines for a batch are joined with `[long pause]` between them and generated as one take. `tools/split.py KEY take.mp3 --cut OUTDIR` finds the longest silences and cuts the take into one file per line, named by its id.
2. Each story is one take. `audio/emma/dN.story.json` holds the start time of the title and each sentence (from the ElevenLabs word timestamps). That is what lights up the words.
3. Clips were re-encoded to mono 64 kbps MP3.

Week 1 used about 13,000 ElevenLabs credits.

## Test

`python3 scripts/test_v2.py . /tmp/shots` (needs Playwright for Python and Chrome at `/usr/bin/google-chrome`). It checks every audio clip exists, then plays day 1 as two players (grade 4 and grade 5): all four stops, the streak, medals, unlocking, the shop, a pet, a character, Chess Club with and without hints, a real reward approved for one player and refunded for the other, the PIN, per-subject grades, Meteor Math, reload, separate saves, and phone width.
