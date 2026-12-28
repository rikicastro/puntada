// Guarda la web en el dispositivo para abrirla sin conexión. Los datos no pasan por aquí: viven en IndexedDB.
const CACHE = 'puntada-__VERSION__',
  ARCHIVOS = __ARCHIVOS__;
self.addEventListener('install', e =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll(['./', ...ARCHIVOS]))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(l =>
        Promise.all(l.filter(k => k.startsWith('puntada-') && k !== CACHE && k !== 'puntada-recorte').map(k => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname))
    return;
  // la página: primero la red, para recibir versiones nuevas; si no hay, la guardada
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreVary: true })));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then(
      r =>
        r ??
        fetch(e.request).then(n => {
          if (n.ok && /\/recorte\/|\/ort[.-]/.test(u.pathname)) {
            const k = n.clone();
            e.waitUntil(caches.open('puntada-recorte').then(c => c.put(e.request, k)));
          }
          return n;
        }),
    ),
  );
});
