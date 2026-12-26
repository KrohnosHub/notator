// Episema auf beliebig vielen Noten, Climacus bleibt beim Bearbeiten ein Climacus (Build 499, Meldung Matthias, «Hodie Christus natus est»).
// Bedient das Notenfenster und die Werkzeugleiste wie von Hand. Aufruf: node tests/episema.test.js (nur Playwright nötig)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const seite = async (width, height, mobil) => {
    const ctx = await b.newContext({ viewport: { width, height }, isMobile: !!mobil, hasTouch: !!mobil, deviceScaleFactor: 2 });
    await ctx.route(/^https?:\/\//, r => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(2500);
    await p.evaluate(() => { try { closeModal(); } catch (e) {} gregSetMode('edit'); });
    return p;
  };
  const p = await seite(1300, 900);
  const lade = g => p.evaluate(g => { gregImportGABCString('%%\n(c4) ' + g, {}); }, g).then(() => p.waitForTimeout(500));
  const gabc = () => p.evaluate(() => gregBuildGABC().replace(/^[\s\S]*%%\s*/, '').trim());
  const typen = () => p.evaluate(() => _gregScore.notations.filter(n => n.notes && n.notes.length).map(n => n.constructor.name.replace(/^_/, '')).join(' '));
  const offen = async i => { await p.evaluate(i => gregEditEntry(i), i); await p.waitForTimeout(150); };
  const haken = (cls, n) => p.locator('#greg-edit-pop .' + cls + ' label', { hasText: 'N' + n }).locator('input');
  const stand = () => p.evaluate(() => [...document.querySelectorAll('#greg-edit-pop .greg-pop-epis input')].map(c => c.disabled ? '-' : c.checked ? 1 : 0).join(''));
  const fertig = async () => { await p.click('#greg-edit-pop .greg-pop-ok'); await p.waitForTimeout(500); };

  // «Hodie» wie im Druck: Torculus mit Episem über allen drei Noten, danach Climacus mit Episem und Iktus auf der dritten
  await lade('hó(h)di(j)e(jkj/jvIH) (,) Gló(f_g)ri(fvED)a(d) (::)');
  const idx = await p.evaluate(() => gregEntries.map((e, i) => e.neume === 'torculus' ? 't' + i : e.neume === 'climacus' ? 'c' + i : '').filter(Boolean));
  const [t, c1, c2] = idx.map(x => +x.slice(1));
  await offen(t); for (const n of [1, 2, 3]) await haken('greg-pop-epis', n).check();
  await p.locator('#greg-edit-pop label', { hasText: "Iktus (')" }).locator('input').check(); await fertig();
  await offen(c1);
  ok('Feld «Töne» zeigt Rauten als Grossbuchstaben', await p.inputValue('#greg-edit-pop .greg-pop-pitches') === 'jIH');
  await haken('greg-pop-epis', 3).check(); await p.locator('#greg-edit-pop label', { hasText: "Iktus (')" }).locator('input').check(); await fertig();
  await offen(c2); await haken('greg-pop-epis', 1).check(); await fertig();
  let g = await gabc();
  ok('Torculus: Episem auf allen drei Noten, Iktus', /e\(j_k_j_'/.test(g), g);
  ok('Climacus: Rauten, Episem und Iktus auf der 3. Note', /jvIH_'\)/.test(g), g);
  ok('Climacus «ri»: Episem auf der 1. Note', /ri\(fv_ED\)/.test(g), g);
  ok('gezeichnet als Climacus', (await typen()) === 'Punctum Punctum Torculus Climacus Podatus Climacus Punctum', await typen());
  const strich = await p.evaluate(() => { const r = [...document.querySelectorAll('#greg-svg-wrap .horizontalEpisema')].map(x => x.getBoundingClientRect()).sort((a, b) => a.left - b.left).slice(0, 3); return { y: new Set(r.map(x => Math.round(x.top))).size, l: r.map(x => [x.left, x.right]) }; });
  ok('Torculus: ein durchgehender Strich', strich.y === 1 && strich.l[1][0] - strich.l[0][1] < 1.5 && strich.l[2][0] - strich.l[1][1] < 1.5, strich);
  if (process.env.SHOT) await (await p.$('#greg-svg-wrap svg')).screenshot({ path: process.env.SHOT + '-noten.png' });
  await offen(t); ok('wieder geöffnet: Häkchen stimmen (Torculus)', (await stand()) === '111-', await stand());
  await haken('greg-pop-epis', 2).uncheck(); await fertig();
  ok('einzelnes Häkchen weg', /e\(j_kj_'/.test(await gabc()), await gabc());

  // Eingelesenes Stück: mehrere Episemen gehen beim Bearbeiten einer anderen Angabe nicht verloren (vorher blieb nur eines)
  await lade('a(f_g_f_) b(hvGFED) c(ghGF) d(HG) e(gg) (::)');
  await offen(0); ok('eingelesene Episemen angezeigt', (await stand()) === '111-', await stand());
  await haken('greg-pop-mora', 3).check(); await fertig();
  await offen(1); ok('Climacus mit 5 Tönen: N5 wählbar', (await stand()) === '00000', await stand());
  await haken('greg-pop-epis', 5).check(); await haken('greg-pop-mora', 5).check(); await fertig();
  for (const i of [2, 3, 4]) { await offen(i); await haken('greg-pop-epis', 2).check(); await fertig(); }
  g = await gabc();
  ok('Episemen + neue Mora', /a\(f_g_f_\.\)/.test(g), g);
  ok('langer Climacus bleibt', /b\(hvGFED_\.\)/.test(g), g);
  ok('Pes subpunctis bleibt', /c\(gh_GF\)/.test(g), g);
  ok('zwei Rauten bleiben', /d\(HG_\)/.test(g), g);
  ok('Distropha ohne Zusatznote', /e\(gg_\)/.test(g), g);

  // Neumentyp im Fenster wechseln: Schreibweise folgt dem Typ
  await lade('a(hgf) b(hvGF) (::)'); await p.evaluate(() => { gregEntries = [{ type: 'note', syllable: 'a', neume: 'torculus', pitches: ['h', 'i', 'h'], wordEnd: true }]; gregRefreshList(); }); await p.waitForTimeout(500);
  await offen(0); await p.evaluate(() => { const s = document.querySelector('#greg-edit-pop select.greg-pop-neume'); s.value = 'climacus'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  ok('Wechsel auf Climacus schreibt Rauten', await p.inputValue('#greg-edit-pop .greg-pop-pitches') === 'hIH');
  await p.evaluate(() => gregCloseEditForm());

  // Ältere Dateien: nur episema/episemaPos → gleiche Lage wie bisher gezeichnet
  const alt = await p.evaluate(() => [['torculus', 'fgf', 1], ['torculus', 'fgf', undefined], ['clivis', 'gf', 1], ['climacus', 'hgf', 1], ['porrectus', 'gfg', 3], ['punctum', 'f', 1]]
    .map(([neume, ps, episemaPos]) => buildSingleNeumeGABC({ type: 'note', neume, pitches: ps.split(''), episema: true, episemaPos })).join(' '));
  ok('ältere Dateien unverändert', alt === 'f_gf fgf_ g_f hvGF_ gfg_ f_', alt);
  ok('fremde Werte schaden nicht', await p.evaluate(() => buildSingleNeumeGABC({ type: 'note', neume: 'podatus', pitches: ['f', 'g'], episemaNotes: ['<b>', -1, 99, '2', null] })) === 'fg_');

  // Werkzeugleiste: Episem N1–N3 für die nächste Neume, danach zurückgesetzt
  await lade('a(f) (::)'); await p.evaluate(() => { gregSetMode('edit'); gregSelectNeume('torculus'); }); await p.waitForTimeout(300);
  for (const n of [1, 2, 3]) await p.locator('#greg-qb-epis input').nth(n - 1).check();
  ok('Leiste: N4 beim Torculus gesperrt', await p.locator('#greg-qb-epis input').nth(3).isDisabled());
  const bx = await p.evaluate(() => { const r = [...document.querySelectorAll('#greg-svg-wrap svg')][0].getBoundingClientRect(); return { x: r.x + r.width * 0.8, y: r.y + r.height * 0.5 }; });
  for (const dy of [0, -8, 0]) { await p.mouse.click(bx.x, bx.y + dy); await p.waitForTimeout(350); }
  const neu = await p.evaluate(() => { const e = gregEntries.find(x => x.neume === 'torculus'); return { n: e && e.episemaNotes, qb: [...document.querySelectorAll('#greg-qb-epis input')].map(c => c.checked) }; });
  ok('Leiste: gesetzte Neume trägt drei Episemen, Häkchen danach leer', JSON.stringify(neu.n) === '[1,2,3]' && !neu.qb.some(Boolean), neu);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-pc.png' });

  // Handy: Notenfenster ohne Scrollen
  for (const w of [412, 360]) {
    const h = await seite(w, w === 412 ? 915 : 780, true);
    await h.evaluate(() => { gregImportGABCString('%%\n(c4) hó(h)di(j)e(jkj/jvIH) (::)', {}); }); await h.waitForTimeout(600);
    await h.evaluate(() => gregEditEntry(2)); await h.waitForTimeout(400);
    const m = await h.evaluate(() => { const x = document.getElementById('greg-edit-pop'); return { s: x.scrollHeight, c: x.clientHeight, sw: x.scrollWidth, cw: x.clientWidth }; });
    ok('Handy ' + w + ' px: alles sichtbar', m.s <= m.c && m.sw <= m.cw, m);
    if (process.env.SHOT) await h.screenshot({ path: process.env.SHOT + '-' + w + '.png' });
  }
  ok('keine Seitenfehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
