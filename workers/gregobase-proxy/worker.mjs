// GregoBase-Proxy für Notator (Cloudflare Worker) – ERSATZFASSUNG, Build 540.
// Der laufende Worker «notator-gregobase-proxy» wurde früher direkt bei Cloudflare angelegt; sein Code lag nie im Repo. Diese Datei ist nach der
// Schnittstelle neu geschrieben, die Notator benutzt, und ersetzt ihn, falls er verloren geht. Einrichten: docs/gregobase-proxy.md.
//   GET /_gregobase_incipit?letter=S                      → Indexseite (HTML) zu einem Buchstaben
//   GET /_gregobase_download?id=1143&format=gabc&elem=1   → GABC eines Stücks
// Nur diese zwei Abrufe, nur lesend, nur für die eigenen Seiten: kein offener Proxy.
const QUELLEN = ['https://gregobase.selapa.net', 'https://gregobase.net'];   // die zweite gilt, wenn die erste nicht antwortet
const ERLAUBT = [/^https:\/\/krohnoshub\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

function ziel(u) {
  const q = u.searchParams;
  if (u.pathname === '/_gregobase_incipit') { const l = q.get('letter') || ''; return /^[A-Z]$/.test(l) ? { pfad: '/incipit.php?letter=' + l, typ: 'text/html; charset=utf-8', alter: 3600 } : null; }
  if (u.pathname === '/_gregobase_download') {
    const id = q.get('id') || '', elem = q.get('elem') || '1';
    return /^\d{1,7}$/.test(id) && /^\d{1,2}$/.test(elem) && (q.get('format') || 'gabc') === 'gabc' ? { pfad: '/download.php?id=' + id + '&format=gabc&elem=' + elem, typ: 'text/plain; charset=utf-8', alter: 300 } : null;
  }
  return undefined;
}
async function holen(pfad) {
  let letzter = null;
  for (const basis of QUELLEN) {
    try {
      const r = await fetch(basis + pfad, { headers: { 'User-Agent': 'Notator (https://krohnoshub.github.io/notator/)' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
      if (r.ok) return r; letzter = r.status;
    } catch (e) { letzter = letzter || 502; }
  }
  const e = new Error('GregoBase antwortet nicht'); e.status = letzter === 404 ? 404 : 502; throw e;
}
export default {
  async fetch(rq) {
    const origin = rq.headers.get('Origin') || '', h = { 'Vary': 'Origin', 'X-Content-Type-Options': 'nosniff' };
    if (ERLAUBT.some(x => x.test(origin))) h['Access-Control-Allow-Origin'] = origin;
    const text = (t, status) => new Response(t, { status, headers: { ...h, 'Content-Type': 'text/plain; charset=utf-8' } });
    if (rq.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, 'Access-Control-Allow-Methods': 'GET' } });
    if (rq.method !== 'GET') return text('Nur GET', 405);
    const z = ziel(new URL(rq.url));
    if (z === undefined) return text('Nicht gefunden', 404);
    if (!z) return text('Ungültige Angabe', 400);
    try { const r = await holen(z.pfad); return new Response(await r.text(), { headers: { ...h, 'Content-Type': z.typ, 'Cache-Control': 'public, max-age=' + z.alter, 'Content-Security-Policy': 'sandbox' } }); }
    catch (e) { return text(e.message, e.status || 502); }
  }
};
