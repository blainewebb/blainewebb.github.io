// Webb Academy app. Content lives in data/ (see spec/DATA-FORMATS.md). Progress lives in localStorage.
{
  // ---------- helpers ----------
  const $ = s => document.querySelector(s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SUBJECTS = ['math', 'science', 'history', 'reading'];
  const SUBJ_LABEL = { math: 'Math', science: 'Science', history: 'History', reading: 'Reading', mixed: 'Mixed' };
  const GRADES = [3, 4, 5, 6, 7, 8];
  const COLORS = ['#ff6a2b', '#1d7f62', '#2a6fdb', '#8a4fd8', '#c2185b', '#00838f'];
  const KEY = 'webbAcademy.v1';
  const FILES = 'abcdefgh';

  // Knight School's board asks KS.pieces for the check highlight.
  window.KS = window.KS || {
    pieces(g, color) {
      const out = [];
      g.board().forEach((row, r) => row.forEach((p, f) => { if (p && (!color || p.color === color)) out.push({ sq: FILES[f] + (8 - r), type: p.type, color: p.color }); }));
      return out;
    }
  };

  // Very small markup: **bold**, *italic*, blank line = paragraph, {{decision:id}}.
  function md(text, prof) {
    let t = esc(text || '');
    t = t.replace(/\{\{decision:([\w-]+)\}\}/g, (_, id) => esc(decisionLabel(prof, id)));
    t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
    return t.split(/\n\s*\n/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  }
  const mi = (text, prof) => md(text, prof).replace(/<\/p><p>/g, '<br><br>').replace(/^<p>|<\/p>$/g, '');
  const words = s => (s || '').trim().split(/\s+/).filter(Boolean).length;
  const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // ---------- storage ----------
  let memStore = null; // fallback when localStorage is blocked
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { if (memStore) return memStore; }
    return memStore || { profiles: {}, order: [], active: null, pin: null, unlockAll: false };
  }
  let db = load();
  db.profiles = db.profiles || {}; db.order = db.order || [];
  function save() {
    memStore = db;
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { warnStorage = true; return false; }
  }
  let warnStorage = false;
  try { localStorage.setItem(KEY + '.test', '1'); localStorage.removeItem(KEY + '.test'); } catch (e) { warnStorage = true; }

  const prof = () => db.profiles[db.active] || null;
  function newProfile(nick) {
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const grades = {}; SUBJECTS.forEach(s => grades[s] = 5);
    db.profiles[id] = { id, nickname: nick, color: COLORS[db.order.length % COLORS.length], grades, weeks: {}, createdAt: new Date().toISOString() };
    db.order.push(id); save(); return id;
  }
  function weekProg(p) { const w = W.week.id; p.weeks[w] = p.weeks[w] || { days: {} }; return p.weeks[w]; }
  function dayProg(p, n) { const wp = weekProg(p); wp.days[n] = wp.days[n] || { stage: 'chess', answers: {}, times: {} }; return wp.days[n]; }
  function decisionLabel(p, id) {
    if (!p) return '(not chosen yet)';
    const wp = p.weeks[W.week.id]; if (!wp) return '(not chosen yet)';
    for (const n in wp.days) { const d = wp.days[n].decision; if (d && d.id === id) return d.label; }
    return '(not chosen yet)';
  }
  const isDone = (p, n) => { const wp = p.weeks[W.week.id]; return !!(wp && wp.days[n] && wp.days[n].completedAt); };
  const nextDay = p => { for (const d of W.days) if (!isDone(p, d.day)) return d.day; return null; };
  const unlocked = (p, n) => db.unlockAll || n === 1 || isDone(p, n - 1);

  // ---------- content ----------
  const W = { week: null, days: [], puzzles: [], errors: [] };
  async function getJSON(path) {
    const r = await fetch(path, { cache: 'no-store' });
    if (!r.ok) throw new Error(path + ' (' + r.status + ')');
    try { return await r.json(); } catch (e) { throw new Error(path + ' is not valid JSON: ' + e.message); }
  }
  async function loadContent() {
    try { W.week = await getJSON('data/week.json'); } catch (e) { W.errors.push(e.message); W.week = { id: 'week', title: 'Webb Academy', planFields: [], days: [] }; }
    const days = await Promise.all((W.week.days || []).map(f => getJSON('data/' + f).catch(e => { W.errors.push(e.message); return null; })));
    W.days = days.filter(Boolean).sort((a, b) => a.day - b.day);
    try {
      const pz = await getJSON('data/puzzles.json');
      W.puzzles = (pz.puzzles || []).map((p, i) => ({ ...p, day: p.day || i + 1, problem: checkPuzzle(p) }));
      W.puzzles.filter(p => p.problem).forEach(p => console.warn('Puzzle ' + p.id + ': ' + p.problem));
    } catch (e) { W.errors.push(e.message); }
  }
  function checkPuzzle(p) {
    try {
      const g = new Chess(p.fen);
      if (g.fen().split(' ')[0] !== p.fen.split(' ')[0]) return 'FEN did not load';
      for (const u of p.solution || []) if (!g.move(uci(u))) return 'illegal move ' + u;
      if (!(p.solution || []).length) return 'no solution moves';
      return null;
    } catch (e) { return 'bad FEN'; }
  }
  const uci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  const dayData = n => W.days.find(d => d.day === n);
  const puzzleFor = n => W.puzzles.find(p => p.day === n) || W.puzzles[(n - 1) % Math.max(1, W.puzzles.length)];
  function gradeFor(p, day) {
    const s = day.subject === 'mixed' ? (day.subjects || [])[0] : day.subject;
    return (p.grades && p.grades[s]) || 5;
  }
  function withVariant(step, grade) {
    const v = step.variants && step.variants[String(grade)];
    return v ? { ...step, ...v } : step;
  }

  // ---------- speech (optional) ----------
  const canSpeak = 'speechSynthesis' in window;
  function speak(text) {
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/[*#{}]/g, '')); u.rate = .95; speechSynthesis.speak(u); } catch (e) { }
  }
  const readBtn = text => canSpeak ? `<button class="btn quiet small" data-say="${esc(text)}">Read to me</button>` : '';

  // ---------- view state ----------
  let view = { name: 'who' };
  let tick = null;
  function go(v) { view = v; if (tick) { clearInterval(tick); tick = null; } try { speechSynthesis.cancel(); } catch (e) { } render(); window.scrollTo(0, 0); }

  function render() {
    const app = $('#app');
    if (!prof() && view.name !== 'parent') view = { name: 'who' };
    const html = ({ who: viewWho, home: viewHome, day: viewDay, parent: viewParent, plan: viewPlan })[view.name]();
    app.innerHTML = (W.errors.length ? `<div class="fb no">Some content files did not load: ${W.errors.map(esc).join('; ')}</div>` : '') +
      (warnStorage ? `<div class="fb hint">This browser is not letting the app save. Progress will be lost when the page closes.</div>` : '') + html;
    after();
  }

  // ---------- header ----------
  const LOGO = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#10303f"/><path d="M5 31 L16 13 L21 21 L25 16 L35 31 Z" fill="#e4f1f4"/><path d="M16 13 L19 18 L16 17 L13 18 Z" fill="#fff"/><path d="M25 8v10" stroke="#ff6a2b" stroke-width="2.5"/><path d="M25 8h7l-2 2.5 2 2.5h-7z" fill="#ff6a2b"/></svg>`;
  function top(extra = '') {
    const p = prof();
    return `<div class="top"><div class="brand">${LOGO}<span>Webb Academy</span></div>${extra}
      ${p ? `<button class="btn" data-act="switch"><span class="av" style="width:30px;height:30px;font-size:16px;display:inline-grid;vertical-align:middle;background:${esc(p.color)}">${esc(p.nickname[0] || '?').toUpperCase()}</span> ${esc(p.nickname)}</button>` : ''}
      <button class="btn quiet" data-act="parent">Parent</button></div>`;
  }

  // ---------- who's learning ----------
  function viewWho() {
    return top() + `<h1>Who's exploring today?</h1>
      <div class="who">${db.order.map(id => { const p = db.profiles[id]; if (!p) return ''; const done = W.days.filter(d => isDone(p, d.day)).length;
        return `<button data-pick="${esc(id)}"><span class="av" style="background:${esc(p.color)}">${esc((p.nickname[0] || '?').toUpperCase())}</span>${esc(p.nickname)}<small class="muted small">${done} of ${W.days.length || 5} days</small></button>`; }).join('')}
        <button class="add" data-act="add"><span class="av" style="background:var(--line)">+</span>New explorer</button></div>
      <p class="muted small">Each explorer's progress is saved on this device, in this browser.</p>`;
  }

  // ---------- home ----------
  function mapSVG(p) {
    const pts = [[70, 250], [210, 200], [350, 230], [500, 160], [650, 110]];
    const done = W.days.map(d => isDone(p, d.day));
    const nd = nextDay(p);
    const path = 'M30 280 ' + pts.map(([x, y], i) => i ? `S${(pts[i - 1][0] + x) / 2} ${y + 40} ${x} ${y}` : `L${x} ${y}`).join(' ');
    const peaks = [[0, 210, 120, 90], [90, 210, 240, 60], [230, 210, 380, 100], [360, 200, 540, 40], [520, 200, 720, 70]];
    return `<svg viewBox="0 0 720 300" role="img" aria-label="Trail map: ${done.filter(Boolean).length} of 5 camps reached">
      <rect width="720" height="300" fill="var(--sky)"/>
      ${peaks.map(([x1, y, x2, top]) => { const m = (x1 + x2) / 2; return `<path d="M${x1} ${y + 90} L${m} ${top} L${x2} ${y + 90}Z" fill="var(--rock)"/><path d="M${m} ${top} L${m + (x2 - m) * .28} ${top + (y + 90 - top) * .28} L${m + 8} ${top + (y + 90 - top) * .22} L${m - 10} ${top + (y + 90 - top) * .3} L${m - (m - x1) * .28} ${top + (y + 90 - top) * .28}Z" fill="var(--snow)"/>`; }).join('')}
      <path d="M0 230 Q180 200 360 235 T720 220 V300 H0Z" fill="var(--snow)" opacity=".95"/>
      <path d="${path}" fill="none" stroke="var(--ink)" stroke-width="4" stroke-dasharray="10 9" stroke-linecap="round" opacity=".55"/>
      ${pts.map(([x, y], i) => { const n = i + 1, ok = done[i], here = n === nd;
        return `<g transform="translate(${x} ${y})">
          ${ok ? `<path d="M0 0v-46" stroke="var(--ink)" stroke-width="4"/><path d="M0 -46h26l-6 8 6 8h-26z" fill="var(--accent)"/>` : ''}
          <circle r="${here ? 20 : 16}" fill="${ok ? 'var(--ink)' : 'var(--surface)'}" stroke="${here ? 'var(--accent)' : 'var(--ink)'}" stroke-width="${here ? 6 : 3}"/>
          <text y="7" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="20" fill="${ok ? 'var(--bg)' : 'var(--ink)'}">${n}</text></g>`; }).join('')}
    </svg>`;
  }
  function planList(p) {
    const wp = p.weeks[W.week.id] || { days: {} };
    const fields = W.week.planFields || [];
    return `<ol class="plan">${fields.map((f, i) => {
      let hit = null; for (const n in wp.days) { const dd = wp.days[n]; if (dd.decision && dd.decision.planField === f.id) hit = dd; }
      const dayN = f.day || i + 1;
      return hit ? `<li><span class="n">${dayN}</span><div><span class="muted small">${esc(f.label)}</span><b>${esc(hit.decision.label)}</b>${hit.decision.consequence ? `<span class="small">${esc(hit.decision.consequence)}</span>` : ''}</div></li>`
        : `<li class="empty"><span class="n">${dayN}</span><div><b>${esc(f.label)}</b><span class="small">Decided on day ${dayN}</span></div></li>`;
    }).join('')}</ol>`;
  }
  function viewHome() {
    const p = prof(), nd = nextDay(p), d = nd && dayData(nd);
    const dp = d && p.weeks[W.week.id] && p.weeks[W.week.id].days[nd];
    const started = dp && dp.startedAt && !dp.completedAt;
    return top() + `<div class="hero">
      <div><span class="muted">Week 1</span><h1>${esc(W.week.title)}</h1></div>
      <div class="map">${mapSVG(p)}</div>
      <div class="go">${d ? `<div><span class="muted">Day ${nd} · ${esc(SUBJ_LABEL[d.subject] || d.subject)}</span><h3>${esc(d.title)}</h3></div>
        <button class="btn primary big" data-day="${nd}">${started ? 'Keep going' : 'Start today’s mission'}</button>`
        : `<div><h3>Expedition plan complete!</h3><p class="muted">All five days are done. Look over your plan below.</p></div>`}</div>
    </div>
    ${W.week.intro ? `<div class="card">${md(W.week.intro, p)}</div>` : ''}
    <div class="card"><div class="row" style="justify-content:space-between"><h2>Our expedition plan</h2></div><p class="muted small">Each day's big decision lands here.</p>${planList(p)}</div>
    <div class="card"><h3>All days</h3><div class="opts">${W.days.map(dd => {
      const ok = isDone(p, dd.day), open = unlocked(p, dd.day);
      return `<button class="opt" data-day="${dd.day}" ${open ? '' : 'disabled'}>Day ${dd.day}: ${esc(dd.title)}<small>${esc(SUBJ_LABEL[dd.subject] || dd.subject)}${dd.subjects && dd.subject === 'mixed' ? ' (' + dd.subjects.map(s => SUBJ_LABEL[s] || s).join(' + ') + ')' : ''} · ${ok ? 'Done, tap to look back' : open ? 'Ready' : 'Locked until day ' + (dd.day - 1) + ' is done'}</small></button>`; }).join('')}</div></div>`;
  }

  // ---------- day flow ----------
  const STAGES = [['chess', 'Chess puzzle', 'about 5 min'], ['mission', 'Mission', 'about 20 min'], ['write', 'Explain it', 'about 5 min']];
  function viewDay() {
    const p = prof(), n = view.day, d = dayData(n), dp = dayProg(p, n);
    if (!d) return top() + `<p>Day ${n} has no content yet.</p>`;
    if (!dp.startedAt) { dp.startedAt = new Date().toISOString(); save(); }
    const stage = view.stage || (dp.completedAt ? 'review' : dp.stage);
    view.stage = stage;
    const si = STAGES.findIndex(s => s[0] === stage);
    const head = `<div class="row" style="justify-content:space-between"><button class="btn quiet" data-act="home">← Back to map</button><span class="muted timer" id="timer"></span></div>
      <span class="muted">Day ${n} · ${esc(SUBJ_LABEL[d.subject] || d.subject)}</span><h2>${esc(d.title)}</h2>
      <div class="stages">${STAGES.map(([id, label, t], i) => `<div class="${i === si ? 'on' : (dp.completedAt || i < si) ? 'done' : ''}">${i + 1}. ${label}<small>${t}</small></div>`).join('')}</div>`;
    const body = stage === 'chess' ? stageChess(p, n, dp) : stage === 'mission' ? stageMission(p, d, dp) : stage === 'write' ? stageWrite(p, d, dp) : stage === 'done' ? stageDone(p, d) : stageReview(p, d, dp);
    return top() + head + body;
  }
  function setStage(dp, s) { dp.stage = s; save(); view.stage = s; go(view); }

  // chess
  let chess = null;
  function stageChess(p, n, dp) {
    const pz = puzzleFor(n);
    if (!pz) return `<div class="card"><p>No chess puzzle for today yet.</p><button class="btn primary" data-act="toMission">Go to the mission</button></div>`;
    const pr = dp.puzzle = dp.puzzle || { id: pz.id, tries: 0, hints: 0, solved: false };
    if (pz.problem) return `<div class="card"><p>This puzzle has a problem in its data (${esc(pz.problem)}). Tell a parent, then skip it.</p><button class="btn primary" data-act="toMission">Skip to the mission</button></div>`;
    chess = { pz, idx: 0, pr, n, dp };
    return `<div class="chess"><div class="boardbox"><div id="board"></div></div>
      <div><div class="card" style="margin-top:0"><h3>${esc(pz.title || 'Chess puzzle')}</h3><p><strong>${esc(pz.goal || '')}</strong></p>
        <div id="pzmsg">${pr.solved ? solvedMsg(pz) : `<p class="muted">Tap a piece, then tap where it should go. You can also drag.</p>`}</div>
        <div class="row" id="pzbtns">${pr.solved ? '' : `<button class="btn" data-act="pzhint">Hint</button><button class="btn" data-act="pzreset">Start over</button><button class="btn" data-act="pzshow" ${pr.tries >= 3 ? '' : 'hidden'}>Show me</button>`}</div>
      </div>
      <button class="btn primary" data-act="toMission" ${pr.solved ? '' : 'hidden'} id="pznext" style="width:100%">On to the mission →</button>
      ${pr.solved ? '' : `<button class="btn quiet small" data-act="toMission" id="pzskip">Skip the puzzle today</button>`}</div></div>`;
  }
  const solvedMsg = pz => `<div class="fb ok">Solved!<p>${esc(pz.explanation || '')}</p></div>`;
  function mountBoard() {
    const el = $('#board'); if (!el || !chess) return;
    const { pz } = chess;
    const g = new Chess(pz.fen);
    const b = new Board(el, { onMove: (f, t, pr) => playerMove(f, t, pr), canMove: () => !chess.busy && !chess.pr.solvedNow });
    b.flipped = g.turn() === 'b';
    chess.g = g; chess.b = b; chess.me = g.turn(); chess.idx = 0;
    if (chess.pr.solved) { (pz.solution || []).forEach(u => g.move(uci(u))); b.locked = true; }
    b.setGame(g);
  }
  function playerMove(from, to, promo) {
    const c = chess, sol = c.pz.solution, want = sol[c.idx];
    const lastPlayer = c.idx >= sol.length - 1 || c.idx === sol.length - 1;
    let ok = from === want.slice(0, 2) && to === want.slice(2, 4);
    let mv = null;
    if (ok) mv = c.g.move({ from, to, promotion: want[4] || promo });
    else if (c.pz.acceptAnyMate && c.idx >= sol.length - 1) {
      mv = c.g.move({ from, to, promotion: promo });
      if (mv && c.g.in_checkmate()) ok = true; else if (mv) { c.g.undo(); mv = null; }
    }
    if (!ok || !mv) {
      c.pr.tries++; save();
      $('#pzmsg').innerHTML = `<div class="fb no">Not quite. Try again!${c.pr.tries >= 2 && c.pz.hint ? `<p>Hint: ${esc(c.pz.hint)}</p>` : ''}</div>`;
      if (c.pr.tries >= 3) $('[data-act=pzshow]').hidden = false;
      return false;
    }
    c.b.last = { from, to }; c.b.rings = {}; c.b.arrows = [];
    c.idx++;
    if (c.idx >= sol.length) return solved();
    c.busy = true;
    $('#pzmsg').innerHTML = `<div class="fb ok">Good move! Now watch the reply...</div>`;
    setTimeout(() => {
      const r = sol[c.idx]; c.g.move(uci(r)); c.b.last = { from: r.slice(0, 2), to: r.slice(2, 4) }; c.idx++; c.busy = false;
      c.b.render();
      if (c.idx >= sol.length) return solved();
      $('#pzmsg').innerHTML = `<div class="fb ok">Your move again. Finish it!</div>`;
    }, 700);
    return true;
  }
  function solved() {
    const c = chess; c.pr.solved = true; c.pr.solvedAt = new Date().toISOString(); c.b.locked = true; save();
    c.b.render();
    $('#pzmsg').innerHTML = solvedMsg(c.pz); $('#pzbtns').innerHTML = ''; $('#pznext').hidden = false; if ($('#pzskip')) $('#pzskip').hidden = true;
    return true;
  }
  function pzHint() {
    const c = chess; c.pr.hints++; save();
    const want = c.pz.solution[c.idx];
    $('#pzmsg').innerHTML = `<div class="fb hint">Hint: ${esc(c.pz.hint || 'Look for checks, captures and threats.')}${c.pr.hints >= 2 ? '<p>The glowing piece is the one to move.</p>' : ''}</div>`;
    if (c.pr.hints >= 2) { c.b.rings = { [want.slice(0, 2)]: 'hint' }; c.b.render(); }
  }
  function pzShow() {
    const c = chess; c.pr.shown = true; save();
    c.g.load(c.pz.fen); c.idx = 0; c.busy = true; c.b.rings = {}; c.b.render();
    const step = () => {
      if (c.idx >= c.pz.solution.length) { c.busy = false; c.pr.solved = true; c.b.locked = true; save(); $('#pzmsg').innerHTML = `<div class="fb hint">Here is the answer.<p>${esc(c.pz.explanation || '')}</p></div>`; $('#pzbtns').innerHTML = `<button class="btn" data-act="pzreset">Try it yourself</button>`; $('#pznext').hidden = false; return; }
      const u = c.pz.solution[c.idx]; c.b.arrows = [{ from: u.slice(0, 2), to: u.slice(2, 4) }]; c.b.render();
      setTimeout(() => { c.g.move(uci(u)); c.b.last = { from: u.slice(0, 2), to: u.slice(2, 4) }; c.b.arrows = []; c.idx++; c.b.render(); setTimeout(step, 600); }, 700);
    };
    step();
  }
  function pzReset() { chess.pr.solved = false; chess.b.locked = false; save(); go(view); }

  // mission
  function missionSteps(p, d, dp) {
    const grade = gradeFor(p, d);
    return (d.steps || []).map(s => withVariant(s, grade));
  }
  function stageMission(p, d, dp) {
    const steps = missionSteps(p, d, dp);
    const total = steps.length + 2 + (d.challenge ? 1 : 0); // steps + decision + (challenge) + intro
    let i = dp.step || 0;
    const dots = `<div class="dots">${Array.from({ length: total }, (_, k) => `<i class="${k < i ? 'ok' : k === i ? 'on' : ''}"></i>`).join('')}</div>`;
    const hintBtn = d.hint ? `<details><summary>Need a hint for the whole mission?</summary><div class="fb hint">${md(d.hint, p)}</div></details>` : '';
    const nav = (label = 'Next', disabled = false) => `<div class="row" style="justify-content:space-between;margin-top:14px">${i > 0 ? `<button class="btn quiet" data-act="mback">← Back</button>` : '<span></span>'}<button class="btn primary" data-act="mnext" ${disabled ? 'disabled' : ''}>${label} →</button></div>`;
    // 0: briefing
    if (i === 0) {
      const ho = d.handsOn;
      return dots + `<div class="card">${d.story && d.story.isFictional ? '<span class="badge fic">Made-up story</span>' : ''}<h3>Mission briefing</h3>${md(d.story && d.story.text, p)}${readBtn(d.story ? d.story.text : '')}</div>
        ${ho ? `<div class="card"><h3>Hands-on activity</h3><p>You can do this one for real at home, or on the screen.</p>
          <div class="seg" role="group" aria-label="How will you do the activity?"><button data-mode="home" aria-pressed="${dp.mode === 'home'}">At home with supplies</button><button data-mode="screen" aria-pressed="${dp.mode !== 'home'}">On the screen</button></div>
          ${dp.mode === 'home' ? `<label>Supplies</label><ul>${(ho.supplies || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>${ho.safety ? `<div class="fb hint">Safety: ${esc(ho.safety)}</div>` : ''}` : `<p class="muted small">The screen version uses a virtual test so you can keep going on your own.</p>`}</div>` : ''}
        ${sourcesBlock(d)}${nav('Start the mission')}`;
    }
    // steps
    if (i <= steps.length) {
      const s = steps[i - 1];
      return dots + `<div class="card">${stepHTML(p, d, dp, s)}</div>${hintBtn}${nav('Next', !stepDone(dp, s, d))}`;
    }
    // decision
    if (i === steps.length + 1) {
      const dec = d.decision || {}; const ch = dp.decision;
      return dots + `<div class="card"><span class="badge">Today's big decision</span><h3>${md(dec.prompt, p).replace(/^<p>|<\/p>$/g, '')}</h3>
        <div class="opts">${(dec.options || []).map(o => `<button class="opt ${ch && ch.optionId === o.id ? 'picked' : ''}" data-decide="${esc(o.id)}">${mi(o.label, p)}</button>`).join('')}</div>
        ${ch ? `<div class="fb ok">Added to your expedition plan!<p>${esc(ch.consequence || '')}</p></div>` : ''}</div>${hintBtn}
        ${nav(d.challenge ? 'Next' : 'Finish the mission', !ch)}`;
    }
    // challenge
    const c = d.challenge; const cd = dp.challenge || {};
    return dots + `<div class="card"><span class="badge">Optional harder challenge</span>
      ${cd.open ? stepHTML(p, d, dp, { ...c, id: '__challenge' }, true) : `<h3>Want a tougher one?</h3><p>This challenge asks you to think deeper. It's optional.</p><div class="row"><button class="btn primary" data-act="chopen">Take the challenge</button></div>`}</div>
      <div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn quiet" data-act="mback">← Back</button><button class="btn primary" data-act="mnext">${cd.open ? 'Finish the mission' : 'Skip it, finish the mission'} →</button></div>`;
  }
  function sourcesBlock(d) {
    if (!(d.sources || []).length) return '';
    return `<details><summary>Sources for today</summary>${d.sources.map(s => `<p class="cite">${esc(s.citation || [s.author, s.title, s.year].filter(Boolean).join(', '))}${s.url ? ` <a href="${esc(s.url)}" target="_blank" rel="noopener">link</a>` : ''}</p>`).join('')}</details>`;
  }
  function stepDone(dp, s, d) {
    if (['read', 'table'].includes(s.type)) return true;
    const a = dp.answers[s.id];
    if (s.type === 'sim') return dp.mode === 'home' ? true : !!(a && a.viewed && a.viewed.length >= Math.min(2, (s.sim && s.sim.choices || []).length));
    if (s.type === 'text') return !!(a && a.value && a.value.trim());
    return !!(a && (a.correct || a.tries >= 3 || a.opinion));
  }
  function stepHTML(p, d, dp, s, isChallenge) {
    const a = (isChallenge ? dp.challenge : dp.answers[s.id]) || {};
    const badges = (s.isFictional ? '<span class="badge fic">Made-up</span>' : '') + (s.sourceId ? '<span class="badge src">Real source</span>' : '');
    const src = s.sourceId && (d.sources || []).find(x => x.id === s.sourceId);
    const cite = src ? `<p class="cite">Source: ${esc(src.citation || [src.author, src.title, src.year].filter(Boolean).join(', '))}${src.url ? ` <a href="${esc(src.url)}" target="_blank" rel="noopener">link</a>` : ''}</p>` : '';
    const img = s.image ? `<img src="data/${esc(s.image)}" alt="" style="max-width:100%;border-radius:12px">${s.imageCredit ? `<p class="cite">${esc(s.imageCredit)}</p>` : ''}` : '';
    let h = badges + `<h3>${mi(s.prompt || '', p)}</h3>` + img;
    const showHint = s.hint && (a.tries >= 1 || a.hintOpen);
    const hintRow = s.hint ? (showHint ? `<div class="fb hint">Hint: ${md(s.hint, p).replace(/^<p>|<\/p>$/g, '')}</div>` : `<button class="btn quiet small" data-hint="${esc(s.id)}">Show a hint</button>`) : '';
    switch (s.type) {
      case 'read': h += (s.sourceId ? `<blockquote>${md(s.text, p)}</blockquote>` : md(s.text, p)) + readBtn(s.text || '') + cite; break;
      case 'table': h += tableHTML(s.columns, s.rows, s.caption) + cite; break;
      case 'choice': {
        const opinion = s.answer === null || s.answer === undefined;
        h += cite + `<div class="opts">${(s.options || []).map((o, k) => {
          let cls = ''; if (a.value === k) cls = opinion ? 'picked' : (a.correct ? 'right' : 'wrong');
          if (!opinion && !a.correct && a.tries >= 3 && k === s.answer) cls = 'right';
          return `<button class="opt ${cls}" data-choice="${esc(s.id)}" data-k="${k}" ${a.correct || a.tries >= 3 ? 'disabled' : ''}>${mi(o, p)}</button>`; }).join('')}</div>`;
        h += feedback(s, a, opinion, p) + (a.correct || a.opinion ? '' : hintRow) + readBtn((s.prompt || '') + '. ' + (s.options || []).join('. '));
        break;
      }
      case 'numeric':
        h += cite + `<div class="row"><input inputmode="decimal" id="num-${esc(s.id)}" value="${esc(a.value ?? '')}" style="max-width:220px" ${a.correct || a.tries >= 3 ? 'disabled' : ''} aria-label="Your answer">${s.unit ? `<span>${esc(s.unit)}</span>` : ''}
          ${a.correct || a.tries >= 3 ? '' : `<button class="btn primary" data-check="${esc(s.id)}">Check</button>`}</div>` + feedback(s, a, false, p) + (a.correct ? '' : hintRow);
        break;
      case 'text':
        h += cite + `<textarea data-text="${esc(s.id)}" placeholder="Type your answer here">${esc(a.value || '')}</textarea><p class="muted small" id="wc-${esc(s.id)}">${words(a.value)} words${s.minWords ? ` (aim for ${s.minWords})` : ''}</p>` + hintRow;
        break;
      case 'sim': {
        if (dp.mode === 'home' && d.handsOn) {
          h += `<p>Do the activity at home now. Follow these steps, then tap Next to record your results.</p><ol>${(d.handsOn.steps || []).map(x => `<li>${mi(x, p)}</li>`).join('')}</ol>${d.handsOn.safety ? `<div class="fb hint">Safety: ${esc(d.handsOn.safety)}</div>` : ''}`;
        } else {
          const sim = s.sim || {}; const viewed = a.viewed || [];
          h += md(sim.intro, p) + `<div class="row">${(sim.choices || []).map(c => `<button class="btn ${a.show === c.id ? 'primary' : ''}" data-sim="${esc(s.id)}" data-c="${esc(c.id)}">${viewed.includes(c.id) ? '✓ ' : ''}${esc(c.label)}</button>`).join('')}</div>`;
          const cur = (sim.choices || []).find(c => c.id === a.show);
          if (cur) h += tableHTML(cur.columns, cur.rows, cur.label);
          if (viewed.length >= Math.min(2, (sim.choices || []).length) && sim.after) h += `<div class="fb hint">${md(sim.after, p).replace(/^<p>|<\/p>$/g, '')}</div>`;
        }
        h += hintRow; break;
      }
      default: h += md(s.text || '', p);
    }
    return h;
  }
  function feedback(s, a, opinion, p) {
    const ex = s.explanation ? `<p>${mi(s.explanation, p)}</p>` : '';
    if (opinion && a.opinion) return `<div class="fb ok">Got it.${ex}</div>`;
    if (a.correct) return `<div class="fb ok">Correct!${ex}</div>`;
    if (a.tries >= 3) return `<div class="fb hint">Here's the answer: ${esc(s.type === 'numeric' ? s.answer + (s.unit ? ' ' + s.unit : '') : (s.options || [])[s.answer]).replace(/\*\*/g, '')}${ex}</div>`;
    if (a.tries) return `<div class="fb no">Not yet. Try again!</div>`;
    return '';
  }
  function tableHTML(cols, rows, cap) {
    const num = (rows || []).length ? (cols || []).map((_, k) => rows.every(r => typeof r[k] === 'number')) : [];
    return `<div class="scroll"><table class="data">${cap ? `<caption class="muted small" style="text-align:left">${esc(cap)}</caption>` : ''}<thead><tr>${(cols || []).map((c, k) => `<th class="${num[k] ? 'num' : ''}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${(rows || []).map(r => `<tr>${r.map((v, k) => `<td class="${num[k] ? 'num' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  // write
  function stageWrite(p, d, dp) {
    const r = d.shortResponse || { prompt: 'Explain your decision today.' };
    const v = (dp.response && dp.response.text) || '';
    const n = words(v), min = r.minWords || 0;
    return `<div class="card"><span class="badge">Explain it</span><h3>${md(r.prompt, p).replace(/^<p>|<\/p>$/g, '')}</h3>${readBtn(r.prompt)}
      ${dp.decision ? `<p class="muted small">Your decision today: <strong>${esc(dp.decision.label)}</strong></p>` : ''}
      ${(r.sentenceStarters || []).length ? `<p class="muted small">Tap a starter to use it:</p><div class="starters">${r.sentenceStarters.map((s, k) => `<button data-starter="${k}">${esc(s)}</button>`).join('')}</div>` : ''}
      <textarea id="resp" placeholder="Type your answer. Tip: the microphone on your keyboard can type what you say.">${esc(v)}</textarea>
      <p class="muted small" id="rwc">${n} words${min ? ` · aim for at least ${min}` : ''}</p></div>
      <button class="btn primary big" data-act="finish" style="width:100%" ${n >= Math.max(3, Math.min(min, 8)) ? '' : 'disabled'}>Finish day ${d.day}</button>`;
  }
  function stageDone(p, d) {
    const nd = nextDay(p);
    return `<div class="cele"><svg viewBox="0 0 200 140" aria-hidden="true"><path d="M10 130 L80 40 L110 80 L130 60 L190 130Z" fill="var(--rock)"/><path d="M80 40 L94 58 L82 54 L70 60Z" fill="var(--snow)"/><path d="M130 60v-50" stroke="var(--ink)" stroke-width="4"/><path d="M130 10h36l-8 10 8 10h-36z" fill="var(--accent)"/></svg>
      <h1>Day ${d.day} complete!</h1><p>Your decision is now part of the expedition plan.</p></div>
      <div class="card"><h2>Our expedition plan</h2>${planList(p)}</div>
      <div class="row" style="justify-content:center"><button class="btn primary big" data-act="home">Back to the map</button></div>
      ${nd ? `<p class="muted small" style="text-align:center">Next up: day ${nd}.</p>` : ''}`;
  }
  function stageReview(p, d, dp) {
    const pr = dp.puzzle || {};
    return `<div class="card"><h3>You finished this day</h3><p class="muted small">Completed ${esc(new Date(dp.completedAt).toLocaleString())}</p>
      <p>Chess: ${pr.solved ? (pr.shown ? 'answer shown' : 'solved') : 'skipped'}${pr.tries ? `, ${pr.tries} wrong tries` : ''}${pr.hints ? `, ${pr.hints} hints` : ''}</p>
      <p>Decision: <strong>${esc(dp.decision ? dp.decision.label : 'none')}</strong></p>
      ${dp.challenge && dp.challenge.value != null ? `<p>Challenge answer: ${esc(dp.challenge.value)}</p>` : ''}
      <p>What you wrote:</p><blockquote>${esc(dp.response ? dp.response.text : '')}</blockquote></div>
      <div class="row"><button class="btn" data-act="redoChess">Play the puzzle again</button><button class="btn" data-act="redoMission">Look at the mission again</button></div>`;
  }

  // plan view (parent read-out uses it too)
  function viewPlan() { return top() + `<h1>Expedition plan</h1>` + planList(prof()); }

  // ---------- parent ----------
  function viewParent() {
    if (!view.ok) {
      const setting = !db.pin;
      return top() + `<div class="card" style="max-width:480px"><h2>Parent area</h2>
        <p>${setting ? 'Make a 4-digit PIN so the boys can’t change settings. (This keeps out curious kids, not hackers.)' : 'Enter your PIN.'}</p>
        <input type="password" inputmode="numeric" id="pin" maxlength="8" autocomplete="off" aria-label="PIN">
        <div class="row" style="margin-top:12px"><button class="btn primary" data-act="pinok">${setting ? 'Save PIN' : 'Open'}</button><button class="btn quiet" data-act="back">Cancel</button></div><p id="pinmsg" class="muted small"></p></div>`;
    }
    const ps = db.order.map(id => db.profiles[id]).filter(Boolean);
    return top() + `<div class="row" style="justify-content:space-between"><h1>Parent area</h1><button class="btn" data-act="back">Done</button></div>
      <div class="card"><h3>Starting grade by subject</h3><p class="muted small">Every mission is written at grade 5. A different grade uses that grade's version of a question when the lesson has one, and the base question when it doesn't.</p>
        ${ps.length ? ps.map(p => `<h3 style="margin-top:14px">${esc(p.nickname)}</h3><div class="grid2">${SUBJECTS.map(s => `<label>${SUBJ_LABEL[s]}<select data-grade="${esc(p.id)}" data-s="${s}">${GRADES.map(g => `<option value="${g}" ${p.grades[s] === g ? 'selected' : ''}>Grade ${g}</option>`).join('')}</select></label>`).join('')}</div>`).join('') : '<p>No explorers yet.</p>'}</div>
      <div class="card"><h3>Progress and answers</h3>${ps.map(p => {
        const wp = p.weeks[W.week.id] || { days: {} };
        return `<details><summary>${esc(p.nickname)}: ${W.days.filter(d => isDone(p, d.day)).length} of ${W.days.length} days</summary>${W.days.map(d => { const dp = wp.days[d.day]; if (!dp) return `<p class="muted small">Day ${d.day}: not started</p>`;
          const ans = Object.entries(dp.answers || {}).filter(([, a]) => a.value != null && a.value !== '').map(([k, a]) => `${esc(k)}: ${esc(a.value)}${a.correct ? ' ✓' : a.tries ? ` (${a.tries} tries)` : ''}`).join(' · ');
          return `<div class="card" style="margin:8px 0"><strong>Day ${d.day}: ${esc(d.title)}</strong> <span class="muted small">${dp.completedAt ? 'done' : 'in progress'}</span>
            <p class="small">Chess: ${dp.puzzle ? (dp.puzzle.solved ? (dp.puzzle.shown ? 'answer shown' : 'solved') : 'not solved') + `, ${dp.puzzle.tries} wrong, ${dp.puzzle.hints} hints` : 'not started'}</p>
            <p class="small">Decision: ${esc(dp.decision ? dp.decision.label : '-')}</p>${ans ? `<p class="small">Answers: ${ans}</p>` : ''}
            ${dp.challenge && dp.challenge.open ? `<p class="small">Challenge: ${esc(dp.challenge.value ?? '(opened, no answer)')}</p>` : ''}
            ${dp.response ? `<p class="small">Wrote:</p><blockquote class="small">${esc(dp.response.text)}</blockquote>` : ''}
            ${dp.times ? `<p class="small muted">Time: chess ${fmtTime(dp.times.chess || 0)}, mission ${fmtTime(dp.times.mission || 0)}, writing ${fmtTime(dp.times.write || 0)}</p>` : ''}</div>`; }).join('')}
          <div class="row"><button class="btn" data-reset="${esc(p.id)}">Reset ${esc(p.nickname)}'s progress</button><button class="btn quiet" data-del="${esc(p.id)}">Delete ${esc(p.nickname)}</button></div></details>`; }).join('')}</div>
      <div class="card"><h3>Days</h3><label style="display:flex;gap:10px;align-items:center;font-weight:600"><input type="checkbox" id="unlockAll" ${db.unlockAll ? 'checked' : ''} style="width:24px;height:24px"> Unlock all days (normally a day opens after the one before it is done)</label></div>
      <div class="card"><h3>Backup</h3><p class="muted small">Progress lives only in this browser. Copy this code somewhere safe now and then, or paste it on another device to move progress there.</p>
        <textarea id="backup" style="min-height:90px;font-size:13px">${esc(JSON.stringify(db))}</textarea>
        <div class="row"><button class="btn" data-act="copy">Copy backup</button><button class="btn" data-act="restore">Restore from pasted code</button><button class="btn quiet" data-act="newpin">Change PIN</button></div><p id="bkmsg" class="muted small"></p></div>`;
  }

  // ---------- modal ----------
  function modal(html) { $('#modal').innerHTML = html ? `<div class="modal"><div class="card">${html}</div></div>` : ''; }

  // ---------- events ----------
  function after() {
    if (view.name === 'day' && view.stage === 'chess') mountBoard();
    if (view.name === 'day' && ['chess', 'mission', 'write'].includes(view.stage)) {
      const p = prof(), dp = dayProg(p, view.day), st = view.stage, t0 = Date.now(), base = dp.times[st] || 0;
      const el = $('#timer');
      const up = () => { const ms = base + Date.now() - t0; if (el) el.textContent = fmtTime(ms); return ms; };
      up(); tick = setInterval(() => { dp.times[st] = up(); if ((Date.now() - t0) % 10000 < 1000) save(); }, 1000);
    }
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('button,[data-say]'); if (!t) return;
    const ds = t.dataset, p = prof();
    if (ds.say) return speak(ds.say);
    if (ds.pick) { db.active = ds.pick; save(); return go({ name: 'home' }); }
    if (ds.day) return go({ name: 'day', day: +ds.day });
    if (ds.mode) { const dp = dayProg(p, view.day); dp.mode = ds.mode; save(); return render(); }
    if (ds.hint) { const dp = dayProg(p, view.day); const a = ds.hint === '__challenge' ? (dp.challenge = dp.challenge || {}) : (dp.answers[ds.hint] = dp.answers[ds.hint] || {}); a.hintOpen = true; save(); return render(); }
    if (ds.choice) return answerChoice(ds.choice, +ds.k);
    if (ds.check) return answerNumeric(ds.check);
    if (ds.sim) { const dp = dayProg(p, view.day); const a = dp.answers[ds.sim] = dp.answers[ds.sim] || { viewed: [] }; a.viewed = a.viewed || []; a.show = ds.c; if (!a.viewed.includes(ds.c)) a.viewed.push(ds.c); save(); return render(); }
    if (ds.decide) {
      const d = dayData(view.day), dp = dayProg(p, view.day), o = d.decision.options.find(x => x.id === ds.decide);
      dp.decision = { id: d.decision.id, planField: d.decision.feedsPlanField, optionId: o.id, label: o.label, consequence: o.consequence || '' }; save(); return render();
    }
    if (ds.starter) { const ta = $('#resp'); const s = dayData(view.day).shortResponse.sentenceStarters[+ds.starter]; ta.value = (ta.value.trim() ? ta.value.trim() + ' ' : '') + s.replace(/\.\.\.|…/g, '').trim() + ' '; ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (ds.grade) return;
    if (ds.reset) return modal(`<h3>Reset ${esc(db.profiles[ds.reset].nickname)}'s progress?</h3><p>This erases every day's answers for this explorer. It can't be undone (unless you have a backup code).</p><div class="row"><button class="btn primary" data-confirm-reset="${esc(ds.reset)}">Yes, reset</button><button class="btn" data-act="closemodal">Cancel</button></div>`);
    if (ds.confirmReset) { db.profiles[ds.confirmReset].weeks = {}; save(); modal(''); return render(); }
    if (ds.del) return modal(`<h3>Delete ${esc(db.profiles[ds.del].nickname)}?</h3><p>The explorer and all progress will be removed.</p><div class="row"><button class="btn primary" data-confirm-del="${esc(ds.del)}">Delete</button><button class="btn" data-act="closemodal">Cancel</button></div>`);
    if (ds.confirmDel) { delete db.profiles[ds.confirmDel]; db.order = db.order.filter(x => x !== ds.confirmDel); if (db.active === ds.confirmDel) db.active = null; save(); modal(''); return render(); }
    const act = ds.act; if (!act) return;
    const dp = view.day ? dayProg(p, view.day) : null;
    switch (act) {
      case 'switch': db.active = null; save(); return go({ name: 'who' });
      case 'parent': return go({ name: 'parent', ok: false, back: view });
      case 'back': return go(view.back && view.back.name !== 'parent' ? view.back : { name: prof() ? 'home' : 'who' });
      case 'home': return go({ name: 'home' });
      case 'add': return modal(`<h3>New explorer</h3><label for="nick">Nickname</label><input type="text" id="nick" maxlength="20" autocomplete="off"><p class="muted small">Use a nickname, not a real name.</p><div class="row"><button class="btn primary" data-act="addok">Add</button><button class="btn" data-act="closemodal">Cancel</button></div>`), $('#nick').focus();
      case 'addok': { const v = $('#nick').value.trim(); if (!v) return; const id = newProfile(v); db.active = id; save(); modal(''); return go({ name: 'home' }); }
      case 'closemodal': return modal('');
      case 'toMission': if (dp.stage === 'chess') dp.stage = 'mission'; save(); view.stage = 'mission'; return go(view);
      case 'pzhint': return pzHint();
      case 'pzshow': return pzShow();
      case 'pzreset': return pzReset();
      case 'mnext': {
        const d = dayData(view.day); const steps = missionSteps(p, d, dp); const last = steps.length + 1 + (d.challenge ? 1 : 0);
        if ((dp.step || 0) >= last) { if (!dp.completedAt) dp.stage = 'write'; save(); view.stage = 'write'; return go(view); }
        dp.step = (dp.step || 0) + 1; save(); return go(view);
      }
      case 'mback': dp.step = Math.max(0, (dp.step || 0) - 1); save(); return go(view);
      case 'chopen': dp.challenge = { ...(dp.challenge || {}), open: true }; save(); return render();
      case 'finish': {
        dp.response = { text: $('#resp').value, at: new Date().toISOString() };
        if (!dp.completedAt) dp.completedAt = new Date().toISOString(); dp.stage = 'done'; save(); view.stage = 'done'; return go(view);
      }
      case 'redoChess': view.stage = 'chess'; return go(view);
      case 'redoMission': dp.step = 0; view.stage = 'mission'; return go(view);
      case 'pinok': {
        const v = $('#pin').value.trim();
        if (!db.pin || view.setPin) { if (!/^\d{4,8}$/.test(v)) { $('#pinmsg').textContent = 'Use 4 to 8 digits.'; return; } db.pin = v; view.setPin = false; save(); view.ok = true; return render(); }
        if (v === db.pin) { view.ok = true; return render(); }
        $('#pinmsg').textContent = 'That PIN is not right.'; return;
      }
      case 'newpin': view.ok = false; view.setPin = true; db.pin = null; save(); return render();
      case 'copy': { const ta = $('#backup'); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => $('#bkmsg').textContent = 'Copied.', () => $('#bkmsg').textContent = 'Select the text and copy it by hand.'); } catch (er) { $('#bkmsg').textContent = 'Select the text and copy it by hand.'; } return; }
      case 'restore': {
        try { const v = JSON.parse($('#backup').value); if (!v.profiles || !v.order) throw 0; const pin = db.pin; db = v; db.pin = db.pin || pin; save(); $('#bkmsg').textContent = 'Restored.'; return render(); } catch (er) { $('#bkmsg').textContent = 'That code did not work. Paste the whole backup code.'; return; }
      }
    }
  });
  document.addEventListener('input', e => {
    const t = e.target, p = prof();
    if (t.dataset.text) {
      const dp = dayProg(p, view.day);
      if (t.dataset.text === '__challenge') { dp.challenge = { ...(dp.challenge || {}), value: t.value }; }
      else { dp.answers[t.dataset.text] = { ...(dp.answers[t.dataset.text] || {}), value: t.value }; }
      save();
      const wc = document.getElementById('wc-' + t.dataset.text); if (wc) wc.textContent = words(t.value) + ' words';
      const nb = $('[data-act=mnext]'); if (nb) nb.disabled = !t.value.trim() && t.dataset.text !== '__challenge';
    }
    if (t.id === 'resp') {
      const dp = dayProg(p, view.day); dp.response = { text: t.value }; save();
      const r = dayData(view.day).shortResponse || {}, n = words(t.value), min = r.minWords || 0;
      $('#rwc').textContent = `${n} words${min ? ` · aim for at least ${min}` : ''}`;
      $('[data-act=finish]').disabled = n < Math.max(3, Math.min(min, 8));
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.grade) { db.profiles[t.dataset.grade].grades[t.dataset.s] = +t.value; save(); }
    if (t.id === 'unlockAll') { db.unlockAll = t.checked; save(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'nick') $('[data-act=addok]').click();
    if (e.target.id === 'pin') $('[data-act=pinok]').click();
    if (e.target.id && e.target.id.startsWith('num-')) { const b = $(`[data-check="${e.target.id.slice(4)}"]`); if (b) b.click(); }
  });

  function stepById(id) {
    const p = prof(), d = dayData(view.day);
    if (id === '__challenge') return { ...d.challenge, id };
    return missionSteps(p, d).find(s => s.id === id);
  }
  function answerSlot(dp, id) { return id === '__challenge' ? (dp.challenge = dp.challenge || { open: true }) : (dp.answers[id] = dp.answers[id] || {}); }
  function answerChoice(id, k) {
    const s = stepById(id), dp = dayProg(prof(), view.day), a = answerSlot(dp, id);
    a.value = k;
    if (s.answer === null || s.answer === undefined) a.opinion = true;
    else if (k === s.answer) a.correct = true; else a.tries = (a.tries || 0) + 1;
    a.optionText = (s.options || [])[k];
    save(); render();
  }
  function answerNumeric(id) {
    const s = stepById(id), dp = dayProg(prof(), view.day), a = answerSlot(dp, id);
    const raw = $('#num-' + id).value.replace(/[$,\s]/g, ''); const v = parseFloat(raw);
    if (raw === '' || isNaN(v)) return;
    a.value = raw;
    if (Math.abs(v - s.answer) <= (s.tolerance || 0) + 1e-9) a.correct = true; else a.tries = (a.tries || 0) + 1;
    save(); render();
  }

  // ---------- start ----------
  loadContent().then(() => {
    if (db.active && db.profiles[db.active]) view = { name: 'home' };
    render();
  });
}
