/* Webb Academy service worker: lets it install as an app and still open when
   the internet drops. Voice clips (about 26 MB) are not saved, so reading aloud
   needs a connection. Progress lives in localStorage and is never touched here.
   Bump CACHE and update SHELL when a file is added or removed. */
const CACHE = 'webb-academy-v2';
const SHELL = [
  './',
  'arcade/css/arcade.css',
  'arcade/css/games.css',
  'arcade/games/body.html',
  'arcade/games/space.html',
  'arcade/games/town.html',
  'arcade/img/body.jpg',
  'arcade/img/space.jpg',
  'arcade/img/town.jpg',
  'arcade/index.html',
  'arcade/js/app.js',
  'arcade/js/arcade.js',
  'arcade/js/games.js',
  'audio/emma/d1.story.json',
  'audio/emma/d2.story.json',
  'audio/emma/d3.story.json',
  'audio/emma/d4.story.json',
  'audio/emma/d5.story.json',
  'data/chess.json',
  'data/days.json',
  'data/shop.json',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'index.html',
  'js/app.js',
  'js/bank.js',
  'js/board.js',
  'js/chess.min.js',
  'js/core.js',
  'js/draw.js',
  'js/stops.js',
  'js/sync.js',
  'lab/data/labs.json',
  'lab/index.html',
  'lab/js/app.js',
  'lab/js/lab.js',
  'little/data/content.json',
  'little/data/lines.json',
  'little/data/slow.json',
  'little/index.html',
  'little/js/app.js',
  'little/js/art.js',
  'little/js/core.js',
  'little/js/games.js',
  'manifest.webmanifest',
];
/* GitHub Pages lets browsers reuse a file for ten minutes. Always ask, so a
   new version shows on the next open. */
const FRESH = { cache: 'no-cache' };

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith('webb-academy-')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.mp3')) return;
  const saved = () => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }));
  // Network first. An error page (say the site is down) is never used over the saved copy.
  e.respondWith(fetch(req, FRESH).then(res => {
    if (!res.ok) return saved().then(hit => hit || res);
    const copy = res.clone();
    const key = url.origin + url.pathname;
    e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}));
    return res;
  }).catch(() => saved().then(hit => hit || Response.error())));
});
