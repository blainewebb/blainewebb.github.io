/* Treasure rules: the catalogue, the odds, locks, pets' perks and repeats. */
import assert from 'node:assert/strict';
import { RARITIES, RARITY_BY_ID, ITEMS, ITEM_BY_ID, itemsInSeason, rollRarity, rollFind, isLocked,
         petPerks, perkText, addFind, gearFor, petOf, petBite, PET_BITE } from '../js/treasure.js';
import { makeRng } from '../js/engine.js';
import { SEASONAL_MONSTERS, LEGENDARIES, MONSTER_BY_ID, TYPES, isNewYear } from '../js/data.js';
import { spawnEnemy } from '../js/engine.js';

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; }
  catch (e) { console.error(`FAIL: ${name}\n  ${e.message}`); process.exitCode = 1; }
};

test('every item has a unique id, a known rarity and a picture', () => {
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  for (const i of ITEMS) {
    assert.ok(RARITY_BY_ID[i.rarity], `${i.id} rarity ${i.rarity}`);
    assert.ok(i.art && i.name, i.id);
    assert.ok(i.kind === 'pet' || i.kind === 'gear', i.id);
  }
});

test('every rarity has at least one pet and one piece of gear', () => {
  for (const r of RARITIES) {
    assert.ok(ITEMS.some(i => i.rarity === r.id && i.kind === 'pet' && !i.season), `${r.id} pet`);
    assert.ok(ITEMS.some(i => i.rarity === r.id && i.kind === 'gear' && !i.season), `${r.id} gear`);
  }
});

test('no two items share a picture, so the book never shows twins', () => {
  assert.equal(new Set(ITEMS.map(i => i.art)).size, ITEMS.length);
});

test('the odds come out as designed: legendary and mythic are rare but real', () => {
  const rng = makeRng(7), n = 200000, count = {};
  for (let i = 0; i < n; i++) { const r = rollRarity(rng); count[r] = (count[r] || 0) + 1; }
  const total = RARITIES.reduce((s, r) => s + r.weight, 0);
  for (const r of RARITIES) {
    const want = r.weight / total, got = count[r.id] / n;
    assert.ok(Math.abs(got - want) < Math.max(0.004, want * 0.1), `${r.id}: ${got.toFixed(4)} vs ${want.toFixed(4)}`);
  }
  assert.ok(count.mythic > 0 && count.mythic < count.legendary && count.legendary < count.epic);
});

test('December extras only turn up in December', () => {
  const winter = ITEMS.filter(i => i.season === 'winter');
  assert.ok(winter.length >= 2);
  assert.ok(winter.every(i => !itemsInSeason(null).includes(i)));
  assert.ok(winter.every(i => itemsInSeason('winter').includes(i)));
  const rng = makeRng(3);
  for (let i = 0; i < 5000; i++) assert.ok(!rollFind(rng, { season: null }).season);
});

test('new things are favoured, so the book fills instead of repeating', () => {
  const rng = makeRng(11);
  const uncommon = ITEMS.filter(i => i.rarity === 'uncommon' && !i.season);
  const owned = Object.fromEntries(uncommon.slice(1).map(i => [i.id, 1]));
  let fresh = 0, n = 0;
  for (let i = 0; i < 20000; i++) {
    const it = rollFind(rng, { owned });
    if (it.rarity !== 'uncommon') continue;
    n++; if (it.id === uncommon[0].id) fresh++;
  }
  const even = 1 / uncommon.length;
  assert.ok(fresh / n > even * 1.8, `the one missing came up ${(fresh / n).toFixed(2)} of the time`);
});

test('epic and better are locked behind a problem; uncommon and rare are not', () => {
  for (const i of ITEMS) {
    const shouldLock = ['epic', 'legendary', 'mythic'].includes(i.rarity);
    assert.equal(isLocked(i), shouldLock, i.id);
  }
});

test('pet perks stay small, and only count for a pet that was actually found', () => {
  for (const i of ITEMS.filter(x => x.kind === 'pet')) {
    assert.ok((i.perk.energy || 0) <= 2 && (i.perk.heal || 0) <= 5 && (i.perk.gold || 0) <= 10 && (i.perk.catch || 0) <= 0.1, i.id);
    assert.ok(perkText(i.perk).length > 5, `${i.id} says what it does`);
  }
  const p = { pet: 'unicorn', finds: {} };
  assert.deepEqual(petPerks(p), { gold: 0, heal: 0, energy: 0, catch: 0 }, 'a pet never found gives nothing');
  p.finds.unicorn = 1;
  assert.equal(petPerks(p).energy, 2);
  assert.deepEqual(petPerks(null), { gold: 0, heal: 0, energy: 0, catch: 0 });
});

test('a repeat turns into gold, more for rarer things', () => {
  const p = {};
  const first = addFind(p, ITEM_BY_ID.hamster);
  assert.equal(first.isNew, true); assert.equal(first.dupGold, 0);
  const again = addFind(p, ITEM_BY_ID.hamster);
  assert.equal(again.isNew, false); assert.ok(again.dupGold > 0);
  assert.equal(p.finds.hamster, 2);
  assert.ok(addFind(p, ITEM_BY_ID.dragon).dupGold === 0 && addFind(p, ITEM_BY_ID.dragon).dupGold > again.dupGold);
});

test('gear is only worn if it was found', () => {
  assert.equal(gearFor({ gear: { mage: 'crown' }, finds: {} }, 'mage'), null);
  assert.equal(gearFor({ gear: { mage: 'crown' }, finds: { crown: 1 } }, 'mage').id, 'crown');
  assert.equal(gearFor({ gear: { mage: 'hamster' }, finds: { hamster: 1 } }, 'mage'), null, 'a pet is not a hat');
});

test('the Christmas movie characters are in the December set', () => {
  const names = SEASONAL_MONSTERS.filter(m => m.season === 'winter').map(m => m.name);
  for (const n of ['The Grinch', 'Max', 'Harry', 'Marv']) assert.ok(names.includes(n), n);
  assert.ok(SEASONAL_MONSTERS.find(m => m.name === 'The Grinch').boss, 'the Grinch is a boss');
});

test('every pet has its own health, and rarer pets have more', () => {
  const pets = ITEMS.filter(i => i.kind === 'pet');
  assert.equal(new Set(pets.map(i => i.hp)).size, pets.length, 'no two alike');
  const top = r => Math.max(...pets.filter(i => i.rarity === r).map(i => i.hp));
  const low = r => Math.min(...pets.filter(i => i.rarity === r).map(i => i.hp));
  for (let i = 1; i < RARITIES.length; i++) assert.ok(low(RARITIES[i].id) > top(RARITIES[i - 1].id), RARITIES[i].id);
});

test('a pet helps in a fight without winning it alone', () => {
  assert.equal(petOf({ pet: 'dragon', finds: {} }), null, 'only a pet that was found');
  assert.equal(petOf({ pet: 'dragon', finds: { dragon: 1 } }).hp, 40);
  assert.ok(petBite(ITEM_BY_ID.hamster, 20) >= 1, 'always at least one');
  for (const r of RARITIES) assert.ok(PET_BITE[r.id] <= 0.05, r.id);
});

test('legendaries: one for each type, four for New Year, all catchable and tougher', () => {
  const usual = LEGENDARIES.filter(l => !l.event);
  assert.deepEqual(usual.map(l => l.type).sort(), Object.keys(TYPES).sort());
  assert.equal(LEGENDARIES.filter(l => l.event === 'newyear').length, 4);
  // Against an ordinary monster of the same build, so armour does not muddy it.
  const total = l => { let hp = 0; for (let s = 1; s <= 200; s++) hp += spawnEnemy(makeRng(s), 3, { runes: ['+', '-'], level: 3, playerMaxHp: 50, legendary: l }).maxHp; return hp; };
  for (const l of LEGENDARIES) {
    assert.equal(MONSTER_BY_ID[l.id], l, `${l.id} can be caught`);
    const e = spawnEnemy(makeRng(5), 3, { runes: ['+', '-'], level: 3, playerMaxHp: 50, legendary: l });
    assert.equal(e.id, l.id); assert.ok(e.legendary && e.maxHp > 0 && e.art && e.name);
    assert.ok(total(l) > total({ ...l, hpW: 1.15 }) * 1.1, `${l.id} is tougher`);
  }
});

test('New Year is two days', () => {
  assert.ok(isNewYear(new Date(2026, 11, 31)) && isNewYear(new Date(2027, 0, 1)));
  assert.ok(!isNewYear(new Date(2026, 11, 30)) && !isNewYear(new Date(2027, 0, 2)));
  assert.ok(isNewYear(new Date(2026, 5, 1), 'newyear') && !isNewYear(new Date(2026, 11, 31), 'none'));
});

console.log(`${passed} treasure tests passed`);
