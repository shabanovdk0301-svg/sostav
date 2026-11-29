/* Service worker приложения «Состав».
   Что делает: при первом запуске кладёт файлы приложения в память телефона,
   дальше открывает их без интернета. course.json берётся из сети, если она есть (так приходят обновления курса),
   а без сети — из памяти.
   ВАЖНО: при изменении app.js / app.css / index.html увеличьте номер в VERSION — тогда телефон скачает новую версию. */
const VERSION = 'sostav-0.2.0-3';
const ASSETS = ['./', 'index.html', 'app.css', 'app.js', 'config.js', 'course.json', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

const keyOf = url => { const u = new URL(url); u.search = ''; return u.href; };

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.endsWith('/course.json')) {            // сеть → память
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(req.url, { cache: 'no-store', signal: ctrl.signal }); clearTimeout(t);
        if (res.ok) { cache.put(keyOf(req.url), res.clone()); return res; }
      } catch (err) { /* нет сети */ }
      return (await cache.match(keyOf(req.url))) || Response.error();
    })());
    return;
  }

  e.respondWith((async () => {                              // память → сеть
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
