// Wiedergabe der Orgel (Build 511, Meldung Matthias, «Puer natus»): gehaltene Töne verstummen nicht, jede Strophe klingt wie gedruckt,
// markiert wird nur der Text der gespielten Strophe. Aufruf: node tests/wiedergabe.test.js (Playwright + abcjs; Klänge aus sf/)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..');
(async () => {
  let abcjs = process.env.VISUAL_ABCJS || ''; if (!abcjs) { try { abcjs = path.join(path.dirname(require.resolve('abcjs/package.json')), 'dist', 'abcjs-basic-min.js'); } catch (e) {} }
  if (!abcjs) { console.log('abcjs fehlt (npm install --no-save abcjs@6.7.1 oder VISUAL_ABCJS) – übersprungen'); return; }
  let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || x === undefined ? '' : ' – ' + JSON.stringify(x).slice(0, 900))); };
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1300, height: 1000 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  let fehlt = null; const H = { 'Access-Control-Allow-Origin': '*' };
  await p.route(/^https?:/, r => { const u = r.request().url(), m = /-mp3\/(\w+\.mp3)/.exec(u);
    if (/abcjs/.test(u) && !m) return r.fulfill({ contentType: 'text/javascript', headers: H, body: fs.readFileSync(abcjs) });
    if (m && !(fehlt && fehlt.test(m[1]))) { const f = path.join(ROOT, 'sf/recorder-mp3', m[1]); if (fs.existsSync(f)) return r.fulfill({ contentType: 'audio/mpeg', headers: H, body: fs.readFileSync(f) }); }
    return r.abort(); });
  await p.goto('file://' + path.join(ROOT, 'index.html')); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { closeModal(); } catch (e) {} return new Promise(r => clEnsureAbcjs(r)); });
  const lade = async (g, ov) => { await p.evaluate(([g, ov]) => { ntPlayStop(); switchTab('greg'); gregImportGABCString('%%\n' + g); clState.accomp = true; clState.chordOverrides = {}; switchTab('editor');
    if (ov) { const s = clBuild({}), k = Object.keys(s.segInfo)[1], c = s.segInfo[k].candidates.find(x => x.deg !== s.segInfo[k].current); clState.chordOverrides = { [k]: { d: c.deg } }; clRender(); } }, [g, ov]); await p.waitForTimeout(900); };

  // Gehaltene Töne: 12 s aus einer Datei von 6 s, ohne Loch und ohne Knacken
  const lang = await p.evaluate(async () => { const ac = new OfflineAudioContext(2, 44100 * 13, 44100), k = await ntKlangLaden(ac, NT_SF_URL, 74, 41); ntTonStart(ac, ac.destination, k, { d: 12, pitch: 41, v: 1 }, 0, 0, 0.2);
    const d = (await ac.startRendering()).getChannelData(0), pegel = []; for (let s = 1; s < 11.9; s += 0.1) { let x = 0; for (let i = 0; i < 4410; i++) x += d[Math.round(s * 44100) + i] ** 2; pegel.push(10 * Math.log10(x / 4410 + 1e-12)); }
    const sprung = (a, b) => { let m = 0; for (let i = Math.round(a * 44100); i < b * 44100; i++) m = Math.max(m, Math.abs(d[i + 1] - d[i])); return m; };
    return { dauer: k.buf.duration, tief: Math.min(...pegel), hoch: Math.max(...pegel), naht: sprung(k.le - 0.01, k.le + 0.01), sonst: sprung(1, 2) }; });
  ok('12 s gehaltener Basston: durchgehend, kein Knacken', lang.dauer < 7 && lang.hoch - lang.tief < 8 && lang.naht < lang.sonst * 1.5, lang);

  const stark = await p.evaluate(async () => { const r = []; for (let m = 33; m < 80; m += 1) { const ac = new OfflineAudioContext(1, 44100 * 5, 44100), k = await ntKlangLaden(ac, NT_SF_URL, 74, m); ntTonStart(ac, ac.destination, k, { d: 4.8, pitch: m, v: 1 }, 0, 0, 0.2); const d = (await ac.startRendering()).getChannelData(0); let x = 0; for (let i = 88200; i < 198450; i++) x += d[i] ** 2; r.push([m, Math.round(100 * Math.log10(x / 110250 + 1e-12)) / 10]); } return r; });
  ok('«Orgel – sanft»: kein Ton viel leiser als die anderen', Math.max(...stark.map(x => x[1])) - Math.min(...stark.map(x => x[1])) < 7, stark);

  // Jede Strophe wie gedruckt, auch mit eigener Akkordvorgabe; Kehrvers mit Kurzform nach jeder Strophe
  const V = '(c4) 1. {P}u|2. {H}ic|3. {L}au(d)er|ja|dé(f) na|cet|tur(f)tus,|hic,|nunc,(e) (;) {a}l|{a}l-|{a}l-(f)le|le-|le-(f)lú|lú-|lú-(f){ia}.|ia.|ia.(e.) (::) R/. {I}n|R/. {I}n cordis.|R/. {I}n cordis.(d) cor(f)dis(g) jú(h)bi(i)lo(j) ad(h)o(g)ré(f)mus.(e.) (::)';
  for (const ov of [false, true]) {
    await lade(V, ov);
    const r = await p.evaluate(() => { const g = clCollectGabc(true)[0].gabc, m = clBuild({ playRests: true }).models[0], n = clBuild({}).models[0], q = ntPlaySeq(m, g, window._clTuneObjs[0]);
      const soll = []; n.lines.forEach(l => l.forEach(u => u.kind === 'syl' && u.notes.forEach(x => soll.push([x.pitch, x._seg.voicing.A, x._seg.voicing.T, x._seg.voicing.B].map(y => y ? clSemi(y.D, y.alt) + 12 : 0).join()))));
      const ist = q.events.map(e => q.tracks.map(l => { const z = l.find(x => x.start <= e.t && x.end > e.t); return z ? z.pitch : 0; }).join());
      const loch = q.tracks[3].reduce((s, x, i, l) => i ? Math.max(s, x.start - l[i - 1].end) : 0, 0);
      return { n: soll.length, ist: ist.length, falsch: ist.map((x, i) => x === soll[i % soll.length] ? -1 : i).filter(i => i >= 0), r: q.events.map(e => e.r).join(''), loch, vorgabe: Object.keys(clState.chordOverrides).length }; });
    ok('3 Strophen: jeder Ton in Sopran, Alt, Tenor, Bass wie gedruckt' + (ov ? ' (mit eigener Akkordvorgabe)' : ''), r.ist === 3 * r.n && !r.falsch.length && r.loch <= 3 && r.vorgabe === (ov ? 1 : 0), r);
    ok('Kehrvers nach jeder Strophe', r.r === '0'.repeat(r.n) + '1'.repeat(r.n) + '2'.repeat(r.n), r.r);
  }

  // echter Ablauf: Markierung im Text, Reihenfolge, Pause, Ende
  await p.evaluate(() => { localStorage.setItem('notatorPlay', JSON.stringify({ tempo: 450, instr: 19 })); window._l = []; const M = ntPlayMark; ntPlayMark = (e, r) => { M(e, r); const x = [...document.querySelectorAll('#cl-score tspan.nt-playing')], id = r + '|' + e.map(q => q.getAttribute('data-index')).join(); if (id !== window._id) _l.push(x.map(q => q.textContent.replace(/[\s\u00a0]/g, '')).join('+')); window._id = id; };   // nach der Pause wird die laufende Note nochmals markiert: zählt einmal
    window._m = null; const R = window.ntSynthMake; ntSynthMake = o => { window._m = o; window._s = R(o); return window._s; }; ntPlayToggle('cl'); });
  await p.waitForTimeout(3500); await p.evaluate(() => ntPlayToggle('cl')); const z1 = await p.evaluate(() => _s.zeit()); await p.waitForTimeout(400); const z2 = await p.evaluate(() => _s.zeit()); ok('Pause hält an', z1 === z2 && z1 > 0.5, [z1, z2]);
  await p.evaluate(() => ntPlayToggle('cl')); await p.waitForTimeout(1000);
  const farbe = await p.evaluate(() => { const t = document.querySelector('#cl-score text tspan.nt-playing'); if (!t) return null; const a = [...t.parentNode.querySelectorAll('tspan')].filter(x => x !== t && x.textContent.trim()); return [getComputedStyle(t).fill, a.map(x => getComputedStyle(x).fill)]; });
  ok('nur eine Textzeile rot', farbe && /192, 57, 43/.test(farbe[0]) && farbe[1].every(x => !/192, 57, 43/.test(x)), farbe);
  await p.waitForFunction(() => ntPlay.state === 'stop', null, { timeout: 40000 }).catch(() => {});
  const l = await p.evaluate(() => _l.map(x => x.replace(/-/g, '')).join(' ')), K = 'cor dis jú bi lo ad o ré mus.';
  ok('Text je Strophe, Kehrvers immer aus der ersten Zeile', new RegExp('^1\\.Pu er na tus, al le lú ia\\. ℟\\.In ' + K + ' 2\\.Hic ja cet hic, al le lú ia\\. ℟\\.In ' + K + ' 3\\.Lau dé tur nunc, al le lú ia\\. ℟\\.In ' + K + '$').test(l.replace(/(^| )\d\.(?=al|℟)/g, '$1')), l);
  ok('Markierung am Schluss weg', await p.evaluate(() => ntPlay.state === 'stop' && !document.querySelector('.nt-playing,.nt-zeile')));

  // ab Stelle: Klick auf eine Bassnote
  const ab = await p.evaluate(() => { const q = ntPlaySeq(clBuild({ playRests: true }).models[0], clCollectGabc(true)[0].gabc, _clTuneObjs[0]), bass = []; _clTuneObjs[0].lines.forEach(li => li.staff && li.staff.forEach((s, si) => si && s.voices.forEach(v => v.forEach(e => e.el_type === 'note' && !e.rest && bass.push(e))))); return { z: bass.map(e => q.stelle(e)), t: q.events.map(e => e.t) }; });
  ok('ab einer Unterstimme: Zeit einer Melodienote', ab.z.length > 4 && ab.z.every(x => ab.t.includes(x)) && ab.z.filter(x => x > 0).length >= ab.z.length - 4, ab);

  // gehaltene Unterstimmen bleiben markiert: zu jeder Melodienote alle vier Stimmen
  const st = await p.evaluate(() => ntVisGroups(_clTuneObjs[0]).map(g => new Set(g.els.map(e => (/abcjs-v(\d+)/.exec(e.getAttribute('class') || '') || [])[1])).size));
  ok('zu jeder Melodienote alle vier Stimmen markiert', st.length > 10 && st.every(n => n === 4), st);

  // Klangdatei fehlt: Nachbarton statt Stille
  await p.evaluate(() => _ntKlang.clear()); fehlt = /^(C|Db)\d/;
  const e = await p.evaluate(async () => { const s = ntSynthMake({ ac: ntPlay.ac, notes: [{ t: 0, d: 1, pitch: 48, v: 0.1 }, { t: 0, d: 1, pitch: 50, v: 0.1 }], program: 19, url: NT_SF_URL, fade: 0.1, total: 1 }); await s.laden(); return s.fehlend; });
  ok('fehlende Datei: Nachbarton umgestimmt und gemeldet', e === 1, e);
  ok('keine Seitenfehler', !errs.length, errs);
  console.log(bad ? bad + ' FEHLER' : 'Alles ok.'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('Abbruch:', e.message); process.exit(1); });
