// Wiedergabe (Build 506, Meldung Matthias, «Dies sanctificatus»): «jvv»/«jss» sind zwei Töne (doppelte Länge); im Choral wird die gespielte Note markiert.
// Aufruf: node tests/mitlesen.test.js (Playwright + abcjs; Klänge sind durch Attrappen ersetzt, der Ton selbst wird nicht geprüft)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  if (!abcjs) { console.log('abcjs fehlt (npm install --no-save abcjs@6.7.1 oder VISUAL_ABCJS) – übersprungen'); return; }
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } }); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/^https?:\/\//, r => /abcjs/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(abcjs) }) : r.abort());
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { closeModal(); } catch (e) {} return new Promise(r => clEnsureAbcjs(r)); });

  // Dauer in Achteln
  const dauer = g => p.evaluate(g => clParseGabc('%%\n(c4) ' + g).events.filter(e => e.k === 'note').map(e => e.dur + 'x' + e.srcN).join(' '), g);
  for (const [g, soll] of [['a(jvv)', '2x2'], ['a(jvvIHGE)', '2x2 1x1 1x1 1x1 1x1'], ['a(jvv.)', '3x2'], ['a(jss)', '2x2'], ['a(jsss)', '3x3'], ['a(jvjv)', '2x2'], ['a(jv)', '1x1'], ['a(js)b(js)', '1x1 1x1'], ['a(hjss)', '1x1 2x2'], ['a(jjvv)', '3x3'], ['a(j/j)', '1x1 1x1']])
    { const ist = await dauer(g); ok(g + ' → ' + soll, ist === soll, ist); }

  // Episemata: gehäuft hinter der letzten Note gelten sie auch für die Noten davor, wie im Choral (Build 526, Vidérunt omnes «De-i»)
  const epis = g => p.evaluate(g => { gregImportGABCString('%%\n(c4) ' + g + ' (::)'); const ch = gregEntries.filter(e => e.type === 'note').flatMap(e => e.notes.map(n => n.episema ? 1 : 0)).join('');
    return [ch, clParseGabc('%%\n(c4) ' + g + ' (::)').events.filter(e => e.k === 'note').map(e => e.ten ? 1 : 0).join('')]; }, g);
  for (const [g, soll] of [['De(f_d/fvEC/fhg___)', '10000111'], ['a(fhg__)', '011'], ['a(fhg_)', '001'], ['a(d_[oh:h]e_[oh:h]d_[oh:h])', '111'], ['a(f//gh___)', '011'], ['a(f!gh___)', '011'], ['a(fg/h__)', '001'], ['a(gh_0__)', '11'], ['a(gh!ivHG__)', '00011']])
    { const r = await epis(g); ok('Episema ' + g + ' → ' + soll, r[0] === soll && r[1] === soll, r); }
  { const r = await p.evaluate(() => /\(F2A2G2\) F /.test(clGabcToAbc([{ gabc: '%%\n(c4) De(fhg___) i(f) (::)' }], { accomp: false }).abc)); ok('… und stehen in der Orgel als Viertel', r, r); }

  // gespielte Note → Nummer des Notenkopfs im Bild (ohne Ton)
  await p.evaluate(() => { window._run = ntPlayRun; ntPlayRun = t => { window._t = t; }; });
  const lade = async g => { await p.evaluate(g => { ntPlayStop(); if (window._gregMultiSection) gregCollapseSections(); gregImportGABCString('%%\n' + g); }, g); await p.waitForTimeout(400); };
  const folge = idx => p.evaluate(async idx => {
    if (idx == null) ntPlayToggle('greg'); else ntPlayFromChoralEntry(idx);
    await new Promise(r => setTimeout(r, 200));
    const n = (window._gregMultiSection ? gregSections.map((_, i) => i) : [0]).map(i => ntChoralNoteEls(i));
    return window._t.map(t => t.els ? ntPlayMelody(t.obj).map(el => t.els(el.startChar).map(x => { const s = n.findIndex(l => l.includes(x)); return (n.length > 1 ? s + ':' : '') + n[s].indexOf(x); }).join('+')).join(' ') : 'ohne').join(' | ');
  }, idx);
  await lade('(c4) su(hh)per(gh) ter(ihi)ram.(jvvIHGE/fgwhg.) (::)');
  let f = await folge(); ok('Reihenfolge, Bivirga und Porrectus', f === '0+1 2 3 4 5+4 6 7+8 9 10 11 12 13 14 15 16', f);
  const i = await p.evaluate(() => gregEntries.findIndex(e => /^ter/.test(e.syllable || ''))); f = await folge(i);
  ok('ab Stelle', f.startsWith('4 5+4 6 7+8'), f);
  await lade('(c4) A(f)ve.(g) (::) Pu|Hic|Lau(d)er|ja|dé(f)na|cet|tur(g)tus,|hic,|nunc,(e) (;) a|a|a(h)men.|men.|men.(g.) (::)');
  f = await folge(); ok('Strophen untereinander: springt je Strophe zurück', f === '0 1 2 3 4 5 6 7 2 3 4 5 6 7 2 3 4 5 6 7', f);
  await lade('(c4) A(f)ve.(gh) (::)'); await p.evaluate(() => { gregAddSection(); gregImportGABCString('%%\n(c3) (ix)O(ih)ra.(g_f) (`) pro(fgf) no(f)bis.(ff.) (::)'); }); await p.waitForTimeout(600);
  f = await folge(); ok('zwei Abschnitte, mit b, Virgula und Tonwiederholung', f === '0:0 0:1 0:2 | 1:0 1:1 1:2 1:3 1:4 1:5 1:6 1:7 1:8+1:9', f);
  const vis = await p.evaluate(async () => { gregSections[0].hidden = true; gregRenderAllSections(); await new Promise(r => setTimeout(r, 300)); return true; });
  f = await folge(); ok('ausgeblendeter Abschnitt stört nicht', vis && / \| 1:0 /.test(f), f);

  // echter Ablauf mit Attrappe statt Klang: Markierung erscheint, wandert, verschwindet; Zeichenfläche scrollt mit
  await lade('(c4) ' + 'A(fgh)ve(ih) ma(gf)rí(gh)a,(g.) (;) '.repeat(24) + 'A(f)men.(f.) (::)');
  await p.evaluate(() => { gregSetMode('details'); ntPlayRun = window._run; ntKlangLaden = ac => Promise.resolve({ buf: ac.createBuffer(1, 4410, 44100), ls: 0, le: 0.1 });
    localStorage.setItem('notatorPlay', JSON.stringify({ tempo: 2400, instr: 19 })); window._seen = new Set(); const w = document.getElementById('greg-canvas-wrap'); w.scrollTop = 0;
    new MutationObserver(() => { const a = ntChoralNoteEls(0); document.querySelectorAll('#greg-svg-wrap .nt-playing').forEach(x => window._seen.add(a.indexOf(x))); window._max = Math.max(window._max || 0, w.scrollTop); }).observe(document.getElementById('greg-svg-wrap'), { subtree: true, attributes: true, attributeFilter: ['class'] }); ntPlayToggle('greg'); });
  await p.waitForTimeout(6000);
  const lauf = await p.evaluate(() => { const el = document.querySelector('#greg-svg-wrap .nt-playing'), w = document.getElementById('greg-canvas-wrap'); const r = { n: window._seen.size, el: !!el, farbe: el && getComputedStyle(el).fill, max: window._max, hoch: w.scrollHeight - w.clientHeight }; ntPlayStop(); r.weg = !document.querySelector('.nt-playing'); return r; });
  ok('Markierung wandert, rot, endet beim Stoppen', lauf.n > 40 && (!lauf.el || /192, 57, 43/.test(lauf.farbe)) && lauf.weg, lauf);
  ok('Blatt scrollt mit', lauf.hoch < 50 || lauf.max > 50, lauf);
  if (errs.length) { bad++; console.log('  ✗ Seitenfehler: ' + errs.join(' | ')); }
  console.log(bad ? bad + ' FEHLER' : 'Alles ok.'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('Abbruch:', e.message); process.exit(1); });
