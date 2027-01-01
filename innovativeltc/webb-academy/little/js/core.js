// Preschool section core: saved state, voice queue, sounds, the adaptive ladder. No reading needed anywhere a kid plays.
(function () {
  const VERSION = '1.1', KEY = 'webbAcademy.v2'; // same saved data as the main Webb Academy app
  const L = window.LH = { VERSION, data: {}, nav: 0 };
  const $ = L.$ = (s, r) => (r || document).querySelector(s);
  L.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
  L.esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  L.rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  L.pick = a => a[Math.floor(Math.random() * a.length)];
  L.shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  L.later = (fn, ms) => { const n = L.nav; return setTimeout(() => { if (n === L.nav) fn(); }, ms); };
  L.today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };

  // ---------- saved state (shared with the big kids' app, one profile per kid) ----------
  L.load = () => {
    let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    L.db = db && db.v === 2 ? db : { v: 2, profiles: {}, order: [], current: null, pin: null, rewards: null, unlockAll: false, muted: false };
  };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(L.db)); } catch (e) { /* full or blocked: keep playing */ } };
  L.save = () => { store(); if (L.sync) L.sync.saved(); };
  L.canReplace = () => false; // only while the page is starting (app.js); after that it just sends what he did
  L.sync = window.AcademySync && AcademySync.attach({ db: () => L.db, save: store, player: () => L.kid, canReplace: () => L.canReplace(), changed() { } });
  L.blank = () => ({ games: {}, letters: {}, bolts: 0, truck: 0, hero: 0, seenBolts: 0, day: null, plan: null, nameAt: 0, quiet: false });
  L.kids = () => L.db.order.map(id => L.db.profiles[id]).filter(p => p && p.little);
  L.newKid = (nick) => {
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    L.db.profiles[id] = { id, nick, avatar: '🦸', grades: { math: 3, english: 3, reading: 3 }, medals: 0, earned: 0, streak: 0, best: 0, days: {}, owned: { pets: [], chars: [], bonus: [] }, activePet: null, charAv: null, bg: null, gallery: [], chess: {}, meteor: {}, requests: [], createdAt: new Date().toISOString(), little: L.blank() };
    L.db.order.push(id); L.save(); return L.db.profiles[id];
  };
  L.me = () => L.kid && L.db.profiles[L.kid];
  L.st = () => L.me().little;
  L.quiet = () => !!(L.me() && L.st() && L.st().quiet); // silent mode: no voice, no sound effects
  L.game = g => { const s = L.st(); return s.games[g] || (s.games[g] = { lv: 1, hist: [], log: [], rounds: 0, last: 0, top: 1 }); };

  // ---------- the ladder: move up when he shows he can, step down when it is too hard ----------
  // hist = first-try results at this level since the last move. Up: 4 in a row, or 5 of the last 6. Down: 3 misses in the last 4.
  L.record = function (g, first, max, ready) {
    const s = L.game(g); s.hist.push(first ? 1 : 0); s.log.push(first ? 1 : 0); s.log = s.log.slice(-10); s.hist = s.hist.slice(-8);
    const sum = n => s.hist.slice(-n).reduce((a, b) => a + b, 0), n = s.hist.length; let move = 0;
    if (s.lv < max && ready !== false && ((n >= 4 && sum(4) === 4) || (n >= 6 && sum(6) >= 5))) move = 1;
    else if (s.lv > 1 && n >= 4 && sum(4) <= 1) move = -1;
    if (move) { s.lv += move; s.hist = []; s.top = Math.max(s.top, s.lv); }
    L.save(); return move;
  };
  L.letter = (k, first) => { const m = L.st().letters, x = m[k] || (m[k] = { n: 0, run: 0 }); x.n++; x.run = first ? x.run + 1 : 0; L.save(); };

  // ---------- voice: recorded clips played one after another ----------
  const el = new Audio(); el.preload = 'auto'; L.audio = el;
  const cache = {}; let token = 0; L.said = [];
  const file = id => { const alt = /^s_[a-z]$/.test(id) && (L.db.soundPick || {})[id[2]]; return `audio/${id}${alt > 1 ? '_' + alt : ''}.mp3?v=${VERSION}`; };
  L.blob = id => { const f = file(id); return cache[f] || (cache[f] = fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(e => { delete cache[f]; throw e; })); };
  L.hush = () => { token++; el.onended = el.onerror = null; el.pause(); L.speaking = false; };
  // say(['a', 'b', 300, {id:'c', on:fn}], done): clip ids, pauses in ms, or a clip with a function to run as it starts.
  // In silent mode the clips are skipped, but the pauses and the functions still run. loud plays anyway (the grown-up page).
  L.say = function (list, done, loud) {
    const mute = L.quiet() && !loud;
    L.hush(); const t = token, n = L.nav, q = list.filter(x => x != null); let i = 0;
    L.speaking = true; q.forEach(x => { const id = x && x.id || x; if (typeof id === 'string' && !mute) L.blob(id).catch(() => { }); });
    const go = () => {
      if (t !== token || n !== L.nav) return;
      if (i >= q.length) { L.speaking = false; if (done) done(); return; }
      const x = q[i++];
      if (typeof x === 'number') { setTimeout(go, x); return; }
      if (mute) { if (x.on) x.on(); setTimeout(go, x.on ? 550 : 20); return; }
      const id = x.id || x; L.said.push(id); if (L.said.length > 80) L.said.shift();
      L.blob(id).then(u => {
        if (t !== token || n !== L.nav) return;
        let over = false; const fin = () => { if (!over) { over = true; clearTimeout(guard); go(); } }; const guard = setTimeout(fin, 20000);
        el.onended = fin; el.onerror = fin; el.src = u; if (x.on) x.on();
        el.play().catch(() => { if (t === token) setTimeout(fin, 500); });
      }).catch(() => { if (x.on) x.on(); setTimeout(go, 500); });
    };
    go();
  };
  // iPads only allow sound after a touch: wake both kinds of audio on the first one.
  let actx = null, woke = false;
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  const wake = () => {
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== 'running') actx.resume(); } catch (e) { /* no effects */ }
    if (!woke) { woke = true; if (!L.speaking) { el.src = SILENT; el.play().catch(() => { woke = false; }); } }
  };
  ['touchend', 'click'].forEach(e => document.addEventListener(e, wake, true));
  function tone(fr, dur, type, vol) {
    if (!actx || L.quiet()) return; const t0 = actx.currentTime;
    fr.forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(), t = t0 + i * dur; o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); if (type === 'sawtooth') o.frequency.linearRampToValueAtTime(f * 1.5, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.1); });
  }
  function noise(dur, freq, vol) {
    if (!actx || L.quiet()) return; const n = Math.floor(actx.sampleRate * dur), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(actx.destination); s.start();
  }
  L.sfx = { pop: () => tone([520, 700], 0.05), nope: () => tone([260, 210], 0.09, 'sine', 0.09), win: () => tone([523, 659, 784, 1047], 0.1), up: () => tone([392, 523, 659, 784, 1047, 1319], 0.09), smash: () => { noise(0.5, 900, 0.5); tone([90, 60], 0.12, 'square', 0.1); }, rev: () => tone([70, 95, 80, 120], 0.13, 'sawtooth', 0.07), whoosh: () => noise(0.45, 2400, 0.16), thud: () => noise(0.18, 500, 0.4) };

  L.burst = function (x, y, n) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cols = ['#ffc61a', '#e23b2e', '#2f6fe0', '#34a853', '#fff'];
    for (let i = 0; i < (n || 18); i++) { const d = document.createElement('i'); d.className = 'bit'; d.style.cssText = `left:${x}px;top:${y}px;background:${L.pick(cols)}`; document.body.appendChild(d); const a = Math.random() * 6.28, r = 60 + Math.random() * 140; d.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 60}px) rotate(${r * 4}deg)`, opacity: 0 }], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.1,.7,.4,1)' }).onfinish = () => d.remove(); }
  };
  // A pointing hand that shows what to do when no voice can say it. Slides from a to b (elements or [x, y]); a tap when both are the same.
  L.finger = function (a, b) {
    L.$$('.finger').forEach(x => x.remove()); if (!a || !b) return; const at = z => Array.isArray(z) ? z : L.center(z), [x, y] = at(a), [u, v] = at(b), tap = Math.hypot(u - x, v - y) < 4, d = document.createElement('div'); d.className = 'finger'; d.textContent = '👆'; document.body.append(d);
    const p = (m, n, s) => `translate(${m - 22}px,${n - 6}px) scale(${s})`; d.animate(tap ? [{ transform: p(x, y + 26, 1), opacity: 0 }, { transform: p(x, y + 26, 1), opacity: 1, offset: 0.2 }, { transform: p(x, y, 0.8), opacity: 1, offset: 0.5 }, { transform: p(x, y + 26, 1), opacity: 0 }] : [{ transform: p(x, y, 1.15), opacity: 0 }, { transform: p(x, y, 0.9), opacity: 1, offset: 0.2 }, { transform: p(u, v, 0.9), opacity: 1, offset: 0.8 }, { transform: p(u, v, 1.15), opacity: 0 }], { duration: tap ? 1100 : 1900, iterations: 2, easing: 'ease-in-out' }).onfinish = () => d.remove();
  };
  L.center = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  L.anim = (e, frames, ms, ease) => { const a = e.animate(frames, { duration: ms, easing: ease || 'ease-in-out', fill: 'forwards' }); return a; };
  L.shake = e => e.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(0)' }], 320);
  L.getJSON = async u => { const r = await fetch(`${u}?v=${VERSION}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); return r.json(); };
})();
