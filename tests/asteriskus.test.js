// Asteriskus am Ende der Intonation: Schalter «* mit Atempause» in der Orgelansicht (Build 529, Meldung Matthias, Cogitatiónes Cordis).
// Aufruf: node tests/asteriskus.test.js (abcjs aus npm oder VISUAL_ABCJS; ohne abcjs nur die Regeln)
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
  const COG = 'name: Cogitationes;\nmode: 5;\n%%\n(c3) CO(d)gi(f)ta(hh)ti(h)ó(hi)nes(h) * Cor(hih/hg)dis(ef) e(hig)jus(gf..) (;) in(d) ge(e)ne(f)ra(f)ti(f)ó(f!gwh)ne(hh) (,) et(h) ge(hf)ne(g)ra(hi) (::)';
  // Strichfolge: N = Silbenbeginn, «'» = Atemzeichen vom Asteriskus, sonst die gedruckten Striche
  const folge = g => p.evaluate(g => clParseGabc(g, { starBar: true }).events.map(e => e.k === 'bar' ? (e.star ? "'" : { minima: ',', minor: ';', maior: ':', finalis: '|' }[e.t]) : e.k === 'note' && e.sylStart ? 'N' : '').join(''), g);
  const F = [
    ['Intonation ohne Strich', '(c4) Co(d)nes(f) * Cor(h)dis(g) (;) in(f) (::)', "NN'NN;N|"],
    ['mit Viertelstrich davor: nichts doppelt', '(c4) nus(f.) (,) * di(h)xit(g) (::)', 'N,NN|'],
    ['«*» am halben Strich', '(c4) xi(f.) *(;) et(h) (::)', 'N;N|'],
    ['«*» in eigener Gruppe', '(c4) nus(f) *() di(h)xit(g) (::)', "N'NN|"],
    ['«*» kursiv in eigener Gruppe', '(c4) nus(f) <i>*</i>() di(h) (::)', "N'N|"],
    ['«*» an der Silbe davor', '(c4) Co(d)nes *(fg) Cor(h) (::)', "NN'N|"],
    ['Wiedereinsatz des Chors vor dem Schluss: nichts', '(c4) Al(d)le(f) * ia(g) (:) pe(f)dum(g) * tu(h)o(g)rum(f) (::)', "NN'N:NNNNN|"],
    ['nach halbem Strich: nichts', '(c4) Di(d)xit(f) (;) pe(f)dum(g) * tu(h) (::)', 'NN;NNN|'],
    ['Viertelstrich innerhalb der Intonation stört nicht', '(c4) Di(d)xit(f) (,) me(f) * tu(h) (::)', "NN,N'N|"],
    ['«**»: nichts', '(c4) re(d)em(f) ** sem(h)pi(g) (::)', 'NNNN|'],
    ['nach Doppelstrich gilt es wieder (Agnus)', '(c4) A(d)gnus(f) * qui(h) (::) A(d)gnus(f) * qui(h) (::)', "NN'N|NN'N|"],
    ['«*» ganz am Anfang: nichts', '(c4) * Cor(h)dis(g) (::)', 'NN|'],
  ];
  for (const [n, g, want] of F) { const r = await folge('%%\n' + g); ok(n, r === want, r); }
  const acc = await p.evaluate(() => { const f = o => clParseGabc('%%\n(c4) a(ixi)b(i) * c(i) (,) d(i) (::)', Object.assign({ flatToBar: true }, o)).events.filter(e => e.k === 'note').map(e => e.alt).join(); return [f({}), f({ starBar: true })]; });
  ok('♭ gilt über das Atemzeichen hinweg (kein gedruckter Strich)', acc[0] === '-1,-1,-1,0' && acc[0] === acc[1], acc);
  if (!abcjs) console.log('  – Orgel übersprungen (abcjs fehlt)');
  else {
    await p.evaluate(g => { gregImportGABCString(g, {}); clState.accomp = true; switchTab('classic'); }, COG); await p.waitForTimeout(2500);
    const st = () => p.evaluate(() => { const x = document.getElementById('cl-star-btn'), m = clLast.models[0], n = m.lines.flat().filter(u => u.kind === 'syl').flatMap(u => u.notes);
      const seq = ntPlaySeq(clBuild({ playRests: true }).models[0], clCollectGabc(true)[0].gabc);
      return { da: x.style.display !== 'none', t: x.textContent, atem: (clLast.abc.match(/!breath!/g) || []).length, gabc: gregBuildGABC(), anker: n.map(a => a._anchor).join(), zeit: seq.events.map(e => e.t) }; });
    const a = await st(); await p.evaluate(() => document.getElementById('cl-star-btn').click()); await p.waitForTimeout(1200); const c = await st();
    if (process.env.SHOT) await (await p.$('#cl-score')).screenshot({ path: process.env.SHOT });
    ok('Knopf da, Vorgabe ohne Pause', a.da && /ohne/.test(a.t) && a.atem === 1, a);
    ok('eingeschaltet: ein Atemzeichen mehr', /mit/.test(c.t) && c.atem === 2, c);
    ok('Choral unverändert, Anker der Akkorde bleiben', a.gabc === c.gabc && a.anker === c.anker);
    const d = c.zeit.map((t, i) => t - a.zeit[i]), i = d.findIndex(x => x > 0);
    ok('Wiedergabe: ab «Cor-» zwei Achtel später, davor gleich', i === 7 && d.slice(i).every(x => x === 2), { i, d });
    const lad = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(gregBuildStateObject())); clState.starBar = false; gregApplyLoadedState(s); return clState.starBar; });
    ok('wird mit dem Stück gespeichert', lad === true, lad);
    await p.evaluate(() => { gregImportGABCString('%%\n(c4) nus(f.) (,) * di(h)xit(g) (::)', {}); switchTab('classic'); clRender(); }); await p.waitForTimeout(1200);
    ok('Knopf fehlt, wenn schon ein Strich steht', await p.evaluate(() => document.getElementById('cl-star-btn').style.display === 'none'));
  }
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
