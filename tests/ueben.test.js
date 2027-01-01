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
  drive.datei = klassisch; await p.goto('about:blank'); await p.goto(U + '#ueben=' + ID); await fertig(p); await klang(p); await p.waitForTimeout(500);
  await p.click('#nt-ue .gross'); await p.waitForTimeout(700); ok('mehrstimmiges Stück (Klassisch): spielt, ohne Tonhöhe', await p.evaluate(() => ntPlay.source === 'kl' && ntPlay.state === 'play' && !document.querySelector('#nt-ue .nt-ton-z')), await p.evaluate(() => document.getElementById('nt-ue-info').textContent));
  await p.click('#nt-ue button[title="Langsamer"]'); await p.waitForTimeout(700); ok('… Tempo wirkt sofort', (await p.evaluate(() => window._l.map(x => x.total))).length > 1 && await p.evaluate(() => window._l[1].total > window._l[0].total));
  drive.status = 404; await p.goto('about:blank'); await p.goto(U + '#ueben=' + ID); await p.waitForSelector('#nt-ue-info.fehler'); ok('kein Zugriff: klare Meldung', /nicht freigegeben/.test(await p.textContent('#nt-ue-info')));
  await p.evaluate(() => localStorage.removeItem('notatorGdToken')); await p.goto('about:blank'); await p.goto(U + '#ueben=' + ID); await p.waitForSelector('#nt-ue-info button'); ok('ohne Anmeldung: Knopf «Mit Google anmelden»', true);
  if (errs.length) { bad++; console.log('  ✗ Seitenfehler: ' + errs.join(' | ')); }
  console.log(bad ? bad + ' FEHLER' : 'Alles ok.'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('Abbruch:', e.message); process.exit(1); });
