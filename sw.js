/* Service worker: prima la rete, poi la cache, così la demo si apre anche senza connessione
   (le prime accensioni offline vengono salvate come bozze firmate).
   A ogni rilascio va cambiato il numero in CACHE; i file nuovi vanno aggiunti a FILES. */
const CACHE = 'caldaia-v19';
const FILES = [
  './', 'index.html', 'caldaia.html', 'login.html', 'staff.html', 'configuratore.html', 'installatore.html', 'etichette.html', 'guide.html', 'profilo.html', 'altro-marchio.html', 'style.css',
  ...['i18n-en', 'i18n', 'theme', 'util', 'config', 'seed', 'regole', 'dati', 'sessione', 'ui', 'allarmi'].map(f => `js/${f}.js`),
  ...['index', 'login', 'staff', 'profilo', 'guide', 'etichette', 'installatore', 'configuratore', 'caldaia-comune', 'caldaia-cliente', 'caldaia-tecnico', 'caldaia'].map(f => `js/pagine/${f}.js`),
  'vendor/html5-qrcode.min.js', 'vendor/qrcode.js', 'vendor/jspdf.umd.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(nomi => Promise.all(nomi.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // La pagina è la stessa per ogni matricola: in cache va senza ?id=…
  const chiave = url.origin + url.pathname;
  e.respondWith((async () => {
    try {
      const risposta = await fetch(e.request);
      if (risposta.ok) { const copia = risposta.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(chiave, copia))); }
      return risposta;
    } catch (errore) {
      const salvata = await caches.match(chiave);
      if (salvata) return salvata;
      throw errore;
    }
  })());
});
