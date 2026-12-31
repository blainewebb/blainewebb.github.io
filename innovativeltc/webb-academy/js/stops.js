// The daily stops: Math Arcade (5 game types), Word Lab, Story Time, plus the Meteor Math bonus game.
// Math questions are generated for each player's grade, so a replay gives new questions.
(function () {
  const WA = window.WA, $ = WA.$, esc = WA.esc, R = WA.rand;
  const app = () => $('#app');
  const st = document.createElement('style');
  st.textContent = `.fr{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1;margin:0 .08em}
  .fr b{border-bottom:.08em solid currentColor;padding:0 .1em}.fr b,.fr i{font-style:normal;font-weight:800}
  .gametitle{display:flex;align-items:center;gap:10px}.gametitle .ic{font-size:44px}`;
  document.head.appendChild(st);
  const fr = (a, b) => `<span class="fr"><b>${a}</b><i>${b}</i></span>`;
  const gcd = (a, b) => b ? gcd(b, a % b) : a;

  function header(title, icon, total, idx, results) {
    const dots = Array.from({ length: total }, (_, i) => `<i class="${results[i] === true ? 'ok' : results[i] === false ? 'no' : i === idx ? 'cur' : ''}"></i>`).join('');
    return `<div class="head"><button class="btn small" data-act="home">✕</button><h2 class="gametitle"><span class="ic">${icon}</span>${esc(title)}</h2></div><div class="prog">${dots}</div>`;
  }
  function numPad(onEnter, maxLen) {
    let v = '';
    const box = document.createElement('div');
    box.innerHTML = `<div class="answer" id="ans">&nbsp;</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del">⌫</button><button data-k="0">0</button><button data-k="ok" class="enter">✓</button></div>`;
    const show = () => { box.querySelector('#ans').innerHTML = v || '&nbsp;'; };
    box.addEventListener('click', e => {
      const k = e.target.closest('[data-k]'); if (!k) return; const key = k.dataset.k;
      if (key === 'del') v = v.slice(0, -1); else if (key === 'ok') { if (v) onEnter(+v, () => { v = ''; show(); }); return; } else if (v.length < (maxLen || 5)) v += key;
      show();
    });
    return box;
  }

  // ---------- math generators ----------
  const GEN = {
    facts(g) {
      let q, a;
      const r = Math.random();
      if (g <= 3) { const x = R(2, 6), y = R(2, 10); q = `${x} × ${y}`; a = x * y; }
      else if (g === 4) {
        const x = R(2, 10), y = R(2, 10);
        if (r < 0.7) { q = `${x} × ${y}`; a = x * y; } else { q = `${x * y} ÷ ${x}`; a = y; }
      } else {
        if (r < 0.4) { const x = R(11, 49), y = R(2, 9); q = `${x} × ${y}`; a = x * y; }
        else if (r < 0.7) { const x = R(6, 12), y = R(6, 12); q = `${x} × ${y}`; a = x * y; }
        else { const d = R(2, 9), qq = R(11, 25); q = `${d * qq} ÷ ${d}`; a = qq; }
      }
      const set = new Set([a]);
      const near = [a + 1, a - 1, a + 10, a - 10, a + 2, a + (a > 20 ? 5 : 3), Math.round(a * 1.1), a - 2];
      for (const n of WA.shuffle(near)) { if (set.size >= 4) break; if (n > 0 && !set.has(n)) set.add(n); }
      return { q, a, opts: WA.shuffle([...set]) };
    },
    numberline(g, i) {
      if (g <= 4) {
        if (i % 2 === 0) { const b = WA.pick([2, 3, 4, 5, 6, 8, 10]), a = R(1, b - 1); return { label: fr(a, b), min: 0, max: 1, step: 1 / b, target: a / b, snap: true, ends: ['0', '1'] }; }
        let t; do { t = R(3, 97); } while (t % 10 === 0); return { label: String(t), min: 0, max: 100, step: 10, target: t, tol: 4, ends: ['0', '100'] };
      }
      if (i % 2 === 0) { let t; do { t = R(3, 97); } while (t % 10 === 0); return { label: '0.' + String(t).padStart(2, '0'), min: 0, max: 1, step: 0.1, target: t / 100, tol: 0.03, ends: ['0', '1'] }; }
      const w = R(0, 2), b = WA.pick([2, 4, 4, 3]), a = R(1, b - 1);
      return { label: (w ? `${w} ` : '') + fr(a, b), min: 0, max: 3, step: 1 / b, target: w + a / b, snap: true, ends: ['0', '1', '2', '3'] };
    },
    pizza(g, i) {
      if (g <= 4) {
        const b = WA.pick([2, 3, 4, 6]), k = (i % 2 === 0 && b <= 4) ? 2 : 1, a = R(1, b - 1);
        return { label: `Shade ${fr(a, b)} of the pie`, n: b * k, target: a * k, explain: k > 1 ? `${fr(a, b)} is the same as ${fr(a * k, b * k)}.` : '' };
      }
      const pairs = [[2, 4], [2, 8], [4, 8], [3, 6], [2, 6], [3, 12], [4, 12], [6, 12]];
      const [b, d] = WA.pick(pairs), k = d / b;
      if (i % 3 === 2) { const a = R(1, b - 1), aa = a * k, c = R(1, Math.max(1, aa - 1)); return { label: `Shade ${fr(a, b)} − ${fr(c, d)}`, n: d, target: aa - c, explain: `${fr(a, b)} = ${fr(aa, d)}, and ${aa} − ${c} = ${aa - c}.` }; }
      let a, c; do { a = R(1, b - 1); c = R(1, d - 1); } while (a * k + c > d);
      return { label: `Shade ${fr(a, b)} + ${fr(c, d)}`, n: d, target: a * k + c, explain: `${fr(a, b)} = ${fr(a * k, d)}, so the total is ${fr(a * k + c, d)}.` };
    },
    pattern(g) {
      let f, rule;
      if (g <= 4) { if (Math.random() < 0.5) { const k = R(2, 9); f = x => x * k; rule = `times ${k}`; } else { const k = R(3, 19); f = x => x + k; rule = `plus ${k}`; } }
      else {
        const a = R(2, 6), b = R(1, 9);
        if (Math.random() < 0.6) { f = x => a * x + b; rule = `times ${a}, then plus ${b}`; } else { f = x => a * x - b; rule = `times ${a}, then minus ${b}`; }
      }
      const ins = WA.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 4);
      const ask = g <= 4 ? ins[3] : ins[3] + R(2, 10);
      return { rows: ins.slice(0, 3).map(x => [x, f(x)]), ask, a: f(ask), rule };
    },
    area(g, i) {
      const w = R(2, 8), h = R(2, 6);
      if (g <= 4) return i % 2 === 0 ? { label: `Build a rectangle with an area of <b>${w * h}</b> squares.`, A: w * h } : { label: `Build a rectangle with a perimeter of <b>${2 * (w + h)}</b>.`, P: 2 * (w + h) };
      return { label: `Build a rectangle with an area of <b>${w * h}</b> squares and a perimeter of <b>${2 * (w + h)}</b>.`, A: w * h, P: 2 * (w + h) };
    }
  };
  const COUNT = { facts: 10, numberline: 5, pizza: 5, pattern: 5, area: 4 };

  // ---------- Math Arcade ----------
  function mathStop(day) {
    const D = WA.dayData(day), games = D.math.games, g = WA.grade('math');
    const tally = { right: 0, total: 0 };
    WA.say(`d${day}.math`);
    let gi = 0;
    const next = () => {
      if (gi >= games.length) { const res = WA.finishStop(day, 'math', WA.medalFor(tally.right / Math.max(1, tally.total)), { score: tally }); return WA.medalScreen(res, () => WA.go('home')); }
      const gm = games[gi++];
      intro(gm, () => GAMES[gm.type](gm, g, (r, t) => { tally.right += r; tally.total += t; next(); }));
    };
    next();
  }
  function intro(gm, start) {
    app().innerHTML = `<div class="stage center"><div class="head"><button class="btn small" data-act="home">✕</button><h2>${esc(gm.name)}</h2></div>
      <div style="font-size:110px">${gm.icon}</div><p class="muted">${{ facts: 'Beat the clock!', numberline: 'Tap the line where the number goes.', pizza: 'Tap slices to shade the right amount.', pattern: 'Crack the secret rule.', area: 'Drag on the grid to build rectangles.' }[gm.type]}</p>
      <button class="btn go" id="startg" style="font-size:26px;padding:18px 40px">Start ▶</button></div>`;
    if (!WA.audio.paused) { /* the stop intro is still talking */ } else WA.say('g_' + gm.type);
    $('#startg').onclick = () => { WA.say('g_' + gm.type); start(); };
  }

  const GAMES = {
    facts(gm, g, done) {
      const N = COUNT.facts, TIME = g >= 5 ? 90 : 75, res = [];
      let i = 0, left = TIME, cur = null, locked = false, over = false;
      const tick = setInterval(() => { left -= 0.25; const t = $('#tm'); if (t) t.style.width = Math.max(0, left / TIME * 100) + '%'; if (left <= 0) end(); }, 250);
      WA.onLeave = () => clearInterval(tick);
      function end() { if (over) return; over = true; clearInterval(tick); WA.onLeave = null; app().onclick = null; while (res.length < N) res.push(false); done(res.filter(Boolean).length, N); }
      function show() {
        if (i >= N) return end();
        cur = WA._cur = GEN.facts(g); locked = false;
        app().innerHTML = `<div class="stage">${header(gm.name, gm.icon, N, i, res)}<div class="timer"><i id="tm" style="width:${left / TIME * 100}%"></i></div>
          <div class="big">${cur.q} = ?</div><div class="opts">${cur.opts.map(o => `<button class="opt" data-o="${o}">${o}</button>`).join('')}</div>
          <p class="center" id="combo" style="font:800 22px var(--display)">${res.length && res[res.length - 1] ? '⚡ Keep going!' : ''}</p></div>`;
      }
      app().onclick = e => {
        const b = e.target.closest('[data-o]'); if (!b || locked) return; locked = true;
        const ok = +b.dataset.o === cur.a; res.push(ok); WA.answer(ok, { quiet: true });
        b.classList.add(ok ? 'ok' : 'no');
        if (!ok) app().querySelector(`[data-o="${cur.a}"]`).classList.add('ok');
        WA.later(() => { if (over) return; i++; show(); }, ok ? 350 : 900);
      };
      show();
    },
    numberline(gm, g, done) {
      const N = COUNT.numberline, res = []; let i = 0, it, tries = 0;
      const X0 = 60, X1 = 940, xOf = v => X0 + (v - it.min) / (it.max - it.min) * (X1 - X0);
      function show() {
        if (i >= N) { app().onclick = null; return done(res.filter(Boolean).length, N); }
        it = WA._cur = GEN.numberline(g, i); tries = 0;
        const ticks = []; for (let v = it.min; v <= it.max + 1e-9; v += it.step) ticks.push(v);
        const endLbl = it.ends.map((t, k) => `<text x="${xOf(it.min + k * (it.max - it.min) / (it.ends.length - 1))}" y="200" text-anchor="middle" font-size="34" font-weight="800" fill="currentColor">${t}</text>`).join('');
        app().innerHTML = `<div class="stage">${header(gm.name, gm.icon, N, i, res)}
          <p class="center" style="font-size:22px">Where does this number go?</p><div class="big">${it.label}</div>
          <div class="card" style="padding:8px"><svg class="nl" viewBox="0 0 1000 230" id="nl">
            <rect x="0" y="0" width="1000" height="230" fill="transparent"/>
            <line x1="${X0}" y1="140" x2="${X1}" y2="140" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
            ${ticks.map((v, k) => `<line x1="${xOf(v)}" y1="${k === 0 || k === ticks.length - 1 ? 115 : 125}" x2="${xOf(v)}" y2="${k === 0 || k === ticks.length - 1 ? 165 : 155}" stroke="currentColor" stroke-width="5"/>`).join('')}
            ${endLbl}<g id="mk"></g><text id="hero" x="${X0}" y="100" font-size="64" text-anchor="middle" style="transition:all .45s cubic-bezier(.3,1.6,.6,1)">${gm.icon}</text>
          </svg></div><div id="fb"></div></div>`;
        const svg = $('#nl');
        svg.onpointerdown = ev => {
          if (svg.dataset.lock) return;
          const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
          const p = pt.matrixTransform(svg.getScreenCTM().inverse());
          let v = it.min + (Math.min(X1, Math.max(X0, p.x)) - X0) / (X1 - X0) * (it.max - it.min);
          if (it.snap) v = Math.round(v / it.step) * it.step;
          const x = xOf(v), hero = $('#hero'); hero.setAttribute('x', x); hero.setAttribute('y', 100);
          const ok = it.snap ? Math.abs(v - it.target) < it.step / 2 : Math.abs(v - it.target) <= it.tol;
          tries++;
          if (ok) {
            svg.dataset.lock = 1; if (tries === 1) res.push(true); WA.answer(tries === 1);
            $('#fb').innerHTML = `<div class="fb ok">Yes! Right on the spot.</div>`;
            WA.later(() => { i++; show(); }, 1100);
          } else if (tries === 1) {
            WA.answer(false);
            $('#fb').innerHTML = `<div class="fb no">Not quite. ${v < it.target ? 'Go a little more to the right.' : 'Go a little more to the left.'} Tap again!</div>`;
          } else {
            svg.dataset.lock = 1; res.push(false); WA.boop();
            $('#mk').innerHTML = `<line x1="${xOf(it.target)}" y1="105" x2="${xOf(it.target)}" y2="175" stroke="#1fa463" stroke-width="10"/><text x="${xOf(it.target)}" y="60" text-anchor="middle" font-size="40">⭐</text>`;
            $('#fb').innerHTML = `<div class="fb hint">It goes at the star. Next one!</div>`;
            WA.later(() => { i++; show(); }, 1800);
          }
        };
      }
      show();
    },
    pizza(gm, g, done) {
      const N = COUNT.pizza, res = []; let i = 0, it, tries = 0, on;
      function slices() {
        const n = it.n, C = 150, Rr = 130; let s = '';
        for (let k = 0; k < n; k++) {
          const a0 = (k / n) * 2 * Math.PI - Math.PI / 2, a1 = ((k + 1) / n) * 2 * Math.PI - Math.PI / 2;
          const p0 = [C + Rr * Math.cos(a0), C + Rr * Math.sin(a0)], p1 = [C + Rr * Math.cos(a1), C + Rr * Math.sin(a1)];
          s += `<path data-sl="${k}" d="M${C},${C} L${p0[0].toFixed(1)},${p0[1].toFixed(1)} A${Rr},${Rr} 0 ${n === 1 ? 1 : 0},1 ${p1[0].toFixed(1)},${p1[1].toFixed(1)} Z" fill="${on[k] ? '#ff9f1c' : '#fff4dc'}" stroke="#8a4b12" stroke-width="4"/>`;
          if (on[k]) { const am = (a0 + a1) / 2; s += `<text x="${C + 80 * Math.cos(am)}" y="${C + 80 * Math.sin(am) + 10}" text-anchor="middle" font-size="26" pointer-events="none">🍓</text>`; }
        }
        return s;
      }
      function draw() { $('#pie').innerHTML = `<circle cx="150" cy="150" r="140" fill="#e0a458"/>` + slices(); $('#cnt').textContent = `${on.filter(Boolean).length} of ${it.n} slices shaded`; }
      function show() {
        if (i >= N) { app().onclick = null; return done(res.filter(Boolean).length, N); }
        it = WA._cur = GEN.pizza(g, i); tries = 0; on = Array(it.n).fill(false);
        app().innerHTML = `<div class="stage">${header(gm.name, gm.icon, N, i, res)}<div class="big" style="font-size:clamp(30px,7vw,48px)">${it.label}</div>
          <div style="max-width:340px;margin:0 auto"><svg class="pie" viewBox="0 0 300 300" id="pie"></svg></div>
          <p class="center muted" id="cnt"></p><div class="row" style="justify-content:center"><button class="btn good" id="chk">Check ✓</button></div><div id="fb"></div></div>`;
        draw();
        $('#pie').onclick = e => { const s = e.target.closest('[data-sl]'); if (!s) return; on[+s.dataset.sl] = !on[+s.dataset.sl]; draw(); };
        $('#chk').onclick = () => {
          const n = on.filter(Boolean).length, ok = n === it.target; tries++;
          if (ok) { if (tries === 1) res.push(true); WA.answer(tries === 1); $('#fb').innerHTML = `<div class="fb ok">Delicious! ${it.explain || ''}</div>`; $('#chk').disabled = true; WA.later(() => { i++; show(); }, 1500); }
          else if (tries === 1) { WA.answer(false); $('#fb').innerHTML = `<div class="fb no">Not quite. You need ${n < it.target ? 'more' : 'fewer'} slices. Try again!</div>`; }
          else { res.push(false); WA.boop(); $('#chk').disabled = true; $('#fb').innerHTML = `<div class="fb hint">The answer is ${it.target} slices. ${it.explain || ''}</div>`; WA.later(() => { i++; show(); }, 2600); }
        };
      }
      show();
    },
    pattern(gm, g, done) {
      const N = COUNT.pattern, res = []; let i = 0, it, tries = 0;
      function show() {
        if (i >= N) return done(res.filter(Boolean).length, N);
        it = WA._cur = GEN.pattern(g); tries = 0; let lock = false;
        app().innerHTML = `<div class="stage">${header(gm.name, gm.icon, N, i, res)}<p class="center" style="font-size:22px">The machine follows a secret rule. What comes out?</p>
          <div class="patwrap"><div class="machine"><div class="h">IN</div><div class="h">OUT ${gm.icon}</div>${it.rows.map(([a, b]) => `<div>${a}</div><div>${b}</div>`).join('')}<div class="q">${it.ask}</div><div class="q">?</div></div>
          <div id="padbox"></div></div><div id="fb"></div></div>`;
        $('#padbox').appendChild(numPad((v, clear) => {
          if (lock) return; tries++;
          if (v === it.a) { lock = true; if (tries === 1) res.push(true); WA.answer(tries === 1); $('#fb').innerHTML = `<div class="fb ok">Cracked it! The rule is ${it.rule}.</div>`; WA.later(() => { i++; show(); }, 1500); }
          else if (tries === 1) { WA.answer(false); clear(); $('#fb').innerHTML = `<div class="fb no">Not quite. Look at how each IN number changes. Is it adding, or multiplying?</div>`; }
          else { lock = true; res.push(false); WA.boop(); $('#fb').innerHTML = `<div class="fb hint">The rule is ${it.rule}, so ${it.ask} makes ${it.a}.</div>`; WA.later(() => { i++; show(); }, 2600); }
        }));
      }
      show();
    },
    area(gm, g, done) {
      const N = COUNT.area, res = [], W = 10, H = 8, S = 60; let i = 0, it, tries = 0, a0 = null, rc = null;
      function drawRect() {
        const r = $('#rect');
        if (!rc) { r.setAttribute('width', 0); $('#info').innerHTML = 'Drag across the grid.'; return; }
        const x = Math.min(rc[0], rc[2]), y = Math.min(rc[1], rc[3]), w = Math.abs(rc[2] - rc[0]) + 1, h = Math.abs(rc[3] - rc[1]) + 1;
        r.setAttribute('x', x * S); r.setAttribute('y', y * S); r.setAttribute('width', w * S); r.setAttribute('height', h * S);
        $('#info').innerHTML = `${w} × ${h} &nbsp; Area <b>${w * h}</b> &nbsp; Perimeter <b>${2 * (w + h)}</b>`;
      }
      function show() {
        if (i >= N) return done(res.filter(Boolean).length, N);
        it = WA._cur = GEN.area(g, i); tries = 0; rc = null;
        let cells = ''; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells += `<rect x="${x * S}" y="${y * S}" width="${S}" height="${S}" fill="#fff" stroke="#cbd5e1" stroke-width="2"/>`;
        app().innerHTML = `<div class="stage">${header(gm.name, gm.icon, N, i, res)}<p class="center" style="font-size:22px">${it.label}</p>
          <div class="card" style="padding:8px"><svg class="grid" viewBox="-4 -4 ${W * S + 8} ${H * S + 8}" id="grid">${cells}<rect id="rect" fill="rgba(58,134,255,.45)" stroke="#1d4ed8" stroke-width="6" rx="4" width="0" height="0"/></svg></div>
          <p class="center" id="info" style="font:800 22px var(--display)"></p>
          <div class="row" style="justify-content:center"><button class="btn good" id="chk">Check ✓</button></div><div id="fb"></div></div>`;
        drawRect();
        const svg = $('#grid');
        const cell = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return [Math.max(0, Math.min(W - 1, Math.floor(p.x / S))), Math.max(0, Math.min(H - 1, Math.floor(p.y / S)))]; };
        svg.onpointerdown = ev => { ev.preventDefault(); svg.setPointerCapture(ev.pointerId); a0 = cell(ev); rc = [...a0, ...a0]; drawRect(); };
        svg.onpointermove = ev => { if (!a0) return; const c = cell(ev); rc = [...a0, ...c]; drawRect(); };
        svg.onpointerup = () => { a0 = null; };
        $('#chk').onclick = () => {
          if (!rc) return;
          const w = Math.abs(rc[2] - rc[0]) + 1, h = Math.abs(rc[3] - rc[1]) + 1;
          const ok = (!it.A || w * h === it.A) && (!it.P || 2 * (w + h) === it.P); tries++;
          if (ok) { if (tries === 1) res.push(true); WA.answer(tries === 1); $('#fb').innerHTML = `<div class="fb ok">Built it! ${w} × ${h} works.</div>`; $('#chk').disabled = true; WA.later(() => { i++; show(); }, 1500); }
          else if (tries === 1) { WA.answer(false); $('#fb').innerHTML = `<div class="fb no">Not quite. Area counts the squares inside. Perimeter is the distance around the edge. Try again!</div>`; }
          else {
            res.push(false); WA.boop(); $('#chk').disabled = true;
            let sol = null; for (let ww = 1; ww <= W && !sol; ww++) for (let hh = 1; hh <= H; hh++) if ((!it.A || ww * hh === it.A) && (!it.P || 2 * (ww + hh) === it.P)) { sol = [ww, hh]; break; }
            rc = [0, 0, sol[0] - 1, sol[1] - 1]; drawRect(); $('#fb').innerHTML = `<div class="fb hint">Here's one that works: ${sol[0]} × ${sol[1]}.</div>`; WA.later(() => { i++; show(); }, 2800);
          }
        };
      }
      show();
    }
  };

  // ---------- Word Lab ----------
  function wordsStop(day) {
    const D = WA.dayData(day), W = D.words, g = WA.grade('english');
    const spell = (g <= 4 ? W.spelling.slice(0, 5).map((s, k) => [s, k + 1]) : W.spelling.slice(1, 6).map((s, k) => [s, k + 2]));
    const steps = [...spell.map(([s, n]) => ({ t: 'spell', s, n })), ...W.fix.map(f => ({ t: 'fix', f })), { t: 'sort' }];
    const total = spell.length + W.fix.length + W.sort.items.length;
    let right = 0, si = 0, lastIntro = '';
    const res = [];
    WA.say(`d${day}.words`);
    const hdr = () => `<div class="stage">${header(W.title, '📝', steps.length, si, res)}`;
    function next() {
      if (si >= steps.length) { const r = WA.finishStop(day, 'words', WA.medalFor(right / total), { score: { right, total } }); return WA.medalScreen(r, () => WA.go('home')); }
      const s = steps[si];
      if (s.t !== lastIntro && si > 0) { WA.say(s.t === 'fix' ? 'w_fix' : s.t === 'sort' ? 'w_sort' : 'w_spell'); }
      lastIntro = s.t;
      ({ spell: doSpell, fix: doFix, sort: doSort })[s.t](s);
    }
    function doSpell(s) {
      let tries = 0;
      app().innerHTML = hdr() + `<p class="center" style="font-size:22px">Spelling Bee 🐝 Listen, then spell the word.</p>
        <div class="row" style="justify-content:center;margin:10px 0"><button class="speak" id="hear" aria-label="Hear the word">🔊</button></div>
        <p class="center muted" id="sent">${esc(s.s.sentence.replace(new RegExp(s.s.word, 'i'), '_____'))}</p>
        <input class="spellin" id="sp" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" aria-label="Type the word">
        <div class="row" style="justify-content:center;margin-top:12px"><button class="btn good" id="chk">Check ✓</button></div><div id="fb"></div></div>`;
      const hear = () => WA.say(`d${day}.spell${s.n}`);
      $('#hear').onclick = hear; WA.later(hear, si === 0 ? 4500 : 300);
      const inp = $('#sp'); inp.focus();
      const check = () => {
        const v = inp.value.trim().toLowerCase(); if (!v || $('#chk').disabled) return; tries++;
        if (v === s.s.word.toLowerCase()) { if (tries === 1) right++; res.push(tries === 1); WA.answer(tries === 1); $('#fb').innerHTML = `<div class="fb ok">Correct! ${esc(s.s.word)}</div>`; $('#chk').disabled = true; WA.later(() => { si++; next(); }, 1200); }
        else if (tries === 1) { WA.answer(false); $('#fb').innerHTML = `<div class="fb no">Almost. Listen again and try once more.</div>`; inp.select(); hear(); }
        else { res.push(false); WA.boop(); $('#chk').disabled = true; $('#fb').innerHTML = `<div class="fb hint">It's spelled <b style="font-size:28px;letter-spacing:2px">${esc(s.s.word)}</b>.</div>`; WA.later(() => { si++; next(); }, 2400); }
      };
      $('#chk').onclick = check; inp.onkeydown = e => { if (e.key === 'Enter') check(); };
    }
    function doFix(s) {
      const f = s.f; let tries = 0, found = false;
      const words = f.s.split(' ');
      app().innerHTML = hdr() + `<p class="center" style="font-size:22px">🔧 Fix the sentence. Tap the word that's wrong.</p>
        <div class="card center" id="sent">${words.map((w, k) => `<button class="word" data-w="${k}">${esc(w)}</button>`).join(' ')}</div><div id="opts"></div><div id="fb"></div></div>`;
      $('#sent').onclick = e => {
        const b = e.target.closest('[data-w]'); if (!b || found) return;
        const w = words[+b.dataset.w].replace(/[.,!?]$/, '');
        if (w === f.bad) {
          found = true; b.classList.add('sel');
          $('#opts').innerHTML = `<p class="center">Pick the fix:</p><div class="opts">${WA.shuffle(f.opts).map(o => `<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
        } else { tries++; WA.answer(false); b.classList.add('no'); WA.later(() => b.classList.remove('no'), 400); }
      };
      $('#opts').onclick = e => {
        const b = e.target.closest('[data-o]'); if (!b || $('#opts').dataset.lock) return;
        if (b.dataset.o === f.ans) {
          $('#opts').dataset.lock = 1; b.classList.add('ok'); const first = tries === 0; if (first) right++; res.push(first); WA.answer(first);
          $('#fb').innerHTML = `<div class="fb ok">Fixed! ${esc(f.why)}</div>`; WA.later(() => { si++; next(); }, 2200);
        } else { tries++; WA.answer(false); b.classList.add('no'); }
      };
    }
    function doSort() {
      const S = W.sort; let sel = null; const tried = {}; const placed = {};
      app().innerHTML = hdr() + `<p class="center" style="font-size:22px">🗂️ ${esc(S.prompt)}</p><div class="card center" id="pool"></div>
        <div class="buckets">${S.buckets.map((b, k) => `<div class="bucket" data-b="${k}"><b>${esc(b)}</b><div class="in"></div></div>`).join('')}</div><div id="fb"></div></div>`;
      const pool = () => { $('#pool').innerHTML = S.items.map((it, k) => placed[k] ? '' : `<button class="word ${sel === k ? 'sel' : ''}" data-i="${k}">${esc(it.w)}</button>`).join('') || '<span class="muted">All sorted!</span>'; };
      pool();
      $('#pool').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; sel = +b.dataset.i; pool(); };
      app().querySelector('.buckets').onclick = e => {
        const bk = e.target.closest('[data-b]'); if (!bk || sel == null) return;
        const it = S.items[sel];
        if (+bk.dataset.b === it.b) {
          placed[sel] = true; if (!tried[sel]) right++; WA.answer(!tried[sel], { quiet: true });
          bk.querySelector('.in').insertAdjacentHTML('beforeend', `<span class="word ok">${esc(it.w)}</span>`); sel = null; pool();
          if (Object.keys(placed).length === S.items.length) { res.push(true); $('#fb').innerHTML = `<div class="fb ok">All sorted!</div>`; WA.later(() => { si++; next(); }, 1300); }
        } else { tried[sel] = true; WA.answer(false, { quiet: true }); bk.classList.add('no'); $('#fb').innerHTML = `<div class="fb no">Not that box. Try another one.</div>`; WA.later(() => bk.classList.remove('no'), 400); }
      };
    }
    next();
  }

  // ---------- Story Time ----------
  function storyStop(day) {
    const D = WA.dayData(day), S = D.story;
    let timing = null, playing = false, qi = -1, right = 0; const res = [];
    WA.getJSON(`audio/emma/d${day}.story.json`).then(j => { timing = j; }).catch(() => { });
    WA.say(`d${day}.story`);
    const sentHTML = () => S.sentences.map((s, k) => `<span class="s" data-s="${k}">${s.split(' ').map(w => `<span class="w">${esc(w)}</span>`).join(' ')}</span>`).join(' ');
    function render() {
      app().innerHTML = `<div class="stage"><div class="head"><button class="btn small" data-act="home">✕</button><h2>📖 ${esc(S.title)}</h2></div>
        <p>${S.kind === 'true' ? '<span class="badge">True story</span>' : '<span class="badge fic">Made-up story</span>'}</p>
        <div class="row"><button class="btn go" id="play">▶ Listen</button><span class="muted small">Emma reads it to you. Follow the yellow words.</span></div>
        <div class="card story" id="story">${sentHTML()}</div>
        ${S.sources && S.sources.length ? `<p class="small muted">Facts from: ${S.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('; ')}</p>` : ''}
        <div class="row" style="justify-content:center"><button class="btn pink" id="toq">Answer the questions ➜</button></div></div>`;
      $('#play').onclick = () => playing ? stop() : play();
      $('#toq').onclick = () => { stop(); WA.say('story_q'); WA.later(() => question(0), 200); };
    }
    function stop() { playing = false; WA.hush(); const b = $('#play'); if (b) b.textContent = '▶ Listen'; app().querySelectorAll('.s.now,.w.on').forEach(x => x.classList.remove('now', 'on')); }
    function play() {
      if (WA.db.muted) { WA.toast('Voice is off. Tap 🔇 at the top to turn it on.'); return; }
      playing = true; $('#play').textContent = '⏸ Pause';
      const A = WA.audio; A.onended = null; A.ontimeupdate = null; A.pause(); A.src = `audio/emma/d${day}.story.mp3`;
      A.play().catch(() => stop());
      A.onended = () => stop();
      A.ontimeupdate = () => {
        if (!timing) return; const t = A.currentTime, st = timing.starts;
        // index 0 is the title; sentence k is starts[k+1]
        let k = -1; for (let j = 1; j < st.length; j++) if (t >= st[j]) k = j - 1;
        app().querySelectorAll('.s.now').forEach(x => { if (+x.dataset.s !== k) x.classList.remove('now'); });
        if (k < 0) return;
        const el = app().querySelector(`.s[data-s="${k}"]`); if (!el) return; el.classList.add('now');
        const a = st[k + 1], b = k + 2 < st.length ? st[k + 2] : A.duration || a + 4;
        const ws = el.querySelectorAll('.w'), lens = [...ws].map(w => w.textContent.length + 2), tot = lens.reduce((x, y) => x + y, 0);
        const frac = Math.min(1, (t - a) / Math.max(0.5, (b - a) * 0.88)); let acc = 0, wi = 0;
        for (; wi < lens.length; wi++) { acc += lens[wi]; if (acc / tot >= frac) break; }
        ws.forEach((w, j) => w.classList.toggle('on', j === Math.min(wi, ws.length - 1)));
        if (el.getBoundingClientRect().bottom > innerHeight - 40 || el.getBoundingClientRect().top < 60) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      };
    }
    function question(i) {
      qi = i;
      if (i >= S.questions.length) { const r = WA.finishStop(day, 'story', WA.medalFor(right / S.questions.length), { score: { right, total: S.questions.length } }); return WA.medalScreen(r, () => WA.go('home')); }
      const q = S.questions[i]; let tries = 0;
      WA.later(() => WA.say(`e:d${day}.q${i + 1}`), i === 0 ? 2600 : 200);
      const top = `<div class="stage">${header(S.title, '📖', S.questions.length, i, res)}<div class="row"><button class="speak mini" id="qhear">🔊</button><h3 style="flex:1">${esc(q.q)}</h3></div>`;
      if (q.type === 'evidence') {
        app().innerHTML = top + `<p class="muted small">Tap the sentence in the story.</p><div class="card story pick" id="story">${sentHTML()}</div><div id="fb"></div></div>`;
        $('#story').onclick = e => {
          const s = e.target.closest('[data-s]'); if (!s || $('#story').dataset.lock) return;
          tries++;
          if (+s.dataset.s === q.ans) { $('#story').dataset.lock = 1; s.classList.add('ok'); if (tries === 1) right++; res.push(tries === 1); WA.answer(tries === 1); $('#fb').innerHTML = `<div class="fb ok">That's the proof!</div>`; WA.later(() => question(i + 1), 1700); }
          else if (tries === 1) { WA.answer(false); s.classList.add('no'); WA.later(() => s.classList.remove('no'), 600); $('#fb').innerHTML = `<div class="fb no">Not that one. Look for the sentence that answers the question.</div>`; }
          else { $('#story').dataset.lock = 1; res.push(false); WA.boop(); app().querySelector(`[data-s="${q.ans}"]`).classList.add('ok'); $('#fb').innerHTML = `<div class="fb hint">This is the sentence that shows it.</div>`; WA.later(() => question(i + 1), 2600); }
        };
      } else {
        const order = WA.shuffle(q.opts.map((o, k) => k));
        app().innerHTML = top + `<div class="opts one">${order.map(k => `<button class="opt" data-k="${k}">${esc(q.opts[k])}</button>`).join('')}</div><div id="fb"></div>
          <details class="small muted" style="margin-top:12px"><summary>Peek at the story</summary><div class="story" style="font-size:18px">${sentHTML()}</div></details></div>`;
        app().querySelector('.opts').onclick = e => {
          const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; tries++;
          if (+b.dataset.k === q.ans) { app().querySelectorAll('.opt').forEach(x => x.disabled = true); b.classList.add('ok'); if (tries === 1) right++; res.push(tries === 1); WA.answer(tries === 1); WA.later(() => question(i + 1), 1300); }
          else { WA.answer(false); b.classList.add('no'); b.disabled = true; if (tries >= 2) { app().querySelectorAll('.opt').forEach(x => x.disabled = true); res.push(false); app().querySelector(`[data-k="${q.ans}"]`).classList.add('ok'); WA.later(() => question(i + 1), 2200); } }
        };
      }
      $('#qhear').onclick = () => WA.say(`e:d${day}.q${i + 1}`);
    }
    render();
  }

  // ---------- Meteor Math (bonus game) ----------
  function meteor() {
    const p = WA.me(), g = WA.grade('math');
    let score = 0, lives = 3, timer = null, y = 0, cur = null, speed = 0.55, running = true;
    WA.say('bonus_intro');
    app().innerHTML = `<div class="stage"><div class="head"><button class="btn small" data-act="home">✕</button><h2>☄️ Meteor Math</h2></div>
      <div class="row" style="justify-content:space-between;font:800 24px var(--display)"><span>Score: <b id="sc">0</b></span><span id="lv">❤️❤️❤️</span></div>
      <div class="meteor" id="sky"><div class="rock" id="rock"></div></div><div class="opts" id="mopts" style="margin-top:12px"></div><div id="fb"></div></div>`;
    const sky = $('#sky');
    function spawn() {
      cur = WA._cur = GEN.facts(g); y = -10; speed = Math.min(1.6, 0.5 + score * 0.06);
      $('#rock').innerHTML = `<span>☄️</span>${cur.q}`;
      $('#mopts').innerHTML = cur.opts.map(o => `<button class="opt" data-o="${o}">${o}</button>`).join('');
    }
    function boom(ok) {
      const b = document.createElement('div'); b.className = 'boom'; b.textContent = ok ? '💥' : '🔥';
      b.style.left = '45%'; b.style.top = ok ? y + '%' : '78%'; sky.appendChild(b); WA.later(() => b.remove(), 500);
    }
    function over() {
      running = false; clearInterval(timer); WA.onLeave = null;
      const today = WA.today(); p.meteor = p.meteor || {};
      if (p.meteor.date !== today) p.meteor = { date: today, paid: 0, best: p.meteor.best || 0 };
      p.meteor.best = Math.max(p.meteor.best || 0, score);
      let pay = 0; if (score >= 10 && p.meteor.paid < 3) { pay = 1; p.meteor.paid++; }
      WA.save(); if (pay) WA.addMedals(pay);
      WA.modal(`<div style="font-size:80px">☄️</div><h2>Score: ${score}</h2><p>Best: ${p.meteor.best}</p>
        <p>${pay ? '+1 🏅 for scoring 10 or more!' : score >= 10 ? 'You already earned 3 medals from Meteor Math today.' : 'Score 10 or more to earn a medal.'}</p>
        <div class="row" style="justify-content:center"><button class="btn go" data-close="again">Play again</button><button class="btn" data-close="home">Home</button></div>`,
        v => v === 'again' ? meteor() : WA.go('home'));
    }
    $('#mopts').onclick = e => {
      const b = e.target.closest('[data-o]'); if (!b || !running) return;
      if (+b.dataset.o === cur.a) { score++; $('#sc').textContent = score; WA.answer(true, { quiet: true }); boom(true); spawn(); }
      else { WA.answer(false, { quiet: true }); b.classList.add('no'); b.disabled = true; }
    };
    timer = setInterval(() => {
      if (!running) return; y += speed; $('#rock').style.top = y + '%';
      if (y > 72) { lives--; boom(false); WA.boop(); $('#lv').textContent = '❤️'.repeat(lives) + '🖤'.repeat(3 - lives); if (lives <= 0) return over(); spawn(); }
    }, 50);
    WA.onLeave = () => { running = false; clearInterval(timer); };
    spawn();
  }

  WA.stops = { math: mathStop, words: wordsStop, story: storyStop, meteor, GEN };
})();
