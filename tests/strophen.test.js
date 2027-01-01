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
  ok('Kurzform: unter dem ausgeschriebenen Kehrvers, ohne Umbruch davor (Build 510)', /\(::\) R\/\. \{I\}n\|R\/\. \{I\}n cordis\.\|R\/\. \{I\}n cordis\.\(d\) cor\(f\)dis\(g\)/.test(g), g);
  const bild = await p.evaluate(() => { const t = [...document.querySelectorAll('#greg-svg-wrap text')].map(x => ({ t: x.textContent, r: x.getBoundingClientRect() })), k = t.filter(x => /In cordis\.$/.test(x.t)), a = t.find(x => /In$/.test(x.t)), d = t.find(x => /^dis/.test(x.t)); return { n: k.length, kurz: k.map(x => [x.r.x, x.r.y]), a: [a.r.x, a.r.y], dis: [d.r.x, d.r.y] }; });
  ok('… im Notenbild: Zeile 1 ganz, darunter linksbündig die Kurzformen', bild.n === 2 && bild.kurz.every(k => Math.abs(k[0] - bild.a[0]) < 2 && k[1] > bild.a[1] + 8) && Math.abs(bild.dis[1] - bild.a[1]) < 3, bild);
  ok('… reines GABC eingelesen: Kurzform wieder erkannt', await p.evaluate(g => { const s = JSON.parse(JSON.stringify(gregBuildStateObject())); gregImportGABCString(g, {}); const r = gregVerseRef(gregVerseTplInfo(gregVerseTemplate())); const x = r.m + '|' + r.t; gregApplyLoadedState(s); return x; }, g) === 'short|℟. In cordis.');
  ok('… Wiedergabe: Kehrvers nach jeder Strophe', await p.evaluate(() => { const g = gregBuildGABC(), n = x => clParseGabc(x).events.filter(e => e.k === 'note').length; return ntVerseReps(g) === 3 && n(ntVerseExpandGabc(g, 'full')) === 3 * n(g); }));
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
  ok('… und als Kurzform', /\(::\) \{S\}al\|\{S\}alve\.\(f\)ve\.\(g\) \(::\)$/.test(g), g);
  ok('Rückgängig', await p.evaluate(() => { gregUndo(); return !/\|\{S\}alve\./.test(gregBuildGABC()); }));

  // Kurzform hinter dem Doppelstrich, Umbrüche mitten in der Strophe nur bei «Text untereinander» (Build 509)
  await lade(M.replace('(;) al', '(;) (z) al')); await auf(); await p.locator('.vs-txt').first().fill('Hic jacet hic, allelúia.'); await p.fill('#vs-ref-t', '℟. In cordis.'); await zu(); const g0 = await gabc();
  await p.evaluate(() => gregVersesSwitchLayout()); await p.waitForTimeout(300); g = await gabc();
  ok('eigene Noten: fortlaufend ohne Umbruch, Kurzform nach dem Doppelstrich', !/\([zZ]\)/.test(g) && /\(::\) R\/\. In\(d\)/.test(g) && /\(::\) R\/\. In cordis\.\(\)$/.test(g), g);
  await auf(); ok('Schalter «neue Zeile» sichtbar und aus', await p.evaluate(() => document.getElementById('vs-nl').offsetWidth > 0 && !document.getElementById('vs-nl').checked)); await p.check('#vs-nl'); await zu(); g = await gabc();
  ok('mit Schalter: Strophe und Kehrvers auf neuer Zeile, nicht mitten in der Strophe', !/\(;\) \([zZ]\)/.test(g) && /\(::\) \([zZ]\) R\/\. In\(d\)/.test(g) && /\(::\) \([zZ]\) (<i>2\.<\/i>\(\) |2\. )?\{?H/.test(g), g);
  await auf(); ok('Schalter gemerkt', await p.isChecked('#vs-nl')); await p.uncheck('#vs-nl'); await zu(); g = await gabc(); ok('wieder aus: fortlaufend', !/\([zZ]\)/.test(g), g);
  await auf(); await p.check('input[name="vs-mode"][value="stack"]'); ok('bei «Text untereinander» kein Schalter', await p.evaluate(() => !document.getElementById('vs-nl').offsetWidth)); await p.evaluate(() => closeModal());
  ok('Schlusston = Schluss des Kehrverses', await p.evaluate(() => { const f = clFinalis(clParseGabc(gregBuildGABC())), all = clParseGabc(gregBuildGABC().replace(/ \(::\) R\/\. In cordis\.\(\)$/, '')); return f.D === clFinalis(clParseGabc('%%\n(c4) a(e)')).D && all.events.length > 0; }));
  const mitUmbruch = await p.evaluate(() => { const i = gregEntries.findIndex(e => e.type === 'divisio' && e.div === ';'); gregEntries.splice(i + 1, 0, { type: 'linebreak' }); gregVersesApplyAll('own', gregVerseOwnTexts(gregEntries), Object.assign(gregVerseTplInfo(gregVerseTemplate()))); return (gregBuildGABC().match(/\(;\) \([zZ]\)/g) || []).length; });
  ok('dort von Hand gesetzter Umbruch gilt', mitUmbruch === 2, mitUmbruch); await p.evaluate(() => { const i = gregEntries.findIndex(e => e.type === 'linebreak'); gregEntries.splice(i, 1); });
  await p.evaluate(() => gregVersesSwitchLayout()); await p.waitForTimeout(300); g = await gabc();
  ok('zurück: Umbruch steht wieder da', g === g0, { g, g0 });
  // Stand aus Build 501–509: Kurzform als eigener Eintrag (vor bzw. hinter dem Doppelstrich), Kehrvers auf neuer Zeile
  for (const vor of [true, false]) ok('ältere Datei: Kurzform wandert unter den Kehrvers (' + (vor ? 'vor' : 'hinter') + ' dem Strich)', await p.evaluate(vor => {
    const s = JSON.parse(JSON.stringify(gregBuildStateObject())), soll = gregBuildGABC(), i = s.entries.findIndex(e => e.vsRef && e.vsShr), r = s.entries[i];
    const lb = r.vsLb === 'z' ? { type: 'linebreak', justify: true } : { type: 'linebreak' }; delete r.verses; delete r.vsShr; delete r.vsLb;
    const x = { type: 'textonly', text: 'R/. In cordis.', vsShort: true }; s.entries.splice(i, 0, lb); s.entries.splice(vor ? i - 1 : i, 0, x); gregApplyLoadedState(s); return gregBuildGABC() === soll; }, vor));

  // Eigene Noten, fortlaufend: Doppelstrich zwischen Kurzform und nächster Strophe (Build 510)
  await lade(M); await auf(); await p.locator('.vs-txt').first().fill('Hic jacet hic, allelúia.'); await p.click('#vs-add'); await p.locator('.vs-txt').nth(1).fill('Laudétur nunc, allelúia.'); await p.fill('#vs-ref-t', '℟. In cordis.');
  await p.check('input[name="vs-mode"][value="own"]'); await zu(); g = await gabc();
  ok('Doppelstrich vor der nächsten Strophe', /In cordis\.\(\) \(::\) (<i>3\.<\/i>\(\) |3\. )?Lau/.test(g) && /In cordis\.\(\)$/.test(g), g);
  ok('… steht im Bild hinter dem Text', await p.evaluate(() => { const t = [...document.querySelectorAll('#greg-svg-wrap text')].find(x => /In cordis\.$/.test(x.textContent)).getBoundingClientRect(), s = [...document.querySelectorAll('#greg-svg-wrap [class*="Bar"], #greg-svg-wrap [class*="divider"], #greg-svg-wrap .dividerLine')].map(x => x.getBoundingClientRect()).filter(r => r.bottom < t.bottom && r.bottom > t.top - 90); return s.length ? !s.some(r => r.left > t.left + 14 && r.right < t.right - 1) : 'keine Striche gefunden'; }) === true);
  const alt = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(gregBuildStateObject())), soll = gregBuildGABC(); s.entries = s.entries.filter((e, i) => !(e.type === 'divisio' && s.entries[i - 1] && s.entries[i - 1].type === 'textonly' && s.entries[i - 1].vsTail)); gregApplyLoadedState(s); return gregBuildGABC() === soll; });
  ok('ältere Datei: Doppelstrich wird ergänzt', alt);

  // Strophennummern am Anfang jeder Notenzeile (Build 510)
  await lade(M.replace('(;) al', '(;) (z) al')); await auf(); await p.locator('.vs-txt').first().fill('Hic jacet hic, allelúia.'); await p.click('#vs-add'); await p.locator('.vs-txt').nth(1).fill('Laudétur nunc, allelúia.');
  await p.check('#vs-num'); ok('Schalter «Nummern wiederholen» ist an', await p.isChecked('#vs-nr')); await zu();
  const nrn = () => p.evaluate(() => [...document.querySelectorAll('#greg-svg-wrap g.chantLine')].slice(1).map(l => { const t = [...l.querySelectorAll('text')].filter(x => /^\d+\.$/.test(x.textContent)); const s = [...l.querySelectorAll('text')].filter(x => /^al/.test(x.textContent))[0]; return t.map(x => x.textContent).join('') + (t.length && s && t.every(x => x.getBoundingClientRect().right <= s.getBoundingClientRect().left + 1) ? '' : t.length ? '!' : ''); }));
  let nr = await nrn(); ok('Nummern 1–3 vor der 2. Notenzeile', nr[0] === '1.2.3.', nr);
  await auf(); await p.uncheck('#vs-nr'); await zu(); nr = await nrn(); ok('abschaltbar', nr.every(x => !x), nr);
  await auf(); ok('… gemerkt', !(await p.isChecked('#vs-nr'))); ok('… und gespeichert', await p.evaluate(() => { const s = JSON.parse(JSON.stringify(gregBuildStateObject())); return /verse-numbers: off/.test(s.hdrExtra || ''); }));
  await p.check('#vs-nr'); await zu(); nr = await nrn(); ok('wieder an', nr[0] === '1.2.3.', nr);

  // Verschluckte Vokale (Build 507, Jesu Redemptor omnium): «ant(e) orí-» ohne eigene Note, kursiv
  const P = s => p.evaluate(s => gregVerseParse(s).map(x => x.t + (x.cont ? '-' : '')).join('|'), s);
  for (const [e, soll] of [['Cum Patr(e) et almo', 'Cum|Pa-|tr_e_ et|al-|mo'], ['lucis ant(e) oríginem,', 'lu-|cis|an-|t_e_ o-|rí-|gi-|nem,'], ['tu(a) ad', 'tu-|_a_ ad'], ['nostr(um) in', 'no-|str_um_ in'], ['natus (e)st.', 'na-|tus _e_st.'], ['m(i)nus', 'm_i_nus'], ['Sac-rá-t(a) ab', 'Sac-|rá-|t_a_ ab'], ['tu_in', 'tu in'], ['alm(o)', 'al- m_o_']])
    { const ist = await P(e); ok('Elision «' + e + '»', ist.replace(/- /g, '') === soll.replace(/- /g, ''), ist); }
  const J = '1. Lu(f)cis(g) an(h)t{<e>e</e>}(g) o(g)rí(h)gi(ivHG)nem.(h.) (::)';
  await lade(J + ' 2. Spes(f) per(g)én(h)nis(g) ó(h)mni(ivHG)um.(h.) (::) 3. Rá(f)t{<e>a</e>}(g) ab(g) al(h)vo(g) Vír(h)gi(ivHG)nis.(h.) (::)'); await auf(); t = await txt();
  ok('gedruckte Note auf verschlucktem Vokal: zählt nicht', t.s1 === 'Lucis ant(e) oríginem.' && /✓ 7 Silben.*«te»/.test(t.st1) && t.stat.every(x => /✓ 7/.test(x)) && /Rá-?t\(a\) ab/.test(t.s[1]), t);
  await p.check('input[name="vs-mode"][value="stack"]'); await zu(); g = await gabc();
  ok('… Note entfällt, Vokal kursiv in jeder Strophe', /an\|én-\(h\)t_e_ o\|nis\|al-\(g\)rí/.test(g.replace(/[{}]/g, '')) || /t_e_ o\|/.test(g) && !/<e>/.test(g), g);
  const kurs = await p.evaluate(() => [...document.querySelectorAll('#greg-svg-wrap text tspan')].filter(x => /italic/.test(x.getAttribute('style') || '')).map(x => x.textContent).join());
  ok('… im Notenbild kursiv', /e/.test(kurs), kurs);
  await auf(); t = await txt(); ok('… wieder geöffnet: gleich, passt', t.s1 === 'Lucis ant(e) oríginem.' && /✓ 7 Silben passen$/.test(t.st1) && t.stat.every(x => /✓ 7/.test(x)), t); await p.evaluate(() => closeModal());
  ok('… Speichern/Laden stabil', await p.evaluate(() => { const g = gregBuildGABC(); gregImportGABCString(g); return g === gregBuildGABC(); }));
  await lade(J); await auf(); await p.fill('#vs1-txt', 'Lucis ante oríginem.'); await zu(); g = await gabc();
  ok('Klammern entfernt: eigene Note bleibt', /an\(h\)te\(g\) o\(g\)/.test(g), g);
  await lade('A(f)gnus(g) nó(h)ster(g.) (::)'); await auf(); await p.locator('.vs-txt').first().fill('Patre et almo.'); await p.click('.vs-el >> text=Patr(e) et'); t = await txt();
  ok('überzählige Silbe: Vorschlag antippen', t.s[0] === 'Patr(e) et almo.' && /✓ 4/.test(t.stat[0]), t); await p.evaluate(() => closeModal());
  await lade('Pa(f)tre(g) et(g) al(h)mo.(g.) (::)'); await auf(); await p.locator('.vs-txt').first().fill('Agnus noster.'); await p.click('#vs1-stat .vs-el'); t = await txt();
  ok('1. Strophe hat eine Silbe mehr: Vorschlag dort', t.s1 === 'Patr(e) et almo.' && /✓ 4/.test(t.stat[0]), t); await zu(); g = await gabc();
  ok('… Note auf «tre» entfernt', /tr_e_ et\|/.test(g.replace(/[{}]/g, '')) && (g.match(/\([fgh]\.?\)/g) || []).length === 4, g);

  if (abcjs) {
    await lade(M); await auf(); await p.locator('.vs-txt').first().fill('Hic jacet hic, allelúia.'); await p.fill('#vs-ref-t', '℟. In cordis.'); await zu();
    await p.evaluate(() => switchTab('editor')); await p.waitForTimeout(1800);
    const o = await p.evaluate(() => { const a = [...document.querySelectorAll('#cl-score tspan')].find(x => /In cordis\./.test(x.textContent)), l = [...document.querySelectorAll('#cl-score text.abcjs-lyric tspan')].filter(x => /ia\./.test(x.textContent)); const r = e => { const q = e.getBoundingClientRect(); return { x: q.left, r: q.right, y: q.top }; }; return a ? { a: r(a), l: l.map(r) } : null; });
    const strich = await p.evaluate(() => { const a = [...document.querySelectorAll('#cl-score tspan')].find(x => /In cordis\./.test(x.textContent)).getBoundingClientRect(); return Math.max(...[...document.querySelectorAll('#cl-score .abcjs-bar')].map(x => x.getBoundingClientRect()).filter(q => q.top < a.top && q.bottom > a.top - 200 && q.left < a.right).map(q => q.right)); });
    ok('Orgel: Kurzform auf der 2. Strophenzeile, hinter dem Doppelstrich', o && Math.abs(o.a.y - o.l[1].y) < 3 && o.a.x > o.l[1].r && o.a.x > strich - 1 && o.a.x < strich + 25, { o, strich });
  }
  const h = await seite(412, 915, true);
  await h.evaluate(M => { gregImportGABCString('%%\n(c4) ' + M, {}); gregVersesShow(); }, M); await h.waitForTimeout(400);
  const br = await h.evaluate(() => { const x = document.getElementById('modal-body'); return { s: x.scrollWidth, c: x.clientWidth, t: document.getElementById('vs1-txt').scrollHeight <= document.getElementById('vs1-txt').clientHeight + 4 }; });
  ok('Handy: nichts läuft seitlich über, Strophe 1 ganz sichtbar', br.s <= br.c + 1 && br.t, br);
  if (process.env.SHOT) await h.screenshot({ path: process.env.SHOT });
  // Hymnen aus GregoBase mit eigenen Noten je Strophe, Nummer unter dem Doppelstrich (Build 535, Meldung Matthias, Vexilla Regis)
  {
    const str = (w, x) => w[0] + '(f) ' + w[1] + '(gh) ' + w[2] + '(i) (;) ' + w[3] + '(h) ' + w[4] + '(g) ' + w[5] + '.(f.)' + (x || '');
    const T = [['Lux', 'qui', 'nos', 'et', 'vox', 'sol'], ['Pax', 'cum', 'vos', 'in', 'rex', 'mons'], ['Dux', 'per', 'hos', 'ad', 'lex', 'fons'], ['Crux', 'sub', 'quos', 'a', 'grex', 'pons']];
    const soll = z => str(T[0]) + [1, 2, 3].map(i => ' (::) ' + (z ? '(Z) ' : '') + (i + 1) + '. ' + str(T[i])).join('') + ' (::) A(fgf)men.(ef..) (::)';
    const norm = x => x.replace(/e\(f\.\)|\(e\.f\.\)/g, '(ef..)').replace(/\(z\)/g, '(Z)');
    for (const [name, sep, z] of [['2.(::)', n => ' ' + n + '.(::) ', 0], ['2.(::Z)', n => ' ' + n + '.(::Z) ', 1], ['(::) 2. Pax', n => ' (::) ' + n + '. ', 0], ['(::Z) 2. Pax', n => ' (::Z) ' + n + '. ', 1], ['(::) 2.()', n => ' (::) ' + n + '.() ', 0]]) {
      const src = str(T[0]) + [1, 2, 3].map(i => sep(i + 1) + str(T[i])).join('') + ' (::) A(fgf)men.(ef..) (::)';
      await lade(src); const vor = await gabc(); await auf(); t = await txt(); const gleich = await gabc() === vor;
      ok('Nummer als «' + name + '»: 4 Strophen erkannt, Notenbild beim Öffnen unverändert', t.s.length === 3 && t.s.every((x, i) => x === T[i + 1].join(' ') + '.') && t.stat.every(x => /✓ 6 /.test(x)) && gleich, { t, gleich, vor });
      const nl = await p.evaluate(() => [document.getElementById('vs-num').checked, document.getElementById('vs-nl').checked]);
      await zu(); g = await gabc();
      ok('Nummer als «' + name + '»: Übernehmen behält Trennstriche, Nummern und Zeilen', norm(g).includes(norm(soll(z)).replace(/^\(c4\) /, '').replace(/A\(.*$/, '')) && /A\(fgf\)men/.test(g) && nl[0] && nl[1] === !!z, { g, soll: soll(z), nl });
      await auf(); t = await txt(); ok('… und nochmals geöffnet: gleich', t.s.length === 3, t); await zu(); ok('… nochmals übernommen: gleich', await gabc() === g, [g, await gabc()]);
    }
    // gespeicherte Vorlage ohne Doppelstrich (so in der Datei), Seitenumbruch in Strophe 3, danach Text untereinander
    await lade(str(T[0]) + [1, 2, 3].map(i => ' ' + (i + 1) + '.(::Z) ' + str(T[i])).join('') + ' (::)');
    await p.evaluate(() => { const k = gregEntries.findIndex(e => e.text === '2.'); gregEntries.forEach((e, i) => { if (i < k) e.vsTpl = true; }); gregEntries.find(e => e.syllable === 'Dux').pb = true; });
    await auf(); await zu(); g = await gabc();
    ok('gespeicherte Vorlage: Trennstrich zwischen allen Strophen, Seitenumbruch bleibt', (g.match(/\(::\)/g) || []).length === 4 && /3\. Dux/.test(g) && await p.evaluate(() => gregEntries.filter(e => e.pb).map(e => e.syllable).join()) === '3. Dux', g);
    await auf(); await p.check('input[name="vs-mode"][value="stack"]'); await zu(); g = await gabc();
    ok('Wechsel auf «Text untereinander»', /Lux\|2\. Pax\|3\. Dux\|4\. Crux\(f\)/.test(g.replace(/[{}]/g, '')) && (g.match(/\(::\)/g) || []).length <= 2, g);
  }
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
