// ── Klassisch 1: Notenmodell ────────────────────────────────────────
// Eigenständige Stücke in moderner Notation (bis 8 Stimmen auf höchstens vier Systemen). Quelle ist immer das
// Modell hier; Notenbild (abcjs), Wiedergabe, PDF und MusicXML werden daraus erzeugt.
//   Stück    { v, title, sub (auch mehrzeilig), le: Kopfzeile links, comp: Kopfzeile rechts, hl: Haltelinien nach der letzten Silbe, tempo (Viertel/min), size (Zeilenbreite des Blatts), rz (Silbe im Rezitationston in % eines Viertels), ap (Atempausen in %), more (weitere Strophen als Text), tx (Lage der Textspuren, siehe 025), blatt (gelesenes Blatt auf diesem Gerät, siehe 087), set, voices[], parts[] }
//   Stimme   { n: Name, k: Kürzel, st: System 0…3 von oben, clef: treble|bass|treble-8, stem: up|down|auto }
//   Abschnitt{ t: Titel, key: Quinten −7…7, mt: [Zähler, Nenner] | null (ohne Takt), pu: Auftakt in Einheiten, pb, ms[] }
//   Takt     { v: [Ereignisse je Stimme], bar: Strich danach, br: Zeilenumbruch danach, rs: Wiederholung beginnt }
//   Ereignis { d: 0|1|2|4|8|16|32 (0 = Doppelganze), dt: Punkte, tu: Triole, r: Pause, p: [{ s: Stufe, a: Vorzeichen }],
//              tie: Haltebogen, sl: Bindebogen zur nächsten Note, fm: Fermate, br: Atem danach (1 ’ · 2 kleine · 3 grosse Divisio · 9 keine Pause), nb: Balken trennen, vb: Balken mit der vorigen Note verbinden (Melisma aus der Orgelfassung),
//              q: unsicher gelesen (Notenleser), an: Text darüber (anu: darunter), ak: Akkord über dem System (deutsch: B = b, H = h), dy: Lautstärke (KL_DYN), ly: [Silbe je Strophe, «Tan-» = Wort geht weiter],
//              ga: ab hier gemeinsamer Text aller Strophen (geschweifte Klammer; steht in ly[0]) }
// Stufe s = 7 × Oktave + (c d e f g a h = 0…6), c′ = 28. a = klingende Erhöhung (−2…2), unabhängig von der Vorzeichnung.
const KL_Q = 48;                                   // Einheiten je Viertel
const KL_BASE = { 0: 384, 1: 192, 2: 96, 4: 48, 8: 24, 16: 12, 32: 6 };
const KL_BARS = { '|': 'Taktstrich', '||': 'Doppelstrich', '|]': 'Schlussstrich', ':|': 'Wiederholung bis hier', 'inv': 'unsichtbar (nur mögliche Umbruchstelle)' };
const KL_MAXV = 8, KL_MAXST = 4;
const KL_DYN = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sfz'];
const KL_SEMI = [0, 2, 4, 5, 7, 9, 11];
const KL_SETS = {
  s1: { n: '1 Stimme', v: [['Sopran', 'S', 0, 'treble', 'auto']] },
  b1: { n: '1 Stimme (Bassschlüssel)', v: [['Bass', 'B', 0, 'bass', 'auto']] },
  sa: { n: '2 Stimmen auf einem System (S A)', v: [['Sopran', 'S', 0, 'treble', 'up'], ['Alt', 'A', 0, 'treble', 'down']] },
  sb: { n: '2 Stimmen auf zwei Systemen (S | B)', v: [['Sopran', 'S', 0, 'treble', 'auto'], ['Bass', 'B', 1, 'bass', 'auto']] },
  ss: { n: '2 Stimmen auf zwei Systemen, beide Violinschlüssel (1 | 2)', v: [['1. Stimme', '1', 0, 'treble', 'auto'], ['2. Stimme', '2', 1, 'treble', 'auto']] },
  sab: { n: '3 Stimmen (S A | B)', v: [['Sopran', 'S', 0, 'treble', 'up'], ['Alt', 'A', 0, 'treble', 'down'], ['Bass', 'B', 1, 'bass', 'auto']] },
  satb: { n: '4 Stimmen gemischt (S A | T B)', v: [['Sopran', 'S', 0, 'treble', 'up'], ['Alt', 'A', 0, 'treble', 'down'], ['Tenor', 'T', 1, 'bass', 'up'], ['Bass', 'B', 1, 'bass', 'down']] },
  ttbb: { n: '4 Stimmen Männer (T T | B B)', v: [['Tenor 1', 'T1', 0, 'treble-8', 'up'], ['Tenor 2', 'T2', 0, 'treble-8', 'down'], ['Bass 1', 'B1', 1, 'bass', 'up'], ['Bass 2', 'B2', 1, 'bass', 'down']] },
  s_a_b: { n: '3 Stimmen auf drei Systemen (S | A | B)', v: [['Sopran', 'S', 0, 'treble', 'auto'], ['Alt', 'A', 1, 'treble', 'auto'], ['Bass', 'B', 2, 'bass', 'auto']] },
  osatb: { n: 'Oberstimme und Chor, drei Systeme (O | S A | T B)', v: [['Oberstimme', 'O', 0, 'treble', 'auto'], ['Sopran', 'S', 1, 'treble', 'up'], ['Alt', 'A', 1, 'treble', 'down'], ['Tenor', 'T', 2, 'bass', 'up'], ['Bass', 'B', 2, 'bass', 'down']] },
  s_a_t_b: { n: '4 Stimmen auf vier Systemen (S | A | T | B)', v: [['Sopran', 'S', 0, 'treble', 'auto'], ['Alt', 'A', 1, 'treble', 'auto'], ['Tenor', 'T', 2, 'treble-8', 'auto'], ['Bass', 'B', 3, 'bass', 'auto']] },
};
const KL_KEYS = ['Ces-Dur / as-Moll', 'Ges-Dur / es-Moll', 'Des-Dur / b-Moll', 'As-Dur / f-Moll', 'Es-Dur / c-Moll', 'B-Dur / g-Moll', 'F-Dur / d-Moll',
  'C-Dur / a-Moll', 'G-Dur / e-Moll', 'D-Dur / h-Moll', 'A-Dur / fis-Moll', 'E-Dur / cis-Moll', 'H-Dur / gis-Moll', 'Fis-Dur / dis-Moll', 'Cis-Dur / ais-Moll'];

const klVoice = a => ({ n: a[0], k: a[1], st: a[2], clef: a[3], stem: a[4] });
const klMeasure = nv => ({ v: Array.from({ length: nv }, () => []), bar: '|' });
function klNewScore(set) {
  set = KL_SETS[set] ? set : 'satb';
  const voices = KL_SETS[set].v.map(klVoice);
  return { v: 1, title: '', sub: '', le: '', comp: '', tempo: 72, size: 740, more: '', set, voices, parts: [{ t: '', key: 0, mt: [4, 4], pu: 0, ms: [klMeasure(voices.length)] }] };
}
const klNominal = e => { const b = KL_BASE[e.d] || 48; return b + (e.dt > 0 ? b / 2 : 0) + (e.dt > 1 ? b / 4 : 0); };
const klLen = e => e.tu ? klNominal(e) * 2 / 3 : klNominal(e);
const klSum = evs => evs.reduce((s, e) => s + klLen(e), 0);
const klMeter = p => p.mt ? p.mt[0] * 192 / p.mt[1] : 0;
// Soll-Länge eines Takts (0 = ohne Takt); erster Takt: Auftakt
const klCap = (p, m) => !p.mt ? 0 : (m === 0 && p.pu > 0 ? p.pu : klMeter(p));
const klMidi = (s, a) => 12 * (Math.floor(s / 7) + 1) + KL_SEMI[((s % 7) + 7) % 7] + (a || 0);
// Vorzeichnung: Erhöhung der Stufe (0–6 = c…h) bei k Quinten
function klKeyAlt(k, s) {
  const i = ((s % 7) + 7) % 7;
  if (k > 0) return [3, 0, 4, 1, 5, 2, 6].slice(0, k).indexOf(i) >= 0 ? 1 : 0;
  if (k < 0) return [6, 2, 5, 1, 4, 0, 3].slice(0, -k).indexOf(i) >= 0 ? -1 : 0;
  return 0;
}
// Tonname deutsch: fis′, b, es″ …
function klPitchName(p) {
  const i = ((p.s % 7) + 7) % 7, o = Math.floor(p.s / 7), L = 'cdefgah'[i];
  let n = L;
  if (p.a > 0) n = L + 'is'.repeat(p.a);
  if (p.a < 0) n = i === 6 ? (p.a === -1 ? 'b' : 'heses') : ((i === 2 || i === 5) ? L + 's' + 'es'.repeat(-p.a - 1) : L + 'es'.repeat(-p.a));
  if (o >= 4) return n + "'".repeat(o - 3);
  n = n[0].toUpperCase() + n.slice(1);
  return o === 3 ? n.toLowerCase() : n + ','.repeat(Math.max(0, 2 - o));
}
// Akkord prüfen: nur, was wie ein Akkordname aussieht (C, Dm, G7, Fis°, d, C/G, Bsus4 …), sonst ''
function klChordTxt(t) {
  t = klTxt(t, 24).replace(/\s+/g, '').replace(/♭/g, 'b').replace(/♯/g, '#').replace(/^\(|\)$/g, '');
  return /^[A-Ha-h](is|es|s|#|b)?(m|min|maj|dim|aug|sus|add|[0-9]|[+°ø×xX\-#b()]){0,10}(\/[A-Ha-h](is|es|s|#|b)?)?$/.test(t) ? t : '';
}
// Akkord um Stufen und Halbtöne versetzen (deutsche Namen; Grundton und Bass)
function klChordShift(t, dS, dM) {
  const eins = w => { const m = /^([A-Ha-h])(is|es|s|#|b)?(.*)$/.exec(w); if (!m) return w; const lo = m[1].toLowerCase(); let s = lo === 'b' ? 6 : 'cdefgah'.indexOf(lo), a = lo === 'b' ? -1 : 0; if (m[2]) a += /^(is|#)$/.test(m[2]) ? 1 : -1;
    const q = klMidi(28 + s, a) + dM; let n = 28 + s + dS, x = q - klMidi(n, 0); while (x > 1) { n++; x = q - klMidi(n, 0); } while (x < -1) { n--; x = q - klMidi(n, 0); }
    const i = ((n % 7) + 7) % 7; let r = i === 6 && x < 0 ? 'b' : 'cdefgah'[i] + (x > 0 ? 'is' : x < 0 ? (i === 2 || i === 5 ? 's' : 'es') : ''); if (m[1] !== lo) r = r[0].toUpperCase() + r.slice(1); return r + m[3]; };
  return String(t).split('/').map(eins).join('/');
}
// «fis' a' d''» → Töne; null, wenn etwas nicht lesbar ist
function klParsePitches(txt) {
  const out = [];
  const t = String(txt || '').replace(/[′’´`]/g, "'").replace(/″/g, "''").trim(); if (!t) return null;
  for (const w of t.split(/[\s+/]+/)) {
    const m = /^([a-hA-H])(isis|is|eses|es|ses|s|#|b)?('*)(,*)$/.exec(w); if (!m) return null;
    const lo = m[1].toLowerCase(), up = m[1] !== lo; let i = 'cdefgah'.indexOf(lo), a = 0, suf = m[2] || '';
    if (lo === 'b') { if (suf && suf !== 'es') return null; i = 6; a = suf ? -2 : -1; }
    else if (suf === 's' || suf === 'ses') { if (lo !== 'e' && lo !== 'a') return null; a = suf === 's' ? -1 : -2; }
    else a = { '': 0, is: 1, isis: 2, es: -1, eses: -2, '#': 1, b: -1 }[suf];
    const o = up ? 2 - m[4].length : 3 + m[3].length;
    if (o < 1 || o > 6) return null;
    out.push({ s: o * 7 + i, a });
  }
  return out.sort((x, y) => klMidi(x.s, x.a) - klMidi(y.s, y.a));
}
// Länge in Einheiten → möglichst wenige Notenwerte [{d, dt}]
function klSplitLen(len) {
  const T = [[384, 0, 0], [288, 1, 1], [192, 1, 0], [144, 2, 1], [96, 2, 0], [72, 4, 1], [48, 4, 0], [36, 8, 1], [24, 8, 0], [18, 16, 1], [12, 16, 0], [6, 32, 0]];
  const out = []; let r = Math.round(len);
  for (const [l, d, dt] of T) while (r >= l) { out.push(dt ? { d, dt } : { d }); r -= l; }
  return out;
}

// Unsichtbare Pausen kürzer als ein Achtel sind Reste einer Lesung: Sie rücken eine Stimme gegen die andern, und niemand sieht warum. Weg damit, wenn eine
// andere Stimme dort ohne Pause weitergeht und an ihrem Ende nichts beginnt (nur ohne Taktart, sonst gingen die Takte nicht mehr auf)
function klRestReste(ms) {
  for (let n = 0; n < 50; n++) {
    const S = ms.v.map(l => { let t = 0; return l.map(e => { const a = t; t += klLen(e); return { a, e, l: klLen(e), x: e.r && e.hid }; }); });
    const r = [].concat(...S).find(q => q.x && q.l < 24 && (() => { const o = S.filter(l => !l.some(y => y.x && Math.abs(y.a - q.a) < 0.01 && Math.abs(y.l - q.l) < 0.01)); return o.some(l => l.some(y => !y.x && Math.abs(y.a - q.a) < 0.01)) && !o.some(l => l.some(y => Math.abs(y.a - q.a - q.l) < 0.01)); })());
    if (!r) return; const weg = new Set([].concat(...S).filter(q => q.x && Math.abs(q.a - r.a) < 0.01 && Math.abs(q.l - r.l) < 0.01).map(q => q.e)); ms.v = ms.v.map(l => l.filter(e => !weg.has(e)));
  }
}

// ── Prüfen/Bereinigen: Dateien aus Links, Drive oder MusicXML sind fremde Daten – nur bekannte Felder, nur erwartete Typen ──
const klTxt = (x, max, nl) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').replace(nl ? /[\u0000-\u0009\u000b-\u001f]/g : /[\u0000-\u001f]+/g, ' ').slice(0, max || 300);
const klInt = (x, lo, hi, def) => { const n = Math.round(+x); return isFinite(n) && n >= lo && n <= hi ? n : def; };
function klNormEvent(e) {
  if (!e || typeof e !== 'object') return null;
  const o = { d: KL_BASE[e.d] ? +e.d : 4 };
  if (klInt(e.dt, 1, 2, 0)) o.dt = +e.dt;
  if (e.tu) o.tu = 1; if (e.lb) o.lb = +e.lb === 2 ? 2 : 1;   // lb: fester Umbruch vor dieser Note mitten im Takt (2 = neue Seite)
  const p = Array.isArray(e.p) ? e.p.slice(0, 6).map(x => x && { s: klInt(x.s, 7, 55, null), a: klInt(x.a, -2, 2, 0) }).filter(x => x && x.s != null) : [];
  if (e.r || !p.length) { o.r = 1; if (e.hid) o.hid = 1; } else o.p = p;
  if (!o.r) ['tie', 'sl', 'nb', 'vb'].forEach(k => { if (e[k]) o[k] = 1; });
  ['fm', 'q'].forEach(k => { if (e[k]) o[k] = 1; }); if (e.br) o.br = [1, 2, 3, 9].indexOf(+e.br) >= 0 ? +e.br : 1;
  if (Array.isArray(e.xp) && e.xp.length === 3) { const q = [klInt(e.xp[0], 0, 99, -1), klInt(e.xp[1], 0, 99, -1), klInt(e.xp[2], 0, 9999, -1)]; if (q.every(z => z >= 0)) o.xp = q; }   // Lage im gelesenen Blatt [Seite, System, x]
  const an = klTxt(e.an, 80).trim(); if (an) { o.an = an; if (e.anu) o.anu = 1; }
  { const ak = klChordTxt(e.ak); if (ak) o.ak = ak; if (KL_DYN.indexOf(e.dy) >= 0) o.dy = e.dy; }
  if (Array.isArray(e.ly) && !o.r) { const ly = e.ly.slice(0, 12).map(x => klTxt(x, 240).trim()); while (ly.length && !ly[ly.length - 1]) ly.pop(); if (ly.length) { o.ly = ly; if (e.ga) o.ga = 1; } }
  return o;
}
function klNorm(x) {
  x = x && typeof x === 'object' ? x : {};
  const out = klNewScore(KL_SETS[x.set] ? x.set : 'satb');
  ['title', 'le', 'comp'].forEach(k => { out[k] = klTxt(x[k], 300); }); out.sub = klTxt(x.sub, 600, true); if (x.hl) out.hl = 1;
  out.more = klTxt(x.more, 20000, true);
  out.tempo = klInt(x.tempo, 20, 240, 72); out.size = klInt(x.size, 360, 1700, 740);
  if (x.rz != null && klInt(x.rz, 20, 150, KL_RZ) !== KL_RZ) out.rz = +x.rz;
  { const pa = x.pa != null ? Math.round(+x.pa * 4) / 4 : x.ap === 0 ? 0 : KL_PA; if (pa >= 0 && pa <= 4 && pa !== KL_PA) out.pa = pa; }   // ap: Stärke in % aus Build 512, nur «keine» bleibt
  if (Array.isArray(x.voices) && x.voices.length) out.voices = x.voices.slice(0, KL_MAXV).map((v, i) => { v = v || {}; const st = klInt(v.st, 0, KL_MAXST - 1, 0); return {
    n: klTxt(v.n, 30) || 'Stimme ' + (i + 1), k: klTxt(v.k, 4) || String(i + 1), st,
    clef: ['treble', 'bass', 'treble-8'].indexOf(v.clef) >= 0 ? v.clef : 'treble', stem: ['up', 'down'].indexOf(v.stem) >= 0 ? v.stem : 'auto' }; });
  out.voices[0].st = 0;
  out.voices.forEach((v, i) => { if (i) v.st = Math.max(out.voices[i - 1].st, Math.min(v.st, out.voices[i - 1].st + 1)); });   // Systeme lückenlos von oben nach unten
  if (typeof x.blatt === 'string' && /^[\w-]{4,40}$/.test(x.blatt)) out.blatt = x.blatt;
  if (x.tx && typeof x.tx === 'object') out.voices.forEach((_, v) => { for (let k = 0; k < 12; k++) { const t = x.tx[v + '.' + k]; if (t && typeof t === 'object') klTextSet(out, v, k, { at: Object.prototype.hasOwnProperty.call(KL_AT, t.at) ? t.at : '', it: t.it ? 1 : 0 }); } });
  const nv = out.voices.length, parts = Array.isArray(x.parts) ? x.parts.slice(0, 60) : [];
  out.parts = parts.map(p => {
    p = p || {};
    const mt = Array.isArray(p.mt) && klInt(p.mt[0], 1, 24, 0) && [1, 2, 4, 8, 16].indexOf(+p.mt[1]) >= 0 ? [+p.mt[0], +p.mt[1]] : null;
    const q = { t: klTxt(p.t, 200), key: klInt(p.key, -7, 7, 0), mt, pu: mt ? klInt(p.pu, 0, 1000, 0) : 0, ms: [] };
    if (p.pb) q.pb = 1;
    q.ms = (Array.isArray(p.ms) ? p.ms.slice(0, 2000) : []).map(m => {
      m = m || {}; const o = klMeasure(nv);
      for (let i = 0; i < nv; i++) o.v[i] = (m.v && Array.isArray(m.v[i]) ? m.v[i].slice(0, 400) : []).map(klNormEvent).filter(Boolean);
      if (KL_BARS[m.bar]) o.bar = m.bar;
      if (m.br) o.br = +m.br === 2 ? 2 : 1; if (m.rs) o.rs = 1;   // br: 1 = neue Zeile, 2 = neue Seite nach diesem Takt
      return o;
    });
    if (!q.mt) q.ms.forEach(klRestReste);
    if (!q.ms.length) q.ms = [klMeasure(nv)];
    if (p.tq && typeof p.tq === 'object') { const tq = {}; for (let i = 0; i < nv; i++) if (Array.isArray(p.tq[i])) tq[i] = p.tq[i].slice(0, 12).map(a => Array.isArray(a) ? a.slice(0, 2000).map(s => klTxt(s, 240)) : []); if (Object.keys(tq).length) q.tq = tq; }
    return q;
  });
  if (!out.parts.length) out.parts = klNewScore(out.set).parts;
  return out;
}
const klHasNotes = sc => !!sc && sc.parts.some(p => p.ms.some(m => m.v.some(v => v.length)));

// ── Zugriffe ──
const klEmptyM = m => m.v.every(v => !v.length);
// letzter Takt mit Inhalt in Stimme v (−1 = keiner)
function klLastM(p, v) { for (let m = p.ms.length - 1; m >= 0; m--) if (p.ms[m].v[v].length) return m; return -1; }
// alle Ereignisse einer Stimme der Reihe nach: [{ m, i, e }]
function klSeq(p, v) { const o = []; p.ms.forEach((ms, m) => ms.v[v].forEach((e, i) => o.push({ m, i, e }))); return o; }
// gesungene Noten: Fortsetzungen eines Halte- oder Bindebogens bekommen keine eigene Silbe
function klSung(p, v) {
  const o = []; let hold = false;
  klSeq(p, v).forEach(x => { if (x.e.r) { hold = false; return; } o.push(Object.assign({ cont: hold }, x)); hold = !!(x.e.tie || x.e.sl); });
  return o;
}
// Gemeinsamer Schluss aller Strophen ab Stelle j der gesungenen Noten l: endet, wo wieder mehrere Strophen stehen
const klGemEnde = (l, j) => { let k = j + 1; while (l[k] && !(l[k].e.ly || []).some((s, i) => i && s) && !l[k].e.ga) k++; return k; };
// Schaltet den gemeinsamen Text ab dieser Note ein oder aus. Steht der Text dort nur in einer Strophe, rückt er in die erste Zeile
function klGemSet(p, v, e, an) {
  const l = klSung(p, v), j = l.findIndex(x => x.e === e); if (j < 0) return; if (!an) { delete e.ga; return; }
  for (let k = j; k < l.length; k++) { const t = (l[k].e.ly || []).filter(Boolean); if (t.length > 1) { if (k === j) l[k].e.ly = [t[0]]; else break; } else if (t.length) l[k].e.ly = [t[0]]; }
  if (e.ly) e.ga = 1;
}
// Strophen einer Stimme im ganzen Stück (mindestens 1), auch wartender Text
const klVersesOf = (sc, v) => { let n = 1; sc.parts.forEach(p => { p.ms.forEach(m => m.v[v].forEach(e => { if (e.ly) n = Math.max(n, e.ly.length); })); const q = p.tq && p.tq[v]; if (q) n = Math.max(n, q.length); }); return n; };
const klVerses = sc => { let n = 0; sc.parts.forEach(p => p.ms.forEach(m => m.v.forEach(v => v.forEach(e => { if (e.ly) n = Math.max(n, e.ly.length); })))); return n; };

// Takte einer Stimme, deren Summe nicht aufgeht (der letzte beschriebene Takt darf noch unfertig sein) → [{ m, v, sum, cap }]
function klCheck(p) {
  const out = []; if (!p.mt) return out;
  const nv = p.ms[0].v.length;
  let end = -1; for (let v = 0; v < nv; v++) end = Math.max(end, klLastM(p, v));
  for (let v = 0; v < nv; v++) {
    const last = klLastM(p, v);
    for (let m = 0; m <= last; m++) {
      const evs = p.ms[m].v[v]; if (!evs.length) continue;
      const sum = klSum(evs), cap = klCap(p, m);
      if (Math.abs(sum - cap) < 0.01) continue;
      if (sum < cap && m === last) continue;                         // noch in Arbeit bzw. verkürzter Schlusstakt
      if (sum < cap && (p.ms[m].bar !== '|' || (p.ms[m + 1] && p.ms[m + 1].rs))) continue;   // geteilter Takt bei Wiederholung/Doppelstrich
      out.push({ m, v, sum, cap });
    }
  }
  return out;
}
const klFrac = t => { const q = t / KL_Q; const W = { 0.25: '¼', 0.5: '½', 0.75: '¾' }; const g = Math.floor(q + 1e-6), r = Math.round((q - g) * 1000) / 1000; return (g || !r ? g : '') + (W[r] || (r ? '+' + r : '')) + ' Viertel'; };

// Takte neu einteilen: alle Stimmen ab Takt m0 nach der Taktart aufteilen; Noten über den Strich werden geteilt und gebunden.
function klRebar(p, m0) {
  if (!p.mt) return false;
  const nv = p.ms[0].v.length, tail = p.ms.slice(m0), ms = p.ms.slice(0, m0);
  const need = [];
  for (let v = 0; v < nv; v++) {
    const evs = [].concat(...tail.map(m => m.v[v])); let k = 0, used = 0;
    const put = (e, l) => { (need[k] = need[k] || klMeasure(nv)).v[v].push(e); used += l; if (used >= klCap(p, m0 + k) - 0.01) { k++; used = 0; } };
    evs.forEach(e => {
      const l = klLen(e), free = klCap(p, m0 + k) - used;
      if (l <= free + 0.01 || e.tu) { put(e, l); return; }
      let rest = l, first = true;
      while (rest > 0.01) {
        const part = Math.min(rest, klCap(p, m0 + k) - used), sp = klSplitLen(part); if (!sp.length) break;
        sp.forEach((x, j) => {
          const lastPiece = rest - part < 0.01 && j === sp.length - 1;
          const n = Object.assign(JSON.parse(JSON.stringify(e)), x); if (!x.dt) delete n.dt;
          if (!first) { delete n.ly; delete n.an; delete n.ak; delete n.dy; }
          if (!lastPiece) { if (!n.r) n.tie = 1; delete n.sl; delete n.br; delete n.fm; }
          first = false; put(n, klLen(n));
        });
        rest -= part;
      }
    });
  }
  const last = tail.length ? tail[tail.length - 1].bar : '|';
  p.ms = ms.concat(need.length ? need.map(m => m || klMeasure(nv)) : [klMeasure(nv)]);
  if (last !== 'inv') p.ms[p.ms.length - 1].bar = last;
  return true;
}
// Transponieren um Stufen und Halbtöne
function klTranspose(p, dS, dM, newKey) {
  p.ms.forEach(m => m.v.forEach(v => v.forEach(e => { if (e.ak) e.ak = klChordShift(e.ak, dS, dM); })));
  p.ms.forEach(m => m.v.forEach(v => v.forEach(e => (e.p || []).forEach(t => {
    const midi = klMidi(t.s, t.a) + dM; let s = t.s + dS, a = midi - klMidi(s, 0);
    while (a > 2) { s++; a = midi - klMidi(s, 0); } while (a < -2) { s--; a = midi - klMidi(s, 0); }
    if (Math.abs(a) === 2) { const s2 = s + Math.sign(a), a2 = midi - klMidi(s2, 0); if (Math.abs(a2) < 2) { s = s2; a = a2; } }
    t.s = s; t.a = a;
  }))));
  p.key = newKey;
}
// Weg von einer Tonart zur anderen: nächste Richtung bzw. fest auf-/abwärts
function klKeyShift(k1, k2, dir) {
  const st = k => ((k * 4) % 7 + 7) % 7, sm = k => ((k * 7) % 12 + 12) % 12;
  const dM0 = ((sm(k2) - sm(k1)) % 12 + 12) % 12, c = ((st(k2) - st(k1)) % 7 + 7) % 7;
  const dM = dir < 0 ? (dM0 ? dM0 - 12 : 0) : (!dir && dM0 > 6 ? dM0 - 12 : dM0);
  const want = dM * 7 / 12;                         // Stufen passend zu den Halbtönen (Ces unter C: 0 Stufen, −1 Halbton)
  const dS = [c - 14, c - 7, c, c + 7].sort((x, y) => Math.abs(x - want) - Math.abs(y - want))[0];
  return { dS, dM };
}
// Besetzung wechseln: Stimmen der Reihe nach übernehmen, überzählige fallen weg
function klSetVoices(sc, set) {
  const nv = KL_SETS[set].v.length;
  sc.set = set; sc.voices = KL_SETS[set].v.map(klVoice);
  if (sc.tx) Object.keys(sc.tx).forEach(k => { if (+k.split('.')[0] >= nv) delete sc.tx[k]; });
  sc.parts.forEach(p => { delete p.tq; p.ms.forEach(m => { m.v = Array.from({ length: nv }, (_, i) => m.v[i] || []); }); });
}
