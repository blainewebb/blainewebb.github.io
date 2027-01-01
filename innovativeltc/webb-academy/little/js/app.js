// Preschool section screens: who is playing, home base, the round runner, the garage, and the grown-up report.
(function () {
  const L = window.LH, A = window.ART, G = L.G, $ = L.$, $$ = L.$$, esc = L.esc, app = () => $('#app');
  const IN_ACADEMY = /\/webb-academy\//.test(location.pathname); // links to the big kids' app and Monster Truck Smash only work on the real site
  const ORDER = ['sounds', 'load', 'ramp', 'blend', 'trace', 'help'], PER_ROUND = 5, PLAN = 4;
  const ICON = { home: '<svg viewBox="0 0 60 60"><path d="M8 30L30 10L52 30M15 27V50H45V27" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>', ear: '<svg viewBox="0 0 60 60"><path d="M8 23H18L32 11V49L18 37H8Z" fill="currentColor"/><path d="M40 21Q46 30 40 39M47 14Q57 30 47 46" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>', mute: '<svg viewBox="0 0 60 60"><path d="M8 23H18L32 11V49L18 37H8Z" fill="currentColor"/><path d="M40 23L54 37M54 23L40 37" fill="none" stroke="#e23b2e" stroke-width="6" stroke-linecap="round"/></svg>', hand: '<b class="hand">👆</b>', go: '<svg viewBox="0 0 60 60"><path d="M18 10L50 30L18 50Z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>' };
  let run = null, resize = null, nameClips = null;
  window.addEventListener('resize', () => { if (resize) resize(); });
  function screen(html, cls) { L.nav++; L.hush(); resize = null; app().onclick = null; $$('.finger').forEach(x => x.remove()); app().className = cls || ''; app().innerHTML = html; }

  // ---------- who is playing ----------
  function pick() {
    run = null; L.kid = null; const kids = L.kids();
    screen(`${A.scene('dirt')}<div class="mid"><div class="grid">${kids.map(p => `<button class="tilebtn kid" data-k="${p.id}">${A.hero(A.HEROES[p.little.hero] || A.HEROES[0])}<b>${esc(p.nick)}</b></button>`).join('')}</div>
      <form class="card" id="nf"><label>Grown-ups: type a nickname to add a player<input id="nick" maxlength="12" autocomplete="off" autocapitalize="words"></label><button class="tbtn">Add</button></form>${IN_ACADEMY ? '<a class="tbtn" href="../">Big kids: Webb Academy</a>' : ''}</div>`, 'pick');
    app().onclick = e => { const b = e.target.closest('[data-k]'); if (b) enter(b.dataset.k); };
    $('#nf').onsubmit = e => { e.preventDefault(); const n = $('#nick').value.trim(); if (!n) return; const same = Object.values(L.db.profiles).find(p => p.nick.toLowerCase() === n.toLowerCase()); if (same) { same.little ? enter(same.id) : $('#nick').select(); return; } enter(L.newKid(n).id); };
  }
  function enter(id) { L.kid = id; fill(); home(true); }

  const fill = () => { L.me().little = Object.assign(L.blank(), L.me().little); L.save(); }; // a player added from the main app starts empty

  // ---------- today's missions: one reading, one number game, and two more, least recently played first ----------
  function plan() {
    const s = L.st(), t = L.today(); if (s.plan && s.plan.date === t) return s.plan;
    const by = f => L.shuffle(ORDER.filter(f)).sort((a, b) => L.game(a).last - L.game(b).last), read = by(g => G[g].kind === 'read')[0], math = by(g => G[g].kind === 'math')[0], rest = by(g => g !== read && g !== math).sort((a, b) => (G[a].kind === 'write' || G[a].kind === 'think' ? 0 : 1) - (G[b].kind === 'write' || G[b].kind === 'think' ? 0 : 1));
    s.plan = { date: t, list: [read, math, ...rest].slice(0, PLAN), done: 0 }; L.save(); return s.plan;
  }
  // Silent mode: which games make sense with no voice, and today's missions with the others swapped out (the saved plan is not changed).
  const can = g => { const q = G[g].quiet; return !L.quiet() || q === true || (q && (g !== 'blend' || L.game(g).lv >= q)); };
  function missions() { const p = plan(), left = L.shuffle(ORDER.filter(g => can(g) && !p.list.includes(g))); return p.list.map((g, i) => i < p.done || can(g) ? g : left.shift() || ORDER.filter(can)[i % ORDER.filter(can).length]); }
  const mini = { sounds: () => `${A.truck(A.TRUCKS[0])}<i>s</i>`, load: () => `<svg viewBox="-24 -24 48 48">${A.tire(0, 0, 21)}</svg><i>7</i>`, ramp: () => '<svg viewBox="0 0 100 70"><g stroke="#231911" stroke-width="4" stroke-linejoin="round"><path d="M4 64L38 30V64Z" fill="#ffb703"/><path d="M38 30H68V64H38Z" fill="#e23b2e"/><path d="M68 30L98 64H68Z" fill="#34a853"/></g></svg>', blend: () => `${A.hero(A.HEROES[0])}<i>🐱</i>`, trace: () => '<svg viewBox="0 0 100 110"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M50 12L20 96M50 12L80 96M32 66H68" stroke="#1c2f63" stroke-width="20"/><path d="M50 12L20 96M50 12L80 96M32 66H68" stroke="#ffe066" stroke-width="3" stroke-dasharray="7 9"/></g><circle cx="50" cy="12" r="10" fill="#2ecc55" stroke="#fff" stroke-width="3"/></svg>', help: () => `${A.hero(A.HEROES[2])}<i>😀</i>` };
  function home(hi) {
    run = null; const s = L.st(), p = plan(), list = missions(), over = p.done >= p.list.length, qt = L.quiet();
    screen(`${A.scene('dirt')}<div class="bar"><button class="ibtn" id="who" aria-label="Change player">${A.hero(A.HEROES[s.hero])}</button><div class="pips">${p.list.map((g, i) => `<span class="pip ${i < p.done ? 'on' : ''}">${A.bolt}</span>`).join('')}</div><button class="ibtn small" id="quiet" aria-label="${qt ? 'Silent mode is on. Turn sound on' : 'Turn on silent mode'}">${qt ? ICON.mute : ICON.ear}</button><button class="ibtn small" id="grown" aria-label="Grown-ups: press and hold">🔒</button></div>
      <div class="base"><div class="show"><div class="hr2">${A.hero(A.HEROES[s.hero])}</div><button class="start ${over ? 'done' : ''}" id="start" aria-label="Start today's missions">${ICON.go}</button><div class="tk2">${A.truck(A.TRUCKS[s.truck])}</div></div>
      <div class="games">${ORDER.map(g => `<button class="tilebtn g ${list[p.done] === g && !over ? 'next' : ''} ${can(g) ? '' : 'off'}" data-g="${g}"><span class="mini ${g}">${mini[g]()}</span><b>${G[g].name}</b></button>`).join('')}
        <button class="tilebtn g gar" id="gar"><span class="mini">${A.truck(A.TRUCKS[1])}</span><b>Garage</b></button>${IN_ACADEMY ? `<a class="tilebtn g smash" href="../../monster-truck/"><span class="mini">${A.truck(A.TRUCKS[2])}<i>💥</i></span><b>Truck Smash</b></a>` : ''}</div></div>`, 'homepg');
    $('#who').onclick = () => IN_ACADEMY ? location.assign('../') : pick(); hold($('#grown'), gate);
    $('#quiet').onclick = () => { s.quiet = !s.quiet; L.save(); home(false); if (!s.quiet) L.say(['pick_game']); };
    $('#start').onclick = () => { const q = plan(); if (q.done >= q.list.length) { q.list = q.list.slice(); return play(ORDER.filter(can).sort((a, b) => L.game(a).last - L.game(b).last)[0], false); } play(list[q.done], true); };
    $$('[data-g]').forEach(b => b.onclick = () => { if (!can(b.dataset.g)) { L.shake(b); L.anim($('#quiet'), [{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 700); return; } play(b.dataset.g, !over && list[plan().done] === b.dataset.g); }); $('#gar').onclick = garage;
    L.say(hi ? [s.bolts ? 'hello2' : null, over ? 'pick_game' : s.bolts ? null : 'hello'] : [over ? 'pick_game' : null]);
  }
  function hold(b, fn) { let t; const stop = () => { clearTimeout(t); b.classList.remove('hold'); }; b.onpointerdown = () => { b.classList.add('hold'); t = setTimeout(() => { stop(); fn(); }, 1500); }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault(); }

  // ---------- playing a round ----------
  function play(g, mission) { const s = L.game(g); s.last = Date.now(); L.save(); run = { g, mission, i: 0, n: G[g].steps ? G[g].steps(s.lv) : PER_ROUND, up: false, lv: s.lv, force: L.quiet() && typeof G[g].quiet === 'number' ? G[g].quiet : 0 }; step(true); }
  function step(first) {
    const g = run.g, game = G[g], s = L.game(g), look = game.steps || run.force ? false : run.i === 2 && s.lv > 1 && s.hist.length > 0; // the third question looks back one level
    const lv = run.force || (game.steps ? run.lv : look ? s.lv - 1 : s.lv), q = game.make(lv, run.i);
    screen(`${A.scene(game.scene)}<div class="bar"><button class="ibtn" id="hm" aria-label="Home">${ICON.home}</button><div class="pips">${Array.from({ length: run.n }, (_, i) => `<span class="pip ${i < run.i ? 'on' : ''}">${A.bolt}</span>`).join('')}</div><button class="ibtn" id="ear" aria-label="${L.quiet() ? 'Show me' : 'Say it again'}">${L.quiet() ? ICON.hand : ICON.ear}</button></div><div class="play ${g} t-${q.type}" id="play"></div>`, 'gamepg');
    let line = [], idle, nudges = 0, afterLine = null; const nav = L.nav;
    const arm = () => { clearTimeout(idle); if (nudges < 2 && !api.over) idle = L.later(() => { if (api.over || L.speaking) return arm(); nudges++; hint(); L.say(line, () => { if (afterLine) afterLine(); arm(); }); }, 14000); };
    const hint = () => { if (L.quiet() && api.hint && !api.over) api.hint(); };
    const api = {
      misses: 0, over: false, step: run.i, touch: arm, onResize: f => { resize = f; }, lock() { api.over = true; clearTimeout(idle); },
      // again: a shorter or easier version for the ear button and the reminders
      prompt(l, done, again) { line = (again || l).filter(x => x != null); l = l.filter(x => x != null); afterLine = done; L.say([...(first ? ['g_' + g, 250].filter(x => x !== l[0]) : []), ...l], () => { if (done) done(); arm(); }); if (first) L.later(hint, 700); },
      tell(l, done) { L.say(l, () => { if (done) done(); arm(); }); },
      miss() { api.misses++; if (api.misses > 0) L.sfx.nope(); return api.misses; },
      win(l, min) {
        api.over = true; clearTimeout(idle); const t0 = Date.now(), ok = api.misses === 0; L.sfx.win(); $$('.pip')[run.i].classList.add('on');
        let move = 0; if (!look && !((game.steps || run.force) && s.lv !== lv)) move = L.record(g, ok, game.max, game.ready ? game.ready(lv) : true); if (move > 0) run.up = true;
        L.say(l, () => L.later(() => { run.i++; run.i < run.n ? step(false) : finish(); }, Math.max(450, (min || (L.quiet() ? 1500 : 1100)) - (Date.now() - t0))));
      }
    };
    $('#hm').onclick = () => home(false); $('#ear').onclick = () => { if (!api.over) { hint(); api.tell(line, afterLine); } };
    L._q = q; L._api = api; game.show(q, $('#play'), api);
  }
  function finish() {
    const s = L.st(), before = s.bolts, m = run.mission, p = plan(), up = run.up; s.bolts++; L.game(run.g).rounds++; if (m) p.done++; const all = m && p.done >= p.list.length; L.save();
    const tk = A.TRUCKS.findIndex(t => t.need > before && t.need <= s.bolts), hr = A.HEROES.findIndex(t => t.need > before && t.need <= s.bolts);
    if (tk > 0) s.truck = tk; if (hr > 0) s.hero = hr; L.save();
    const cheer = nameClips && nameClips[`Great job, ${L.me().nick}!`];
    screen(`${A.scene('city')}<div class="mid fin"><div class="bigbolt">${A.bolt}</div><div class="show">${`<div class="hr2 ${hr > 0 ? 'new' : ''}">${A.hero(A.HEROES[s.hero])}</div>`}<div class="tk2 ${tk > 0 ? 'new' : ''}">${A.truck(A.TRUCKS[s.truck])}</div></div>${up ? '<div class="lvup">⬆️ ⭐ ⬆️</div>' : ''}
      <button class="start" id="nx" aria-label="${m && !all ? 'Next mission' : 'Home'}">${m && !all ? ICON.go : ICON.home.replace(/currentColor/g, '#fff')}</button></div>`, 'finpg');
    L.sfx.up(); L.burst(innerWidth / 2, innerHeight * 0.35, 40);
    L.say([all ? 'day_done' : 'round_done', up ? 'level_up' : null, tk > 0 ? 'unlock_truck' : null, hr > 0 ? 'unlock_hero' : null], () => { if (cheer && !L.quiet()) { L.audio.src = `../../monster-truck/voice/${cheer}`; L.audio.play().catch(() => { }); } });
    $('#nx').onclick = () => m && !all ? play(missions()[p.done], true) : home(false);
  }

  // ---------- garage ----------
  function garage() {
    const s = L.st(), need = (x) => `<span class="need">${A.bolt}<b>${x.need - s.bolts}</b></span>`;
    screen(`${A.scene('shop')}<div class="bar"><button class="ibtn" id="hm" aria-label="Home">${ICON.home}</button><div class="pips count">${A.bolt}<b>${s.bolts}</b></div><span class="ibtn ghost"></span></div><div class="gar2"><div class="shelf">${A.TRUCKS.map((t, i) => `<button class="tilebtn ${s.truck === i ? 'sel' : ''} ${t.need > s.bolts ? 'lk' : ''}" data-t="${i}" aria-label="Truck ${i + 1}">${A.truck(t, t.need > s.bolts)}${t.need > s.bolts ? need(t) : ''}</button>`).join('')}</div>
      <div class="shelf">${A.HEROES.map((t, i) => `<button class="tilebtn ${s.hero === i ? 'sel' : ''} ${t.need > s.bolts ? 'lk' : ''}" data-h="${i}" aria-label="Hero ${i + 1}">${A.hero(t, t.need > s.bolts)}${t.need > s.bolts ? need(t) : ''}</button>`).join('')}</div></div>`, 'garpg');
    $('#hm').onclick = () => home(false); L.say(['garage']);
    const set = (k, i, list, b) => { if (list[i].need > s.bolts) { L.shake(b); L.sfx.nope(); L.say(['locked']); return; } s[k] = i; L.save(); L.sfx.up(); $$(`[data-${k[0]}]`).forEach(x => x.classList.toggle('sel', x === b)); L.burst(...L.center(b)); };
    $$('[data-t]').forEach(b => b.onclick = () => set('truck', +b.dataset.t, A.TRUCKS, b)); $$('[data-h]').forEach(b => b.onclick = () => set('hero', +b.dataset.h, A.HEROES, b));
  }

  // ---------- for grown-ups ----------
  function gate() {
    if (!L.db.pin) return report();
    screen(`<div class="mid"><form class="card" id="pf"><label>Grown-up PIN<input id="pin" inputmode="numeric" type="password" maxlength="4" autocomplete="off"></label><button class="tbtn">Open</button> <button type="button" class="tbtn alt" id="bk">Back</button></form></div>`, 'rep');
    $('#pf').onsubmit = e => { e.preventDefault(); if ($('#pin').value === L.db.pin) report(); else { $('#pin').value = ''; L.shake($('#pf')); } }; $('#bk').onclick = () => home(false);
  }
  function report() {
    const p = L.me(), s = L.st(), know = k => { const x = s.letters[k]; return !x ? 'new' : x.run >= 2 ? 'yes' : 'work'; }, letters = L.data.groups.join('').split('').sort(), picks = L.db.soundPick || {};
    screen(`<div class="sheet"><p class="row"><button class="tbtn" id="bk">Back to the game</button></p><h1>${esc(p.nick)}'s progress</h1><p>${s.bolts} rounds finished. Each game moves up after 4 right in a row (or 5 of 6) on the first try, and steps back if it gets too hard. You can also set a level yourself.</p><p>Silent mode (the speaker button on his home screen) turns off the voice and sounds. Games that need the voice are grayed out until it is back on, and the hand button shows him what to do.</p>
      ${ORDER.map(g => { const x = L.game(g), n = x.log.length, r = x.log.reduce((a, b) => a + b, 0); return `<section class="card"><h2>${G[g].skill}</h2><p class="sub">${G[g].name}, ${x.rounds} round${x.rounds === 1 ? '' : 's'}</p><div class="meter">${G[g].levels.map((_, i) => `<i class="${i + 1 < x.lv ? 'ok' : i + 1 === x.lv ? 'now' : ''}"></i>`).join('')}</div>
        <p><b>Working on:</b> ${G[g].levels[x.lv - 1]}.${n ? ` ${r} of his last ${n} right on the first try.` : ' Not played yet.'}</p><label>Level <select data-lv="${g}">${G[g].levels.map((t, i) => `<option value="${i + 1}" ${x.lv === i + 1 ? 'selected' : ''}>${i + 1}. ${t}</option>`).join('')}</select></label></section>`; }).join('')}
      <section class="card"><h2>Letter sounds</h2><p>Green: right the last two times. Yellow: still learning. Gray: not asked yet. Tap a letter to hear it, and pick the recording that sounds clearest to you.</p><div class="abc">${letters.map(k => `<button class="ltr ${know(k)}" data-l="${k}">${k}</button>`).join('')}</div><div class="takes" id="takes"></div></section>
      <section class="card"><h2>Start over</h2><p>Clears levels, bolts and unlocks for ${esc(p.nick)}. Nobody else's progress is touched.</p><button class="tbtn red" id="rs">Reset progress</button></section></div>`, 'rep');
    window.scrollTo(0, 0); $('#bk').onclick = () => home(false);
    $$('[data-lv]').forEach(e => e.onchange = () => { const x = L.game(e.dataset.lv); x.lv = +e.value; x.hist = []; x.top = Math.max(x.top, x.lv); L.save(); report(); });
    $$('[data-l]').forEach(b => b.onclick = () => { const k = b.dataset.l, a = L.data.anchors[k][0]; $$('.ltr').forEach(x => x.classList.toggle('sel', x === b)); const cur = picks[k] || 1; $('#takes').innerHTML = `<b>${k}</b>, ${k === 'x' ? 'like the end of fox' : 'like ' + a}: ${[1, 2, 3].map(n => `<button class="tbtn alt ${n === cur ? 'sel' : ''}" data-n="${n}">Recording ${n}</button>`).join(' ')}`; L.say(['s_' + k], null, true); $$('[data-n]', $('#takes')).forEach(t => t.onclick = () => { picks[k] = +t.dataset.n; L.db.soundPick = picks; L.save(); $$('[data-n]', $('#takes')).forEach(x => x.classList.toggle('sel', x === t)); L.say(['s_' + k], null, true); }); });
    let sure = false; $('#rs').onclick = e => { if (!sure) { sure = true; e.target.textContent = 'Tap again to reset'; return; } p.little = L.blank(); L.save(); report(); };
  }

  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // never play on from a stale copy of the saved data
  (async function start() {
    L.load(); try { L.data = await L.getJSON('data/content.json'); L.data.slow = await L.getJSON('data/slow.json'); } catch (e) { app().innerHTML = '<div class="mid"><div class="card">Could not load the games. Check the connection and try again.</div></div>'; return; }
    if (IN_ACADEMY) fetch('../../monster-truck/voice/manifest.json').then(r => r.json()).then(j => { nameClips = j; }).catch(() => { });
    // The newest copy first, but never more than three seconds of waiting.
    if (L.sync) { L.canReplace = () => true; await Promise.race([L.sync.now(), new Promise(r => setTimeout(r, 3000))]); L.canReplace = () => false; }
    const q = new URLSearchParams(location.search), id = q.get('p'), kid = id && L.db.profiles[id]; L.ui = { play, home, report, pick, enter, garage };
    if (kid && kid.little) { L.kid = id; fill(); q.get('grown') ? gate() : home(true); } else pick();
    // Fetch every clip quietly so nothing waits on the network mid-game.
    const all = [...Object.keys(await L.getJSON('data/lines.json')), ...L.data.words.map(w => 'v_' + w)]; (async () => { for (const c of all) await L.blob(c).catch(() => { }); L.cached = true; })();
  })();
})();
