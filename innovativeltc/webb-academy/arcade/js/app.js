// Arcade page: the main app's saved players and medals (../js/core.js, ../js/bank.js) around arcade.js and games.js.
(function () {
  const WA = window.WA, app = WA.$('#app'); let view = { name: 'arcade' }, box = null;
  WA.load(); const p = WA.me();
  if (!p || p.little) { location.replace('../'); return; }
  const VIEWS = { arcade: () => Arcade.viewLobby(WA.me()), practice: () => Arcade.viewPractice(WA.me()), play: () => Arcade.viewPlay(), game: () => Games.viewGame(WA.me()) };
  function render() { app.innerHTML = VIEWS[view.name](); WA.renderTop(); (view.name === 'game' ? Games : Arcade).mount(view); }
  const api = {
    esc: WA.esc, save: WA.save, prof: WA.me, view: () => view, render, top: () => '',
    go(v) { Arcade.unmount(); Games.unmount(); view = v; render(); window.scrollTo(0, 0); },
    modal(html) { if (box) box.remove(); box = html ? WA.modal(html) : null; }
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'home') { Arcade.unmount(); location.href = '../'; }
    if (a.dataset.act === 'mute') { WA.db.muted = !WA.db.muted; WA.save(); WA.renderTop(); }
  });
  Arcade.init(api); Games.init(api); render();
})();
