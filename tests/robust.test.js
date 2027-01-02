// Voller Browserspeicher, beschädigte Dateien, Suche in einer grossen Bibliothek, Bediengrösse am Tablet (Build 540): node tests/robust.test.js (nur Playwright)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [], ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : ' – ' + JSON.stringify(i))); };
  const open = async o => { const p = await (await b.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 1300, height: 900 } }, o))).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route(/^https?:\/\//, r => /krohnoshub\.github\.io\/notator\/$/.test(r.request().url()) ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()); await p.goto('https://krohnoshub.github.io/notator/'); await p.waitForTimeout(2700); await p.evaluate(() => closeModal()); return p; };
  let p = await open();
  await p.evaluate(() => { let x = 'x'.repeat(1e6), i = 0; for (const n of [1e6, 1e3]) { x = 'x'.repeat(n); try { for (;;) localStorage.setItem('voll' + i++, x); } catch (e) {} } gregImportGABCString('%%\n(c4) ' + 'Ky(f)ri(g)e(h) '.repeat(20) + '(::)', {}); gregAutosaveNow(); });
  await p.waitForTimeout(700); const bar = () => p.evaluate(() => { const e = document.getElementById('nt-voll-bar'); return e ? e.textContent : ''; });
  ok('voller Speicher: Leiste warnt', /voll/.test(await bar()), await bar());
  await p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('voll')).forEach(k => localStorage.removeItem(k)); gregAutosaveNow(); }); await p.waitForTimeout(300);
  ok('wieder Platz: Sicherung geschrieben, Leiste weg', await bar() === '' && await p.evaluate(() => !!localStorage.getItem(ntRecKey('greg'))));
  const alt = JSON.stringify({ zu: true, savedAt: 1, state: { entries: [] } });
  await p.evaluate(a => { for (let i = 0; i < 9; i++) localStorage.setItem('notatorRecovery_v1:alt' + i, a + ' '.repeat(3e4)); for (let i = 0, n = 1e6; n > 100; n = n / 10) { try { for (;;) localStorage.setItem('voll' + n + '_' + i++, 'x'.repeat(n)); } catch (e) {} } gregImportGABCString('%%\n(c4) ' + 'Ky(f)ri(g)e(h) '.repeat(40) + '(::)', {}); gregAutosaveNow(); }, alt); await p.waitForTimeout(600);
  ok('alte Sicherungen machen Platz, keine Warnung nötig', await bar() === '' && await p.evaluate(() => JSON.parse(localStorage.getItem(ntRecKey('greg'))).state.entries.length > 100), await bar());
  const f = await p.evaluate(() => { localStorage.clear(); const o = []; for (const [n, st] of Object.entries({ 'entries fehlt': { sections: [{ title: 'a' }, { title: 'b' }], multiSection: true }, 'entries falsch': { entries: 'x' }, 'sections mit Lücken': { entries: [], multiSection: true, sections: [null, { entries: 5 }, { entries: [] }] }, 'sections falsch': { entries: [], sections: 'x' } })) try { gregCollapseSections(); gregApplyLoadedState(st); gregRefreshList(); gregRender(); gregBuildGABC(); } catch (e) { o.push(n + ': ' + e.message); } return o; });
  ok('beschädigte Dateien: kein Absturz', !f.length, f);
  await p.context().close(); p = await open();
  const t = await p.evaluate(async () => {
    gregImportGABCString('%%\n(c4) ' + 'Ky(f)ri(gfg)e(h) '.repeat(40) + '(::)', {}); const st = gregBuildStateObject(); for (let i = 0; i < 200; i++) await gregLibPut({ title: 'S' + i, state: st, driveId: 'd' + i });
    const a = performance.now(); let richtig = 0; for (let i = 0; i < 200; i++) { const r = await gregLibFindByDriveId('d' + i); if (r && r.title === 'S' + i) richtig++; } const ms = performance.now() - a;
    const id = await gregLibPut({ title: 'neu', state: st, driveId: 'neu' }), r1 = await gregLibFindByDriveId('neu'), x = await gregLibGet(id); x.driveId = 'anders'; await gregLibPut(x);
    const r2 = await gregLibFindByDriveId('neu'), r3 = await gregLibFindByDriveId('anders'); await gregLibDeleteEntry(id); const r4 = await gregLibFindByDriveId('anders');
    const t0 = performance.now(); await gregLibAll(); const alle = performance.now() - t0; return { ms, alle, richtig, r1: r1 && r1.title, r2, r3: r3 && r3.title, r4 };
  });
  ok('200 Suchen in 200 Stücken: alle richtig und schnell', t.richtig === 200 && t.ms < t.alle * 40, t); ok('neu, umgehängt, gelöscht: Verzeichnis stimmt', t.r1 === 'neu' && !t.r2 && t.r3 === 'neu' && !t.r4, t);
  await p.context().close(); p = await open({ viewport: { width: 800, height: 1280 }, hasTouch: true });
  for (const tab of ['greg', 'editor', 'klassisch']) {
    const k = await p.evaluate(async tab => { switchTab('greg'); gregImportGABCString('%%\n(c4) Ky(f)ri(g)e(h) (::)', {}); gregSetMode('edit'); switchTab(tab); await new Promise(r => setTimeout(r, 500)); const q = [...document.querySelectorAll('button,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.top < innerHeight; });
      return { n: q.length, klein: q.filter(e => e.getBoundingClientRect().height < 27.5).map(e => e.id || e.textContent.trim().slice(0, 20)), breit: document.documentElement.scrollWidth - innerWidth }; }, tab);
    ok('Tablet, ' + tab + ': Knöpfe fingergross, nichts ragt hinaus', k.n > 5 && !k.klein.length && k.breit <= 0, k);
  }
  ok('keine Seitenfehler', !errs.length, errs.slice(0, 4)); await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
