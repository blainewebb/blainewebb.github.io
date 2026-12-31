/* Treasure: pets and gear found in the tall grass (sparkles) and dropped by
   wild monsters. Five rarities. Pets tag along and carry a small perk; gear
   is worn by a character and is for looks. Everything found goes in the
   treasure book. Pure data and rules here; the screens are in main.js. */

/* Odds per find. Aimed at "rare but reachable": at a guess of about five
   finds a day of play, legendary turns up every couple of weeks and mythic
   a few times a season. Uncommon takes whatever is left. */
export const RARITIES = [
  { id: 'uncommon',  name: 'Uncommon',  weight: 62.8, dupGold: 5 },
  { id: 'rare',      name: 'Rare',      weight: 26,   dupGold: 10 },
  { id: 'epic',      name: 'Epic',      weight: 9,    dupGold: 20 },
  { id: 'legendary', name: 'Legendary', weight: 1.6,  dupGold: 40 },
  { id: 'mythic',    name: 'Mythic',    weight: 0.6,  dupGold: 80 },
];
export const RARITY_BY_ID = Object.fromEntries(RARITIES.map(r => [r.id, r]));
export const RARITY_RANK = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));
/** Epic and up are locked: one maths problem at the kid's level opens them. */
export const LOCKED_FROM = 'epic';

/* Pet perks are kept small on purpose: the soak run is balanced to about
   four runs in five for flawless play, and a pet must not undo that.
     gold   extra gold after each won fight
     heal   health back after each won fight
     energy extra energy at the start of each fight
     catch  added to the catch chance
   Pets also fight. Each has its own health, no two alike (hp), and after
   every right answer nips the foe for a small share of its full health, by
   rarity (PET_BITE). Now and then a monster goes for the pet instead of the
   hero; at 0 it rests until the next floor. */
const pet = (id, name, art, rarity, hp, perk, season = null) => ({ id, kind: 'pet', name, art, rarity, hp, perk, season });

export const PET_BITE = { uncommon: 0.02, rare: 0.025, epic: 0.03, legendary: 0.04, mythic: 0.05 };
/** How often an attack goes for the pet, while it is up. */
export const PET_TARGET_CHANCE = 0.25;
const gear = (id, name, art, rarity, season = null) => ({ id, kind: 'gear', name, art, rarity, season });

export const ITEMS = [
  pet('hamster',  'Hamster',     '\u{1F439}', 'uncommon', 10, { gold: 3 }),
  pet('bunny',    'Bunny',       '\u{1F430}', 'uncommon', 12, { heal: 1 }),
  pet('turtle',   'Turtle',      '\u{1F422}', 'uncommon', 15, { heal: 1 }),
  pet('chick',    'Chick',       '\u{1F424}', 'uncommon', 9, { gold: 3 }),
  pet('hedgehog', 'Hedgehog',    '\u{1F994}', 'rare', 17, { heal: 2 }),
  pet('penguin',  'Penguin',     '\u{1F427}', 'rare', 18, { energy: 1 }),
  pet('fox',      'Fox Kit',     '\u{1F98A}', 'rare', 16, { gold: 6 }),
  pet('owl',      'Owl',         '\u{1F989}', 'epic', 20, { catch: 0.06 }),
  pet('otter',    'Otter',       '\u{1F9A6}', 'epic', 22, { heal: 3 }),
  pet('koala',    'Koala',       '\u{1F428}', 'epic', 24, { energy: 1, gold: 4 }),
  pet('unicorn',  'Unicorn',     '\u{1F984}', 'legendary', 28, { energy: 2 }),
  pet('lion',     'Lion Cub',    '\u{1F981}', 'legendary', 31, { heal: 4, gold: 6 }),
  pet('dragon',   'Star Dragon', '\u{1F409}', 'mythic', 40, { energy: 2, catch: 0.1 }),
  pet('whale',    'Sky Whale',   '\u{1F40B}', 'mythic', 45, { heal: 5, gold: 10 }),
  pet('polarcub', 'Polar Cub',   '\u{1F43B}\u200D\u2744\uFE0F', 'epic', 26, { energy: 1, catch: 0.04 }, 'winter'),

  gear('cap',      'Ball Cap',        '\u{1F9E2}', 'uncommon'),
  gear('scarf',    'Scarf',           '\u{1F9E3}', 'uncommon'),
  gear('bow',      'Bow',             '\u{1F380}', 'uncommon'),
  gear('mittens',  'Mittens',         '\u{1F9E4}', 'uncommon'),
  gear('tophat',   'Top Hat',         '\u{1F3A9}', 'rare'),
  gear('shades',   'Cool Shades',     '\u{1F576}️', 'rare'),
  gear('helmet',   'Rescue Helmet',   '⛑️', 'rare'),
  gear('gradcap',  'Thinking Cap',    '\u{1F393}', 'epic'),
  gear('clover',   'Lucky Clover',    '\u{1F340}', 'epic'),
  gear('flame',    'Fire Aura',       '\u{1F525}', 'epic'),
  gear('crown',    'Crown',           '\u{1F451}', 'legendary'),
  gear('star',     'Star Aura',       '⭐',    'legendary'),
  gear('rainbow',  'Rainbow Aura',    '\u{1F308}', 'mythic'),
  gear('diamond',  'Diamond',         '\u{1F48E}', 'mythic'),
  gear('snowflake','Snowflake Charm', '❄️', 'rare', 'winter'),
  gear('treehat',  'Christmas Tree Hat', '\u{1F384}', 'epic', 'winter'),
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));

/** Items that can turn up now: everything plus this season's extras. */
export function itemsInSeason(season) {
  return ITEMS.filter(i => !i.season || i.season === season);
}

export function rollRarity(rng) {
  const total = RARITIES.reduce((s, r) => s + r.weight, 0);
  let x = rng() * total;
  for (const r of RARITIES) { x -= r.weight; if (x < 0) return r.id; }
  return RARITIES[0].id;
}

/** One find: a rarity, then an item of it. Unowned items are favoured three
    to one, so a collection fills rather than repeating the same hamster. */
export function rollFind(rng, { season = null, owned = {} } = {}) {
  const rarity = rollRarity(rng);
  const pool = itemsInSeason(season).filter(i => i.rarity === rarity);
  const weighted = pool.flatMap(i => (owned[i.id] ? [i] : [i, i, i]));
  return weighted[Math.floor(rng() * weighted.length)];
}

export const isLocked = item => RARITY_RANK[item.rarity] >= RARITY_RANK[LOCKED_FROM];

/** The active pet's perks, all zero when there is none. */
export function petPerks(profile) {
  const it = ITEM_BY_ID[profile?.pet];
  const p = (it && it.kind === 'pet' && profile.finds?.[it.id]) ? it.perk : {};
  return { gold: p.gold || 0, heal: p.heal || 0, energy: p.energy || 0, catch: p.catch || 0 };
}

/** The pet that is with this hero, or null. */
export function petOf(profile) {
  const it = ITEM_BY_ID[profile?.pet];
  return it && it.kind === 'pet' && profile.finds?.[it.id] ? it : null;
}

/** What one nip does to a foe with this much full health. */
export function petBite(item, foeMaxHp) {
  return Math.max(1, Math.round(foeMaxHp * PET_BITE[item.rarity]));
}

export function perkText(perk) {
  const bits = [];
  if (perk.gold) bits.push(`+${perk.gold} gold after each win`);
  if (perk.heal) bits.push(`+${perk.heal} health after each win`);
  if (perk.energy) bits.push(`+${perk.energy} energy at the start of each fight`);
  if (perk.catch) bits.push(`+${Math.round(perk.catch * 100)}% catch chance`);
  return bits.join(', ');
}

/** Record a find. Returns { item, isNew, dupGold }. */
export function addFind(profile, item) {
  profile.finds = profile.finds || {};
  const isNew = !profile.finds[item.id];
  profile.finds[item.id] = (profile.finds[item.id] || 0) + 1;
  return { item, isNew, dupGold: isNew ? 0 : RARITY_BY_ID[item.rarity].dupGold };
}

/** The gear a character wears, or null. */
export function gearFor(profile, charId) {
  const it = ITEM_BY_ID[profile?.gear?.[charId]];
  return it && it.kind === 'gear' && profile.finds?.[it.id] ? it : null;
}
