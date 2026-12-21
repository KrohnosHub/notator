// GregoBase live (Build 483): prüft den echten Dienst über den Notator-Proxy – mit Notators eigenem Suchcode aus index.html.
// Läuft täglich in der GitHub Action «GregoBase live»; schlägt sie fehl, hat GregoBase (oder der Proxy) etwas verändert,
// bevor Matthias es in der App merkt. Lokal nur mit Netzzugang zum Proxy (in der Cloud-Umgebung gesperrt).
// Aufruf: node tests/gregobase-live.test.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const PROXY = 'https://notator-gregobase-proxy.matthias-krohn.workers.dev';

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  // Notator unter seiner echten Adresse ausliefern (lokale index.html), damit der Proxy dieselbe Origin sieht wie in der App
  await p.route(/^https?:\/\//, r => {
    const u = r.request().url();
    if (u.startsWith('https://krohnoshub.github.io/notator/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, '..', 'index.html')) });
    if (u.startsWith(PROXY)) return r.continue();
    return r.abort();
  });
  await p.goto('https://krohnoshub.github.io/notator/');
  await p.waitForTimeout(2500);
  const res = await p.evaluate(async PROXY => {
    const out = [];
    const ok = (n, c, info) => out.push([n, !!c, info || '']);
    const suche = async q => { try { return await gregSearchGregoBase(q); } catch (e) { return 'FEHLER ' + e.message; } };
    for (const [q, title] of [['Salve Regina', 'Salve Regina'], ['Alleluja Ostende nobis', 'Alleluia'], ['Kyrie', 'Kyrie'], ['Puer natus est', 'Puer natus']]) {
      const m = await suche(q);
      ok('Suche «' + q + '»', Array.isArray(m) && m.some(x => x.title.startsWith(title)), Array.isArray(m) ? m.length + ' Treffer' : m);
    }
    // Index-Seiten: genug Stück-Links (heute: S ≈ 1750) – fällt die Zahl stark, liest der Parser nur noch einen Teil
    let n = 0;
    try { const t = await (await fetch(PROXY + '/_gregobase_incipit?letter=S')).text();
      n = new DOMParser().parseFromString(t, 'text/html').querySelectorAll('a[href*="chant.php?id="], a[href*="/chant/"]').length; } catch (e) {}
    ok('Index S mit vielen Stück-Links', n > 500, n + ' Links');
    // Download: GABC mit Kopf und Noten (ID 1143 = Salve Regina)
    let g = '';
    try { const r = await fetch(PROXY + '/_gregobase_download?id=1143&format=gabc&elem=1'); g = r.ok ? await r.text() : 'HTTP ' + r.status; } catch (e) { g = String(e); }
    ok('Download GABC', /name\s*:/.test(g) && /%%/.test(g) && /\([a-m]/.test(g), g.slice(0, 120));
    return out;
  }, PROXY);
  let bad = 0;
  res.forEach(([n, g, info]) => { if (!g) bad++; console.log((g ? '  ✓ ' : '  ✗ ') + n + (info ? ' – ' + info : '')); });
  await b.close();
  if (bad) console.log('::error::GregoBase-Anbindung gestört (' + bad + ' Prüfungen) – GregoBase oder Proxy haben sich verändert. Siehe docs/WISSEN.md, Abschnitt GregoBase.');
  console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.');
  process.exit(bad ? 1 : 0);
})();
