// Webb Academy sync: pretend devices and a pretend database. Mostly about never losing or double counting a medal.
// Run: node tests/sync.test.mjs
import assert from 'node:assert/strict';
import { fakebase } from '../../game/test/fakebase.mjs';
await import('../js/sync.js');
const A = globalThis.AcademySync;
let passed = 0;
const test = async (n, f) => { try { await f(); passed++; } catch (e) { console.error(`FAIL: ${n}\n  ${e.message}`); process.exitCode = 1; } };
const clone = v => JSON.parse(JSON.stringify(v));
let serial = 0, tick = 0;
const stamp = () => new Date(1798800000000 + ++tick * 1000).toISOString();
const kid = (nick, more) => ({ id: `p${(++serial).toString(36)}x`, nick, avatar: '🦊', grades: { math: 4, english: 4, reading: 4 }, medals: 0, earned: 0, streak: 0, best: 0, days: {}, owned: { pets: [], chars: [], bonus: [] }, activePet: null, charAv: null, bg: null, gallery: [], chess: {}, meteor: {}, requests: [], createdAt: 'x', ...more });
function family() {
  const base = fakebase(), code = A.newCode(), net = { drop: () => false };
  const device = () => {
    const d = { db: { v: 2, profiles: {}, order: [], current: null, pin: '1234', rewards: null, unlockAll: false }, free: true, saved: null };
    const fetch = async (u, i = {}) => { const r = await base.fetch(u, i); if ((i.method === 'PUT') && net.drop()) throw new TypeError('lost'); return r; };
    d.x = A.make({ url: 'https://x.test', fetch, store: { get: () => d.saved && clone(d.saved), set: s => { d.saved = s && clone(s); } }, dev: { db: () => d.db, save() { d.db = clone(d.db); }, canReplace: () => d.free } });
    d.x.start(code);
    d.add = p => { d.db.profiles[p.id] = p; d.db.order.push(p.id); return p.id; };
    d.get = id => d.db.profiles[id]; d.sync = () => d.x.syncAll();
    d.earn = (id, n) => { const p = d.get(id); p.medals += n; p.earned += n; }; d.spend = (id, n) => { d.get(id).medals -= n; };
    return d;
  };
  return { base, code, net, device };
}
const pair = async (more) => { const f = family(), a = f.device(), b = f.device(), id = a.add(kid('Zed', more)); await a.sync(); await b.sync(); return { f, a, b, id }; };
const settle = async (...ds) => { for (let i = 0; i < 2; i++) for (const d of ds) await d.sync(); };

await test('a player appears on the other device, whole, with nothing readable online', async () => {
  const { f, a, b, id } = await pair({ medals: 7, earned: 9, nick: 'Zebediah' });
  assert.deepEqual(b.get(id), a.get(id)); const all = JSON.stringify(f.base.db); assert.ok(!all.includes('Zebediah') && !all.includes(f.code));
});
await test('medals earned on one and spent on the other both count', async () => {
  const { a, b, id } = await pair({ medals: 10, earned: 10 });
  a.earn(id, 5); b.spend(id, 8); b.get(id).owned.pets.push({ id: 'pet1', type: 'fox', name: 'Rex', at: 10 }); await settle(a, b);
  for (const d of [a, b]) { assert.equal(d.get(id).medals, 7); assert.equal(d.get(id).earned, 15); assert.equal(d.get(id).owned.pets[0].name, 'Rex'); }
});
await test('stops, chess, pets, critters and requests from both are kept', async () => {
  const { a, b, id } = await pair();
  const p = a.get(id), q = b.get(id);
  p.days = { 1: { math: { done: true, medal: 2, at: stamp() } } }; q.days = { 1: { math: { done: true, medal: 3, at: stamp() }, draw: { done: true, medal: 1, at: stamp() } } };
  p.chess = { k1: { tries: 2, hints: 0, solved: true } }; q.chess = { k1: { tries: 1, hints: 1, solved: false }, k2: { tries: 0, hints: 0, solved: true } };
  p.arcade = { bank: 900000, got: ['bear'], facts: { 'm:6:7': [1, 2] }, gems: 3, today: { d: '2027-01-01', ms: 1000 } }; q.arcade = { bank: 600000, got: ['seal'], facts: { 'm:6:7': [4, 0] }, gems: 5, today: { d: '2027-01-01', ms: 500 } };
  p.requests = [{ id: 'r1', status: 'pending', cost: 5, at: stamp() }]; q.owned.chars = ['ninja'];
  await settle(a, b); assert.deepEqual(a.get(id), b.get(id)); const z = a.get(id);
  assert.equal(z.days[1].math.medal, 3); assert.ok(z.days[1].draw.done); assert.deepEqual(z.chess.k1, { tries: 3, hints: 1, solved: true }); assert.ok(z.chess.k2.solved);
  assert.deepEqual(z.arcade.got.sort(), ['bear', 'seal']); assert.equal(z.arcade.bank, 900000, 'the ten starting minutes count once'); assert.deepEqual(z.arcade.facts['m:6:7'], [5, 2]); assert.equal(z.arcade.today.ms, 1500);
  assert.equal(z.requests.length, 1); assert.deepEqual(z.owned.chars, ['ninja']);
});
await test('a grown-up\'s answer on one device reaches the other', async () => {
  const { a, b, id } = await pair({ medals: 5, requests: [{ id: 'r1', status: 'pending', cost: 5, at: 'a' }] });
  b.get(id).requests[0].status = 'denied'; b.get(id).medals += 5; a.earn(id, 2); await settle(b, a);
  assert.equal(a.get(id).requests[0].status, 'denied'); assert.equal(a.get(id).medals, 12);
});
await test('rewards and limits are shared, the PIN is not', async () => {
  const { a, b } = await pair(); a.db.rewards = [{ id: 'w1', title: 'Movie', cost: 20 }]; a.db.arcadeCap = 45; a.db.pin = '9999'; await settle(a, b);
  assert.equal(b.db.rewards[0].title, 'Movie'); assert.equal(b.db.arcadeCap, 45); assert.equal(b.db.pin, '1234');
  b.db.rewards = [{ id: 'w1', title: 'Movie', cost: 30 }]; a.db.rewards.push({ id: 'w2', title: 'Ice cream', cost: 5 }); await settle(a, b);
  assert.deepEqual(a.db.rewards.map(r => [r.title, r.cost]), [['Movie', 30], ['Ice cream', 5]]); assert.deepEqual(a.db.rewards, b.db.rewards);
});
await test('a lost answer does not count medals twice', async () => {
  const { f, a, b, id } = await pair({ medals: 10, earned: 10 });
  a.earn(id, 5); f.net.drop = () => true; await assert.rejects(a.sync()); f.net.drop = () => false;
  a.earn(id, 1); await settle(a, b); assert.equal(a.get(id).medals, 16); assert.equal(b.get(id).medals, 16);
  a.earn(id, 5); f.net.drop = () => true; await assert.rejects(a.sync()); f.net.drop = () => false;
  await b.sync(); b.earn(id, 2); await b.sync(); a.earn(id, 1); await settle(a, b); assert.equal(a.get(id).medals, 24); assert.equal(b.get(id).medals, 24);
});
await test('earning the same number on both devices counts twice, because it was earned twice', async () => {
  const { a, b, id } = await pair({ medals: 10, earned: 10 }); a.earn(id, 3); b.earn(id, 3); await settle(a, b); assert.equal(a.get(id).medals, 16); assert.equal(b.get(id).medals, 16);
});
await test('hundreds of random days: every medal is counted once', async () => {
  let s = Number(process.env.SEED || 12345); const rnd = n => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  for (let round = 0; round < Number(process.env.ROUNDS || 40); round++) {
    const { f, a, b, id } = await pair({ medals: 50, earned: 50 }), c = f.device(); let medals = 50, earned = 50, pets = 0; f.net.drop = () => rnd(4) === 0;
    for (let i = 0; i < 40; i++) {
      const d = [a, b, c][rnd(3)]; if (!d.get(id)) { await d.sync().catch(() => { }); continue; }
      const k = rnd(6), n = 1 + rnd(5);
      if (k < 2) { d.earn(id, n); medals += n; earned += n; } else if (k === 2 && d.get(id).medals >= 20) { d.spend(id, 3); medals -= 3; d.get(id).owned.pets.push({ id: `pet${++pets}`, at: 1 }); }
      else if (k === 3) { d.free = rnd(3) > 0; await d.sync().catch(() => { }); d.free = true; } else if (k === 4) await d.x.quickSave(id).catch(() => { }); else await d.sync().catch(() => { });
    }
    f.net.drop = () => false; await settle(a, b, c); await settle(a, b, c);
    for (const d of [a, b, c]) { assert.equal(d.get(id).medals, medals, `round ${round}`); assert.equal(d.get(id).earned, earned); assert.equal(d.get(id).owned.pets.length, pets); }
  }
});
await test('the same kid added on two devices can be put together', async () => {
  const f = family(), a = f.device(), b = f.device(), i1 = a.add(kid('Zed', { medals: 10, earned: 12, owned: { pets: [{ id: 'petA', at: 1 }], chars: [], bonus: [] } })), i2 = b.add(kid('zed', { medals: 4, earned: 4, owned: { pets: [{ id: 'petB', at: 1 }], chars: [], bonus: [] } }));
  await a.sync(); const on = (await b.x.readAll(f.code))[i1]; b.x.combine(i2, on); await settle(b, a);
  for (const d of [a, b]) { assert.deepEqual(Object.keys(d.db.profiles), [i1]); assert.deepEqual(d.db.order, [i1]); assert.equal(d.get(i1).medals, 14); assert.equal(d.get(i1).owned.pets.length, 2); }
});
await test('a device set up from a backup joins without doubling anything', async () => {
  const f = family(), a = f.device(), b = f.device(), id = a.add(kid('Zed', { medals: 10, earned: 12 })); b.add(clone(a.get(id))); a.earn(id, 3);
  await settle(a, b); assert.equal(a.get(id).medals, 13); assert.equal(b.get(id).medals, 13);
});
await test('drawings arrive on the other device, one at a time, and are sent once', async () => {
  const { f, a, b, id } = await pair(); const img = 'data:image/jpeg;base64,' + 'A'.repeat(60000);
  a.get(id).gallery.unshift({ day: 1, title: 'Fox', img, at: stamp() }); await a.sync(); await b.sync(); assert.equal(b.get(id).gallery[0].img, undefined); assert.equal(await b.x.drawings(), 0, 'not sent yet');
  await a.x.drawings(); assert.equal(await b.x.drawings(), 1); assert.equal(b.get(id).gallery[0].img, img); const w = f.base.writes; await a.x.drawings(); await b.x.drawings(); assert.equal(f.base.writes, w);
  b.get(id).gallery.unshift({ day: 2, title: 'Bear', img, at: stamp() }); await settle(b, a); assert.deepEqual(a.get(id).gallery.map(g => g.title), ['Bear', 'Fox']); assert.equal(a.get(id).gallery[1].img, img, 'its own picture is still there');
});
await test('a game in progress is never half of each', async () => {
  const { a, b, id } = await pair(); a.get(id).games = { town: { save: { slot: 'AAA', current: '1' }, done: {} } }; b.get(id).games = { town: { save: { slot: 'BBB', current: '2' }, done: {} } };
  await settle(a, b); assert.ok([['AAA', '1'], ['BBB', '2']].some(([s, c]) => a.get(id).games.town.save.slot === s && a.get(id).games.town.save.current === c)); assert.deepEqual(a.get(id), b.get(id));
});
await test('preschool rounds and letters add up', async () => {
  const L = () => ({ games: { ramp: { lv: 1, hist: [1], log: [1], rounds: 2, last: 5, top: 1 } }, letters: { a: { n: 3, run: 1 } }, bolts: 4 }); const { a, b, id } = await pair({ little: L() });
  for (const [d, n] of [[a, 1], [b, 2]]) { const l = d.get(id).little; l.bolts += n; l.games.ramp.rounds += n; l.letters.a.n += n; } a.get(id).little.games.ramp.lv = 3; a.get(id).little.games.ramp.top = 3;
  await settle(a, b); const l = b.get(id).little; assert.equal(l.bolts, 7); assert.equal(l.games.ramp.rounds, 5); assert.equal(l.letters.a.n, 6); assert.equal(l.games.ramp.top, 3);
});
await test('a newer copy waits while the kid is in the middle of something', async () => {
  const { a, b, id } = await pair(); a.earn(id, 5); await a.sync(); b.free = false; b.earn(id, 2); const live = b.get(id); const r = await b.sync();
  assert.ok(r.waiting); assert.equal(b.get(id), live); b.free = true; await settle(b, a); assert.equal(a.get(id).medals, 7); assert.equal(b.get(id).medals, 7);
});
await test('nothing is written when nothing changed, and deleting stays on one device', async () => {
  const { f, a, b, id } = await pair(); await settle(a, b); const w = f.base.writes; await settle(a, b); assert.equal(f.base.writes, w);
  a.x.forget(id); delete a.db.profiles[id]; a.db.order = []; await settle(a, b); assert.equal(Object.keys(a.db.profiles).length, 0); assert.ok(b.get(id));
});
await test('resetting a player resets them everywhere', async () => {
  const { a, b, id } = await pair({ medals: 30, earned: 40, days: { 1: { math: { done: true, medal: 3 } } } }); Object.assign(a.get(id), { medals: 0, earned: 0, days: {} }); await settle(a, b);
  assert.equal(b.get(id).medals, 0); assert.deepEqual(b.get(id).days, {});
});
await test('a wrong code finds nobody, and Runebreaker\'s own code is recognized', async () => {
  const f = family(), a = f.device(); a.add(kid('Zed')); await a.sync(); assert.deepEqual(await a.x.readAll(A.newCode()), {}); assert.equal(await a.x.usedByGame(f.code), false);
  const G = await import('../../game/js/sync.js'); const g = G.makeSync({ url: 'https://x.test', version: '1', normalize: x => x, fetch: f.base.fetch });
  await g.syncAll(G.blankState(f.code), { heroes: () => [{ id: 'p1790000000001', mastery: { skills: {} } }], canReplace: () => true, put() { } }); assert.equal(await a.x.usedByGame(f.code), true);
  assert.equal(Object.values(await a.x.readAll(f.code)).filter(d => d.id !== 'family').length, 1, 'the two games never see each other\'s records');
});
console.log(`${passed} academy sync tests passed`);
