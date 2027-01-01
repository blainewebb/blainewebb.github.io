/* Device sync in the real game: a phone and a tablet, one family code, and a
   pretend database. Run: node test/sync-play.test.mjs [folder for screenshots] */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fakebase } from './fakebase.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)); }
let passed = 0, failed = 0;
const ok = (name, cond, extra = '') => { if (cond) { passed++; console.log(`  ok  ${name}`); } else { failed++; console.error(`  FAIL ${name} ${extra}`); } };
const shots = process.argv[2];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const site = createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  try { r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }).end(readFileSync(new URL(`..${p === '/' ? '/index.html' : p}`, import.meta.url))); } catch { r.writeHead(404).end(); }
});
await new Promise(r => site.listen(0, '127.0.0.1', r));
const base = fakebase();
const db = await base.listen();
const HOME = `http://127.0.0.1:${site.address().port}/index.html?season=none&event=none`;
const GAME = `${HOME}&sync=${encodeURIComponent(db)}`;

const b = await chromium.launch();
const errors = [];
const device = async (w, h) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(8000);
  p.text = () => p.$eval('#app', e => e.innerText);
  p.saved = () => p.evaluate(() => JSON.parse(localStorage['runebreaker.v1']));
  /** Answer problems somewhere else: change the save, then open the game again. */
  p.practise = async (n, skill = 'mult_hard') => {
    await p.goto('about:blank'); await p.goto(`${HOME.split('?')[0].replace('index.html', 'manifest.webmanifest')}`);
    await p.evaluate(([n, skill]) => { const d = JSON.parse(localStorage['runebreaker.v1']); const h = d.profiles[0]; h.mastery.skills[skill].attempts += n; h.mastery.skills[skill].correct += n; h.records.floorsBeaten += n; localStorage['runebreaker.v1'] = JSON.stringify(d); }, [n, skill]);
  };
  p.open = () => p.goto(GAME, { waitUntil: 'networkidle' });
  p.settle = () => p.waitForFunction(() => /synced/.test(document.querySelector('#syncState')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  p.gate = async () => { await p.click('#parentBtn'); for (const k of '391') await p.click(`[data-k="${k}"]`); await p.click('#go'); await p.waitForSelector('.report-head'); };
  return p;
};
try {
  const phone = await device(430, 932), tablet = await device(800, 1280);

  await phone.goto(HOME, { waitUntil: 'networkidle' });
  ok('a new device offers to bring a hero in right away', !!(await phone.$('#bringBtn')));
  if (!/SYNC_URL = '.+'/.test(readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8'))) ok('sync stays hidden until a database is set', !(await phone.$('#joinBtn')));

  await phone.click('#bringBtn'); await phone.fill('#paste', JSON.stringify({ app: 'runebreaker', format: 1, heroes: [{ id: 'p1700000000001', name: 'Moved', grade: 3 }] }));
  await phone.click('#go'); await phone.click('#done'); await phone.waitForSelector('.profile-card');
  ok('a backup can be brought in with no throwaway hero', /Moved/.test(await phone.text()));
  await phone.evaluate(() => localStorage.clear());

  await phone.open();
  await phone.fill('#newName', 'Ann'); await phone.click('.newprof .grade[data-grade="3"]'); await phone.click('#createProfile');
  await phone.waitForSelector('#startRun'); await phone.gate();
  await phone.click('#syncBtn'); ok('the setup screen names who will sync', /Ann/.test(await phone.text()));
  await phone.click('#startSync'); await phone.waitForSelector('#code');
  const code = (await phone.innerText('#code')).trim();
  ok('it makes a family code', /^([2-9A-Z]{4}-){3}[2-9A-Z]{4}$/.test(code), code);
  await phone.waitForFunction(() => /Synced/.test(document.querySelector('#status')?.textContent || ''));
  ok('the hero is saved online', base.writes === 1);
  if (shots) await phone.screenshot({ path: `${shots}/code.png` });

  await tablet.open(); await tablet.click('#joinBtn');
  await tablet.fill('#joinCode', 'HELLO'); await tablet.click('#joinGo'); ok('a half-typed code is explained', /not quite a code/.test(await tablet.innerText('#err')));
  await tablet.fill('#joinCode', '2222-3333-4444-5555'); await tablet.click('#joinGo');
  await tablet.waitForFunction(() => /No heroes found/.test(document.querySelector('#err')?.textContent || '')); ok('a wrong code says so and joins nothing', !(await tablet.evaluate(() => JSON.parse(localStorage['runebreaker.v1'] || '{}').sync)));
  await tablet.fill('#joinCode', code.toLowerCase().replace(/-/g, ' ')); await tablet.click('#joinGo');
  await tablet.waitForSelector('.profile-card'); ok('the right code brings the hero over', /Ann/.test(await tablet.text()));
  await tablet.click('.profile-card'); await tablet.waitForSelector('#startRun'); await tablet.settle();
  ok('camp says it is synced', /synced/.test(await tablet.innerText('.version')));

  const tries = async p => (await p.saved()).profiles[0].mastery.skills.mult_hard.attempts;
  await phone.practise(6); await phone.open(); await phone.settle();
  await tablet.open(); await tablet.settle(); ok('play on the phone shows up on the tablet', (await tries(tablet)) === 6, await tries(tablet));

  // A run on the tablet is never disturbed, and is saved when the game is put away.
  await tablet.click('#startRun'); await tablet.waitForSelector('#world');
  await tablet.evaluate(() => { window.__run = true; Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const w = base.writes; for (let i = 0; i < 30 && base.writes === w; i++) await tablet.waitForTimeout(100);
  ok('putting the game away saves at once', base.writes > w || (await tablet.saved()).sync.heroes[(await tablet.saved()).profiles[0].id].rev >= 3);
  ok('the run carries on', await tablet.evaluate(() => window.__run && !!document.querySelector('#world')));

  // Both played while apart.
  base.handle0 = base.handle; base.handle = () => [500, null];
  await phone.practise(4, 'add_big'); await phone.open(); await phone.waitForTimeout(600);
  ok('a server problem does not stop the game', !!(await phone.$('#startRun')));
  await tablet.practise(5); base.handle = base.handle0;
  await tablet.open(); await tablet.settle(); await phone.open();
  await phone.waitForSelector('#chooseBtn'); ok('played on both: camp offers the choice', true);
  if (shots) await phone.screenshot({ path: `${shots}/banner.png` });
  await phone.click('#chooseBtn'); await phone.waitForSelector('#chooseCopy'); if (shots) await phone.screenshot({ path: `${shots}/choose.png` });
  await phone.click('#keepOnline'); await phone.waitForSelector('#startRun'); await phone.settle();
  ok('the chosen one is here', (await tries(phone)) === 11, await tries(phone)); ok('the choice is not asked again', !(await phone.$('#chooseBtn')));
  await phone.gate(); await phone.click('#syncBtn'); ok('the other copy can be brought back', !!(await phone.$('[data-restore]')));
  await phone.click('[data-restore]'); await phone.waitForFunction(() => /Ann \(2\)/.test(document.querySelector('#app').innerText)); ok('and it comes back as a second hero', true);

  // Offline.
  base.close(); await tablet.waitForTimeout(100); await tablet.open(); await tablet.click('#startRun'); await tablet.waitForSelector('#world', { timeout: 7000 });
  ok('with no internet a run still starts', true);
  ok('no sideways scrolling on a phone', await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('no page errors', !errors.length, errors.join(' | '));
} catch (e) { failed++; console.error('  FAIL threw:', e.message.slice(0, 400)); }
finally { await b.close(); site.close(); try { base.close(); } catch { /* closed already */ } }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
