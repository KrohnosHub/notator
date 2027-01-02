#!/usr/bin/env node
// Notator – Tests für den Orgel-Begleitsatz. Aufruf: node tests/begleitsatz.test.js
// Ohne Abhängigkeiten. Lädt die Harmonisierungsfunktionen unverändert aus
// index.html (Abschnitt «const CL_LETTERS» bis vor «4. Rendern mit abcjs»)
// in eine vm-Sandbox und prüft das Ergebnis von clHarmonize.
//
//   node tests/begleitsatz.test.js            Prüfen (Exit 1 bei Fehler)
//   node tests/begleitsatz.test.js --update   Schnappschuss tests/begleitsatz-golden.json neu schreiben
//   node tests/begleitsatz.test.js --verbose  jeden Befund einzeln ausgeben
//   node tests/begleitsatz.test.js --strict   auch Befunde (Regelverstösse) zählen als Fehler
//
// Drei Stufen:
//   FEHLER   Invarianten, die der heutige Code garantiert (Aufbau der Akkorde,
//            Stimmkreuzung, Abstände, Ambitus, Schlussakkord) + Schnappschuss.
//   BEFUND   Regelverstösse, die der heutige Code nur über Kosten vermeidet
//            oder gar nicht kennt (Parallelen, Querstand, Griffweite …).
//            Die Anzahl je Stück steht im Schnappschuss: mehr = Fehler.
//   INFO     Kennzahlen (Akkordwechsel-Dichte usw.).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const GOLDEN = path.join(__dirname, 'begleitsatz-golden.json');
const args = process.argv.slice(2);
const UPDATE = args.includes('--update'), VERBOSE = args.includes('--verbose'), STRICT = args.includes('--strict');

// ── Code aus index.html laden ───────────────────────────────────
function loadHarmonizer() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const a = html.indexOf("const CL_LETTERS = ['C'");
  const b = html.indexOf('// ── 4. Rendern mit abcjs');
  if (a < 0 || b < 0 || b < a) throw new Error('Begleitsatz-Code in index.html nicht gefunden (Marken geändert?)');
  // const/let der obersten Ebene sind in vm nicht am Kontextobjekt sichtbar ->
  // die gebrauchten Namen am Ende ausdrücklich exportieren.
  const names = ['clModeNumber', 'clCadenceChord', 'clGabcToAbc', 'clHarmonize', 'clParseGabc', 'clSemi', 'clPcOf', 'clMod', 'clChordName', 'clGermanNote', 'clTransCost', 'clSegChords', 'clVoicings', 'clOvParse', 'clOvLookup', 'clMakeChord', 'clFinalis'];
  const src = html.slice(a, b) + '\n;globalThis.__cl = {' + names.join(',') + '};';
  const ctx = vm.createContext({ console });
  vm.runInContext(src, ctx, { filename: 'index.html#begleitsatz' });
  const build = (html.match(/NOTATOR_BUILD_ID = '(\d+)'/) || [])[1] || '?';
  return { ctx, cl: ctx.__cl, build };
}

// Harmonisiert ein GABC und liefert die Abschnitte (segs) samt Kontext, so wie
// clGabcToAbc sie an clHarmonize übergibt (Abfangen über die globale Bindung).
function harmonize(env, gabc, opts) {
  const captured = [];
  const orig = env.ctx.clHarmonize;
  env.ctx.clHarmonize = function (segs, hctx) { orig(segs, hctx); captured.push({ segs, hctx }); };
  let res;
  try { res = env.cl.clGabcToAbc([{ gabc }], Object.assign({ accomp: true }, opts || {})); }
  finally { env.ctx.clHarmonize = orig; }
  // mit Vorgaben zweimal: zuerst der Satz ohne Vorgaben als Grundlage (Build 504)
  if (captured.length < 1 || captured.length > 2) throw new Error('clHarmonize ' + captured.length + '× aufgerufen (erwartet 1–2×)');
  const last = captured[captured.length - 1];
  return { segs: last.segs, hctx: last.hctx, res };
}

// ── Hilfen ──────────────────────────────────────────────────────
const NOTE_DE = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
const semiName = s => NOTE_DE[((s % 12) + 12) % 12] + (Math.floor(s / 12));
// Grenzen der Stimmen wie in clVoicings (diatonische Nummer D = Oktave*7 + Stufe)
const RANGE = { B: [14, 29], T: [19, 33], A: [23, 38] };
// Griffweite einer Hand in Halbtönen (Dezime = 16 gilt als Obergrenze, Oktave = 12 bequem)
const HAND_MAX = 12;

function analyse(env, fx) {
  const { cl } = env;
  const { segs, hctx } = harmonize(env, fx.gabc, fx.opts);
  const errors = [], findings = [], info = {};
  const err = (rule, i, msg) => errors.push({ rule, seg: i, msg });
  const fnd = (rule, i, msg) => findings.push({ rule, seg: i, msg });
  const mel = sg => sg.notes.map(n => cl.clSemi(n.pitch.D, n.pitch.alt));
  const pc = n => cl.clPcOf(cl.clMod(n.pitch.D, 7), n.pitch.alt);

  if (!segs.length) err('leer', 0, 'keine Abschnitte');
  segs.forEach((sg, i) => {
    const v = sg.voicing, ch = sg.chord, m = mel(sg);
    if (!ch || !v || !v.A) { fnd('pause-statt-akkord', i, 'kein spielbarer Akkord (Notlösung Pausen)'); return; }
    const anc = sg.anc || 0;
    const S0 = m[anc], A = v.A.s, T = v.T.s, B = v.B.s;
    // Akkordaufbau
    const third = cl.clMod(ch.pcs[1] - ch.pcs[0], 12), fifth = cl.clMod(ch.pcs[2] - ch.pcs[0], 12);
    const ivs = ch.pcs.map(x => cl.clMod(x - ch.pcs[0], 12)).join();
    if (ch.kind === 'sus') { if (ivs !== '0,5,7') err('vorhaltakkord', i, ivs); }
    else if (ch.kind === '7') { if (ivs !== '0,3,7,10') err('septakkord', i, ivs); }
    else if (fifth !== 7 || (third !== 3 && third !== 4)) err('dreiklang', i, 'kein Dur-/Molldreiklang: ' + ch.pcs.join(','));
    if (ch.kind) {
      if (sg.inv) err('zusatzakkord-lage', i, 'Vorhalt-/Septakkord nicht in Grundstellung');
      const dpc = ch.pcs[ch.dis];
      if (pc(sg.notes[anc]) === dpc) err('dissonanz-in-melodie', i, cl.clChordName(ch));
      if ([A, T, B].filter(x => cl.clMod(x, 12) === dpc).length !== 1) err('dissonanz-verdoppelt-oder-fehlt', i, cl.clChordName(ch));
      const nx = segs[i + 1];
      if (!nx || !nx.chord) err('dissonanz-ohne-aufloesung', i, 'kein Folgeakkord');
      else ['A', 'T', 'B'].forEach(k => { if (cl.clMod(v[k].s, 12) !== dpc) return; const d = nx.voicing[k].s - v[k].s; if (!(d === 0 || d === -1 || d === -2)) err('dissonanz-aufloesung', i, k + ' ' + semiName(v[k].s) + ' → ' + semiName(nx.voicing[k].s)); });
      if (ch.kind === 'sus' && nx && nx.chord && (nx.chord.kind || nx.chord.root !== ch.root || nx.inv)) err('vorhalt-aufloesung', i, 'Quartvorhalt löst sich nicht in den Dreiklang auf: ' + cl.clChordName(nx.chord));
      if (sg.endBar) err('dissonanz-vor-strich', i, cl.clChordName(ch));
    }
    if ((sg.anc || 0) !== (i === segs.length - 1 ? sg.notes.length - 1 : 0)) err('tragender-ton', i, 'anc=' + sg.anc);
    if (!ch.pcs.includes(pc(sg.notes[anc]))) err('melodieton-im-akkord', i, 'tragender Melodieton nicht im Akkord ' + cl.clChordName(ch));
    [A, T, B].forEach((s, k) => { if (!ch.pcs.includes(cl.clMod(s, 12))) err('akkordfremd', i, 'ATB'[k] + ' ' + semiName(s) + ' nicht in ' + cl.clChordName(ch)); });
    const pcs4 = [S0, A, T, B].map(s => cl.clMod(s, 12));
    if (!pcs4.includes(ch.pcs[0])) err('grundton-fehlt', i, cl.clChordName(ch));
    if (!pcs4.includes(ch.pcs[1])) err(ch.kind === 'sus' ? 'quarte-fehlt' : 'terz-fehlt', i, cl.clChordName(ch));
    if (cl.clMod(B, 12) !== ch.pcs[sg.inv ? 1 : 0]) err('bass-lage', i, 'Bass passt nicht zur Lage inv=' + sg.inv);
    if (sg.inv !== 0 && sg.inv !== 1) err('lage', i, 'unerwartete Lage ' + sg.inv);
    // Stimmkreuzung / Abstände / Ambitus
    if (!(B < T && T < A)) err('stimmkreuzung', i, 'B<T<A verletzt: ' + [B, T, A].map(semiName).join(' '));
    if (A >= Math.min(...m)) err('alt-ueber-melodie', i, 'Alt ' + semiName(A) + ' ≥ tiefster Melodieton ' + semiName(Math.min(...m)));
    if (S0 - A > 12) err('abstand-s-a', i, 'S–A > Oktave');
    if (A - T > 12) err('abstand-a-t', i, 'A–T > Oktave');
    if (T - B > 19) err('abstand-t-b', i, 'T–B > Duodezime');
    ['A', 'T', 'B'].forEach(k => { const D = v[k].D; if (D < RANGE[k][0] || D > RANGE[k][1]) err('ambitus', i, k + ' ausserhalb ' + RANGE[k].join('–') + ': D=' + D); });
    // Phrasenschluss in Grundstellung (ohne Vorgabe)
    const isLast = i === segs.length - 1;
    const phraseEnd = isLast || ['maior', 'finalis', 'minor'].includes(sg.endBar);
    if (phraseEnd && sg.inv) err('schluss-sextakkord', i, 'Sextakkord am Phrasenschluss');
    // Schlussakkord
    if (isLast) {
      // phrygisch (Modus III/IV): Moll-Akkord eine Quarte über der Finalis, sonst Finalis-Akkord
      if (ch.kind) err('schlussakkord', i, 'Schluss auf ' + cl.clChordName(ch));
      if (ch.root !== hctx.finalRoot) err('schlussakkord', i, 'Schlussakkord ' + cl.clChordName(ch) + ' nicht auf der erwarteten Stufe');
      if (fx.finalChord && cl.clChordName(ch) !== fx.finalChord) err('schlussakkord', i, 'ist ' + cl.clChordName(ch) + ', erwartet ' + fx.finalChord);
      if (!ch.pcs.includes(hctx.finalisPc)) err('schlussakkord', i, 'Finalis nicht im Schlussakkord');
      if (cl.clMod(B, 12) !== ch.pcs[0]) err('schlussakkord-bass', i, 'Bass am Schluss nicht Grundton');
    }
    // BEFUNDE innerhalb des Abschnitts
    const rh = Math.max(...m) - A; // rechte Hand: Melodie + Alt
    if (rh > HAND_MAX) fnd('griff-rechts', i, 'rechte Hand ' + rh + ' Halbtöne (Alt ' + semiName(A) + ', Spitze ' + semiName(Math.max(...m)) + ')');
    const ped = !!(fx.opts && fx.opts.pedal);
    if (!ped && T - B > 16) fnd('griff-links-ueber-dezime', i, (T - B) + ' Halbtöne');
    if (!ped && T - B > HAND_MAX) fnd('griff-links-ohne-pedal', i, 'linke Hand T–B ' + (T - B) + ' Halbtöne (nur mit Pedal spielbar)');
    if (!pcs4.includes(ch.pcs[2])) fnd('quinte-fehlt', i, cl.clChordName(ch));
    if (ch.kind !== 'sus' && pcs4.filter(x => x === ch.pcs[1]).length > 1) fnd('terzverdopplung', i, cl.clChordName(ch));
    sg.notes.forEach((n, ni) => { if (ni !== anc && n.dur >= 2 && !ch.pcs.includes(pc(n))) fnd('langer-ton-akkordfremd', i, cl.clGermanNote(cl.clMod(n.pitch.D, 7), n.pitch.alt) + ' gegen ' + cl.clChordName(ch)); });
    if (phraseEnd && !isLast && sg.endBar !== 'minor' && ch.root !== hctx.finalRoot) fnd('binnenschluss-nicht-finalis', i, 'Divisio ' + sg.endBar + ' auf ' + cl.clChordName(ch));
  });

  // Übergänge
  let changes = 0, held = 0;
  for (let i = 1; i < segs.length; i++) {
    const p = segs[i - 1], c = segs[i];
    if (!p.chord || !c.chord || !p.voicing.A || !c.voicing.A) continue;
    const pm = mel(p), cm = mel(c);
    const P = [pm[pm.length - 1], p.voicing.A.s, p.voicing.T.s, p.voicing.B.s];
    const C = [cm[0], c.voicing.A.s, c.voicing.T.s, c.voicing.B.s];
    const names = 'SATB';
    const overBar = !!p.endBar && p.endBar !== 'minima';
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      const d1 = cl.clMod(P[a] - P[b], 12), d2 = cl.clMod(C[a] - C[b], 12);
      const ma = C[a] - P[a], mb = C[b] - P[b];
      if (ma === 0 || mb === 0) continue;
      if (d1 === d2 && (d1 === 0 || d1 === 7)) {
        const kind = d1 === 0 ? 'oktav' : 'quint';
        if (Math.sign(ma) === Math.sign(mb)) fnd(kind + 'parallele' + (overBar ? '-ueber-divisio' : ''), i, names[a] + '/' + names[b] + ' ' + semiName(P[a]) + '-' + semiName(P[b]) + ' → ' + semiName(C[a]) + '-' + semiName(C[b]));
        else fnd('anti' + kind + 'parallele', i, names[a] + '/' + names[b]);
      }
    }
    // Stimmüberschneidung: Stimme springt über den vorigen Ton der Nachbarstimme
    for (let a = 0; a < 3; a++) if (C[a + 1] > P[a] || C[a] < P[a + 1]) fnd('stimmueberschneidung', i, names[a] + '/' + names[a + 1]);
    // Querstand: gleiche Stufe, verschiedene Alteration in verschiedenen Stimmen
    const tones = (sg, m) => [{ D: sg.notes[m === 'last' ? sg.notes.length - 1 : 0].pitch.D, alt: sg.notes[m === 'last' ? sg.notes.length - 1 : 0].pitch.alt }, sg.voicing.A, sg.voicing.T, sg.voicing.B];
    const tp = tones(p, 'last'), tc = tones(c, 'first');
    tp.forEach((x, a) => tc.forEach((y, b) => { if (a !== b && cl.clMod(x.D, 7) === cl.clMod(y.D, 7) && x.alt !== y.alt) fnd('querstand', i, names[a] + ' ' + cl.clGermanNote(x.D, x.alt) + ' → ' + names[b] + ' ' + cl.clGermanNote(y.D, y.alt)); }));
    // Sprünge
    const dB = Math.abs(C[3] - P[3]);
    if (dB > 12) fnd('bass-sprung-ueber-oktave', i, dB + ' Halbtöne');
    if (dB === 6) fnd('bass-tritonus', i, semiName(P[3]) + ' → ' + semiName(C[3]));
    [1, 2].forEach(k => { const d = Math.abs(C[k] - P[k]); if (d > 7) fnd('mittelstimme-sprung', i, names[k] + ' ' + d + ' Halbtöne'); });
    const same = p.chord.pcs.join() === c.chord.pcs.join();
    if (same) held++; else changes++;
    if (!same && c.pulses <= 1) fnd('wechsel-auf-einzelachtel', i, cl.clChordName(c.chord));
  }
  const pulses = segs.reduce((a, s) => a + s.pulses, 0);
  info.abschnitte = segs.length; info.pulse = pulses; info.wechsel = changes; info.liegen = held;
  info.pulseJeAkkord = +(pulses / (changes + 1)).toFixed(2);
  info.sextakkorde = segs.filter(s => s.inv).length;
  info.vorhalt = segs.some(s => s.chord && s.chord.kind === 'sus');
  info.sept = segs.filter(s => s.chord && s.chord.kind === '7').length;

  // Schnappschuss (heutiges Verhalten): Akkord, Lage, Stimmen je Abschnitt
  const snap = segs.map(sg => !sg.chord || !sg.voicing.A ? '–' :
    cl.clChordName(sg.chord) + (sg.inv ? '6' : '') + ' ' + [sg.voicing.A.s, sg.voicing.T.s, sg.voicing.B.s].map(semiName).join('/'));
  const counts = {};
  findings.forEach(f => { counts[f.rule] = (counts[f.rule] || 0) + 1; });
  return { errors, findings, info, snap, counts, abc: null };
}

// ── Einzeltests ohne Stück (Vorgaben, Kleinigkeiten) ────────────
function unitTests(env) {
  const { cl } = env, out = [];
  const t = (name, fn) => { try { const r = fn(); out.push({ name, pass: r === true, msg: r === true ? '' : String(r) }); } catch (e) { out.push({ name, pass: false, msg: e.message }); } };
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b) || 'ist ' + JSON.stringify(a) + ', erwartet ' + JSON.stringify(b);
  t('clOvParse: alte Form (Zahl)', () => eq(cl.clOvParse(3), { d: 3, i: null }));
  t('clOvParse: neue Form', () => eq(cl.clOvParse({ d: 2, i: 1 }), { d: 2, i: 1, x: null }));
  t('clOvParse: leer', () => eq(cl.clOvParse(undefined), null));
  t('clOvLookup: aktueller Schlüssel vor legacyKeys', () => eq(cl.clOvLookup({ a: 1, b: 2 }, { key: 'a', legacyKeys: ['b'] }), 1));
  t('clOvLookup: legacyKeys als Ausweichschlüssel', () => eq(cl.clOvLookup({ b: 2 }, { key: 'a', legacyKeys: ['x', 'b'] }), 2));
  t('clMakeChord: B-Dur = B–D–F', () => { const c = cl.clMakeChord(6, 10, false); return eq([c.steps, c.alts, c.pcs], [[6, 1, 3], [-1, 0, 0], [10, 2, 5]]); });
  t('clChordName: deutsche Namen', () => eq([cl.clChordName(cl.clMakeChord(6, 10, false)), cl.clChordName(cl.clMakeChord(6, 11, true))], ['B-Dur', 'h-Moll']));
  // Akkordart (Build 502, Sanctus VIII: C⁷ → F-Dur)
  t('clMakeChord: C⁷, g-Moll⁷, Quartvorhalt, C⁷ über F', () => eq(['7', 'sus', 'org'].map(k => cl.clMakeChord(0, 0, false, k)).concat(cl.clMakeChord(4, 7, true, '7')).map(c => [cl.clChordName(c), c.pcs]),
    [['C⁷', [0, 4, 7, 10]], ['C (Quartvorhalt)', [0, 5, 7]], ['C⁷ über F', [0, 7, 10, 5]], ['g-Moll⁷', [7, 10, 2, 5]]]));
  t('clMakeChord: unbekannte Art (fremde Datei) = Dreiklang', () => eq([cl.clMakeChord(0, 0, false, 'constructor').pcs, cl.clMakeChord(0, 0, false, { a: 1 }).pcs], [[0, 4, 7], [0, 4, 7]]));
  [['7', 0], ['7', null], ['org', null], ['sus', null]].forEach(([k, i]) => t('Akkordart «' + k + '»' + (i === 0 ? ' in Grundstellung' : '') + ' im Sanctus VIII', () => {
    const g = '(f3) SAn(hi/jhi/ihh)ctus,(h.) (,) San(hg)ctus,(fe) (::) A(h)men.(h.) (::)';
    const base = harmonize(env, g), key = base.segs[1].key, ov = {}; ov[key] = { d: 4, i, x: { d: 4, s: 7, m: false, k } };
    const s = harmonize(env, g, { chordOverrides: ov }).segs, a = s[1], n = s[2], pc = x => cl.clMod(x.s, 12);
    if (!a.chord || a.chord.kind !== k) return 'Art nicht übernommen (' + s.map(x => x.chord && cl.clChordName(x.chord)).join(' | ') + ')';
    const has = p => ['A', 'T', 'B'].some(v => pc(a.voicing[v]) === p) || a.notes.some(z => cl.clMod(cl.clSemi(z.pitch.D, z.pitch.alt), 12) === p);
    if (!has(k === 'sus' ? 5 : 10)) return 'Septime bzw. Quarte fehlt';
    if (k === 'org' && pc(a.voicing.B) !== 5) return 'Bass liegt nicht auf F';
    if (i === 0 && pc(a.voicing.B) !== 0) return 'nicht in Grundstellung';
    if (k !== 'sus') {
      if (cl.clChordName(n.chord) !== 'F-Dur') return 'danach ' + cl.clChordName(n.chord);
      const v = ['A', 'T', 'B'].find(q => pc(a.voicing[q]) === 10);
      if (v && a.voicing[v].s - n.voicing[v].s !== 1) return 'B löst sich nicht nach A auf';
    }
    return true;
  }));
  // Vorgaben wirken nur an ihrer Stelle (Build 504, Meldung Matthias, Tui sunt caeli: «or-» geändert, «Tu-» änderte sich mit)
  const PRUEF = [['Tui sunt caeli', 'mode: 1;\n%%\n(c4) Tu(f)i(gh) sunt(h) cae(h)li,(h) et(h) tu(h)a(h) est(h) ter(h)ra:(g.) (,) or(h)bem(h) ter(h)rà(h)rum,(h) et(h) ple(h)ni(h)tú(h)di(h)nem(h) e(h)jus(h) tu(ixi) fun(h)dà(g)sti:(h.) *(:) ju(h)stí(h)ti(h)a(h) et(h) ju(h)dí(h)ci(h)um(h_) (,) prae(h)pa(h)rà(h)ti(h)o(h) se(g)dis(f) tu(gh)ae.(g.) (::)']]
    .concat(require('./begleitsatz-fixtures.js').map(f => [f.id, f.gabc, f.opts]));
  PRUEF.forEach(([id, g, o]) => t('eine Vorgabe ändert keinen anderen Akkord: ' + id, () => {
    const nm = s => s.chord ? cl.clGermanNote(s.chord.steps[0], s.chord.alts[0]) + '-' + s.chord.pcs[0] + (s.chord.kind ? '' : '/' + s.inv) : '-', base = harmonize(env, g, o), bad = []; let n = 0, lage = 0, alle = 0;
    base.segs.forEach((sg, i) => {
      const alt = (sg.candidates || []).find(c => sg.chord && c.root !== sg.chord.root); if (!alt || (base.segs.length > 40 && i % 5)) return;
      const ov = {}; ov[sg.key] = { d: cl.clMod(alt.root - base.hctx.finalisStep, 7), i: null };
      const r2 = harmonize(env, g, Object.assign({}, o, { chordOverrides: ov })).segs; n++;
      if (r2.length !== base.segs.length) { bad.push(i + ': andere Einteilung'); return; }
      r2.forEach((s, k) => { if (k === i) return; alle++; const a = nm(base.segs[k]).split('/'), b = nm(s).split('/'); if (a[0] !== b[0]) bad.push(i + '→' + k + ': ' + a[0] + ' wird ' + b[0]); else if (a[1] && b[1] && a[1] !== b[1]) { lage++; if (Math.abs(k - i) > 1) bad.push(i + '→' + k + ': Lage weit weg geändert'); } });
    });
    if (process.argv.includes('--verbose')) console.log('    ' + id + ': ' + n + ' Vorgaben, Lage geändert ' + lage + '/' + alle);
    // von Hand gesetzter bzw. entfernter Akkordwechsel: übrige Akkorde bleiben ebenfalls
    base.segs.forEach((sg, i) => {
      if (!sg.notes[0]._mergeable || i % 3) return;
      const brk = {}; brk[sg.key] = false;
      const r3 = harmonize(env, g, Object.assign({}, o, { chordBreaks: brk })).segs, by = {}; r3.forEach(x => { by[x.key] = x; });
      base.segs.forEach((x, k) => { const y = by[x.key]; if (k !== i && y && nm(y).split('/')[0] !== nm(x).split('/')[0]) bad.push('Wechsel ' + i + ' entfernt → ' + k + ': ' + nm(x) + ' wird ' + nm(y)); });
    });
    return bad.length ? bad.slice(0, 5).join(' | ') + ' (' + bad.length + ')' : n > 0 || 'keine Vorgabe möglich';
  }));
  // Vorgabe Stufe: erster Abschnitt auf Stufe der Finalis+2 (falls Kandidat)
  t('Vorgabe (Stufe) wird befolgt, Rest bleibt harmonisierbar', () => {
    const g = "(c4) Tes(d)ti(f)mó(h)ni(h)um(hg) (::)";
    const base = harmonize(env, g);
    const sg = base.segs[0];
    const other = sg.candidates.find(c => c.root !== sg.chord.root);
    if (!other) return 'kein zweiter Kandidat';
    const deg = cl.clMod(other.root - base.hctx.finalisStep, 7);
    const ov = {}; ov[sg.key] = { d: deg, i: null };
    const r2 = harmonize(env, g, { chordOverrides: ov });
    return r2.segs[0].chord.root === other.root || 'Vorgabe nicht befolgt';
  });
  t('Vorgabe über legacyKeys (Migration) wird gefunden', () => {
    const g = "(c4) Tes(d)ti(f)mó(h)ni(h)um(hg) (::)";
    const base = harmonize(env, g);
    const sg = base.segs[0];
    const other = sg.candidates.find(c => c.root !== sg.chord.root);
    if (!other) return 'kein zweiter Kandidat';
    const ov = {}; ov[sg.legacyKeys[0]] = cl.clMod(other.root - base.hctx.finalisStep, 7); // alte Form: Zahl
    const r2 = harmonize(env, g, { chordOverrides: ov });
    return r2.segs[0].chord.root === other.root || 'Vorgabe über legacyKey nicht befolgt';
  });
  t('Transposition ändert die Stufenfolge nicht', () => {
    const g = "(c4) Tes(d)ti(f)mó(h)ni(h)um(hg) (,) mo(h)di(g) pri(f)mi(d.) (::)";
    const deg = r => r.segs.map(s => cl.clMod(s.chord.root - r.hctx.finalisStep, 7) + (s.inv ? 'i' : '')).join(' ');
    return eq(deg(harmonize(env, g, { targetPc: 4 })), deg(harmonize(env, g)));
  });
  // «Text ohne Noten» nach einem Doppelstrich (Rorate: «(::) ℟. Roráte.() 1. Ne(f)») bleibt ein eigener Textblock (Build 464)
  // Strophennummer vor der Silbe: Abstand zur Folgesilbe («1. Nei- ra-», Build 465)
  // Build 472: G-Dur und g-Moll (Zusatzvorschlag mit b) haben dieselbe Stufe – die genaue Vorgabe (x) muss g-Moll ergeben
  t('Gleiche Stufe, anderes Tongeschlecht: genaue Akkordvorgabe wirkt', () => {
    const g = '(c4) De(d)us(f) in(g) ad(h)ju(g)tó(f)ri(g)um(d) me(f)um(e) in(d)tén(c)de(d) (::)';
    const r0 = cl.clGabcToAbc([{ gabc: g }], { accomp: true });
    const seg = Object.entries(r0.segInfo || {}).find(([k, v]) => v.candidates.some(c => c.name === 'g-Moll') && v.candidates.some(c => c.name === 'G-Dur'));
    if (!seg) return 'kein Abschnitt mit G-Dur/g-Moll: ' + Object.keys(r0).join(',');
    const c = seg[1].candidates.find(x => x.name === 'g-Moll');
    const r1 = cl.clGabcToAbc([{ gabc: g }], { accomp: true, chordOverrides: { [seg[0]]: { d: c.deg, i: null, x: c.x } } });
    return /^g-Moll/.test(r1.segInfo[seg[0]].currentName) || r1.segInfo[seg[0]].currentName;
  });
  t('Strophennummer: Abstand nach der Silbe', () => {
    const r = cl.clGabcToAbc([{ gabc: '(c4) 1. Ne(f) i(g)ra(h) 2. Pec(f)ca(g)' }], {});
    const abc = r.abc || r.abcAll || '';
    return (/1\.~Ne\u00a0~ /.test(abc) && /2\.~Pec\\-\u00a0~ /.test(abc)) || (abc.split('\n').filter(l => /^w:/.test(l)).join(' | ') || Object.keys(r).join(','));
  });
  t('Text ohne Noten nach Strich nicht an der Folgesilbe', () => {
    const ev = cl.clParseGabc('(c4) stum.(f) (::) ℟. Roráte.() (z) 1. Ne(f) i(g)').events;
    const ne = ev.find(e => e.k === 'note' && e.sylStart && /Ne/.test(e.text || ''));
    const tx = ev.find(e => e.k === 'text');
    return (tx && tx.alone && /Roráte/.test(tx.text) && ne && !/Roráte/.test(ne.text)) || JSON.stringify(ev.filter(e => e.k !== 'note' || e.sylStart).map(e => e.k + ':' + (e.text || '')));
  });
  // Build 536 (Meldung Matthias, Nos autem): Grundton aus der Antiphon, nicht aus Psalmton oder wiederholtem Anfang
  {
    const ANT = '(c4) Ve(dfe)ni(efgf) no(f)bis(ff.) (,) lux(fh) de(g) cae(gh)lo(g.) (;) et(d) ma(g)ne(g) sem(ixhi)per(h.) (:) ho(g)di(f)e(e.) ', PS = '(::) Lau(hg)dá(gh)te(h) Dó(h)mi(h)num(h) o(h)mnes(h) gen(h)tes:(h.) *(:) lau(hg)dá(gh)te(h) e(h)um(h) o(gf)mnes(gh) pó(g)pu(g)li.(g.) (::) ', ST = 'Ve(dfe)ni(efgf) no(f)bis.(ff.) (::)';
    const lies = g => cl.clParseGabc(g), fin = g => { const f = cl.clFinalis(lies(g)); return 'CDEFGAH'[((f.D % 7) + 7) % 7]; };
    const akk = (g, o) => { const r = cl.clGabcToAbc([{ gabc: g }], Object.assign({ accomp: true }, o)), a = []; r.models[0].lines.forEach(l => l.forEach(u => { if (u.kind === 'syl') u.notes.forEach(n => { if (n._seg.notes[0] === n) a.push([u.text, cl.clChordName(n._seg.chord) + (n._seg.inv ? '6' : '')]); }); })); return { a, r }; };
    t('Modus IV mit Psalm und wiederholtem Anfang: Grundton E, nicht F (Build 536)', () => {
      for (const m of ['<i>Ps.</i>', 'V/.', '<sp>V/</sp>.']) { const g = 'mode: 4;\n%%\n' + ANT + m + PS + ST; if (fin(g) !== 'E') throw new Error(m + ' ' + fin(g)); }
      if (fin('mode: 4;\n%%\n' + ANT + '(::) <i>Ps.</i>() ' + PS.slice(4)) !== 'E') throw new Error('Ps. nach dem Strich');
      return true;
    });
    t('… nur mit passender Modusangabe; ohne Modus, ohne Psalm oder mit Schluss auf der Finalis wie bisher', () => {
      const a = [fin('%%\n' + ANT + '<i>Ps.</i>' + PS + ST), fin('mode: 1;\n%%\n' + ANT + '<i>Ps.</i>' + PS + ST), fin('mode: 4;\n%%\n' + ANT + PS + ST), fin('mode: 8;\n%%\n' + ANT + '<i>Ps.</i>' + PS)];
      return a.join() === 'F,F,F,G' || a.join();
    });
    t('… auf Fis: 2♯, keine fremden Vorzeichen in der Begleitung ohne b in der Phrase, Anfang nicht mit fis-Moll', () => {
      const x = akk('mode: 4;\n%%\n' + ANT + '<i>Ps.</i>' + PS + ST, { targetPc: 6 });
      if (x.r.info.sigFifths !== 2 || x.a[0][1] === 'fis-Moll') throw new Error(x.r.info.sigFifths + ' ' + x.a[0]);
      const i = x.a.findIndex(y => y[0] === 'et'), vor = x.a.slice(0, i).concat(x.a.slice(x.a.findIndex(y => /Lau/.test(y[0]))));
      return !vor.some(y => /^(C-Dur|a-Moll|F-Dur)/.test(y[1])) || vor.join(' ');
    });
    t('… wiederholter Anfang bekommt dieselben Akkorde wie am Anfang, auch mit Vorgaben anderswo', () => {
      const g = 'mode: 4;\n%%\n' + ANT + '<i>Ps.</i>' + PS + ST, x = akk(g, {}), k = Object.keys(x.r.segInfo)[5], n = 2;
      for (const y of [x, akk(g, { chordOverrides: { [k]: { d: x.r.segInfo[k].candidates[0].deg, i: null } } })]) { const e = y.a.findIndex((z, i) => i > 3 && z[0] === 'Ve'), m = y.a.slice(e); if (e < 0 || m.length < 2 || m.some((z, i) => z[1] !== y.a[i][1])) throw new Error(JSON.stringify([y.a.slice(0, m.length), m])); }
      return true;
    });
  }
  // Build 537 (Meldung Matthias, Kyrie XVIII; NOH 1233): Modus IV auf H notiert
  t('Modus IV auf H: auf Fis 1♯ wie die NOH, Beginn e-/h-Moll, Doppelstriche auf h-Moll, davor kein a-Moll in Grundstellung', () => {
    const g = 'mode: 4;\n%%\n(c3) Ho(hhg)die(fg) no(f)bis(e) lu(f_)cet(g) lux.(g.) (::) Ve(i)ni(ij) lux(ih) cla(i\')ra(i) lux.(g.) (::) Ho(g!hwi)die(fg) lux(fe) ve(ih/ijIH)ni(i\')et(i) lux.(g.) (::)';
    const r = cl.clGabcToAbc([{ gabc: g }], { accomp: true, targetPc: 6 }), s = []; r.models[0].lines.forEach(l => l.forEach(u => { if (u.kind === 'syl') u.notes.forEach(n => { if (n._seg.notes[0] === n) s.push(n._seg); }); }));
    const nm = x => cl.clChordName(x.chord) + (x.inv ? '6' : ''), e = s.map((x, i) => i).filter(i => i === s.length - 1 || s[i].endBar);
    if (r.info.sigFifths !== 1 || /lokrisch/.test(r.info.modeName)) return r.info.sigFifths + r.info.modeName;
    return (['e-Moll', 'h-Moll'].includes(nm(s[0])) && e.length === 3 && e.every(i => nm(s[i]) === 'h-Moll' && nm(s[i - 1]) !== 'a-Moll')) || s.map(nm).join(' ');
  });
  t('Beschriftung «Ps.» nach Doppelstrich vor der Folgesilbe (Build 478)', () => {
    const r = cl.clGabcToAbc([{ gabc: '(c4) Sal(f)va(g)tó(h)rem.(g) (::) <i>Ps.</i>() Cæ(f)li(gh) e(h)nár(h)rant(h) (::)' }], {});
    const abc = r.abc || r.abcAll || '';
    // «Ps.» als Strich-Beschriftung hinter dem Doppelstrich, vor der ersten Note von «Cæ-li» (kein eigener Textblock davor)
    return /\|\|\s*"[^"]*Ps\."/.test(abc) && !/w:[^\n]*Ps\./.test(abc) || abc;
  });
  // Build 499 (Meldung Matthias, Kyrie VIII): Zeilen- oder Seitenumbruch auf der ersten Note nach dem Doppelstrich nimmt die Beschriftung mit
  ['<i>ij.</i>(::) ', '<i>iij.</i>(::) ', '(::) <i>ij.</i>() ', '(::) <i>Ps.</i>() ', '(::) <i>Ps. 94.</i>() ', '(::) <i>Ant.</i>() ', '(::) <sp>V/</sp>. () ', '(::) <i>Ps.</i>() (z) ', '<i>ij.</i>(::) (z) '].forEach(m => ['lineBreaks', 'pageBreaks', ''].forEach(art => {
    if (!art && !/\(z\)/.test(m)) return;
    t('Umbruch nimmt Beschriftung mit: ' + m.trim() + ' ' + (art || 'Choral ⏎'), () => {
      const g = '(c4) Ký(f)ri(g)e(h) e(h)lé(g)i(f)son.(f) ' + m + 'Chri(h)ste(g) e(h)lé(g)i(f)son.(f) (::)';
      const r0 = cl.clGabcToAbc([{ gabc: g }], { accomp: true, charsPerLine: 200 });
      const key = (r0.sylRanges || []).map(x => x.lb.key).find(k => /\|Chri\|/.test(k));
      const r = cl.clGabcToAbc([{ gabc: g }], Object.assign({ accomp: true, charsPerLine: 200 }, art ? { [art]: { [key]: true } } : {}));
      const z = (r.abc || r.abcAll || '').split('\n').filter(l => /^\[V:S\]/.test(l));
      return (z.length === 2 && !/@0,0/.test(z[0]) && /@0,0/.test(z[1])) || JSON.stringify(z);
    });
  }));
  // Build 484 (Meldung Matthias, Credo III): b vor jeder Note statt im Schlüssel → Vorzeichnung aus der Melodie
  t('Tonart: b in der Melodie statt im Schlüssel (Credo III, F → D)', () => {
    const g = '(c3) Cre(h)do(f) in(d) u(gxg)num(f) De(fvED)um,(d) (::) Pa(gxfg)trem(f) om(h)ni(f)po(d)tén(e)tem,(d) (;) fa(d)ctó(f)rem(gxg) cae(h)li(h) et(h) ter(i)ræ,(h) (;) et(h) in(f)vi(d)si(gxg)bí(fde)li(e)um.(d) (::)';
    const r = cl.clGabcToAbc([{ gabc: g }], { targetPc: 2 });
    const r1 = cl.clGabcToAbc([{ gabc: '(c4) Tes(d)ti(f)mó(h)ni(h)um(hg) (,) mo(h)di(ixi) pri(h)mi(g) (;) de(f)cán(gh)tat(g) cho(f)rus(e) (:) in(d) fi(f)ne(e) re(d)quí(dc)es(d.)cit.(d.) (::)' }], {});
    return (r.info.sigText === '2♯' && r.info.modeName === 'ionisch' && r1.info.modeName === 'dorisch') || (r.info.sigText + ' ' + r.info.modeName + ' / ' + r1.info.modeName);
  });
  // Build 514 (Meldung Matthias, Credo I): Finalis E mit vielen einzelnen b → keine Vorzeichnung («E phrygisch», in Fis 2♯); Teilschlüsse im Modus IV wie NOH 1235
  const C1 = '%%\n(c4) CRe(g)do(e) in(f) u(d)num(e) De(g)um,(h.) (::) (ix)Pa(hi)trem(h) o(h)mni(g)pot(f)én(g)tem,(g.) (;) fa(ef)ctó(g)rem(g) cae(g)li(f) et(h) ter(g.)rae,(g.) (,) vi(e)si(f)bí(g)li(g)um(h) ó(g)mni(f)um,(e.d.) (,) (ix)et(hi) in(h)vi(g)si(f)bí(h)li(gf)um.(g.) (::) (ix)Fí(hi)li(h)um(h) De(h)i(h) u(g)ni(f)gé(h)ni(gf)tum.(g.) (::) A(hg/ef)men.(e.) (::)';
  t('Tonart: Finalis E mit einzelnen b (Credo I, E → Fis) = 2♯ phrygisch, b im Schlüssel gilt weiter', () => {
    const o = g => { const i = harmonize(env, g, { targetPc: 6 }).res.info; return i.sigText + ' ' + i.modeName; };
    return eq([o('annotation: 4;\n' + C1), o('annotation: 4;\n' + C1.replace('(c4)', '(cb4)'))], ['2♯ phrygisch', '1♯ III./IV. Ton']);
  });
  t('Modus IV: Teilschlüsse auf A = D-Dur oder a-Moll, auf H = h-Moll oder G-Dur, auf E = e-Moll (nie fis-Moll/A-Dur)', () => {
    const s = harmonize(env, 'annotation: 4;\n' + C1, { targetPc: 6 }).segs, ok = { A: ['D-Dur', 'a-Moll'], H: ['h-Moll', 'G-Dur'], E: ['e-Moll'], Fis: ['h-Moll', 'D-Dur'] };
    const enden = s.filter(x => x.endBar).map(x => { const p = x.notes[x.notes.length - 1].pitch; return [cl.clGermanNote(p.D, p.alt), cl.clChordName(x.chord).replace(/[⁷ ].*/, m => /Quart/.test(m) ? '-Dur' : '')]; });
    return enden.length >= 7 && enden.every(([n, a]) => ok[n] && ok[n].includes(a)) || JSON.stringify(enden);
  });
  t('Modus IV: zwei lange Tonwiederholungen in einem langen Stück sind kein Psalmton', () => {
    const ph = 'E(e)t(f) i(g)n(h) u(g)num.(g.) (;) ', r = 'a(h)a(h)a(h)a(h)a(h)a(g) (;) ';
    const f = n => !!harmonize(env, 'mode: 4;\n%%\n(c4) ' + r + ph.repeat(n) + r + 'a(f)men.(e.) (::)').hctx.tonus;
    return eq([f(1), f(12)], [true, false]);
  });
  // Build 531 (Meldung Matthias, Sanctus XII): Modus II ohne h → 1♭, auf Fis 3♯ wie NOH 1214; Modus I und Modus II mit h bleiben dorisch
  t('Modus II ohne h in der Melodie: auf Fis 3♯ (Sanctus XII, Agnus XII); mit h, im Modus I und ohne Modusangabe unverändert 4♯', () => {
    const o = g => harmonize(env, g, { targetPc: 6 }).res;
    const S = "%%\n(f3) SAn(fhGF'Ef)ctus,(f.) *(,) San(kxfh!jjk)ctus,(j.) (,) San(jh/i_fhvGF'Ef)ctus(f.) (;) Dó(c)mi(ef)nus(f) De(hg)us(f') Sá(e)ba(ef)oth.(f.) (::)";
    const A = "%%\n(f3) A(ce)gnus(fh) De(ghG'F)i,(f.) *(,) qui(g) tol(ihi)lis(hg) pec(fj)cá(jji)ta(hg) mun(fg~)di :(g.) (;) mi(g)se(gfh)ré(hg)re(ef) no(f.)bis.(f.) (::)";
    const s = o('mode: 2;\n' + S), frei = s.abc.split('\n').filter(l => /^\[V:/.test(l)).join('').replace(/"[^"]*"/g, '');
    return eq([s.info.sigText, /[=_^][A-Ga-g]/.test(frei), o('annotation: 2;\n' + A).info.sigText, o('mode: 2;\n' + A.replace('(ce)', '(cde)')).info.sigText, o('mode: 1;\n' + S).info.sigText, o(S).info.sigText], ['3♯', false, '3♯', '4♯', '4♯', '4♯']);
  });
  // Build 500 (Meldung Matthias, Gloria VIII): Modus V/VI ohne h in der Melodie → 1♭ (in D: 2♯); Teilschluss auf dem Tenor = Halbschluss, danach Finalis
  const G5 = (h) => '%%\n(c4) Lau(m)dá(lk)mus(k) te.(j.) (::) Be(m)ne(l)dí(k)ci(j)mus(k) te.(j.) (;) Ad(j)o(j)rá(hgf)mus(gh) te.(f.) (::) Quó(m)ni(l)am(k) tu(j) san(' + h + ')ctus.(j.) (::) A(jhgf)men.(gf.) (::)';
  t('Modus V ohne h: D-Dur mit 2♯ statt lydisch 3♯', () => {
    const o = g => { const i = harmonize(env, g, { targetPc: 2 }).res.info; return i.sigText + ' ' + i.modeName; };
    const nat = '%%\n(c4) A(f)a(h)a(i)a(j)a(i)a(h)a(i)a(g)a(f) (::)';
    return eq([o(G5('k')), o(nat)], ['2♯ ionisch', '3♯ lydisch']);
  });
  t('Modus V: Teilschluss auf dem Tenor = A-Dur, danach D-Dur; Schluss auf der Finalis bleibt D-Dur', () => {
    const s = harmonize(env, G5('k'), { targetPc: 2 }).segs, nm = x => cl.clChordName(x.chord);
    const enden = s.map((x, i) => x.endBar && i < s.length - 1 ? [cl.clGermanNote(x.notes[x.notes.length - 1].pitch.D, x.notes[x.notes.length - 1].pitch.alt), nm(x), nm(s[i + 1])] : null).filter(Boolean);
    return enden.every(([n, a, d]) => n === 'A' ? a === 'A-Dur' && d === 'D-Dur' : a === 'D-Dur') && enden.filter(x => x[0] === 'A').length === 3 && nm(s[s.length - 1]) === 'D-Dur' || JSON.stringify(enden);
  });
  t('Anderer Modus angegeben, Schluss zufällig auf F: Regeln für Modus V/VI greifen nicht', () => {
    const g = '%%\n(c4) A(d)a(f)a(h.) (::) a(j)a(h)a(g)a(f.) (::)', a = harmonize(env, 'mode: 1;\n' + g), b = harmonize(env, 'mode: 5;\n' + g);
    return eq([a.res.info.sigText, a.hctx.f56, b.res.info.sigText, b.hctx.f56], ['keine Vorzeichen', false, '1♭', true]);
  });
  t('Andere Modi: Teilschluss auf der Quinte unverändert (Modus I, VIII)', () => {
    const a = harmonize(env, '%%\n(c4) A(d)a(f)a(g)a(h.) (::) a(h)a(g)a(f)a(e)a(d.) (::)').segs.find(x => x.endBar), b = harmonize(env, '%%\n(c4) A(g)a(h)a(j)a(k.) (::) a(j)a(i)a(h)a(g.) (::)').segs.find(x => x.endBar);
    return eq([a, b].map(x => cl.clChordName(x.chord)), ['d-Moll', 'G-Dur']);
  });
  // Build 490: Rezitation und Psalmtöne (Regelwerk Abschnitt 11); Texte und Noten eigens für die Tests gesetzt
  const chords = r => r.segs.map(x => cl.clChordName(x.chord));
  const first = (r, k) => r.segs[k].notes[0]._anchor.split('|')[1];
  const HD = '%%\n(c4) ', M8 = 'mode: 8;\n' + HD;
  t('Keine automatischen Septakkorde im Phraseninnern (Build 522), Schlussformel und Vorgabe von Hand bleiben', () => {
    const alle = require('./begleitsatz-fixtures.js').map(f => harmonize(env, f.gabc, f.opts).segs), innen = alle.reduce((n, S) => n + S.filter((x, i) => x.chord && x.chord.kind === '7' && i < S.length - 3).length, 0), schluss = alle.reduce((n, S) => n + S.filter((x, i) => x.chord && x.chord.kind === '7' && i >= S.length - 3).length, 0);
    return eq([innen, schluss > 0], [0, true]);
  });
  t('Rezitation: Akkord liegt über die ganze Tonwiederholung', () => {
    const r = harmonize(env, M8 + 'Vir(j)gam(j) vir(j)tú(j)tis(j) tu(j)æ(j) e(j)mít(j)tet(j) Dó(j)mi(j)nus(j) ex(i) Si(j)on.(h.) (::)');
    return r.segs[0].pulses >= 13 || r.segs.map(x => x.pulses).join();
  });
  t('Psalmkadenz: Daktylus wechselt auf dem Akzent, Spondeus eine Silbe davor', () => {
    const d = harmonize(env, M8 + 'Be(j)á(j)tus(j) vir(j) qui(j) ti(j)met(j) Dó(k)mi(j)num:(j.) (::)'), s = harmonize(env, M8 + 'Sca(j)bél(j)lum(j) sub(j) pe(j)dum(j) tu(j)ó(k)rum:(j.) (::)');
    return eq([first(d, 1), first(s, 1)], ['Dó', 'tu']);
  });
  t('7. Ton: G-Dur auf dem Rezitationston', () => { const r = harmonize(env, 'mode: 7;\n' + HD + 'Di(k)xit(k) Dó(k)mi(k)nus(k) Dó(m)mi(l)no(l) me(k)o:(l.) *(:) Se(k)de(k) a(k) dex(k)tris(k) tu(l)is(k) me(j)is.(i.) (::)'); return r.hctx.tonus && chords(r)[0] === 'G-Dur' || JSON.stringify([r.hctx.tonus, chords(r)]); });
  const T1 = 'Di(h)xit(h) Dó(h)mi(h)nus(h) Dó(ixi)mi(h)no(g) me(h)o:(h.) *(:) Se(h)de(h) a(h) dex(h)tris(h) tu(g)is(f) me(gh)is.(gf..) (::)';
  t('1. Ton mit Schluss auf f: Finalis-Akkord d-Moll (nur mit Modusangabe)', () => eq([chords(harmonize(env, 'mode: 1;\n' + HD + T1)).pop(), chords(harmonize(env, HD + T1)).pop()], ['d-Moll', 'F-Dur']));
  t('Schlusston ausserhalb des Finalis-Akkords: Akkord auf dem Schlusston wie bisher', () => eq(chords(harmonize(env, 'mode: 1;\n' + HD + T1.replace('gf..', 'g.'))).pop(), 'G-Dur'));
  t('Eigene Akkordvorgabe mitten in der Rezitation bleibt gültig', () => {
    const g = M8 + 'Vir(j)gam(j) vir(j)tú(j)tis(j) tu(j)æ(j) e(j)mít(j)tet(j) Dó(j)mi(j)nus(j) ex(i) Si(j)on.(h.) (::)';
    const nt = harmonize(env, g).segs[0].notes[5], r = harmonize(env, g, { chordOverrides: { [nt._anchor]: { d: 5, i: null } } });
    const sg = r.segs.find(x => x.key === nt._anchor);
    return !!sg && cl.clMod(sg.chord.root - r.hctx.finalisStep, 7) === 5 || 'Vorgabe nicht befolgt';
  });
  t('Alte Vorgaben mit laufender Nummer: Abschnitte unverändert gezählt', () => { const r = harmonize(env, M8 + 'Vir(j)gam(j) vir(j)tú(j)tis(j) tu(j)æ(j) e(j)mít(j)tet(j) Si(i)on.(h.) (::)', { chordOverrides: { '0:1': 3 } }); return r.segs.length > 3 || r.segs.length + ' Abschnitte'; });
  // Ein Zeilenwechsel ist kein Akkordwechsel (Build 538, Meldung Matthias, Victimae paschali)
  require('./begleitsatz-fixtures.js').forEach(f => t('Zeilenwechsel ändert den Satz nicht: ' + f.id, () => {
    const k = w => JSON.stringify(harmonize(env, f.gabc, Object.assign({}, f.opts, { charsPerLine: w })).segs.map(s => [s.key, s.pulses, cl.clChordName(s.chord), ['A', 'T', 'B'].map(v => s.voicing[v] && s.voicing[v].D)])), a = k(99999);
    return [60, 40, 20].every(w => k(w) === a) || 'Akkorde hängen von der Zeilenlänge ab';
  }));
  t('Akkord über den Zeilenwechsel: in beiden Zeilen gezeichnet, mit Bindebogen, Menü «Neuer Akkord»', () => {
    const g = M8 + 'Vir(j)gam(j) vir(j)tú(j)tis(j) tu(j)æ(j) e(j)mít(j)tet(j) Dó(j)mi(j)nus(j) ex(i) Si(j)on.(h.) (::)', r = harmonize(env, g, { charsPerLine: 20 }), sg = r.segs.find(s => new Set(s.notes.map(n => n._li)).size > 1);
    if (!sg) return 'kein Akkord über den Zeilenwechsel';
    const teil = sg.notes.filter(n => n._low).map(n => n._low);
    if (teil.length < 2 || teil.reduce((a, p) => a + p.pulses, 0) !== sg.pulses || !teil.slice(0, -1).every(p => p.tieNext)) return 'Teile: ' + JSON.stringify(teil.map(p => [p.pulses, p.tieNext]));
    const rg = r.res.segRanges.find(x => x.note && x.note.anchor === teil[1].sg.notes.find(n => n._low === teil[1])._anchor);
    return !rg.note.segStart && rg.note.mergeable && rg.key === sg.key || JSON.stringify(rg);
  });
  t('Eigener Akkord am Zeilenanfang (vor Build 538 gesetzt) bleibt und lässt sich anbinden', () => {
    const g = M8 + 'Vir(j)gam(j) vir(j)tú(j)tis(j) tu(j)æ(j) e(j)mít(j)tet(j) Dó(j)mi(j)nus(j) ex(i) Si(j)on.(h.) (::)', o = { charsPerLine: 20 }, sg = harmonize(env, g, o).segs.find(s => s.notes.filter(n => n._low).length > 1), n = sg.notes.filter(x => x._low)[1]._anchor;
    const ov = { [n]: { d: 2, i: null } }, a = harmonize(env, g, { ...o, chordOverrides: ov }), b = harmonize(env, g, { ...o, chordOverrides: ov, chordBreaks: { [n]: false } }), s = a.segs.find(x => x.key === n);
    return s && cl.clMod(s.chord.root - a.hctx.finalisStep, 7) === 2 && !b.segs.some(x => x.key === n) || 'Vorgabe verloren oder nicht anbindbar';
  });
  t('Vier gleiche Töne sind noch keine Rezitation', () => harmonize(env, HD + 'A(f)ve(h) ma(h)ris(h) stel(h)la(g) De(f)i(d.) (::)').segs.every(x => !x.notes.some(n => n._recHold)) || 'fälschlich erkannt');
  t('Modusangabe lesen', () => eq(['8', '8 G', 'VIII', 'IV E', '1.', 'per.', 'Intr. 2', '', 'Vidi'].map(m => cl.clModeNumber({ mode: '', annotation: m })), [8, 8, 8, 4, 1, 0, 0, 0, 0]));
  return out;
}

// ── Lauf ────────────────────────────────────────────────────────
function main() {
  const env = loadHarmonizer();
  const fixtures = require('./begleitsatz-fixtures.js');
  const golden = fs.existsSync(GOLDEN) ? JSON.parse(fs.readFileSync(GOLDEN, 'utf8')) : null;
  const next = { build: env.build, pieces: {} };
  let fails = 0, nFind = 0;
  console.log('Notator Begleitsatz-Tests (index.html Build ' + env.build + ')\n');

  console.log('Einzeltests');
  unitTests(env).forEach(r => { if (!r.pass) fails++; console.log('  ' + (r.pass ? 'ok    ' : 'FEHLER') + ' ' + r.name + (r.msg ? ' – ' + r.msg : '')); });

  console.log('\nStücke');
  const total = {};
  fixtures.forEach(fx => {
    let r;
    try { r = analyse(env, fx); } catch (e) { fails++; console.log('  FEHLER ' + fx.id + ' – Ausnahme: ' + e.message); return; }
    next.pieces[fx.id] = { snap: r.snap, counts: r.counts };
    const g = golden && golden.pieces[fx.id];
    const msgs = [];
    r.errors.forEach(e => msgs.push('FEHLER ' + e.rule + ' @' + e.seg + ': ' + e.msg));
    if (!UPDATE) {
      if (!g) msgs.push('FEHLER kein Schnappschuss (node tests/begleitsatz.test.js --update)');
      else {
        if (JSON.stringify(g.snap) !== JSON.stringify(r.snap)) {
          const k = r.snap.findIndex((x, i) => x !== g.snap[i]);
          msgs.push('FEHLER Schnappschuss weicht ab (Abschnitt ' + (k < 0 ? g.snap.length : k) + ': war «' + g.snap[k] + '», ist «' + r.snap[k] + '»)');
        }
        Object.keys(r.counts).forEach(rule => { const was = (g.counts || {})[rule] || 0; if (r.counts[rule] > was) msgs.push('FEHLER mehr Befunde «' + rule + '»: ' + was + ' → ' + r.counts[rule]); });
      }
    }
    if (STRICT) r.findings.forEach(f => msgs.push('FEHLER (strict) ' + f.rule + ' @' + f.seg + ': ' + f.msg));
    const bad = msgs.length > 0;
    if (bad) fails++;
    nFind += r.findings.length;
    Object.keys(r.counts).forEach(k => { total[k] = (total[k] || 0) + r.counts[k]; });
    const cs = Object.keys(r.counts).sort().map(k => k + '×' + r.counts[k]).join(', ');
    console.log('  ' + (bad ? 'FEHLER' : 'ok    ') + ' ' + fx.id.padEnd(15) + ' ' + String(r.info.abschnitte).padStart(3) + ' Abschn., ' + r.info.wechsel + ' Wechsel/' + r.info.liegen + ' liegen, ' + r.info.pulseJeAkkord + ' Pulse/Akkord' + (r.info.vorhalt ? ', Vorhalt' : '') + (r.info.sept ? ', Sept×' + r.info.sept : '') + (cs ? '  | Befunde: ' + cs : ''));
    msgs.forEach(m => console.log('         ' + m));
    if (VERBOSE) { console.log('         ' + r.snap.join(' | ')); r.findings.forEach(f => console.log('         Befund ' + f.rule + ' @' + f.seg + ': ' + f.msg)); }
  });

  console.log('\nBefunde gesamt: ' + nFind + (nFind ? '  (' + Object.keys(total).sort().map(k => k + '×' + total[k]).join(', ') + ')' : ''));
  if (UPDATE) { fs.writeFileSync(GOLDEN, JSON.stringify(next, null, 1) + '\n'); console.log('Schnappschuss geschrieben: tests/begleitsatz-golden.json'); }
  console.log(fails ? '\n' + fails + ' FEHLER' : '\nAlles ok.');
  process.exit(fails ? 1 : 0);
}
// Als Modul geladen (tools/begleitsatz-korpus.js): nur die Funktionen bereitstellen
if (require.main === module) main();
else module.exports = { loadHarmonizer, analyse, harmonize };
