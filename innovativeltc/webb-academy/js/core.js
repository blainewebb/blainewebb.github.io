// Webb Academy core: saved state, voice clips, sounds, streak and medals, small UI helpers.
// Everything a stop needs goes through window.WA so the stop files stay simple.
(function () {
  const KEY = 'webbAcademy.v2';
  const WA = window.WA = { data: {}, view: null };
  const $ = WA.$ = s => document.querySelector(s);
  WA.esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  WA.rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  WA.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  WA.shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // A timer that is dropped if the player has moved to another screen since it was set.
  WA.VERSION = '2.3';
  WA.nav = 0;
  WA.later = (fn, ms) => { const n = WA.nav; return setTimeout(() => { if (n === WA.nav) fn(); }, ms); };
  WA.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // ---------- saved state ----------
  function blank() { return { v: 2, profiles: {}, order: [], current: null, pin: null, rewards: null, unlockAll: false, muted: false }; }
  WA.load = function () {
    let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    WA.db = db && db.v === 2 ? db : blank();
    return WA.db;
  };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(WA.db)); } catch (e) { WA.toast('Could not save. The tablet may be out of space.'); } };
  WA.save = () => { store(); if (WA.sync) WA.sync.saved(); };
  // Sync between devices (sync.js). A player is only swapped for a newer copy where the page says so: on the quest
  // board and the player list. The lab and the arcade just send what the kid did.
  WA.syncPage = { canReplace: () => false, changed() { }, status() { } };
  WA.sync = window.AcademySync && AcademySync.attach({ db: () => WA.db, save: store, player: () => WA.db && WA.db.current, canReplace: () => WA.syncPage.canReplace(), changed: n => WA.syncPage.changed(n), status: () => WA.syncPage.status() });
  WA.me = () => WA.db.profiles[WA.db.current] || null;
  WA.newProfile = function (nick, avatar, grade) {
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    WA.db.profiles[id] = {
      id, nick, avatar, grades: { math: grade, english: grade, reading: grade },
      medals: 0, earned: 0, streak: 0, best: 0, days: {}, owned: { pets: [], chars: [], bonus: [] },
      activePet: null, charAv: null, bg: null, gallery: [], chess: {}, meteor: {}, requests: [], createdAt: new Date().toISOString()
    };
    WA.db.order.push(id); WA.db.current = id; WA.save(); return WA.db.profiles[id];
  };
  WA.grade = subj => { const p = WA.me(); return (p && p.grades && p.grades[subj]) || 5; };
  WA.rewards = () => WA.db.rewards || (WA.data.shop && WA.data.shop.defaultRewards) || [];

  // ---------- voice and sounds ----------
  const player = new Audio(); player.preload = 'auto';
  WA.audio = player;
  WA.clip = id => id.startsWith('e:') ? `audio/emma/${id.slice(2)}.mp3` : `audio/josh/${id}.mp3`;
  WA.say = function (id, onEnd) {
    player.onended = null; player.ontimeupdate = null;
    if (WA.db.muted) { if (onEnd) setTimeout(onEnd, 50); return Promise.resolve(); }
    player.pause(); player.src = WA.clip(id); player.currentTime = 0;
    if (onEnd) player.onended = onEnd;
    return player.play().catch(() => { if (onEnd) onEnd(); });
  };
  WA.hush = () => { player.onended = null; player.ontimeupdate = null; player.pause(); };
  let actx = null;
  function tone(freqs, dur, type) {
    if (WA.db.muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = actx.currentTime;
      freqs.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type || 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + i * dur); g.gain.exponentialRampToValueAtTime(0.18, t0 + i * dur + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * dur + 0.08);
        o.connect(g).connect(actx.destination); o.start(t0 + i * dur); o.stop(t0 + (i + 1) * dur + 0.1);
      });
    } catch (e) { /* no sound is fine */ }
  }
  WA.ding = () => tone([660, 880, 1320], 0.08);
  WA.boop = () => tone([300, 220], 0.12, 'sine');
  WA.tada = () => tone([523, 659, 784, 1047], 0.11);

  // ---------- streak, answers, medals ----------
  // Every checked answer goes through WA.answer. quiet=true skips the voice (fast games).
  WA.answer = function (right, opts = {}) {
    const p = WA.me(); if (!p) return;
    if (right) {
      p.streak++; if (p.streak > p.best) p.best = p.streak;
      const m = p.streak;
      if (m === 5 || m === 10 || m === 20 || (m > 20 && m % 10 === 0)) {
        const bonus = m === 5 ? 1 : m === 10 ? 2 : 3;
        p.medals += bonus; p.earned += bonus;
        WA.say(m === 5 ? 'streak5' : m === 10 ? 'streak10' : 'streak20');
        WA.toast(`🔥 ${m} in a row! +${bonus} 🏅`); WA.confetti(40);
      } else if (!opts.quiet && Math.random() < 0.55) WA.say('right' + WA.rand(1, 6));
      WA.ding();
    } else {
      p.streak = 0; WA.boop();
      if (!opts.quiet) WA.say('wrong' + WA.rand(1, 3));
    }
    WA.save(); WA.renderTop();
  };
  WA.medalFor = ratio => ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
  WA.MEDAL = { 3: '🥇', 2: '🥈', 1: '🥉' };
  WA.MEDAL_NAME = { 3: 'Gold', 2: 'Silver', 1: 'Bronze' };
  // Finish a stop: keep the best medal, pay only the difference so replays can't farm medals.
  WA.finishStop = function (day, stop, medal, extra) {
    const p = WA.me(); const dk = String(day);
    p.days[dk] = p.days[dk] || {};
    const prev = p.days[dk][stop] || {};
    const gain = Math.max(0, medal - (prev.medal || 0));
    p.days[dk][stop] = Object.assign({}, prev, extra || {}, { done: true, medal: Math.max(medal, prev.medal || 0), at: new Date().toISOString() });
    p.medals += gain; p.earned += gain;
    let dayBonus = 0;
    const all = ['math', 'words', 'story', 'draw'].every(s => p.days[dk][s] && p.days[dk][s].done);
    if (all && !p.days[dk].bonus) { p.days[dk].bonus = true; dayBonus = 3; p.medals += 3; p.earned += 3; }
    const mins = WA.bank ? WA.bank.pay(p, 'stop', dk + ':' + stop) : 0; // arcade minutes, see bank.js
    WA.save(); WA.renderTop();
    return { gain, dayBonus, medal, mins };
  };
  WA.addMedals = function (n) { const p = WA.me(); p.medals += n; p.earned += n; WA.save(); WA.renderTop(); };

  // ---------- ui helpers ----------
  WA.toast = function (msg, ms) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2200);
  };
  WA.confetti = function (n) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confetti';
    const cols = ['#ffb703', '#ff5d8f', '#3a86ff', '#1fa463', '#8338ec', '#fb5607'];
    for (let i = 0; i < (n || 60); i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw'; c.style.background = WA.pick(cols);
      c.style.animationDuration = (1.4 + Math.random() * 1.6) + 's'; c.style.animationDelay = (Math.random() * 0.4) + 's';
      box.appendChild(c);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3600);
  };
  WA.modal = function (html, onClose) {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="card">${html}</div>`;
    m.addEventListener('click', e => { const b = e.target.closest('[data-close]'); if (b) { m.remove(); if (onClose) onClose(b.dataset.close); } });
    document.body.appendChild(m); return m;
  };
  // The medal screen at the end of every stop.
  WA.medalScreen = function (res, onDone) {
    const m = res.medal;
    WA.say('medal_' + ['', 'bronze', 'silver', 'gold'][m], res.dayBonus ? () => setTimeout(() => WA.say('day_done'), 300) : null);
    WA.tada(); WA.confetti(m === 3 ? 90 : 50);
    WA.modal(`<div class="medalbig">${WA.MEDAL[m]}</div><h2>${WA.MEDAL_NAME[m]} medal!</h2>
      <p>${res.gain ? `+${res.gain} 🏅 medals` : 'You already had this medal. Nice practice!'}</p>
      ${res.mins ? `<p>+${res.mins} minutes for the Arcade 🕹️</p>` : ''}
      ${res.dayBonus ? `<p class="fb ok">All four stops done today! +${res.dayBonus} bonus 🏅</p>` : ''}
      <button class="btn go" data-close="ok">Back to the quest board</button>`, onDone);
  };
  WA.renderTop = function () {
    const p = WA.me(), el = $('#top');
    if (!el) return;
    if (!p) { el.innerHTML = ''; return; }
    const av = p.charAv || p.avatar;
    el.innerHTML = `<div class="top"><div class="in">
      <button class="who" data-act="home" aria-label="Home"><span class="av">${av}</span><span>${WA.esc(p.nick)}</span></button>
      <span class="sp"></span>
      <span class="chip" title="Medals to spend">🏅 ${p.medals}</span>
      <span class="chip fire ${p.streak ? '' : 'zero'}" title="Right answers in a row">🔥 ${p.streak}</span>
      <button class="iconbtn" data-act="mute" aria-label="${WA.db.muted ? 'Turn voice on' : 'Turn voice off'}">${WA.db.muted ? '🔇' : '🔊'}</button>
    </div></div>`;
    document.body.dataset.bg = p.bg || '';
  };

  WA.getJSON = async function (u) { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + WA.VERSION, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
})();
