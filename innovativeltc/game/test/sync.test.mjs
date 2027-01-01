/* Device sync: two pretend devices and a pretend database. The thing being
   protected is a kid's progress, so most of these are about not losing it.
   Run: node test/sync.test.mjs */
import assert from 'node:assert/strict';
import { newCode, readCode, showCode, makeSync, blankState, decide, includes, fingerprint } from '../js/sync.js';
import { newProfile, normalizeProfile } from '../js/storage.js';
import { recordAttempt } from '../js/engine.js';
import { fakebase } from './fakebase.mjs';

let passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; } catch (e) { console.error(`FAIL: ${name}\n  ${e.message}`); process.exitCode = 1; } };
const play = (h, n = 5) => { for (let i = 0; i < n; i++) recordAttempt(h.mastery, { skill: 'mult_hard', fact: '7*8', correct: true, ms: 3000 }); h.records.fightsWon += 1; return h; };
let serial = 0;
const hero = name => normalizeProfile({ ...newProfile(name, '\u{1F409}', 3), id: `p17900000${100000 + serial++}` });

function family(version = '2027-01-01.1') {
  const base = fakebase();
  const code = newCode();
  const device = (v = version) => {
    const d = { list: [], free: true, state: blankState(code) };
    d.io = { heroes: () => d.list, canReplace: () => d.free, put: h => { const i = d.list.findIndex(x => x.id === h.id); if (i < 0) d.list.push(h); else d.list[i] = h; } };
    d.api = makeSync({ url: 'https://x.test', version: v, normalize: normalizeProfile, fetch: base.fetch });
    d.sync = () => d.api.syncAll(d.state, d.io);
    d.get = id => d.list.find(h => h.id === id);
    return d;
  };
  return { base, code, device };
}
const tries = h => h.mastery.skills.mult_hard.attempts;

await test('a code survives being typed sloppily, and a wrong one is refused', () => {
  const c = newCode();
  assert.equal(readCode(` ${showCode(c).toLowerCase()} `), c);
  assert.equal(readCode(c.slice(1)), null);
  assert.equal(readCode(`0${c.slice(1)}`), null);
  assert.equal(new Set(Array.from({ length: 200 }, () => newCode())).size, 200);
});

await test('a hero made on one device appears on the other, whole', async () => {
  const f = family(), a = f.device(), b = f.device();
  const h = play(hero('Ann'), 12); a.list.push(h);
  await a.sync(); const r = await b.sync();
  assert.deepEqual(r.pulled, [h.id]);
  assert.equal(fingerprint(b.get(h.id)), fingerprint(h));
});

await test('progress goes back and forth', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h);
  await a.sync(); await b.sync();
  play(b.get(h.id), 7); await b.sync(); await a.sync(); assert.equal(tries(a.get(h.id)), 7);
  play(a.get(h.id), 3); await a.sync(); await b.sync(); assert.equal(tries(b.get(h.id)), 10);
});

await test('nothing is written when nothing changed', async () => {
  const f = family(), a = f.device(); a.list.push(hero('Ann')); await a.sync();
  const w = f.base.writes; await a.sync(); await a.sync(); assert.equal(f.base.writes, w);
});

await test('nothing readable is stored online: no name, no code', async () => {
  const f = family(), a = f.device(); a.list.push(hero('Zebediah')); await a.sync();
  const all = JSON.stringify(f.base.db);
  assert.ok(!all.includes('Zebediah') && !all.includes(f.code) && !all.includes('mastery'));
});

await test('another family, or a mistyped code, sees nothing', async () => {
  const f = family(), a = f.device(); a.list.push(hero('Ann')); await a.sync();
  assert.deepEqual(await a.api.readAll(newCode()), {});
});

await test('played on both while apart: it asks, and changes neither', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync(); await b.sync();
  play(a.get(h.id), 4); a.get(h.id).mastery.skills.add_small.attempts = 9; play(b.get(h.id), 6);
  await a.sync(); const r = await b.sync();
  assert.equal(r.ask.length, 1); assert.equal(tries(b.get(h.id)), 6); await a.sync(); assert.equal(tries(a.get(h.id)), 4);
  const w = f.base.writes; await b.api.quickSave(b.state, play(b.get(h.id), 1)); assert.equal(f.base.writes, w, 'saving waits for the choice');
});

for (const keep of ['here', 'online']) await test(`choosing "${keep}" reaches both devices and backs up the other`, async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync(); await b.sync();
  play(a.get(h.id), 4); a.get(h.id).mastery.skills.add_small.attempts = 9; play(b.get(h.id), 6); await a.sync();
  const { ask: [c] } = await b.sync(); b.api.choose(b.state, c, keep, b.io); await b.sync(); await a.sync();
  const want = keep === 'here' ? 6 : 4;
  assert.equal(tries(a.get(h.id)), want); assert.equal(tries(b.get(h.id)), want);
  assert.equal(tries(b.state.backups[0].hero), keep === 'here' ? 4 : 6);
  assert.equal((await b.sync()).ask.length, 0);
});

await test('a hero copied by backup file joins up without asking when one copy is just older', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = play(hero('Ann'), 5); a.list.push(h);
  b.list.push(normalizeProfile(structuredClone(h))); play(b.get(h.id), 5);
  await a.sync(); const r = await b.sync(); assert.equal(r.ask.length, 0); await a.sync(); assert.equal(tries(a.get(h.id)), 10);
});

await test('two devices saving at once: the slower one is refused, then catches up', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync(); await b.sync();
  play(a.get(h.id), 2); await a.api.quickSave(a.state, a.get(h.id));
  const mine = structuredClone(a.get(h.id)); b.io.put(play(mine, 3));
  assert.equal(await b.api.quickSave(b.state, b.get(h.id)), false);
  await b.sync(); await a.sync(); assert.equal(tries(a.get(h.id)), 5);
});

await test('a newer copy waits while a run is going', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync(); await b.sync();
  play(a.get(h.id), 5); await a.sync(); b.free = false; const live = b.get(h.id);
  const r = await b.sync(); assert.ok(r.waiting); assert.equal(b.get(h.id), live); assert.equal(tries(live), 0);
  b.free = true; await b.sync(); assert.equal(tries(b.get(h.id)), 5);
});

await test('offline changes nothing and loses nothing', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync();
  f.base.offline = true; play(h, 5); await assert.rejects(a.sync()); await assert.rejects(a.api.quickSave(a.state, h)); assert.equal(tries(h), 5);
  f.base.offline = false; await a.sync(); await b.sync(); assert.equal(tries(b.get(h.id)), 5);
});

await test('an answer lost on the way back does not cause a false choice', async () => {
  const f = family(), a = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync(); play(h, 2);
  const before = structuredClone(a.state); await a.api.quickSave(a.state, h); a.state = before;      // saved, but this device never heard
  play(h, 2); const r = await a.sync(); assert.equal(r.ask.length, 0); assert.deepEqual(r.pushed, [h.id]);
});

await test('an older game never touches a hero saved by a newer one', async () => {
  const f = family(), a = f.device('2027-02-10.1'), b = f.device('2027-02-09.12'); const h = hero('Ann'); a.list.push(h); await a.sync();
  const w = f.base.writes; const r = await b.sync(); assert.ok(r.update); assert.equal(b.list.length, 0); assert.equal(f.base.writes, w);
});

await test('a grown-up\'s change on one device survives play on the other', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync(); await b.sync();
  play(b.get(h.id), 5); await b.sync();
  a.get(h.id).grade = 4; a.get(h.id).prefs.drills = false; await a.sync(); await b.sync();
  for (const d of [a, b]) { assert.equal(d.get(h.id).grade, 4); assert.equal(d.get(h.id).prefs.drills, false); assert.equal(tries(d.get(h.id)), 5); }
});

await test('deleting on one device leaves the others alone, and it does not come back', async () => {
  const f = family(), a = f.device(), b = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync(); await b.sync();
  a.list = []; a.state.removed[h.id] = true; delete a.state.heroes[h.id]; await a.sync(); await b.sync();
  assert.equal(a.list.length, 0); assert.equal(b.list.length, 1);
});

await test('a damaged record is skipped and never overwritten', async () => {
  const f = family(), a = f.device(); const h = hero('Ann'); a.list.push(h); await a.sync();
  const folder = Object.keys(f.base.db)[0]; f.base.db[folder][h.id].ct = 'AAAA'; f.base.db[folder][h.id].rev = 5; play(h, 1);
  await a.sync(); assert.equal(f.base.db[folder][h.id].rev, 5); assert.equal(tries(h), 1);
});

await test('giving up on a run is not progress, so it never forces a choice', () => {
  const h = hero('Ann'), x = structuredClone(h); x.records.runs += 3; assert.ok(includes(h, x));
  assert.equal(decide(x, { rev: 1, print: 'old' }, { rev: 2, hero: play(structuredClone(h), 2) }).do, 'pull');
});

await test('the rules refuse deletes, skipped revisions, extra fields and listing families', () => {
  const b = fakebase(), F = 'a'.repeat(40), id = 'p1790000000001', ok = { rev: 1, iv: 'A'.repeat(16), ct: 'x' };
  assert.ok(b.mayWrite(F, id, ok)); b.db[F] = { [id]: ok };
  for (const bad of [null, ok, { ...ok, rev: 3 }, { ...ok, rev: 2, name: 'x' }, { ...ok, rev: 2, iv: 'A' }, { rev: 2 }]) assert.ok(!b.mayWrite(F, id, bad), JSON.stringify(bad));
  assert.ok(b.mayWrite(F, id, { ...ok, rev: 2 })); assert.ok(!b.mayWrite('short', id, ok)); assert.ok(!b.mayWrite(F, 'x1', ok));
  assert.ok(b.mayRead(F)); assert.ok(!b.mayRead('short')); assert.equal(b.handle('GET', '/runebreaker.json')[0], 401);
});

console.log(`${passed} sync tests passed`);
