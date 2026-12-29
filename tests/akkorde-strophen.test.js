// Orgel: Akkorde einer Strophe auf die anderen übertragen (Build 524, Auftrag Matthias) – über das echte Akkordmenü.
// Aufruf: node tests/akkorde-strophen.test.js (abcjs aus npm oder VISUAL_ABCJS; SHOT=Datei.png für ein Bild)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  if (!abcjs) { console.log('  – übersprungen (abcjs fehlt)'); return; }
  const b = await chromium.launch(); let bad = 0;
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const p = await b.newPage({ viewport: { width: +process.env.W || 1300, height: 1000 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\//, r => /abcjs/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(abcjs) }) : r.abort());
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500);
  // Kehrvers (andere Melodie), dann drei Strophen: gleich lang / eine Silbe mehr auf demselben Ton / eine Silbe weniger
  const REF = 'Ro(h)rá(hg)te(f) cae(g)li(h) dé(k)su(j)per.(h.) (::)';
  const V1 = '1. Ne(d) i(f)ra(g)scá(g)ris(g) Dó(h)mi(g)ne,(f.) (;) ne(f) ul(g)tra(f) me(e)mí(d)ne(c)ris(d.) (::)';
  const V2 = '2. Pec(d)cá(f)vi(g)mus(g) et(g) fac(g)ti(h) su(g)mus(f.) (;) tam(f)quam(g) im(f)mún(e)dus(d) no(c)stri(d.) (::)';
  const V3 = '3. Vi(d)de(f) Dó(g)mi(g)ne(h) af(g)flic(f.) (;) ti(f)ó(g)nem(f) pó(e)pu(d)li(c) tu(d.) (::)';
  await p.evaluate(g => { closeModal(); window.T = {
    lade: async g => { clState = { accomp: true }; clNormalizeState(); clUndoReset(); gregImportGABCString(g, {}); try { closeModal(); } catch (e) {} switchTab('editor'); await T.w(1500); },
    w: ms => new Promise(r => setTimeout(r, ms)),
    // Akkord je Silbe: [Silbe, Name, beginnt hier ein Akkord]
    akk: () => clStrBlocks(clLast).map(bl => bl.filter(x => x.n && x.k === 0).map(x => [x.u.text, clLast.segInfo[x.n._seg.key].currentName, clStrStart(x.n)])),
    menue: async (bi, silbe) => { const x = clStrBlocks(clLast)[bi].find(x => x.n && x.u.text === silbe), r = clLast.segRanges.find(r => r.note && r.note.anchor === x.n._anchor);
      clChordClick(r.start, { clientX: 200, clientY: 100 }, r.end); await T.w(400); return [...document.querySelectorAll('#cl-chord-menu button')].map(b => b.textContent); },
    klick: async re => { const b = [...document.querySelectorAll('#cl-chord-menu button')].find(b => re.test(b.textContent)); if (!b) throw new Error('fehlt: ' + re); const d = b.closest('details'); if (d) d.open = true; b.click(); await T.w(500); }
  }; return T.lade(g); }, '%%\n(c4) ' + [REF, V1, V2, V3, REF].join(' '));
  const akk = () => p.evaluate(() => T.akk()), von = (a, bi, s) => (a[bi].find(x => x[0] === s) || []).slice(1).join(' ');
  const a0 = await akk();
  ok('fünf Blöcke (Kehrvers, 3 Strophen, Kehrvers)', a0.length === 5, a0.map(x => x[0]));
  const m1 = await p.evaluate(async () => { const t = await T.menue(1, 'mí'); return { t, box: (document.getElementById('cl-str-box') || {}).textContent, an: document.getElementById('cl-str-all')?.checked }; });
  ok('Menü bietet «in allen 3 Strophen» an, ohne Übernahme-Knopf solange nichts geändert ist', /allen 3 Strophen/.test(m1.box) && m1.an === false && !m1.t.some(x => /⇉/.test(x)), m1);
  // Akkord nur in Strophe 1 setzen, dann übernehmen
  await p.evaluate(() => T.klick(/^Es-Dur$/)); const a1 = await akk();
  ok('ohne Häkchen ändert sich nur die eine Strophe', /^Es-Dur/.test(von(a1, 1, 'mí')) && !a1[2].concat(a1[3]).some(x => /^Es-Dur/.test(x[1])), a1);
  const vorher = await p.evaluate(() => JSON.stringify(clState));
  await p.evaluate(async () => { await T.menue(1, 'mí'); await T.klick(/⇉ Eigene Akkorde/); }); const a2 = await akk();
  ok('«übernehmen»: gleiche Stelle in Strophe 2 und 3 trotz anderer Silbenzahl', [[1, 'me'], [2, 'mún'], [3, 'pó']].every(([k, s]) => von(a2, k, s) === von(a2, 1, 'me') && /true$/.test(von(a2, k, s))) && von(a2, 2, 'dus') === von(a2, 1, 'mí') && von(a2, 3, 'pu') === von(a2, 1, 'mí'), a2);
  ok('Kehrvers mit anderer Melodie unverändert', JSON.stringify([a2[0], a2[4]]) === JSON.stringify([a1[0], a1[4]]), [a1[0], a2[0]]);
  await p.evaluate(async () => { clUndo(); await T.w(400); });
  ok('ein Schritt Rückgängig stellt den Stand vorher her', await p.evaluate(() => JSON.stringify(clState)) === vorher);
  // Häkchen: gleich in allen Strophen, auch aus einer anderen Strophe heraus
  await p.evaluate(async () => { await T.menue(2, 'su'); document.getElementById('cl-str-all').click(); await T.klick(/^As-Dur$/); }); const a3 = await akk();
  ok('Häkchen: Änderung aus Strophe 2 gilt in allen', /^As-Dur/.test(von(a3, 1, 'mi')) && von(a3, 1, 'mi') === von(a3, 2, 'su') && von(a3, 3, 'af') === von(a3, 2, 'su'), a3);
  await p.evaluate(async () => { await T.menue(3, 'af'); await T.klick(/^Sextakkord$/); }); const a4 = await akk();
  ok('Häkchen: Lage in allen', [[1, 'mi'], [2, 'su'], [3, 'af']].every(([k, s]) => /^As-Dur \(Sextakkord\)/.test(von(a4, k, s))), a4);
  await p.evaluate(async () => { await T.menue(1, 'mi'); await T.klick(/Alles automatisch/); }); const a5 = await akk();
  ok('Häkchen: «Alles automatisch» räumt in allen auf', !a5.flat().some(x => /As-Dur/.test(x[1])), a5);
  // Akkordwechsel setzen und entfernen
  const wechsel = async (bi, s, re) => { await p.evaluate(async ([bi, s, re]) => { await T.menue(bi, s); await T.klick(new RegExp(re)); }, [bi, s, re]); return akk(); };
  const st = (a, l) => l.map(([k, s]) => !!a[k].find(x => x[0] === s)[2]);
  const L = [[1, 'tra'], [2, 'im'], [3, 'nem']];
  await p.evaluate(async () => { clState.width = 1500; clRender(); await T.w(400); });   // breite Zeilen: kein Umbruch genau an dieser Stelle
  const a6 = await wechsel(1, 'tra', st(await akk(), L)[0] ? 'weiterklingen' : 'Neuer Akkord ab'), s6 = st(a6, L), a7 = await wechsel(3, 'nem', s6[0] ? 'weiterklingen' : 'Neuer Akkord ab'), s7 = st(a7, L);
  ok('Häkchen: Akkordwechsel setzen/entfernen in allen', s6.every(x => x === s6[0]) && s7.every(x => x === !s6[0]), [s6, s7]);
  // Zeilenumbrüche
  const lb = await p.evaluate(async () => { const g = i => clStrBlocks(clLast)[i].find(x => x.n).u.lbKey; clState.lineBreaks = { [g(1)]: true }; clRender(); await T.w(300); await T.menue(1, 'mí'); await T.klick(/Zeilenumbrüche/); return [1, 2, 3].map(i => clState.lineBreaks[g(i)]); });
  ok('Zeilenumbrüche übernehmen', lb.every(Boolean), lb);
  if (process.env.SHOT) { await p.evaluate(async () => { await T.menue(1, 'mí'); await T.klick(/^Es-Dur$/); await T.menue(1, 'mí'); }); await p.screenshot({ path: process.env.SHOT }); await p.evaluate(() => clCloseChordMenu()); }
  // Text untereinander unter einer Melodie: nichts zu übertragen
  const ein = await p.evaluate(async v => { await T.lade('%%\n(c4) ' + v); await T.menue(0, 'mí'); return !!document.getElementById('cl-str-box'); }, V1);
  ok('nur eine Strophe: Menü wie bisher', !ein);
  // Eigene Abschnitte mit verschiedenem Grundton: Akkord bleibt relativ zur Melodie gleich
  const ab = await p.evaluate(async ([v1, v2]) => {
    await T.lade('%%\n(c4) ' + v1); switchTab('greg'); gregAddSection(); gregImportGABCString('%%\n(c4) ' + v2, {}); try { closeModal(); } catch (e) {} switchTab('editor'); await T.w(800);
    clSel = 1; clCfg(1).targetPc = 4; clRender(); await T.w(400); await T.menue(0, 'mí'); await T.klick(/^Es-Dur$/); await T.menue(0, 'mí'); await T.klick(/⇉ Eigene/); return T.akk();
  }, [V1, V2]);
  ok('eigene Abschnitte, zweiter einen Ganzton höher: Es-Dur → F-Dur', ab.length === 2 && /^Es-Dur/.test(von(ab, 0, 'mí')) && /^F-Dur/.test(von(ab, 1, 'dus')), ab);
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
