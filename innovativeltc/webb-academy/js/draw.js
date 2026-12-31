// Draw It: step-by-step drawing on a touchscreen, then coloring. Lines and colors live on
// separate canvases, so coloring never covers the outline. Finished pictures go to the gallery.
(function () {
  const WA = window.WA, $ = WA.$, esc = WA.esc;
  const COLORS = ['#e5484d', '#ff8a00', '#ffd60a', '#1fa463', '#3a86ff', '#8338ec', '#ff5d8f', '#8b5a2b', '#9ca3af', '#111827', '#ffffff', '#7dd3fc'];
  const SIZE = 800;

  function drawStop(day) {
    const D = WA.dayData(day), L = D.draw, p = WA.me();
    let step = 0, mode = 'lines', color = COLORS[4], brush = 22, tool = 'brush';
    const strokes = { lines: [], color: [] };
    let cur = null, hue = 0;
    WA.say(`d${day}.draw`, () => WA.later(() => WA.say(`d${day}.step1`), 250));

    app().innerHTML = `<div class="stage"><div class="head"><button class="btn small" data-act="home">✕</button><h2>🎨 ${esc(L.title)}</h2></div>
      <div class="card" style="padding:12px"><div class="row"><button class="speak mini" id="hear">🔊</button><b id="say" style="flex:1;font-size:20px"></b><span class="muted" id="stepn"></span></div></div>
      <div class="drawbox" id="box"><canvas id="cc" width="${SIZE}" height="${SIZE}"></canvas><canvas id="lc" width="${SIZE}" height="${SIZE}"></canvas>
        <svg viewBox="0 0 400 400" id="guide"></svg></div>
      <div id="tools"></div></div>`;
    const box = $('#box'), lc = $('#lc'), cc = $('#cc'), lx = lc.getContext('2d'), cx = cc.getContext('2d');
    cc.style.pointerEvents = 'none';

    function guide(show) {
      if (!$('#guide')) return;
      if (mode !== 'lines') { $('#guide').innerHTML = ''; return; }
      const prev = L.steps.slice(0, step).flatMap(x => x.paths).map(d => `<path class="guide prev" d="${d}"/>`).join('');
      $('#guide').innerHTML = prev + L.steps[step].paths.map(d => `<path class="guide ${show ? 'show' : ''}" d="${d}"/>`).join('');
    }
    function tools() {
      if (mode === 'lines') {
        $('#say').textContent = L.steps[step].say; $('#stepn').textContent = `Step ${step + 1} of ${L.steps.length}`;
        $('#tools').innerHTML = `<div class="row" style="justify-content:center;margin-top:12px">
          <button class="btn small" id="undo">↩ Undo</button><button class="btn small" id="showme">👀 Show me</button>
          <button class="btn go" id="nextstep">${step === L.steps.length - 1 ? 'Done drawing ➜' : 'Next step ➜'}</button></div>`;
        $('#showme').onclick = () => { guide(true); WA.later(() => guide(false), 2600); };
        $('#nextstep').onclick = () => {
          if (step < L.steps.length - 1) { step++; guide(false); tools(); WA.say(`d${day}.step${step + 1}`); WA.ding(); }
          else { mode = 'color'; guide(false); tools(); WA.say('color_time'); WA.tada(); }
        };
      } else {
        $('#say').textContent = 'Color it in! Your lines stay on top.'; $('#stepn').textContent = '';
        const extra = [];
        if (p.owned.bonus.includes('rainbow')) extra.push(['rainbow', '🌈']);
        if (p.owned.bonus.includes('sparkle')) extra.push(['sparkle', '✨']);
        $('#tools').innerHTML = `<div class="palette">${COLORS.map(c => `<button class="sw ${tool === 'brush' && color === c ? 'sel' : ''}" data-c="${c}" style="background:${c}" aria-label="color"></button>`).join('')}
            ${extra.map(([t, e]) => `<button class="sw ${tool === t ? 'sel' : ''}" data-t="${t}" style="background:#fff;font-size:24px">${e}</button>`).join('')}
            <button class="sw ${tool === 'eraser' ? 'sel' : ''}" data-t="eraser" style="background:#fff;font-size:22px" aria-label="eraser">🧽</button></div>
          <div class="row" style="justify-content:center">${[10, 22, 44].map(s => `<button class="btn small ${brush === s ? 'go' : ''}" data-s="${s}">${s === 10 ? 'Thin' : s === 22 ? 'Medium' : 'Fat'}</button>`).join('')}
            <button class="btn small" id="undo">↩ Undo</button><button class="btn good" id="finish">Finish ✓</button></div>`;
        $('#tools').onclick = e => {
          const c = e.target.closest('[data-c]'), t = e.target.closest('[data-t]'), s = e.target.closest('[data-s]');
          if (c) { color = c.dataset.c; tool = 'brush'; tools(); } else if (t) { tool = t.dataset.t; tools(); } else if (s) { brush = +s.dataset.s; tools(); }
        };
        $('#finish').onclick = finish;
      }
      $('#undo').onclick = () => { const arr = strokes[mode === 'lines' ? 'lines' : 'color']; arr.pop(); redraw(); };
      $('#hear').onclick = () => mode === 'lines' ? WA.say(`d${day}.step${step + 1}`) : WA.say('color_time');
    }
    function paint(ctx, s) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (s.tool === 'eraser') ctx.globalCompositeOperation = 'destination-out';
      if (s.tool === 'sparkle') {
        s.pts.forEach((q, k) => { if (k % 3) return; ctx.fillStyle = `hsl(${(k * 37) % 360} 90% 60%)`; ctx.beginPath(); ctx.arc(q[0] + Math.sin(k) * s.w, q[1] + Math.cos(k * 1.7) * s.w, s.w / 3 + (k % 4), 0, 7); ctx.fill(); });
        ctx.restore(); return;
      }
      ctx.lineWidth = s.w;
      for (let k = 1; k < s.pts.length; k++) {
        ctx.strokeStyle = s.tool === 'rainbow' ? `hsl(${(s.h + k * 4) % 360} 90% 55%)` : s.c;
        ctx.beginPath(); ctx.moveTo(...s.pts[k - 1]); ctx.lineTo(...s.pts[k]); ctx.stroke();
      }
      if (s.pts.length === 1) { ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.pts[0][0], s.pts[0][1], s.w / 2, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    function redraw() {
      lx.clearRect(0, 0, SIZE, SIZE); cx.clearRect(0, 0, SIZE, SIZE);
      strokes.lines.forEach(s => paint(lx, s)); strokes.color.forEach(s => paint(cx, s));
    }
    const pos = e => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * SIZE, (e.clientY - r.top) / r.height * SIZE]; };
    lc.addEventListener('pointerdown', e => {
      e.preventDefault(); lc.setPointerCapture(e.pointerId);
      cur = mode === 'lines' ? { tool: 'pen', c: '#111827', w: 9, pts: [pos(e)] } : { tool, c: color, w: brush, h: (hue += 60), pts: [pos(e)] };
      (mode === 'lines' ? strokes.lines : strokes.color).push(cur); redraw();
    });
    lc.addEventListener('pointermove', e => {
      if (!cur) return; const q = pos(e), l = cur.pts[cur.pts.length - 1];
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 2) return;
      cur.pts.push(q); paint(mode === 'lines' ? lx : cx, { ...cur, pts: cur.pts.slice(-2) });
    });
    const up = () => { cur = null; };
    lc.addEventListener('pointerup', up); lc.addEventListener('pointercancel', up);

    function finish() {
      const out = document.createElement('canvas'); out.width = out.height = 480; const o = out.getContext('2d');
      o.fillStyle = '#fff'; o.fillRect(0, 0, 480, 480); o.drawImage(cc, 0, 0, 480, 480); o.drawImage(lc, 0, 0, 480, 480);
      const img = out.toDataURL('image/jpeg', 0.7);
      p.gallery = p.gallery || []; p.gallery.unshift({ day, title: L.title, img, at: new Date().toISOString() });
      if (p.gallery.length > 12) p.gallery.length = 12;
      const used = strokes.lines.length > 0;
      const r = WA.finishStop(day, 'draw', used ? 3 : 1);
      WA.medalScreen(r, () => WA.go('home'));
    }
    guide(false); tools();
  }
  const app = () => $('#app');
  WA.stops = WA.stops || {}; WA.stops.draw = drawStop;
})();
