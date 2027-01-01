// Webb Academy sync: the same players on every device, with the family code Runebreaker uses.
// Players are locked with the code before they leave the device. If a kid played on two devices while they were
// apart, both are combined: medals earned are added, medals spent are taken off, and every pet, stop and drawing stays.
(function (root) {
  const URL_ = 'https://family-games-4c3ae-default-rtdb.firebaseio.com', KEY = 'webbAcademy.sync', FORMAT = 1;
  const LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ', CODE = 16; // nothing that looks like something else
  const S = root.AcademySync = {};

  // ---------- the code ----------
  S.newCode = () => { let out = ''; while (out.length < CODE) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && out.length < CODE) out += LETTERS[b % 30]; return out; };
  S.showCode = c => c.match(/.{1,4}/g).join('-');
  S.readCode = t => { const c = String(t || '').toUpperCase().replace(/[\s-]+/g, ''); return c.length === CODE && [...c].every(x => LETTERS.includes(x)) ? c : null; };

  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('');
  async function derive(code, salt) {
    const raw = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, raw, 512));
  }
  const made = {};
  const keysFor = code => made[code] || (made[code] = (async () => {
    const [a, d] = await Promise.all([derive(code, 'webb-academy-sync-1'), derive(code, 'webb-academy-drawings-1')]);
    const key = b => crypto.subtle.importKey('raw', b.subarray(32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    return { folder: hex(a.subarray(0, 20)), key: await key(a), art: hex(d.subarray(0, 20)), artKey: await key(d) };
  })());
  // The database only takes names like p123456, so every name becomes a number.
  const named = async s => 'p' + BigInt('0x' + hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))).subarray(0, 10))).toString().padStart(6, '0');

  // ---------- combining two copies ----------
  const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, sorted(v[k])])) : v;
  const text = v => JSON.stringify(sorted(v));
  const same = (a, b) => a === b || text(a) === text(b);
  const copy = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  // Counts that go up with play and down with spending: what each side did is added together.
  const ADD = /^(medals|earned|arcade\.(bank|gems|right|wrong|wins|played)|chess\.[^.]+\.(tries|hints)|little\.bolts|little\.games\.[^.]+\.rounds|little\.letters\.[^.]+\.n)$/;
  const MOST = /^(best|meteor\.best|days\.[^.]+\.[^.]+\.medal|little\.games\.[^.]+\.top|games\.[^.]+\.done\..+)$/;
  const WHOLE = /^(arcade\.run|little\.plan|games\.[^.]+\.save)$/; // one game in progress: never half of each
  const SET = /^(arcade\.got|owned\.(chars|bonus))$/;
  const START = { 'arcade.bank': 600000 }; // every player starts with ten arcade minutes

  // base = what both sides last agreed on. how.add false means there is no such copy, so counts take the larger.
  function merge(base, mine, theirs, how, path) {
    path = path || '';
    if (same(base, theirs)) return mine;
    if (same(base, mine)) return theirs;
    // Both changed, and ended up alike. For a count that means both earned the same amount, so both still count.
    const counts = how.add && (isObj(mine) || ADD.test(path) || /^arcade\.facts\./.test(path));
    if (!counts && same(mine, theirs)) return mine;
    if (mine === undefined || mine === null) return theirs;
    if (theirs === undefined || theirs === null) return mine;
    const newer = how.mineNewer ? mine : theirs;
    if (WHOLE.test(path)) return newer;
    if (typeof mine === 'number' && typeof theirs === 'number') {
      if (MOST.test(path) || (ADD.test(path) && !how.add)) return Math.max(mine, theirs);
      if (ADD.test(path)) return Math.max(0, mine + theirs - (typeof base === 'number' ? base : START[path] || 0));
      return newer;
    }
    if (typeof mine === 'boolean' && typeof theirs === 'boolean' && /(^|\.)(done|solved|bonus)$/.test(path)) return mine || theirs;
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      const b = Array.isArray(base) ? base : [];
      if (/^arcade\.facts\./.test(path)) return mine.map((n, i) => how.add ? Math.max(0, n + (theirs[i] || 0) - (b[i] || 0)) : Math.max(n, theirs[i] || 0));
      if (SET.test(path)) return [...new Set([...mine, ...theirs])].filter(x => !b.includes(x) || (mine.includes(x) && theirs.includes(x)));
      const key = x => isObj(x) ? x.id || x.at : null;
      if (![...mine, ...theirs].every(key)) return newer;
      const at = (l, k) => l.find(x => key(x) === k), out = [];
      for (const k of new Set([...mine, ...theirs].map(key))) {
        const o = at(b, k), m = at(mine, k), t = at(theirs, k);
        if (o && (!m || !t)) continue; // removed on one side
        out.push(m && t ? merge(o, m, t, how, path + '.' + k) : m || t);
      }
      return out;
    }
    if (isObj(mine) && isObj(theirs)) {
      if (path === 'arcade.today' && mine.d === theirs.d) return { d: mine.d, ms: how.add ? mine.ms + theirs.ms - (base && base.d === mine.d ? base.ms : 0) : Math.max(mine.ms, theirs.ms) };
      if (path === 'arcade.today') return mine.d > theirs.d ? mine : theirs;
      const b = isObj(base) ? base : {}, out = {};
      for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
        const gone = k in b && (!(k in mine) || !(k in theirs)) && same(b[k], k in mine ? mine[k] : theirs[k]);
        if (gone) continue;
        const v = merge(b[k], mine[k], theirs[k], how, path ? path + '.' + k : k);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    return newer;
  }
  S.merge = (base, mine, theirs, how) => {
    const out = copy(merge(base, mine, theirs, how));
    if (Array.isArray(out.gallery)) out.gallery = out.gallery.sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 12);
    if (Array.isArray(out.requests)) out.requests.sort((a, b) => a.at < b.at ? -1 : 1);
    return out;
  };

  // Drawings are big, so a player travels without them and each picture goes on its own.
  const bare = p => { const c = copy(Object.assign({}, p, { gallery: (p.gallery || []).map(g => ({ day: g.day, title: g.title, at: g.at })) })); return c; };
  const SETTINGS = ['rewards', 'arcadeCap', 'townFree', 'unlockAll', 'soundPick'];
  const settingsOf = db => { const o = {}; SETTINGS.forEach(k => { if (db[k] !== undefined && db[k] !== null && db[k] !== false) o[k] = copy(db[k]); }); return o; };

  // ---------- one family's sync ----------
  // dev: { db(), save(), canReplace() }. store: { get(), set(state) } keeps what this device knows.
  S.make = function ({ url, dev, store, fetch }) {
    url = url || URL_; fetch = fetch || ((...a) => root.fetch(...a));
    let st = store.get();
    const keep = () => store.set(st);
    const fail = status => Object.assign(new Error('refused'), { status });
    async function call(path, init, ms) {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms || 8000);
      try { return await fetch(url + '/runebreaker/' + path + '.json', Object.assign({ cache: 'no-store', signal: stop.signal }, init)); } finally { clearTimeout(t); }
    }
    async function lock(key, name, rev, data) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name + ':' + rev) }, key, enc.encode(JSON.stringify(data))));
      return JSON.stringify({ rev, iv: b64(iv), ct: b64(ct) });
    }
    const unlock = async (key, name, r) => JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(r.iv), additionalData: enc.encode(name + ':' + r.rev) }, key, un64(r.ct))));
    const put = (path, body, init) => call(path, Object.assign({ method: 'PUT', headers: { 'content-type': 'application/json' }, body }, init));

    async function readAll(code) {
      const k = await keysFor(code), res = await call(k.folder), out = {};
      if (!res.ok) throw fail(res.status);
      for (const [name, r] of Object.entries(await res.json() || {})) {
        try { const d = await unlock(k.key, name, r); out[d.id] = d.f > FORMAT ? { newer: true } : Object.assign(d, { rev: r.rev }); } catch (e) { /* damaged: leave it alone */ }
      }
      return out;
    }
    // Someone with this code already plays Runebreaker, so the code was typed right.
    async function usedByGame(code) { const d = await derive(code, 'runebreaker-sync-1'), r = await call(hex(d.subarray(0, 20))); if (!r.ok) throw fail(r.status); return !!(await r.json()); }

    // Every save carries a tag and the tags before it. If the answer to a save is lost, the tag shows it arrived,
    // and nothing is counted twice.
    async function push(id, data, rev, history, init) {
      const k = await keysFor(st.code), name = await named(id), tag = hex(crypto.getRandomValues(new Uint8Array(6)));
      const b = st.base[id] || (st.base[id] = { rev: 0, data: null, tags: [], sent: [] });
      const tags = [...(history || b.tags || []), tag].slice(-30);
      const body = await lock(k.key, name, rev, { f: FORMAT, id, at: Date.now(), tags, data });
      if (body.length > 390000) return true; // cannot happen with real players; never block play over it
      b.sent = [...(b.sent || []), { tag, data }].slice(-5); keep();
      if (init && init.keepalive && body.length > 60000) init = undefined;
      const res = await put(k.folder + '/' + name, body, init);
      if (res.status === 401 || res.status === 403) return false;
      if (!res.ok) throw fail(res.status);
      st.base[id] = { rev, data, tags, sent: [] }; keep();
      return true;
    }
    // Bring the shared copy up to the latest save of ours that the online copy contains.
    function agreed(id, online) {
      const b = st.base[id]; if (!b) return null;
      const s = (b.sent || []).filter(x => online.tags.includes(x.tag)).pop();
      return s ? s.data : b.data;
    }
    const local = id => id === 'family' ? settingsOf(dev.db()) : dev.db().profiles[id] && bare(dev.db().profiles[id]);
    function putLocal(id, data) {
      const db = dev.db();
      if (id === 'family') { SETTINGS.forEach(k => { if (data[k] === undefined) { if (db[k]) db[k] = k === 'rewards' ? null : false; } else db[k] = copy(data[k]); }); return; }
      const old = db.profiles[id], pics = {}; ((old && old.gallery) || []).forEach(g => { if (g.img) pics[g.at] = g.img; });
      const p = copy(data); p.gallery = (p.gallery || []).map(g => pics[g.at] ? Object.assign({}, g, { img: pics[g.at] }) : g);
      db.profiles[id] = p; if (!db.order.includes(id)) db.order.push(id);
    }

    // Bring this device and the online copy together. Returns { pulled: [nicknames], waiting, newer }.
    async function syncAll(again) {
      const out = { pulled: [], waiting: false, newer: false }, online = await readAll(st.code); let retry = false;
      for (const id of new Set(['family', ...Object.keys(dev.db().profiles), ...Object.keys(online)])) {
        const on = online[id], mine = local(id), b = st.base[id];
        if (on && on.newer) { out.newer = true; continue; }
        if (!mine && st.removed[id]) continue; // deleted here on purpose
        if (!on) { if (mine && !(id === 'family' && !Object.keys(mine).length)) { if (!await push(id, mine, 1)) retry = true; } continue; }
        const base = agreed(id, on);
        if (mine && b && on.rev === b.rev) { if (!same(mine, b.data)) { if (!await push(id, mine, on.rev + 1)) retry = true; } continue; }
        let next = on.data;
        if (mine && !(id === 'family' && !b)) next = S.merge(base || undefined, mine, on.data, { add: !!base, mineNewer: !base ? (mine.earned || 0) > (on.data.earned || 0) : !same(mine, base) && (st.touched[id] || Date.now()) > on.at });
        if (!same(next, mine)) {
          if (!dev.canReplace()) { out.waiting = true; continue; }
          putLocal(id, next); dev.save(); if (id !== 'family') out.pulled.push(next.nick);
        }
        st.base[id] = { rev: on.rev, data: on.data, tags: on.tags, sent: [] }; keep();
        if (!same(next, on.data) && !await push(id, next, on.rev + 1)) retry = true;
      }
      if (retry) {
        if (again === false) throw fail(401);
        const n = await syncAll(false); n.pulled = [...new Set([...out.pulled, ...n.pulled])]; return n;
      }
      st.last = Date.now(); keep();
      return out;
    }

    // Pictures: send the new ones, and fetch the ones drawn elsewhere. Returns how many arrived.
    async function drawings() {
      const k = await keysFor(st.code); let got = 0;
      for (const p of Object.values(dev.db().profiles)) for (const g of (p.gallery || []).slice()) {
        const tag = p.id + '|' + g.at, name = await named(tag);
        if (g.img && !st.drawn[tag]) {
          const body = await lock(k.artKey, name, 1, { img: g.img });
          if (body.length < 390000) { const r = await put(k.art + '/' + name, body, null); if (!r.ok && r.status !== 401) throw fail(r.status); }
          st.drawn[tag] = 1; keep();
        } else if (!g.img) {
          const r = await call(k.art + '/' + name); if (!r.ok) throw fail(r.status);
          const rec = await r.json(); if (!rec) continue; // not sent yet: next time
          const { img } = await unlock(k.artKey, name, rec), now = dev.db().profiles[p.id], spot = now && (now.gallery || []).find(x => x.at === g.at);
          if (spot && /^data:image\//.test(img)) { spot.img = img; st.drawn[tag] = 1; got++; }
        }
      }
      if (got) { dev.save(); keep(); }
      return got;
    }

    // The quick save during play: no reading first.
    async function quickSave(id, init) {
      const b = st && st.base[id], mine = local(id);
      if (!b || !mine || (b.sent || []).length || same(mine, b.data)) return true;
      return push(id, mine, b.rev + 1, null, init);
    }

    return {
      readAll, usedByGame, syncAll, drawings, quickSave,
      state: () => st,
      start(code) { st = { code, base: {}, touched: {}, removed: {}, drawn: {}, last: 0 }; keep(); },
      stop() { st = null; keep(); },
      touch(id) { if (st && id) st.touched[id] = Date.now(); },
      forget(id) { if (st) { st.removed[id] = 1; delete st.base[id]; keep(); } },
      // The same kid was added separately on two devices: one player from now on, with what both earned.
      combine(id, online) {
        const db = dev.db(), mine = db.profiles[id], pics = mine.gallery || [];
        const both = S.merge({}, Object.assign(bare(mine), { id: online.id }), online.data, { add: true, mineNewer: (mine.earned || 0) > (online.data.earned || 0) });
        delete db.profiles[id]; db.order = db.order.filter(x => x !== id); if (db.current === id) db.current = null;
        db.profiles[online.id] = { id: online.id, gallery: pics }; putLocal(online.id, both);
        st.base[online.id] = { rev: online.rev, data: online.data, tags: online.tags, sent: [] }; dev.save(); keep();
      }
    };
  };

  // ---------- in the browser ----------
  // Shared by every page. app: { db(), save(), canReplace(), player(), changed(names), status() }
  S.attach = function (app) {
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
    const store = { get: load, set: s => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (e) { /* full: the players matter more */ } } };
    let url = URL_; if (['localhost', '127.0.0.1'].includes(location.hostname)) url = new URLSearchParams(location.search).get('sync') || sessionStorage.getItem('sync') || url; // tests only
    if (url !== URL_) sessionStorage.setItem('sync', url);
    if (!root.crypto || !crypto.subtle) return null;
    const X = S.make({ url, dev: app, store }); let busy = null, lastTry = 0, timer = null, note = '', news = '';
    const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    X.line = () => !X.state() ? '' : note === 'ok' ? `Synced ${clock(X.state().last)}${news ? `. New progress from another device: ${news}` : ''}` : { off: 'Will sync when online', newer: 'Close and reopen Webb Academy to sync', refused: 'Sync is not working right now' }[note] || 'Syncing...';
    X.now = function (force) {
      if (!X.state()) return Promise.resolve();
      if (busy) return busy;
      if (!force && Date.now() - lastTry < 15000) return Promise.resolve();
      lastTry = Date.now();
      busy = X.syncAll().then(async r => {
        note = r.newer ? 'newer' : 'ok'; if (r.pulled.length) news = r.pulled.join(', '); if (r.waiting) lastTry = 0;
        if (r.pulled.length) app.changed(r.pulled);
        if (app.status) app.status();
        if (await X.drawings()) app.changed([]);
      }).catch(e => { note = note === 'ok' && e.status === undefined && X.state() && Date.now() - X.state().last < 5000 ? 'ok' : e.status ? 'refused' : 'off'; lastTry = 0; })
        .finally(() => { busy = null; if (app.status) app.status(); });
      return busy;
    };
    const quick = init => { const id = app.player(); if (X.state() && id && !busy) X.quickSave(id, init).catch(() => { lastTry = 0; }); };
    X.saved = function () { if (!X.state()) return; X.touch(app.player()); if (!timer) timer = setTimeout(() => { timer = null; quick(); }, 60000); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') quick({ keepalive: true }); else X.now(); });
    window.addEventListener('online', () => { lastTry = 0; X.now(); });
    // Runebreaker keeps its code in this browser too, unless both are separate home screen apps.
    X.gameCode = () => { try { return S.readCode(JSON.parse(localStorage.getItem('runebreaker.v1')).sync.code); } catch (e) { return null; } };
    return X;
  };
})(typeof window === 'undefined' ? globalThis : window);
