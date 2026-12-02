// GregoBase-Volltest (Build 453): jede GABC-Datei eines Ordners durch die echte App schicken.
//
//   node tools/gregobase-volltest.js DIR [--out ergebnis.json] [--workers 4] [--limit N] [--ids 123,456]
//
// DIR enthält <id>.gabc (z. B. geladen über download.php?id=N&format=gabc&elem=1; Index: incipit.php?letter=X).
// Die Dateien gehören nicht ins Repo. Geprüft wird je Datei:
//   import    Import wirft keinen Fehler
//   rundlauf  Export → Import → Export ist stabil
//   noten     Zahl und Folge der Tonhöhen bleibt beim Export erhalten
//   text      Silbentext (Buchstaben) bleibt beim Export erhalten
//   bild      Choral-Notenbild entsteht, ohne sichtbares Markup («<», «>», «{», «\»), mit allen Silben
//   orgel     Orgelfassung mit und ohne Begleitsatz entsteht ohne Fehler
// Ergebnis: Zusammenfassung je Kategorie mit Beispielen; Einzelheiten in --out.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const DIR = process.argv[2];
if (!DIR || !fs.existsSync(DIR)) { console.log('Aufruf: node tools/gregobase-volltest.js DIR [--out datei] [--workers 4]'); process.exit(2); }
const OUT = arg('--out', null), WORKERS = +arg('--workers', 4), LIMIT = +arg('--limit', 0);
let files = fs.readdirSync(DIR).filter(f => /\.gabc$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
if (arg('--ids')) { const want = new Set(arg('--ids').split(',')); files = files.filter(f => want.has(f.replace('.gabc', ''))); }
if (LIMIT) files = files.slice(0, LIMIT);

// läuft im Browser: prüft eine Datei
async function pruefe(gabc) {
  const r = { fehler: [] };
  const add = (k, d) => r.fehler.push([k, d]);
  // Notenteil: nach «%%»; GregoBase-Downloads haben teils einen zweiten Kopf («%%» … «%%») – Abschnitte ohne Noten überspringen
  const body = s => { let i = s.indexOf('%%'); if (i < 0) return s; let b = s.slice(i + 2);
    for (let j; (j = b.indexOf('\n%%')) >= 0 && !/\([^)]*\)/.test(b.slice(0, j).replace(/%[^\n]*/g, '')); ) b = b.slice(j + 3);
    return b; };
  // Tonhöhen und Silbentext aus GABC (gleicher Parser für Original und Export)
  const analyse = src => {
    let b = body(src).replace(/%[^\n]*/g, '');
    b = b.replace(/<v>\s*\\textcolor\{[^}]*\}\{([^}]*)\}\s*<\/v>/g, '$1');   // rote Initiale: Notator übernimmt den Buchstaben
    b = b.replace(/<v>[\s\S]*?<\/v>/g, '');
    b = b.replace(/<alt>[\s\S]*?<\/alt>/g, '');   // Hinweistext; Klammern darin sind keine Noten                 // TeX-Befehle: stellt Notator bewusst nicht dar
    const pitches = [], text = [];
    const rx = /([^()]*)\(([^)]*)\)/g; let m;
    while ((m = rx.exec(b))) {
      text.push(m[1]);
      let g = m[2].replace(/\[[^\]]*\]/g, '').split('|')[0];
      g = g.replace(/[cf]b?[1-4](?![0-9])/g, ' ');   // Schlüssel: exsurge liest sie an jeder Tokengrenze
      const t = g.replace(/[a-mA-M][xy#]/g, '').replace(/[a-mA-M]\+/g, '');   // Vorzeichen und Custos sind keine Noten
      let hat = '';   // wie exsurge: weiteres «s»/«v» derselben Note = neue Note («gvv», «hs<s<»)
      for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (/[a-mA-M]/.test(c)) { pitches.push(c.toLowerCase()); hat = ''; }
        else if ((c === 'v' || c === 's') && pitches.length) { if (hat.indexOf(c) >= 0) { pitches.push(pitches[pitches.length - 1]); hat = ''; } hat += c; }
        else if (/[\/!,;:() ]/.test(c)) hat = '';
      }
    }
    const norm = s => s.replace(/<sp>\s*[VRA]\/\s*<\/sp>|(?<![A-Za-z])[VRA]\/|[℣℟]/g, '').replace(/<sp>\s*'?(ae|æ)\s*<\/sp>/gi, 'ae').replace(/<sp>\s*'?(oe|œ)\s*<\/sp>/gi, 'oe').replace(/<sp>[^<]*<\/sp>/g, '')
      .replace(/<alt>[\s\S]*?<\/alt>/g, '').replace(/<[^>]*>/g, '').replace(/[æǽ]/g, 'ae').replace(/[œ]/g, 'oe').replace(/[ÆǼ]/g, 'AE').replace(/Œ/g, 'OE')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z]/g, '').toLowerCase();
    const k = b.match(/\(\s*([cf]b?[1-4])(?![0-9])/);
    return { pitches: pitches.join(''), text: norm(text.join(' ')), clef: k ? k[1] : '' };
  };
  const diff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return { pos: i, soll: a.slice(Math.max(0, i - 12), i + 12), ist: b.slice(Math.max(0, i - 12), i + 12) }; };
  let exp1, exp2;
  try { gregImportGABCString(gabc, { deferRender: true }); exp1 = gregBuildGABC(); }
  catch (e) { add('import', String(e && e.message || e).slice(0, 160)); return r; }
  try { gregImportGABCString(exp1, { deferRender: true }); exp2 = gregBuildGABC(); }
  catch (e) { add('rundlauf', 'Reimport: ' + String(e && e.message || e).slice(0, 160)); }
  const nb = s => body(s).replace(/\s+/g, ' ').trim();
  // nur Leerzeichen verschieden (z. B. «(e)(;) Men» → «(;)Men» → «(;) Men»): eigene Kategorie, im Notenbild nicht sichtbar
  if (exp2 !== undefined && nb(exp1) !== nb(exp2)) { const d = diff(nb(exp1), nb(exp2)); add(nb(exp1).replace(/ /g, '') === nb(exp2).replace(/ /g, '') ? 'rundlauf-abstand' : 'rundlauf', d); }
  const A = analyse(gabc), B = analyse(exp1);
  r.n = A.pitches.length;
  if (A.pitches !== B.pitches) add('noten', Object.assign(diff(A.pitches, B.pitches), { soll_n: A.pitches.length, ist_n: B.pitches.length }));
  if (A.text !== B.text) add('text', diff(A.text, B.text));
  if (A.clef && A.clef !== B.clef) add('noten', { schluessel_soll: A.clef, schluessel_ist: B.clef });   // gleiche Buchstaben, andere Tonhöhen
  // Choral-Notenbild aus dem ersten Import
  try { gregImportGABCString(gabc, { deferRender: true }); } catch (e) {}
  const svgText = await new Promise(res => {
    const el = document.getElementById('_vt') || Object.assign(document.body.appendChild(document.createElement('div')), { id: '_vt' });
    el.style.cssText = 'position:fixed;left:-20000px;top:0;width:800px';
    el.innerHTML = '';
    const t = setTimeout(() => res({ err: 'Zeitüberschreitung' }), 8000);
    try {
      gregRenderGABCInto(gregBuildGABC(), el, svgEl => {
        clearTimeout(t);
        if (!svgEl) return res({ err: 'kein SVG' });
        res({ txt: [...svgEl.querySelectorAll('text')].map(x => x.textContent) });
      });
    } catch (e) { clearTimeout(t); res({ err: String(e && e.message || e).slice(0, 160) }); }
  });
  if (svgText.err) add('bild', svgText.err);
  else {
    const roh = svgText.txt.join(' ');
    const mk = roh.match(/[<>{}\\]|&[a-z]+;/);
    if (mk) { const i = roh.indexOf(mk[0]); add('bild', 'Markup sichtbar: …' + roh.slice(Math.max(0, i - 25), i + 25) + '…'); }
    const nrm = s => s.replace(/[æǽ]/g, 'ae').replace(/œ/g, 'oe').replace(/[ÆǼ]/g, 'AE').replace(/Œ/g, 'OE').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z]/g, '').toLowerCase();
    const sichtbar = nrm(roh), sollT = B.text;
    // jede Silbe des Exports muss im Bild vorkommen (Titel/Annotation dürfen zusätzlich da sein)
    let j = 0; for (const c of sichtbar) if (c === sollT[j]) j++;
    if (j < sollT.length) add('bild', Object.assign({ fehlt_ab: sollT.slice(j, j + 25) }, { sichtbar_n: sichtbar.length, soll_n: sollT.length }));
  }
  // Orgelfassung
  for (const acc of [false, true]) {
    try { const o = clGabcToAbc([{ gabc: exp1 }], { accomp: acc }); if (!o || !o.abc || !/\n/.test(o.abc)) add('orgel', (acc ? 'mit' : 'ohne') + ' Begleitsatz: leer'); }
    catch (e) { add('orgel', (acc ? 'mit' : 'ohne') + ' Begleitsatz: ' + String(e && e.message || e).slice(0, 160)); }
  }
  return r;
}

async function neueSeite(b) {
  const p = await b.newPage();
  await p.route(/^https?:\/\//, r => r.abort());
  p.on('dialog', d => d.dismiss().catch(() => {}));
  const errs = [];
  p.on('pageerror', e => errs.push(String(e.message).slice(0, 160) + (process.env.VT_STACK ? ' @ ' + String(e.stack).split('\n').slice(1, 4).join(' ') : '')));
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => { try { closeModal(); } catch (e) {} window.gregScheduleAutosave = () => {}; });
  return { p, errs };
}

(async () => {
  // Browser bei Absturz neu starten; Seite alle 300 Dateien erneuern (sonst wird sie mit der Zeit immer langsamer)
  let b = await chromium.launch(), bNeu = null;
  const browser = async () => { if (b.isConnected()) return b;
    if (!bNeu) bNeu = chromium.launch().then(x => { b = x; bNeu = null; return x; }); return bNeu; };
  const seite = async () => { for (let k = 0; ; k++) { try { return await neueSeite(await browser()); } catch (e) { if (k > 3) throw e; } } };
  const ergebnis = {}; let next = 0, fertig = 0; const t0 = Date.now();
  async function worker() {
    let s = await seite(), n = 0;
    while (next < files.length) {
      const f = files[next++], id = f.replace('.gabc', '');
      const gabc = fs.readFileSync(path.join(DIR, f), 'utf8');
      s.errs.length = 0;
      let r;
      try {
        r = await Promise.race([s.p.evaluate(pruefe, gabc), new Promise((_, rej) => setTimeout(() => rej(new Error('hängt')), 30000))]);
      } catch (e) {
        r = { fehler: [['absturz', String(e.message).slice(0, 160)]] };
        try { await s.p.close(); } catch (x) {}
        s = await seite(); n = 0;
      }
      if (s.errs.length) r.fehler.push(['seitenfehler', [...new Set(s.errs)].join(' | ')]);
      ergebnis[id] = r;
      if (++fertig % 500 === 0) { console.error(fertig + '/' + files.length + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
        if (OUT) fs.writeFileSync(OUT + '.teil', JSON.stringify(ergebnis)); }
      if (++n >= 300) { try { await s.p.close(); } catch (x) {} s = await seite(); n = 0; }
    }
    try { await s.p.close(); } catch (x) {}
  }
  await Promise.all(Array.from({ length: WORKERS }, worker));
  await b.close();
  const kat = {};
  for (const [id, r] of Object.entries(ergebnis)) for (const [k, d] of r.fehler) (kat[k] = kat[k] || []).push([id, d]);
  const sauber = Object.values(ergebnis).filter(r => !r.fehler.length).length;
  console.log(files.length + ' Dateien, ' + sauber + ' ohne Befund (' + (100 * sauber / files.length).toFixed(1) + ' %), ' + Math.round((Date.now() - t0) / 1000) + ' s');
  for (const k of Object.keys(kat).sort()) {
    console.log('\n' + k + ': ' + kat[k].length);
    kat[k].slice(0, 6).forEach(([id, d]) => console.log('  #' + id + ' ' + JSON.stringify(d).slice(0, 200)));
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(ergebnis));
})();
