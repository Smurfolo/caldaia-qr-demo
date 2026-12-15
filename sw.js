/* Service worker: rete prima, cache come riserva, così la demo si apre anche senza rete
   (le prime accensioni offline vengono salvate come bozze firmate). */
const CACHE = 'caldaia-v18';
const FILES = ['index.html', 'caldaia.html', 'login.html', 'staff.html', 'configuratore.html', 'installatore.html', 'etichette.html', 'guide.html', 'profilo.html',
  'style.css', 'app.js', 'caldaia.js', 'alarmi.js', 'i18n.js', 'theme.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
