/* Service Worker · ru-rec-v2
   策略：静态内容全缓存，页面「缓存优先 + 后台更新」——断网秒开，联网时静默换新版。
   改内容：CACHE_VER 加 1 再推。 */
const CACHE = 'ru-rec-v2';
const PREFIX = 'ru-rec-';
const SCOPE = self.registration.scope;
const ASSETS = ['./index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.url.indexOf(SCOPE) !== 0) return;

  if (req.mode === 'navigate') {
    const entry = SCOPE + 'index.html';
    if (req.url !== entry && req.url !== SCOPE) return;
    e.respondWith(
      caches.match('./index.html').then(function (hit) {
        const net = fetch(req).then(function (res) {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
          }
          return res;
        }).catch(function () { return null; });
        return hit || net.then(function (r) {
          return r || new Response('离线且无缓存', { status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return new Response('', { status: 504 }); });
    })
  );
});
