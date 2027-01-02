// Ersatzfassung des GregoBase-Proxys (workers/gregobase-proxy/worker.mjs): node tests/gregobase-proxy.test.js [--live]
// Ohne --live mit nachgebildetem GregoBase; mit --live (GitHub-Prüfung «GregoBase live») gegen den echten Dienst.
const path = require('path'), { pathToFileURL } = require('url');
(async () => {
  const w = (await import(pathToFileURL(path.join(__dirname, '..', 'workers', 'gregobase-proxy', 'worker.mjs')).href)).default, LIVE = process.argv.includes('--live');
  let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : ' – ' + String(i).slice(0, 300))); };
  const get = (p, o) => w.fetch(new Request('https://proxy.test' + p, { method: (o && o.method) || 'GET', headers: { Origin: (o && o.origin) || 'https://krohnoshub.github.io' } }));
  const echt = globalThis.fetch, log = [];
  if (!LIVE) globalThis.fetch = async u => { log.push(String(u)); if (log.aus && log.aus.test(u)) throw new Error('weg'); return /incipit/.test(u) ? new Response('<a href="/chant/1">Salve</a>') : /id=404/.test(u) ? new Response('', { status: 404 }) : new Response('name:x;\n%%\n(c4) a(f)'); };
  let r = await get('/_gregobase_incipit?letter=S'), t = await r.text();
  ok('Index: HTML mit Stück-Links', r.status === 200 && /href="[^"]*(\/chant\/|chant\.php\?id=)\d+/.test(t), r.status + ' ' + t);
  if (LIVE) ok('Index S: mindestens 500 Stücke', (t.match(/(\/chant\/|chant\.php\?id=)\d+/g) || []).length >= 500);
  ok('nur für die eigene Seite freigegeben', r.headers.get('access-control-allow-origin') === 'https://krohnoshub.github.io' && !(await get('/_gregobase_incipit?letter=S', { origin: 'https://fremd.example' })).headers.get('access-control-allow-origin'));
  r = await get('/_gregobase_download?id=1143&format=gabc&elem=1'); t = await r.text(); ok('Download: GABC', r.status === 200 && /%%/.test(t) && /\([cf][1-4]\)/.test(t), r.status + ' ' + t);
  for (const p of ['/_gregobase_incipit?letter=../x', '/_gregobase_incipit', '/_gregobase_download?id=1;2', '/_gregobase_download?id=1&format=pdf', '/_gregobase_download?id=1&elem=abc']) ok('abgelehnt: ' + p, (await get(p)).status === 400);
  ok('andere Pfade: 404', (await get('/?url=https://example.com')).status === 404); ok('nur lesend', (await get('/_gregobase_incipit?letter=S', { method: 'POST' })).status === 405);
  if (!LIVE) {
    ok('nur GregoBase wird abgerufen', log.every(u => /^https:\/\/gregobase\.(selapa\.)?net\/(incipit|download)\.php\?/.test(u)), log);
    log.aus = /selapa/; ok('antwortet die erste Adresse nicht, gilt die zweite', (await get('/_gregobase_incipit?letter=A')).status === 200);
    log.aus = /./; ok('beide weg: 502', (await get('/_gregobase_incipit?letter=A')).status === 502); log.aus = null; ok('unbekanntes Stück: 404', (await get('/_gregobase_download?id=404')).status === 404);
    globalThis.fetch = echt;
  }
  console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
