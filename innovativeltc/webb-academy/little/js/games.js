// The six games. Each has: levels (what a grown-up sees), make(level) -> a question, show(question, element, api).
// api.prompt(clips)  say the question (the ear button repeats it)
// api.miss(clips)    a wrong try: returns how many misses so far on this question
// api.win(clips)     right: says the clips, then moves on
// quiet: in silent mode true = every level works without sound, a number = only that level does, missing = needs the voice.
// api.hint = fn       in silent mode, points at what to do
(function () {
  const L = window.LH, A = window.ART, G = L.G = {}, $ = L.$, $$ = L.$$, D = () => L.data;
  const S = k => 's_' + k, W = w => 'w_' + w, N = n => 'n_' + n;
  const COLORS = ['#e23b2e', '#2f6fe0', '#34a853', '#ff8a1f', '#8a4fd8', '#18a5b8'];
  const SND = k => ({ c: 'k', q: 'kw' }[k] || k);                      // c and k share a sound
  const NEAR = ['ei', 'ae', 'ou', 'ao', 'au', 'bp', 'dt', 'mn', 'fv', 'sz', 'gk', 'gc', 'gj', 'lr', 'wr']; // hard to tell apart by ear: not offered together until level 4
  const near = (a, b) => SND(a)[0] === SND(b)[0] || NEAR.includes(a + b) || NEAR.includes(b + a);
  const alike = (a, b) => D().alike.some(g => g.includes(a) && g.includes(b));
  const yes = () => 'yes' + L.rand(1, 6), oops = () => 'try' + L.rand(1, 3);
  const me = () => A.TRUCKS[L.st().truck] || A.TRUCKS[0], hero = () => A.HEROES[L.st().hero] || A.HEROES[0];
  const picOf = w => A.pic(w, D().pictures[w]);
  // Least-used first, so stories do not repeat until all have been heard.
  function fresh(g, tag, list) { const s = L.game(g), u = s.used || (s.used = {}), k = x => tag + (x.id || x), min = Math.min(...list.map(x => u[k(x)] || 0)); const c = L.pick(list.filter(x => (u[k(x)] || 0) === min)); u[k(c)] = min + 1; return c; }
  const glow = (el, api) => { el.classList.add('glow'); return 'glow'; };

  // ---------- 1. Sound Smash: letter sounds ----------
  G.sounds = {
    name: 'Sound Smash', kind: 'read', skill: 'Letter sounds', max: 6, scene: 'dirt',
    levels: ['Sounds of s, a, t, p, i, n', 'Adds m, d, g, o, c, k', 'Adds e, r, h, b, f, l', 'All the rest: u, j, w, v, x, y, z, q', 'Hears the first sound in a word', 'Hears the last sound in a word'],
    // Every letter in the group has to be right on its latest try before the next group opens.
    ready: lv => lv > 4 || D().groups[lv - 1].split('').every(k => (L.st().letters[k] || {}).run > 0),
    make(lv) {
      if (lv <= 4) {
        const grp = D().groups[lv - 1].split(''), all = D().groups.slice(0, lv).join('').split(''), m = L.st().letters;
        const weak = grp.filter(k => !(m[k] && m[k].run > 0)), last = this.last;
        let pool = (weak.length ? weak : grp).filter(k => k !== last); if (!pool.length) pool = grp.filter(k => k !== last);
        const t = this.last = L.pick(pool); let wrong = L.shuffle(all.filter(k => k !== t && SND(k) !== SND(t)));
        const out = []; for (const strict of [true, false]) for (const k of wrong) if (out.length < (lv > 2 ? 3 : 2) && !out.includes(k) && !out.some(o => SND(o) === SND(k)) && (!strict || (!near(k, t) && !out.some(o => near(o, k))) || lv === 4)) out.push(k);
        return { type: 'letter', answer: t, opts: L.shuffle([t, ...out]), both: lv <= 2 };
      }
      const end = lv === 6, words = end ? D().words.filter(w => !/[xt]$/.test(w) || /t$/.test(w)) : Object.keys(D().pictures).filter(w => !/^(q|fox)/.test(w));
      const snd = w => SND(end ? w[w.length - 1] : w[0]), t = L.pick(words.filter(w => w !== this.last && snd(w) !== 'x')); this.last = t; const out = [];
      for (const w of L.shuffle(words)) if (out.length < 2 && snd(w) !== snd(t) && !near(snd(w), snd(t)) && !out.some(o => snd(o) === snd(w) || alike(o, w)) && !alike(w, t)) out.push(w);
      return { type: end ? 'end' : 'start', answer: t, sound: end ? t[t.length - 1] : t[0], opts: L.shuffle([t, ...out]) };
    },
    show(q, el, api) {
      const cols = L.shuffle(COLORS), pic = q.type !== 'letter';
      el.innerHTML = `<div class="jumper">${A.truck(me())}</div><div class="cars">${q.opts.map((o, i) => `<button class="car" data-o="${o}" aria-label="${o}"><span class="plate ${pic ? 'pp' : ''}">${pic ? picOf(o) : q.both ? o.toUpperCase() + o : o}</span>${A.car(cols[i])}</button>`).join('')}</div>`;
      const at = o => $(`[data-o="${o}"]`, el), bump = o => ({ id: W(o), on: () => at(o) && at(o).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], 500) });
      if (!pic) api.prompt(['smash', S(q.answer), 250, S(q.answer), 150, 'as_' + q.answer]);
      else api.prompt([...q.opts.flatMap(o => [bump(o), 120]), q.type === 'end' ? 'ends' : 'starts', S(q.sound), 250, S(q.sound)]);
      $('.cars', el).onclick = e => {
        const b = e.target.closest('.car'); if (!b || api.over) return; const o = b.dataset.o;
        if (o !== q.answer) {
          if (b.classList.contains('dim')) return; b.classList.add('dim'); L.shake(b); const n = api.miss();
          const tell = pic ? [bump(o), 100, S(q.type === 'end' ? o[o.length - 1] : o[0]), 200, 'listen', S(q.sound), 200, S(q.sound)] : ['that_says', S(o), 250, 'listen', S(q.answer), 150, 'as_' + q.answer];
          if (n >= 2) { glow(at(q.answer)); tell.push('glow'); } api.tell(tell); return;
        }
        if (!pic) L.letter(q.answer, !api.misses);
        api.lock(); const j = $('.jumper', el), [x0, y0] = L.center(j), [x1, y1] = L.center(b), dx = x1 - x0, dy = y1 - y0; L.sfx.rev();
        L.anim(j, [{ transform: 'none' }, { transform: `translate(${dx * 0.5}px,${Math.min(-40, dy - 160)}px) rotate(-14deg)`, offset: 0.5 }, { transform: `translate(${dx}px,${dy - b.offsetHeight * 0.18}px) rotate(3deg)`, offset: 0.92 }, { transform: `translate(${dx}px,${dy - b.offsetHeight * 0.1}px)` }], 900);
        L.later(() => { L.sfx.smash(); b.classList.add('flat'); L.burst(x1, y1, 24); L.shake(el); }, 820);
        api.win(pic ? [700, yes(), 100, W(o), S(q.sound)] : [700, yes(), 100, 'this_says', S(o), 'as_' + o]);
      };
    }
  };

  // ---------- 2. Tire Loader: counting out, comparing, making numbers ----------
  // Silent mode's "which has more" or "which has fewer" sign: a tall and a short stack, with a check over the one to find.
  const cue = ask => { const s = (x, n) => Array.from({ length: n }, (_, i) => A.tire(x, 76 - i * 15, 8)).join(''), x = ask === 'more' ? 28 : 72, y = ask === 'more' ? 9 : 39; return `<div class="cue"><svg viewBox="0 0 100 88" aria-hidden="true">${s(28, 4)}${s(72, 2)}<path d="M${x - 9} ${y}l7 7l13-14" fill="none" stroke="#1f9d45" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`; };
  const T = () => `<svg viewBox="-22 -22 44 44" aria-hidden="true">${A.tire(0, 0, 20)}</svg>`;
  G.load = {
    name: 'Tire Loader', kind: 'math', quiet: true, skill: 'Number sense', max: 7, scene: 'dirt',
    levels: ['Counts out 4 to 10 things', 'Compares groups: more and fewer', 'Adds on to make a number', 'Takes away to leave a number', 'Builds 11 to 19 as ten and some more', 'Adds two hidden groups up to 6', 'Adds two hidden groups up to 10'],
    make(lv) {
      let n, a; const r = L.rand;
      if (lv === 1) { do n = r(4, 10); while (n === this.last); this.last = n; return { type: 'load', n, have: 0 }; }
      if (lv === 2) { a = r(3, 9); let b = a + L.pick([-2, -1, 1, 2]); b = Math.min(10, Math.max(2, b)); if (b === a) b = a - 1; const ask = this.flip = this.flip === 'more' ? 'fewer' : 'more'; return { type: 'cmp', ask, nums: [a, b], answer: (ask === 'more') === (a > b) ? 0 : 1 }; }
      if (lv === 3) { do n = r(5, 10); while (n === this.last); this.last = n; return { type: 'make', n, have: r(Math.max(1, n - 5), n - 1) }; }
      if (lv === 4) { do n = r(3, 8); while (n === this.last); this.last = n; return { type: 'off', n, have: r(n + 1, Math.min(10, n + 4)) }; }
      if (lv === 5) { do n = r(11, 19); while (n === this.last); this.last = n; return { type: 'teen', n, have: 0 }; }
      const top = lv === 6 ? 6 : 10; do { a = r(lv === 6 ? 1 : 3, lv === 6 ? 4 : 7); n = a + r(lv === 6 ? 1 : 2, 4); } while (n > top || n === this.last); this.last = n;
      const near = L.shuffle([n - 2, n - 1, n + 1, n + 2].filter(x => x > 0 && x !== a)).slice(0, 2); return { type: 'hide', a, b: n - a, n, answer: n, opts: L.shuffle([n, ...near]) };
    },
    count(els, then) { L.say(['count', ...els.map((e, i) => ({ id: N(i + 1), on: () => { els.forEach(x => x.classList.remove('cnt')); e.classList.add('cnt'); e.dataset.c = i + 1; } })), 200], () => { els.forEach(x => x.classList.remove('cnt')); then(); }); },
    show(q, el, api) {
      if (q.type === 'cmp') return this.compare(q, el, api);
      if (q.type === 'hide') return this.hide(q, el, api);
      const teen = q.type === 'teen', want = teen ? q.n - 10 : q.n, frame = n => Array.from({ length: 10 }, (_, i) => `<span class="slot">${i < n ? `<b class="tr">${T()}</b>` : ''}</span>`).join('');
      el.innerHTML = `<div class="rig"><div class="cab">${A.truck(me())}</div>${teen ? `<div class="bed crate" aria-label="10 tires">${frame(10)}</div>` : ''}<div class="bed" id="bed">${frame(q.have)}</div></div>
        <div class="sign"><b>${q.n}</b></div><div class="pile" id="pile">${q.type === 'off' ? '' : Array.from({ length: 10 - q.have }, () => `<button class="tr" aria-label="tire">${T()}</button>`).join('')}</div>
        <button class="gobtn" id="go" aria-label="Go">${'<svg viewBox="0 0 60 60"><path d="M14 32L26 44L48 18" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>'}</button>`;
      const bed = $('#bed', el), pile = $('#pile', el), have = () => $$('.tr', bed); let busy = false; const plain = () => $$('.glow', bed).forEach(x => x.classList.remove('glow'));
      api.hint = () => q.type === 'off' ? L.finger(have().pop(), pile) : have().length < want ? L.finger($('.tr', pile), $$('.slot', bed).find(x => !x.firstElementChild)) : L.finger($('#go', el), $('#go', el));
      api.prompt([{ load: 'load_', make: 'make_', off: 'off_', teen: 'teen_' }[q.type] + q.n]);
      const fly = (from, to) => { const [a, b] = L.center(from), [c, d] = L.center(to); to.animate([{ transform: `translate(${a - c}px,${b - d}px) rotate(-200deg)` }, { transform: 'none' }], { duration: 320, easing: 'ease-out' }); L.sfx.pop(); };
      pile.onclick = e => { const b = e.target.closest('.tr'); if (!b || busy || api.over) return; plain(); const s = $$('.slot', bed).find(x => !x.firstElementChild); if (!s) return; const n = document.createElement('b'); n.className = 'tr'; n.innerHTML = T(); s.append(n); fly(b, n); b.remove(); api.touch(); };
      bed.onclick = e => { const b = e.target.closest('.tr'); if (!b || busy || api.over) return; plain(); const n = document.createElement('button'); n.className = 'tr'; n.innerHTML = T(); n.setAttribute('aria-label', 'tire'); pile.append(n); fly(b, n); b.remove(); api.touch(); };
      $('#go', el).onclick = () => {
        if (busy || api.over) return; const n = have().length;
        if (n === want) {
          api.lock(); L.sfx.rev(); L.anim($('.rig', el), [{ transform: 'none' }, { transform: 'translateX(-14px)', offset: 0.2 }, { transform: 'translateX(120vw)' }], 1700, 'ease-in');
          api.win([yes(), 150, N(q.n)]); return;
        }
        busy = true; api.miss(); const all = teen ? [...$$('.crate .tr', el), ...have()] : have(), tell = () => { busy = false; if (L.quiet()) (n < want ? $$('.slot', bed).filter(x => !x.firstElementChild).slice(0, want - n) : have().slice(want)).forEach(x => x.classList.add('glow')); api.tell([n < want ? 'too_few' : 'too_many']); };
        if (all.length) this.count(all, tell); else tell();
      };
    },
    compare(q, el, api) {
      // Tires are scattered, so the longer-looking pile is not always the bigger number.
      const spots = n => { const out = []; let t = 0, gap = 25; while (out.length < n) { const p = [L.rand(9, 91), L.rand(16, 84)]; if (out.every(o => Math.hypot(o[0] - p[0], (o[1] - p[1]) * 0.62) > gap)) out.push(p); if (++t % 60 === 0) gap -= 1; } return out; };
      el.innerHTML = `<div class="duo">${q.nums.map((n, i) => `<button class="lorry" data-i="${i}" aria-label="truck ${i + 1}"><span class="cargo">${spots(n).map(p => `<b class="tr" style="left:${p[0]}%;top:${p[1]}%">${T()}</b>`).join('')}</span>${A.truck(A.TRUCKS[(L.st().truck + i) % A.TRUCKS.length])}</button>`).join('')}</div>${L.quiet() ? cue(q.ask) : ''}`;
      api.hint = () => { const x = $('.cue', el); L.anim(x, [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 800); };
      api.prompt(['cmp_' + q.ask]); let busy = false;
      $('.duo', el).onclick = e => {
        const b = e.target.closest('.lorry'); if (!b || api.over || busy) return;
        if (+b.dataset.i === q.answer) { api.lock(); L.sfx.rev(); L.burst(...L.center(b), 24); L.anim(b, [{ transform: 'none' }, { transform: 'translateY(-26px) rotate(-5deg)', offset: 0.4 }, { transform: 'none' }], 700); api.win([yes(), 150, N(q.nums[q.answer])]); return; }
        busy = true; L.shake(b); const n = api.miss(), [x, y] = $$('.lorry', el);
        this.count($$('.tr', x), () => this.count($$('.tr', y), () => { busy = false; if (n >= 2) glow($$('.lorry', el)[q.answer]); api.tell(['cmp_' + q.ask, n >= 2 ? 'glow' : null]); }));
      };
    },
    hide(q, el, api) {
      el.innerHTML = `<div class="rig solo"><div class="cab">${A.truck(me())}</div><div class="bed wide" id="bed">${Array.from({ length: 10 }, (_, i) => `<span class="slot">${i < q.a ? `<b class="tr">${T()}</b>` : ''}</span>`).join('')}<div class="tarp" id="tarp"></div></div></div><div class="feed" id="feed">${Array.from({ length: q.b }, () => `<b class="tr">${T()}</b>`).join('')}</div>
        <div class="nums">${q.opts.map(n => `<button class="num" data-n="${n}">${n}</button>`).join('')}</div>`;
      const tarp = $('#tarp', el), nums = $('.nums', el); nums.classList.add('wait'); let busy = true;
      const act = () => { L.later(() => tarp.classList.add('on'), 1500); $$('#feed .tr', el).forEach((t, i) => L.later(() => { const [a, b] = L.center(t), [c, d] = L.center(tarp); L.sfx.pop(); L.anim(t, [{ transform: 'none', opacity: 1 }, { transform: `translate(${c - a}px,${d - b}px) rotate(-300deg)`, opacity: 1, offset: 0.9 }, { transform: `translate(${c - a}px,${d - b}px)`, opacity: 0 }], 750); }, 2600 + i * 900)); L.later(() => { busy = false; nums.classList.remove('wait'); }, 2700 + q.b * 900); };
      act(); api.prompt(['hide']);
      nums.onclick = e => {
        const b = e.target.closest('.num'); if (!b || busy || api.over || b.classList.contains('dim')) return; const slots = $$('.slot', el), fill = () => { for (let i = q.a; i < q.n; i++) if (!slots[i].firstElementChild) slots[i].innerHTML = `<b class="tr new">${T()}</b>`; tarp.classList.remove('on'); };
        if (+b.dataset.n === q.n) { api.lock(); b.classList.add('ok'); fill(); L.burst(...L.center(b)); api.win([yes(), 150, N(q.a), N(q.b), 150, 'n_' + q.n]); return; }
        busy = true; b.classList.add('dim'); const n = api.miss(); fill(); this.count($$('.bed .tr', el), () => { busy = false; if (n >= 2) glow($(`[data-n="${q.n}"]`, el)); });
      };
    }
  };

  // ---------- 3. Ramp Builder: shapes, turning, filling a space ----------
  const CORNER = ['BR', 'BL', 'TL', 'TR'], Q3 = { BR: 'ES', BL: 'SW', TL: 'WN', TR: 'NE' };
  const P = L.PIECE = {
    size: (t, r) => t === 'rect' ? (r % 2 ? [1, 2] : [2, 1]) : t === 'big' ? [2, 2] : [1, 1],
    turns: t => t === 'sq' ? 1 : t === 'rect' ? 2 : 4,
    // The space a piece covers, as quarter-cells "x,y,side". Any arrangement that covers the ramp counts as right.
    cover(t, r, x, y) {
      const o = [], add = (a, b, s) => { for (const q of s) o.push(`${x + a},${y + b},${q}`); }, c = CORNER[r % 4];
      if (t === 'sq') add(0, 0, 'NESW'); else if (t === 'rect') { add(0, 0, 'NESW'); r % 2 ? add(0, 1, 'NESW') : add(1, 0, 'NESW'); } else if (t === 'tri') add(0, 0, Q3[c]);
      else { const f = { BR: [1, 1], BL: [0, 1], TL: [0, 0], TR: [1, 0] }[c]; add(f[0], f[1], 'NESW'); add(1 - f[0], f[1], Q3[c]); add(f[0], 1 - f[1], Q3[c]); } return o;
    },
    points(t, r) { const [w, h] = P.size(t, r); if (t === 'sq' || t === 'rect') return [[0, 0], [w, 0], [w, h], [0, h]]; return { BR: [[w, 0], [w, h], [0, h]], BL: [[0, 0], [w, h], [0, h]], TL: [[0, 0], [w, 0], [0, h]], TR: [[0, 0], [w, 0], [w, h]] }[CORNER[r % 4]]; }
  };
  const BR = 0, BL = 1;
  L.RAMPS = [
    [['tri', BR, 0, 0], ['sq', 0, 1, 0], ['tri', BL, 2, 0]], [['tri', BR, 0, 0], ['rect', 0, 1, 0], ['tri', BL, 3, 0]], [['big', BR, 0, 0], ['rect', 1, 2, 0], ['big', BL, 3, 0]], [['big', BR, 0, 0], ['sq', 0, 2, 0], ['sq', 0, 2, 1], ['tri', BL, 3, 1]],
    [['tri', BR, 0, 1], ['sq', 0, 1, 1], ['tri', BR, 1, 0], ['rect', 1, 2, 0], ['big', BL, 3, 0]], [['big', BR, 0, 0], ['rect', 0, 2, 0], ['rect', 0, 2, 1], ['big', BL, 4, 0]], [['tri', BR, 0, 0], ['tri', BL, 1, 0], ['sq', 0, 2, 0], ['tri', BR, 3, 0], ['tri', BL, 4, 0]],
    [['tri', BR, 0, 1], ['rect', 0, 1, 1], ['tri', BR, 1, 0], ['sq', 0, 2, 0], ['tri', BL, 3, 0], ['sq', 0, 3, 1], ['tri', BL, 4, 1]], [['big', BR, 0, 0], ['big', BL, 2, 0], ['sq', 0, 4, 1], ['tri', BL, 5, 1]], [['tri', BR, 0, 1], ['rect', 0, 1, 1], ['rect', 1, 3, 0], ['tri', BR, 2, 0], ['big', BL, 4, 0]]];
  G.ramp = {
    name: 'Ramp Builder', kind: 'math', quiet: true, skill: 'Shapes and space', max: 5, scene: 'shop',
    levels: ['Matches shapes to outlines', 'Turns shapes to make them fit', 'Fills a space with no lines to help', 'Turns shapes and fills a space with no lines', 'Works out which shape is not needed'],
    make(lv) {
      const pool = lv === 1 ? [0, 1, 2, 3, 6] : lv === 2 ? [1, 2, 3, 6, 8] : lv === 3 ? [2, 3, 4, 5, 8] : [3, 4, 5, 7, 8, 9]; let i; do i = L.pick(pool); while (i === this.last); this.last = i;
      const turn = lv === 2 || lv >= 4, ps = L.RAMPS[i].map(([t, r]) => ({ t, r })); if (lv === 5) ps.push({ t: L.pick(['sq', 'tri', 'rect']), r: 0 });
      if (turn) { ps.forEach(p => { p.r = L.rand(0, P.turns(p.t) - 1); }); const k = ps.findIndex(p => p.t !== 'sq'); if (ps[k].r === L.RAMPS[i][k][1]) ps[k].r = (ps[k].r + 1) % P.turns(ps[k].t); }
      return { type: 'ramp', i, pieces: L.shuffle(ps), turn, lines: lv <= 2, extra: lv === 5 };
    },
    show(q, el, api) {
      const sol = L.RAMPS[q.i], target = new Set(sol.flatMap(([t, r, x, y]) => P.cover(t, r, x, y))), GW = Math.max(...sol.map(([t, r, x]) => x + P.size(t, r)[0])), GH = Math.max(...sol.map(([t, r, , y]) => y + P.size(t, r)[1]));
      el.innerHTML = '<svg class="ramp" id="rs"></svg>'; const svg = $('#rs', el), ps = q.pieces.map((p, i) => ({ ...p, i, on: false, x: 0, y: 0 })), KEY = { sq: 'sh_sq', rect: 'sh_rect', tri: 'sh_tri', big: 'sh_big' }, COL = { sq: '#e23b2e', rect: '#2f6fe0', tri: '#ffb703', big: '#34a853' };
      let c, ox, oy, w, h, lines = q.lines, drag = null, bad = 0;
      const pts = p => P.points(p.t, p.r).map(([a, b]) => `${a * c},${b * c}`).join(' ');
      const home = p => { const r = tray[p.i]; return [r[0] + (2 * tc - P.size(p.t, p.r)[0] * c) / 2, r[1] + (2 * tc - P.size(p.t, p.r)[1] * c) / 2]; }; let tray = [], tc;
      const place = p => p.on ? [ox + p.x * c, oy + p.y * c] : home(p);
      function layout() {
        w = el.clientWidth; h = el.clientHeight; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); const n = ps.length;
        for (c = Math.min(w / (GW + 0.8), h / (GH + 2.2), 130); c > 20; c -= 2) { tc = c * 1.04; const per = Math.max(1, Math.floor(w / (2 * tc))), rows = Math.ceil(n / per); if ((GH + 0.9) * c + rows * 2 * tc <= h) { tray = ps.map((_, i) => { const row = Math.floor(i / per), inRow = Math.min(per, n - row * per); return [(w - inRow * 2 * tc) / 2 + (i % per) * 2 * tc, h - (rows - row) * 2 * tc - 4]; }); break; } }
        ox = (w - GW * c) / 2; oy = Math.max(c * 0.75, (tray[0][1] - GH * c) / 2); draw();
      }
      function draw() {
        svg.innerHTML = `<rect x="0" y="${oy + GH * c}" width="${w}" height="7" fill="#6c5438"/><g fill="#fff8e6" stroke="none">${sol.map(([t, r, x, y]) => `<polygon transform="translate(${ox + x * c} ${oy + y * c})" points="${pts({ t, r })}" stroke="#fff8e6" stroke-width="2"/>`).join('')}</g>
          ${edge()}${lines ? sol.map(([t, r, x, y]) => `<polygon transform="translate(${ox + x * c} ${oy + y * c})" points="${pts({ t, r })}" fill="none" stroke="#8a6d3b" stroke-width="3" stroke-dasharray="8 7"/>`).join('') : ''}<g id="drv"></g>
          ${ps.map(p => { const [x, y] = place(p); return `<g class="pcs" data-p="${p.i}" transform="translate(${x} ${y})"><polygon points="${pts(p)}" fill="${COL[p.t]}" stroke="#231911" stroke-width="4" stroke-linejoin="round"/></g>`; }).join('')}`;
      }
      // Outline of the whole ramp: every side that is used by only one quarter-cell.
      function edge() {
        const seg = {}, add = (a, b) => { const k = [a, b].map(p => p.join()).sort().join('|'); seg[k] = (seg[k] || 0) + 1; };
        target.forEach(k => { const [x, y, s] = k.split(','), X = +x, Y = +y, m = [X + 0.5, Y + 0.5], a = { N: [[X, Y], [X + 1, Y]], E: [[X + 1, Y], [X + 1, Y + 1]], S: [[X, Y + 1], [X + 1, Y + 1]], W: [[X, Y], [X, Y + 1]] }[s]; add(a[0], a[1]); add(a[0], m); add(a[1], m); });
        return `<path d="${Object.keys(seg).filter(k => seg[k] === 1).map(k => { const [a, b] = k.split('|').map(p => p.split(',').map(Number)); return `M${ox + a[0] * c} ${oy + a[1] * c}L${ox + b[0] * c} ${oy + b[1] * c}`; }).join('')}" stroke="#5b4320" stroke-width="5" stroke-linecap="round" fill="none"/>`;
      }
      const at = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const used = skip => new Set(ps.filter(p => p.on && p !== skip).flatMap(p => P.cover(p.t, p.r, p.x, p.y)));
      function drop(p, px, py) {
        let best = null; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const d = Math.hypot(ox + x * c - px, oy + y * c - py); if (d < c * 0.62 && (!best || d < best.d)) { const cv = P.cover(p.t, p.r, x, y), u = used(p); if (cv.every(k => target.has(k) && !u.has(k))) best = { d, x, y }; } }
        const over = px > ox - c && px < ox + GW * c && py < oy + GH * c - c * 0.2;
        if (best) { Object.assign(p, { on: true, x: best.x, y: best.y }); L.sfx.thud(); draw(); if (used().size === target.size) return finish(); api.touch(); return; }
        p.on = false; draw(); if (over) { L.sfx.nope(); bad++; if (bad === 3) { api.miss(); api.tell(['ramp_stuck']); } if (bad === 6 && !lines) { lines = true; draw(); } }
      }
      svg.onpointerdown = e => { const g = e.target.closest('.pcs'); if (!g || drag || api.over) return; e.preventDefault(); svg.setPointerCapture(e.pointerId); const p = ps[+g.dataset.p], [x, y] = at(e), [hx, hy] = place(p); drag = { id: e.pointerId, p, x, y, hx, hy, was: p.on, moved: false }; svg.append(g); drag.g = g; };
      svg.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; const [x, y] = at(e); if (Math.hypot(x - drag.x, y - drag.y) > 9) drag.moved = true; if (drag.moved) drag.g.setAttribute('transform', `translate(${drag.hx + x - drag.x} ${drag.hy + y - drag.y})`); };
      svg.onpointerup = svg.onpointercancel = e => {
        if (!drag || e.pointerId !== drag.id) return; const d = drag, p = d.p, [x, y] = at(e); drag = null;
        if (d.moved) { p.on = false; drop(p, d.hx + x - d.x, d.hy + y - d.y); return; }
        if (p.on) { p.on = false; L.sfx.pop(); } else if (q.turn) { p.r = (p.r + 1) % P.turns(p.t); L.sfx.pop(); } else if (!L.speaking) L.say([KEY[p.t]]); draw(); api.touch();
      };
      const height = x => { for (let y = 0; y < GH; y += 0.04) { const cx = Math.floor(x), cy = Math.floor(y), fx = x - cx - 0.5, fy = y - cy - 0.5, s = Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? 'E' : 'W') : (fy > 0 ? 'S' : 'N'); if (target.has(`${cx},${cy},${s}`)) return y; } return GH; };
      function finish() {
        api.lock(); api.win(['ramp_done', 300, yes()], 2900); L.sfx.rev(); const g = $('#drv', el); g.innerHTML = A.truckG(me()); svg.append(g); const sc = c * 1.5 / 190, t0 = performance.now(), nav = L.nav, half = 0.42;
        const step = t => { if (nav !== L.nav || !g.isConnected) return; const k = Math.min(1, (t - t0) / 2600), x = -2 + k * (GW + 4), a = height(x - half), b = height(x + half); g.setAttribute('transform', `translate(${ox + x * c} ${oy + (a + b) / 2 * c}) rotate(${Math.atan2(b - a, 2 * half) * 57.3}) scale(${sc})`); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); L.later(() => L.burst(w / 2, oy + 60, 30), 1300);
      }
      api.hint = () => {
        const cov = p => P.cover(p.t, p.r, p.x, p.y), u = used(), r = svg.getBoundingClientRect(), mid = (p, x, y) => { const z = P.points(p.t, p.r), m = k => z.reduce((a, b) => a + b[k], 0) / z.length; return [r.left + x + m(0) * c, r.top + y + m(1) * c]; };
        for (const [t, rot, x, y] of sol) { const s = { t, r: rot, x, y }; if (cov(s).some(k => u.has(k))) continue; const p = ps.find(z => !z.on && z.t === t && z.r === rot) || ps.find(z => !z.on && z.t === t); if (!p) continue; const a = mid(p, ...home(p)); L.finger(a, p.r === rot ? mid(s, ox + x * c, oy + y * c) : a); return; }
      };
      this.state = { ps, place: () => ({ ox, oy, c }), home, sol }; layout(); api.onResize(layout);
      api.prompt([q.extra ? 'ramp_extra' : !q.lines ? 'ramp_nolines' : null, q.turn ? 'ramp_turn' : q.lines ? 'g_ramp' : null]);
    }
  };

  // ---------- 4. Word Rescue: putting sounds together to read and build words ----------
  G.blend = {
    name: 'Word Rescue', kind: 'read', quiet: 6, skill: 'Blending sounds into words', max: 6, scene: 'city',
    levels: ['Hears a word said slowly, finds the picture', 'Hears three separate sounds, finds the picture', 'Taps letters to hear sounds, finds the word', 'Builds a word from its three letters', 'Builds a word with extra letters mixed in', 'Reads a word with no help'],
    make(lv) {
      const words = D().words, s = this.recent = this.recent || []; const w = L.pick(words.filter(x => !s.includes(x))); s.push(w); if (s.length > 8) s.shift();
      if (lv === 4 || lv === 5) { const tiles = w.split('').map((k, i) => ({ k, i })); if (lv === 5) L.shuffle('satpinmdgocherbflu'.split('').filter(k => !w.includes(k) && !w.split('').some(z => SND(z) === SND(k) || near(z, k)))).slice(0, 2).forEach((k, i) => tiles.push({ k, i: 3 + i })); let t; do t = L.shuffle(tiles); while (t.slice(0, 3).map(x => x.k).join('') === w); return { type: 'build', answer: w, tiles: t }; }
      const share = x => x.split('').filter((k, i) => k === w[i]).length, ok = words.filter(x => x !== w && !alike(x, w)), out = [];
      const ranked = lv <= 2 ? L.shuffle(ok) : L.shuffle(ok).sort((a, b) => share(b) - share(a)); for (const x of ranked) if (out.length < 2 && !out.some(o => alike(o, x))) out.push(x);
      return { type: ['', 'slow', 'hear', 'tap', '', '', 'read'][lv], answer: w, opts: L.shuffle([w, ...out]) };
    },
    show(q, el, api) {
      const w = q.answer, ls = w.split(''), build = q.type === 'build', blank = q.type === 'slow' || q.type === 'hear'; // blank: circles, not letters
      el.innerHTML = `<div class="hr" id="hr">${A.hero(hero())}</div>${build ? `<div class="bigpic">${picOf(w)}</div>` : ''}<div class="orbs">${ls.map((k, i) => `<button class="orb ${blank ? 'hear' : q.type}" data-i="${i}" aria-label="${blank ? 'sound' : k}">${blank || build ? '' : k}</button>`).join('')}</div>
        ${build ? `<div class="tiles">${q.tiles.map(t => `<button class="tile" data-k="${t.k}" data-i="${t.i}">${t.k}</button>`).join('')}</div>` : `<div class="picks">${q.opts.map(o => `<button class="pickcard" data-o="${o}" aria-label="picture">${picOf(o)}</button>`).join('')}</div>`}`;
      const orbs = $$('.orb', el), lit = i => ({ id: S(ls[i]), on: () => { orbs.forEach(o => o.classList.remove('lit')); orbs[i].classList.add('lit'); } }), sounds = () => [lit(0), 90, lit(1), 90, lit(2), 250];
      // The whole word stretched out ("caaat"), lighting each circle as its sound starts. named: say what each picture is first.
      const slow = { id: 'v_' + w, on: () => { const n = L.said.length; (D().slow[w] || []).forEach((t, i) => L.later(() => { if (L.said.length === n) { orbs.forEach(o => o.classList.remove('lit')); orbs[i].classList.add('lit'); } }, t * 1000)); } };
      const named = () => q.opts.flatMap(o => [{ id: W(o), on: () => { const b = $(`[data-o="${o}"]`, el); if (b) b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], 500); } }, 150]);
      const off = () => orbs.forEach(o => o.classList.remove('lit')); let open = q.type !== 'read', next = 0;
      const rescue = target => { const h = $('#hr', el), [a, b] = L.center(h), [c, d] = L.center(target); L.sfx.whoosh(); L.anim(h, [{ transform: 'none' }, { transform: `translate(${(c - a) * 0.5}px,${d - b - 120}px) rotate(12deg)`, offset: 0.5 }, { transform: `translate(${c - a}px,${d - b - 30}px)`, offset: 0.8 }, { transform: `translate(${c - a}px,${-b - 300}px)` }], 1900); L.later(() => { L.burst(c, d, 24); L.anim(target, [{ transform: 'none' }, { transform: `translateY(${-d - 300}px)` }], 600, 'ease-in'); }, 1300); };
      const ask = { slow: () => [...named(), 'bl_listen', 150, slow, 500, slow], hear: () => [...named(), 'bl_listen', 150, ...sounds()], tap: () => ['bl_tap'], read: () => ['bl_read'], build: () => ['bl_build', { id: W(w), on: off }, 200, 'bl_first'] }[q.type]; api.prompt(ask(), off, { slow: ['bl_listen', slow], hear: ['bl_listen', ...sounds(), 200, slow] }[q.type]); const tried = new Set();
      $('.orbs', el).onclick = e => { const o = e.target.closest('.orb'); if (!o || api.over) return; api.touch(); if (build) { if (+o.dataset.i < next) L.say([lit(+o.dataset.i)], off); return; } if (blank) { L.say(q.type === 'slow' ? [slow] : [...sounds(), 200, slow], off); return; } if (!open) { L.shake(o); return; } tried.add(o.dataset.i); const all = tried.size === 3; if (all) tried.clear(); L.say([lit(+o.dataset.i), ...(all ? [250, slow] : [])], off); };
      if (build) {
        $('.tiles', el).onclick = e => {
          const t = e.target.closest('.tile'); if (!t || api.over || t.classList.contains('used')) return; const k = t.dataset.k;
          if (k !== ls[next]) { L.shake(t); const n = api.miss(); if (n >= 2) $$('.tile:not(.used)', el).find(x => x.dataset.k === ls[next]).classList.add('glow'); api.tell(['that_says', S(k), 250, { id: W(w), on: off }, 150, next ? 'bl_next' : 'bl_first', n >= 2 ? S(ls[next]) : null]); return; }
          $$('.glow', el).forEach(x => x.classList.remove('glow')); t.classList.add('used'); orbs[next].textContent = k; orbs[next].classList.add('full'); L.sfx.pop(); next++; api.touch();
          if (next < 3) { L.say([lit(next - 1)], off); return; }
          api.lock(); L.later(() => rescue($('.bigpic', el)), 2600); api.win([lit(2), 300, slow, 150, W(w), 150, 'bl_saved'], 4600);
        }; return;
      }
      $('.picks', el).onclick = e => {
        const b = e.target.closest('.pickcard'); if (!b || api.over || b.classList.contains('dim')) return;
        if (b.dataset.o === w) { api.lock(); L.later(() => rescue(b), 200); api.win([...(q.type === 'slow' ? [] : [slow, 100]), W(w), 150, L.pick(['bl_saved', yes()])], 2300); return; }
        b.classList.add('dim'); L.shake(b); const n = api.miss(); open = true; if (n >= 2) glow($(`[data-o="${w}"]`, el)); api.tell([W(b.dataset.o), 200, 'listen', ...(q.type === 'slow' ? [] : sounds()), 150, slow, n >= 2 ? 'glow' : null], off);
      };
    }
  };

  // ---------- 5. Power Writer: forming letters with the right strokes ----------
  const nameLetters = () => { const n = (L.me().nick.match(/[a-z]/gi) || []).slice(0, 10); return n.map((k, i) => i ? k.toLowerCase() : k.toUpperCase()); };
  G.trace = {
    name: 'Power Writer', kind: 'write', quiet: true, skill: 'Writing letters and numbers', max: 7, scene: 'city',
    levels: ['Straight-line capitals', 'Slanted capitals', 'Curved capitals', 'His own name', 'Lowercase letters', 'Numbers 0 to 9', 'Letters from memory (the road is hidden)'],
    SETS: ['LTIFEH', 'VAWXNMKZY', 'COUJDPBSGQR', '', 'acdeghijklmnoprstuvwxyzbfq', '0123456789', 'LTHEAOcoasdtinmupr'],
    steps: lv => lv === 4 && nameLetters().length ? nameLetters().length : 3,
    make(lv, i) { const nm = nameLetters(); if (lv === 4 && nm.length) return { type: 'trace', ch: nm[i % nm.length], name: nm, at: i % nm.length }; const set = this.SETS[lv - 1] || this.SETS[4]; return { type: 'trace', ch: fresh('trace', 'L' + lv, set.split('')), hidden: lv === 7 }; },
    show(q, el, api) {
      const strokes = A.STROKES[q.ch], svgp = 'http://www.w3.org/2000/svg';
      el.innerHTML = `<div class="hr side" id="hr">${A.hero(hero())}</div>${q.hidden && L.quiet() ? `<div class="nm"><span class="now">${q.ch}</span></div>` : ''}${q.name ? `<div class="nm">${q.name.map((k, i) => `<span class="${i < q.at ? 'ok' : i === q.at ? 'now' : ''}">${k}</span>`).join('')}</div>` : ''}<svg class="tracer" viewBox="0 0 100 132" id="tr"><g id="road"></g><g id="ink"></g><g id="dot"></g></svg>`;
      const svg = $('#tr', el), ink = $('#ink', el), dot = $('#dot', el), color = hero().cape === '#231911' ? hero().suit : hero().cape; let k = 0, idx = 0, pid = null, last = null, off = 0, shown = !q.hidden;
      const paths = strokes.map(d => { const p = document.createElementNS(svgp, 'path'); p.setAttribute('d', d); const len = p.getTotalLength(), n = Math.max(2, Math.round(len / 2)); return { d, len, tap: len < 4, pts: Array.from({ length: n + 1 }, (_, i) => { const z = p.getPointAtLength(len * i / n); return [z.x, z.y]; }) }; });
      const road = () => { $('#road', el).innerHTML = `<g fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${shown ? 1 : 0}">${paths.map(p => `<path d="${p.d}" stroke="#0d1838" stroke-width="17"/>`).join('')}${paths.map(p => `<path d="${p.d}" stroke="#5a6690" stroke-width="14"/>`).join('')}${paths.map(p => `<path d="${p.d}" stroke="#ffe066" stroke-width="1.6" stroke-dasharray="4 5"/>`).join('')}</g>`; };
      const line = (a, w, c) => `<polyline points="${a.map(z => z[0].toFixed(1) + ',' + z[1].toFixed(1)).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      const paint = () => {
        ink.innerHTML = paths.slice(0, k).map(p => line(p.pts, 11, color)).join('') + (k < paths.length && idx > 0 ? line(paths[k].pts.slice(0, idx + 1), 11, color) : ''); if (k >= paths.length) { dot.innerHTML = ''; return; }
        const p = paths[k].pts, [x, y] = p[idx], z = p[Math.min(p.length - 1, idx + 5)], a = Math.atan2(z[1] - y, z[0] - x) * 57.3; dot.innerHTML = `<circle class="pulse" cx="${x}" cy="${y}" r="7" fill="#2ecc55" stroke="#fff" stroke-width="2"/>${paths[k].tap ? '' : `<path transform="translate(${x} ${y}) rotate(${a})" d="M-3 -3.5L3.5 0L-3 3.5Z" fill="#fff"/>`}`;
      };
      const pos = e => { const m = svg.getScreenCTM(), r = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [r.x, r.y]; }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const next = () => { k++; idx = 0; pid = null; L.sfx.pop(); paint(); if (k < paths.length) return; api.lock(); const h = $('#hr', el); h.classList.add('power'); L.burst(...L.center(svg), 26); L.sfx.win(); const lc = q.ch.toLowerCase(); api.win(/\d/.test(q.ch) ? [+q.ch ? 'n_' + q.ch : null, 'tr_charge'] : ['l_' + lc, 150, S(lc), 150, 'tr_charge'], 1300); };
      svg.onpointerdown = e => { if (pid !== null || api.over) return; e.preventDefault(); const p = pos(e), s = paths[k]; if (idx && dist(p, s.pts[idx]) > 15 && dist(p, s.pts[0]) <= 15) { idx = 0; paint(); } if (dist(p, s.pts[idx]) > 15) { L.anim(dot, [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], 400); return; } if (s.tap) { next(); return; } pid = e.pointerId; last = p; svg.setPointerCapture(pid); api.touch(); };
      svg.onpointermove = e => {
        if (e.pointerId !== pid) return; const to = pos(e), n = Math.max(1, Math.ceil(dist(last, to) / 2)), from = last; last = to;
        for (let i = 1; i <= n; i++) {
          const p = [from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n], s = paths[k].pts; for (let j = Math.min(s.length - 1, idx + 6); j > idx; j--) if (dist(p, s[j]) < 10) { idx = j; break; }
          if (idx >= s.length - 2) { next(); return; }
          let m = 99; for (let j = Math.max(0, idx - 10); j <= Math.min(s.length - 1, idx + 8); j++) m = Math.min(m, dist(p, s[j]));
          if (m > 18) { pid = null; idx = 0; off++; L.sfx.nope(); if (off === 2) api.miss(); if (!shown) { shown = true; road(); } paint(); api.tell(['tr_off']); return; }
        } paint();
      };
      svg.onpointerup = svg.onpointercancel = e => { if (e.pointerId === pid) pid = null; };
      this.state = { paths, svg, at: () => [k, idx] }; road(); paint(); const n = api.step === 0;
      api.prompt([q.name && q.at === 0 ? 'tr_name' : null, q.hidden && n ? 'tr_hide' : null, 'l_' + q.ch.toLowerCase(), n ? 'tr_go' : null].map(x => x && /l_\d/.test(x) ? (x === 'l_0' ? null : 'n_' + x[2]) : x));
    }
  };

  // ---------- 6. Hero Helper: feelings, choices, what comes next ----------
  G.help = {
    name: 'Hero Helper', kind: 'think', quiet: 4, skill: 'Feelings and problem solving', max: 4, scene: 'city',
    levels: ['Names feelings on faces', 'Works out how someone feels in a story', 'Picks what would help', 'Puts three things in order'],
    make(lv) {
      const F = Object.keys(D().feel); if (lv === 1) { const a = fresh('help', 'f', F); return { type: 'face', answer: a, opts: L.shuffle([a, ...L.shuffle(F.filter(x => x !== a && !(['scared', 'surprised'].includes(a) && ['scared', 'surprised'].includes(x)))).slice(0, 2)]) }; }
      if (lv === 2) { const s = fresh('help', 's', D().stories); return { type: 'story', id: s.id, pic: s.pic, answer: s.answer, opts: L.shuffle([s.answer, ...s.wrong]) }; }
      if (lv === 3) { const s = fresh('help', 'h', D().help); return { type: 'act', id: s.id, pic: s.pic, answer: String(s.options.findIndex(o => o.right) + 1), opts: L.shuffle(s.options.map((o, i) => ({ e: o.e, n: String(i + 1) }))) }; }
      const s = fresh('help', 'o', D().order); let p; do p = L.shuffle([0, 1, 2]); while (p.join() === '0,1,2'); return { type: 'order', id: s.id, pics: s.pics, opts: p };
    },
    show(q, el, api) {
      if (q.type === 'order') return this.order(q, el, api);
      const act = q.type === 'act', opts = q.opts.map(o => act ? o : { n: o, e: D().feel[o] });
      el.innerHTML = `<div class="hr side" id="hr">${A.hero(hero())}</div>${q.pic ? `<div class="story">${q.pic}</div>` : ''}<div class="picks faces">${opts.map(o => `<button class="pickcard" data-n="${o.n}" aria-label="choice"><span class="pic">${o.e}</span></button>`).join('')}</div>`;
      const at = n => $(`[data-n="${n}"]`, el), hop = n => ({ id: `hp_${q.id}_${n}`, on: () => at(n) && at(n).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], 700) });
      const ask = q.type === 'face' ? ['find_' + q.answer] : act ? ['hp_' + q.id, ...opts.flatMap(o => [200, hop(o.n)])] : ['st_' + q.id]; api.prompt(ask);
      $('.picks', el).onclick = e => {
        const b = e.target.closest('.pickcard'); if (!b || api.over || b.classList.contains('dim')) return; const n = b.dataset.n;
        if (n === q.answer) { api.lock(); L.burst(...L.center(b), 24); $('#hr', el).classList.add('power'); L.anim(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }], 400); api.win(act ? [`hp_${q.id}_y`] : q.type === 'story' ? [yes(), 100, `st_${q.id}_y`] : [yes()]); return; }
        b.classList.add('dim'); L.shake(b); const m = api.miss(); if (m >= 2) glow(at(q.answer)); api.tell(act ? [hop(n), 100, 'hp_no'] : [oops(), ...(m >= 2 ? ['glow'] : q.type === 'face' ? ask : [])]);
      };
    },
    order(q, el, api) {
      el.innerHTML = `<div class="hr side" id="hr">${A.hero(hero())}</div><div class="slots3">${[0, 1, 2].map(i => `<span class="s3">${i + 1}</span>`).join('')}</div><div class="picks faces">${q.opts.map(i => `<button class="pickcard" data-n="${i}" aria-label="picture"><span class="pic">${q.pics[i]}</span></button>`).join('')}</div>`; let next = 0; const slot = () => L.quiet() && $$('.s3', el).forEach((x, i) => x.classList.toggle('glow', i === next)); slot(); api.prompt(['or_go']);
      $('.picks', el).onclick = e => {
        const b = e.target.closest('.pickcard'); if (!b || api.over || b.classList.contains('used')) return;
        if (+b.dataset.n !== next) { L.shake(b); const n = api.miss(); if (n >= 2) glow($(`[data-n="${next}"]`, el)); api.tell([oops(), next ? 'or_next' : 'or_go']); return; }
        const s = $$('.s3', el)[next]; s.innerHTML = `<span class="pic">${q.pics[next]}</span>`; s.classList.add('full'); const [a, c] = L.center(b), [x, y] = L.center(s); s.firstChild.animate([{ transform: `translate(${a - x}px,${c - y}px)` }, { transform: 'none' }], { duration: 350, easing: 'ease-out' }); b.classList.add('used'); b.classList.remove('glow'); L.sfx.pop(); next++; slot(); api.touch();
        if (next === 2) { const l = $$('.pickcard:not(.used)', el)[0]; if (l) L.later(() => l.click(), 700); return; }
        if (next === 3) { api.lock(); $('#hr', el).classList.add('power'); api.win([yes(), 100, 'or_' + q.id]); } else L.say(['or_next']);
      };
    }
  };
})();
