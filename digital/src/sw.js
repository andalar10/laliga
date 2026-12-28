/* Service worker: la app funciona sin red (salvo la partida online). Red primero para recibir actualizaciones. */
const V = 'lj-v31';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k.startsWith('lj-')).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin || /\/audio\//.test(r.url)) return; // el audio va directo al navegador (rangos parciales)
  e.respondWith(fetch(r).then((resp) => { const cp = resp.clone(); caches.open(V).then((c) => c.put(r, cp)); return resp; }).catch(() => caches.match(r).then((m) => m || caches.match('index.html'))));
});
