// Bereich «Klassisch» (Build 491): Notenmodell, Setzen und Anpassen per Maus und Tasten, Text, MusicXML-Rundlauf, Speichern/Öffnen,
// Teilen-Link, Wiedergabe-Folge mit stummen Stimmen, PDF, fremde Daten. Braucht abcjs aus npm (npm install --no-save abcjs@6.7.1)
// oder KL_ABCJS=<Pfad>/abcjs-basic-min.js. Aufruf: node tests/klassisch.test.js [Bilder-Ordner]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
let ABC = process.env.KL_ABCJS || process.env.VISUAL_ABCJS; if (!ABC) try { ABC = require.resolve('abcjs/dist/abcjs-basic-min.js', { paths: [process.cwd(), path.join(__dirname, '..')] }); } catch (e) {}
if (!ABC) { console.log('übersprungen: abcjs nicht installiert (npm install --no-save abcjs@6.7.1)'); process.exit(0); }
const dir = process.argv[2]; let bad = 0; const eq = (n, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b), o = x === y; if (!o) bad++; console.log((o ? '  ✓ ' : '  ✗ ') + n + (o ? '' : '\n      ist  ' + x + '\n      soll ' + y)); };
const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const open = async (w, h, extra) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: w, height: h } }, extra)); await ctx.route(/^https?:\/\//, r => /abcjs-basic-min\.js$/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(ABC) }) : r.abort());
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (/Refused to|Content Security/.test(m.text())) p.errs.push(m.text()); });
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(3000); await p.evaluate(() => closeModal()); await p.click('#tab-klassisch'); await p.waitForTimeout(500); return p;
  };
  const p = await open(1500, 950);
  const ev = f => p.evaluate(f), names = (v, part) => p.evaluate(([v, part]) => kl.sc.parts[part || 0].ms.map(m => m.v[v].map(e => (e.r ? 'P' : e.p.map(klPitchName).join('+')) + e.d + (e.dt ? '.' : '') + (e.tu ? 't' : '') + (e.tie ? '~' : '') + (e.sl ? '(' : '')).join(' ')).join(' | '), [v, part]);
  // Bildschirmpunkt: Takt m, Anteil im Takt, Stufe, Stimme
  const pt = (m, f, s, v) => p.evaluate(([m, f, s, v]) => { const g = kl.geo[0], L = g.lines.find(l => m >= l.a && m <= l.b), st = kl.sc.voices[v].st, x = k => { const q = L.bars.find(b => b.m === k); return q ? q.x : null; }, l = m > L.a ? x(m - 1) : L.x0, r = x(m) || L.x1, q = new DOMPoint(l + (r - l) * f, klStepToY(kl.sc, st, L.staffs[st], s)).matrixTransform(g.svg.getScreenCTM()); return [q.x, q.y]; }, [m, f, s, v]);
  const note = (v, m, i) => p.evaluate(([v, m, i]) => { const q = klEvGeo(0, v, m, i), h = q.e.heads[0], d = new DOMPoint(h.x + h.width / 2, h.y + h.height / 2).matrixTransform(q.g.svg.getScreenCTM()); return [d.x, d.y]; }, [v, m, i]);
  const click = async (c, o) => { await p.mouse.move(...c); await p.mouse.click(...c, o); await p.waitForTimeout(120); };

  await p.click('#tab-klassisch'); await p.keyboard.press('Tab'); eq('Tab wechselt die Stimme auch gleich nach dem Klick auf den Reiter', await ev(() => kl.v), 1);
  await p.click('#kl-mode [data-mode=edit]'); await p.keyboard.press('Tab'); eq('… und nach einem Klick in der Kopfleiste', await ev(() => kl.v), 2); await ev(() => klSetVoice(0));
  console.log('Setzen und Anpassen');
  for (const [f, s] of [[.25, 31], [.5, 32], [.75, 33], [.95, 34]]) await click(await pt(0, f, s, 0));
  eq('vier Klicks = vier Viertel, h in C-Dur', await names(0), "f'4 g'4 a'4 h'4");
  await click(await pt(1, .5, 35, 0)); eq('Takt voll → Klick dahinter beginnt den nächsten', await names(0), "f'4 g'4 a'4 h'4 | c''4");
  await click(await pt(0, .5, 20, 2)); eq('Klick ins untere System setzt den Tenor', [await names(2), await ev(() => kl.v)], ["H4 | ", 2]);
  await ev(() => klSetVoice(0)); const c2 = await note(0, 0, 1); await click(c2); ok('Klick auf eine Note öffnet das Notenfenster', await ev(() => !!document.getElementById('kl-pop') && kl.sel.i === 1));
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('+'); await p.keyboard.press('2'); await p.waitForTimeout(100);
  eq('Pfeil hoch, ♯, Halbe', await names(0), "f'4 ais'2 a'4 h'4 | c''4");
  ok('Takt mit falscher Länge wird gemeldet', await ev(() => document.getElementById('kl-check').textContent.includes('1 Takt') && klCheck(klPart()).length === 1));
  await p.keyboard.press('4'); await p.keyboard.press('Escape'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(100);
  eq('dreimal rückgängig', await names(0), "f'4 a'4 a'4 h'4 | c''4");
  const c0 = await note(0, 0, 0); await p.mouse.move(...c0); await p.mouse.down(); await p.mouse.move(c0[0], c0[1] + 6, { steps: 2 }); await p.mouse.move(c0[0], c0[1] + 7.8, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(150);
  eq('Note mit der Maus ziehen', await names(0), "d'4 a'4 a'4 h'4 | c''4");
  await ev(() => klSetCursor(0, 0, 1)); await p.keyboard.press('8'); await p.keyboard.press('e'); await p.keyboard.press('f'); await p.waitForTimeout(100);
  eq('Einfügemarke: Tasten fügen dort ein', await names(0), "d'4 e'8 f'8 a'4 a'4 h'4 | c''4");
  await ev(() => { kl.sel = null; kl.cur = null; klRebar(klPart(), 0); klChanged(); }); eq('Takte neu einteilen', await names(0), "d'4 e'8 f'8 a'4 a'4 | h'4 c''4");
  await p.keyboard.press('1'); await p.keyboard.press('g'); await p.waitForTimeout(100); eq('Zu lange Note wird über den Taktstrich gebunden', await names(0), "d'4 e'8 f'8 a'4 a'4 | h'4 c''4 g'2~ | g'2");
  await click(await note(0, 0, 0)); await click(await note(0, 0, 2), { modifiers: undefined }); await ev(() => { klSelect(0, 0, 0, 0); klSelect(0, 0, 0, 2, true); klCopy(); klSetVoice(1); klPaste(); });
  eq('Bereich kopieren und in den Alt einfügen', await names(1), "d'4 e'8 f'8 |  | ");
  await ev(() => { klSelect(0, 0, 2, 0); klDelete(); }); eq('Löschen', await names(0), "d'4 e'8 f'8 a'4 a'4 | h'4 c''4 g'2~ | ");

  console.log('Text');
  await ev(() => { klTextApply(klPart(), 0, 0, '1. Tan-tum er-go Sa-cra-mén-tum ve-ne'); klTextApply(klPart(), 0, 1, '2. Ge-ni-tó-ri'); klChanged(); });
  eq('Text verteilt, Rest wartet', await ev(() => [klSeq(klPart(), 0).map(x => (x.e.ly || [])[0] || ''), klPart().tq[0][0], klTextOf(klPart(), 0, 1)]), [['1. Tan-', 'tum', 'er-', 'go', 'Sa-', 'cra-', 'mén-', 'tum'], ['ve-', 'ne'], '2. Ge-ni-tó-ri']);
  await ev(() => { klSeq(klPart(), 0).pop().e.tie = 0; klSetVoice(0); kl.d = 4; klPlace([{ s: 32, a: 0 }]); }); eq('nächste Note bekommt die nächste Silbe', await ev(() => klSeq(klPart(), 0).pop().e.ly[0]), 've-');
  await click(await note(0, 0, 1)); await p.click('#kl-pop [data-k=ly0]'); await p.keyboard.press('Control+a'); await p.keyboard.type('ta'); await p.keyboard.press('-'); await p.waitForTimeout(150);
  eq('Silbe im Notenfenster, «-» springt weiter', await ev(() => [klPart().ms[0].v[0][1].ly[0], kl.sel.i, document.activeElement.dataset.k]), ['ta-', 2, 'ly0']);
  ok('Liedtext steht im Notenbild', await ev(() => document.getElementById('kl-score').textContent.includes('mén')));

  console.log('Textspuren');
  {
    const t = await open(1500, 1000), e = (f, a) => t.evaluate(f, a), lines = () => e(() => kl.geo[0].texts.map(x => x.v + '.' + x.k + x.at).join(' '));
    const C = (v, m, i) => e(([v, m, i]) => { const r = document.querySelector('.kl-syl[data-v="' + v + '"][data-m="' + m + '"][data-i="' + i + '"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [v, m, i]);
    await e(() => { const M = () => ({ v: [0, 2, 7, 14].map(k => [32, 33, 34, 33].map(s => ({ d: 4, p: [{ s: s - k, a: 0 }] }))), bar: '|' }); klLoadScore({ set: 'satb', title: 'Spuren', parts: [{ key: 0, mt: [4, 4], ms: [M(), M(), M()] }] }, {}); klSetMode('edit'); const p = klPart(); klTextApply(p, 0, 0, '1. Tan-tum er-go [Sacramentum venere-] mur a-men'); klTextApply(p, 0, 1, '2. Ge-ni-tó-ri'); klTextApply(p, 3, 0, 'O _ _ _ a-men'); klChanged(); });
    await t.waitForTimeout(300); eq('Vorgabe: Oberstimme in der Mitte, Bass unten', await lines(), '0.0mm 0.1mm 3.0uu');
    eq('mehrere Wörter auf einer Note, Rundlauf der Schreibweise', await e(() => [klPart().ms[1].v[0][0].ly[0], klTextOf(klPart(), 0, 0)]), ['Sacramentum venere-', '1. Tan-tum er-go [Sacramentum venere]-mur a-men']);
    // Lage im Bild: über/unter/zwischen, ohne Berührung mit Noten oder anderen Zeilen
    const clash = () => e(() => { const s = kl.geo[0].svg, T = [...s.querySelectorAll('.kl-syl')].map(n => { const b = n.getBBox(); return { x0: b.x, x1: b.x + b.width, y: +n.getAttribute('y') }; }), H = [...s.querySelectorAll('.abcjs-notehead,.abcjs-stem')].map(n => n.getBBox()); let c = 0; T.forEach((a, i) => { T.slice(i + 1).forEach(b => { if (Math.abs(a.y - b.y) < 18 && a.x0 < b.x1 && b.x0 < a.x1) c++; }); H.forEach(h => { if (a.x0 < h.x + h.width && h.x < a.x1 && a.y - 12 < h.y + h.height && h.y < a.y + 3) c++; }); }); return c; });
    const order = () => e(() => { const L = kl.geo[0].lines[0], S = L.staffs; return kl.geo[0].texts.filter(x => x.L === L).map(x => [x.y, x.v + '.' + x.k]).concat([[S[0].top, 'oben'], [S[1].top, 'unten']]).sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' '); });
    await e(() => { const p = klPart(); klTextApply(p, 1, 0, 'Al-le-lu-ia a-men'); klTextApply(p, 2, 0, 'Glo-ri-a tí-bi'); klAtOwn(kl.sc).forEach((a, v) => klTextVoiceAt(kl.sc, v, a)); klChanged(); }); await t.waitForTimeout(300);
    eq('jede Stimme eigener Text: Reihenfolge von oben nach unten', await order(), '0.0 0.1 oben 1.0 2.0 unten 3.0'); eq('nichts berührt sich', await clash(), 0); if (dir) await (await t.$('#kl-score')).screenshot({ path: dir + '/textspuren.png' });
    eq('Speichern und Laden behält die Lage', await e(() => { const a = JSON.stringify(kl.sc.tx); return JSON.stringify(klNorm(JSON.parse(JSON.stringify(kl.sc))).tx) === a && !klNorm({ tx: { '0.0': { at: 'constructor' }, 'x': 1 } }).tx; }), true);
    eq('MusicXML: Lage über/unter und kursiv', await e(() => { klTextSet(kl.sc, 0, 1, { it: 1 }); const x = klXmlExport(kl.sc), r = klXmlImport(x).score; return [/<lyric number="1" placement="above">/.test(x), klTextAt(r, 0, 0), klTextAt(r, 0, 1), klTextIt(r, 0, 1), klTextAt(r, 1, 0), klTextAt(r, 2, 0), klTextAt(r, 3, 0)]; }), [true, 'oo', 'oo', true, 'mm', 'uo', 'uu']);
    // Bedienung
    await t.mouse.click(...await C(1, 0, 1)); await t.waitForTimeout(150); eq('Klick auf eine Silbe öffnet das Notenfenster beim Silbenfeld', await e(() => [kl.sel.v, kl.sel.i, document.activeElement.dataset.k, document.activeElement.value]), [1, 1, 'ly0', 'le-']);
    await t.click('#kl-pop button:has-text("Lage")'); await t.click('#kl-at-menu button:has-text("in der Mitte")'); await t.waitForTimeout(200); eq('Lage im Notenfenster', await e(() => klTextAt(kl.sc, 1, 0)), 'mm'); await t.keyboard.press('Escape');
    const [x, y] = await C(3, 0, 0); await t.mouse.move(x, y); await t.mouse.down(); await t.mouse.move(x, y - 40, { steps: 3 }); const [, y2] = await C(2, 0, 0); await t.mouse.move(x, y2, { steps: 5 }); await t.mouse.up(); await t.waitForTimeout(250);
    eq('Textzeile mit der Maus ziehen; ↩ macht es rückgängig', [await e(() => klTextAt(kl.sc, 3, 0)), await e(() => { klUndo(); return klTextAt(kl.sc, 3, 0); })], ['uo', 'uu']);
    await e(() => klTextDialog()); await t.waitForTimeout(150); eq('Textfenster zeigt alle Spuren', await e(() => [...document.querySelectorAll('.kl-tr')].map(d => d.querySelector('select').selectedOptions[0].textContent + ' ' + d.querySelector('b').textContent)), ['Sopran 1. Strophe', 'Sopran 2. Strophe', 'Alt 1. Strophe', 'Tenor 1. Strophe', 'Bass 1. Strophe']);
    await t.selectOption('.kl-tr:nth-child(2) select >> nth=0', '2'); await t.click('#modal-body button:has-text("Ein Text für alle")'); await t.click('#modal-btns button:has-text("Übernehmen")'); await t.waitForTimeout(250);
    eq('Spur einer anderen Stimme zuordnen, «Ein Text für alle»', await e(() => [klTextOf(klPart(), 0, 1), klTextOf(klPart(), 2, 1), klTextOf(klPart(), 0, 0).slice(0, 11), [0, 1, 2, 3].map(v => klTextAt(kl.sc, v, 0)).join(), klTextAt(kl.sc, 2, 1)]), ['', '2. Ge-ni-tó-ri', '1. Tan-tum ', 'mm,mm,uu,uu', 'uu']);
    eq('immer noch keine Berührung', await clash(), 0); eq('keine Seitenfehler', t.errs, []); await t.context().close();
  }

  console.log('Modell, Tonarten, MusicXML');
  eq('Tonnamen hin und zurück', await ev(() => ["c'", "fis'", "b", "es''", "As", "h", "C,", "ges'", "his'"].map(n => { const t = klParsePitches(n); return t && klPitchName(t[0]); })), ["c'", "fis'", "b", "es''", "As", "h", "C,", "ges'", "his'"]);
  eq('Transponieren über alle Tonarten: Halbtöne und Vorzeichnung stimmen', await ev(() => { const f = []; for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) for (const d of [-1, 0, 1]) { const s = klKeyShift(a, b, d), t = klMidi(28, klKeyAlt(a, 28)); const p = { key: a, ms: [{ v: [[{ d: 4, p: [{ s: 28, a: klKeyAlt(a, 28) }] }]] }] }; klTranspose(p, s.dS, s.dM, b); const n = p.ms[0].v[0][0].p[0]; if (klMidi(n.s, n.a) !== t + s.dM || n.a !== klKeyAlt(b, n.s) || Math.abs(s.dM) > 11) f.push([a, b, d, s, n]); } return f.slice(0, 3); }), []);
  const S = { v: 1, set: 'satb', title: 'Probe', sub: 'Unter', comp: 'N. N.', tempo: 90, size: 740, more: '3. Dritte Strophe', voices: undefined, parts: [
    { t: 'Cantores', key: -1, mt: [3, 4], pu: 48, ms: [{ v: [[{ d: 4, p: [{ s: 32, a: 0 }], ly: ['O', 'A'] }], [], [], []], bar: '|' }, { rs: 1, v: [[{ d: 8, tu: 1, p: [{ s: 33, a: 0 }], ly: ['sa-', 'ma-'], sl: 1 }, { d: 8, tu: 1, p: [{ s: 34, a: -1 }], sl: 1 }, { d: 8, tu: 1, p: [{ s: 35, a: 0 }] }, { d: 2, p: [{ s: 34, a: 0 }], fm: 1, ly: ['lu', 'ri'], tie: 1 }], [{ d: 2, dt: 1, p: [{ s: 31, a: 1 }] }], [{ d: 4, r: 1 }, { d: 2, p: [{ s: 25, a: 0 }, { s: 27, a: -1 }] }], [{ d: 2, dt: 1, p: [{ s: 17, a: 0 }], br: 1, an: 'dolce' }]], bar: ':|' }, { v: [[{ d: 2, dt: 1, p: [{ s: 34, a: 0 }] }], [], [], []], bar: '|' }] },
    { t: '', key: 2, mt: null, pu: 0, ms: [{ v: [[{ d: 0, p: [{ s: 32, a: 0 }], ly: ['Dómine'] }, { d: 4, p: [{ s: 31, a: 1 }], ly: ['non'] }], [{ d: 0, p: [{ s: 30, a: 0 }] }, { d: 4, p: [{ s: 29, a: 0 }] }], [], []], bar: '||' }, { v: [[{ d: 1, p: [{ s: 32, a: 0 }] }], [], [], []], bar: '|' }] }] };
  const rt = await p.evaluate(S => { delete S.voices; klLoadScore(S, {}); const a = JSON.stringify(kl.sc.parts), r = klXmlImport(klXmlExport(kl.sc)); return { gleich: JSON.stringify(r.score.parts) === a, a, b: JSON.stringify(r.score.parts), v: r.score.voices.map(v => v.k + v.st + v.clef).join(), t: [r.score.title, r.score.comp, r.score.tempo] }; }, S);
  ok('MusicXML-Rundlauf: Triole, Bögen, Wiederholung, Akkord, Strophen, ohne Takt, zwei Abschnitte', rt.gleich, { ist: rt.b, soll: rt.a }); eq('Stimmen und Kopf aus MusicXML', [rt.v, rt.t], ['S0treble,A0treble,T1bass,B1bass', ['Probe', 'N. N.', 90]]);
  await p.waitForTimeout(400); if (dir) await p.screenshot({ path: path.join(dir, 'klassisch-pc.png') });
  ok('Gezeichnet: beide Abschnitte, alle Noten zugeordnet', await ev(() => kl.geo.length === 2 && kl.geo.every(g => g.lines.reduce((n, L) => n + L.evs.length, 0) === kl.sc.parts[g.pi].ms.reduce((n, m) => n + m.v.reduce((a, v) => a + v.length, 0), 0))));
  eq('Vorzeichen im ABC: nur wo nötig', await ev(() => /\[V:v0\] (.*)/.exec(klPartAbc(kl.sc, 0, [[0, 2]], {}).abc)[1].replace(/\s+/g, ' ').trim()), "G |: (3:2:3(A/2B/2c/2) !fermata!=B2- :| B3 ||");

  console.log('Wiedergabe');
  const au = await ev(() => { const q = off => kl.tunes[0].setUpAudio({ voicesOff: off, qpm: 90 }).tracks.map(t => t.filter(x => x.cmd === 'note' && x.volume > 0).length); kl.mute = { 1: true }; const t = klPlayTunes(); const r = { alle: q([]), ohneA: q(t[0].voicesOff), qpm: t[0].qpm, n: t.length }; kl.mute = {}; return r; });
  ok('Stimme stumm: Alt fehlt, die anderen bleiben (Wiederholung ausgespielt)', au.qpm === 90 && au.n === 2 && JSON.stringify([au.alle, au.ohneA]) === '[[8,2,4,2],[8,0,4,2]]', au);
  eq('Tonhöhen klingen richtig', await ev(() => { const t = kl.tunes[0].setUpAudio({ qpm: 90 }).tracks[0].filter(x => x.cmd === 'note').map(x => x.pitch); return t.slice(0, 5); }), [67, 69, 70, 72, 71]);
  eq('Tenorschlüssel klingt wie notiert (Oktave)', await ev(() => { const s = klNewScore('ttbb'); s.parts[0].ms[0].v[0] = [{ d: 1, p: [{ s: 26, a: 0 }] }]; const h = document.createElement('div'); document.body.appendChild(h); const r = klDraw(h, s, { width: 700 }); const t = r.tunes[0].setUpAudio({}).tracks[0].filter(x => x.cmd === 'note')[0].pitch; h.remove(); return [t, klMidi(26, 0)]; }), [57, 57]);
  eq('Anfangstöne', await ev(() => klStartTone()), '[=G]');

  console.log('Speichern, Öffnen, Teilen, PDF');
  const sv = await ev(async () => { window.gdConfigured = () => false; const o = window.prompt; window.prompt = () => 'Probe Chor'; const r = await klSave(); window.prompt = o; const all = await gregLibAll(), rec = all.find(x => x.title === 'Probe Chor'); const g = gregBuildStateObject(); return { r, kind: rec && rec.state.kind, sauber: !klIsDirty(), datei: document.getElementById('kl-vb-title').textContent, choral: (g.entries || []).length }; });
  eq('gespeichert, Choral unberührt', sv, { r: true, kind: 'klassisch', sauber: true, datei: '📄 Probe Chor', choral: 0 });
  const lo = await ev(async () => { const a = JSON.stringify(kl.sc); switchTab('greg'); gregImportGABCString('%%\n(c4) Ti(f)me(g)', {}); const id = kl.libId; kl.sc = klNewScore('s1'); kl.base = klSig(kl.sc); gregLibLoadEntry(id); await new Promise(r => setTimeout(r, 900)); return { tab: window._ntTab, gleich: JSON.stringify(kl.sc) === a, modus: kl.mode, choral: gregEntries.filter(e => e.type === 'note').length, dialog: document.getElementById('modal-bg').classList.contains('open') }; });
  eq('aus der Bibliothek geöffnet; offenes Choralstück bleibt', lo, { tab: 'klassisch', gleich: true, modus: 'view', choral: 2, dialog: false });
  const li = await ev(async () => { const d = await gregLibCollect(false), it = d.items.find(x => x.title === 'Probe Chor'); const m = ntMetaToAppProps({}); return [it.kl, ntLibMatches(it, { kind: 'Klassisch' }), ntLibMatches(it, { kind: 'Choral' }), !!m]; }); eq('Bibliothek kennt die Notation und filtert', li, [true, true, false, true]);
  const sh = await ev(async () => { const code = await ntShareEncode(ntShareState()); kl.sc = klNewScore('s1'); kl.base = klSig(kl.sc); history.replaceState(null, '', location.pathname + '#n=' + code); ntShareCheckIncoming(); await new Promise(r => setTimeout(r, 900)); const r = [kl.sc.title, kl.sc.parts.length, kl.libId, document.getElementById('modal-title').textContent]; closeModal(); return r; });
  eq('Teilen-Link öffnet in «Klassisch»', sh, ['Probe', 2, null, '🔗 Geteiltes Stück']);
  const pd = await ev(() => { const a = klPdfPairs(kl.sc); return a.map(x => [/<svg/.test(x.svg), x.lineBoxes.length > 0, /kl-ov|kl-actv/.test(x.svg)]); }); eq('PDF-Seitenbilder je Abschnitt, ohne Bearbeitungsfarben', pd, [[true, true, false], [true, true, false]]);

  const mp = await ev(async () => { const rec = (await gregLibAll()).find(x => x.title === 'Probe Chor'); ntMappeSetCur({ title: 'M', subtitle: '', cover: false, newPage: true, items: [{ ref: { src: 'local', id: rec.id }, title: 'Probe Chor', version: 'kl' }, { ref: { src: 'local', id: rec.id }, title: 'falsch', version: 'greg' }] }); const o = window.gregAssemblePdf; const r = await new Promise(res => { window.gregAssemblePdf = l => res(l); ntMappeBuild(); setTimeout(() => res(null), 6000); }); window.gregAssemblePdf = o; closeModal(); return r && r.map(x => [/<svg/.test(x.svg), x.itemIdx]); });
  eq('Mappe nimmt klassische Stücke auf, falsche Fassung wird übersprungen', mp, [[true, 0], [true, 0]]);
  eq('Drive-Datei trägt die Art «klassisch»', await ev(async () => { const o = window.gdFetch; let b = ''; window.gdFetch = async (u, x) => { b = x.body; return { json: async () => ({ id: '1' }) }; }; await gdUploadRaw('a.notator', klState(), null, 'f'); const k = /"kind":"klassisch"/.test(b.split('\r\n\r\n')[1]); b = ''; await gdUploadRaw('b.notator', gregBuildStateObject(), null, 'f'); window.gdFetch = o; return [k, /"kind"/.test(b.split('\r\n\r\n')[1])]; }), [true, false]);
  await ev(() => switchTab('klassisch'));

  console.log('Fremde Daten');
  await ev(() => { window._x = 0; const h = '<img src=x onerror="window._x=1">'; klLoadScore({ title: h, sub: h, comp: h, more: h, tempo: h, size: h, set: h, voices: [{ n: h, k: h, st: h, clef: h, stem: h }], parts: [{ t: h, key: h, mt: h, ms: [{ bar: h, v: [[{ d: h, an: h, ly: [h, h], p: [{ s: 30, a: h }] }, null, { p: [{ s: h }] }]] }, null] }, null] }, {}); klSetMode('edit'); klSelect(0, 0, 0, 0); });
  await p.waitForTimeout(300); await ev(() => { klPieceDialog(); }); await p.waitForTimeout(200); await ev(() => { closeModal(); klTextDialog(); }); await p.waitForTimeout(200); await ev(() => { closeModal(); klShareTest = 0; ntShareShow('kl'); }); await p.waitForTimeout(300);
  ok('HTML in allen Feldern bleibt Text', await ev(() => window._x === 0 && !document.querySelector('#klassisch-panel img, #modal img, #kl-pop img')));
  eq('keine Seitenfehler', p.errs, []); await p.context().close();

  console.log('Notenleser → Notator (gleicher Ursprung nachgebildet)');
  {
    const ROOT = path.join(__dirname, '..'), O = 'https://krohnoshub.github.io/notator/', ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\//, r => { const u = r.request().url().split(/[?#]/)[0]; if (/abcjs-basic-min\.js$/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(ABC) }); if (!u.startsWith(O)) return r.abort(); const q = path.join(ROOT, u.slice(O.length) || 'index.html'), z = fs.existsSync(q) && fs.statSync(q).isDirectory() ? path.join(q, 'index.html') : q;
      return fs.existsSync(z) ? r.fulfill({ status: 200, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }[path.extname(z)] || 'application/octet-stream', body: fs.readFileSync(z) }) : r.fulfill({ status: 404, body: '' }); });
    const N = await ctx.newPage(), L = await ctx.newPage(); const er = []; [N, L].forEach(x => x.on('pageerror', e => er.push(e.message)));
    await N.goto(O); await N.waitForTimeout(2500); await L.goto(O + 'klassisch-test/'); await L.waitForTimeout(800);
    const xml = '<score-partwise><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>-1</fifths></key><time><beats>2</beats><beat-type>4</beat-type></time></attributes><note id="nt1"><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note><note id="nt2"><!-- imgpos: 1, 2 --><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note></measure></part></score-partwise>';
    const send = () => L.evaluate(xml => { const m = { xml, xmlId: xml, noten: [{ id: 'nt1' }, { id: 'nt2' }], versch: new Set(['nt2']) }; seiten.length = 0; seiten.push({ id: 1, name: 'Tantum · S. 1', stand: 'gelesen', e: m, bild: '' }); gewaehlt = seiten[0]; uebergeben(lesbar()); }, xml);
    await send(); await L.waitForTimeout(1700);
    eq('offenes Notator übernimmt sofort; unsichere Note markiert', [await N.evaluate(() => [window._ntTab, kl.sc.title, kl.sc.parts[0].key, kl.sc.parts[0].ms[0].v[0].map(e => klPitchName(e.p[0]) + (e.q ? '?' : '')), document.getElementById('kl-check').textContent, document.getElementById('modal-title').textContent]), await L.textContent('#ueb-stand')],
      [['klassisch', 'Tantum', -1, ["f'", "b'?"], '⚠ 1 unsichere Note', 'Gelesenes Blatt übernommen'], '✓ Übernommen. Du kannst diesen Tab schliessen und in Notator unter «Klassisch» weiterarbeiten.']);
    await N.evaluate(() => closeModal()); await N.click('#kl-check'); await N.click('#kl-pop button:has-text("stimmt")'); eq('«✓ stimmt» entfernt die Markierung', await N.evaluate(() => [kl.sc.parts[0].ms[0].v[0][1].q || 0, document.getElementById('kl-check').style.display]), [0, 'none']);
    await N.close({ runBeforeUnload: false }); await send(); await L.waitForTimeout(4500); eq('ohne offenes Notator: öffnet Notator mit dem Blatt', await L.evaluate(() => typeof kl !== 'undefined' && [window._ntTab, kl.sc.title, localStorage.getItem('notatorKlInbox')]), ['klassisch', 'Tantum', null]);
    await L.evaluate(() => closeModal()); await L.evaluate(() => { klPlace([{ s: 30, a: 0 }]); window._ntReloadOk = true; }); await L.reload(); await L.waitForTimeout(3000); eq('nach dem Neuladen: gleicher Stand, gleicher Reiter', await L.evaluate(() => [window._ntTab, klSeq(kl.sc.parts[0], 0).length, klIsDirty()]), ['klassisch', 3, true]);
    // Seiten mit wechselnder Besetzung und verschieden vielen Taktstrichen
    await L.goto(O + 'klassisch-test/'); await L.waitForTimeout(800);
    const nt = (st, o, x, y, ch) => '<note>' + (ch ? '<chord/>' : '') + '<pitch><step>' + st + '</step><octave>' + o + '</octave></pitch><duration>1</duration><type>quarter</type><voice>1</voice><staff>1</staff><!-- imgpos: ' + x + ', ' + y + ' --></note>';
    const clef = (c, d) => '<attributes>' + (d ? '<divisions>' + d + '</divisions>' : '') + '<clef><sign>' + c + '</sign><line>2</line></clef></attributes>', nl = '<print new-system="yes"/>', T = x => '<measure>' + x + '</measure>';
    const reihe = (y, o, von, n) => [0, 1, 2, 3].slice(0, n).map(i => nt('CDEF'[i], o, von + i * 100, y)).join(''), kopf = n => '<score-partwise><part-list>' + n.map(i => '<score-part id="P' + i + '"><part-name/></score-part>').join('') + '</part-list>';
    const lies = x => L.evaluate(x => { const m = { xml: x }; auswerten(m); return [...new DOMParser().parseFromString(m.xml, 'application/xml').querySelectorAll('part')].map(p => [...p.querySelectorAll('measure')].map(t => ['1', '2'].map(s => [...t.querySelectorAll('note')].filter(n => n.querySelector('staff').textContent === s).map(n => n.querySelector('step').textContent + n.querySelector('octave').textContent).join('')).join('/')).join(' | ')); }, x);
    eq('Antiphon einstimmig, Vers zweisystemig: Bass-System kommt unter das obere', await lies(kopf([1]) + '<part id="P1">' + T(clef('G', 1) + reihe(100, 4, 100, 2)) + T(nl + clef('G') + reihe(400, 4, 100, 2)) + T(reihe(400, 4, 500, 2)) + T(nl + clef('F') + reihe(550, 3, 100, 2)) + T(reihe(550, 3, 500, 2)) + T(nl + clef('G') + reihe(850, 4, 100, 3)) + '</part></score-partwise>'),
      ['C4D4/ | C4D4/C3D3 | C4D4/C3D3 | C4D4E4/']);
    eq('nur oben gelesener Taktstrich verschiebt den Bass nicht (auch bei anderer Teilung)', await lies(kopf([1, 2]) + '<part id="P1">' + T(clef('G', 1) + reihe(100, 4, 100, 2)) + T(reihe(100, 4, 300, 2)) + T(reihe(100, 4, 700, 2)) + '</part><part id="P2">' + T(clef('F', 2) + reihe(250, 3, 100, 4)) + T(reihe(250, 3, 700, 2)) + '</part></score-partwise>'), ['C4D4C4D4/C3D3E3F3 | C4D4/C3D3']);
    const solo = kopf([1]) + '<part id="P1">' + T(clef('G', 1) + reihe(100, 4, 100, 2)) + T(nl + reihe(400, 4, 100, 3)) + '</part></score-partwise>'; eq('einstimmiges Blatt bleibt unverändert', await L.evaluate(x => { const m = { xml: x }; auswerten(m); return m.xml === x; }, solo), true);
    await L.goto(O); await L.waitForTimeout(2500);
    eq('Doppelgriffe mit einzelner Zweitstimme werden Ober- und Unterstimme', await L.evaluate(x => { const s = klXmlImport(x).score; return s.parts[0].ms[0].v.map(v => v.map(e => e.p.map(klPitchName).join('+'))); },
      kopf([1]) + '<part id="P1">' + T(clef('G', 1) + nt('E', 4, 1, 1) + nt('C', 4, 1, 1, 1) + nt('F', 4, 1, 1) + nt('G', 4, 1, 1) + nt('E', 4, 1, 1, 1) + '<backup><duration>2</duration></backup>' + nt('D', 4, 1, 1).replace('<voice>1', '<voice>2')) + '</part></score-partwise>'), [["e'", "f'", "g'"], ["c'", "d'", "e'"]]);
    // Meldung 25.12.2026: nur ein Bruchteil übernommen
    const ln = (st, o, sf, vc, on) => '<note ort="0 ' + on + '"' + (sf < 0 ? '' : '') + '>' + (vc < 0 ? '<chord/>' : '') + '<pitch><step>' + st + '</step><octave>' + o + '</octave></pitch><duration>1</duration><voice>' + Math.abs(vc) + '</voice><type>quarter</type><staff>' + sf + '</staff></note>', bk = n => '<backup><duration>' + n + '</duration></backup>';
    const zwei = '<attributes><divisions>1</divisions><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const s1 = kopf([1]) + '<part id="P1">' + T(zwei + ln('A', 4, 1, 1, 1) + ln('F', 4, 1, -1, 1) + ln('C', 5, 1, 1, 2) + ln('A', 4, 1, -1, 2) + ln('F', 4, 1, -1, 2) + ln('G', 4, 1, 1, 3) + bk(1) + ln('E', 4, 1, 2, 3) + bk(3) + ln('A', 3, 2, 5, 1) + ln('D', 3, 2, -5, 1) + ln('A', 3, 2, 5, 2) + ln('D', 3, 2, -5, 2) + ln('G', 3, 2, 5, 3) + ln('E', 3, 2, -5, 3)) + '</part></score-partwise>';
    const s2 = kopf([1]) + '<part id="P1">' + T(zwei + ln('A', 4, 1, 1, 1) + ln('B', 4, 1, 1, 2) + bk(2) + ln('D', 3, 2, 5, 1) + ln('E', 3, 2, 5, 2)) + '</part></score-partwise>', s3 = '<score-partwise><part-list/></score-partwise>';
    const viele = await L.evaluate(async x => { closeModal(); kl.base = klSig(kl.sc); await klImportXmlText(x, 'Drei Seiten', true, ''); const nm = p => kl.sc.voices.map((_, v) => p.ms.map(m => m.v[v].map(e => e.r ? 'P' : e.p.map(klPitchName).join('+')).join(' ')).join('|')); return [kl.sc.voices.map(v => v.k + v.st).join(' '), kl.sc.parts.map(nm), document.getElementById('modal-body').textContent.includes('Die Seite 3 liess sich nicht übernehmen')]; }, [s1, s2, s3]);
    eq('drei Seiten: Dreiklang und Einzelnoten verteilt, zweistimmige Seite wird Sopran und Bass, leere Seite stört nicht', viele, ['S0 A0 T1 B1', [["a' c'' g'", "f' f'+a' e'", 'a a g', 'd d e'], ["a' h'", '', '', 'd e']], true]);
    eq('keine Note verloren', await L.evaluate(() => klKoepfe(kl.sc)), 17);
    ok('Protokoll: Übernahme je Seite, ohne Key', await L.evaluate(async () => { klLog('probe', { t: 'x sk-ant-api03-geheim_123 y' }); await _klLogKette; const l = await klLogLesen(), u = l.filter(e => e.art === 'uebernahme').pop(); return u.seiten.length === 3 && u.seiten[0].gelesen === 13 && !!u.seiten[2].fehler && !/geheim/.test(JSON.stringify(l)) && /\[Key\]/.test(JSON.stringify(l)); }));
    eq('Protokoll: von selbst nur in Matthias’ Ablage und ohne Anmeldefenster; zweites Mal gleiche Datei', await L.evaluate(async () => {
      const o = { f: window.gdFetch, t: window.gdHasToken, a: window.ntAccount, h: window.ntHomeFolder, r: window.ntRequireOwn }, ruf = []; let token = false, home = 'fremd'; window.gdHasToken = () => token; window.ntAccount = async () => 'x@y'; window.ntHomeFolder = async i => { ruf.push('ordner' + (i ? '!' : '')); return home; }; window.ntRequireOwn = async () => ({ own: true });
      window.gdFetch = async (u, x) => { ruf.push((x.method || 'GET') + (/files\/abc/.test(u) ? ' abc' : '')); return { json: async () => (x.method ? { id: 'abc' } : { files: [] }) }; };
      const e = [await klLogAblegen(false)]; token = true; e.push(await klLogAblegen(false)); home = NOTATOR_GDRIVE_FOLDER_ID; e.push(await klLogAblegen(false), await klLogAblegen(false));
      window.gdFetch = o.f; window.gdHasToken = o.t; window.ntAccount = o.a; window.ntHomeFolder = o.h; window.ntRequireOwn = o.r; localStorage.removeItem('notatorKlLogId'); return [e, ruf]; }), [[false, false, true, true], ['ordner', 'ordner', 'GET', 'ordner', 'POST', 'ordner', 'PATCH abc']]);
    // Leserseite: alle Seiten sind der Hauptknopf, Protokoll geht an Notator
    await L.goto(O + 'klassisch-test/'); await L.waitForTimeout(800);
    eq('Notenleser: Hauptknopf übernimmt alle Seiten, unsichere Noten aus der Wahrscheinlichkeit', await L.evaluate(async x => { const m = i => { const q = { xml: x, sicher: [[100.4, 99.8, 0.3], [200, 100, 0.95]], zeiten: {}, systeme: 1 }; auswerten(q); return { id: i, name: 'P · S. ' + i, stand: 'gelesen', e: q, sekunden: 3 }; }; seiten.length = 0; seiten.push(m(1), m(2)); gewaehlt = seiten[0]; fertigZeigen(); bericht(); protokollAblegen(6); await new Promise(r => setTimeout(r, 400)); return [$('ueb-alle').textContent, $('ueb-alle').classList.contains('haupt'), $('ueb').classList.contains('haupt'), [...seiten[0].e.versch], $('fertig').hidden, !!localStorage.getItem('notatorKlLeserLog')]; }, kopf([1]) + '<part id="P1">' + T(clef('G', 1) + reihe(100, 4, 100, 2)) + '</part></score-partwise>'), ['Alle 2 Seiten in Notator übernehmen', true, false, ['nt1'], false, true]);
    await L.goto(O); await L.waitForTimeout(2500); eq('Protokoll des Notenlesers kommt in Notator an', await L.evaluate(async () => { await klLogLeser(); await _klLogKette; const l = await klLogLesen(); return [l.filter(e => e.art === 'lesen').map(e => [e.seiten.length, e.seiten[0].noten, e.seiten[0].unsicher]), localStorage.getItem('notatorKlLeserLog')]; }), [[[2, 2, 1]], null]);
    eq('keine Fehler', er, []); await ctx.close();
  }

  console.log('Liedtext vom Blatt (gezeichnetes Blatt, nachgebildete KI)');
  {
    const t = await open(1500, 1000), e = (f, a) => t.evaluate(f, a); let frage = null, antwort = [], anfragen = 0;
    await t.route('https://api.anthropic.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); anfragen++; if (r.request().headers()['x-api-key'] === 'sk-falsch') return r.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"error":{"message":"invalid x-api-key"}}' }); frage = JSON.parse(r.request().postData()); r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ rows: antwort }) }], usage: { input_tokens: 3000, output_tokens: 300 } }) }); });
    // vier Notensysteme (zwei Akkoladen), schief gescannt: Köpfe, Textzeilen in der Mitte, Überschrift vor der zweiten Akkolade
    await e(async () => {
      const W = 1700, H = 1000, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = x.strokeStyle = '#000'; const S = X => 0.02 * X;
      const lage = [150, 330, 620, 860].map((y, i) => ({ system: i >> 1, einheit: 15, linien: [0, 1, 2, 3, 4].map(k => { const X = 200 + k * 300; return [X, y + S(X), y + 60 + S(X)]; }), koepfe: [] }));
      lage.forEach(L => { for (let k = 0; k < 5; k++) { x.lineWidth = 2; x.beginPath(); x.moveTo(200, L.linien[0][1] + k * 15); x.lineTo(1400, L.linien[4][1] + k * 15); x.stroke(); } });
      const kopf = (s, X, st) => { const y = lage[s].linien[0][1] - S(200) + S(X) + 60 - st * 7.5; x.beginPath(); x.ellipse(X, y, 9, 7, 0, 0, 7); x.fill(); lage[s].koepfe.push([X, y]); };
      const text = (s, dy, l, f) => l.forEach(([X, w, links]) => { x.font = (f || '') + '34px serif'; x.textAlign = links ? 'left' : 'center'; x.fillText(w, X, lage[s].linien[0][1] - S(200) + S(X) + 60 + dy); });
      const N = [[[300, 400, 500], [900, 1000]], [[700, 800, 900, 1000]]]; [0, 2].forEach((s, i) => N[i].flat().forEach(X => { kopf(s, X, 4); kopf(s, X, 2); kopf(s + 1, X, 3); }));
      text(0, 65, [[300, 'Heu'], [350, '-'], [400, 'te'], [488, 'frohlocken die Engel', 1], [850, '-'], [900, 'li'], [950, '-'], [1000, 'che']]); text(0, 105, [[300, '2. Al'], [350, '-'], [400, 'le'], [450, '-'], [500, 'lu'], [900, 'ia'], [1000, 'Gott']]);
      text(1, 130, [[230, 'Antiphon', 1]], 'italic '); text(2, 65, [[230, 'und alle, die an das', 1], [700, 'Licht'], [800, 'glau'], [850, '-'], [900, 'ben,'], [1000, 'du']]); text(2, 105, [[700, '2. ist'], [800, 'hier'], [900, 'bei'], [1000, 'uns']]);
      const bild = await new Promise(o => c.toBlob(o, 'image/png')), d = await klBlattDb(); await new Promise((o, n) => { const q = d.transaction('blatt', 'readwrite'); q.objectStore('blatt').put({ at: Date.now(), seiten: [{ bild, lage }] }, 'btest1'); q.oncomplete = o; q.onerror = n; }); d.close();
      const nt = (s, st, X, ty, ch) => '<note ort="' + s + ' ' + X + '">' + (ch ? '<chord/>' : '') + '<pitch><step>' + st[0] + '</step><octave>' + st[1] + '</octave></pitch><duration>' + (ty === 'whole' ? 4 : 1) + '</duration><voice>' + (s % 2 ? 5 : 1) + '</voice><type>' + ty + '</type><staff>' + (s % 2 + 1) + '</staff></note>';
      const takt = (s, l) => { const D = l.reduce((a, q) => a + (q[1] === 'whole' ? 4 : 1), 0); return l.map(([X, ty]) => nt(s, 'A4', X, ty) + nt(s, 'F4', X, ty, 1)).join('') + '<backup><duration>' + D + '</duration></backup>' + l.map(([X, ty]) => nt(s + 1, 'D3', X, ty)).join(''); };
      // x-Angaben wie vom Lesemodell: ungenau; der Rezitationston ist eine Ganze
      const xml = '<score-partwise><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1"><measure><attributes><divisions>1</divisions><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>' + takt(0, [[318, 'quarter'], [385, 'quarter'], [530, 'whole'], [880, 'quarter'], [1030, 'whole']]) + '</measure><measure>' + takt(2, [[730, 'quarter'], [790, 'quarter'], [915, 'quarter'], [985, 'quarter']]) + '</measure></part></score-partwise>';
      window._imp = klImportXmlText(xml, 'Blatt', true, 'btest1');
    });
    await t.waitForTimeout(500); eq('nach der Übergabe: Angebot, den Liedtext zu lesen', await e(() => [...document.querySelectorAll('#modal-btns button')].map(b => b.textContent)), ['📝 Liedtext lesen …', 'Später']);
    eq('fünf Textzeilen gefunden, Überschrift inbegriffen', await e(async () => { const r = await klBlattHolen('btest1'); return kltSeite(await klBlattGrau(r.seiten[0].bild), r.seiten[0].lage).map(z => z.sys + z.seite + z.nr).join(' '); }), '0u0 0u1 1u0 2u0 2u1');
    antwort = ['Heu-te frohlocken die Engel-li-che', '2. Al-le-lu-ia Gott', 'Antiphon', 'und alle, die an das Licht glau-ben, du', '2. ist hier bei uns'].map((text, i) => ({ row: i + 1, kind: i === 2 ? 'heading' : 'lyrics', text }));
    await e(() => { document.getElementById('greg-api-key').value = 'EinPasswort!'; }); await t.click('#modal-btns button:has-text("Liedtext lesen")'); await t.waitForTimeout(400); const feld = '.kl-dlg input[type=password]', kn = x => '#modal-btns button:text-is("' + x + '")', inf = () => t.textContent('.kl-dlg .kl-info');
    ok('fremdes Passwort im Key-Feld zählt nicht als Key, Eingabe möglich', await t.isVisible(feld)); await t.fill(feld, 'kein key'); await t.click(kn('Lesen')); ok('offensichtlich falscher Key wird abgefangen', /beginnt mit «sk-ant-»/.test(await inf()) && !anfragen);
    await t.fill(feld, 'sk-falsch'); await t.click(kn('Lesen')); await t.waitForFunction(() => /ungültig/.test(document.querySelector('.kl-dlg .kl-info').textContent), null, { timeout: 8000 }).catch(() => {}); ok('ungültiger Key: Meldung und Feld bleiben im Dialog', /ungültig/.test(await inf()) && await t.isVisible(feld) && await t.isEnabled(kn('Lesen')), await inf());
    await t.fill(feld, 'sk-test'); await t.click(kn('Lesen')); await t.waitForFunction(() => /eingesetzt/.test(document.getElementById('modal-title').textContent), null, { timeout: 15000 }).catch(() => {});
    eq('Text verteilt: Rezitation, weiterklingende Note am Zeilenanfang, Strophennummer nur einmal', await e(() => [0, 1].map(k => klTextOf(klPart(), 0, k))), ['Heu-te [frohlocken die Engel]-li-[che und alle, die an das] Licht glau-ben, du', '2. Al-le-lu-ia Gott ist hier bei uns']);
    eq('Überschrift als Hinweis über dem nächsten System', await e(() => klPart().ms[1].v[0][0].an), 'Antiphon');
    ok('an die KI gehen nur Bild der Zeilen und Anweisung', frage && frage.messages[0].content.length === 2 && /N = 5$/.test(frage.messages[0].content[1].text), frage && Object.keys(frage));
    eq('↩ macht das Einsetzen rückgängig', await e(() => { closeModal(); klUndo(); return [klTextOf(klPart(), 0, 0), kl.sc.blatt]; }), ['', 'btest1']);
    eq('gültiger Key gilt bis zum Neuladen, ohne «merken» nicht gespeichert', await e(() => [ntKiOwnKey(), ntApiKeySaved()]), ['sk-test', '']);
    // zweite Seite scheitert: das Gelesene bleibt, «Weiter» liest nur den Rest
    await e(async () => { const d = await klBlattDb(); await new Promise(o => { const q = d.transaction('blatt', 'readwrite'), s = q.objectStore('blatt'), g = s.get('btest1'); g.onsuccess = () => { const r = g.result; s.put({ at: Date.now(), seiten: [r.seiten[0], r.seiten[0]] }, 'btest2'); }; q.oncomplete = o; }); d.close(); kl.sc.blatt = 'btest2'; ntKiSetKey('sk-test', false); window._pg = pgKiAnfrage; let n = 0; pgKiAnfrage = (...a) => ++n === 2 ? Promise.reject(Object.assign(new Error('KI-Fehler 529: überlastet'), { status: 529 })) : window._pg(...a); klTextLesenDialog(); });
    anfragen = 0; await t.click(kn('Lesen')); await t.waitForFunction(() => /bleiben erhalten/.test((document.querySelector('.kl-dlg .kl-info') || {}).textContent), null, { timeout: 15000 }).catch(() => {}); eq('Fehler auf Seite 2: Seite 1 bleibt, «Weiter» und Teil-Einsetzen angeboten', [/Seite 2/.test(await inf()), await t.isVisible(kn('Weiter')), await t.isVisible(kn('Nur das Gelesene einsetzen')), anfragen], [true, true, true, 1]);
    await t.click(kn('Weiter')); await t.waitForFunction(() => /eingesetzt/.test(document.getElementById('modal-title').textContent), null, { timeout: 15000 }).catch(() => {}); eq('«Weiter» liest nur die fehlende Seite', [anfragen, await t.textContent('#modal-title')], [2, 'Liedtext eingesetzt']); await e(() => { closeModal(); klUndo(); pgKiAnfrage = window._pg; });
    await e(() => { kl.sc.blatt = 'bfehlt'; klTextLesenDialog(); }); await t.click(kn('Lesen')); await t.waitForTimeout(500); ok('Blatt nicht mehr da: verständliche Meldung', /nicht mehr auf diesem Gerät/.test(await t.textContent('.kl-dlg .kl-info')));
    eq('keine Seitenfehler', t.errs, []); await t.context().close();
  }

  console.log('Handy');
  for (const w of [360, 412]) {
    const q = await open(w, 880, { isMobile: true, hasTouch: true });
    const r = await q.evaluate(async S => { delete S.voices; klLoadScore(S, {}); klSetMode('edit'); klSelect(0, 0, 1, 0); await new Promise(r => setTimeout(r, 300)); const P = document.getElementById('kl-pop'), o = { hoch: P.scrollHeight <= P.clientHeight + 1, breit: P.scrollWidth <= P.clientWidth + 1, seite: document.documentElement.scrollWidth <= innerWidth }; const n = klEvGeo(0, 0, 1, 0).e.els[0].getBoundingClientRect(); o.note = n.top >= P.getBoundingClientRect().bottom - 2; return o; }, JSON.parse(JSON.stringify(S)));
    eq(w + ' px: Notenfenster ohne Scrollen, Note bleibt sichtbar', r, { hoch: true, breit: true, seite: true, note: true }); if (dir) await q.screenshot({ path: path.join(dir, 'klassisch-' + w + '.png') });
    await q.evaluate(() => { klDeselect(); klNew(); }); await q.waitForTimeout(300); eq(w + ' px: keine Fehler', q.errs, []); await q.context().close();
  }
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
