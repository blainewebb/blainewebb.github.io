/* Does a new version reach a device that never fully restarts the game, and
   does it wait for a kid to finish a run first? Serves a copy of the game,
   opens it, then ships a new version underneath it.
   Run: node test/update.test.mjs */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)); }

let passed = 0, failed = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`  ok  ${name}`); }
  else { failed++; console.error(`  FAIL ${name} ${extra}`); }
};

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Files are served with the ten minute cache GitHub Pages uses.
let release = null;                       // e.g. '2099-01-01.1' once a new version ships
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    let body = readFileSync(new URL(`..${path === '/' ? '/index.html' : path}`, import.meta.url));
    if (release && path === '/sw.js') body = String(body).replace(/runebreaker-v\d+/, `runebreaker-v${release.replace(/\D/g, '')}`);
    if (release && path === '/js/data.js') body = String(body).replace(/VERSION = '[^']*'/, `VERSION = '${release}'`);
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html', 'cache-control': 'max-age=600' }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL_ = `http://127.0.0.1:${server.address().port}/index.html?season=none&event=none`;

const b = await chromium.launch();
try {
  const page = await (await b.newContext()).newPage();
  // Lets the test bring the app "back on screen" and skip the one minute wait.
  await page.addInitScript(() => { const now = Date.now; window.__skip = 0; Date.now = () => now() + window.__skip; });
  const wake = () => page.evaluate(() => { window.__skip += 120000; document.dispatchEvent(new Event('visibilitychange')); });
  const version = () => page.$eval('.version', e => e.textContent).catch(() => '');
  const shows = v => page.waitForFunction(x => (document.querySelector('.version')?.textContent || '').includes(x), v, { timeout: 8000 }).then(() => true, () => false);

  await page.goto(URL_, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForTimeout(500);         // the first install reloads once
  await page.fill('#newName', 'Tester');
  await page.click('.newprof .grade[data-grade="3"]');
  await page.click('.newprof .btn.primary, #create, #makeHero');
  for (let i = 0; i < 10 && !(await page.$('#startRun')); i++) await page.waitForTimeout(200);
  ok('camp shows the version', /v\d{4}-\d{2}-\d{2}\.\d+/.test(await version()), await version());

  release = '2099-01-01.1';
  await page.waitForTimeout(500);
  ok('nothing changes until the game looks', !(await version()).includes(release));
  await wake();
  ok('coming back on screen brings in the new version, with no restart', await shows(release), await version());
  ok('the hero is still there', (await page.$eval('#app', e => e.innerText)).includes('Tester'));

  // Away from camp the update waits, then lands on the way back.
  await page.click('#trophyBtn');
  await page.waitForFunction(() => !document.querySelector('#startRun'));
  release = '2099-01-01.2';
  await wake();
  await page.waitForFunction(async () => (await caches.keys()).some(k => k.includes('209901012')), null, { timeout: 8000 });
  await page.waitForTimeout(500);
  ok('it waits on other screens', !(await page.$('#startRun')));
  await page.click('.btn:has-text("Back"), .btn:has-text("Done"), #cont, #back');
  ok('and lands on the next visit to camp', await shows(release), await version());

  await page.click('#startRun');
  await page.waitForFunction(() => !document.querySelector('#startRun'));
  await page.evaluate(() => { window.__sameRun = true; });
  release = '2099-01-02.1';
  await wake();
  await page.waitForFunction(async () => (await caches.keys()).some(k => k.includes('209901021')), null, { timeout: 8000 });
  await page.waitForTimeout(1200);
  ok('an update never interrupts a run', await page.evaluate(() => window.__sameRun === true && !document.querySelector('#startRun')));
} catch (e) { failed++; console.error('  FAIL threw:', e.message); }
finally { await b.close(); server.close(); }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
