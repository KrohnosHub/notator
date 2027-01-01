// Orgel: «Neuer Akkord ab dieser Note» (Attende Domine) und Text ohne Noten («3x wiederholen», Parce Domine). Build 533, Meldungen Matthias.
// Aufruf: node tests/orgel-menue.test.js (Playwright; braucht abcjs aus npm oder VISUAL_ABCJS)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  if (!abcjs) { console.log('übersprungen (abcjs fehlt)'); process.exit(0); }
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const p = await b.newPage({ viewport: { width: 1500, height: 1100 } }); p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\//, r => /abcjs/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(abcjs) }) : r.abort());
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500); await p.evaluate(() => { try { closeModal(); } catch (e) {} });
  const lade = async (g, w) => { await p.evaluate(([g, w]) => { switchTab('greg'); gregImportGABCString(g, {}); clState.accomp = true; clState.width = w; clState.chordOverrides = {}; clState.chordBreaks = {}; switchTab('classic'); }, [g, w]); await p.waitForTimeout(900); };

  // 1. Neuer Akkord: Achtel vor einer Viertel, das die Automatik dem vorigen Akkord zugeschlagen hat
  await lade('mode: 5;\n%%\n(c4) Ad(e) te,(e) Rex(c) sum(d)me,(de) óm(h)ni(h)um(g) Red(h)ém(fe)ptor,(e.) (;) ó(g)cu(g)los(g) no(g)stros(e.) sub(f)le(g)vá(h)mus(g) flen(fe)tes:(d.) (;) ex(g)áu(h)di,(i) Chri(j)ste,(g.) pre(ed)ces.(c.) (::)', 1230);
  const akk = () => p.evaluate(() => { const o = []; clLast.models[0].lines.flat().filter(u => u.kind === 'syl').forEach(u => u.notes.forEach(n => o.push([u.text, n._seg.notes[0] === n, clChordName(n._seg.chord)]))); return o; });
  const klick = async i => { const q = await p.evaluate(i => { const r = ntPlayMelody(window._clTuneObjs[0])[i].abselem.elemset[0].getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 4]; }, i); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(450); };
  const NO = 16, vor = await akk();
  ok('Ausgangslage: «no-» klingt im vorigen Akkord', vor[NO][0] === 'no' && !vor[NO][1], vor[NO]);
  await klick(NO); await p.click('#cl-chord-menu >> text=✂ Neuer Akkord ab dieser Note', { timeout: 3000 }); await p.waitForTimeout(500);
  const nach = await akk(); ok('«Neuer Akkord ab dieser Note» wirkt', nach[NO][1], nach[NO]);
  const menu = await p.evaluate(() => { const m = document.getElementById('cl-chord-menu'); return m && { t: m.innerText, rot: [...document.querySelectorAll('#cl-score [fill="#ff0000"]')].length }; });
  ok('Menü bleibt für die Wahl offen, Note markiert', menu && /jetzt wählen/.test(menu.t) && /weiterklingen/.test(menu.t) && menu.rot > 0, menu);
  await p.evaluate(() => [...document.querySelectorAll('#cl-chord-menu button')].find(x => x.textContent === 'G-Dur').click()); await p.waitForTimeout(500);
  const g = await akk(); ok('gewählter Akkord steht ab «no-»', g[NO][2] === 'G-Dur' && g[NO][1] && g[NO - 1][2] === vor[NO - 1][2], g.slice(NO - 1, NO + 1));
  // jede Note: Was das Menü anbietet, muss wirken
  const alle = await p.evaluate(() => { clState.chordOverrides = {}; clState.chordBreaks = {}; const bd = () => clBuild().models[0].lines.flat().filter(u => u.kind === 'syl').flatMap(u => u.notes).map(n => [n._anchor, n._seg.notes[0] === n, n._mergeable, n._autoBoundary]);
    const o = []; let z = 0; bd().forEach(([a, st, me, au], i) => { if (st && !me) return; z++; clState.chordBreaks = {}; const v = st ? (au ? false : null) : (au ? null : true); if (v != null) clState.chordBreaks[a] = v; if (bd()[i][1] === st) o.push(a); }); clState.chordBreaks = {}; return { z, o }; });
  ok('jede Note: «Neuer Akkord» und «weiterklingen» wirken (' + alle.z + ')', alle.z > 20 && !alle.o.length, alle);

  // 2. Text ohne Noten: Ziffern am Anfang, Platz in der Zeile
  const PARCE = t => 'mode: 1;\n%%\n(c4) PAr(h\')ce(h) Dó(h\')mi(g)ne,(gf..) (,) par(h\')ce(h) pó(h\')pu(g)lo(gf) tu(gf)o :(ed..) (;) ne(f\') in(e) ae(f\')tér(g)num(h.) i(e\')ra(f)scá(gf)ris(e) no(fe)bis.(d.) (::) ' + t + '()';
  const text = () => p.evaluate(() => { const s = document.querySelector('#cl-score svg'), a = [...s.querySelectorAll('text.abcjs-annotation')].pop(), r = a.getBoundingClientRect(); return { t: a.textContent, ueber: Math.round(r.right - s.getBoundingClientRect().right) }; });
  for (const t of ['3x wiederholen', '3 x wiederholen', '2. Chor singt', '12 mal', '1,5 Takte Pause', '-3', 'Chorus repetit']) { await lade(PARCE(t), 1130); const r = await text(); ok('Text «' + t + '» vollständig', r.t === t, r); }
  for (const t of ['3x wiederholen', 'dreimal wiederholen, jedes Mal etwas höher']) for (const w of [700, 1000, 1060, 1200]) { await lade(PARCE(t), w); const r = await text(); ok('«' + t.slice(0, 14) + '…» passt auf das Blatt (' + w + ' px)', r.t === t && r.ueber <= 0, r); }
  await lade('%%\n(c4) A(f)ve(g) Ma(h)rí(g)a,(f) grá(g)ti(h)a(g) ple(f)na.(f.) (::) Dó(h)mi(h)nus(g) te(f)cum.(f.) (::) alle singen gemeinsam weiter() be(f)ne(g)dí(h)cta(g) tu(f) in(g) mu(h)li(g)é(f)ri(g)bus.(f.) (::)', 900);
  const mitte = await p.evaluate(() => { const a = [...document.querySelectorAll('#cl-score text.abcjs-annotation')].pop().getBoundingClientRect(); return [...document.querySelectorAll('#cl-score text.abcjs-lyric')].map(x => [x.textContent, x.getBoundingClientRect()]).filter(([t, r]) => t.trim() && Math.abs(r.top - a.top) < 6 && r.left < a.right && r.right > a.left).map(x => x[0]); });
  ok('Text mitten im Stück überdeckt keine Silbe', !mitte.length, mitte);
  // 3. Gespeicherte Stücke mit altem Grundton (letzte Note): gleiche Tonhöhe, gleiche gewählte Akkorde nach dem Laden (Build 536, Nos autem)
  const mig = await p.evaluate(async () => {
    const G = 'mode: 4;\n%%\n(c4) Ve(dfe)ni(efgf) no(f)bis(ff.) (,) lux(fh) de(g) cae(gh)lo(g.) (;) et(d) ma(g)ne(g) sem(ixhi)per(h.) (:) ho(g)di(f)e(e.) <i>Ps.</i>(::) Lau(hg)dá(gh)te(h) Dó(h)mi(h)num(h) (::) Ve(dfe)ni.(efgf) (::)';
    const bild = () => { const r = clBuild(), N = r.models[0].lines.flat().filter(u => u.kind === 'syl').flatMap(u => u.notes); return { ton: N.map(n => clSemi(n.pitch.D, n.pitch.alt)).join(), akk: Object.keys(clState.chordOverrides).map(k => { const s = N.map(n => n._seg).find(s => clOvLookup({ [k]: 1 }, s) != null); return s && clChordName(s.chord); }).join(), info: r.info.finalisOrig + r.info.finalisTarget }; };
    switchTab('greg'); gregImportGABCString(G, {}); switchTab('classic');
    const echt = clFinalis; clFinalis = clFinalisLetzte; clState.targetPc = 7; const inf = clBuild().segInfo, K = Object.keys(inf);
    [2, 5, 8].forEach((i, j) => { const c = inf[K[i]].candidates, z = c[c.length - 1]; clState.chordOverrides[K[i]] = j ? { d: z.deg, i: null, x: z.x } : { d: c[0].deg, i: null }; });
    const alt = bild(), st = gregBuildStateObject(); delete st.classic.finV; clFinalis = echt;
    const s1 = JSON.parse(JSON.stringify(st)); gregApplyLoadedState(s1); const neu = bild(), pc = clState.targetPc, diff = ntRecDiff('ch', st, gregBuildStateObject());
    const s2 = gregBuildStateObject(); gregApplyLoadedState(JSON.parse(JSON.stringify(s2))); return { alt, neu, pc, diff, nochmals: bild(), pc2: clState.targetPc };
  });
  ok('älteres Stück: Tonhöhe und gewählte Akkorde bleiben, Grundton jetzt E → F♯', mig.alt.info === 'FG' && mig.neu.info === 'EF♯' && mig.pc === 6 && mig.alt.ton === mig.neu.ton && mig.alt.akk === mig.neu.akk, mig);
  ok('… gilt nicht als Änderung, zweites Laden ändert nichts', !(mig.diff || []).length && mig.pc2 === 6 && mig.nochmals.ton === mig.neu.ton && mig.nochmals.akk === mig.neu.akk, mig);
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
