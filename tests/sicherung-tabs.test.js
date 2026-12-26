// Nicht gespeicherte Stände (Build 515, Meldung Matthias): Ein Tab, den der Browser schlafen legt, bleibt sichtbar, verliert aber seine Sperre –
// er darf nicht als «geschlossen» gelten. Die Leiste nennt, was anders ist als gespeichert; Gleiches fällt weg. Nach einem Update bleibt
// Gespeichertes gespeichert. Aufruf: node tests/sicherung-tabs.test.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const URL0 = 'https://krohnoshub.github.io/notator/';
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: 'block' }); let bad = 0;
  await ctx.route(/^https?:/, r => r.request().url().split(/[?#]/)[0] === URL0 ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.abort());
  const ok = (n, ist, soll) => { const c = JSON.stringify(ist) === JSON.stringify(soll); if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ist ' + JSON.stringify(ist) + ', erwartet ' + JSON.stringify(soll))); };
  const tab = async () => { const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('  ✗ Seitenfehler: ' + e.message); }); p.on('dialog', d => d.accept().catch(() => {})); await p.goto(URL0); await p.waitForTimeout(3000); await p.evaluate(() => { try { closeModal(); } catch (e) {} }); return p; };
  const leiste = p => p.evaluate(() => [...document.querySelectorAll('#nt-recovery-bar .nt-rec-z')].map(z => /«([^»]*)/.exec(z.textContent)[1] + ': ' + z.querySelector('small').textContent.replace(/ – dann.*/, '')));
  const zu = async p => { await p.evaluate(() => { window._ntReloadOk = true; }); await p.goto('about:blank'); await p.close(); };   // echtes Schliessen: pagehide läuft

  const A = await tab();
  // ein gespeichertes Stück
  await A.evaluate(async () => {
    gregImportGABCString('(c4) A(f)gnus(g) De(h)i(g) (::)'); document.getElementById('greg-title').value = 'Agnus'; const st = JSON.parse(JSON.stringify(gregBuildStateObject()));
    window._i = await gregLibPut({ title: 'Agnus', state: st, savedAt: 1, updatedAt: 1 }); ntMarkClean(); gregLibLoadEntry(window._i);
  });
  await A.waitForTimeout(800);
  await A.evaluate(() => { clState.width = 908; gregAutosaveNow(); });
  const B = await tab();
  ok('offener Tab mit Änderung wird nicht angeboten', await leiste(B), []);
  // schlafender Tab: Sicherung ohne Sperre und ohne «zu»; dazu eine, die dem gespeicherten Stück entspricht
  await A.evaluate(() => { const r = localStorage.getItem(ntRecKey('greg')); localStorage.setItem('notatorRecovery_v1:schlaf', r);
    const g = JSON.parse(r); g.state.classic.width = null; localStorage.setItem('notatorRecovery_v1:gleich', JSON.stringify(g)); });
  const C = await tab();
  ok('schlafender Tab: Unterschied genannt, nicht «geschlossen»; Gleiches fällt weg', [await leiste(C), await C.evaluate(() => !!localStorage.getItem('notatorRecovery_v1:gleich'))],
    [['Agnus: Anders als gespeichert: Seitenbreite · Tab vielleicht noch offen (vom Browser schlafen gelegt)'], false]);
  await C.click('#nt-recovery-bar button:has-text("Später")');
  const D = await tab();
  ok('nach «Später» Ruhe, der Stand bleibt', [await leiste(D), await D.evaluate(() => !!localStorage.getItem('notatorRecovery_v1:schlaf'))], [[], true]);
  await zu(A); const E = await tab();
  ok('wirklich geschlossener Tab wird angeboten', await leiste(E), ['Agnus: Anders als gespeichert: Seitenbreite · Tab geschlossen']);
  await E.evaluate(() => { document.getElementById('nt-recovery-bar').remove(); Object.keys(localStorage).filter(k => /Recovery/.test(k)).forEach(k => localStorage.removeItem(k)); });

  // Unterschiede: Noten, Akkorde, nichts
  ok('Unterschiede richtig benannt', await E.evaluate(async () => {
    const g = (await gregLibGet(1)).state, k = () => JSON.parse(JSON.stringify(g)), d = f => { const n = k(); f(n); return ntRecDiff('greg', g, n); };
    return [d(() => {}), d(n => { n.entries[0].syllable = 'E'; }), d(n => { n.classic.chordOverrides = { a: { d: 1 } }; }), d(n => { n.title = 'X'; n.classic.targetPc = 2; }), d(n => { n.canvasWidth = 999; })];
  }), [[], ['Noten oder Text'], ['Akkorde/Tonart'], ['Titel/Kopf', 'Akkorde/Tonart'], []]);

  // Update: Die alte Fassung kannte ein Feld noch nicht; der Stand war gespeichert
  await E.evaluate(() => {
    gregLibLoadEntry(1); return new Promise(r => setTimeout(r, 1200)).then(() => {
      const st = gregBuildStateObject(); delete st.sz; const a = JSON.stringify({ savedAt: Date.now(), state: st, libId: 1 });
      window.gregBuildStateObject = () => JSON.parse(a).state; sessionStorage.setItem('notatorBaseSig', ntStateSig(JSON.parse(a).state)); _ntBaseSig = ntStateSig(JSON.parse(a).state);
    });
  });
  await E.reload(); await E.waitForTimeout(3200);
  ok('Update, Choral: gespeichert bleibt gespeichert', await E.evaluate(() => [ntIsDirty(), ntRecAll().length, gregEntries.length > 0]), [false, 0, true]);
  ok('Update, Klassisch: gespeichert bleibt gespeichert, Geändertes bleibt geändert', await E.evaluate(() => {
    const sc = JSON.parse(JSON.stringify(klNorm(kl.sc))); delete sc.v; delete sc.tempo; const r = { state: { kind: 'klassisch', klassisch: sc }, base: klSig(sc) };
    klRecPut(r); const a = klSig(kl.sc) === kl.base; klRecPut(Object.assign({}, r, { base: 'anders:1' })); return [a, klSig(kl.sc) === kl.base];
  }), [true, false]);
  await b.close(); console.log(bad ? bad + ' FEHLER' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
