// Cache simples para abrir o app offline. Os dados ficam no localStorage e no Google Drive.
const CACHE = 'financas-v6';
const FILES = ['./', 'index.html', 'styles.css', 'js/app.js', 'js/core.js', 'js/drive.js', 'js/pluggy.js', 'js/config.js', 'js/demo.js', 'js/calendar.js', 'js/banks.js', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // APIs (Google, Pluggy, Worker) sempre na rede
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
