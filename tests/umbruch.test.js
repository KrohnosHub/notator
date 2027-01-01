// Beschriftungen (ij., Ps., Ant. …) gehen bei einem Zeilenumbruch mit auf die neue Zeile (Build 499, Meldung Matthias, Kyrie VIII).
// Orgel über das echte Menü an der Silbe, Choral über «Zeilenumbruch davor». Aufruf: node tests/umbruch.test.js (abcjs aus npm oder VISUAL_ABCJS)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  const b = await chromium.launch(); let bad = 0;
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\//, r => /abcjs/.test(r.request().url()) && abcjs ? r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(abcjs) }) : r.abort());
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { closeModal(); } catch (e) {} });
  // Choral
  const ch = await p.evaluate(async () => {
    const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), body = () => gregBuildGABC().replace(/^[\s\S]*%%\s*/, '').replace(/\s+/g, ' ').trim();
    gregSetMode('edit');
    for (const m of ['<i>Ps.</i>()', '<i>Ant.</i>()', '<i>ij.</i>()']) {
      gregImportGABCString('%%\n(c4) son.(f) (::) ' + m + ' Cae(f)li(g) (::)', {}); await w(300); const vor = body();
      gregEditEntry(gregEntries.findIndex(e => e.syllable === 'Cae')); await w(100);
      const cb = [...document.querySelectorAll('#greg-edit-pop label')].find(l => /Zeilenumbruch davor/.test(l.textContent)).querySelector('input');
      cb.click(); await w(200); const mit = body(), n = cb.checked;
      gregCloseEditForm(); gregEditEntry(gregEntries.findIndex(e => e.syllable === 'Cae')); await w(100);
      const cb2 = [...document.querySelectorAll('#greg-edit-pop label')].find(l => /Zeilenumbruch davor/.test(l.textContent)).querySelector('input');
      const wieder = cb2.checked; cb2.click(); await w(200);
      o[m] = { mit, n, wieder, zurueck: body() === vor }; gregCloseEditForm();
    }
    return o;
  });
  for (const [m, r] of Object.entries(ch)) ok('Choral ' + m + ': Umbruch vor der Beschriftung, erkannt und entfernbar', r.mit.search(/\([zZ]\)/) >= 0 && r.mit.search(/\([zZ]\)/) < r.mit.indexOf('<i>') && r.wieder && r.zurueck, r);
  // Choral, Umbruch nach Breite und fester Umbruch (Build 534, Meldung Matthias, De ore leonis): ℣. steht immer direkt vor «Et»
  const ver = await p.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)), out = {};
    const G = (m, et) => 'mode: 4;\n%%\n(c4) DE(g) o(g)re(g\') le(e)ó(fe)nis(de..) *(;) Lí(e)be(f)ra(dc) me(df) Dó(dgFE)mi(de)ne.(e.) (::) De(g) o(g)re.(g) ' + m + ' ' + et + '(egjkj) a(j) cór(g\')ni(g)bus(g) u(g)ni(g)cór(j)ni(g)um(g_\') (;) hu(g)mi(g\')li(j)tá(gf)tem(de) me(e!fwgFE)am.(e.) *(::) Lí(e)be(f)ra.(dc) (::) De(g) o(g)re.(g\') (::)';
    for (const [m, et] of [['V/.(::)', 'Et'], ['(::) V/.()', 'Et'], ['<i>Ps.</i>(::)', 'Et'], ['(::) <i>Ps.</i>()', 'Et'], ['(::) <i>ij.</i>()', 'Et'], ['V/.(::z)', 'Et'], ['V/.(::) (z)', 'Et'], ['V/.(::)', 'Et|Mox|Cum']]) {
      gregImportGABCString(G(m, et), {}); const vor = gregBuildGABC(), o = out[m + (et.length > 2 ? ' ' + et : '')] = { n: 0, neueZeile: 0, schlecht: [] };
      for (let br = 480; br <= 1100; br += 12) {
        window._gregForcedCanvasWidth = br; document.querySelectorAll('#greg-svg-wrap svg').forEach(x => x.setAttribute('data-alt', '1')); gregRender();
        for (let i = 0; i < 200; i++) { await w(5); const g = document.querySelector('#greg-svg-wrap svg'); if (g && !g.hasAttribute('data-alt')) break; }
        const t = [...document.querySelectorAll('#greg-svg-wrap svg text')].map(x => [x.textContent.trim(), x.getBoundingClientRect()]);
        const L = t.filter(x => /^(V\.|℣|Ps\.|ij\.)/.test(x[0])), E = t.find(x => x[0] === 'Et'), R = t.find(x => x[0] === 're.'); o.n++;
        const neu = E && R && E[1].top > R[1].top + 30; if (neu) o.neueZeile++;
        if (L.length !== 1 || !E || Math.abs(L[0][1].bottom - E[1].bottom) > 8 || L[0][1].right > E[1].left + 1 || (neu && E[1].left - L[0][1].right > 40)) o.schlecht.push(br);
      }
      o.gleich = gregBuildGABC() === vor;
    }
    window._gregForcedCanvasWidth = null; gregRender(); return out;
  });
  for (const [m, r] of Object.entries(ver)) ok('Choral ' + m + ': Beschriftung immer direkt vor «Et» (' + r.neueZeile + ' von ' + r.n + ' Breiten mit neuer Zeile)', r.neueZeile > 2 && !r.schlecht.length && r.gleich, r);
  // Text ohne Noten nach einem Trennstrich beginnt rechts davon (Build 537, Meldung Matthias, Crucem tuam)
  const txt = await p.evaluate(async () => {
    const o = {}; for (const [m, x] of [['(::) Repetitur: Crucem tuam.()', /^Repetitur/], ['(::) <i>Repetitur:</i> Antiphona.()', /^Repetitur/], ['(:) alle:() nos(g) (::)', /^alle/], ['(::) V/.() nos(g) (::)', /^V\./]]) {
      document.querySelectorAll('#greg-svg-wrap svg').forEach(s => s.setAttribute('data-alt', '1')); gregImportGABCString('%%\n(c4) á(gf)tur(gh) no(g)stri.(e.) ' + m, {}); gregRender();
      for (let i = 0; i < 200; i++) { await new Promise(r => setTimeout(r, 5)); const g = document.querySelector('#greg-svg-wrap svg'); if (g && !g.hasAttribute('data-alt')) break; }
      const t = [...document.querySelectorAll('#greg-svg-wrap svg text')].find(y => x.test(y.textContent.trim())), n = (m[1] === ':' && m[2] === ':') ? 2 : 1, d = [...document.querySelectorAll('#greg-svg-wrap svg .dividerLine')].slice(0, n).pop();
      o[m] = t && d ? Math.round(t.getBoundingClientRect().left - d.getBoundingClientRect().right) : null;
    } return o; });
  ok('Choral: Text ohne Noten steht rechts vom Trennstrich', Object.values(txt).every(x => x != null && x >= 4 && x < 30), txt);
  // Orgel
  if (!abcjs) { console.log('  – Orgel übersprungen (abcjs fehlt)'); }
  else {
    await p.evaluate(() => { gregImportGABCString('name: Kyrie VIII;\n%%\n(c4) KY(f)ri(gh)e(h) e(hvGFE)lé(g)i(g)son.(f.) <i>iij.</i>(::) Chri(h)ste(hvGFE) e(h)lé(g)i(g)son.(f.) <i>ij.</i>(::) Ký(k)ri(j)e(kjh) e(hvGFE)lé(g)i(g)son.(f.) (::)', {}); switchTab('editor'); });
    await p.waitForTimeout(2500);
    const lage = () => p.evaluate(() => { const t = [...document.querySelectorAll('#cl-score svg text')].map(x => ({ t: x.textContent.replace(/[^\p{L}.\-* ]/gu, '').trim(), r: x.getBoundingClientRect() })).filter(x => x.t);
      const f = re => { const x = t.find(y => re.test(y.t)); return x ? { x: Math.round(x.r.left), y: Math.round(x.r.top) } : null; }; return { ij: f(/^ij\./), Ky: f(/^Ký/), Chri: f(/^Chri/) }; });
    for (const art of ['lineBreaks', 'pageBreaks']) {
      await p.evaluate(art => { clState.lineBreaks = {}; clState.pageBreaks = {}; const k = clLast.sylRanges.map(r => r.lb.key).find(k => /\|Ký\|/.test(k)); clState[art][k] = true; clRender(); }, art);
      await p.waitForTimeout(1500);
      const l = await lage();
      ok('Orgel ' + (art === 'lineBreaks' ? 'Zeilenumbruch' : 'Seitenumbruch') + ': «ij.» auf der neuen Zeile direkt vor «Ký»', l.ij && l.Ky && l.Ky.y > l.Chri.y + 40 && Math.abs(l.ij.y - l.Ky.y) < 8 && l.ij.x < l.Ky.x && l.Ky.x - l.ij.x < 60, l);
      if (process.env.SHOT) await (await p.$('#cl-score')).screenshot({ path: process.env.SHOT + '-' + art + '.png' });
    }
  }
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
