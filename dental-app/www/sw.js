// Service Worker: lädt die Oberfläche der App auch ohne Verbindung.
// Personenbezogene Daten (/api/...) werden bewusst NICHT zwischengespeichert.
// Bei Änderungen an www/ die Versionsnummer erhöhen, damit Geräte die neuen Dateien laden.
const CACHE = 'dental-app-v3';
const SCHALE = ['./', 'index.html', 'styles.css', 'roentgen.js', 'data.js', 'api.js', 'auth.js', 'features.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(SCHALE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  // Seitenaufruf: Netz zuerst, bei fehlender Verbindung die gespeicherte Oberfläche
  if (req.mode === 'navigate') {
    ev.respondWith(fetch(req).catch(() => caches.match('index.html')));
    return;
  }

  // Dateien der Oberfläche: aus dem Speicher, sonst aus dem Netz (und dann speichern)
  ev.respondWith(caches.match(req).then((treffer) => treffer || fetch(req).then((antwort) => {
    if (antwort.ok) {
      const kopie = antwort.clone();
      caches.open(CACHE).then((c) => c.put(req, kopie));
    }
    return antwort;
  })));
});
