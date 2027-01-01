/* Going back to camp in the middle of things, and picking the run up again.
   Run: PORT=8124 node test/camp.test.mjs [folder for screenshots] */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { worldTurn } from './worldbot.mjs';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)); }
const URL = `http://127.0.0.1:${process.env.PORT || 8124}/index.html?season=none&event=none`;
let passed = 0, failed = 0;
const ok = (n, c, x = '') => { if (c) { passed++; console.log(`  ok  ${n}`); } else { failed++; console.error(`  FAIL ${n} ${x}`); } };
const b = await chromium.launch();
const errors = [];
try {
  const p = await (await b.newContext({ viewport: { width: 430, height: 830 }, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })).newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message));
  const text = sel => p.$eval(sel, e => e.innerText).catch(() => '');
  const hp = async () => Number((await text('.hp-pill')).match(/(\d+)\//)?.[1]);
  const add = async name => { await p.fill('#newName', name); await p.click('.newprof .grade[data-grade="3"]'); await p.click('#createProfile'); await p.waitForSelector('#startRun'); };
  const toFight = async () => { for (let i = 0; i < 300 && !(await p.$('.screen.battle')); i++) { if (await p.$('#world')) await worldTurn(p); else await p.click('#cont, #leave, #next, .choice').catch(() => {}); } return !!(await p.$('.screen.battle')); };

  await p.goto(URL, { waitUntil: 'networkidle' }); await add('Ann');
  ok('no run is waiting at first', !(await p.$('#continueRun')));
  await p.click('#startRun'); await p.waitForSelector('#world');
  ok('the map has a Back to Camp button', /Back to Camp/.test(await text('.camp-btn')));
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/map.png` });

  ok('the bot finds a fight', await toFight());
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/fight.png` });
  await p.click('.camp-btn'); ok('leaving a fight asks first', !!(await p.$('#campGo')));
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/ask.png` });
  await p.click('#campStay'); ok('Keep playing stays in the fight', !!(await p.$('.screen.battle')) && !(await p.$('.camp-ask')));
  await p.click('.camp-btn'); await p.click('#campGo'); await p.waitForSelector('#continueRun');
  ok('camp offers to continue the run', /floor 1/.test(await text('#continueRun')));
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/camp.png` });
  await p.waitForTimeout(1500); ok('nothing from the fight pops up at camp', !!(await p.$('#continueRun')));

  // Change character with the run waiting.
  const before = (await text('#looksBtn')).trim();
  await p.click('#looksBtn'); await p.waitForSelector('.looks');
  await p.click('.look.on').catch(() => {});                // off the team, or already the only one
  await p.click('.look[data-pick]:not(.on) >> nth=3');
  const lead = p.locator('[data-lead]'); if (await lead.count() > 1) await lead.last().click();
  await p.click('#back, #done, .btn:has-text("Done")'); await p.waitForSelector('#continueRun');
  const after = (await text('#looksBtn')).trim(); ok('camp shows the new character', after !== before, `${before} ${after}`);

  // Another hero plays; the first one's run is still there.
  await p.click('#switchBtn'); await add('Ben'); ok('another hero has no waiting run', !(await p.$('#continueRun')));
  await p.click('#startRun'); await p.waitForSelector('#world'); await p.click('.camp-btn'); await p.waitForSelector('#continueRun');
  await p.click('#switchBtn'); await p.click('.profile-card >> nth=0'); await p.waitForSelector('#continueRun');
  await p.click('#continueRun'); await p.waitForSelector('#world');
  ok('the run carries on as the new character', (await text('#hero')).includes(after.slice(0, 2)), await text('#hero'));
  const h = await hp(); await p.click('.camp-btn'); await p.waitForSelector('#continueRun'); await p.click('#continueRun'); await p.waitForSelector('#world');
  ok('going to camp does not change health', (await hp()) === h);
  ok('fights still work afterwards', await toFight());
  await p.click('.camp-btn'); await p.click('#campGo'); await p.waitForSelector('#startRun');

  await p.click('#startRun'); ok('starting over asks first', /Tap again/.test(await text('#startRun')) && !(await p.$('#world')));
  await p.click('#startRun'); await p.waitForSelector('#world'); await p.click('.camp-btn'); await p.waitForSelector('#startRun');

  await p.click('#versusBtn'); await p.click('[data-vs]'); await p.waitForSelector('#vsReady'); await p.click('.camp-btn'); await p.click('#campStay');
  await p.click('#vsReady'); await p.waitForSelector('.vs-screen'); await p.click('.camp-btn'); ok('a friend battle says nobody wins', /nobody wins/.test(await text('.camp-ask')));
  await p.click('#campGo'); await p.waitForSelector('#continueRun'); ok('leaving a friend battle keeps the waiting run', true);
  await p.waitForTimeout(1200); ok('no page errors', !errors.length, errors.join(' | '));
} catch (e) { failed++; console.error('  FAIL threw:', e.message.slice(0, 300), errors.join(' | ')); }
finally { await b.close(); }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
