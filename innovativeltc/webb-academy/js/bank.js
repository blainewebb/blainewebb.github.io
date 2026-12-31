// Webb Academy arcade time bank: finished work earns arcade minutes, the arcade spends them.
// Shared by the main app, Boom Lab and the arcade. State lives in profile.arcade, so backups carry it.
(function () {
  const WA = window.WA, MIN = 60000;
  const PAY = { stop: 5, lab: 5, trip: 5, chess: 1, facts: 2 }, FACTS = 20, WELCOME = 10; // minutes; 20 right answers in fact practice pay once
  const EMPTY = { bank: WELCOME * MIN, gems: 0, got: [], buddy: null, facts: {}, right: 0, wrong: 0, paid: {}, prac: 0, run: null, wins: 0, played: 0 };
  function of(p) {
    const a = p.arcade = p.arcade || {}, g = p.grades && p.grades.math;
    for (const k in EMPTY) if (a[k] == null) a[k] = JSON.parse(JSON.stringify(EMPTY[k]));
    if (a.level == null) a.level = g && g <= 3 ? 0 : 1;
    return a;
  }
  const cap = () => WA.db.arcadeCap == null ? 30 : WA.db.arcadeCap; // most play in one day, in minutes (0 = no limit)
  const playedToday = a => a.today && a.today.d === WA.today() ? a.today.ms : 0;
  const left = a => cap() ? Math.max(0, Math.min(a.bank, cap() * MIN - playedToday(a))) : a.bank;
  const clock = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function spend(p, ms) { const a = of(p); a.bank = Math.max(0, a.bank - ms); a.today = { d: WA.today(), ms: playedToday(a) + ms }; a.played += ms; }
  // Pay for one finished thing and return the minutes. A daily stop can pay again on another day; everything else pays once, ever.
  function pay(p, kind, id) {
    const a = of(p), key = kind + ':' + id;
    if (kind === 'stop' ? a.paid[key] === WA.today() : a.paid[key]) return 0;
    a.paid[key] = WA.today(); a.bank += PAY[kind] * MIN; WA.save(); return PAY[kind];
  }
  function practiced(p) { const a = of(p); if (++a.prac < FACTS) return 0; a.prac = 0; a.bank += PAY.facts * MIN; WA.save(); return PAY.facts; }
  const fact = k => { const [t, a, b] = k.split(':'); return t === 'm' ? `${a} × ${b} = ${a * b}` : t === 'd' ? `${a} ÷ ${b} = ${a / b}` : `${a} × ${b / a} = ${b}`; };

  // ---------- grown-up area ----------
  const TRIPS = { body: ['Red Cell Express', 7], space: ['Planet Hopper', 9] };
  function panelCard(ps) {
    return `<div class="card" id="arcpanel"><h3>Arcade</h3><p class="small muted">Arcade minutes are earned: ${PAY.stop} for a daily stop, ${PAY.lab} for a new Boom Lab lesson, ${PAY.trip} for a new Red Cell or Planet Hopper trip, ${PAY.chess} for a new chess puzzle, and ${PAY.facts} for every ${FACTS} right answers in fact practice. Each player started with ${WELCOME}.</p>
      <label>Most arcade time in one day, for each player<select id="arccap">${[[15, '15 minutes'], [20, '20 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [0, 'No limit']].map(([v, t]) => `<option value="${v}" ${cap() === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label><input type="checkbox" id="townfree" ${WA.db.townFree ? 'checked' : ''} style="width:auto"> Let Town Builder be played any time, without using arcade minutes</label>
      ${ps.map(p => {
        const a = of(p), tot = a.right + a.wrong, g = p.games || {};
        const weak = Object.entries(a.facts).filter(([, f]) => f[1]).sort((x, y) => (y[1][1] - y[1][0] * .5) - (x[1][1] - x[1][0] * .5)).slice(0, 6).map(([k]) => fact(k));
        return `<div style="border-top:2px solid var(--line);padding-top:10px;margin-top:10px"><b style="font-size:20px">${WA.esc(p.nick)}</b>
          <p class="small">Saved: <b>${clock(a.bank)}</b>. Played today: ${clock(playedToday(a))}. Critters: ${a.got.length} of 20. ${Object.keys(TRIPS).map(k => `${TRIPS[k][0]}: ${Object.keys((g[k] || {}).done || {}).length} of ${TRIPS[k][1]} trips.`).join(' ')} ${tot ? `Math facts right on the first try: ${a.right} of ${tot} (${Math.round(a.right / tot * 100)}%).` : 'No math facts answered yet.'}</p>${weak.length ? `<p class="small">Facts to work on: ${weak.join(', ')}</p>` : ''}
          <div class="row"><button class="btn small" data-min="${p.id}|10">Give 10 minutes</button><button class="btn small" data-min="${p.id}|-10">Take away 10</button></div></div>`;
      }).join('')}</div>`;
  }
  function wirePanel(redraw) {
    const el = WA.$('#arcpanel');
    el.querySelector('#arccap').onchange = e => { WA.db.arcadeCap = +e.target.value; WA.save(); WA.toast('Saved'); };
    el.querySelector('#townfree').onchange = e => { WA.db.townFree = e.target.checked; WA.save(); };
    el.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { const [id, n] = b.dataset.min.split('|'), a = of(WA.db.profiles[id]); a.bank = Math.max(0, a.bank + n * MIN); WA.save(); redraw(); });
  }
  WA.bank = { of, cap, left, clock, spend, pay, practiced, playedToday, panelCard, wirePanel, PAY, FACTS };
})();
