// Psalmton-Assistent (Build 503, Wunsch Matthias, «Tui sunt caeli»): von Hand gesetzte Kopffelder bleiben beim Übernehmen, leere werden gefüllt.
// Bedient den Dialog. Aufruf: node tests/psalmton-kopf.test.js (nur Playwright)
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } }); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500);
  const neu = async () => { await p.evaluate(() => { try { closeModal(); } catch (e) {} ntMarkClean(); ntNewPiece(); gregSetMode('details'); }); await p.waitForTimeout(300); };
  const kopf = () => p.evaluate(() => { const v = id => document.getElementById(id).value; return { t: v('greg-title'), u: v('greg-subtitle'), a: v('greg-annotation'), k: v('greg-commentary'), c: gregClefVal, dc: document.getElementById('greg-dropcap').checked, dc2: document.getElementById('greg-dropcap2').checked, n: gregEntries.filter(e => e.type === 'note').length, mode: /mode: (\S+?);/.exec(gregHdrExtra + ';') ? /mode: ([^;]+)/.exec(gregHdrExtra)[1] : '' }; });
  const setze = async (o, ziel) => {
    await p.evaluate(() => ntPsalmToneShow()); await p.waitForTimeout(200);
    const vorher = await p.evaluate(() => ({ t: document.getElementById('pt-title').value, c: document.getElementById('pt-clef').value }));
    await p.selectOption('#pt-kind', o.kind || ''); await p.selectOption('#pt-tone', o.tone); if (o.title != null) await p.fill('#pt-title', o.title);
    await p.fill('#pt-text', 'Tui sunt caeli, et tua est terra: * justítia et judícium praeparátio sedis tuae.');
    await p.click('#modal-btns >> text=♫ Noten setzen'); await p.waitForTimeout(300);
    if (ziel) { await p.click('#modal-btns >> text=' + ziel); await p.waitForTimeout(300); const w = p.locator('#modal-btns >> text=Verwerfen und fortfahren'); if (await w.count()) { await w.click(); await p.waitForTimeout(300); } }
    await p.waitForTimeout(300); return vorher;
  };
  await neu(); await setze({ kind: 'introit', tone: '1' }); let k = await kopf();
  ok('leeres Stück: Assistent füllt Titel, Ton und Schlüssel', k.t === 'Psalm' && k.a === '1' && k.c === 'c4' && k.n > 10 && !k.dc, k);
  await setze({ kind: 'introit', tone: '8' }, '⟲ Noten'); k = await kopf();
  ok('nochmals mit anderem Ton: eigene Angaben des Assistenten werden angepasst', k.a === '8' && k.mode === '8', k);

  await neu(); await p.fill('#greg-title', 'Tui sunt caeli'); await p.fill('#greg-subtitle', 'Weihnachtsmesse (Tag), Offertorium\n2. Zeile: x'); await p.fill('#greg-commentary', 'Ps. 88');
  let v = await setze({ kind: 'introit', tone: '1' }); k = await kopf();
  ok('Titel, Untertitel, Kommentar bleiben; Ton und Schlüssel gefüllt', v.t === 'Tui sunt caeli' && k.t === v.t && k.u === 'Weihnachtsmesse (Tag), Offertorium\n2. Zeile: x' && k.k === 'Ps. 88' && k.a === '1' && k.c === 'c4', { v, k });
  await setze({ kind: 'introit', tone: '6' }, '⟲ Noten'); k = await kopf();
  ok('Noten ersetzen: Titel usw. bleiben, Ton passt', k.t === 'Tui sunt caeli' && k.k === 'Ps. 88' && k.a === '6', k);
  await setze({ kind: 'introit', tone: '6', title: 'Psalm 88' }, '⟲ Noten'); k = await kopf();
  ok('Titel im Assistenten geändert: gilt', k.t === 'Psalm 88', k);

  await neu(); await p.fill('#greg-annotation', 'Off.\nI'); await p.selectOption('#greg-clef-sel', 'c3'); await p.selectOption('#greg-clef-sel', 'c2'); await p.evaluate(() => { const d = document.getElementById('greg-dropcap'); d.click(); d.click(); document.getElementById('greg-dropcap2').checked = true; });
  v = await setze({ kind: 'introit', tone: '1' }); k = await kopf();
  ok('eigene Annotation, Schlüssel und Drop Cap bleiben', k.a === 'Off.\nI' && v.c === 'c2' && k.c === 'c2' && k.dc && k.dc2 && k.mode === '1', { v, k });
  const g = await p.evaluate(() => gregBuildGABC());
  ok('Schlüssel c2: Melodie wandert mit', /\(c2\)/.test(g) && /Tu\(b\)/.test(g), g);

  await neu(); await p.fill('#greg-title', 'Antiphon'); await p.evaluate(() => { const g = document.getElementById('greg-title').value; gregImportGABCString('name: ' + g + ';\n%%\n(c4) A(f)ve.(g) (::)'); });
  await setze({ kind: 'introit', tone: '1' }, '➕ Als neuen'); k = await kopf(); const s0 = await p.evaluate(() => gregSections[0].title);
  ok('als neuer Abschnitt: 1. Abschnitt behält seinen Titel', s0 === 'Antiphon' && k.t === 'Psalm', { s0, k });
  if (errs.length) { bad++; console.log('  ✗ Seitenfehler: ' + errs.join(' | ')); }
  console.log(bad ? bad + ' FEHLER' : 'Alles ok.'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('Abbruch:', e.message); process.exit(1); });
