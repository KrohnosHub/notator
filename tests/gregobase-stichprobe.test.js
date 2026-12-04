// Feste GregoBase-Stichprobe (Build 456): rund 320 Stücke durch tools/gregobase-volltest.js schicken und mit den erwarteten
// Befunden vergleichen. Ausgewählt sind vor allem Stücke, an denen in den Volltests (Builds 453–455) Fehler gefunden und behoben
// wurden – so fallen Rückwirkungen bei jedem Push auf, nicht erst im vollen Lauf (20 522 Stücke, ~30 min).
//
//   node tests/gregobase-stichprobe.test.js [--dir DIR] [--update]
//
// Die GABC-Dateien liegen nicht im Repo (Rechte der Transkriptionen ungeklärt): sie werden einmal von GregoBase geladen
// (download.php?id=N&format=gabc&elem=1) und in DIR zwischengespeichert (Standard .cache/gregobase, gitignored; in der
// GitHub-Prüfung per actions/cache). Ins Repo kommen nur die IDs und die erwarteten Befunde (tests/gregobase-stichprobe.json).
// Fehlschlag: ein Stück hat einen Befund, der nicht erwartet ist. Verschwundene Befunde werden gemeldet (dann --update).
const fs = require('fs'), path = require('path'), https = require('https');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const DIR = path.resolve(arg('--dir', path.join(ROOT, '.cache', 'gregobase')));
const SOLL = path.join(__dirname, 'gregobase-stichprobe.json');
const soll = JSON.parse(fs.readFileSync(SOLL, 'utf8'));

function lade(id) {
  return new Promise((res, rej) => {
    https.get('https://gregobase.selapa.net/download.php?id=' + id + '&format=gabc&elem=1', r => {
      if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode)); }
      const b = []; r.on('data', d => b.push(d)); r.on('end', () => res(Buffer.concat(b)));
    }).on('error', rej);
  });
}

(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const fehlt = soll.ids.filter(id => !fs.existsSync(path.join(DIR, id + '.gabc')));
  if (fehlt.length) console.log('Lade ' + fehlt.length + ' Dateien von GregoBase …');
  for (let i = 0; i < fehlt.length; i += 3) {   // höchstens drei gleichzeitig
    await Promise.all(fehlt.slice(i, i + 3).map(async id => {
      for (let k = 0; ; k++) {
        try { const d = await lade(id); if (!/%%/.test(d.toString('utf8'))) throw new Error('keine GABC-Datei'); fs.writeFileSync(path.join(DIR, id + '.gabc'), d); return; }
        catch (e) { if (k >= 2) { console.log('  #' + id + ': ' + e.message + ' – übersprungen'); return; } await new Promise(r => setTimeout(r, 2000)); }
      }
    }));
  }
  const da = soll.ids.filter(id => fs.existsSync(path.join(DIR, id + '.gabc')));
  if (da.length < soll.ids.length * 0.9) { console.log('Zu wenige Dateien (' + da.length + ' von ' + soll.ids.length + ') – GregoBase nicht erreichbar?'); process.exit(1); }

  const out = path.join(DIR, 'ergebnis.json');
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'gregobase-volltest.js'), DIR, '--ids', da.join(','), '--workers', '3', '--out', out],
    { stdio: ['ignore', 'ignore', 'inherit'] });
  const ist = JSON.parse(fs.readFileSync(out, 'utf8'));
  const kat = r => [...new Set((r ? r.fehler : []).map(f => f[0]))].sort();

  if (process.argv.includes('--update')) {
    const befunde = {};
    for (const id of da) { const k = kat(ist[id]); if (k.length) befunde[id] = k; }
    fs.writeFileSync(SOLL, JSON.stringify({ ids: soll.ids, befunde }, null, 0).replace(/\],"/g, '],\n"') + '\n');
    console.log('Erwartete Befunde neu geschrieben: ' + Object.keys(befunde).length + ' von ' + da.length + ' Stücken.');
    return;
  }
  let neu = 0, weg = 0;
  for (const id of da) {
    const s = soll.befunde[id] || [], k = kat(ist[id]);
    const plus = k.filter(c => !s.includes(c)), minus = s.filter(c => !k.includes(c));
    if (plus.length) { neu++; console.log('NEU     #' + id + ' ' + plus.join(', ') + ': ' + JSON.stringify(ist[id].fehler.filter(f => plus.includes(f[0]))).slice(0, 300)); }
    if (minus.length) { weg++; console.log('weg     #' + id + ' ' + minus.join(', ') + ' (besser? dann --update)'); }
  }
  console.log('\n' + da.length + ' Stücke geprüft' + (fehlt.length ? '' : '') + ': ' + neu + ' mit neuen Befunden, ' + weg + ' mit verschwundenen.');
  process.exit(neu ? 1 : 0);
})();
