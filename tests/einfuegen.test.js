// Einfügen an beliebiger Stelle (Build 448): Einfügemarke, Notizanker, Neumentyp aus dem Tonverlauf,
// Export ergänzter Töne. Aufruf: node tests/einfuegen.test.js (nur Playwright nötig)
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.route(/^https?:\/\//, r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await p.waitForTimeout(2500);
  const res = await p.evaluate(() => {
    const out = [];
    const ok = (name, cond, info) => out.push([name, !!cond, info || '']);
    const seq = () => gregEntries.map(e => e.type === 'note' ? (e.syllable || '·') + '(' + e.pitches.join('') + ')' : e.type === 'divisio' ? '(' + e.div + ')' : e.type).join(' ');
    gregImportGABCString('%%\n(c4) a(f) b(g) c(h) (::)', {deferRender: true});
    gregEntries.push({type: 'comment', text: 'N', anchorNoteIdx: 2});               // Notiz an «c»
    window._gregInsAt = null;
    gregAddEntries({type: 'divisio', div: ';'});
    ok('ohne Marke am Ende', /\(::\) \(;\)$/.test(seq().replace(/ comment/, '')), seq());
    gregEntries.pop();
    gregInsSet(1);                                                                   // nach «a»
    gregAddEntries({type: 'note', syllable: 'x', neume: 'punctum', pitches: ['j']});
    gregAddEntries({type: 'note', syllable: 'y', neume: 'punctum', pitches: ['i']});
    ok('Marke rückt weiter', seq().startsWith('a(f) x(j) y(i) b(g)'), seq());
    ok('Notizanker mitverschoben', gregEntries.find(e => e.type === 'comment').anchorNoteIdx === 4, gregEntries.find(e => e.type === 'comment').anchorNoteIdx);
    gregInsClear(true);
    ok('Marke aufgehoben', window._gregInsAt === null);
    ok('Neumentyp aus Verlauf', gregNeumeFromPitches(['g', 'h']) === 'podatus' && gregNeumeFromPitches(['h', 'g', 'h']) === 'porrectus' &&
      gregNeumeFromPitches(['f', 'g', 'f']) === 'torculus' && gregNeumeFromPitches(['h', 'g', 'f', 'e']) === 'climacus');
    gregEntries = [{type: 'note', syllable: 'a', neume: 'punctum', pitches: ['f', 'g'], wordEnd: true}];
    ok('ergänzte Töne nicht verloren', /a\(fg\)/.test(gregBuildGABC()), gregBuildGABC().replace(/^[\s\S]*?%%\s*/, ''));
    return out;
  });
  // «Text zuerst» (Build 464): Einfügen vor dem Ende nimmt nicht die nächste Silbe aus dem Text, eine getippte schon
  await p.evaluate(() => { try { closeModal(); } catch (e) {} gregImportGABCString('%%\n(c4) a(f) b(g) c(h)', {}); window._gregTextQ = {syls: [{t: 'd'}, {t: 'e', we: true}], pos: 0}; gregTextQueueFill(); });
  await p.waitForTimeout(400);
  const bx = await p.evaluate(() => { const r = [...document.querySelectorAll('svg')].find(x => x.onclick).getBoundingClientRect(); return {x: r.x + r.width * 0.8, y: r.y + r.height * 0.45}; });
  const klick = async () => { await p.mouse.click(bx.x, bx.y); await p.waitForTimeout(300); };
  const tq = () => p.evaluate(() => gregEntries.filter(e => e.type === 'note').map(e => e.syllable || '·').join(' ') + ' | ' + gregTextQueue().pos);
  await p.evaluate(() => gregInsSet(1)); await klick();
  res.push(['Text zuerst: Einfügen ohne Text-Silbe', (await tq()) === 'a · b c | 0', await tq()]);
  await p.evaluate(() => { document.getElementById('greg-syllable').value = 'X'; }); await klick();
  res.push(['Text zuerst: getippte Silbe beim Einfügen', (await tq()) === 'a · X b c | 0', await tq()]);
  await p.evaluate(() => gregInsClear(true)); await klick();
  res.push(['Text zuerst: am Ende nächste Silbe', (await tq()) === 'a · X b c d | 1', await tq()]);
  // Build 469: von Hand ergänzte silbenlose Neume (ohne mappingIdx) hinter eingelesener Silbe → «/» statt eigener Gruppe «(f)»
  const mix = await p.evaluate(() => { gregImportGABCString('%%\n(c4) le(fe) lú(fh)', {});
    const i = gregEntries.findIndex(e => e.syllable === 'le');
    gregEntries.splice(i + 1, 0, {type: 'note', syllable: '', neume: 'punctum', pitches: ['f']});
    return gregBuildGABC().replace(/^[\s\S]*%%\s*/, '').trim(); });
  res.push(['Handneume hinter eingelesener Silbe', /le\(fe\/f\)/.test(mix), mix]);
  await b.close();
  let bad = 0;
  for (const [n, pass, info] of res) { if (!pass) bad++; console.log((pass ? 'ok      ' : 'FEHLER  ') + n + (pass ? '' : '  ' + info)); }
  if (errs.length) { bad += errs.length; console.log('Seitenfehler: ' + errs.join(' | ')); }
  console.log(bad ? bad + ' Fehler' : 'Alles ok.');
  process.exit(bad ? 1 : 0);
})();
