// Orgel: Registrierung und Spielhinweise (Build 542): node tests/registrierung.test.js (Playwright und abcjs: npm oder VISUAL_ABCJS)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let abcjs = process.env.VISUAL_ABCJS; if (!abcjs) abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js');
(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [], ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : ' – ' + JSON.stringify(i))); };
  for (const W of [1300, 412]) {
    console.log(W + ' px'); const p = await (await b.newContext({ serviceWorkers: 'block', viewport: { width: W, height: 900 }, hasTouch: W < 700, isMobile: W < 700 })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\//, r => { const u = r.request().url(); return /krohnoshub\.github\.io\/notator\/$/.test(u) ? r.fulfill({ contentType: 'text/html', body: html }) : /abcjs/.test(u) ? r.fulfill({ contentType: 'text/javascript', path: abcjs, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
    await p.goto('https://krohnoshub.github.io/notator/'); await p.waitForTimeout(2700);
    await p.evaluate(() => { closeModal(); gregImportGABCString('name:Kyrie;\nannotation:VIII;\n%%\n(c4) ' + 'Ký(f)ri(gfg)e(h) *(,) e(ixhi)lé(hg)i(f)son.(f.) (::) '.repeat(5), {}); const u = clUi(); u.view = false; clSaveUi(u); switchTab('editor'); }); await p.waitForTimeout(900);
    const lage = () => p.evaluate(() => { const q = s => [...document.querySelectorAll('#cl-score .cl-tune')].map(d => { const e = d.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right, e.textContent]; }), sv = document.querySelector('#cl-score svg').getBoundingClientRect();
      return { reg: q('text.cl-reg'), kopf: q('g.abcjs-meta-top'), sys: q('.abcjs-staff'), svg: [sv.top, sv.bottom, sv.left, sv.right] }; });
    const ohne = await p.evaluate(() => JSON.stringify(gregBuildStateObject()));
    ok('ohne Eintrag bleibt die Datei, wie sie war', !/"reg"|"hint"|"regAt"/.test(ohne));
    const noten = () => p.evaluate(() => [...document.querySelectorAll('#cl-score .abcjs-notehead')].slice(0, 40).map(e => { const r = e.getBBox(); return Math.round(r.x) + ',' + Math.round(r.y); }).join(' ')), n0 = await noten(), nurX = s => s.replace(/,-?\d+/g, '');
    // Dialog
    await p.evaluate(() => document.getElementById('cl-reg-btn').click()); await p.fill('#cl-reg-t', 'HW: Gedackt 8′'); await p.evaluate(() => { const t = document.getElementById('cl-reg-t'); t.selectionStart = t.selectionEnd = t.value.length; [...document.querySelectorAll('#modal-body button')].find(x => x.textContent === 'Flöte 4′').click(); [...document.querySelectorAll('#modal-body button')].find(x => x.textContent === 'Pedal:').click(); [...document.querySelectorAll('#modal-body button')].find(x => x.textContent === 'Subbass 16′').click(); });
    ok('Bausteine setzen Komma, Zeile und Leerzeichen', await p.inputValue('#cl-reg-t') === 'HW: Gedackt 8′, Flöte 4′\nPedal: Subbass 16′', await p.inputValue('#cl-reg-t'));
    await p.fill('#cl-reg-h', 'Intonation ohne Orgel, <b>ab</b> * begleiten'); await p.evaluate(() => [...document.querySelectorAll('#modal-btns button')].find(x => /Übernehmen/.test(x.textContent)).click()); await p.waitForTimeout(500);
    let l = await lage(); ok('Block steht zwischen Kopfzeile und erstem System', l.reg[0] && l.reg[0][0] >= l.kopf[0][1] - 3 && l.reg[0][1] <= l.sys[0][0] && /Registrierung:.*Gedackt.*Subbass.*<b>ab<\/b>/.test(l.reg[0][4]), l);
    ok('Noten behalten ihre Koordinaten', await noten() === n0); ok('nichts ragt aus dem Blatt', l.reg[0][3] <= l.svg[3] && l.kopf[0][0] >= l.svg[0] - 1, l);
    // Hinweis über einer Silbe, über das Menü
    const klick = async (i, text) => { await p.evaluate(([i, text]) => { window.prompt = () => text; const r = clLast.segRanges.filter(x => x.note)[i]; clCloseChordMenu(); clChordClick(r.start, { clientX: 200, clientY: 300 }, r.end); document.getElementById('cl-chord-menu')._t0 = 0; [...document.querySelectorAll('#cl-chord-menu button')].find(b => /Registerwechsel|Hinweis ändern/.test(b.textContent)).click(); }, [i, text]); await p.waitForTimeout(400); };
    await klick(5, '+ "Prinzipal" 50% \\8′'); const h = () => p.evaluate(() => [...document.querySelectorAll('#cl-score text.cl-hint')].map(e => { const r = e.getBoundingClientRect(), s = e.ownerSVGElement.getBoundingClientRect(); return { t: e.textContent, ok: r.left >= s.left && r.right <= s.right + 1 }; }));
    let x = await h(); ok('Hinweis über der Note, Sonderzeichen stören den Satz nicht', x.length === 1 && /Prinzipal/.test(x[0].t) && nurX(await noten()) === nurX(n0), x);   // der Satz darf nur nach unten rücken
    const letzte = await p.evaluate(() => clLast.segRanges.filter(x => x.note).length - 1); await klick(letzte, 'sehr langer Hinweis am Zeilenende, ohne Pedal, langsamer werden'); x = await h(); ok('langer Hinweis am Zeilenende bleibt im Blatt', x.length === 2 && x.every(y => y.ok), x);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + W + '.png' });
    // PDF, MusicXML, Begleitsatz aus
    const pdf = await p.evaluate(() => new Promise(r => { window.jspdf = { jsPDF: function () {} }; const alt = gregAssemblePdf; gregAssemblePdf = (pairs) => { gregAssemblePdf = alt; r(pairs.map(q => q.svg).join('')); }; clExportPDF(); })); await p.waitForTimeout(300);
    ok('PDF enthält Registrierung und Hinweise', /Subbass/.test(pdf) && /Prinzipal/.test(pdf) && !/<b>/.test(pdf));
    const xml = await p.evaluate(() => { let t = null; const B = window.Blob; window.Blob = function (a, o) { t = a[0]; return new B(a, o); }; HTMLAnchorElement.prototype.click = () => {}; clDownloadMusicXml(); window.Blob = B; const d = new DOMParser().parseFromString(t, 'text/xml'); return { fehler: !!d.querySelector('parsererror'), w: [...d.querySelectorAll('words')].map(e => e.textContent) }; });
    ok('MusicXML gültig, mit Registrierung und Hinweisen', !xml.fehler && xml.w.some(t => /Subbass/.test(t)) && xml.w.some(t => /Prinzipal/.test(t)), xml);
    await p.evaluate(() => clToggleAccomp()); await p.waitForTimeout(400); ok('auch ohne Begleitsatz', (await h()).length === 2 && !!(await lage()).reg[0]); await p.evaluate(() => clToggleAccomp());
    // Speichern/Laden, Rückgängig, Entfernen
    const st = await p.evaluate(() => JSON.stringify(gregBuildStateObject())); await p.evaluate(s => { clState = {}; clNormalizeState(); gregApplyLoadedState(JSON.parse(s)); gregRefreshList(); clRender(); }, st); await p.waitForTimeout(400);
    ok('nach Speichern und Laden wieder da', (await h()).length === 2 && !!(await lage()).reg[0]);
    await klick(5, ''); ok('leerer Text entfernt den Hinweis', (await h()).length === 1); await p.evaluate(() => clUndo()); await p.waitForTimeout(300); ok('Rückgängig', (await h()).length === 2);
    await p.evaluate(() => { const u = clUi(); u.view = true; clSaveUi(u); clRender(); }); ok('in der Anzeige sichtbar', !!(await lage()).reg[0]); await p.evaluate(() => { const u = clUi(); u.view = false; clSaveUi(u); clRender(); });
    await p.evaluate(() => { clRegDialog(); [...document.querySelectorAll('#modal-btns button')].find(x => x.textContent === 'Entfernen').click(); }); await p.waitForTimeout(300); ok('Entfernen räumt die Felder weg', !(await lage()).reg[0] && await p.evaluate(() => !('reg' in clState) && !('hint' in clState)));
    await p.evaluate(() => { clRegDialog(); }); ok('«Zuletzt verwendet» bietet die Registrierung an', await p.evaluate(() => [...document.querySelectorAll('#modal-body option')].some(o => /Subbass/.test(o.textContent)))); await p.evaluate(() => closeModal());
    // zwei Abschnitte
    await p.evaluate(() => { switchTab('greg'); gregAddSection(); gregImportGABCString('name:Gloria;\n%%\n(c4) Gló(f)ri(g)a(h) (::)', {}); switchTab('editor'); }); await p.waitForTimeout(900);
    await p.evaluate(() => { clSel = 1; clSyncControls(); clRegDialog(); document.getElementById('cl-reg-t').value = 'SW: Salicional 8′'; [...document.querySelectorAll('#modal-btns button')].find(x => /Übernehmen/.test(x.textContent)).click(); }); await p.waitForTimeout(400);
    l = await lage(); ok('gilt je Abschnitt', l.reg.length === 2 && !l.reg[0] && /Salicional/.test(l.reg[1][4]), l.reg);
    await p.evaluate(() => { clRegDialog(); document.querySelector('#modal-body input[type=checkbox]').checked = true; [...document.querySelectorAll('#modal-btns button')].find(x => /Übernehmen/.test(x.textContent)).click(); }); await p.waitForTimeout(400); ok('«für alle Abschnitte»', (await lage()).reg.every(Boolean));
    await p.context().close();
  }
  ok('keine Seitenfehler', !errs.length, errs.slice(0, 4)); await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
