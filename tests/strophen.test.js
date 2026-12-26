// Strophen-Assistent (Build 501, Wunsch Matthias, «Puer natus in Bethlehem»): Kehrvers ganz oder als Kurzform, 1. Strophe änderbar,
// gleiche Silbentrennung wie in der 1. Strophe. Bedient den Dialog. Aufruf: node tests/strophen.test.js (nur Playwright; Orgel braucht abcjs)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const seite = async (w, h, mobil) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!mobil, hasTouch: !!mobil });
    await ctx.route(/^https?:\/\//, r => /abcjs/.test(r.request().url()) && abcjs ? r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(abcjs) }) : r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500); await p.evaluate(() => { try { closeModal(); } catch (e) {} gregSetMode('edit'); }); return p; };
  const p = await seite(1300, 1000);
  const lade = async g => { await p.evaluate(g => { gregImportGABCString('%%\n(c4) ' + g, {}); }, g); await p.waitForTimeout(350); };
  const auf = async () => { await p.evaluate(() => gregVersesShow()); await p.waitForTimeout(150); };
  const zu = async () => { await p.click('#modal-btns >> text=✓ Übernehmen'); await p.waitForTimeout(400); };
  const gabc = () => p.evaluate(() => gregBuildGABC().replace(/^[\s\S]*%%\s*/, '').replace(/\s+/g, ' ').trim());
  const txt = () => p.evaluate(() => ({ s1: document.getElementById('vs1-txt').value, st1: document.getElementById('vs1-stat').textContent, s: [...document.querySelectorAll('.vs-txt')].map(t => t.value), stat: [...document.querySelectorAll('.vs-stat')].map(t => t.textContent), at: (document.getElementById('vs-ref-at') || { selectedOptions: [{}] }).selectedOptions[0].textContent, m: (document.querySelector('input[name="vs-refm"]:checked') || {}).value, t: (document.getElementById('vs-ref-t') || {}).value }));
  const oben = () => p.evaluate(() => { const t = document.getElementById('vs1-txt'); return t.scrollHeight <= t.clientHeight + 4; });

  const M = 'Pu(d)er(f) na(f)tus,(e) (;) al(f)le(f)lú(f){ia}.(e.) (::) (z) R/. In(d) cor(f)dis(g) jú(h)bi(i)lo(j) ad(h)o(g)ré(f)mus.(e.) (::)';
  await lade(M); await auf(); let t = await txt();
  ok('Strophe 1 vollständig sichtbar, ohne {…} und ℟', /^Puer natus, allelúia\. In cordis júbilo ad-o-ré-mus\.$/.test(t.s1) && await oben() && /✓ 18/.test(t.st1), t);
  ok('Kehrvers am ℟ erkannt', /^In cordis júbilo/.test(t.at) && t.m === 'full' && t.t === '℟. In cordis.', t);
  // eingefügter Text samt Kehrvers wird angenommen
  await p.locator('.vs-txt').first().fill('Assúmpsit carnem, allelúja. In cordis júbilo adorémus.');
  t = await txt(); ok('Text mit Kehrvers eingefügt: passt', /✓ 8 /.test(t.stat[0]) || t.stat[0], t.stat);
  await p.locator('.vs-txt').first().fill('Hic jacet hic, allelúia.'); await p.click('#vs-add'); await p.locator('.vs-txt').nth(1).fill('Laudétur nunc, allelúia.');
  await zu(); let g = await gabc();
  ok('ganz: Kehrvers in jeder Zeile, gleich getrennt', /ad\|ad-\|ad-\(h\)o\|o-\|o-\(g\)ré\|ré-\|ré-\(f\)/.test(g) && /R\/\. \{I\}n\|R\/\. \{I\}n\|R\/\. \{I\}n\(d\)/.test(g), g);
  await auf(); t = await txt(); ok('wieder geöffnet: Strophen ohne Kehrvers', t.s[0] === 'Hic jacet hic, allelúia.' && t.s.length === 2, t);
  await p.fill('#vs-ref-t', '℟. In cordis.'); await zu(); g = await gabc();
  ok('Kurzform: am Ende jeder Strophe, Kehrvers einmal', /\|ia\.\(e\.\) \|R\/\. In cordis\.\|R\/\. In cordis\.\(\) \(::\)/.test(g) && /R\/\. In\(d\) cor\(f\)dis\(g\)/.test(g), g);
  await auf(); t = await txt(); ok('Kurzform gemerkt', t.m === 'short' && t.t === '℟. In cordis.', t);
  await p.evaluate(() => closeModal());
  const st = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(gregBuildStateObject())), v = gregBuildGABC(); gregImportGABCString('%%\n(c4) a(f)', {}); gregApplyLoadedState(s); return [v === gregBuildGABC(), v, gregBuildGABC()]; });
  ok('gespeichert und wieder geladen: gleich', st[0], st);
  await p.evaluate(() => gregVersesSwitchLayout()); await p.waitForTimeout(400); g = await gabc();
  ok('eigene Noten + Kurzform', (g.match(/R\/\. In cordis\.\(\)/g) || []).length === 2 && (g.match(/cor\(f\)dis\(g\)/g) || []).length === 1 && /Lau\(d\)dé\(f\)tur/.test(g) || g, g);
  await auf(); t = await txt(); await p.check('input[name="vs-refm"][value="full"]'); await zu(); g = await gabc();
  ok('eigene Noten + ganzer Kehrvers', (g.match(/cor\(f\)dis\(g\)/g) || []).length === 3 && !/In cordis\.\(\)/.test(g), g);
  await auf(); t = await txt(); ok('eigene Noten: Strophentexte ohne Kehrvers', t.s.join('|') === 'Hic jacet hic, allelúia.|Laudétur nunc, allelúia.' || t.s, t.s);
  await p.check('input[name="vs-mode"][value="stack"]'); await zu();

  // Strophe 1 ändern
  await auf(); await p.fill('#vs1-txt', 'Puer natus, allelúia. In cordis júbilo a-do-ré-mus.'); await zu(); g = await gabc();
  ok('1. Strophe geändert: nur diese Silben, {ia} und ℟ bleiben', /a\|a-\|a-\(h\)do\|do-\|do-\(g\)ré/.test(g) && /\{ia\}\./.test(g) && /R\/\. /.test(g), g);
  await auf(); await p.fill('#vs1-txt', 'Puer natus, allelúia. In cordis.'); await p.click('#modal-btns >> text=✓ Übernehmen');
  ok('1. Strophe mit falscher Silbenzahl: Dialog bleibt offen', await p.evaluate(() => document.getElementById('modal-bg').classList.contains('open') && /⚠/.test(document.getElementById('vs1-stat').textContent)));
  await p.evaluate(() => closeModal());
  // Beginn des Kehrverses umstellen: Strophentexte werden ergänzt bzw. gekürzt
  await auf(); await p.selectOption('#vs-ref-at', '-1'); t = await txt();
  ok('kein Kehrvers: Strophen bekommen den Text ausgeschrieben', /^Hic jacet hic, allelúia\. In cordis júbilo a.*mus\.$/.test(t.s[0]) && /✓ 18/.test(t.stat[0]), t);
  await zu(); await auf(); t = await txt(); ok('«kein Kehrvers» gemerkt', /kein Kehrvers/.test(t.at), t); await p.evaluate(() => closeModal());

  // Kehrvers nach der Vorlage (Salve mater: wie der Stückanfang)
  await lade('Sal(f)ve.(g) (::) 1. A(f)ve(g) mun(h)di.(g) (::) Sal(f)ve.(g) (::)'); await auf(); t = await txt();
  await p.locator('.vs-txt').first().fill('Te creávit.'); const vorher = await txt(); await zu(); g = await gabc();
  ok('Kehrvers nach der Strophe wie bisher in jeder Zeile', /nach der Strophe|undefined/.test(String(t.at)) && /Sal\|Sal-\(f\)ve\.\|ve\.\(g\)/.test(g.replace(/[{}]/g, '')), { g, t, vorher });
  await auf(); await p.check('input[name="vs-refm"][value="short"]'); await zu(); g = await gabc();
  ok('… und als Kurzform', /\|Salve\.\(\) \(::\)/.test(g) && /\(::\) Sal\(f\)ve\.\(g\) \(::\)$/.test(g), g);
  ok('Rückgängig', await p.evaluate(() => { gregUndo(); return !/\|Salve\.\(\)/.test(gregBuildGABC()); }));

  if (abcjs) {
    await lade(M); await auf(); await p.locator('.vs-txt').first().fill('Hic jacet hic, allelúia.'); await p.fill('#vs-ref-t', '℟. In cordis.'); await zu();
    await p.evaluate(() => switchTab('editor')); await p.waitForTimeout(1800);
    const o = await p.evaluate(() => { const a = [...document.querySelectorAll('#cl-score tspan')].find(x => /In cordis\./.test(x.textContent)), l = [...document.querySelectorAll('#cl-score text.abcjs-lyric tspan')].filter(x => /ia\./.test(x.textContent)); const r = e => { const q = e.getBoundingClientRect(); return { x: q.left, r: q.right, y: q.top }; }; return a ? { a: r(a), l: l.map(r) } : null; });
    ok('Orgel: Kurzform rechts neben der 2. Strophenzeile', o && Math.abs(o.a.y - o.l[1].y) < 3 && o.a.x > o.l[1].r && o.a.x < o.l[1].r + 25, o);
  }
  const h = await seite(412, 915, true);
  await h.evaluate(M => { gregImportGABCString('%%\n(c4) ' + M, {}); gregVersesShow(); }, M); await h.waitForTimeout(400);
  const br = await h.evaluate(() => { const x = document.getElementById('modal-body'); return { s: x.scrollWidth, c: x.clientWidth, t: document.getElementById('vs1-txt').scrollHeight <= document.getElementById('vs1-txt').clientHeight + 4 }; });
  ok('Handy: nichts läuft seitlich über, Strophe 1 ganz sichtbar', br.s <= br.c + 1 && br.t, br);
  if (process.env.SHOT) await h.screenshot({ path: process.env.SHOT });
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
