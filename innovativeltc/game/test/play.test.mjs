/* Runebreaker browser smoke test: actually plays the game in Chromium.
   Run: node test/play.test.mjs  (expects a static server on PORT, default 8124) */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { worldTurn } from './worldbot.mjs';

// Playwright lives in the global npm root here, which ESM resolution ignores.
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  const globalRoot = execSync('npm root -g').toString().trim();
  ({ chromium } = require(`${globalRoot}/playwright`));
}

const PORT = process.env.PORT || 8124;
const URL = `http://127.0.0.1:${PORT}/index.html`;
let passed = 0, failed = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`  ok  ${name}`); }
  else { failed++; console.error(`  FAIL ${name} ${extra}`); }
};

const OPS = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b, '^': (a, b) => Math.pow(a, b) };

/* The game's own rule: a strike must make a whole number of at least one.
   Negative tiles and the power rune both fall out of this, so the bot checks
   the result rather than keeping a list of per-operator special cases. */
function legalPlay(a, op, b) {
  if (op === '^') {
    if (b < 2 || b > 3) return false;
    const r = Math.pow(a, b);
    return Number.isInteger(r) && r >= 1 && r <= 4000;
  }
  if (op === '/' && (b === 0 || a % b !== 0)) return false;
  const r = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
  return Number.isInteger(r) && r >= 1;
}


async function typeNumber(page, n, submitSel) {
  for (const ch of String(n)) await page.click(`.key[data-k="${ch}"]`);
  await page.click(submitSel);
}

/** Read the three expression slots and work out the right answer. */
async function readExpression(page) {
  const slots = await page.$$eval('.expr .slot', els => els.map(e => e.textContent.trim()));
  const [a, op, b] = slots;
  return { a: Number(a), op, b: Number(b), answer: OPS[op](Number(a), Number(b)) };
}

/** Pick the first legal tile/rune/tile combination, skipping jammed tiles. */
async function buildLegalExpression(page) {
  const runes = await page.$$eval('.rune', els => els.map(e => e.dataset.op));
  const tiles = await page.$$eval('.tile', els => els.map((e, i) => ({
    i, v: Number(e.textContent.trim()), locked: e.classList.contains('locked'),
  })));
  const live = tiles.filter(t => !t.locked && Number.isFinite(t.v));
  for (const t1 of live) {
    for (const op of runes) {
      for (const t2 of live) {
        if (t1.i === t2.i) continue;
        if (!legalPlay(t1.v, op, t2.v)) continue;
        await page.click(`.tile[data-i="${t1.i}"]`, { timeout: 3000 });
        await page.click(`.rune[data-op="${op}"]`, { timeout: 3000 });
        await page.click(`.tile[data-i="${t2.i}"]`, { timeout: 3000 });
        return true;
      }
    }
  }
  return false;
}

/* Turns alternate, so a built turn is usually followed by a drill. Answer it
   correctly and carry on, unless the caller wants to test the miss path. */
async function clearDrill(page, { correct = true } = {}) {
  if (!(await page.$('.drill-problem'))) return false;
  // A drill is either three number boxes or a written question. The bot can
  // only do the arithmetic one, so it guesses at the rest.
  const parts = await page.$$eval('.drill-problem .dp', els => els.map(e => e.textContent.trim()));
  if (parts.length < 3) {
    await typeNumber(page, 7, '#answer');
    await page.waitForTimeout(120);
    return true;
  }
  const answer = OPS[parts[1]](Number(parts[0]), Number(parts[2]));
  await typeNumber(page, correct ? answer : answer + 1, '#answer');
  await page.waitForTimeout(120);
  return true;
}

/** Get past treasure: a sparkle in the grass opens a find, and epic or better
    is a locked chest that asks a sum. True if there was something to pass. */
async function passTreasure(page) {
  if (await page.$('.found-screen')) { await page.click('#cont'); return true; }
  if (await page.$('.find-chest')) {
    const q = (await page.$eval('.prompt', e => e.textContent)).trim().match(/^(-?\d+) (\S) (-?\d+) = \?$/);
    await typeNumber(page, q && OPS[q[2]] ? OPS[q[2]](+q[1], +q[3]) : 7, '#go');
    return true;
  }
  return false;
}

/** Play on until a build turn with tiles is on screen. The fight is random,
    so a hit can end it early, or a guessed question can end the run; neither
    is what the check that follows is about. */
async function toHand(page) {
  for (let step = 0; step < 60; step++) {
    await page.waitForSelector('#app:not([data-busy])', { timeout: 5000 });
    if (await page.$('.win-scene:not(.done)')) await page.click('.win-scene');
    if (await page.$('.hand')) return true;
    if (await page.$('.drill-problem')) { await clearDrill(page); continue; }
    if (await passTreasure(page)) continue;
    if (await page.$('#cont')) { await page.click('#cont'); continue; }
    if (await page.$('#next')) { await page.click('#next'); continue; }
    if (await page.$('#wear')) { await page.click('#wear'); continue; }
    if (await page.$('#evoOk, #chooseEvolve')) { await page.click('#evoOk, #chooseEvolve'); continue; }
    if (await page.$('.choice')) { await page.click('.choice'); continue; }
    if (await page.$('#go')) { await typeNumber(page, 7, '#go'); continue; }
    if (await page.$('#leave')) { await page.click('#leave'); continue; }
    if (await page.$('#again')) { await page.click('#again'); continue; }
    if (await page.$('#world')) { if ((await worldTurn(page)) === 'stuck') return false; continue; }
    return false;
  }
  return false;
}

/** Reshuffle if there is one left. A stuck hand with none left ends the walk. */
async function tryReshuffle(page) {
  const btn = await page.$('#reshuffle:not([disabled])');
  if (btn) { await btn.click(); return true; }
  return false;
}

const b = await chromium.launch();
// Reduced motion skips the hit animations, so most of this test can check
// state straight after each move. The animations get their own page below.
const page = await b.newPage({ viewport: { width: 420, height: 880 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

try {
  await page.goto(URL, { waitUntil: 'networkidle' });

  /* ---- profile creation, with a school year ---- */
  ok('the picker asks for a school year, 1st through 8th', (await page.$$('.grade')).length === 8);
  ok('8th grade is offered', !!(await page.$('.grade[data-grade="8"]')));
  // A readable build stamp, so "is this the new version?" stops being guesswork.
  const stamp = await page.$eval('.version', e => e.textContent).catch(() => '');
  ok('the picker shows which build is loaded', /^v\d{4}-\d{2}-\d{2}\.\d+$/.test(stamp), stamp);
  await page.fill('#newName', 'Tester');
  await page.click('.grade[data-grade="4"]');
  await page.click('#createProfile');
  await page.waitForSelector('#startRun');
  ok('creates a hero and lands on the hub', await page.isVisible('#startRun'));
  const hubText = await page.$eval('.panel', e => e.textContent);
  ok('a 4th grader starts above level 1', /Challenge level [4-6]/.test(hubText), hubText.slice(0, 200));
  const runeChips = await page.$$eval('.rune-chip.on', els => els.length);
  ok('a 4th grader starts with all four operators', runeChips === 4, `${runeChips} runes`);

  /* ---- start a run, reach a battle ---- */
  await page.click('#startRun');
  await page.waitForSelector('#world');
  ok('a run starts in a walkable world', !!(await page.$('#hero')) && (await page.$$('#world .wt')).length === 11 * 13);
  ok('the area has tall grass and a way on',
     !!(await page.$('#world [data-k="tall"]')) && !!(await page.$('#world [data-o="gate"], #world [data-o="boss"]')));
  const heroAt = () => page.$eval('#hero', e => `${e.dataset.x},${e.dataset.y}`);
  const startPos = await heroAt();
  await page.keyboard.press('ArrowUp');
  ok('the arrow keys walk the hero', (await heroAt()) !== startPos, `${startPos} -> ${await heroAt()}`);
  const beforePad = await heroAt();
  await page.click('.dk.down');
  await page.waitForTimeout(80);
  ok('the on-screen arrow pad walks the hero too', (await heroAt()) !== beforePad);
  // The gate stays shut until a fight here is won.
  for (let i = 0; i < 6 && !(await page.$('#wdialog:not([hidden])')); i++) await worldTurn(page, { want: 'gate' });
  const sealed = await page.$eval('#wdialog', e => e.textContent).catch(() => '');
  ok('the gate is sealed until a fight is won', /sealed/i.test(sealed), sealed.slice(0, 120));
  while (await page.$('#wdialog:not([hidden])')) await worldTurn(page);

  // Into the tall grass until something jumps out.
  let foundBattle = false;
  for (let attempt = 0; attempt < 40 && !foundBattle; attempt++) {
    if (await page.$('.hand')) { foundBattle = true; break; }
    if (await passTreasure(page)) continue;
    if (await page.$('#next')) { await page.click('#next'); continue; }
    await worldTurn(page, { skip: ['trainer', 'healer'] });
  }
  ok('the tall grass leads to a wild monster', foundBattle && /A wild .+ appeared/.test(await page.$eval('.log', e => e.textContent).catch(() => '')));
  ok('reaches a battle with a hand of tiles', foundBattle);

  /* ---- a correct strike deals damage ---- */
  const hpBefore = await page.$eval('#foeHp b', e => Number(e.textContent.split('/')[0].trim()));
  ok('enemy shows a readable ward or armor line', (await page.$$('.enemy-tags .tag, .intent')).length > 0);

  let built = await buildLegalExpression(page);
  ok('can select tile, rune, tile', built);
  const expr = await readExpression(page);
  ok('expression is fully populated', Number.isFinite(expr.answer), JSON.stringify(expr));
  await typeNumber(page, expr.answer, '#strike');
  await page.waitForTimeout(120);
  const log = await page.$eval('.log', e => e.textContent);
  const hpAfter = await page.$eval('#foeHp b', e => Number(e.textContent.split('/')[0].trim()));
  ok('a correct answer damages the enemy', hpAfter < hpBefore, `${hpBefore} -> ${hpAfter}`);
  ok('the log reports the strike', /damage|shield|EXACT/i.test(log), log);
  ok('combo went up', (await page.$eval('.combo', e => e.textContent)).includes('1'));

  /* ---- the drill turn ---- */
  ok('a drill turn follows the built turn', !!(await page.$('.drill-problem')));
  if (await page.$('.drill-problem')) {
    ok('the drill shows a clock', !!(await page.$('#timerbar')));
    ok('the drill says what it is parrying', /INCOMING/.test(await page.$eval('.incoming', e => e.textContent)));
    const hpBeforeParry = await page.$eval('#foeHp b', e => Number(e.textContent.split('/')[0].trim()));
    await clearDrill(page);
    const afterParry = await page.$eval('#foeHp b', e => Number(e.textContent.split('/')[0].trim())).catch(() => 0);
    ok('a correct parry counters for damage', afterParry < hpBeforeParry, `${hpBeforeParry} -> ${afterParry}`);
    const parryLog = await page.$eval('.log', e => e.textContent).catch(() => '');
    // The counter can finish the enemy off, in which case the win scene is up
    // and there is no log to read.
    const wonOnParry = !!(await page.$('.win-scene'));
    ok('the log says it was parried', wonOnParry || /PARRIED/.test(parryLog), parryLog);
  }

  /* ---- a wrong answer teaches, does not just punish ---- */
  await toHand(page);
  built = await buildLegalExpression(page);
  const expr2 = await readExpression(page);
  await typeNumber(page, expr2.answer + 1, '#strike');
  await page.waitForTimeout(120);
  if (await page.$('.log')) {
    const log2 = await page.$eval('.log', e => e.textContent);
    ok('a wrong answer shows the correct one', log2.includes(String(expr2.answer)), log2);
  } else {
    ok('a wrong answer shows the correct one', false, 'battle screen gone');
  }

  /* ---- keyboard input works too ---- */
  await toHand(page);
  if (await page.$('.hand')) {
    await buildLegalExpression(page);
    const expr3 = await readExpression(page);
    for (const ch of String(expr3.answer)) await page.keyboard.press(ch);
    const typedText = await page.$eval('.answer', e => e.textContent.trim());
    ok('physical keyboard fills the answer', typedText === String(expr3.answer), typedText);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
  }

  /* ---- earning a hero ---- */
  await page.goto(URL, { waitUntil: 'networkidle' });
  // A hero four floors from their first unlock, so one more beaten floor does it.
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('runebreaker.v1'));
    data.profiles[0].records.floorsBeaten = 4;
    data.activeId = data.profiles[0].id;
    localStorage.setItem('runebreaker.v1', JSON.stringify(data));
  });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#startRun');
  const nextHeroLine = await page.$eval('.hero-row', e => e.textContent);
  ok('the hub says how close the next hero is', /next hero in 1 floor\b/i.test(nextHeroLine), nextHeroLine);

  /* ---- team and Monster Book ---- */
  await page.click('#looksBtn');
  await page.waitForSelector('.team-slots');
  const heroCards = await page.$$eval('.looks', els => {
    const h = els[0];
    return { all: h.querySelectorAll('.look').length, locked: h.querySelectorAll('.look.locked').length };
  });
  ok('the book lists all twenty heroes', heroCards.all === 20, JSON.stringify(heroCards));
  ok('twelve heroes are still locked', heroCards.locked === 12, JSON.stringify(heroCards));
  ok('a locked hero says what it costs', /floors/.test(await page.$eval('.look.locked small', e => e.textContent)));
  const bookText = await page.$eval('.panel', e => e.textContent);
  // Earlier fights in this test may already have caught something.
  ok('the book counts monsters caught', /Caught \d+ of \d+/.test(bookText), bookText.slice(0, 200));
  ok('uncaught monsters show their type but not their face', (await page.$$('.look.locked .lt')).length > 20);
  ok('seasonal monsters say when they appear', /October only/.test(bookText));
  // A catch earlier in the test may already have joined the team, so make room first.
  while ((await page.$$('.slot-card:not(.empty)')).length > 1) {
    await page.click('.slot-card:not(.lead) .slot-x');
    await page.waitForTimeout(50);
  }
  const secondLook = await page.$$eval('[data-pick]', els => els.find(e => !e.classList.contains('on'))?.dataset.pick);
  await page.click(`[data-pick="${secondLook}"]`);
  await page.waitForSelector('.slot-card:not(.empty):nth-child(2)');
  ok('picking an earned hero adds it to the team', (await page.$$('.slot-card:not(.empty)')).length === 2);
  await page.click(`[data-lead="${secondLook}"]`);
  await page.waitForTimeout(100);
  ok('a team member can be made lead', (await page.$eval('.slot-card.lead [data-lead]', e => e.dataset.lead)) === secondLook);
  await page.click('#done');
  await page.waitForSelector('#startRun');
  ok('the hub shows the new lead', (await page.$eval('#looksBtn', e => e.textContent.trim())).length > 0);

  await page.click('#trophyBtn');
  await page.waitForSelector('.trophy-grid');
  ok('the trophy case lists every trophy, locked ones included', (await page.$$('.trophy')).length >= 20);
  await page.click('#done');
  await page.waitForSelector('#startRun');

  // Beat one floor and the unlock should fire.
  await page.click('#startRun');
  let earnedScreen = false;
  for (let step = 0; step < 90 && !earnedScreen; step++) {
    if (await page.$('#wear')) { earnedScreen = true; break; }
    if (await page.$('.drill-problem')) { await clearDrill(page); continue; }
    if (await page.$('.hand')) {
      if (!(await buildLegalExpression(page))) { if (await tryReshuffle(page)) continue; break; }
      const ex = await readExpression(page);
      if (!Number.isFinite(ex.answer)) { await page.click('#clearSel'); continue; }
      await typeNumber(page, ex.answer, '#strike');
      continue;
    }
    if (await page.$('#evoOk, #chooseEvolve')) { await page.click('#evoOk, #chooseEvolve'); continue; }
    if (await page.$('#cont')) { await page.click('#cont'); continue; }
    if (await page.$('#next')) { await page.click('#next'); continue; }
    if (await page.$('.choice')) { await page.click('.choice'); continue; }
    if (await page.$('#go')) { await typeNumber(page, 7, '#go'); continue; }
    if (await page.$('#leave')) { await page.click('#leave'); continue; }
    if (await page.$('#again')) { await page.click('#again'); continue; }
    if (await page.$('#world')) { if ((await worldTurn(page)) === 'stuck') break; continue; }
    break;
  }
  ok('beating a floor earns the next hero', earnedScreen);
  if (earnedScreen) {
    const panel = await page.$eval('.panel', e => e.textContent);
    ok('the earning screen names the hero and the floors', /is yours, for beating 5 floors/.test(panel), panel.slice(0, 160));
    await page.click('#wear');
    await page.waitForSelector('#world, .drill-problem, .hand');
    ok('wearing it carries on with the run', true);
  }

  /* ---- an 8th grader is served middle school work, typed as such ---- */
  await page.goto(URL, { waitUntil: 'networkidle' });
  if (await page.$('#switchBtn')) await page.click('#switchBtn');
  await page.waitForSelector('#newName');
  await page.fill('#newName', 'Middle');
  await page.click('.grade[data-grade="8"]');
  await page.click('#createProfile');
  await page.waitForSelector('#startRun');
  const eighthHub = await page.$eval('.panel', e => e.textContent);
  ok('an 8th grader starts well above level 1', /Challenge level [7-9]/.test(eighthHub), eighthHub.slice(0, 200));
  await page.click('#startRun');

  let askedSeen = null;
  for (let step = 0; step < 140 && !askedSeen; step++) {
    const asked = await page.$('.asked');
    if (asked) { askedSeen = await asked.textContent(); break; }
    if (await page.$('.drill-problem')) { await clearDrill(page); continue; }
    if (await page.$('.hand')) {
      if (!(await buildLegalExpression(page))) { if (await tryReshuffle(page)) continue; break; }
      const ex = await readExpression(page);
      if (!Number.isFinite(ex.answer)) { await page.click('#clearSel'); continue; }
      await typeNumber(page, ex.answer, '#strike');
      continue;
    }
    if (await page.$('#cont')) { await page.click('#cont'); continue; }
    if (await page.$('#next')) { await page.click('#next'); continue; }
    if (await page.$('.choice')) { await page.click('.choice'); continue; }
    if (await page.$('#go')) { await typeNumber(page, 7, '#go'); continue; }
    if (await page.$('#leave')) { await page.click('#leave'); continue; }
    if (await page.$('#again')) { await page.click('#again'); continue; }
    if (await page.$('#wear')) { await page.click('#wear'); continue; }
    if (await page.$('#evoOk, #chooseEvolve')) { await page.click('#evoOk, #chooseEvolve'); continue; }
    if (await page.$('#world')) { if ((await worldTurn(page)) === 'stuck') break; continue; }
    break;
  }
  ok('a written middle-school question comes up', !!askedSeen, String(askedSeen).slice(0, 120));
  if (askedSeen) {
    ok('the question reads as real maths, not a template leak',
       !/undefined|NaN|\[object/.test(askedSeen), askedSeen);
    // Fractions, decimals and negatives need keys the old pad did not have.
    const symbols = await page.$$eval('.key.sym', els => els.map(e => e.dataset.k).sort());
    ok('the keypad gains slash, point and minus', symbols.join('') === '-./', symbols.join(''));
    await page.click('.key[data-k="3"]');
    await page.click('.key[data-k="/"]');
    await page.click('.key[data-k="4"]');
    ok('a fraction can be typed', (await page.$eval('.answer', e => e.textContent.trim())) === '3/4');
    await page.click('.key[data-k="back"]');
    await page.click('.key[data-k="back"]');
    await page.click('.key[data-k="back"]');
    await page.click('.key[data-k="-"]');
    await page.click('.key[data-k="5"]');
    ok('a negative can be typed', (await page.$eval('.answer', e => e.textContent.trim())) === '-5');
    await page.click('#answer');
    await page.waitForTimeout(150);
    ok('a written answer resolves the turn', !!(await page.$('.hand, .drill-problem, #cont, #again')));
  }

  /* ---- the boss duel on floor 3 ---- */
  // Walk to the first boss floor. This is the 8th grade hero, whose written
  // questions the bot can only guess at, so fights run long: give it room.
  let sawDuel = false;
  for (let step = 0; step < 400 && !sawDuel; step++) {
    if (await page.$('.duel-banner')) { sawDuel = true; break; }
    if (await page.$('.drill-problem')) { await clearDrill(page); continue; }
    if (await page.$('.hand')) {
      if (!(await buildLegalExpression(page))) { if (await tryReshuffle(page)) continue; break; }
      const ex = await readExpression(page);
      if (!Number.isFinite(ex.answer)) { await page.click('#clearSel'); continue; }
      await typeNumber(page, ex.answer, '#strike');
      continue;
    }
    if (await page.$('#cont')) { await page.click('#cont'); continue; }
    if (await page.$('#next')) { await page.click('#next'); continue; }
    if (await page.$('.choice')) { await page.click('.choice'); continue; }
    if (await page.$('#go')) { await typeNumber(page, 7, '#go'); continue; }
    if (await page.$('#leave')) { await page.click('#leave'); continue; }
    // The bot guesses at written questions, so now and then it dies before
    // floor 3. That says nothing about duels, so it just starts again.
    if (await page.$('#again')) { await page.click('#again'); continue; }
    if (await page.$('#wear')) { await page.click('#wear'); continue; }
    if (await page.$('#evoOk, #chooseEvolve')) { await page.click('#evoOk, #chooseEvolve'); continue; }
    if (await page.$('#world')) { if ((await worldTurn(page)) === 'stuck') break; continue; }
    break;
  }
  ok('a boss duel appears within the first few floors', sawDuel);
  if (sawDuel) {
    ok('the duel has an overall clock', !!(await page.$('#fighttimer')));
    ok('the duel clock counts seconds', /Duel clock \d+s/.test(await page.$eval('#fighttimer b', e => e.textContent)));
    ok('the duel is all asked questions, no tiles', !(await page.$('.hand')));
    ok('the duel still shows a per-question clock', !!(await page.$('#timerbar')));
    await clearDrill(page);
    ok('answering in a duel keeps you in the duel or ends it', !!(await page.$('.drill-problem, #cont, #again')));
  }

  /* ---- a second hero, kept entirely separate ---- */
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#switchBtn');
  ok('the hub says you can add a hero, not just switch', /add/i.test(await page.$eval('#switchBtn', e => e.textContent)));
  await page.click('#switchBtn');
  await page.waitForSelector('#createProfile');
  ok('the picker offers to add another hero', /Add another hero/i.test(await page.$eval('.newprof', e => e.textContent)));
  await page.fill('#newName', 'Second');
  await page.click('#createProfile');
  await page.waitForSelector('#startRun');
  ok('the new hero starts fresh, not on the first one\'s progress',
     /Deepest floor 0/.test(await page.$eval('.hero-row', e => e.textContent)),
     await page.$eval('.hero-row', e => e.textContent));

  await page.click('#switchBtn');
  await page.waitForSelector('.profile-card');
  const heroNames = await page.$$eval('.profile-card .pn', els => els.map(e => e.textContent.trim()));
  ok('both heroes are listed', heroNames.includes('Tester') && heroNames.includes('Second'), heroNames.join(','));
  await page.click('.profile-card');

  /* ---- grown-up report card ---- */
  await page.evaluate(() => localStorage.getItem('runebreaker.v1'));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#parentBtn');
  await page.click('#parentBtn');
  await typeNumber(page, 390, '#go');           // wrong on purpose
  ok('report card stays shut behind a wrong code', !(await page.$('.report-card')));
  await typeNumber(page, 391, '#go');
  await page.waitForSelector('.report-card');
  const cards = await page.$$('.report-card');
  const heroCount = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('runebreaker.v1')).profiles.length);
  ok('the report card has a section per hero', cards.length === heroCount, `${cards.length} cards, ${heroCount} heroes`);
  const perCard = await page.$$eval('.report-card', els => els.map(e => e.querySelectorAll('.skill-row').length));
  ok('report card lists every skill for each hero', perCard.every(n => n >= 11), perCard.join(','));
  // Read the actual count: /0 problems/ also matches "40 problems".
  const counts = await page.$$eval('.report-card', els => els.map(e => {
    const m = e.textContent.match(/(\d+) problems/);
    return m ? Number(m[1]) : -1;
  }));
  ok('the heroes have independent records',
     counts.some(n => n === 0) && counts.some(n => n > 0),
     JSON.stringify(counts));
  const reportText = await page.$eval('.report-card', e => e.textContent);
  ok('report card shows attempts, not just zeros', /% right/.test(reportText), reportText.slice(0, 200));

  /* ---- progress survived a reload ---- */
  ok('progress persisted across the reload', /Tester/.test(reportText));

  /* ---- backup and restore, the way a parent would do it ---- */
  ok('two heroes unlock a whole-device backup', !!(await page.$('#exportAll')));
  await page.click('[data-export]');
  await page.waitForSelector('#payload');
  const backup = await page.$eval('#payload', e => e.value);
  ok('the backup contains the hero and their facts', /Tester/.test(backup) && /"facts"/.test(backup), backup.slice(0, 120));

  await page.click('#back');
  await page.waitForSelector('.report-card');
  // Wipe the device, then bring the hero back from the text.
  while (await page.$('[data-reset]')) {
    await page.click('details.danger summary');
    await page.click('[data-reset]');
    await page.waitForTimeout(100);
  }
  ok('the heroes are gone after a reset', !(await page.$('[data-export]')));

  await page.click('#importBtn');
  await page.waitForSelector('#paste');
  await page.fill('#paste', backup);
  await page.click('#go');
  await page.waitForSelector('#done, #err');
  ok('importing a clean backup needs no further questions', !!(await page.$('#done')));
  await page.click('#done');
  await page.waitForSelector('.report-card');
  const restored = await page.$eval('.report-card', e => e.textContent);
  ok('the hero came back with their record intact', /Tester/.test(restored) && /% right/.test(restored), restored.slice(0, 160));

  /* ---- importing the same hero twice must not silently overwrite ---- */
  await page.click('#importBtn');
  await page.fill('#paste', backup);
  await page.click('#go');
  await page.waitForSelector('#replace, #done');
  ok('a clash asks before overwriting', !!(await page.$('#replace')));
  await page.click('#copy');
  await page.waitForSelector('#done');
  await page.click('#done');
  await page.waitForSelector('.report-card');
  ok('keeping both leaves two heroes', (await page.$$('[data-export]')).length === 2);

  /* ---- a junk paste fails politely instead of breaking ---- */
  await page.click('#importBtn');
  await page.fill('#paste', 'this is not a backup');
  await page.click('#go');
  await page.waitForSelector('#err:not([hidden])');
  const errText = await page.$eval('#err', e => e.textContent);
  ok('junk input explains itself', /Runebreaker backup/.test(errText), errText);
  await page.click('#back');

  /* ---- a hero saved by an older build survives an update ---- */
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.setItem('runebreaker.v1', JSON.stringify({
    // Shaped like a save written before grades, drill prefs, wins or endless
    // existed. This is what an update must never cost anyone.
    profiles: [{
      id: 'old1', name: 'Hudson', avatar: '\u{1F409}', created: 1700000000000,
      mastery: {
        skills: { add_small: { attempts: 40, correct: 38, ema: 0.95, totalMs: 64000 } },
        facts: { '7+8': { attempts: 9, correct: 7, ema: 0.8, totalMs: 18000 } },
      },
      records: { deepest: 8, runs: 3, bossesFelled: 1 },
      days: [{ date: '2026-09-20', ms: 600000, correct: 30, wrong: 5 }],
    }],
    activeId: 'old1',
    settings: { sound: true },
  })));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#startRun');
  const oldHero = await page.$eval('.hero-row', e => e.textContent);
  ok('an older save still loads straight into its hub', /Hudson/.test(oldHero), oldHero);
  ok('an older save keeps its deepest floor', /\b8\b/.test(oldHero), oldHero);
  await page.click('#startRun');
  await page.waitForSelector('#world');
  ok('an older save is playable, not just visible', !!(await page.$('#hero')));

  /* ---- deleting a hero from the picker ---- */
  await page.goto(URL, { waitUntil: 'networkidle' });
  // A save with an active hero boots into the hub, so step out to the picker.
  if (await page.$('#switchBtn')) await page.click('#switchBtn');
  await page.waitForSelector('#newName');
  await page.fill('#newName', 'Doomed');
  await page.click('.grade[data-grade="2"]');
  await page.click('#createProfile');
  await page.waitForSelector('#switchBtn');
  await page.click('#switchBtn');
  await page.waitForSelector('#manageBtn');
  ok('the picker offers to manage heroes', true);
  ok('no delete buttons until you ask for them', !(await page.$('[data-del]')));
  await page.click('#manageBtn');
  await page.waitForSelector('[data-del]');
  // Target Doomed specifically: clicking the first delete button would remove
  // whichever hero happens to be top of the list.
  const doomedId = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.profile-row')]
      .find(r => r.querySelector('.pn')?.textContent.trim() === 'Doomed');
    return row?.querySelector('[data-del]')?.dataset.del || null;
  });
  ok('each hero has its own delete button', !!doomedId);
  await page.click(`[data-del="${doomedId}"]`);
  await page.waitForSelector('#confirm');
  const warn = await page.$eval('.panel', e => e.textContent);
  ok('deleting says what will be lost', /answered problems/.test(warn), warn.slice(0, 160));
  ok('deleting offers a backup first', !!(await page.$('#backup')));
  await page.click('#cancel');
  await page.waitForSelector('.profile-card');
  ok('cancelling keeps the hero', (await page.$$('.profile-card')).length >= 1);
  // Cancelling leaves manage mode on, so only re-enter it if it turned off.
  if (!(await page.$('[data-del]'))) await page.click('#manageBtn');
  await page.waitForSelector(`[data-del="${doomedId}"]`);
  await page.click(`[data-del="${doomedId}"]`);
  await page.waitForSelector('#confirm');
  await page.click('#confirm');
  await page.waitForTimeout(150);
  const left = await page.$$eval('.profile-card .pn', els => els.map(e => e.textContent.trim()));
  ok('confirming removes that hero and no other',
     !left.includes('Doomed') && left.length >= 1, left.join(','));

  /* ---- the battlefield and its animations ---- */
  const fxPage = await b.newPage({ viewport: { width: 390, height: 844 } });
  fxPage.on('pageerror', e => errors.push(e.message));
  await fxPage.goto(URL, { waitUntil: 'networkidle' });
  // Its own 4th grader, so the bot can answer every drill: whichever hero
  // happens to be listed first might be one whose questions it can only guess.
  await fxPage.waitForSelector('.profile-card, #newName');
  if (await fxPage.$('#switchBtn')) await fxPage.click('#switchBtn');
  await fxPage.waitForSelector('#newName');
  await fxPage.fill('#newName', 'Mover');
  await fxPage.click('.grade[data-grade="4"]');
  await fxPage.click('#createProfile');
  await fxPage.waitForSelector('#startRun');
  // A team of three, so switching can be tested in the fight.
  await fxPage.click('#looksBtn');
  await fxPage.waitForSelector('.team-slots');
  for (const id of ['elf', 'fox']) {
    if (!(await fxPage.$(`[data-pick="${id}"].on`))) await fxPage.click(`[data-pick="${id}"]`);
  }
  ok('a team can hold three', (await fxPage.$$('.slot-card:not(.empty)')).length === 3);
  await fxPage.click('#done');
  await fxPage.waitForSelector('#startRun');
  await fxPage.click('#startRun');
  await fxPage.waitForSelector('#world');
  for (let i = 0; i < 40 && !(await fxPage.$('.hand')); i++) await worldTurn(fxPage, { skip: ['trainer', 'healer'] });
  ok('the battle shows both fighters on a field',
     !!(await fxPage.$('.field #heroSprite')) && !!(await fxPage.$('.field #foeSprite')));
  ok('both fighters have a health bar', !!(await fxPage.$('#heroHp')) && !!(await fxPage.$('#foeHp')));

  /* ---- types and switching ---- */
  const typeIcons = ['\u{1F525}', '\u{1F4A7}', '\u{1F33F}', '\u26A1', '\u2600\uFE0F', '\u{1F319}'];
  const foeName = await fxPage.$eval('.ibox.foe .nm', e => e.textContent);
  ok('the monster shows its type', typeIcons.some(i => foeName.includes(i)), foeName);
  ok('the log says what type it is and how the matchup looks',
     /(Fire|Water|Grass|Storm|Light|Shadow)\)/.test(await fxPage.$eval('.log', e => e.textContent)));
  ok('the team is in the top bar during a fight', (await fxPage.$$('.tchip')).length === 3);
  const before = await fxPage.$eval('#heroSprite', e => e.textContent);
  await fxPage.click('.tchip:not(.on)');
  const after = await fxPage.$eval('#heroSprite', e => e.textContent);
  ok('tapping a team member switches fighter', before !== after, `${before} -> ${after}`);
  ok('switching says so in the log', /Go, /.test(await fxPage.$eval('.log', e => e.textContent)));
  ok('switching does not end the turn', !!(await fxPage.$('.hand')));

  await buildLegalExpression(fxPage);
  const fxExpr = await readExpression(fxPage);
  const fxHpBefore = await fxPage.$eval('#foeHp b', e => Number(e.textContent.split('/')[0].trim()));
  await typeNumber(fxPage, fxExpr.answer, '#strike');
  ok('a strike plays out before the next turn', !!(await fxPage.$('#app[data-busy]')));
  ok('the answer flies at the enemy', !!(await fxPage.$('.fx-orb')));
  ok('the caption names the move', /used .*Strike/.test(await fxPage.$eval('.log', e => e.textContent)));
  await fxPage.waitForSelector('.fx-num', { timeout: 1500 }).catch(() => {});
  const popped = await fxPage.$eval('.fx-num', e => e.textContent).catch(() => '');
  ok('the hit shows a damage number or a block', /^-\d+$|BLOCKED/.test(popped), popped);
  const midHp = await fxPage.$eval('#foeHp b', e => Number(e.textContent.split('/')[0].trim()));
  ok('the enemy bar drops during the hit', midHp < fxHpBefore || popped === 'BLOCKED', `${fxHpBefore} -> ${midHp}`);
  const fxT0 = Date.now();
  await fxPage.waitForSelector('#app:not([data-busy])', { timeout: 5000 });
  ok('the whole exchange is quick', Date.now() - fxT0 < 2500, `${Date.now() - fxT0}ms`);

  // Tapping skips it at once, and the tap does not also press anything.
  if (await fxPage.$('.drill-problem')) {
    const parts = await fxPage.$$eval('.drill-problem .dp', els => els.map(e => e.textContent.trim()));
    const guess = parts.length === 3 ? OPS[parts[1]](Number(parts[0]), Number(parts[2])) : 7;
    await typeNumber(fxPage, guess, '#answer');
    ok('a parry plays out too', !!(await fxPage.$('#app[data-busy]')));
    await fxPage.click('.fx-skip');
    ok('tapping skips straight to the next turn', !(await fxPage.$('#app[data-busy]')) && !(await fxPage.$('.fx-skip')));
    ok('after skipping the next turn is ready', !!(await fxPage.$('.hand')) || !!(await fxPage.$('.drill-problem'))
       || !!(await fxPage.$('#world')) || !!(await fxPage.$('#cont, #next')));
  }

  // Keep fighting until something faints, watching the caption for it. The
  // bot's moves can be weak, so it skips the replay until the enemy is low,
  // then lets the finishing blow play out. A knockout missed while skipping
  // just means on to the next fight.
  let fainted = '';
  for (let move = 0; move < 200 && !fainted; move++) {
    if (await fxPage.$('.win-scene')) {
      await fxPage.click('#cont', { force: true }); await fxPage.click('#cont');
    }
    if (!(await toHand(fxPage)) && !(await fxPage.$('.drill-problem'))) break;
    const bar = await fxPage.$eval('#foeHp b', e => e.textContent.split('/').map(x => Number(x.trim()))).catch(() => null);
    const low = bar && bar[0] <= bar[1] * 0.5;
    if (await fxPage.$('.drill-problem')) {
      const parts = await fxPage.$$eval('.drill-problem .dp', els => els.map(e => e.textContent.trim()));
      const guess = parts.length === 3 ? OPS[parts[1]](Number(parts[0]), Number(parts[2])) : 7;
      await typeNumber(fxPage, guess, '#answer');
    } else {
      if (!(await buildLegalExpression(fxPage))) { if (await tryReshuffle(fxPage)) continue; break; }
      const ex = await readExpression(fxPage);
      await typeNumber(fxPage, ex.answer, '#strike');
    }
    if (!low) { if (await fxPage.$('.fx-skip')) await fxPage.click('.fx-skip'); continue; }
    for (let t = 0; t < 60; t++) {
      const cap = await fxPage.$eval('.log', e => e.textContent).catch(() => '');
      if (/fainted/.test(cap)) { fainted = cap; break; }
      if (!(await fxPage.$('#app[data-busy]'))) break;
      await fxPage.waitForTimeout(30);
    }
    await fxPage.waitForSelector('#app:not([data-busy])', { timeout: 5000 });
    // Only the enemy fainting counts here; if the hero fell, play on.
    if (fainted && !(await fxPage.$('.win-scene'))) fainted = '';
  }
  ok('a knockout is shown as a faint', /fainted/.test(fainted), fainted);

  /* ---- the win scene ---- */
  if (await fxPage.$('.win-scene')) {
    const banner = await fxPage.$eval('.vbanner', e => e.textContent);
    ok('a win gets a victory banner', /VICTORY|BOSS FELLED/.test(banner), banner);
    ok('the hero stands on the stage', (await fxPage.$eval('.vhero', e => e.textContent)).length > 0);
    const recap = await fxPage.$eval('.recap', e => e.textContent);
    ok('the win recaps the maths in that fight', /\d+ right/.test(recap) && /\d+ wrong/.test(recap), recap);
    const catchText = await fxPage.$eval('.catch-line', e => e.textContent).catch(() => '');
    ok('a win tries to catch the monster', /Gotcha|got away|already in your Monster Book/.test(catchText), catchText);
    ok('the scene is still playing at first', !(await fxPage.$('.win-scene.done')));
    await fxPage.click('#cont', { force: true });
    ok('an early tap finishes the scene instead of leaving it', !!(await fxPage.$('.win-scene.done')));
    await fxPage.click('#cont');
    await fxPage.waitForTimeout(150);
    ok('Continue then moves on', !(await fxPage.$('.win-scene')));
  } else {
    ok('a win gets a victory banner', false, 'no win scene after the knockout');
  }
  await fxPage.close();

  /* ---- the world: grass, quests and the gate ---- */
  const wp = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  wp.on('pageerror', e => errors.push(e.message));
  await wp.goto(URL, { waitUntil: 'networkidle' });
  await wp.fill('#newName', 'Walker');
  await wp.click('.grade[data-grade="3"]');
  await wp.click('#createProfile');
  await wp.click('#startRun');
  await wp.waitForSelector('#world');
  // A townsperson offers a quest.
  for (let i = 0; i < 8 && !(await wp.$('#wdialog:not([hidden])')); i++) await worldTurn(wp, { want: 'npc' });
  const offer = await wp.$eval('#wdialog', e => e.textContent).catch(() => '');
  ok('a townsperson offers a quest', /Could you help me\?/.test(offer), offer.slice(0, 120));
  await wp.click('#wdialog [data-db="0"]');
  await wp.waitForSelector('.wquest');
  ok('the quest shows above the map with a counter', /\d+\/\d+/.test(await wp.$eval('.wquest', e => e.textContent)));
  // Into the grass, win the fight, and come back to the same spot.
  for (let i = 0; i < 40 && !(await wp.$('.hand, .drill-problem')); i++) await worldTurn(wp, { want: 'grass' });
  for (let step = 0; step < 120 && !(await wp.$('.win-scene')); step++) {
    if (await wp.$('.drill-problem')) { await clearDrill(wp); continue; }
    if (await wp.$('.hand')) {
      if (!(await buildLegalExpression(wp))) { if (await tryReshuffle(wp)) continue; break; }
      const ex = await readExpression(wp);
      await typeNumber(wp, ex.answer, '#strike');
      continue;
    }
    break;
  }
  ok('a wild battle can be won', !!(await wp.$('.win-scene')));
  for (let i = 0; i < 6 && !(await wp.$('#world')); i++) {
    if (await wp.$('#cont')) await wp.click('#cont');
    else if (await wp.$('#evoOk, #chooseEvolve')) await wp.click('#evoOk, #chooseEvolve');
    else if (await wp.$('.choice')) await wp.click('.choice');
  }
  ok('winning goes back to the world, not on to the next floor',
     !!(await wp.$('#world')) && /Floor 1\b/.test(await wp.$eval('.wtitle', e => e.textContent)));
  // Wild monsters only jump out of tall grass, so the hero should be standing in it again.
  ok('the hero is back where the fight started', await wp.evaluate(() => {
    const h = document.getElementById('hero').dataset;
    return document.querySelector(`#world .wt[data-x="${h.x}"][data-y="${h.y}"]`)?.dataset.k === 'tall';
  }));
  ok('a win opens the gate', !(await wp.$('.o-gate .wmark.lock')) && /Gate open/.test(await wp.$eval('.wtitle', e => e.textContent)));
  for (let i = 0; i < 8 && !(await wp.$('#wdialog:not([hidden])')); i++) await worldTurn(wp, { want: 'gate' });
  ok('the open gate offers the next floor', /On to floor 2/.test(await wp.$eval('#wdialog', e => e.textContent).catch(() => '')));
  await wp.click('#wdialog [data-db="0"]');
  await wp.waitForSelector('#world, #wear');
  ok('through the gate is floor 2', /Floor 2\b/.test(await wp.$eval('.wtitle', e => e.textContent).catch(() => '')));
  await wp.close();

  /* ---- special moves ---- */
  const mp = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  mp.on('pageerror', e => errors.push(e.message));
  await mp.goto(URL, { waitUntil: 'networkidle' });
  await mp.fill('#newName', 'Mover2');
  await mp.click('.grade[data-grade="3"]');
  await mp.click('#createProfile');
  await mp.click('#startRun');
  await mp.waitForSelector('#world');
  for (let i = 0; i < 40 && !(await mp.$('.hand, .drill-problem')); i++) await worldTurn(mp, { want: 'grass' });
  ok('a fight has a moves button with energy', /0/.test(await mp.$eval('#movesBtn', e => e.textContent).catch(() => '')));
  // Energy carries from fight to fight, so keep playing (through wins and
  // back into the grass) until a move is affordable.
  let energy = 0;
  for (let step = 0; step < 160 && energy < 6; step++) {
    if (await mp.$('.drill-problem')) await clearDrill(mp);
    else if (await mp.$('.hand')) {
      if (!(await buildLegalExpression(mp))) { if (!(await tryReshuffle(mp))) await toHand(mp); continue; }
      const ex = await readExpression(mp);
      await typeNumber(mp, ex.answer, '#strike');
    } else if (await mp.$('#world')) { await worldTurn(mp, { want: 'grass' }); continue; }
    else if (await mp.$('.win-scene')) { await mp.click('#cont', { force: true }); if (await mp.$('#cont')) await mp.click('#cont'); continue; }
    else if (await mp.$('#evoOk, #chooseEvolve')) { await mp.click('#evoOk, #chooseEvolve'); continue; }
    else if (await mp.$('.choice')) { await mp.click('.choice'); continue; }
    else break;
    energy = Number(await mp.$eval('#movesBtn b', e => e.textContent).catch(() => energy));
  }
  ok('right answers fill the energy bar', energy >= 6, `energy ${energy}`);
  if (energy >= 6) {
    await mp.click('#movesBtn');
    await mp.waitForSelector('.moves-sheet');
    ok('the moves sheet shows five moves, two of them power moves, four still locked', (await mp.$$('.ms-move')).length === 5 && (await mp.$$('.ms-move.power')).length === 2 && (await mp.$$('.ms-move[disabled]')).length >= 4);
    await mp.click('.ms-move[data-mv="0"]');
    await mp.waitForSelector('.moves-sheet', { state: 'detached' });
    ok('using a move spends energy and says so', /used/.test(await mp.$eval('.log', e => e.textContent).catch(() => ''))
       && Number(await mp.$eval('#movesBtn b', e => e.textContent).catch(() => 9)) === energy - 6);
  }
  await mp.close();

  /* ---- versus ---- */
  const vp = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  vp.on('pageerror', e => errors.push(e.message));
  await vp.goto(URL, { waitUntil: 'networkidle' });
  for (const [n, g] of [['Ann', 4], ['Ben', 2]]) {
    if (await vp.$('#switchBtn')) await vp.click('#switchBtn');
    await vp.fill('#newName', n); await vp.click(`.grade[data-grade="${g}"]`); await vp.click('#createProfile');
    await vp.waitForSelector('#startRun');
    if (n === 'Ann') ok('no versus button with only one hero', !(await vp.$('#versusBtn')));
  }
  ok('two heroes on a device can battle each other', !!(await vp.$('#versusBtn')));
  await vp.click('#versusBtn');
  await vp.click('[data-vs]');
  await vp.waitForSelector('#vsReady');
  ok('the cover screen hides the problem until the player is ready', !(await vp.$('.drill-problem')) && /Pass the device/.test(await vp.$eval('.panel', e => e.textContent)));
  const seenProblems = { Ann: [], Ben: [] };
  let vsTurns = 0;
  for (let i = 0; i < 120 && !(await vp.$('#rematch')); i++) {
    if (await vp.$('#vsReady')) { await vp.click('#vsReady'); continue; }
    if (await vp.$('#vsGo')) {
      vsTurns++;
      const bar = await vp.$eval('.topbar', e => e.textContent).catch(() => null);
      if (bar === null) continue; // caught mid-switch between turns
      const who = bar.includes('Ann') ? 'Ann' : 'Ben';
      const parts = await vp.$$eval('.drill-problem .dp', els => els.map(e => e.textContent.trim()));
      if (parts.length === 3) seenProblems[who].push(OPS[parts[1]](Number(parts[0]), Number(parts[2])));
      const ans = parts.length === 3 ? OPS[parts[1]](Number(parts[0]), Number(parts[2])) : 7;
      await typeNumber(vp, ans, '#vsGo');
      await vp.waitForSelector('#app:not([data-busy])');
      continue;
    }
    if (await vp.$('#evoOk, #chooseEvolve')) { await vp.click('#evoOk, #chooseEvolve'); continue; }
    break;
  }
  ok('a versus battle ends with a winner', !!(await vp.$('#rematch')) && /WINS!/.test(await vp.$eval('.vbanner', e => e.textContent)));
  ok('both players got turns', seenProblems.Ann.length > 1 && seenProblems.Ben.length > 1, JSON.stringify(seenProblems));
  ok('the winner gets a trophy and gold for the next run', /\+15 gold/.test(await vp.$eval('.vpanel', e => e.textContent)) && /Champion/.test(await vp.$eval('.vpanel', e => e.textContent)));
  const banked = await vp.evaluate(() => JSON.parse(localStorage.getItem('runebreaker.v1')).profiles.map(p => ({ n: p.name, gold: p.meta.bankGold || 0, answered: p.days.reduce((s, d) => s + d.correct + d.wrong, 0) })));
  ok('both kids\' answers went on their own report cards', banked.filter(x => ['Ann', 'Ben'].includes(x.n)).every(x => x.answered > 0), JSON.stringify(banked));
  await vp.click('#home');
  await vp.waitForSelector('#startRun');
  await vp.close();

  /* ---- evolving ---- */
  const evoPage = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  evoPage.on('pageerror', e => errors.push(e.message));
  await evoPage.goto(URL, { waitUntil: 'networkidle' });
  await evoPage.fill('#newName', 'Grower');
  await evoPage.click('.grade[data-grade="3"]');
  await evoPage.click('#createProfile');
  await evoPage.waitForSelector('#startRun');
  // One right answer short of evolving.
  await evoPage.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('runebreaker.v1'));
    d.profiles[0].xp = { mage: 59 };
    localStorage.setItem('runebreaker.v1', JSON.stringify(d));
  });
  await evoPage.goto(URL, { waitUntil: 'networkidle' });
  await evoPage.click('#looksBtn');
  await evoPage.waitForSelector('.evo-count');
  ok('the team screen shows how close a character is to evolving', /59\/60 to evolve/.test(await evoPage.$eval('.slot-card.lead', e => e.textContent)));
  await evoPage.click('#done');
  await evoPage.click('#startRun');
  let evolved = '';
  for (let step = 0; step < 200 && !evolved; step++) {
    if (await evoPage.$('.choose-screen')) {
      const opts = await evoPage.$eval('.choose-screen', e => e.textContent);
      ok('a full bar offers a choice: evolve, or learn a power move', /Evolve into Bright Mage/.test(opts) && /Learn Starfall/.test(opts), opts.slice(0, 200));
      await evoPage.click('#chooseEvolve');
      continue;
    }
    if (await evoPage.$('.evolve-screen')) { evolved = await evoPage.$eval('.evolve-screen', e => e.textContent); break; }
    if (await evoPage.$('.drill-problem')) { await clearDrill(evoPage); continue; }
    if (await evoPage.$('.hand')) {
      if (!(await buildLegalExpression(evoPage))) { if (await tryReshuffle(evoPage)) continue; break; }
      const ex = await readExpression(evoPage);
      await typeNumber(evoPage, ex.answer, '#strike');
      continue;
    }
    // Through the win screen by hand: toHand would tap past the evolution.
    if (await evoPage.$('.win-scene')) { await evoPage.click('#cont', { force: true }); if (await evoPage.$('#cont')) await evoPage.click('#cont'); continue; }
    if (!(await toHand(evoPage))) break;
  }
  ok('winning a fight after the 60th right answer shows the evolution', /evolved into/.test(evolved), evolved.slice(0, 160));
  ok('the evolved form has its new name', /Bright Mage/.test(evolved));
  await evoPage.click('#evoOk, #chooseEvolve');
  await toHand(evoPage);
  ok('the evolved fighter carries its stars into the next fight',
     /Bright Mage/.test(await evoPage.$eval('.ibox.hero .nm', e => e.textContent).catch(() => '')) && !!(await evoPage.$('#heroSprite.evo2')));
  await evoPage.close();

  /* ---- seasons ---- */
  const seasonPage = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  seasonPage.on('pageerror', e => errors.push(e.message));
  await seasonPage.goto(URL + '?season=winter', { waitUntil: 'networkidle' });
  await seasonPage.waitForSelector('#startRun, .profile-card, #newName');
  // Each page here is a fresh browser profile, so make a hero first.
  if (!(await seasonPage.$('#startRun'))) {
    await seasonPage.fill('#newName', 'Frost');
    await seasonPage.click('#createProfile');
    await seasonPage.waitForSelector('#startRun');
  }
  ok('a season themes the whole game', (await seasonPage.evaluate(() => document.body.dataset.season)) === 'winter');
  const banner = await seasonPage.$eval('.season-banner', e => e.textContent).catch(() => '');
  ok('the camp says which season it is and how many are caught', /Christmas season/.test(banner) && /Caught \d+ of \d+/.test(banner), banner);
  await seasonPage.goto(URL + '?season=none&event=none', { waitUntil: 'networkidle' });
  await seasonPage.waitForSelector('#startRun');
  ok('out of season there is no banner', !(await seasonPage.$('.season-banner')));
  await seasonPage.close();

  /* ---- iPad: the page never scrolls, and each screen starts at the top ---- */
  const pad = await b.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce', hasTouch: true });
  pad.on('pageerror', e => errors.push(e.message));
  await pad.goto(URL, { waitUntil: 'networkidle' });
  await pad.fill('#newName', 'Pad');
  await pad.click('#createProfile');
  await pad.waitForSelector('#startRun');
  const pageScroll = () => pad.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
  await pad.click('#trophyBtn');
  await pad.waitForSelector('.trophy');
  const long = await pad.evaluate(() => { const a = document.getElementById('app'); return a.scrollHeight > a.clientHeight; });
  ok('a long screen scrolls inside the game, not the page', long && (await pageScroll()) <= 0);
  // Scroll whatever will scroll, the way a thumb would, then leave the screen.
  await pad.evaluate(() => { document.getElementById('app').scrollTop = 99999; document.scrollingElement.scrollTop = 99999; });
  await pad.evaluate(() => document.getElementById('done').click());
  await pad.waitForSelector('#startRun');
  const top = await pad.evaluate(() => [document.getElementById('app').scrollTop, Math.round(scrollY)]);
  ok('the next screen starts at the top', top[0] === 0 && top[1] === 0, top.join(','));
  await pad.click('#startRun');
  await pad.waitForSelector('#world');
  const worldFits = await pad.evaluate(() => { const a = document.getElementById('app'); return a.scrollHeight <= a.clientHeight; });
  ok('the world fits an iPad held sideways', worldFits && (await pageScroll()) <= 0);

  /* Kids were scrolling mid-answer and tapping the wrong key. Every fight
     step has to fit the screen: a big iPhone in Safari, and an 11 inch
     tablet sideways in Chrome (the shortest screens the family uses). */
  const fits = () => pad.evaluate(() => {
    const a = document.getElementById('app'), s = document.querySelector('.keypad .strike');
    return a.scrollHeight <= a.clientHeight && (!s || s.getBoundingClientRect().bottom <= a.clientHeight);
  });
  for (let i = 0; i < 40 && !(await pad.$('.hand')); i++) {
    await pad.waitForSelector('#app:not([data-busy])', { timeout: 5000 }).catch(() => {});
    await worldTurn(pad, { want: 'grass' }); // also steps past treasure, which is not the world
  }
  if (await pad.$('.hand')) {
    for (const [w, h, name] of [[430, 739, 'big iPhone'], [1280, 664, 'tablet sideways']]) {
      await pad.setViewportSize({ width: w, height: h });
      ok(`picking numbers fits a ${name} with no scrolling`, await fits());
    }
    ok('there is no number pad while picking', !(await pad.$('.keypad')));
    await buildLegalExpression(pad);
    ok('once the sum is picked the tiles go and the number pad comes up',
      !!(await pad.$('.expr-area.answering')) && !(await pad.$('.hand')) && !!(await pad.$('.keypad')));
    for (const [w, h, name] of [[430, 739, 'big iPhone'], [1280, 664, 'tablet sideways']]) {
      await pad.setViewportSize({ width: w, height: h });
      ok(`answering fits a ${name}, STRIKE on screen`, await fits());
    }
    await pad.click('#clearSel');
    ok('Change goes back to picking', !!(await pad.$('.hand')) && !(await pad.$('.keypad')));
  } else ok('reached a fight on the small screens', false);
  await pad.close();

  /* ---- a kid whose record had climbed to ratios, with a grade of 3rd ---- */
  const wake = async (page, change, query = '') => {
    await page.evaluate(change);
    await page.goto(URL + query, { waitUntil: 'networkidle' });
    await page.waitForSelector('#startRun');
  };
  const cp = await b.newPage({ viewport: { width: 430, height: 839 }, reducedMotion: 'reduce' });
  cp.on('pageerror', e => errors.push(e.message));
  await cp.goto(URL + '?event=none', { waitUntil: 'networkidle' });
  await cp.fill('#newName', 'Third');
  await cp.click('.grade[data-grade="3"]');
  await cp.click('#createProfile');
  await cp.waitForSelector('#startRun');
  await cp.waitForTimeout(50);
  await wake(cp, () => {
    const d = JSON.parse(localStorage.getItem('runebreaker.v1')), p = d.profiles[0];
    for (const id of Object.keys(p.mastery.skills)) p.mastery.skills[id] = { attempts: 40, correct: 40, ema: 1, totalMs: 160000 };
    p.mastery.climb = { level: 6, at: 0 };
    delete p.mastery.cap;
    p.finds = { dragon: 1 }; p.pet = 'dragon';
    localStorage.setItem('runebreaker.v1', JSON.stringify(d));
  }, '?event=none');
  ok('a 3rd grader who had climbed to ratios is back to 4th grade work at most', /Challenge level 4/.test(await cp.$eval('#app', e => e.textContent)));
  ok('camp says why it stops there', /as high as your grade setting goes/.test(await cp.$eval('.next-level', e => e.textContent)));
  await cp.click('#parentBtn');
  await typeNumber(cp, 391, '#go');
  await cp.waitForSelector('[data-ceiling]');
  ok('the report card has the ceiling switch, on for a 3rd grader', /above 3rd grade: on/.test(await cp.$eval('[data-ceiling]', e => e.textContent)));
  await cp.click('[data-grade-for][data-grade="3"]');
  ok('tapping the lit grade does not clear it', !!(await cp.$('.grade.on[data-grade="3"]')));
  await cp.click('[data-grade-for][data-grade="4"]');
  ok('raising the grade keeps his ceiling', /above 4th grade: on/.test(await cp.$eval('[data-ceiling]', e => e.textContent)));
  await cp.click('[data-grade-for][data-grade="3"]');
  await cp.click('#back');
  await cp.waitForSelector('#startRun');
  await cp.click('#startRun');
  await toHand(cp);
  ok('the pet is in the fight with its own health', /40 \/ 40/.test(await cp.$eval('#petHp', e => e.textContent).catch(() => '')));
  if (await buildLegalExpression(cp)) {
    await typeNumber(cp, (await readExpression(cp)).answer, '#strike');
    await cp.waitForTimeout(80);
  }
  await cp.close();

  /* ---- learning a power move instead of evolving ---- */
  const lp = await b.newPage({ viewport: { width: 430, height: 739 }, reducedMotion: 'reduce' });
  lp.on('pageerror', e => errors.push(e.message));
  await lp.goto(URL + '?event=none', { waitUntil: 'networkidle' });
  await lp.fill('#newName', 'Mover');
  await lp.click('.grade[data-grade="3"]');
  await lp.click('#createProfile');
  await lp.waitForSelector('#startRun');
  await lp.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('runebreaker.v1'));
    d.profiles[0].xp = { mage: 60 };
    localStorage.setItem('runebreaker.v1', JSON.stringify(d));
  });
  await lp.goto(URL + '?event=none', { waitUntil: 'networkidle' });
  await lp.waitForSelector('#chooseMove, #startRun');
  await lp.click('#chooseMove');
  await lp.waitForSelector('.learn-screen');
  ok('choosing the move learns it', /learned Starfall/.test(await lp.$eval('.learn-screen', e => e.textContent)));
  await lp.click('#evoOk');
  await lp.waitForSelector('#startRun');
  await lp.click('#startRun');
  await toHand(lp);
  await lp.click('#movesBtn');
  const sheet = await lp.$eval('.moves-sheet', e => ({ text: e.textContent, all: e.scrollHeight <= e.clientHeight + 1 }));
  ok('the power move is on the fighter\'s list, still at stage one', /Starfall/.test(sheet.text) && !/\u{1F512} Starfall/u.test(sheet.text) && /\u{1F512} Barrier/u.test(sheet.text));
  ok('all the moves fit without scrolling', sheet.all);
  await lp.close();

  /* ---- New Year: a legendary comes out, and the finish plays in full ---- */
  const ny = await b.newPage({ viewport: { width: 430, height: 839 } });
  ny.on('pageerror', e => errors.push(e.message));
  await ny.goto(URL + '?event=newyear', { waitUntil: 'networkidle' });
  await ny.fill('#newName', 'Party');
  await ny.click('.grade[data-grade="3"]');
  await ny.click('#createProfile');
  await ny.waitForSelector('#startRun');
  await wake(ny, () => {
    const d = JSON.parse(localStorage.getItem('runebreaker.v1'));
    d.profiles[0].records.fightsWon = 3;
    localStorage.setItem('runebreaker.v1', JSON.stringify(d));
  }, '?event=newyear');
  ok('camp wishes a happy New Year, with fireworks', /Happy New Year/.test(await ny.$eval('#app', e => e.textContent)) && !!(await ny.$('canvas.fireworks')));
  await ny.click('#startRun');
  await ny.waitForSelector('#world');
  for (let i = 0; i < 60 && !(await ny.$('.hand, .drill-problem')); i++) await worldTurn(ny, { want: 'grass' });
  ok('the first wild fight of New Year is a legendary', !!(await ny.$('.field.legendary')) && /LEGENDARY/.test(await ny.$eval('.log', e => e.textContent)));
  let ko = false, party = false;
  for (let i = 0; i < 400 && !party; i++) {
    ko = ko || !!(await ny.$('.ko-ring'));
    if (await ny.$('.win-scene')) { party = !!(await ny.waitForSelector('.win-scene canvas.fireworks', { timeout: 2000 }).catch(() => null)); break; }
    if (await ny.$('#app[data-busy]')) { await ny.waitForTimeout(60); continue; }
    if (await ny.$('.drill-problem')) { await clearDrill(ny); continue; }
    if (await ny.$('.hand')) {
      if (!(await buildLegalExpression(ny))) { if (await tryReshuffle(ny)) continue; break; }
      await typeNumber(ny, (await readExpression(ny)).answer, '#strike');
      continue;
    }
    break;
  }
  ok('the last blow plays the knockout', ko);
  ok('winning sets off fireworks', party);
  ok('fireworks never catch a tap', party && (await ny.$eval('canvas.fireworks', e => getComputedStyle(e).pointerEvents).catch(() => 'none')) === 'none');
  await ny.close();

  /* ---- treasure: a sparkle in the grass, a find, and the book ---- */
  let tp = null, sawSparkle = false;
  for (let attempt = 0; attempt < 8 && !sawSparkle; attempt++) {
    if (tp) await tp.close();
    tp = await b.newPage({ viewport: { width: 430, height: 839 }, reducedMotion: 'reduce' });
    tp.on('pageerror', e => errors.push(e.message));
    await tp.goto(URL + '?season=winter', { waitUntil: 'networkidle' });
    await tp.fill('#newName', 'Finder');
    await tp.click('.grade[data-grade="3"]');
    await tp.click('#createProfile');
    await tp.waitForSelector('#startRun');
    await tp.click('#startRun');
    await tp.waitForSelector('#world');
    sawSparkle = !!(await tp.$('#world .sparkle'));
  }
  ok('sparkles show up in the tall grass', sawSparkle);
  if (sawSparkle) {
    // Walk to it. A wild monster can jump out on the way: win the fight and
    // carry on, since this check is about the find.
    for (let i = 0; i < 120 && !(await tp.$('.found-screen')); i++) {
      await tp.waitForSelector('#app:not([data-busy])', { timeout: 5000 }).catch(() => {});
      if (await tp.$('.find-chest')) { await passTreasure(tp); continue; }
      if (await tp.$('.hand')) {
        if (!(await buildLegalExpression(tp))) { if (!(await tryReshuffle(tp))) break; continue; }
        const ex = await readExpression(tp);
        await typeNumber(tp, ex.answer, '#strike');
        continue;
      }
      if (await tp.$('.drill-problem')) { await clearDrill(tp); continue; }
      if (await tp.$('.win-scene:not(.done)')) { await tp.click('.win-scene'); continue; }
      let clicked = false;
      for (const sel of ['#cont', '#next', '#evoOk, #chooseEvolve', '#wear']) if (!clicked && await tp.$(sel)) { await tp.click(sel); clicked = true; }
      if (clicked) continue;
      if (await tp.$('#world')) {
        if (!(await tp.$('#world .sparkle'))) break;
        if ((await worldTurn(tp, { want: 'sparkle' })) === 'stuck') break;
        continue;
      }
      break;
    }
    const found = !!(await tp.$('.found-screen'));
    ok('walking onto a sparkle opens a find', found);
    if (found) {
      ok('the find says its rarity', /uncommon|rare|epic|legendary|mythic/i.test(await tp.$eval('.rtag', e => e.textContent)));
      const pet = await tp.$('#usePet'), wear = await tp.$('#wearGear');
      ok('a pet can be kept or gear put on right away', !!(pet || wear));
      if (pet) await pet.click(); else if (wear) await wear.click();
      await tp.click('#cont');
      await tp.waitForSelector('#world');
      ok('the pet or gear shows on the hero in the world', !!(await tp.$('#hero .pet-tag, #hero .gear-on')));
    }
  }
  if (tp) {
    // Back to camp through the profile list, then the book.
    await tp.goto(URL + '?season=winter', { waitUntil: 'networkidle' });
    if (await tp.$('.profile-card, [data-pick]')) await tp.click('.profile-card, [data-pick]').catch(() => {});
    await tp.waitForSelector('#treasureBtn', { timeout: 5000 }).catch(() => {});
    ok('camp has a treasure button with a count', /Treasure\s*\d+\/\d+/.test(await tp.$eval('#treasureBtn', e => e.textContent).catch(() => '')));
    await tp.click('#treasureBtn').catch(() => {});
    await tp.waitForSelector('.treasure-book', { timeout: 5000 }).catch(() => {});
    const book = await tp.$eval('.treasure-book', e => e.innerText).catch(() => '');
    ok('the book has all five rarities', ['Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'].every(r => new RegExp(r, 'i').test(book)), book.slice(0, 120));
    ok('December extras are in the book in December', /December only|Christmas Tree Hat|Polar Cub|Snowflake/.test(book));
    await tp.close();
  }

  ok('no page errors', errors.length === 0, errors.join(' | '));
} catch (err) {
  failed++;
  console.error('  FAIL threw:', err.message);
} finally {
  await b.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
