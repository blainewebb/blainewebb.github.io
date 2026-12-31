# Webb Academy app

Dev preview: https://claude.ai/artifact/PuhKih2antxinSmSkbQyMP (artifact slug b984938a-5ae9-44d2-9599-b761e1a97d56)

## Where to change things
- A lesson: `data/missions/dayN.json` (one file per day). Format: `../spec/DATA-FORMATS.md`.
- Week title, intro, plan rows: `data/week.json`.
- A chess puzzle: `data/puzzles.json` (FEN + UCI solution moves).
- Look and screens: `index.html` (styles), `js/app.js` (screens, saving).
- Board: `js/board.js` and `js/chess.min.js`, reused from Knight School.
Keep ids stable once the boys start: saved progress is keyed by day number, step id and decision id.

## Saving
localStorage key `webbAcademy.v1`, one entry per nickname. Parent area (PIN) has grades per subject,
progress and answers, reset/delete, unlock all days, and a backup code.

## Tests
`scripts/test_week.py <app dir> <screenshot dir>` (Playwright + Chrome) plays all 5 days from the lesson files for one explorer, 2 days for a second at grade 3 (one at home), checks every answer, grade variants,
markup rendering, and that progress survives a reload and stays separate.
