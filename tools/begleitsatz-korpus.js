// Begleitsatz über einen ganzen Korpus prüfen (Build 455): harmonisiert jede GABC-Datei eines Ordners mit den
// Funktionen aus index.html und zählt Fehler (Invarianten) und Befunde (Regelverstösse) aus tests/begleitsatz.test.js.
//
//   node tools/begleitsatz-korpus.js DIR [--step K] [--limit N] [--out ergebnis.json] [--beispiele REGEL]
//   --step K: nur jede K-te Datei (feste Stichprobe für Vorher/Nachher-Vergleiche)
//
// DIR: <id>.gabc, z. B. GregoBase (siehe tools/gregobase-volltest.js). Ausgabe: Verstösse je Regel, je 100 Akkorde.
const fs = require('fs'), path = require('path');
const { loadHarmonizer, analyse } = require('../tests/begleitsatz.test.js');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const DIR = process.argv[2];
if (!DIR || !fs.existsSync(DIR)) { console.log('Aufruf: node tools/begleitsatz-korpus.js DIR [--limit N] [--out datei]'); process.exit(2); }
const LIMIT = +arg('--limit', 0), OUT = arg('--out', null), BSP = arg('--beispiele', null);
let files = fs.readdirSync(DIR).filter(f => /\.gabc$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
const STEP = +arg('--step', 1); if (STEP > 1) files = files.filter((_, k) => k % STEP === 0);
if (LIMIT) files = files.slice(0, LIMIT);
const env = loadHarmonizer();
const err = {}, fnd = {}, bsp = [];
let stuecke = 0, akkorde = 0, absturz = 0, uebersprungen = 0;
const t0 = Date.now();
for (const f of files) {
  let gabc = fs.readFileSync(path.join(DIR, f), 'utf8');
  if (!/\([a-mA-M]/.test(gabc)) { uebersprungen++; continue; }
  // F-Schlüssel, mehrere Stücke usw. so übernehmen, wie Notator sie exportieren würde: nur der Notenteil
  const i = gabc.indexOf('%%'); if (i >= 0) gabc = gabc.slice(i + 2);
  // wie Notators Export: Neumenschrift nach «|», [alt:…] und TeX <v>…</v> fallen weg (Orgelfassung bekommt den Export)
  gabc = gabc.replace(/<v>[\s\S]*?<\/v>/g, '').replace(/\(([^)]*)\)/g, (m, g) => '(' + g.split('|')[0].replace(/\[alt:[^\]]*\]/gi, '') + ')');
  let r;
  try { r = analyse(env, { gabc, opts: {} }); }
  catch (e) { absturz++; continue; }
  stuecke++;
  akkorde += (r.info && r.info.abschnitte) || 0;
  for (const e of r.errors) { err[e.rule] = (err[e.rule] || 0) + 1; if (BSP && e.rule === BSP && bsp.length < 15) bsp.push(f + ' #' + e.seg + ' ' + e.msg); }
  for (const e of r.findings) { fnd[e.rule] = (fnd[e.rule] || 0) + 1; if (BSP && e.rule === BSP && bsp.length < 15) bsp.push(f + ' #' + e.seg + ' ' + e.msg); }
}
const zeile = (o, titel) => {
  console.log('\n' + titel);
  Object.entries(o).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log('  ' + k.padEnd(34) + String(v).padStart(7) + (akkorde ? ('   ' + (100 * v / akkorde).toFixed(2) + ' je 100 Akkorde') : '')));
};
console.log(stuecke + ' Stücke, ' + akkorde + ' Akkorde, ' + absturz + ' Abstürze, ' + uebersprungen + ' ohne Noten, ' + Math.round((Date.now() - t0) / 1000) + ' s (Build ' + env.build + ')');
zeile(err, 'FEHLER (Invarianten)');
zeile(fnd, 'BEFUNDE (Regelverstösse)');
if (bsp.length) console.log('\nBeispiele ' + BSP + ':\n  ' + bsp.join('\n  '));
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ build: env.build, stuecke, akkorde, absturz, err, fnd }));
