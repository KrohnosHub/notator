# GregoBase-Proxy

GregoBase erlaubt keine Abrufe aus fremden Webseiten. Notator sucht und lädt deshalb über den Cloudflare Worker
`notator-gregobase-proxy.matthias-krohn.workers.dev`. Der Code dieses laufenden Workers liegt nur bei Cloudflare.

`workers/gregobase-proxy/worker.mjs` ist eine **neu geschriebene Ersatzfassung** mit derselben Schnittstelle. Sie ist nicht in Betrieb.
Die GitHub-Prüfung «GregoBase live» testet täglich beide: den laufenden Worker und die Ersatzfassung gegen das echte GregoBase.

## Wenn der laufende Worker ausfällt

1. Cloudflare-Dashboard → Workers & Pages → `notator-gregobase-proxy` (fehlt er: «Create Worker» mit genau diesem Namen).
2. «Edit code», den Inhalt von `worker.mjs` einsetzen, «Deploy». Keine Datenbank, keine Schlüssel nötig.
3. Die Adresse bleibt gleich, Notator braucht keine Änderung.

## Empfehlung

Den laufenden Code einmal aus dem Dashboard kopieren und hier ablegen, dann ist auch das Original gesichert.
