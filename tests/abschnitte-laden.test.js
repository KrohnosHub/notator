// Stücke mit mehreren Abschnitten nacheinander öffnen (Build 481, Meldung Matthias «Timete Dominum + Alleluja»):
// Die Zeichenfläche #greg-svg-wrap darf beim Entfernen der alten Abschnitts-Boxen nicht verschwinden.
// Aufruf: node tests/abschnitte-laden.test.js (nur Playwright nötig)
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.route(/^https?:\/\//, r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await p.waitForTimeout(2500);
  const mk = await p.evaluate(() => {
    try { closeModal(); } catch (e) {}
    gregImportGABCString('%%\n(c4) Ti(f)me(g)te(h) (::)', {});
    gregAddSection();
    gregImportGABCString('%%\n(c4) Al(h)le(g)lu(f)ia(g) (::)', {});
    gregSectionFromUI();
    return gregBuildStateObject();
  });
  const other = JSON.parse(JSON.stringify(mk)); other.sections.forEach((x, i) => { x.id = 'anders' + i; });
  const out = [];
  for (const [name, st] of [['A', mk], ['B', other], ['C', mk], ['D', other]]) {
    const r = await p.evaluate(([st, name]) => {
      try { gregLibApplyRecord({ title: name, state: st, pending: false, updatedAt: Date.now() }, 'Test'); return 'ok'; }
      catch (e) { return 'Fehler: ' + e.message; }
    }, [st, name]);
    await p.waitForTimeout(600);
    const w = await p.evaluate(() => { const w = document.getElementById('greg-svg-wrap'); return !!(w && w.isConnected && w.querySelector('svg')); });
    out.push([name + ' geöffnet', r === 'ok', r], [name + ' Notenbild da', w]);
  }
  // Abbrechen eines Imports stellt die Abschnitte wieder her (gregRestoreSections)
  const rs = await p.evaluate(() => { const prev = gregCollapseSections(); gregRestoreSections(prev); return !!document.getElementById('greg-svg-wrap'); });
  await p.waitForTimeout(400);
  out.push(['Abschnitte wiederhergestellt', rs]);
  out.push(['keine Seitenfehler', !errs.length, errs.join(' | ')]);
  let bad = 0;
  out.forEach(([n, ok, info]) => { if (!ok) bad++; console.log((ok ? '  ✓ ' : '  ✗ ') + n + (ok || !info ? '' : ' – ' + info)); });
  await b.close();
  console.log(bad ? bad + ' fehlgeschlagen' : 'alle bestanden');
  process.exit(bad ? 1 : 0);
})();
