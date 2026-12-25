// Red primero: siempre se usa la última versión publicada; la copia guardada solo sirve sin conexión.
// Solo toca archivos propios de la app. Las llamadas a Supabase (sesión y datos) nunca se guardan.
// Todo lo necesario se guarda al instalar, para que abra sin conexión desde la segunda vez.
const CACHE = 'partidos-v3';
const FICHEROS = ['/', '/css/estilos.css', '/css/fuentes/barlow-latin-500-normal.woff2', '/css/fuentes/barlow-latin-700-normal.woff2',
  '/css/fuentes/big-shoulders-display-latin-900-normal.woff2', '/js/vendor/supabase.js', '/js/config.js', '/js/app.js', '/js/api.js', '/js/liga.js',
  '/js/ui.js', '/js/pendientes.js', '/js/copia.js', '/js/instalar.js', '/js/flechas.js', '/manifest.webmanifest', '/iconos/app-48.png', '/iconos/app-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHEROS))); });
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
