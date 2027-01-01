/* A new find is never put on by accident. The treasure screen opens under a
   finger that is still on the arrow pad, so lifting it must not count as a tap.
   Run: PORT=8124 node test/gear.test.mjs [folder for screenshots] */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)); }
const URL = `http://127.0.0.1:${process.env.PORT || 8124}/index.html?season=none&event=none`;
let passed = 0, failed = 0;
const ok = (n, c, x = '') => { if (c) { passed++; console.log(`  ok  ${n}`); } else { failed++; console.error(`  FAIL ${n} ${x}`); } };
const b = await chromium.launch(); const errors = [];
try {
  for (const [name, w, h] of [['big iPhone', 430, 830], ['iPad', 820, 1180], ['tablet held sideways', 1280, 740]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    // A way in, for this test only: put a chosen find one step away.
    await c.route('**/js/main.js', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: `${await res.text()}\nwindow.__t = { profile: () => profile, put(id) { const a = run.area; for (const [d, x, y] of [['0,-1', 0, -1], ['1,0', 1, 0], ['-1,0', -1, 0], ['0,1', 0, 1]]) { const nx = a.pos.x + x, ny = a.pos.y + y; if (walkableAt(a, nx, ny) && !objectAt(a, nx, ny)) { a.sparkles = [nx + ',' + ny]; window.__want = id; return d; } } } };` }); });
    await c.route('**/js/treasure.js', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/export function rollFind\(([^)]*)\) \{/, 'export function rollFind($1) { if (window.__want) return ITEM_BY_ID[window.__want];') }); });
    const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(e.message));
    await p.goto(URL, { waitUntil: 'networkidle' }); await p.fill('#newName', 'Ann'); await p.click('.newprof .grade[data-grade="3"]'); await p.click('#createProfile'); await p.click('#startRun'); await p.waitForSelector('#world');
    const cdp = await c.newCDPSession(p); const worn = () => p.evaluate(() => Object.keys(window.__t.profile().gear || {}).length);
    // Press an arrow with a finger placed anywhere on it, and lift it where a button of the new screen now is.
    const step = async id => { const d = await p.evaluate(i => window.__t.put(i), id); const box = await p.locator(`.dk[data-d="${d}"]`).boundingBox(); const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await p.waitForSelector('.find'); return at; };
    await step('cap');
    const btn = await p.locator('#wearGear').boundingBox(); const spot = { x: btn.x + btn.width / 2, y: btn.y + btn.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(80);
    ok(`${name}: lifting the finger does not put it on`, (await worn()) === 0 && !!(await p.$('.find')));
    await p.touchscreen.tap(spot.x, spot.y); ok(`${name}: a quick second tap does not either`, (await worn()) === 0);
    if (process.argv[2] && name === 'big iPhone') await p.screenshot({ path: `${process.argv[2]}/find.png` });
    await p.waitForTimeout(900); ok(`${name}: the main button saves it for later`, /later/i.test(await p.innerText('#cont'))); await p.tap('#cont'); await p.waitForSelector('#world'); ok(`${name}: saved, not worn`, (await worn()) === 0 && (await p.evaluate(() => window.__t.profile().finds.cap)) === 1);
    if (name !== 'big iPhone') { await c.close(); continue; }
    await step('scarf'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(900); await p.tap('#wearGear'); ok('choosing to wear it works', (await worn()) === 1);
    ok('and it can come straight off', !!(await p.$('#takeOff'))); await p.tap('#takeOff'); ok('taken off', (await worn()) === 0); await p.tap('#cont'); await p.waitForSelector('#world');
    await p.click('.camp-btn'); await p.click('#treasureBtn'); await p.waitForSelector('.treasure-book'); await p.click('[data-gear="cap"]'); ok('saved gear goes on later from Treasure', (await worn()) === 1); ok('Treasure says how to take it off', /Take off/.test(await p.innerText('[data-gear="cap"]'))); if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/book.png` }); await p.click('[data-gear="cap"]'); ok('and it comes off', (await worn()) === 0);
    await c.close();
  }
  ok('no page errors', !errors.length, errors.join(' | '));
} catch (e) { failed++; console.error('  FAIL threw:', e.message.slice(0, 300), errors.join(' | ')); }
finally { await b.close(); }
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
