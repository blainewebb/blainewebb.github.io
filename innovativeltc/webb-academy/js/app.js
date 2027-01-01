// Webb Academy app: players, quest board, Chess Club, shop, pets, gallery and the grown-up area.
(function () {
  const WA = window.WA, $ = WA.$, esc = WA.esc;
  const app = () => $('#app');
  const FILES = 'abcdefgh';
  window.KS = window.KS || { pieces(g, color) { const out = []; g.board().forEach((row, r) => row.forEach((p, f) => { if (p && (!color || p.color === color)) out.push({ sq: FILES[f] + (8 - r), type: p.type, color: p.color }); })); return out; } };
  const STOPS = [['math', '🎮', 'Math Arcade'], ['words', '📝', 'Word Lab'], ['story', '📖', 'Story Time'], ['draw', '🎨', 'Draw It']];

  WA.dayData = n => WA.data.days.days.find(d => d.day === +n);
  const dayDone = (p, n) => { const d = p.days[String(n)]; return !!d && STOPS.every(([s]) => d[s] && d[s].done); };
  const unlocked = (p, n) => WA.db.unlockAll || n === 1 || dayDone(p, n - 1);
  const currentDay = p => { const ds = WA.data.days.days; for (const d of ds) if (!dayDone(p, d.day) && unlocked(p, d.day)) return d.day; return ds[ds.length - 1].day; };

  // ---------- router ----------
  WA.go = function (name, arg) {
    if (WA.onLeave) { try { WA.onLeave(); } catch (e) { } WA.onLeave = null; }
    WA.nav++; WA.hush(); app().onclick = null;
    document.querySelectorAll('.modal').forEach(m => m.remove());
    WA.view = { name, arg };
    if (WA.me() && WA.me().little) { WA.db.current = null; WA.save(); } // preschool players have their own page
    if (!WA.me() && name !== 'parent') name = 'pick';
    WA.renderTop();
    window.scrollTo(0, 0);
    const p = WA.me();
    if (p) document.documentElement.style.setProperty('--theme', (WA.dayData(arg && arg.day || currentDay(p)) || {}).color || '#3a86ff');
    ({ pick, home, stop: s => WA.stops[s.stop](s.day), chess: chessList, puzzle, shop, stuff, parent, meteor: () => WA.stops.meteor() })[name](arg);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'home') WA.go('home');
    else if (act === 'mute') { WA.db.muted = !WA.db.muted; if (WA.db.muted) WA.hush(); WA.save(); WA.renderTop(); }
  });

  // ---------- players ----------
  function pick() {
    WA.db.current = null; WA.save(); WA.renderTop();
    const all = WA.db.order.map(id => WA.db.profiles[id]).filter(Boolean), ps = all.filter(p => !p.little), little = all.filter(p => p.little);
    app().innerHTML = `<div class="center" style="margin-top:20px"><div style="font-size:80px">🏰</div><h1>Webb Academy</h1><p class="muted">Who's playing?</p></div>
      <div class="grid4" style="margin-top:18px">${ps.map(p => `<button class="item" data-p="${p.id}"><span class="e">${p.charAv || p.avatar}</span><b>${esc(p.nick)}</b><span class="muted small">🏅 ${p.medals}</span></button>`).join('')}
        ${little.map(p => `<a class="item" data-little="${p.id}" href="little/?p=${p.id}" style="text-decoration:none;color:inherit"><span class="e">🦸</span><b>${esc(p.nick)}</b><span class="muted small">Trucks and Heroes</span></a>`).join('')}
        <button class="item" id="add"><span class="e">➕</span><b>New player</b></button></div>
      <p class="center" style="margin-top:30px"><button class="btn small" id="grown">🔒 Grown-ups</button></p><p class="center muted small" id="syncline">${esc(WA.sync ? WA.sync.line() : '')}</p>`;
    if (WA.sync) WA.sync.now();
    app().querySelectorAll('[data-p]').forEach(b => b.onclick = () => { WA.db.current = b.dataset.p; WA.save(); WA.say('welcome_back'); WA.go('home'); });
    $('#add').onclick = addPlayer; $('#grown').onclick = () => WA.go('parent');
  }
  function addPlayer() {
    const av = WA.data.shop.freeAvatars; let chosen = av[0], grade = 5;
    app().innerHTML = `<div class="stage"><div class="head"><button class="btn small" id="back">✕</button><h2>New player</h2></div>
      <div class="card"><label>Your nickname<input class="txt" id="nick" maxlength="16" autocomplete="off"></label>
      <label>Pick a face</label><div class="row" id="faces">${av.map(a => `<button class="av big" data-a="${a}" style="border:0">${a}</button>`).join('')}</div>
      <label style="margin-top:14px">Starting level (a grown-up picks)</label><div class="row" id="lv"><button class="btn small" data-g="0">Preschool (4 to 5)</button>${[3, 4, 5, 6].map(g => `<button class="btn small" data-g="${g}">Grade ${g}</button>`).join('')}</div>
      <p class="muted small">You can change the level for each subject later in the grown-up area.</p>
      <button class="btn go" id="make" style="margin-top:10px">Let's go! ➜</button></div></div>`;
    const mark = () => { app().querySelectorAll('[data-a]').forEach(b => b.style.outline = b.dataset.a === chosen ? '5px solid var(--blue)' : ''); app().querySelectorAll('[data-g]').forEach(b => b.classList.toggle('go', +b.dataset.g === grade)); };
    mark();
    $('#faces').onclick = e => { const b = e.target.closest('[data-a]'); if (b) { chosen = b.dataset.a; mark(); } };
    $('#lv').onclick = e => { const b = e.target.closest('[data-g]'); if (b) { grade = +b.dataset.g; mark(); } };
    $('#back').onclick = () => WA.go('pick');
    $('#make').onclick = () => {
      const n = $('#nick').value.trim(); if (!n) { $('#nick').focus(); return; }
      if (Object.values(WA.db.profiles).some(p => p.nick.toLowerCase() === n.toLowerCase())) { WA.toast('That nickname is taken.'); return; }
      if (!grade) { const p = WA.newProfile(n, '🦸', 3); p.little = {}; WA.db.current = null; WA.save(); location.href = 'little/?p=' + p.id; return; }
      WA.newProfile(n, chosen, grade); WA.say('welcome_new'); WA.go('home');
    };
  }

  // ---------- home ----------
  function petStage(p) {
    const pet = p.owned.pets.find(x => x.id === p.activePet); if (!pet) return null;
    const grown = p.earned - pet.at, stage = grown >= 40 ? 3 : grown >= 15 ? 2 : 1;
    return { pet, stage, grown, next: stage === 1 ? 15 : stage === 2 ? 40 : null, meta: WA.data.shop.pets.find(x => x.id === pet.type) };
  }
  function home() {
    const p = WA.me(), cd = currentDay(p), D = WA.dayData(cd), dd = p.days[String(cd)] || {};
    const ps = petStage(p);
    if (ps && (p.petSeen || {})[ps.pet.id] && p.petSeen[ps.pet.id] < ps.stage) { WA.later(() => { WA.say('pet_grow'); WA.confetti(50); WA.toast(`${ps.meta.e} ${esc(ps.pet.name)} grew bigger!`); }, 400); }
    if (ps) { p.petSeen = p.petSeen || {}; p.petSeen[ps.pet.id] = ps.stage; WA.save(); }
    const ds = WA.data.days.days;
    app().innerHTML = `
      <div class="hero" style="margin-top:8px"><div style="flex:1"><p class="muted" style="margin:0">Day ${cd} · ${esc(D.title)}</p><h1>${D.emoji} ${esc(D.title)}</h1></div>
        ${ps ? `<div class="card pet" style="margin:0"><div class="petpic s${ps.stage}">${ps.meta.e}</div><div><b>${esc(ps.pet.name)}</b><div class="muted small">${['', 'Baby', 'Big', 'Legend'][ps.stage]} ${esc(ps.meta.name)}</div>
          ${ps.next ? `<div class="bar" style="width:120px;margin-top:4px"><i style="width:${Math.min(100, (ps.grown / ps.next) * 100)}%"></i></div><div class="muted small">grows at ${ps.next} 🏅 earned</div>` : '<div class="small">Fully grown!</div>'}</div></div>`
          : `<button class="card pet" style="margin:0;border:0" id="getpet"><div class="petpic">🥚</div><div style="text-align:left"><b>Get a pet!</b><div class="muted small">Visit the shop</div></div></button>`}</div>
      <div class="quest">${STOPS.map(([s, ic, name]) => {
        const st = dd[s] || {}; const sub = s === 'math' ? D.math.games.map(g => g.icon + ' ' + g.name).join(' · ') : s === 'words' ? 'Spell, fix and sort' : s === 'story' ? esc(D.story.title) : esc(D.draw.title);
        return `<button class="stop ${st.done ? 'done' : ''}" data-stop="${s}"><span class="ic">${ic}</span><b>${name}</b><span class="t">${sub}</span><span class="t">${st.done ? 'Done! Play again anytime' : 'About 5 to 8 minutes'}</span>${st.done ? `<span class="medal">${WA.MEDAL[st.medal]}</span>` : ''}</button>`;
      }).join('')}</div>
      <h3 style="margin-top:22px">This week</h3>
      <div class="week">${ds.map(d => { const ok = unlocked(p, d.day), done = dayDone(p, d.day); return `<button class="day ${d.day === cd ? 'cur' : ''} ${ok ? '' : 'lock'}" data-day="${d.day}"><span class="e">${ok ? d.emoji : '🔒'}</span>Day ${d.day}${done ? ' ✅' : ''}</button>`; }).join('')}</div>
      <div class="nav" style="margin-top:10px">
        <button class="btn" data-go="chess"><span>♞</span>Chess Club</button>
        <a class="btn" id="boomlab" href="lab/" style="text-decoration:none"><span>🧪</span>Boom Lab</a>
        <a class="btn" id="arcade" href="arcade/" style="text-decoration:none"><span>🕹️</span>Arcade<small class="muted small">${WA.bank.clock(WA.bank.of(p).bank)} saved</small></a>
        <button class="btn" data-go="shop"><span>🛒</span>Shop</button>
        <button class="btn" data-go="stuff"><span>🎒</span>My stuff</button>
        ${p.owned.bonus.includes('meteor') ? '<button class="btn" data-go="meteor"><span>☄️</span>Meteor Math</button>' : ''}
        <button class="btn" data-go="pick"><span>👥</span>Switch player</button>
      </div>
      <p class="center muted small" style="margin-top:20px">Best streak: 🔥 ${p.best} · Medals earned in all: 🏅 ${p.earned}</p><p class="center muted small" id="syncline">${esc(WA.sync ? WA.sync.line() : '')}</p>`;
    if (WA.sync) WA.sync.now();
    app().querySelectorAll('[data-stop]').forEach(b => b.onclick = () => WA.go('stop', { stop: b.dataset.stop, day: cd }));
    app().querySelectorAll('[data-go]').forEach(b => b.onclick = () => WA.go(b.dataset.go));
    if ($('#getpet')) $('#getpet').onclick = () => WA.go('shop', 'pets');
    app().querySelectorAll('[data-day]').forEach(b => b.onclick = () => {
      const n = +b.dataset.day;
      if (!unlocked(p, n)) { WA.say('locked'); WA.toast('🔒 Finish the day before first!'); return; }
      dayPage(n);
    });
    if (WA.view.arg !== 'quiet' && !WA._greeted) { WA._greeted = true; WA.later(() => WA.say(`d${cd}.intro`), 1600); }
  }
  function dayPage(n) {
    const p = WA.me(), D = WA.dayData(n), dd = p.days[String(n)] || {};
    document.documentElement.style.setProperty('--theme', D.color);
    app().innerHTML = `<div class="head"><button class="btn small" data-act="home">✕</button><h2>${D.emoji} Day ${n}: ${esc(D.title)}</h2><button class="speak mini" id="hear">🔊</button></div>
      <div class="quest">${STOPS.map(([s, ic, name]) => { const st = dd[s] || {}; return `<button class="stop ${st.done ? 'done' : ''}" data-stop="${s}"><span class="ic">${ic}</span><b>${name}</b>${st.done ? `<span class="medal">${WA.MEDAL[st.medal]}</span>` : ''}</button>`; }).join('')}</div>`;
    app().querySelectorAll('[data-stop]').forEach(b => b.onclick = () => WA.go('stop', { stop: b.dataset.stop, day: n }));
    $('#hear').onclick = () => WA.say(`d${n}.intro`);
  }

  // ---------- Chess Club ----------
  let chess = null;
  function chessList() {
    const p = WA.me(), pz = WA.data.chess;
    WA.say('chess_intro');
    const solved = pz.filter(z => p.chess[z.id] && p.chess[z.id].solved).length;
    app().innerHTML = `<div class="head"><button class="btn small" data-act="home">✕</button><h2>♞ Chess Club</h2></div>
      <p>Solve puzzles to earn medals: 2 🏅 with no hints, 1 🏅 with hints. You've solved <b>${solved}</b> of ${pz.length}.</p>
      <h3>Checkmate in 1</h3><div class="pzgrid">${pz.filter(z => z.mate === 1).map(btn).join('')}</div>
      <h3 style="margin-top:16px">Checkmate in 2</h3><div class="pzgrid">${pz.filter(z => z.mate === 2).map(btn).join('')}</div>`;
    function btn(z) { const s = p.chess[z.id] || {}; return `<button class="pz ${s.solved ? 'ok' : ''}" data-z="${z.id}">${s.solved ? '✅' : '♟'} ${esc(z.title)}</button>`; }
    app().querySelectorAll('[data-z]').forEach(b => b.onclick = () => WA.go('puzzle', b.dataset.z));
  }
  const uci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  function puzzle(id) {
    const p = WA.me(), pz = WA.data.chess.find(z => z.id === id);
    const rec = p.chess[id] = p.chess[id] || { tries: 0, hints: 0, solved: false };
    rec.hintsNow = 0; rec.shownNow = false;
    const list = WA.data.chess, idx = list.indexOf(pz), nxt = list[idx + 1];
    app().innerHTML = `<div class="head"><button class="btn small" id="back">←</button><h2>${esc(pz.title)}</h2></div>
      <div class="chess"><div class="boardbox"><div id="board"></div></div>
      <div><div class="card" style="margin-top:0"><h3>${esc(pz.goal)}</h3><div id="pzmsg"><p class="muted">Tap a piece, then tap where it goes. You can drag too.</p></div>
        <div class="row" id="pzbtns"><button class="btn small" id="hint">💡 Hint</button><button class="btn small" id="showa" hidden>Show me</button></div>
        <div class="row" style="margin-top:10px">${nxt ? `<button class="btn go" id="nextpz" hidden>Next puzzle ➜</button>` : ''}</div></div></div></div>`;
    $('#back').onclick = () => WA.go('chess');
    const g = new Chess(pz.fen);
    const b = new Board($('#board'), { onMove: (f, t, pr) => move(f, t, pr), canMove: () => !chess.busy && !chess.done });
    b.flipped = g.turn() === 'b';
    chess = WA._chess = { pz, g, b, idx: 0, busy: false, done: false, rec };
    b.setGame(g);
    $('#hint').onclick = hint; $('#showa').onclick = showAnswer;
    if ($('#nextpz')) $('#nextpz').onclick = () => WA.go('puzzle', nxt.id);
    function move(from, to, promo) {
      const c = chess, sol = c.pz.solution, want = sol[c.idx];
      let ok = from === want.slice(0, 2) && to === want.slice(2, 4), mv = null;
      if (ok) mv = c.g.move({ from, to, promotion: want[4] || promo });
      else if (c.pz.acceptAnyMate && c.idx >= sol.length - 1) { mv = c.g.move({ from, to, promotion: promo }); if (mv && c.g.in_checkmate()) ok = true; else if (mv) { c.g.undo(); mv = null; } }
      if (!ok || !mv) {
        rec.tries++; WA.answer(false); WA.save();
        $('#pzmsg').innerHTML = `<div class="fb no">Not quite. Try again!${rec.tries >= 2 && pz.hint ? `<p>Hint: ${esc(pz.hint)}</p>` : ''}</div>`;
        if (rec.tries >= 3) $('#showa').hidden = false; return false;
      }
      c.b.last = { from, to }; c.b.rings = {}; c.b.arrows = []; c.idx++;
      if (c.idx >= sol.length) return solved();
      c.busy = true; $('#pzmsg').innerHTML = `<div class="fb ok">Good move! Watch the reply...</div>`; WA.ding();
      WA.later(() => { const r = sol[c.idx]; c.g.move(uci(r)); c.b.last = { from: r.slice(0, 2), to: r.slice(2, 4) }; c.idx++; c.busy = false; c.b.render(); if (c.idx >= sol.length) return solved(); $('#pzmsg').innerHTML = `<div class="fb ok">Your move again. Finish it!</div>`; }, 700);
      return true;
    }
    function solved() {
      const c = chess; c.done = true; c.b.locked = true; c.b.render();
      const first = !rec.solved; rec.solved = true;
      let pay = 0; if (first && !rec.shownNow) pay = rec.hintsNow ? 1 : 2;
      WA.answer(!rec.shownNow, { quiet: true }); WA.say('chess_solved'); WA.tada(); WA.confetti(50);
      if (pay) WA.addMedals(pay); const mins = first && !rec.shownNow ? WA.bank.pay(p, 'chess', id) : 0; WA.save();
      $('#pzmsg').innerHTML = `<div class="fb ok">Checkmate! ${pay ? `+${pay} 🏅` : ''}${mins ? ` +${mins} arcade minute` : ''}<p style="font-weight:600">${esc(pz.explanation || '')}</p></div>`;
      $('#pzbtns').innerHTML = ''; if ($('#nextpz')) $('#nextpz').hidden = false;
      return true;
    }
    function hint() {
      const c = chess; rec.hints++; rec.hintsNow++; WA.save();
      const want = c.pz.solution[c.idx];
      $('#pzmsg').innerHTML = `<div class="fb hint">Hint: ${esc(pz.hint || 'Look for checks first.')}${rec.hintsNow >= 2 ? '<p>The glowing piece is the one to move.</p>' : ''}</div>`;
      if (rec.hintsNow >= 2) { c.b.rings = { [want.slice(0, 2)]: 'hint' }; c.b.render(); $('#showa').hidden = false; }
    }
    function showAnswer() {
      const c = chess; rec.shownNow = true; c.g.load(c.pz.fen); c.idx = 0; c.busy = true; c.b.rings = {}; c.b.render();
      const step = () => {
        if (c.idx >= c.pz.solution.length) { c.busy = false; c.done = true; c.b.locked = true; $('#pzmsg').innerHTML = `<div class="fb hint">Here's the answer.<p style="font-weight:600">${esc(pz.explanation || '')}</p><p>Solve it yourself next time to earn medals!</p></div>`; $('#pzbtns').innerHTML = `<button class="btn small" id="again">Try it yourself</button>`; $('#again').onclick = () => WA.go('puzzle', id); if ($('#nextpz')) $('#nextpz').hidden = false; return; }
        const u = c.pz.solution[c.idx]; c.b.arrows = [{ from: u.slice(0, 2), to: u.slice(2, 4) }]; c.b.render();
        WA.later(() => { c.g.move(uci(u)); c.b.last = { from: u.slice(0, 2), to: u.slice(2, 4) }; c.b.arrows = []; c.idx++; c.b.render(); WA.later(step, 600); }, 800);
      };
      step();
    }
  }

  // ---------- shop ----------
  function shop(tab) {
    const p = WA.me(), S = WA.data.shop; tab = tab || 'pets';
    const has = (kind, id) => kind === 'pets' ? p.owned.pets.some(x => x.type === id) : kind === 'chars' ? p.owned.chars.includes(id) : p.owned.bonus.includes(id);
    const list = tab === 'pets' ? S.pets : tab === 'chars' ? S.characters : tab === 'bonus' ? S.bonuses : null;
    const pending = p.requests.filter(r => r.status === 'pending');
    app().innerHTML = `<div class="head"><button class="btn small" data-act="home">✕</button><h2>🛒 Shop</h2><span class="chip" style="background:var(--navy);color:#fff">🏅 ${p.medals}</span></div>
      <div class="tabs">${[['pets', '🐾 Pets'], ['chars', '🦸 Characters'], ['bonus', '🎁 Bonuses'], ['real', '⭐ Real rewards']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
      ${list ? `<div class="grid4">${list.map(it => { const own = has(tab, it.id); return `<button class="item ${own ? 'own' : ''}" data-buy="${it.id}"><span class="e">${it.e}</span><b>${esc(it.name)}</b>
          <span class="small ${own ? '' : 'muted'}">${own ? (tab === 'bonus' ? 'Yours!' : 'Yours! Tap to use') : `🏅 ${it.cost}`}</span>${it.about ? `<span class="small muted" style="display:block">${esc(it.about)}</span>` : ''}</button>`; }).join('')}</div>`
        : `<p>Save up medals for a real reward. A grown-up says yes before it counts.</p><div class="grid4">${WA.rewards().map(r => `<button class="item" data-real="${r.id}"><span class="e">⭐</span><b>${esc(r.title)}</b><span class="small muted">🏅 ${r.cost}</span></button>`).join('') || '<p class="muted">No real rewards set up yet. Ask a grown-up.</p>'}</div>
          ${p.requests.length ? `<h3 style="margin-top:16px">Your requests</h3><table>${p.requests.slice(-8).reverse().map(r => `<tr><td>${esc(r.title)}</td><td>🏅 ${r.cost}</td><td>${r.status === 'pending' ? '⏳ Waiting' : r.status === 'approved' ? '✅ Yes!' : '↩️ Not this time (medals back)'}</td></tr>`).join('')}</table>` : ''}`}`;
    app().querySelectorAll('[data-tab]').forEach(b => b.onclick = () => shop(b.dataset.tab));
    app().querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buy(tab, list.find(x => x.id === b.dataset.buy)));
    app().querySelectorAll('[data-real]').forEach(b => b.onclick = () => {
      const r = WA.rewards().find(x => x.id === b.dataset.real);
      if (p.medals < r.cost) { WA.toast(`You need ${r.cost - p.medals} more 🏅`); return; }
      if (pending.some(x => x.rewardId === r.id)) { WA.toast('You already asked for this one.'); return; }
      WA.modal(`<div style="font-size:70px">⭐</div><h2>${esc(r.title)}</h2><p>This costs 🏅 ${r.cost}. A grown-up will say yes or give your medals back.</p>
        <div class="row" style="justify-content:center"><button class="btn go" data-close="yes">Ask for it</button><button class="btn" data-close="no">Not now</button></div>`, v => {
        if (v !== 'yes') return;
        p.medals -= r.cost; p.requests.push({ id: 'r' + Date.now(), rewardId: r.id, title: r.title, cost: r.cost, status: 'pending', at: new Date().toISOString() });
        WA.save(); WA.say('reward_sent'); WA.renderTop(); shop('real');
      });
    });
    function buy(kind, it) {
      if (has(kind, it.id)) {
        if (kind === 'pets') { p.activePet = p.owned.pets.find(x => x.type === it.id).id; WA.save(); WA.toast(`${it.e} is your buddy now!`); }
        else if (kind === 'chars') { p.charAv = it.e; WA.save(); WA.renderTop(); WA.toast(`You're the ${it.name} now!`); }
        else if (it.id.startsWith('bg_')) { p.bg = p.bg === it.id.slice(3) ? null : it.id.slice(3); WA.save(); WA.renderTop(); }
        return;
      }
      if (p.medals < it.cost) { WA.toast(`You need ${it.cost - p.medals} more 🏅`); WA.boop(); return; }
      p.medals -= it.cost;
      if (kind === 'pets') {
        const pet = { id: 'pet' + Date.now(), type: it.id, name: it.name, at: p.earned };
        p.owned.pets.push(pet); p.activePet = pet.id; WA.save(); WA.renderTop(); WA.say('pet_hatch');
        const m = WA.modal(`<div class="egg" id="egg">🥚</div><h2>Your egg is hatching!</h2><label>Name your pet<input class="txt" id="pname" maxlength="14" value="${esc(it.name)}"></label><button class="btn go" data-close="ok">Done</button>`, () => {
          const v = (m.querySelector('#pname') || {}).value; if (v && v.trim()) pet.name = v.trim(); WA.save(); WA.go('home', 'quiet');
        });
        setTimeout(() => { const e = m.querySelector('#egg'); if (e) { e.textContent = it.e; e.style.animation = 'spin .8s'; WA.confetti(70); WA.tada(); } }, 2000);
      } else {
        if (kind === 'chars') { p.owned.chars.push(it.id); p.charAv = it.e; } else { p.owned.bonus.push(it.id); if (it.id.startsWith('bg_')) p.bg = it.id.slice(3); }
        WA.save(); WA.renderTop(); WA.say('shop_buy'); WA.tada(); WA.confetti(40); shop(kind);
      }
    }
  }

  // ---------- my stuff ----------
  function stuff() {
    const p = WA.me(), S = WA.data.shop;
    app().innerHTML = `<div class="head"><button class="btn small" data-act="home">✕</button><h2>🎒 My stuff</h2></div>
      <h3>Pets</h3>${p.owned.pets.length ? `<div class="grid4">${p.owned.pets.map(x => { const m = S.pets.find(s => s.id === x.type); return `<button class="item ${p.activePet === x.id ? 'own' : ''}" data-pet="${x.id}"><span class="e">${m.e}</span><b>${esc(x.name)}</b><span class="small muted">${p.activePet === x.id ? 'Your buddy' : 'Tap to pick'}</span></button>`; }).join('')}</div>` : '<p class="muted">No pets yet. Get one in the shop!</p>'}
      <h3 style="margin-top:16px">Characters</h3><div class="row"><button class="av big" style="border:0" data-ch="">${p.avatar}</button>${p.owned.chars.map(id => { const c = S.characters.find(s => s.id === id); return `<button class="av big" style="border:0" data-ch="${c.e}">${c.e}</button>`; }).join('')}</div>
      <h3 style="margin-top:16px">My drawings</h3>${(p.gallery || []).some(g => g.img) ? `<div class="gallery">${p.gallery.filter(g => g.img).map(g => `<figure style="margin:0"><img src="${g.img}" alt="${esc(g.title)}"><figcaption class="small muted">${esc(g.title)}</figcaption></figure>`).join('')}</div>` : '<p class="muted">Your drawings from Draw It show up here.</p>'}`;
    app().querySelectorAll('[data-pet]').forEach(b => b.onclick = () => { p.activePet = b.dataset.pet; WA.save(); stuff(); });
    app().querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { p.charAv = b.dataset.ch || null; WA.save(); WA.renderTop(); });
  }

  // ---------- grown-ups ----------
  function parent() {
    const db = WA.db;
    if (!db.pin) {
      app().innerHTML = `<div class="stage"><div class="head"><button class="btn small" id="back">✕</button><h2>🔒 Grown-up area</h2></div><div class="card"><p>Set a 4-digit PIN so kids can't change settings or approve rewards.</p>
        <label>New PIN<input class="txt" id="pin1" inputmode="numeric" maxlength="4" type="password"></label><button class="btn go" id="setpin">Save PIN</button></div></div>`;
      $('#back').onclick = () => WA.go(WA.me() ? 'home' : 'pick');
      $('#setpin').onclick = () => { const v = $('#pin1').value; if (!/^\d{4}$/.test(v)) { WA.toast('Use 4 digits'); return; } db.pin = v; WA.save(); panel(); };
      return;
    }
    app().innerHTML = `<div class="stage"><div class="head"><button class="btn small" id="back">✕</button><h2>🔒 Grown-up area</h2></div><div class="card"><label>PIN<input class="txt" id="pin" inputmode="numeric" maxlength="4" type="password"></label><button class="btn go" id="ok">Open</button>
      <p class="small muted">Forgot it? Clearing this site's data in the browser resets everything, including progress.</p></div></div>`;
    $('#back').onclick = () => WA.go(WA.me() ? 'home' : 'pick');
    const go = () => { if ($('#pin').value === db.pin) panel(); else WA.toast('Wrong PIN'); };
    $('#ok').onclick = go; $('#pin').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  function panel() {
    const db = WA.db, all = db.order.map(id => db.profiles[id]).filter(Boolean), ps = all.filter(p => !p.little), little = all.filter(p => p.little);
    const pending = ps.flatMap(p => p.requests.filter(r => r.status === 'pending').map(r => ({ p, r })));
    const rewards = WA.rewards();
    app().innerHTML = `<div class="stage"><div class="head"><button class="btn small" id="back">✕</button><h2>🔒 Grown-up area</h2></div>
      <div class="card"><h3>Reward requests</h3>${pending.length ? `<table>${pending.map(({ p, r }) => `<tr><td><b>${esc(p.nick)}</b></td><td>${esc(r.title)}</td><td>🏅 ${r.cost}</td><td><button class="btn small good" data-ok="${p.id}|${r.id}">Yes</button> <button class="btn small" data-no="${p.id}|${r.id}">No (refund)</button></td></tr>`).join('')}</table>` : '<p class="muted">Nothing waiting.</p>'}</div>
      <div class="card"><h3>Real rewards in the shop</h3><table id="rw">${rewards.map((r, k) => `<tr><td><input class="txt" data-rt="${k}" value="${esc(r.title)}"></td><td style="width:110px"><input class="txt" data-rc="${k}" inputmode="numeric" value="${r.cost}"></td><td><button class="btn small" data-rdel="${k}">✕</button></td></tr>`).join('')}</table>
        <div class="row" style="margin-top:8px"><button class="btn small" id="radd">+ Add reward</button><button class="btn small go" id="rsave">Save rewards</button></div></div>
      <div class="card"><h3>Players</h3>${ps.map(p => `<div style="border-top:2px solid var(--line);padding-top:10px;margin-top:10px"><b style="font-size:20px">${p.charAv || p.avatar} ${esc(p.nick)}</b> <span class="muted">🏅 ${p.medals} · best streak ${p.best}</span>
          <div class="row">${['math', 'english', 'reading'].map(s => `<label style="flex:1">${s[0].toUpperCase() + s.slice(1)}<select data-gr="${p.id}" data-s="${s}">${[3, 4, 5, 6, 7].map(g => `<option value="${g}" ${p.grades[s] === g ? 'selected' : ''}>Grade ${g}</option>`).join('')}</select></label>`).join('')}</div>
          <p class="small">${WA.data.days.days.map(d => { const dd = p.days[String(d.day)] || {}; return `Day ${d.day}: ${STOPS.map(([s, ic]) => dd[s] && dd[s].done ? WA.MEDAL[dd[s].medal] : '·').join('')}`; }).join(' &nbsp; ')} &nbsp; Boom Lab: ${Object.values(p.labs || {}).filter(l => l.done).length} of 10</p>
          <div class="row"><button class="btn small" data-add="${p.id}">+5 🏅</button><button class="btn small" data-sub="${p.id}">−5 🏅</button><button class="btn small" data-reset="${p.id}">Reset progress</button><button class="btn small" data-del="${p.id}">Delete player</button></div></div>`).join('') || '<p class="muted">No players yet.</p>'}</div>
      ${ps.length ? WA.bank.panelCard(ps) : ''}
      ${little.length ? `<div class="card"><h3>Preschool</h3>${little.map(p => `<div class="row" style="margin-top:8px"><b style="font-size:20px;flex:1">🦸 ${esc(p.nick)}</b><a class="btn small go" href="little/?p=${p.id}&grown=1">See progress and levels</a><button class="btn small" data-del="${p.id}">Delete player</button></div>`).join('')}</div>` : ''}
      ${syncCard()}
      <div class="card"><h3>Settings</h3><label><input type="checkbox" id="ua" ${db.unlockAll ? 'checked' : ''} style="width:auto"> Unlock every day (skip the "finish yesterday first" rule)</label>
        <div class="row"><button class="btn small" id="newpin">Change PIN</button><button class="btn small" id="backup">Copy a backup</button><button class="btn small" id="restore">Restore a backup</button></div>
        <p class="small muted">${WA.sync && WA.sync.state() ? 'Progress is saved on this device and synced to your others.' : 'Progress is saved in this browser on this device. A backup lets you move it to another device.'}</p></div></div>`;
    $('#back').onclick = () => WA.go(WA.me() ? 'home' : 'pick');
    wireSync();
    if (ps.length) WA.bank.wirePanel(() => { const y = scrollY; panel(); scrollTo(0, y); });
    const find = v => { const [pid, rid] = v.split('|'); const p = db.profiles[pid]; return { p, r: p.requests.find(x => x.id === rid) }; };
    app().querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { const { r } = find(b.dataset.ok); r.status = 'approved'; r.doneAt = new Date().toISOString(); WA.save(); panel(); });
    app().querySelectorAll('[data-no]').forEach(b => b.onclick = () => { const { p, r } = find(b.dataset.no); r.status = 'denied'; p.medals += r.cost; WA.save(); panel(); });
    const readRewards = () => rewards.map((r, k) => ({ id: r.id, title: (app().querySelector(`[data-rt="${k}"]`) || {}).value || r.title, cost: Math.max(1, +((app().querySelector(`[data-rc="${k}"]`) || {}).value) || r.cost) }));
    $('#radd').onclick = () => { db.rewards = readRewards().concat([{ id: 'rw' + Date.now(), title: 'New reward', cost: 20 }]); WA.save(); panel(); };
    $('#rsave').onclick = () => { db.rewards = readRewards(); WA.save(); WA.toast('Rewards saved'); };
    app().querySelectorAll('[data-rdel]').forEach(b => b.onclick = () => { const r = readRewards(); r.splice(+b.dataset.rdel, 1); db.rewards = r; WA.save(); panel(); });
    app().querySelectorAll('[data-gr]').forEach(s => s.onchange = () => { db.profiles[s.dataset.gr].grades[s.dataset.s] = +s.value; WA.save(); WA.toast('Saved'); });
    app().querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const p = db.profiles[b.dataset.add]; p.medals += 5; WA.save(); panel(); });
    app().querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { const p = db.profiles[b.dataset.sub]; p.medals = Math.max(0, p.medals - 5); WA.save(); panel(); });
    app().querySelectorAll('[data-reset]').forEach(b => b.onclick = () => { const p = db.profiles[b.dataset.reset]; if (!confirm(`Reset all of ${p.nick}'s progress, medals, pets and drawings?`)) return; Object.assign(p, { medals: 0, earned: 0, streak: 0, best: 0, days: {}, owned: { pets: [], chars: [], bonus: [] }, activePet: null, charAv: null, bg: null, gallery: [], chess: {}, meteor: {}, labs: {}, arcade: undefined, games: {}, requests: [] }); WA.save(); panel(); });
    app().querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const p = db.profiles[b.dataset.del]; if (!confirm(WA.sync && WA.sync.state() ? `Delete ${p.nick} from this device? They stay on your other devices.` : `Delete ${p.nick}? This can't be undone.`)) return; if (WA.sync) WA.sync.forget(p.id); delete db.profiles[p.id]; db.order = db.order.filter(x => x !== p.id); if (db.current === p.id) db.current = null; WA.save(); panel(); });
    $('#ua').onchange = e => { db.unlockAll = e.target.checked; WA.save(); };
    $('#newpin').onclick = () => { db.pin = null; WA.save(); parent(); };
    $('#backup').onclick = async () => { const s = JSON.stringify(db); try { await navigator.clipboard.writeText(s); WA.toast('Backup copied. Paste it somewhere safe.'); } catch (e) { prompt('Copy this backup:', s); } };
    $('#restore').onclick = () => { const s = prompt('Paste a backup:'); if (!s) return; try { const j = JSON.parse(s); if (j.v !== 2) throw 0; WA.db = j; WA.save(); WA.toast('Restored'); panel(); } catch (e) { WA.toast('That backup did not work.'); } };
  }

  // ---------- sync between devices ----------
  WA.syncPage = {
    canReplace: () => !!$('#boomlab, #add') && !document.querySelector('.modal'), // the quest board or the player list, nothing open
    changed() { if (!WA.syncPage.canReplace()) return; const y = scrollY; WA.go(WA.me() && $('#boomlab') ? 'home' : 'pick', 'quiet'); scrollTo(0, y); },
    status() { const el = $('#syncline'); if (el) el.textContent = WA.sync.line(); const s = $('#syncstat'); if (s) s.textContent = WA.sync.line(); }
  };
  function syncCard() {
    const X = WA.sync; if (!X) return '';
    const st = X.state(), game = X.gameCode();
    return `<div class="card" id="synccard"><h3>Sync devices</h3>${st ? `<p>Family code: <b style="font-family:monospace;font-size:20px">${AcademySync.showCode(st.code)}</b></p>
        <p class="small" id="syncstat">${esc(X.line())}</p><div class="row"><button class="btn small go" id="syncnow">Sync now</button><button class="btn small" id="syncstop">Stop syncing on this device</button></div>
        <p class="small muted">Players, medals, pets, drawings, your rewards and your time limits stay the same on every connected device. Each device keeps its own PIN. Keep the code in the family.</p>`
      : `<p>Play on any device and pick up where you left off. It uses the same family code as Runebreaker.</p>
        ${game ? '<button class="btn go" id="syncgame">Use the Runebreaker code on this device</button><p class="small muted">Or type it in:</p>' : '<p class="small muted">In Runebreaker, it is under Grown-ups, then Sync devices.</p>'}
        <label>Family code<input class="txt" id="synccode" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" style="text-transform:uppercase"></label>
        <p class="fb no" id="syncerr" hidden></p><button class="btn small ${game ? '' : 'go'}" id="syncgo">Connect</button>`}</div>`;
  }
  function wireSync() {
    const X = WA.sync, on = (s, f) => { const e = $(s); if (e) e.onclick = f; }, redraw = () => { if ($('#synccard')) { const y = scrollY; panel(); scrollTo(0, y); } };
    // The grown-up area is redrawn right after, so players can be swapped safely here.
    const full = async () => { const was = WA.syncPage.canReplace; WA.syncPage.canReplace = () => !!$('#synccard'); try { await X.now(true); } finally { WA.syncPage.canReplace = was; } redraw(); };
    on('#syncnow', () => { $('#syncstat').textContent = 'Syncing...'; full(); });
    on('#syncstop', () => { if (!confirm('Stop syncing on this device? The players stay here.')) return; X.stop(); redraw(); });
    const say = m => { const e = $('#syncerr'); if (e) { e.hidden = false; e.textContent = m; } };
    async function connect(code) {
      if (!code) { say('That is not quite a code. It has 16 letters and numbers, and never uses 0, 1, I, L, O or U.'); return; }
      app().querySelectorAll('#syncgo, #syncgame').forEach(b => b.disabled = true); say('Looking...');
      const ready = () => app().querySelectorAll('#syncgo, #syncgame').forEach(b => b.disabled = false);
      try {
        const online = await X.readAll(code), there = Object.values(online).filter(d => d.id && d.id !== 'family');
        if (!Object.keys(online).length && !await X.usedByGame(code)) { ready(); say('Nobody is using that code yet. Check each letter against Runebreaker.'); return; }
        if (!$('#synccard')) return;
        const pairs = [];
        for (const d of there) {
          const twin = Object.values(WA.db.profiles).find(p => p.id !== d.id && !WA.db.profiles[d.id] && !p.little === !d.data.little && p.nick.trim().toLowerCase() === String(d.data.nick).trim().toLowerCase());
          if (twin && await ask(twin, d.data)) pairs.push([twin.id, d]);
        }
        X.start(code); pairs.forEach(([id, d]) => X.combine(id, d));
        await full();
      } catch (e) { ready(); say('Could not reach the internet. Try again in a moment.'); }
    }
    const ask = (here, there) => new Promise(ok => WA.modal(`<h2>Is this the same ${esc(here.nick)}?</h2><p>There is a ${esc(here.nick)} on this device${here.little ? '' : ` with 🏅 ${here.medals}`}, and one on your other devices${there.little ? '' : ` with 🏅 ${there.medals}`}.</p>
      <div class="row" style="justify-content:center"><button class="btn go" data-close="yes">Yes, put them together</button><button class="btn" data-close="no">No, keep both</button></div>`, v => ok(v === 'yes')));
    on('#syncgame', () => connect(X.gameCode()));
    on('#syncgo', () => connect(AcademySync.readCode($('#synccode').value)));
  }

  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // coming back from the preschool page: read the saved data again

  // ---------- start ----------
  (async function start() {
    WA.load();
    try {
      const [days, shopD, chessD] = await Promise.all([WA.getJSON('data/days.json'), WA.getJSON('data/shop.json'), WA.getJSON('data/chess.json')]);
      WA.data.days = days; WA.data.shop = shopD;
      WA.data.chess = chessD.puzzles.slice().sort((a, b) => (a.mate || 1) - (b.mate || 1));
    } catch (e) { app().innerHTML = `<div class="card"><h2>Could not load the lessons</h2><p>${esc(e.message)}</p></div>`; return; }
    WA.go(WA.me() ? 'home' : 'pick');
  })();
})();
