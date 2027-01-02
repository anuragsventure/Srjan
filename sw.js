/* Srjan cache worker.
   Pictures and fonts: kept on the device after the first visit (cache first, newest 400 entries).
   Pages, scripts and styles: network first, with the last copy kept so the site opens offline.
   Raise VERSION whenever pictures are rebuilt. Older caches are deleted when this version starts. */
var VERSION = 'srjan-v4';
var MEDIA = VERSION + '-media', SHELL = VERSION + '-shell', MAX_MEDIA = 400;
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== MEDIA && k !== SHELL; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function trim(cache) {
  return cache.keys().then(function (keys) { if (keys.length <= MAX_MEDIA) return; return Promise.all(keys.slice(0, keys.length - MAX_MEDIA).map(function (k) { return cache.delete(k); })); });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\/(img\/w|fonts)\//.test(url.pathname)) {
    e.respondWith(caches.open(MEDIA).then(function (cache) {
      return cache.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) { if (res && res.ok) { cache.put(req, res.clone()).then(function () { return trim(cache); }); } return res; });
      });
    }));
    return;
  }
  if (/\.(html|js|css|webmanifest)$/.test(url.pathname) || url.pathname.slice(-1) === '/' || /\/img\/[^/]+\.(png|webp)$/.test(url.pathname)) {
    /* a page is always checked with the server, so a new version of the site shows on the next visit and not ten minutes later */
    e.respondWith((req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(SHELL).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () { return caches.match(req).then(function (hit) { return hit || caches.match(url.pathname.slice(-1) === '/' ? 'index.html' : req); }); }));
  }
});
