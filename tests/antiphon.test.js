// Antiphon mit Versen (Build 532, Meldung Matthias, «Lumen ad revelationem»): Stichwort bleibt beim Vers, Assistent, Wiedergabe der ganzen Antiphon.
// Aufruf: node tests/antiphon.test.js (Playwright; Orgel und Wiedergabe brauchen abcjs aus npm oder VISUAL_ABCJS)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  const b = await chromium.launch(); let bad = 0; const errs = [], SHOT = process.env.SHOT;
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const seite = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route(/^https?:\/\//, r => /abcjs/.test(r.request().url()) && abcjs ? r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(abcjs) }) : r.abort());
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500); await p.evaluate(() => { try { closeModal(); } catch (e) {} gregSetMode('edit'); }); return p; };
  const p = await seite(1300, 1000);
  const lade = async g => { await p.evaluate(g => { switchTab('greg'); gregImportGABCString('%%\n(c3) ' + g, {}); }, g); await p.waitForTimeout(300); };
  const gabc = () => p.evaluate(() => gregBuildGABC().replace(/^[\s\S]*%%\s*/, '').replace(/\s+/g, ' ').trim());
  const auf = async () => { await p.evaluate(() => gregVersesShow()); await p.waitForTimeout(150); return p.evaluate(() => ({ titel: document.getElementById('modal-title').textContent, m: (document.querySelector('input[name="va-m"]:checked') || {}).value, t: (document.getElementById('va-t') || {}).value, nl: (document.getElementById('va-nl') || {}).checked, v: [...document.querySelectorAll('#va-list > div')].map(x => x.textContent) })); };
  const zu = async () => { await p.click('#modal-btns >> text=✓ Übernehmen'); await p.waitForTimeout(300); };
  const ev = g => p.evaluate(g => clParseGabc('%%\n(c3) ' + g).events.map(e => e.k === 'note' ? (e.sylStart ? e.text : '') : e.k === 'bar' ? '|' : e.k === 'brk' ? '/' : (e.alone ? '<' : e.bar ? '[' : '{') + e.text).join(' ').replace(/\s+/g, ' ').trim(), g);

  const ANT = 'LU(h)MEN(g\') *() ad(e) re(g\')ve(h)la(f)ti(e)ó(f)nem(e.) (;) Is(g\')ra(f)el.(e.) (::) ', N = 12;   // Silben/Noten der Antiphon
  const V = ['<i>Cant.</i>() Nunc(e) di(f)mít(h)tis,(h.) *(:) in(h) pa(f)ce.(e.) (::) ', 'Qui(e)a(f) vi(h)dé(h)runt(h.) *(:) tu(f)um.(e.) (::) ', 'Gló(e)ri(f)a,(h.) *(:) San(f)cto.(e.) (::) '];
  const LUMEN = ANT + V[0] + 'Lu(h)men.(g\') *(::z) ' + V[1] + 'Lumen.(h+) (z) ' + V[2] + 'Lumen.(h+)';

  // Orgel-Textzeile: Stichwort beim Vers, echte Beschriftungen weiterhin vor der nächsten Silbe
  let r = await ev('pa(f)ce.(e.) (::) (h+) Lumen.() (z) Quod(h) (::)'); ok('«Lumen.» bleibt vor dem Zeilenumbruch', /\| <Lumen\. \/ Quod/.test(r), r);
  for (const l of ['<i>Ps.</i>()', '<i>Cant.</i>()', 'Ant.()', 'V/.()', '<i>iij.</i>()', '2.()', '<i>Ps.</i> 94.()']) { r = await ev('pa(f)ce.(e.) (::) ' + l + ' (z) Quod(h) (::)'); ok('Beschriftung ' + l + ' geht mit der nächsten Silbe', !/</.test(r), r); }
  r = await ev('Lu(h)men.(g) *(::) (z) Qui(e)a(f) (::)'); ok('«Lumen. *» vor dem Doppelstrich: Stern bleibt beim Stichwort', /men\. <\* \| \/ Qui/.test(r), r);
  r = await ev('Dó(h)mi(h)ne,(h.) *(:) se(h) (::)'); ok('Stern in der Versmitte wie bisher', /\[\* \| se/.test(r), r);

  // Assistent erkennt den Aufbau
  await lade(LUMEN); let d = await auf();
  ok('als Antiphon mit 3 Versen erkannt', /Antiphon/.test(d.titel) && d.m === 'kurz' && d.t === 'Lumen.' && d.nl && d.v.length === 3 && /Nunc dimíttis, in pace\./.test(d.v[0]) && d.v.every(x => /✓ Stichwort/.test(x)), d);
  if (SHOT) await p.screenshot({ path: SHOT + '-dialog.png' });
  const g0 = await gabc(); await zu(); ok('unverändert übernommen: Stück bleibt gleich', await gabc() === g0, [g0, await gabc()]);
  // ganze Antiphon ausschreiben, zurück zum Stichwort
  await auf(); await p.check('input[value="voll"]'); await zu(); let g = await gabc();
  ok('ausgeschrieben: nach jedem Vers, ohne Stern, «Lu-men»', (g.match(/Lu\(h\)men\(g'\) ad\(e\)/g) || []).length === 3 && !/Lumen\./.test(g) && (g.match(/LU\(h\)MEN/g) || []).length === 1 && g.split('(::)').length - 1 === 7, g);
  if (SHOT) { await p.screenshot({ path: SHOT + '-voll.png' }); }
  d = await auf(); ok('wieder geöffnet: ganze Antiphon erkannt', d.m === 'voll' && d.v.length === 3 && d.v.every(x => /ganze Antiphon/.test(x)), d);
  await p.check('input[value="kurz"]'); await zu(); g = await gabc();
  ok('zurück zum Stichwort mit Custos', (g.match(/Lumen\.\(\) \(h\+\)/g) || []).length === 3 && !/Lu\(h\)men/.test(g), g);
  await auf(); await p.uncheck('#va-nl'); await zu(); g = await gabc(); ok('fortlaufend: Doppelstrich zwischen Stichwort und nächstem Vers', !/\([zZ]\)/.test(g) && (g.match(/Lumen\.\(\) \(h\+\) \(::\)/g) || []).length === 2, g);
  d = await auf(); ok('… weiterhin erkannt', d.v.length === 3 && !d.nl && d.v.every(x => /Stichwort/.test(x)), d);
  await p.click('.va-del[data-i="1"]'); await p.fill('#va-t', 'Lumen ad.'); await zu(); g = await gabc(); ok('Vers entfernt, Stichwort geändert', !/vi\(h\)/.test(g) && (g.match(/Lumen ad\.\(\)/g) || []).length === 2, g);
  await p.evaluate(() => gregUndo()); ok('ein Schritt rückgängig', /vi\(h\)/.test(await gabc()), await gabc());
  // ohne Stichwort: über den Knopf im Strophen-Dialog, Stichwort wird vorgeschlagen
  await lade(ANT + V[0] + V[1] + V[2]); d = await auf(); ok('ohne Stichwort: Strophen-Dialog mit Knopf', /Strophen/.test(d.titel) && await p.isVisible('#vs-ant'), d);
  await p.click('#vs-ant'); await zu(); g = await gabc(); ok('Stichwort vorgeschlagen und gesetzt', (g.match(/Lumen\.\(\) \(h\+\)/g) || []).length === 3, g);
  // keine falschen Treffer
  for (const [n, s] of [['Strophenlied', 'Pu(d)er(f) na(f)tus.(e.) (::) Hic(d) ja(f)cet.(e.) (::)'], ['Kyrie', 'Ký(f)ri(g)e(h) e(g)lé(f)i(f)son.(e.) iij.() (::) Chri(h)ste(g) e(g)lé(f)i(f)son.(e.) (::) Ký(f)ri(g)e(h) e(g)lé(f)i(f)son.(e.) (::)'],
    ['gleicher Textanfang, andere Töne', 'A(f)gnus(g) De(h)i(g) qui(f) (::) no(f)bis(e) (::) A(h)gnus(i) De(h)i(g) (::)'], ['Agnus dreimal', 'A(f)gnus(g) De(h)i,(g) mi(f)se(e)ré(f)re.(e) (::) A(f)gnus(g) De(h)i,(g) do(f)na(e) pa(f)cem.(e) (::)']]) {
    await lade(s); const x = await p.evaluate(() => [!!gregAntAuto() && gregAntAuto().verses.some(v => v.cue.k !== 'v'), !!ntAntPlan(gregBuildGABC())]); ok('kein Stichwort: ' + n, !x[0] && !x[1], x);
  }
  // Build 541: Modus I mit Psalmversen – das b der Mediante macht die Antiphon nicht äolisch (NOH: Pueri Hebraeorum auf F mit 3♭)
  { const A = 'PÚ(d)e(f)ri(dc) He(f)bræ(g)ó(fh)rum.(d.) (::) ', B = 'Et(h) fun(h)dá(ixi)vit(h) é(g)um:(h.) *(:) præ(h)pa(h)rá(g)vit(f) é(gh)um.(gf..) (::) Púeri.(d+) (z) ', vz = (m, a) => p.evaluate(g => { const q = clParseGabc(g); return clBaseKeyFifths(g, q); }, (m ? 'mode:' + m + ';\n' : '') + '%%\n(c4) ' + a + B + B + B + B + a);
    r = [await vz(1, A), await vz(1, A.replace('bræ(g)', 'bræ(ixi)')), await vz(2, A), await vz(0, A)];
    ok('Modus I, b nur in den Versen: dorisch; b auch in der Antiphon, Modus II oder ohne Angabe: 1♭', JSON.stringify(r) === '[0,-1,-1,-1]', r); }
  // Wiedergabe
  if (!abcjs) console.log('  – Wiedergabe übersprungen (abcjs fehlt)');
  else {
    await p.evaluate(() => new Promise(r => clEnsureAbcjs(r)));
    const plan = ab => p.evaluate(ab => { const a = ntAntPlan(gregBuildGABC()), s = a.schreiben(ab), x = clParseGabc(s.gabc), o = clParseGabc(gregBuildGABC()).events.filter(e => e.k === 'note'); const e = x.events.filter(e => e.k === 'note'); return { raw: x.rawNotes, back: Array.from({ length: x.rawNotes }, (_, k) => s.back(k)), gleich: e.every(q => { const z = o.find(y => y.src === s.back(q.src)); return z && z.D === q.D && z.dur === q.dur; }) }; }, ab);
    await lade(LUMEN); const ganz = Array.from({ length: N }, (_, i) => i), reihe = (a, n) => Array.from({ length: n }, (_, i) => a + i);
    const soll = [...ganz, ...reihe(N, 7), ...ganz, ...reihe(N + 9, 7), ...ganz, ...reihe(N + 16, 5), ...ganz];   // Verse 7, 7, 5 Noten; «Lu-men» = 2
    r = await plan(0); ok('Choral: Antiphon, Vers, Antiphon, Vers …', JSON.stringify(r.back) === JSON.stringify(soll) && r.gleich, [r, soll]);
    r = await plan(N + 9); ok('Choral ab Vers 2', JSON.stringify(r.back) === JSON.stringify(soll.slice(2 * N + 7)) && r.gleich, r);
    r = await plan(N + 7); ok('Choral ab dem Stichwort mit Noten: ganze Antiphon', JSON.stringify(r.back) === JSON.stringify(soll.slice(N + 7)), r);
    r = await plan(N + 11); ok('Choral mitten im Vers', JSON.stringify(r.back) === JSON.stringify(soll.slice(2 * N + 9)), r);
    await p.evaluate(() => { clState.accomp = true; clState.chordOverrides = {}; switchTab('classic'); }); await p.waitForTimeout(1500);
    const q = await p.evaluate(() => { const g = clCollectGabc(true)[0].gabc, q = ntPlaySeq(clBuild({ playRests: true }).models[0], g, window._clTuneObjs[0]), mel = ntPlayMelody(window._clTuneObjs[0]); return { k: q.events.map(e => e.k), t: q.events.map(e => e.t), st: q.stelle(mel[19]), v2: q.stelle(mel[21]), bass: q.tracks.length, loch: q.tracks[3].reduce((s, x, i, l) => i ? Math.max(s, x.start - l[i - 1].end) : 0, 0) }; });
    ok('Orgel: gleiche Reihenfolge', JSON.stringify(q.k) === JSON.stringify(soll) && q.bass === 4, [q.k, soll]);
    ok('Orgel: Zeiten steigen, kurze Pause vor jeder Antiphon', q.t.every((x, i) => !i || x > q.t[i - 1]) && q.loch > 0 && q.loch <= 3, q);
    ok('Orgel: Klick aufs Stichwort → ganze Antiphon, Klick auf Vers 2 → Vers 2', q.st === q.t[N + 7] && q.v2 === q.t[2 * N + 7], q);
    if (SHOT) await (await p.$('#cl-score')).screenshot({ path: SHOT + '-orgel.png' });
    await auf(); await p.uncheck('#va-rep'); await zu(); ok('Schalter aus: wie gedruckt, im Stück gespeichert', await p.evaluate(() => !ntAntPlan(gregBuildGABC()) && /notator-antiphon-repeat: off/.test(gregBuildGABC()) && /antiphon-repeat: off/.test(JSON.stringify(gregBuildStateObject()))));
    // Mitlesen im Choral: jede gespielte Note findet ihren gedruckten Kopf
    await lade(LUMEN); const f = await p.evaluate(() => { const g = gregBuildGABC(), s = ntAntPlan(g).schreiben(0), it = { gabc: s.gabc, g0: g, antBack: s.back, antRaw: ntAntPlan(g).raw }, m = clGabcToAbc([it], { targetPc: null, octave: 0, accomp: false, charsPerLine: 400, playRests: true }), o = ABCJS.renderAbc('*', m.abc)[0], fo = ntChoralFollow(o, m.models[0], [it]), all = ntChoralNoteEls(0); return fo && ntPlayMelody(o).map(el => all.indexOf(fo(el.startChar)[0])); });
    ok('Choral: Mitlesen springt zur Antiphon zurück', JSON.stringify(f) === JSON.stringify(soll), f);
  }
  // Handy: Dialog passt in die Breite
  for (const w of [412, 360]) { const h = await seite(w, 800); await h.evaluate(g => { gregImportGABCString('%%\n(c3) ' + g, {}); gregVersesShow(); }, LUMEN); await h.waitForTimeout(300);
    const u = await h.evaluate(() => [...document.querySelectorAll('#modal-body *, #modal-btns *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length); if (SHOT) await h.screenshot({ path: SHOT + '-' + w + '.png' }); ok('Dialog bei ' + w + ' px ohne Überlauf', u === 0, u); await h.close(); }
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
