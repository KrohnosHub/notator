// GregoBase-Suche ohne Netz (Build 483): Index-Seite im aktuellen Format (gregobase.net, Links /chant/<id>) nachgebildet.
// Prüft: Treffer, Bereinigung («SR 518 …», «1. …»), Nummer = GregoBase-ID auch bei «erneut suchen», klare Meldung,
// wenn GregoBase die Seite umbaut (keine Stück-Links). Den echten Dienst prüft tests/gregobase-live.test.js.
// Aufruf: node tests/gregobase-suche.test.js (nur Playwright nötig)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const PROXY = 'https://notator-gregobase-proxy.matthias-krohn.workers.dev';
const page = L => '<!DOCTYPE html><html><body><ul>' + ({
  S: '<li><a href="/chant/1143">Salve Regina</a> <span class="version">(Solesmes)</span></li><li><a href="/chant/7615">Salve Coleta potens!</a> <span class="version">(Solesmes)</span></li>',
  A: '<li><a href="/chant/2000">Alleluia Ostende nobis</a> <span class="version">(Solesmes)</span></li>',
  T: '<li><a href="/chant/518">Tecum principium</a> <span class="version">(Solesmes)</span></li>'
}[L] || '') + '</ul></body></html>';

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  let umgebaut = false; const downloads = [];
  await p.route(/^https?:\/\//, r => {
    const u = r.request().url();
    if (u.startsWith('https://krohnoshub.github.io/notator/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, '..', 'index.html')) });
    let m = /_gregobase_incipit\?letter=([A-Z])/.exec(u);
    if (u.startsWith(PROXY) && m) return r.fulfill({ contentType: 'text/html', body: umgebaut ? '<html><body><a href="/neu/1143">Salve Regina</a></body></html>' : page(m[1]) });
    m = /_gregobase_download\?id=(\d+)/.exec(u);
    if (u.startsWith(PROXY) && m) { downloads.push(m[1]); return r.fulfill({ contentType: 'text/plain', body: 'name: Test ' + m[1] + ';\n%%\n(c4) A(f)men.(f) (::)' }); }
    return r.abort();
  });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://krohnoshub.github.io/notator/');
  await p.waitForTimeout(2500);
  await p.evaluate(() => { try { closeModal(); } catch (e) {} });
  const out = [];
  const ok = (n, c, info) => out.push([n, !!c, info || '']);
  const suche = q => p.evaluate(q => gregSearchGregoBase(q).then(m => m.map(x => x.id).join(','), e => 'FEHLER ' + e.message), q);
  ok('Salve Regina gefunden', (await suche('Salve Regina')).split(',')[0] === '1143', await suche('Salve Regina'));
  ok('Buchnummer vorne ignoriert («SR 518 Salve Regina»)', (await suche('SR 518 Salve Regina')).startsWith('1143'));
  ok('Nummerierung vorne ignoriert («1. Salve Regina»)', (await suche('1. Salve Regina')).startsWith('1143'));
  ok('Alleluja = Alleluia', (await suche('Alleluja Ostende')).includes('2000'));
  ok('Nur Nummer: klare Meldung statt «keine Ergebnisse»', /Kein Titel/.test(await suche('518')), await suche('518'));
  ok('ID aus neuem Link-Format', await p.evaluate(() => gregGbParseId('https://gregobase.net/chant/518') === '518' && gregGbParseId('#518') === '518' && gregGbParseId('gregobase.selapa.net/chant.php?id=518') === '518' && gregGbParseId('Salve') === null));
  // Annotation aus dem Modus nur, wenn das Stück sie nicht selbst mitbringt (Build 530, Meldung Matthias, Unus militum: «Comm. / 7. / 7»)
  const ann = h => p.evaluate(h => { gregImportGABCString(gregMapGregoBaseHeaderFields('name: Test;\n' + h + '\n%%\n(c4) A(f)men.(f) (::)'), {}); return document.getElementById('greg-annotation').value.replace(/\n/g, '|'); }, h);
  for (const [h, want] of [
    ['mode: 7;\nannotation: Comm.;\nannotation: 7.;', 'Comm.|7.'], ['annotation: Comm.;\nannotation: 7;\nmode: 7;', 'Comm.|7'], ['mode: 7;\r\nannotation: Comm.;\r\nannotation: 7.;\r', 'Comm.|7.'],
    ['mode: 7;\nannotation: Intr. VII;', 'Intr. VII'], ['mode: 6;\nannotation: Intr. 6to. ;', 'Intr. 6to.'], ['mode: 1;\nannotation: Ant. 1 f;', 'Ant. 1 f'], ['mode: 7;\nannotation: 7c2;', '7c2'],
    ['mode: 7;', '7'], ['mode: 7;\nannotation: Comm.;', 'Comm.|7'], ['mode: 7;\nannotation: ;', '7'], ['mode: 5;\nannotation: In festo;', 'In festo|5'], ['annotation: Comm.;\nannotation: 7.;', 'Comm.|7.'], ['mode: ;', ''],
  ]) { const r = await ann(h); ok('Annotation: ' + h.replace(/\r/g, '').replace(/\n/g, ' ') + ' → ' + want, r === want, r); }
  // Ablauf: Suche ohne Treffer → im Feld «518» eintragen → «Mit diesem Titel erneut suchen» lädt GregoBase-ID 518
  p.evaluate(() => { gregImportSongFromGregoBase('Xylophon'); });
  await p.waitForTimeout(500);
  const titel1 = await p.evaluate(() => document.getElementById('modal-title') ? document.getElementById('modal-title').textContent : document.querySelector('.modal h3, #modal h3')?.textContent || '');
  await p.fill('#gb-retry-q', '518');
  await p.click('text=Mit diesem Titel erneut suchen');
  await p.waitForTimeout(800);
  ok('«erneut suchen» mit Nummer lädt GregoBase-ID', downloads.includes('518'), 'Downloads: ' + downloads.join(',') + ' / Dialog: ' + titel1);
  await p.evaluate(() => { try { closeModal(); } catch (e) {} });
  // GregoBase baut um: deutliche Meldung statt leerer Trefferliste
  umgebaut = true;
  ok('Umbau von GregoBase wird gemeldet', /verändert/.test(await suche('Salve Regina')), await suche('Salve Regina'));
  ok('keine Seitenfehler', !errs.length, errs.join(' | '));
  let bad = 0;
  out.forEach(([n, g, info]) => { if (!g) bad++; console.log((g ? '  ✓ ' : '  ✗ ') + n + (g || !info ? '' : ' – ' + info)); });
  await b.close();
  console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.');
  process.exit(bad ? 1 : 0);
})();
