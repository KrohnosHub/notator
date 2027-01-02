// Notator Service Worker – macht die App installierbar und offline nutzbar.
// Strategie:
//  - App selbst (index.html): Netz zuerst, damit neue Versionen sofort
//    ankommen; ohne Netz die zuletzt geladene Version aus dem Cache.
//  - Bibliotheken von CDNs (abcjs, jsPDF, pdf.js) und Orgelklänge: eigener
//    Cache, der Updates übersteht (Build 539; vorher löschte jeder neue Build
//    sie, und ohne Netz fehlten Orgelansicht, Klang und PDF). Die Adressen
//    enthalten die Version, der Inhalt ändert sich nie: kein Neuladen.
//  - Google-Anmeldung/Drive, GregoBase-Proxy, KI-Schnittstelle: nie cachen.
const CACHE = 'notator-v312';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
const LIBS = 'notator-libs-v1';
// müssen auch ohne vorherigen Besuch der Orgelansicht offline da sein (bei einem Versionswechsel mit anpassen, tests/offline-sw.test.js prüft es)
const LIB_URLS = ['https://cdn.jsdelivr.net/npm/abcjs@6.7.1/dist/abcjs-basic-min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];
const CDN_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'paulrosen.github.io'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
// Nur eigene alte Caches löschen: Schola-Planer und Gesangs-App liegen auf derselben Adresse und haben eigene (Build 528)
// Bibliotheken nachladen; scheitert eine, kommt sie beim nächsten Mal
const libsLaden = () => caches.open(LIBS).then(c => Promise.all(LIB_URLS.map(u => c.match(u).then(hit => hit && hit.type !== 'opaque' ? null
  : fetch(u, { mode: 'cors', credentials: 'omit' }).then(r => r.ok ? c.put(u, r) : null)).catch(() => null))));
// Aus einem alten App-Cache mitnehmen: Bibliotheken, Klänge (auch sf/) und die NOH-Notenbibliothek (alles andere kommt neu)
const umziehen = async k => {
  const alt = await caches.open(k), libs = await caches.open(LIBS), neu = await caches.open(CACHE);
  for (const rq of await alt.keys()) {
    const u = new URL(rq.url), ziel = CDN_HOSTS.includes(u.hostname) ? libs : u.origin === self.location.origin && /\/(noh|sf)\//.test(u.pathname) ? neu : null;
    if (ziel && !(await ziel.match(rq))) { const r = await alt.match(rq); if (r) await ziel.put(rq, r); }
  }
};
// Nur eigene alte Caches löschen: Schola-Planer und Gesangs-App liegen auf derselben Adresse und haben eigene (Build 528)
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^notator-v\d+$/.test(k) && k !== CACHE).map(k => umziehen(k).catch(() => {}).then(() => caches.delete(k))))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') e.waitUntil(libsLaden());   // bei jedem Start: Fehlendes nachholen
    // Netz zuerst, Cache als Rückfall
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' && !/\/noh\//.test(url.pathname) ? caches.match('./index.html') : undefined))));
    // (NOH-Notenbibliothek liegt unter noh/ im selben Bereich: wird mitgecacht,
    //  bekommt offline aber nie die Notator-Seite als Ersatz.)
    return;
  }
  if (CDN_HOSTS.includes(url.hostname)) {
    // «opaque»: Antwort ohne lesbaren Status (Skript-Tag) – könnte eine Fehlerseite sein, deshalb im Hintergrund erneuern
    e.respondWith(caches.open(LIBS).then(c => c.match(req).then(hit => {
      if (hit && hit.type !== 'opaque') return hit;
      const net = fetch(req).then(res => { if (res.ok || (res.type === 'opaque' && !hit)) c.put(req, res.clone()); return res; });
      return hit ? (net.catch(() => {}), hit) : net;
    })));
  }
  // alles andere (Google, GregoBase-Proxy, KI) geht unverändert ans Netz
});
