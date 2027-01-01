// Webb Academy sync in the real pages: a phone and a tablet, one family code, a pretend database.
// Run: node tests/sync-play.test.mjs [folder for screenshots]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakebase } from '../../game/test/fakebase.mjs';
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
let passed = 0, failed = 0; const ok = (n, c, x = '') => { if (c) { passed++; console.log('  ok  ' + n); } else { failed++; console.error('  FAIL ' + n, x); } };
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), shots = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webmanifest': 'application/json' };
const site = createServer((q, r) => { let p = ROOT + decodeURIComponent(new URL(q.url, 'http://x').pathname); try { if (statSync(p).isDirectory()) p += '/index.html'; r.writeHead(200, { 'content-type': T[extname(p)] || 'text/plain' }).end(readFileSync(p)); } catch { r.writeHead(404).end(); } });
await new Promise(r => site.listen(0, '127.0.0.1', r));
const base = fakebase(), db = await base.listen(), HOME = `http://127.0.0.1:${site.address().port}/webb-academy/`, b = await chromium.launch(), errors = [];
const device = async (w, h) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: 'block' }); await c.route(/fonts\.g/, r => r.abort());
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  p.open = async (path = '') => { await p.goto(`${HOME}${path}${path.includes('?') ? '&' : '?'}sync=${encodeURIComponent(db)}`, { waitUntil: 'load' }); };
  p.db = () => p.evaluate(() => JSON.parse(localStorage['webbAcademy.v2']));
  p.kid = async n => Object.values((await p.db()).profiles).find(x => x.nick === n);
  p.synced = () => p.waitForFunction(() => /^Synced/.test((document.querySelector('#syncline, #syncstat') || {}).textContent || ''));
  p.add = async (n, g = 4) => { await p.click('#add'); await p.fill('#nick', n); await p.click(`[data-g="${g}"]`); await p.click('#make'); };
  p.grown = async () => { await p.click('#grown'); if (await p.$('#pin1')) { await p.fill('#pin1', '1234'); await p.click('#setpin'); } else { await p.fill('#pin', '1234'); await p.click('#ok'); } await p.waitForSelector('#synccard'); };
  return p;
};
try {
  const phone = await device(430, 932), tablet = await device(820, 1180);
  const CODE = 'CGBA-K96G-AE3S-VFMY';
  await phone.open(); await phone.add('Zed'); await phone.waitForSelector('#boomlab'); await phone.click('[data-go="pick"]'); await phone.grown();
  if (shots) await (await phone.$('#synccard')).screenshot({ path: `${shots}/off.png` });
  await phone.fill('#synccode', 'hello'); await phone.click('#syncgo'); ok('a half-typed code is explained', /not quite a code/.test(await phone.innerText('#syncerr')));
  await phone.fill('#synccode', CODE); await phone.click('#syncgo'); await phone.waitForFunction(() => /Nobody is using/.test(document.querySelector('#syncerr').textContent)); ok('a code nobody uses is refused', true);
  // Runebreaker is already syncing on this phone.
  await phone.evaluate(async code => { const m = await import('/game/js/sync.js'); const x = m.makeSync({ url: new URLSearchParams(location.search).get('sync'), version: '1', normalize: h => h }); await x.syncAll(m.blankState(code), { heroes: () => [{ id: 'p1790000000001', mastery: { skills: {} } }], canReplace: () => true, put() { } }); localStorage['runebreaker.v1'] = JSON.stringify({ profiles: [], sync: { code } }); }, CODE.replace(/-/g, ''));
  await phone.click('#back'); await phone.grown(); ok('it offers the Runebreaker code', !!(await phone.$('#syncgame')));
  await phone.click('#syncgame'); await phone.waitForSelector('#syncnow'); await phone.synced(); ok('the phone is syncing', true);
  if (shots) await (await phone.$('#synccard')).screenshot({ path: `${shots}/on.png` });

  // The tablet already has its own Zed.
  await tablet.open(); await tablet.add('Zed'); await tablet.waitForSelector('#boomlab');
  await tablet.evaluate(() => { const d = JSON.parse(localStorage['webbAcademy.v2']), z = Object.values(d.profiles)[0]; z.medals = 4; z.earned = 4; z.gallery = [{ day: 1, title: 'Fox', img: 'data:image/jpeg;base64,AAAA', at: '2027-01-01T00:00:00Z' }]; localStorage['webbAcademy.v2'] = JSON.stringify(d); });
  await phone.click('#back'); await phone.click('[data-p]'); await phone.waitForSelector('#boomlab'); await phone.evaluate(() => WA.addMedals(6)); await phone.reload({ waitUntil: 'load' }); await phone.waitForSelector('#boomlab'); await phone.synced();
  await tablet.open(); await tablet.click('[data-go="pick"]'); await tablet.grown(); await tablet.fill('#synccode', CODE.toLowerCase()); await tablet.click('#syncgo');
  await tablet.waitForSelector('.modal'); ok('it asks about two kids with one name', /same Zed/.test(await tablet.innerText('.modal'))); if (shots) await tablet.screenshot({ path: `${shots}/same.png` });
  await tablet.click('[data-close="yes"]'); await tablet.waitForSelector('#syncnow'); await tablet.synced();
  ok('there is one Zed with medals from both', Object.keys((await tablet.db()).profiles).length === 1 && (await tablet.kid('Zed')).medals === 10, JSON.stringify((await tablet.kid('Zed')).medals));
  ok('each device keeps its own PIN', !JSON.stringify(base.db).includes('1234') && (await tablet.db()).pin === '1234');

  await tablet.waitForTimeout(500); await phone.open(); await phone.waitForSelector('#boomlab'); await phone.synced();
  ok('the phone has both too', (await phone.kid('Zed')).medals === 10); ok('the quest board says what arrived', /New progress from another device: Zed/.test(await phone.innerText('#syncline')), await phone.innerText('#syncline'));
  await phone.waitForFunction(() => { const z = Object.values(JSON.parse(localStorage['webbAcademy.v2']).profiles)[0]; return z.gallery[0] && z.gallery[0].img; }); await phone.click('[data-go="stuff"]'); ok('the drawing came across', (await phone.$$('.gallery img')).length === 1);
  if (shots) { await phone.click('[data-act="home"] >> nth=0'); await phone.waitForSelector('#boomlab'); await phone.screenshot({ path: `${shots}/home.png`, fullPage: true }); }

  // Lab, arcade: what is earned there arrives, and the page is not disturbed.
  await tablet.click('#back'); await tablet.click('[data-p]'); await tablet.waitForSelector('#boomlab'); await tablet.synced(); await tablet.click('#boomlab'); await tablet.waitForURL(/lab\//); await tablet.waitForFunction(() => window.WA && WA.me());
  await tablet.evaluate(() => { WA.addMedals(3); }); await tablet.goto(HOME + 'arcade/', { waitUntil: 'load' }); await tablet.waitForFunction(() => window.WA && WA.bank && WA.me());
  await tablet.evaluate(() => { const a = WA.bank.of(WA.me()); a.gems += 7; a.got.push('bear'); WA.save(); });
  const w = base.writes; await tablet.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  for (let i = 0; i < 40 && base.writes === w; i++) await tablet.waitForTimeout(100); ok('closing the game from the arcade saves at once', base.writes > w);
  await phone.open(); await phone.waitForSelector('#boomlab'); await phone.synced(); const z = await phone.kid('Zed'); ok('lab medals and arcade critters are on the phone', z.medals === 13 && z.arcade.gems === 7 && z.arcade.got.includes('bear'), JSON.stringify([z.medals, z.arcade]));

  // Preschool.
  await phone.click('[data-go="pick"]'); await phone.add('Kit', 0); await phone.waitForURL(/little\//); await phone.waitForSelector('.homepg', { timeout: 9000 });
  await phone.evaluate(() => { LH.st().bolts = 5; LH.save(); }); await phone.open(); await phone.waitForSelector('#add, #boomlab'); await phone.synced();
  await tablet.open(); await tablet.waitForSelector('#boomlab'); await tablet.synced(); ok('the preschooler is on the tablet', (await tablet.kid('Kit')).little.bolts === 5);
  await phone.click('[data-little]'); await phone.waitForSelector('.homepg'); await phone.evaluate(() => { LH.st().bolts = 6; LH.save(); }); await phone.open(); await phone.synced();
  const id = (await tablet.kid('Kit')).id; await tablet.open('little/?p=' + id); await tablet.waitForSelector('.homepg', { timeout: 9000 }); ok('the preschool page opens with the newest copy', (await tablet.kid('Kit')).little.bolts === 6, (await tablet.kid('Kit')).little.bolts);

  // No internet.
  base.close(); await tablet.open(); await tablet.waitForSelector('#boomlab'); await tablet.waitForFunction(() => /when online/.test(document.querySelector('#syncline').textContent)); await tablet.click('[data-stop="math"]'); ok('everything still works with no internet', !(await tablet.$('#boomlab')));
  ok('no page errors', !errors.length, errors.join(' | '));
} catch (e) { failed++; console.error('  FAIL threw:', e.message.slice(0, 400), errors.join(' | ')); }
finally { await b.close(); site.close(); try { base.close(); } catch { /* closed already */ } }
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
