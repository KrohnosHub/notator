// Orgelfassung nach «Klassisch» übernehmen (Build 543): node tests/orgel-klassisch.test.js (Playwright und abcjs: npm oder VISUAL_ABCJS)
// Vergleicht an allen Soll-Stücken des Testsets Ton für Ton (Beginn, Dauer, Tonhöhe je Stimme, Haltebögen zusammengezählt) und den Liedtext.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), R = path.join(__dirname, '..'), html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
let abcjs = process.env.VISUAL_ABCJS; if (!abcjs) abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js');
(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [], ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : ' – ' + JSON.stringify(i).slice(0, 600))); };
  const p = await (await b.newContext({ serviceWorkers: 'block', viewport: { width: 1300, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\//, r => { const u = r.request().url(); return /krohnoshub\.github\.io\/notator\/$/.test(u) ? r.fulfill({ contentType: 'text/html', body: html }) : /abcjs/.test(u) ? r.fulfill({ contentType: 'text/javascript', path: abcjs, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
  await p.goto('https://krohnoshub.github.io/notator/'); await p.waitForTimeout(2700);
  await p.evaluate(() => {
    closeModal();
    // klingende Töne je Stimme: [Beginn, Dauer, MIDI] in Achteln, Gehaltenes zusammengefasst
    window._kl = sc => sc.parts.map(pt => sc.voices.map((_, v) => { let t = 0, halt = false; const o = []; pt.ms.forEach(m => m.v[v].forEach(e => { const d = klLen(e) / 24, k = e.r ? null : klMidi(e.p[0].s, e.p[0].a); if (k != null) { if (halt && o.length && o[o.length - 1][2] === k) o[o.length - 1][1] += d; else o.push([t, d, k]); } halt = !!e.tie; t += d; })); return o; }));
    window._org = r => r.models.map(m => { const S = [], low = { A: [], T: [], B: [] }; let t = 0, letzte = null; [].concat(...m.lines).forEach(u => { if (u.kind !== 'syl') return; u.notes.forEach(n => { S.push([t, n.dur, klMidi(n.pitch.D, n.pitch.alt)]); const sg = n._seg;
      if (m.accomp && sg && sg.notes[0] === n) { const d = sg.notes.reduce((a, x) => a + x.dur, 0); ['A', 'T', 'B'].forEach(v => { const q = (sg.voicing || {})[v]; if (!q) return; const k = klMidi(q.D, q.alt), l = low[v][low[v].length - 1]; if (letzte && letzte.tieNext && letzte.next === sg && letzte.voicing && letzte.voicing[v] && letzte.voicing[v].D === q.D && letzte.voicing[v].alt === q.alt) l[1] += d; else low[v].push([t, d, k]); }); letzte = sg; } t += n.dur; }); });
      return m.accomp ? [S, low.A, low.T, low.B] : [S]; });
    window._txt = sc => sc.parts.map(pt => pt.ms.map(m => m.v[0].map(e => (e.ly || [])[0] || '').filter(Boolean).join(' ')).join(' ')).join(' ').replace(/- /g, '').replace(/-/g, '').replace(/\s+/g, ' ').trim();
  });
  const D = path.join(R, 'tests', 'pdf-lesen', 'cases'), L = []; fs.readdirSync(D).forEach(x => { const f = path.join(D, x, 'expected.json'); if (fs.existsSync(f)) (JSON.parse(fs.readFileSync(f)).pieces || []).forEach((q, i) => { if (q.systems && q.systems.length) L.push([x + '#' + i, '%%\n(' + (q.clef || 'c4') + ') ' + q.systems.join('\n')]); }); });
  const schlecht = []; let toene = 0;
  for (const [id, g] of L) for (const art of ['satz', 'pedal', 'melodie']) {
    const r = await p.evaluate(([g, art]) => { try { gregCollapseSections(); gregClear(); clState = {}; clNormalizeState(); clState.accomp = art !== 'melodie'; clState.pedal = art === 'pedal'; gregImportGABCString(g, { quietClef: true }); const o = clBuild(), sc = klAusOrgel(o), a = JSON.stringify(_org(o)), q = JSON.stringify(_kl(sc));
      const silben = [].concat(...o.models.map(m => [].concat(...m.lines))).filter(u => u.kind === 'syl' && u.text).map(u => u.text.replace(/R\/\./g, '℟.').replace(/V\/\./g, '℣.').replace(/_/g, '')), t = _txt(sc).replace(/\s/g, ''), fehlt = silben.filter(s => !t.includes(s.replace(/[\s-]/g, '')));
      const nochmal = JSON.stringify(klNorm(JSON.parse(JSON.stringify(sc)))) === JSON.stringify(sc); return { gleich: a === q, n: (a.match(/\[\d/g) || []).length, fehlt, nochmal, st: Math.max(...sc.voices.map(v => v.st)) + 1, a: a === q ? '' : a.slice(0, 200), q: a === q ? '' : q.slice(0, 200) }; } catch (e) { return { err: e.message }; } }, [g, art]);
    toene += r.n || 0; if (r.err || !r.gleich || r.fehlt.length || !r.nochmal || r.st !== { satz: 2, pedal: 3, melodie: 1 }[art]) schlecht.push([id, art, r]);
  }
  ok(L.length + ' Stücke, mit Begleitsatz, mit Pedalsystem und nur Melodie: ' + toene + ' Töne gleich, Text vollständig', !schlecht.length, schlecht.slice(0, 3));
  // Ablauf in der Oberfläche
  await p.evaluate(() => { gregCollapseSections(); gregClear(); clState = {}; clNormalizeState(); gregImportGABCString('name:Kyrie;\nannotation:VIII;\n%%\n(c4) Ký(f)ri(gfg)e(h) *(,) e(ixhi)lé(hg)i(f)son.(f.) (;) Chrí(h)ste(ghg) e(f)lé(gh)i(g)son.(f.) (::) <i>Ps.</i>() Dó(f)mi(g)nus(h) di(h)xit.(h.) (::)', {}); switchTab('editor'); clState.reg = 'HW: Gedackt 8′'; clRender(); }); await p.waitForTimeout(500);
  const vor = await p.evaluate(() => JSON.stringify(gregBuildStateObject()));
  const klick = () => p.evaluate(() => { document.querySelectorAll('#nt-file-pop').forEach(x => x.remove()); ntFileMenu(document.querySelector('#cl-viewbar .nt-file-btn')); [...document.querySelectorAll('#nt-file-pop button')].find(x => /In «Klassisch»/.test(x.textContent)).click(); });
  await klick(); await p.waitForTimeout(900);
  let s = await p.evaluate(() => ({ tab: _ntTab, t: kl.sc.title, sub: kl.sc.sub, le: kl.sc.le, id: kl.libId, dirty: klIsDirty(), svg: document.querySelectorAll('#kl-score svg .abcjs-notehead').length, bars: kl.sc.parts[0].ms.map(m => m.bar).join(' '), txt: _txt(kl.sc), br: kl.sc.parts[0].ms[0].v[0].filter(e => e.br).length }));
  ok('Datei-Menü öffnet das Stück in «Klassisch», ungespeichert, mit Titel, Registrierung, Strichen, Atemzeichen', s.tab === 'klassisch' && s.t === 'Kyrie' && /Gedackt/.test(s.sub) && /VIII/.test(s.le) && s.id === null && s.dirty && s.svg > 20 && s.bars === '| || |]' && /\* eléison/.test(s.txt) && /Ps\. Dómi/.test(s.txt) && s.br === 1, s);
  ok('Choral und Orgelfassung unverändert', await p.evaluate(() => JSON.stringify(gregBuildStateObject())) === vor);
  const nm = await p.evaluate(() => new Promise(r => { window.prompt = (t, v) => { r(v); return null; }; klSave(); })); ok('Namensvorschlag verschieden vom Choral (überschreibt ihn nicht)', nm === 'Kyrie – Orgelsatz', nm);
  const ed = await p.evaluate(() => { const e = kl.sc.parts[0].ms[0].v[2][0], a = JSON.stringify(kl.sc.parts[0].ms[0].v[3]); klPush(); e.p[0].s++; klChanged(); return { anders: e.p[0].s, bass: JSON.stringify(kl.sc.parts[0].ms[0].v[3]) === a }; }); await p.waitForTimeout(400); ok('einzelne Stimme änderbar', ed.bass);
  await p.evaluate(() => { switchTab('editor'); }); await p.waitForTimeout(300); await klick(); await p.waitForTimeout(400);
  ok('offenes klassisches Stück: zuerst Rückfrage', await p.evaluate(() => document.getElementById('modal-bg').classList.contains('open') && /Klassisch/.test(document.getElementById('modal-body').textContent))); await p.evaluate(() => [...document.querySelectorAll('#modal-btns button')].find(x => x.textContent === 'Abbrechen').click()); await p.waitForTimeout(300);
  ok('Abbrechen lässt es stehen', await p.evaluate(x => kl.sc.parts[0].ms[0].v[2][0].p[0].s === x, ed.anders));
  await p.evaluate(() => { kl.base = klSig(kl.sc); clState.manualAbcAcc = clLast.abc; }); await klick(); await p.waitForTimeout(300); ok('von Hand bearbeiteter Quelltext: Hinweis', /Quelltext/.test(await p.evaluate(() => document.getElementById('modal-body').textContent))); await p.evaluate(() => { closeModal(); clState.manualAbcAcc = null; });
  if (process.env.SHOT) { await p.evaluate(() => switchTab('klassisch')); await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOT }); }
  ok('keine Seitenfehler', !errs.length, errs.slice(0, 4)); await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
