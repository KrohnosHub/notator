// Ansicht «Üben» (#ueben=<Drive-ID>, Aufruf aus dem Schola-Planer) und Tonhöhe der Choral-Wiedergabe (Build 528).
// Aufruf: node tests/ueben.test.js (Playwright + abcjs; Drive und Klänge sind Attrappen, der Ton selbst wird nicht geprüft)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  if (!abcjs) { console.log('abcjs fehlt (npm install --no-save abcjs@6.7.1 oder VISUAL_ABCJS) – übersprungen'); return; }
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0; const errs = [], U = 'https://krohnoshub.github.io/notator/', ID = 'a'.repeat(28);
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const drive = { datei: null, status: 200 }, H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' });
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith(U)) { const f = path.join(ROOT, decodeURIComponent(new URL(u).pathname.slice('/notator/'.length)) || 'index.html'); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }); }
    if (/abcjs/.test(u)) return r.fulfill({ contentType: 'text/javascript', headers: H, body: fs.readFileSync(abcjs) });
    if (/drive\/v3\/files\//.test(u)) return r.fulfill({ status: drive.status, contentType: 'application/json', headers: H, body: drive.status === 200 ? JSON.stringify(drive.datei) : '{}' });
    return r.abort();
  });
  const klang = p => p.evaluate(() => { window._l = []; const o = ntSynthMake; ntKlangLaden = ac => Promise.resolve({ buf: ac.createBuffer(1, 4410, 44100), ls: 0, le: 0.1 });
    ntSynthMake = x => { const s = o(x), st = s.start, e = { p: x.notes.map(n => n.pitch), total: x.total }; window._l.push(e); s.start = a => { e.ab = a || 0; st(a); }; return s; }; });
  const seite = async hash => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto(U + hash); return p; };
  const fertig = p => p.waitForFunction(() => typeof ntUe !== 'undefined' && ntUe.bereit, null, { timeout: 20000 });
  const letzte = p => p.evaluate(() => window._l[window._l.length - 1]);

  // 1. Notator selbst: Tonhöhe verschiebt nur den Klang, je Stück gemerkt
  let p = await seite(''); await p.waitForTimeout(2500); await p.evaluate(() => { try { closeModal(); } catch (e) {} return new Promise(r => clEnsureAbcjs(r)); }); await klang(p);
  await p.evaluate(() => { gregImportGABCString('name: Probe;\n%%\n(c4) ' + 'A(fgh)ve(ih) ma(gf)rí(gh)a,(g.) (;) '.repeat(6) + 'A(f)men.(f.) (::)'); ntPlayToggle('greg'); }); await p.waitForTimeout(700);
  const g0 = await p.evaluate(() => gregBuildGABC()), a = await letzte(p); ok('ohne Verschiebung: f = F4 (65)', a && a.p[0] === 65, a && a.p[0]);
  await p.evaluate(() => ntChoralTonSet(-3)); await p.waitForTimeout(900); const c = await letzte(p);
  ok('−3: alle Töne drei Halbtöne tiefer, spielt an derselben Stelle weiter', c.p.every((x, i) => x === a.p[i] - 3) && c.ab > 0.2, [c.p[0], c.ab]);
  ok('Notenbild unverändert', await p.evaluate(() => gregBuildGABC()) === g0);
  const t1 = await p.evaluate(() => { const pr = ntPlayPrefs(); pr.tempo = pr.tempo * 2; ntPlaySavePrefs(pr); const v = ntPlay.synth.zeit() / ntPlay.lauf.total; ntPlayNeu(); return v; }); await p.waitForTimeout(700); const d = await letzte(p);
  ok('doppeltes Tempo: halbe Dauer, gleiche Stelle', Math.abs(d.total / c.total - 0.5) < 0.05 && Math.abs(d.ab / d.total - t1) < 0.05, [d.total, c.total, d.ab / d.total, t1]);
  await p.evaluate(() => { ntPlayStop(); window._l.length = 0; ntPlayStartTone('greg'); }); await p.waitForTimeout(500); ok('Anfangston in der gewählten Tonhöhe', (await letzte(p)).p.join() === '62', await letzte(p));
  await p.evaluate(() => { ntPlayStop(); document.getElementById('greg-title').value = 'Anderes Stück'; }); ok('anderes Stück: wieder 0', await p.evaluate(() => ntChoralTon()) === 0);
  await p.evaluate(() => { document.getElementById('greg-title').value = 'Probe'; }); ok('erstes Stück: gemerkt', await p.evaluate(() => ntChoralTon()) === -3);
  // Orgelfassung auf C (Finalis F): +7 bzw. −5 → nächste Lage
  ok('«wie Orgel»', await p.evaluate(() => { clState.targetPc = 0; return ntChoralOrgelTon(); }) === -5, await p.evaluate(() => ntChoralOrgelTon()));
  const choral = await p.evaluate(() => { clState.targetPc = 0; return gregBuildStateObject(); });
  const klassisch = await p.evaluate(() => { const e = (s, t) => ({ d: 4, p: [{ s, a: 0 }], ly: [t] }), k = klState(); k.klassisch.parts[0].ms = [{ v: k.klassisch.voices.map((v, i) => i ? [{ d: 1, r: 1 }] : [e(28, 'Je-'), e(29, 'su-'), e(30, 'lein'), e(31, 'süss')]), bar: '|]' }]; return k; });
  await p.close();

  // 2. Ansicht «Üben»: Fremde Sicherungen und Einstellungen bleiben unberührt
  p = await seite('manifest.webmanifest');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('notatorGdToken', JSON.stringify({ token: 't', exp: Date.now() + 36e5 })); localStorage.setItem('notatorGregMode', 'details'); localStorage.setItem('notatorRecovery_v1:fremd', '{"savedAt":1}'); localStorage.setItem('notatorViewScale', '{"greg":1.3}'); });
  const merk = () => p.evaluate(() => JSON.stringify(['notatorGregMode', 'notatorRecovery_v1:fremd', 'notatorViewScale'].map(k => localStorage.getItem(k)))), vor = await merk();
  drive.datei = choral; await p.goto(U + '#ueben=' + ID + '&titel=' + encodeURIComponent('<b>Probe</b>')); await fertig(p); await klang(p); await p.waitForTimeout(500);
  ok('nur Noten und eigene Leiste', await p.evaluate(() => !document.getElementById('hdr').offsetHeight && !document.getElementById('greg-mobile-bar').offsetHeight && !document.getElementById('greg-quickbar').offsetHeight && document.getElementById('nt-ue').offsetHeight > 50 && ntChoralNoteEls(0).length > 50));
  ok('Vorgabe: Tonhöhe wie Orgel', await p.evaluate(() => document.querySelector('.nt-ton-z').textContent + ' ' + document.querySelector('.nt-ton-info').textContent) === '−5 beginnt auf C (wie Orgel)', await p.evaluate(() => document.querySelector('.nt-ton').textContent).catch(() => 0));
  await p.click('#nt-ue .gross'); await p.waitForTimeout(900); ok('spielt und markiert', await p.evaluate(() => ntPlay.state === 'play' && !!document.querySelector('.nt-playing')) && (await letzte(p)).p[0] === 60, await letzte(p));
  const q = await p.evaluate(() => { const r = ntChoralNoteEls(0)[22].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); const n1 = (await letzte(p)).p.length;
  await p.mouse.click(q[0], q[1]); await p.waitForTimeout(700); ok('Note antippen: spielt ab dort, kein Bearbeitungsfenster', (await letzte(p)).p.length < n1 - 15 && await p.evaluate(() => ntPlay.state === 'play' && !document.getElementById('greg-edit-pop')), (await letzte(p)).p.length);
  await p.keyboard.press('b'); await p.keyboard.press(','); await p.keyboard.press('Delete'); ok('Tasten bearbeiten nichts', await p.evaluate(() => gregEntries.length) === choral.entries.length);
  await p.click('#nt-ue button[title="Noten grösser"]'); await p.waitForTimeout(1200); ok('nichts Fremdes verändert', await merk() === vor, [vor, await merk()]);
  ok('keine eigene Sicherung, keine Bibliothekskopie', await p.evaluate(async () => !Object.keys(localStorage).some(k => /^notator(Recovery|KlRecovery)_v1:(?!fremd)/.test(k)) && !Object.keys(sessionStorage).some(k => /Autosave/.test(k)) && !(await gregLibAll()).length));

  // 3. Choral oder mit Orgelfassung (Build 544)
  const druck = () => p.evaluate(() => JSON.stringify([...document.querySelectorAll('.nt-playing')].map(x => ntChoralNoteEls(ntPlay.lauf.tunes[ntPlay.lauf.i].si || 0).indexOf(x)))), orgel = an => p.click('#nt-ue-orgel button:' + (an ? 'last' : 'first') + '-child');
  const laden = async d => { drive.datei = d; await p.goto('about:blank'); await p.goto(U + '#ueben=' + ID); await fertig(p); await klang(p); await p.waitForTimeout(400); }, teil = await p.evaluate(() => ntUeMitOrgel());
  await laden(choral); ok('Vorgabe «Nur Choral», Auswahl sichtbar', !teil && await p.evaluate(() => document.querySelector('#nt-ue-orgel [aria-pressed=true]').textContent) === 'Nur Choral');
  await p.click('#nt-ue .gross'); await p.waitForTimeout(600); const mel = (await letzte(p)).p; await p.evaluate(() => ntPlayStop());
  await orgel(true); await p.waitForTimeout(150); ok('Wählen allein spielt nichts', await p.evaluate(() => ntPlay.state) === 'stop');
  await p.click('#nt-ue .gross'); await p.waitForTimeout(900); let o = await letzte(p);
  ok('mit Orgel: gleiche Melodie (Lage der Orgel), dazu drei Begleitstimmen', [0, 12, -12].includes(o.p[0] - mel[0]) && mel.every((x, i) => o.p[i] - x === o.p[0] - mel[0]) && o.p.length > mel.length + 30 && await p.evaluate(() => ntPlay.lauf.tunes[0].seq.tracks.length) === 4, [mel.slice(0, 8), o.p.slice(0, 8), o.p.length]);
  ok('mitgelesen wird im Choral', await p.evaluate(() => { const e = document.querySelector('.nt-playing'); return !!e && !!e.closest('#greg-svg-wrap') && _ntTab === 'greg'; }));
  await p.waitForTimeout(1500); const d1 = await druck(); await orgel(false); await p.waitForTimeout(550); const d2 = await druck(), c1 = await letzte(p);
  ok('zurück auf «Nur Choral» während des Spielens: gleiche Stelle, einstimmig', c1.ab > 0.5 && c1.p.length === mel.length && Math.abs(JSON.parse(d2)[0] - JSON.parse(d1)[0]) <= 2, [d1, d2, c1.ab]);
  await p.click('#nt-ue .gross'); await p.waitForTimeout(100); const d3 = await druck(); await orgel(true); await p.waitForTimeout(600); ok('in der Pause umgeschaltet: bleibt in Pause', await p.evaluate(() => ntPlay.state) === 'pause');
  await p.click('#nt-ue .gross'); await p.waitForTimeout(250); const d4 = await druck(); ok('… und geht dort weiter', Math.abs(JSON.parse(d4)[0] - JSON.parse(d3)[0]) <= 1, [d3, d4]);
  const z = await p.evaluate(() => { const r = ntChoralNoteEls(0)[22].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.mouse.click(z[0], z[1]); await p.waitForTimeout(250);
  const d5 = await druck(); ok('Note antippen: Orgel spielt ab dort', (await letzte(p)).ab > 1 && await p.evaluate(() => !!ntPlay.lauf.tunes[0].orgel) && JSON.parse(d5)[0] <= 22 && JSON.parse(d5)[0] >= 19, d5);
  await p.evaluate(() => { ntPlayStop(); }); await p.click('#nt-ue .nt-ue-g button[aria-label="Höher"]'); await p.click('#nt-ue .gross'); await p.waitForTimeout(700); const h = await letzte(p); ok('Tonhöhe +1 verschiebt den ganzen Satz', h.p.length === o.p.length && h.p.every((x, i) => x === o.p[i] + 1), [h.p.slice(0, 5), o.p.slice(0, 5)]);
  await p.click('#nt-ue .nt-ue-g button[aria-label="Tiefer"]'); await p.evaluate(() => { ntPlayStop(); window._l.length = 0; ntPlayStartTone('greg'); }); await p.waitForTimeout(500); ok('Anfangston: ein Ton, Lage wie die Melodie', (await letzte(p)).p.join() === String(o.p[0]), await letzte(p));
  if (process.env.SHOT) for (const [w, hh] of [[1200, 800], [412, 850], [360, 740], [850, 412]]) { await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(700); await p.screenshot({ path: process.env.SHOT + w + '.png' }); } await p.setViewportSize({ width: 1200, height: 800 });
  await laden(choral); ok('Wahl bleibt gemerkt', await p.evaluate(() => ntUeMitOrgel()));
  // Alle Soll-Stücke, dazu Strophen, Antiphon mit Versen, zwei Abschnitte: beide Fassungen lesen dieselben gedruckten Noten in derselben Reihenfolge
  const D = path.join(ROOT, 'tests', 'pdf-lesen', 'cases'), L = [['Strophen', '%%\n(c4) A(f)ve(g) (;) Glo(h|Lau|Me)ri(g|dá|li)a(f|te|or) (::) A(f)men.(f.) (::)'], ['Strophen2', '%%\n(c4) Glo|Lau|Me(h)ri|dá|li(g)a|te|or(f.) (::) A(f)men.(f.) (::)'],
    ['Antiphon', '%%\n(c3) LU(e)men(f) ad(g) re(h)ve(g)la(f)ti(e)ó(f)nem.(e.) (::) Ps.() Nunc(e) di(f)mít(h)tis.(h.) (::) Lu(e)men.(f.) (::) Qui(h)a(h) vi(h)dé(g)runt.(h.) (::) Lu(e)men.(f.) (::)']];
  fs.readdirSync(D).forEach(x => { const f = path.join(D, x, 'expected.json'); if (fs.existsSync(f)) (JSON.parse(fs.readFileSync(f)).pieces || []).forEach((q, i) => { if (q.systems && q.systems.length) L.push([x + '#' + i, '%%\n(' + (q.clef || 'c4') + ') ' + q.systems.join('\n')]); }); });
  const falsch = []; let nn = 0; await p.evaluate(() => new Promise(r => clEnsureAbcjs(r)));
  for (const [id, g] of L) { const r = await p.evaluate(async g => { try { gregClear(); clState = {}; clNormalizeState(); gregImportGABCString(g, { quietClef: true }); gregRender(); const roh = clParseGabc(gregBuildGABC()).rawNotes; for (let i = 0; i < 60 && ntChoralNoteEls(0).length !== roh; i++) await new Promise(r => setTimeout(r, 50)); const a = ntPlayChoralTunes(), b = ntUeOrgelTunes(), f = t => t.els && t.els.folge.map(x => x.i).join(); const k = b[0].els(b[0].notes.length - 1).length;
      const mit = [Math.floor(gregEntries.length / 2)].map(i => { const nr = clParseGabc(gregBuildGABC()).rawNotes - clParseGabc(gregEntriesToBody(gregEntries.slice(i), gregClefVal, '')).rawNotes, t = ntUeOrgelTunes({ list: [{ gabc: '', si: 0, off: nr }] }); return !t.length || t[0].seq.startAb >= 0; })[0];
      return { ok: !!f(a[0]) && f(a[0]) === f(b[0]) && k > 0 && mit, n: b[0].els.folge.length, a: (f(a[0]) || '-').slice(0, 120), b: f(b[0]).slice(0, 120), k }; } catch (e) { return { err: e.message }; } }, g); nn += r.n || 0; if (!r.ok) falsch.push([id, r]); }
  ok(L.length + ' Stücke, ' + nn + ' Noten: Choral und Orgel lesen dieselben Noten', !falsch.length, falsch.slice(0, 4));
  const ohne = JSON.parse(JSON.stringify(choral)); ohne.classic.accomp = false; await laden(ohne); ok('ohne Begleitsatz: keine Auswahl, Choral spielt', await p.evaluate(() => !document.getElementById('nt-ue-orgel') && !ntUeMitOrgel()));
  const zwei = await p.evaluate(() => { const g = n => '%%\n(c4) ' + n; gregClear(); gregImportGABCString(g('A(f)b(g)c(h)d(h) (::)'), {}); gregAddSection(); gregImportGABCString(g('E(d)f(e)g(f)h(d) (::)'), {}); return gregBuildStateObject(); }).catch(e => ({ err: e.message }));
  if (!zwei.err) { zwei.classic.accomp = true; await laden(zwei); const q2 = await p.evaluate(() => ({ n: gregSections.length, t: ntUeOrgelTunes().map(t => [t.si, t.els(0).length]) })); ok('zwei Abschnitte: beide mit Orgel und Mitlesen', q2.n === 2 && JSON.stringify(q2.t) === '[[0,1],[1,1]]', q2);
    await p.evaluate(() => { ntPlaySecSet('1'); }); ok('… nur ein Abschnitt wählbar', await p.evaluate(() => ntUeOrgelTunes().map(t => t.si).join()) === '1', await p.evaluate(() => ntPlay.sec)); } else ok('zwei Abschnitte', false, zwei);
  const handS = JSON.parse(JSON.stringify(choral)); await laden(choral); handS.classic.manualAbcAcc = await p.evaluate(() => clBuild().abc); await laden(handS);
  await p.click('#nt-ue .gross'); await p.waitForTimeout(900); ok('von Hand bearbeiteter Orgeltext: wird gespielt, Mitlesen im Choral', (await letzte(p)).p.length > mel.length + 30 && JSON.parse(await druck())[0] >= 0, [(await letzte(p)).p.length, await druck()]);
  await p.evaluate(() => ntPlayStop());
  drive.datei = klassisch; await p.goto('about:blank'); await p.goto(U + '#ueben=' + ID); await fertig(p); await klang(p); await p.waitForTimeout(500);
  await p.click('#nt-ue .gross'); await p.waitForTimeout(700); ok('mehrstimmiges Stück (Klassisch): spielt, ohne Tonhöhe', await p.evaluate(() => ntPlay.source === 'kl' && ntPlay.state === 'play' && !document.querySelector('#nt-ue .nt-ton-z') && !document.getElementById('nt-ue-orgel')), await p.evaluate(() => document.getElementById('nt-ue-info').textContent));
  await p.click('#nt-ue button[title="Langsamer"]'); await p.waitForTimeout(700); ok('… Tempo wirkt sofort', (await p.evaluate(() => window._l.map(x => x.total))).length > 1 && await p.evaluate(() => window._l[1].total > window._l[0].total));
  drive.status = 404; await p.goto('about:blank'); await p.goto(U + '#ueben=' + ID); await p.waitForSelector('#nt-ue-info.fehler'); ok('kein Zugriff: klare Meldung', /nicht freigegeben/.test(await p.textContent('#nt-ue-info')));
  await p.evaluate(() => localStorage.removeItem('notatorGdToken')); await p.goto('about:blank'); await p.goto(U + '#ueben=' + ID); await p.waitForSelector('#nt-ue-info button'); ok('ohne Anmeldung: Knopf «Mit Google anmelden»', true);
  if (errs.length) { bad++; console.log('  ✗ Seitenfehler: ' + errs.join(' | ')); }
  console.log(bad ? bad + ' FEHLER' : 'Alles ok.'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('Abbruch:', e.message); process.exit(1); });
