// Startansicht je Gerät (Build 485, Meldung Matthias): Handy und Tablet starten in «Ansehen» (Choral und Orgel), auch wenn
// zuletzt «Details» offen war; der PC bleibt im zuletzt gewählten Modus. Aufruf: node tests/tablet-start.test.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let bad = 0;
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  for (const [name, width, height, touch] of [['Handy', 412, 915, true], ['Tablet hoch', 800, 1280, true], ['Tablet quer', 1280, 800, true], ['PC', 1600, 900, false]]) {
    const ctx = await b.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    await ctx.route(/^https?:\/\//, r => r.abort());
    // zuletzt am Bearbeiten (das Handy merkt sich den Orgelmodus bewusst – dort ohne Vorgabe)
    await ctx.addInitScript(orgel => { localStorage.setItem('notatorGregMode', 'details'); if (orgel) localStorage.setItem('notatorClUi', JSON.stringify({ view: false, menu: true, lvl: 2 })); }, name !== 'Handy');
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500);
    const r = await p.evaluate(async () => {
      const o = { start: window._gregMode, orgel: clUi().view, bibliothek: document.getElementById('modal-bg').classList.contains('open') };
      closeModal(); gregImportGABCString('%%\n(c4) Ti(f)me(g)te(h) (::)', {});
      const st = gregBuildStateObject();
      const sicht = id => { const e = document.getElementById(id); return !!e && e.getBoundingClientRect().height > 0; };
      await new Promise(r => setTimeout(r, 500));
      o.leiste = sicht('greg-quickbar'); o.spalte = sicht('greg-input-panel');
      gregSetMode('details'); await new Promise(r => setTimeout(r, 200)); o.detailsGeht = sicht('greg-input-panel');
      gregLibApplyRecord({ title: 'T', state: st, updatedAt: Date.now() }, 'Test'); o.geladen = window._gregMode;
      ntMarkClean(); ntNewPiece(); o.neu = window._gregMode;
      return o;
    });
    if (touch) {
      ok(name + ': startet in «Ansehen», nur Noten', r.start === 'view' && r.orgel && !r.leiste && !r.spalte, r);
      ok(name + ': Bibliothek bei leerem Start, Stück öffnet in «Ansehen»', r.bibliothek && r.geladen === 'view', r);
    } else ok(name + ': unverändert im letzten Modus', r.start === 'details' && !r.orgel && r.leiste && r.spalte && r.geladen === 'details', r);
    if (/Tablet/.test(name)) ok(name + ': «Neues Stück» öffnet zum Bearbeiten', r.neu === 'edit', r);
    ok(name + ': «Details» weiter erreichbar, keine Seitenfehler', r.detailsGeht && !errs.length, { r, errs });
    await ctx.close();
  }
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
