// Red primero: siempre se usa la última versión publicada; la copia guardada solo sirve sin conexión.
// Solo toca archivos propios de la app. Las llamadas a Supabase (sesión y datos) nunca se guardan.
const CACHE = 'partidos-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Sin parámetros: la vuelta de Google trae un código que no debe quedar guardado.
  const clave = e.request.mode === 'navigate' ? '/' : url.pathname;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && !r.redirected) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(clave, copia))); }
    return r;
  }).catch(async () => (await caches.match(clave)) || Response.error()));
});
