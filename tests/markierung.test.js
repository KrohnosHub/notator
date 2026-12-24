// Markierung der bearbeiteten Note (Build 491, Meldung Matthias): Nach einem Custos im Text («In splendóribus.(f+)», Psalmton-Assistent)
// oder einem Schlüsselwechsel mitten im Stück war eine andere Note rot als die bearbeitete. Aufruf: node tests/markierung.test.js
const { chromium } = require('playwright'); const path = require('path');
const V = v => v + 'nec(fg) po(gh)nam(h) i(h)ni(g)mí(ixi)cos(h) tu(g)os(f.) *(:) sca(f)bél(f)lum(f) pen(g)dum(fd) tu(f)ó(g)rum.(f.) (::) In splendóribus.() (f+) (Z)';
const F = { 'Psalmverse mit Antiphon-Custos': '%%\n(c4) ' + V('Di') + ' ' + V('Do') + ' ' + V('Vir'), 'Schlüsselwechsel mitten im Stück': '%%\n(c4) Ky(f)ri(g)e(h) (::) (f3) Chris(e)te(f) (c4) e(g)lé(h)i(g)son(f) (::)',
  'Langes Stück mit automatischen Umbrüchen': '%%\n(c3) ' + Array.from({ length: 60 }, (_, i) => 'sy' + i + '(' + 'efgh'[i % 4] + (i % 5 ? '' : 'g') + ')').join(' ') + ' (::) A(f+) men(e) (f) us(g)' };
(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(i))); };
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:\/\//, r => r.abort());
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500);
  for (const abschnitt of [false, true]) for (const [n, g] of Object.entries(F)) {
    const r = await p.evaluate(async ([g, abschnitt]) => {
      closeModal(); gregClear(); gregSetMode('edit'); if (abschnitt) { gregImportGABCString('%%\n(c4) Vor(f)her(g) (::)', {}); gregAddSection(); }
      gregImportGABCString(g, {}); gregRefreshList(); gregRender(); await new Promise(r => setTimeout(r, 900));
      const wrap = document.getElementById('greg-svg-wrap'), falsch = []; let n = 0;
      gregEntries.forEach((e, i) => {
        if (e.type !== 'note' || !e.syllable || !e.pitches || !e.pitches.length) return; n++;
        gregHighlightEditingEntry(i); const t = Array.from(wrap.querySelectorAll('.ChantNotationElement.greg-edit-highlight')).map(x => x.textContent).join('');
        const s = e.syllable.replace(/[^A-Za-zÀ-ÿ0-9]/g, ''); if (t.replace(/[^A-Za-zÀ-ÿ0-9]/g, '').indexOf(s) < 0) falsch.push([e.syllable, t]);
      });
      gregClearEditHighlight(); return { n, falsch: falsch.slice(0, 4), zahl: falsch.length };
    }, [g, abschnitt]);
    ok((abschnitt ? '2. Abschnitt, ' : '') + n + ' (' + r.n + ' Silben)', r.n > 5 && !r.zahl, r);
    if (abschnitt) await p.evaluate(() => { gregCollapseSections(); });
  }
  ok('keine Seitenfehler', !errs.length, errs); await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
