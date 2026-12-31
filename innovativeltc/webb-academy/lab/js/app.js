// Boom Lab page: the main app's saved players and medals (../js/core.js) around the ten shows in lab.js.
(function () {
  const WA = window.WA, app = WA.$('#app'); let view = { name: 'labs' }, box = null;
  WA.load(); const p = WA.me();
  if (!p || p.little) { location.replace('../'); return; }
  const api = {
    esc: WA.esc, save: WA.save, prof: WA.me, view: () => view, top: () => '',
    go(v) { Lab.unmount(); view = v; app.innerHTML = v.name === 'lab' ? Lab.viewLab(WA.me()) : Lab.viewAll(WA.me()); WA.renderTop(); window.scrollTo(0, 0); Lab.mount(v); },
    modal(html) { if (box) box.remove(); box = html ? WA.modal(html) : null; }
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'home') location.href = '../';
    if (a.dataset.act === 'mute') { WA.db.muted = !WA.db.muted; if (WA.db.muted) Lab.hush(); WA.save(); WA.renderTop(); }
  });
  Lab.init(api, WA.getJSON).then(() => api.go(view)).catch(() => { app.innerHTML = '<p>Boom Lab did not load. Check the internet and try again.</p><p><a href="../">Quest board</a></p>'; });
})();
