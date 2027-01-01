/* Runebreaker — keeping a hero the same on every device.

   One family, one code. The code is never sent anywhere: it is stretched into
   the name of the family's folder online and the key every hero is locked with
   (AES-GCM), so what is stored online cannot be read without it.

   Each hero online has a revision number. A device remembers the revision it
   last had, and the database refuses a save that is not exactly one higher
   (sync-rules.json), so an old device can never quietly overwrite newer
   progress. Nothing in this file touches the screen or localStorage. */

/** The family database, e.g. 'https://name-default-rtdb.firebaseio.com'.
    Empty means sync is switched off and its buttons stay hidden. */
export const SYNC_URL = 'https://family-games-4c3ae-default-rtdb.firebaseio.com';

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';   // nothing that looks like something else
const CODE_LENGTH = 16;
const HERO_ID = /^p\d{5,25}$/;
const BACKUPS_KEPT = 6;

/* -------------------------------------------------------------- the code -- */
export function newCode(crypto = globalThis.crypto) {
  let out = '';
  while (out.length < CODE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(32))) {
      // 240 is the largest multiple of 30 in a byte, so every letter is equally likely.
      if (b < 240 && out.length < CODE_LENGTH) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}
export const showCode = code => code.match(/.{1,4}/g).join('-');
/** What was typed, tidied up, or null if it cannot be a code. */
export function readCode(text) {
  const code = String(text || '').toUpperCase().replace(/[\s-]+/g, '');
  return code.length === CODE_LENGTH && [...code].every(c => ALPHABET.includes(c)) ? code : null;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const toB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function keysFor(code, crypto) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('runebreaker-sync-1'), iterations: 100000 }, raw, 512));
  const folder = [...bits.subarray(0, 20)].map(b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', bits.subarray(32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { folder, key };
}

/* ------------------------------------------------------ comparing heroes -- */
const sorted = v => (Array.isArray(v) ? v.map(sorted)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
/** A short fingerprint: the same hero always gives the same one. */
export function fingerprint(hero) {
  const s = JSON.stringify(sorted(hero));
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36);
}

/* Counts that only ever go up with play. Starting a run and giving up is left
   out on purpose: it would look like progress when nothing was done. */
function counts(h) {
  const out = {};
  for (const [id, r] of Object.entries(h.mastery?.skills || {})) out[`s.${id}`] = r.attempts || 0;
  for (const k of ['floorsBeaten', 'bossesFelled', 'fightsWon', 'wins', 'deepest', 'bestEndless', 'versusWins']) out[`r.${k}`] = h.records?.[k] || 0;
  out.caught = (h.caught || []).length;
  out.trophies = Object.keys(h.trophies || {}).length;
  out.finds = Object.values(h.finds || {}).reduce((s, n) => s + n, 0);
  return out;
}
/** True when a has everything b has: b is an earlier moment of the same hero. */
export function includes(a, b) {
  const ca = counts(a), cb = counts(b);
  return Object.keys(cb).every(k => (ca[k] || 0) >= cb[k]);
}

const settingsOf = h => ({ grade: h.grade, prefs: { ...h.prefs } });
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
/** Keep a grown-up's change (grade, timer, ceiling) made on the side that is not winning. */
function withSettings(winner, other, base) {
  if (!base?.settings) return winner;
  const s = base.settings;
  const out = { ...winner, prefs: { ...winner.prefs } };
  if (other.grade !== s.grade && winner.grade === s.grade) out.grade = other.grade;
  for (const k of new Set([...Object.keys(other.prefs || {}), ...Object.keys(s.prefs || {})])) {
    if (!same(other.prefs?.[k], s.prefs?.[k]) && same(winner.prefs?.[k], s.prefs?.[k])) out.prefs[k] = other.prefs?.[k];
  }
  return out;
}

/** What to do about one hero. base is what this device and the online copy last agreed on. */
export function decide(local, base, remote) {
  if (!remote) return { do: 'push', hero: local };
  if (base && remote.rev === base.rev) {
    return fingerprint(local) === base.print ? { do: 'nothing' } : { do: 'push', hero: local };
  }
  if (fingerprint(local) === fingerprint(remote.hero)) return { do: 'agree' };
  if (base && fingerprint(local) === base.print) return { do: 'pull', hero: remote.hero };
  if (includes(remote.hero, local)) return { do: 'pull', hero: withSettings(remote.hero, local, base) };
  if (includes(local, remote.hero)) return { do: 'push', hero: withSettings(local, remote.hero, base) };
  return { do: 'ask' };
}

/* ---------------------------------------------------------- app versions -- */
/** '2026-12-31.2' as something that sorts. */
const versionKey = v => String(v || '').split('.').map(p => p.padStart(4, '0')).join('.');
const newer = (a, b) => versionKey(a) > versionKey(b);

/* -------------------------------------------------------------- the sync -- */
export const blankState = code => ({ code, heroes: {}, removed: {}, backups: [], last: 0 });

/** Keep the copy that was not chosen, so no answer to "which one?" loses anything. */
export function keepBackup(state, hero, at = Date.now()) {
  state.backups = [{ at, hero }, ...(state.backups || [])].slice(0, BACKUPS_KEPT);
}

/**
 * @param url        the database
 * @param version    this app's version
 * @param normalize  storage.normalizeProfile
 */
export function makeSync({ url, version, normalize, fetch = (...a) => globalThis.fetch(...a), crypto = globalThis.crypto }) {
  const keyCache = new Map();
  const keys = code => { if (!keyCache.has(code)) keyCache.set(code, keysFor(code, crypto)); return keyCache.get(code); };

  async function call(path, init = {}, ms = 8000) {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), ms);
    try { return await fetch(`${url}/runebreaker/${path}.json`, { cache: 'no-store', signal: stop.signal, ...init }); }
    finally { clearTimeout(t); }
  }

  async function lock(key, id, rev, hero) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${id}:${rev}`) }, key,
      enc.encode(JSON.stringify({ v: version, at: Date.now(), hero })));
    return { rev, iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
  }
  async function unlock(key, id, rec) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(rec.iv), additionalData: enc.encode(`${id}:${rec.rev}`) }, key, fromB64(rec.ct));
    const { v, at, hero } = JSON.parse(dec.decode(pt));
    return { rev: rec.rev, v, at, hero: newer(v, version) ? null : normalize(hero) };
  }

  /** Everything online for this code: { id: {rev, v, at, hero} }. Throws when it cannot be reached. */
  async function readAll(code) {
    const { folder, key } = await keys(code);
    const res = await call(folder);
    if (!res.ok) throw Object.assign(new Error('refused'), { status: res.status });
    const out = {};
    for (const [id, rec] of Object.entries(await res.json() || {})) {
      if (!HERO_ID.test(id) || !rec) continue;
      try { out[id] = await unlock(key, id, rec); } catch { out[id] = { rev: rec.rev, broken: true }; }
    }
    return out;
  }

  const note = (state, id, rev, hero) => { state.heroes[id] = { rev, print: fingerprint(hero), settings: settingsOf(hero) }; };

  /** Save one hero as the next revision. False when another device got there first. */
  async function push(state, hero, rev, init = {}) {
    const { folder, key } = await keys(state.code);
    const copy = structuredClone(hero);                 // play goes on while this is sent
    const body = JSON.stringify(await lock(key, hero.id, rev, copy));
    const res = await call(`${folder}/${hero.id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body, ...init });
    if (res.status === 401 || res.status === 403) return false;
    if (!res.ok) throw Object.assign(new Error('refused'), { status: res.status });
    note(state, hero.id, rev, copy);
    return true;
  }

  /** The quick save during play: no reading first. Does nothing for a hero this
      device has not agreed on yet, or one waiting for a choice. */
  async function quickSave(state, hero, init) {
    const base = state.heroes[hero.id];
    if (!base || base.ask || fingerprint(hero) === base.print) return true;
    return push(state, hero, base.rev + 1, init);
  }

  /**
   * Bring this device and the online copy together.
   * device: { heroes(): hero[], canReplace(): bool, put(hero) }
   * Returns { pulled, pushed, ask: [{id, local, remote}], update, waiting }.
   */
  async function syncAll(state, device, again = true) {
    const out = { pulled: [], pushed: [], ask: [], update: false, waiting: false };
    const online = await readAll(state.code);
    let retry = false;
    const find = id => device.heroes().find(h => h.id === id);
    for (const id of new Set([...device.heroes().map(h => h.id), ...Object.keys(online)])) {
      if (!HERO_ID.test(id)) continue;
      const remote = online[id];
      if (remote && !remote.hero) { if (!remote.broken) out.update = true; continue; }
      const local = find(id);
      if (!local) {
        if (state.removed[id]) continue;               // deleted here on purpose
        if (!device.canReplace()) { out.waiting = true; continue; }
        device.put(remote.hero); note(state, id, remote.rev, remote.hero); out.pulled.push(id);
        continue;
      }
      const plan = decide(local, state.heroes[id], remote);
      if (plan.do === 'agree') note(state, id, remote.rev, local);
      if (plan.do === 'pull') {
        if (!device.canReplace()) { out.waiting = true; continue; }
        device.put(plan.hero); note(state, id, remote.rev, remote.hero); out.pulled.push(id);
        if (fingerprint(plan.hero) !== fingerprint(remote.hero)) retry = true;   // settings carried over
      }
      if (plan.do === 'push') {
        if (plan.hero !== local) { if (!device.canReplace()) { out.waiting = true; continue; } device.put(plan.hero); }
        if (await push(state, plan.hero, (remote?.rev || 0) + 1)) out.pushed.push(id); else retry = true;
      }
      if (plan.do === 'ask') {
        state.heroes[id] = { ...(state.heroes[id] || { rev: 0, print: '' }), ask: true };
        out.ask.push({ id, local, remote });
      }
    }
    if (retry && again) {
      const next = await syncAll(state, device, false);
      return { ...next, pulled: [...new Set([...out.pulled, ...next.pulled])], pushed: [...new Set([...out.pushed, ...next.pushed])] };
    }
    if (retry) throw Object.assign(new Error('refused'), { status: 401 });
    state.last = Date.now();
    return out;
  }

  /** The answer to "which one?". The other copy is kept in state.backups. */
  function choose(state, { id, local, remote }, keep, device) {
    const mine = device.heroes().find(h => h.id === id) || local;
    if (keep === 'online') { keepBackup(state, structuredClone(mine)); device.put(remote.hero); note(state, id, remote.rev, remote.hero); }
    else { keepBackup(state, structuredClone(remote.hero)); state.heroes[id] = { rev: remote.rev, print: '', settings: settingsOf(remote.hero) }; }
  }

  return { readAll, syncAll, quickSave, choose };
}
