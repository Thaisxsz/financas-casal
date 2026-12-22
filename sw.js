const CACHE = 'financas-v20';
const FILES = ['./', './index.html', './styles.css', './config.js', './js/icons.js', './js/core.js', './js/charts.js', './js/ui.js', './js/modals.js', './js/report.js', './js/extras.js', './js/files.js', './js/main.js', './img/icon-64.png', './img/icon-192.png', './img/icon-512.png', './manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
