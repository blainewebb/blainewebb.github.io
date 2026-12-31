// Webb Academy games: full-screen games in games/*.html, opened in a frame (#academy).
// The frame sends its saves here; they live in the player's profile (p.games) and so in the backup.
// Red Cell Express and Planet Hopper are learning: free to play, and trips earn medals, gems and arcade minutes. Town Builder uses arcade time.
(function () {
  const GAMES = [
    { id: 'body', name: 'Red Cell Express', about: 'Ride a blood cell from organ to organ and find out what each one does.', trips: 7, subject: 'science' },
    { id: 'space', name: 'Planet Hopper', about: 'Fly to the Moon and every planet, and jump in their real gravity.', trips: 9, subject: 'science' },
    { id: 'town', name: 'Town Builder', about: 'Build a town and a theme park, balance the budget, and fix things before they break.', trips: 0, subject: 'math' }
  ];
  const WA = window.WA, B = WA.bank, TRIP_GEMS = 5; // gems for a first finish
  let api = null, C = null;                  // C = the game on screen
  const $ = id => document.getElementById(id);
  const game = id => GAMES.find(g => g.id === id);
  function gamesOf(p) { const g = p.games = p.games || {}; GAMES.forEach(x => { g[x.id] = g[x.id] || {}; g[x.id].save = g[x.id].save || {}; g[x.id].done = g[x.id].done || {}; }); return g; }
  const doneCount = (p, g) => Object.keys(gamesOf(p)[g.id].done).length;
  const townFree = () => !!WA.db.townFree, left = p => B.left(B.of(p));
  const canPlay = p => townFree() || left(p) > 0;
  function townOf(p) { try { const s = gamesOf(p).town.save; return JSON.parse(s['townbuilder-slot-' + (s['townbuilder-current'] || 1)]); } catch (e) { return null; } }

  // ---------- cards ----------
  function tile(p, g) {
    const n = doneCount(p, g), t = g.id === 'town' ? townOf(p) : null, lock = g.id === 'town' && !canPlay(p);
    const note = g.trips ? `${n} of ${g.trips} trips done` : t ? `Month ${t.month + 1}, $${t.money}` : 'New town';
    return `<div class="gm-tile"><img src="img/${g.id}.jpg" alt="" width="450" height="260"><h3>${g.name}</h3><p>${g.about}</p><p class="small muted">${note}${g.trips ? '' : townFree() ? '' : lock ? '. Earn arcade time to play' : '. Uses arcade time'}</p>
      ${lock ? `<button class="btn" data-arc="practice">Earn some time</button>` : `<button class="btn primary" data-game="${g.id}">${n || t ? 'Keep playing' : 'Play'}</button>`}</div>`;
  }
  const lobbyCard = p => `<div class="card"><h2>More games</h2><p class="muted small">Red Cell Express and Planet Hopper are always free. Each star is a medal, and a new trip pays ${B.PAY.trip} arcade minutes and ${TRIP_GEMS} gems. Town Builder uses arcade time.</p><div class="gm-grid">${GAMES.map(g => tile(p, g)).join('')}</div></div>`;

  // ---------- the game on screen ----------
  function viewGame(p) {
    const g = game(api.view().game);
    return `<div class="gm"><div class="gm-bar"><button class="btn" data-gameact="exit">← Arcade</button><b>${g.name}</b><span id="gmclock" role="timer"></span></div>
      <div class="gm-stage"><p class="gm-wait">Loading ${g.name}...</p><iframe id="gmframe" title="${g.name}" src="games/${g.id}.html#academy" allow="autoplay"></iframe><div class="gm-over" id="gmover" hidden></div></div></div>`;
  }
  function mount(v) {
    if (v.name !== 'game') return;
    const p = api.prof(), g = game(v.game), rec = gamesOf(p)[g.id], frame = $('gmframe'); let dirty = false, last = Date.now();
    const c = C = {
      g, p, trip: null, over: false,
      post(type, more) { try { frame.contentWindow.postMessage(Object.assign({ academy: 1, type }, more), '*'); } catch (e) { } },
      stop() { clearInterval(timer); window.removeEventListener('message', hear); document.documentElement.classList.remove('gm-on'); C = null; api.save(); }
    };
    function hear(e) {
      const m = e.data; if (C !== c || e.source !== frame.contentWindow || !m || m.academy !== 1) return;
      if (m.type === 'ready') { const gr = p.grades && (p.grades[g.subject] || p.grades.math); c.post('start', { save: rec.save, level: gr && gr <= 4 ? 0 : 1, muted: WA.db.muted, ver: WA.VERSION }); c.up = true; }
      if (m.type === 'save') { rec.save[String(m.key)] = String(m.value); dirty = true; }
      if (m.type === 'trip') { c.trip = m.id; clock(); }
      if (m.type === 'done') {
        const had = rec.done[m.id] || 0, stars = Math.max(0, Math.min(3, m.stars | 0)), gain = Math.max(0, stars - had); rec.done[m.id] = Math.max(had, stars); c.trip = null;
        const got = []; if (gain) { WA.addMedals(gain); got.push(`+${gain} 🏅`); }
        if (!had) { B.of(p).gems += TRIP_GEMS; const n = B.pay(p, 'trip', g.id + ':' + m.id); if (n) got.push(`+${n} arcade minutes`); got.push(`+${TRIP_GEMS} gems`); }
        if (got.length) Arcade.toast(got.join('   ')); api.save(); dirty = false; clock();
      }
      if (m.type === 'flushed') leave();
    }
    function clock() { const e = $('gmclock'); if (e) e.textContent = g.id === 'town' ? (townFree() ? '' : B.clock(left(p))) : earning() ? 'New trip: +' + B.PAY.trip + ' minutes' : ''; }
    function earning() { return !!c.trip && !rec.done[c.trip]; }
    const timer = setInterval(() => {
      const now = Date.now(), dt = Math.min(2000, now - last); last = now;
      if (dirty) { dirty = false; api.save(); }
      if (g.id === 'town' && !townFree() && c.up && !c.over && !document.hidden) {
        B.spend(p, dt); if (++c.n % 5 === 0) api.save();
        if (left(p) <= 0) { c.over = true; c.post('stop'); const o = $('gmover'); o.hidden = false; o.innerHTML = `<div><h2>Time's up!</h2><p>Your town is saved right where you left it. ${B.of(p).bank > 0 ? 'That is all your arcade time for today, and your saved time will be here tomorrow.' : 'Finish a stop or a lesson to earn more.'}</p><button class="btn primary" data-gameact="exit">Back to the arcade</button></div>`; }
      }
      clock();
    }, 1000);
    c.n = 0; window.addEventListener('message', hear); document.documentElement.classList.add('gm-on'); clock();
  }
  function leave() { if (C) api.go({ name: 'arcade' }); }
  function onClick(e) {
    const t = e.target.closest('[data-game],[data-gameact]'); if (!t) return; const d = t.dataset;
    if (d.game) { const p = api.prof(); if (d.game === 'town' && !canPlay(p)) return api.go({ name: 'arcade' }); return api.go({ name: 'game', game: d.game }); }
    if (d.gameact === 'exit' && C) { const c = C; c.post('flush'); setTimeout(() => { if (C === c) leave(); }, 500); } // the game saves first; leave anyway if it never answers
  }
  function init(o) {
    api = o; document.addEventListener('click', onClick);
  }
  window.Games = { init, mount, unmount() { if (C) C.stop(); }, lobbyCard, viewGame };
})();
