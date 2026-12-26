// Nur für den Notenleser (Bereich klassisch-test/): ergänzt die Kopfzeilen, die mehrere Rechenkerne erlauben. Als eigene Seite wirken COOP/COEP;
// eingebettet in Notator nur «Document-Isolation-Policy» (Chrome am PC ab 137, Android ab 146) – sie gilt je Rahmen und lässt Notators Google-Anmeldung unberührt.
// GitHub Pages kann sie nicht selbst senden. Speichert nichts und berührt Notator nicht.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (new URL(r.url).origin !== self.location.origin || (r.cache === 'only-if-cached' && r.mode !== 'same-origin')) return;
  e.respondWith(fetch(r).then(a => {
    if (a.status === 0) return a;
    const h = new Headers(a.headers);
    h.set('Cross-Origin-Opener-Policy', 'same-origin');
    h.set('Cross-Origin-Embedder-Policy', 'credentialless');
    h.set('Cross-Origin-Resource-Policy', 'same-origin');
    h.set('Document-Isolation-Policy', 'isolate-and-credentialless');
    return new Response(a.body, { status: a.status, statusText: a.statusText, headers: h });
  }));
});
