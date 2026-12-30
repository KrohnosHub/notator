// ── Klassisch 8c: Liedtext vom gelesenen Blatt (Build 495) ───────────
// Der Notenleser legt Seitenbild und Lage der Systeme in der Browser-Datenbank ab (KL_BLATT, nur auf diesem Gerät) und gibt jeder Note ihre
// Stelle im Blatt mit (e.xp). 085 sucht die Textzeilen; nur diese Streifen gehen als ein Bild je Seite an die KI (gleicher Zugang und gleiche
// Kostengrenze wie «PDF lesen»). Die KI schreibt ab, 085 verteilt die Silben nach ihrer Lage auf die Noten.
const KL_BLATT = 'notator-klassisch-blatt';
const KL_TEXT_PROMPT = 'The image shows numbered strips cut from a scanned page of sheet music (hymns, choral music; usually German or Latin, ' +
  'sometimes other languages). Each strip is one printed text line from between or below the staves. Transcribe every strip.\n' +
  'For each row give its number, its kind and its text:\n' +
  '- kind "lyrics": sung text under or over the notes.\n' +
  '- kind "heading": a printed label or performance hint that is not sung ("Antiphon", "Cantores:", "Refrain", "rit.").\n' +
  '- kind "other": anything else (bits of notes, stems, slurs, chord letters, handwriting, copyright lines, unreadable marks). Text "" is fine.\n' +
  'Rules for lyrics:\n' +
  '- Copy exactly what is printed: spelling, capitals, accents (é, á, ǽ, ß, ä), punctuation. Do not correct, translate or complete anything.\n' +
  '- Syllables are printed apart and joined by hyphens, often with wide gaps ("Chris  -  tus"). Write them with a plain hyphen and no spaces: "Chris-tus".\n' +
  '- Copy every letter on both sides of a hyphen, also doubled consonants: printed "al  -  le" is "al-le", not "a-le"; "Him - mel" is "Him-mel".\n' +
  '- Write a hyphen ONLY where one is printed. Never divide words yourself: printed "frohlocken die Engel" stays "frohlocken die Engel".\n' +
  '- If the strip ends with a hyphen, keep it ("ver-"). If a strip starts in the middle of a word, just start there.\n' +
  '- A dash between words (with spaces, not joining syllables) is written " – ".\n' +
  '- Keep a printed verse number at the start ("1. ", "2. "). Leave out extender lines (___), handwriting, pencil marks, circled numbers and notes that touch the text.\n' +
  '- A curly brace that closes several verse lines before a common ending is written as } in front of the words that follow it ("Pein, } mein"); no brace printed: no }.\n' +
  '- A strip may begin with a large decorated initial; it belongs directly to the first word ("H" + "EUTE" -> "HEUTE").\n' +
  '- Every numbered strip is its own line; never move text from one strip to another. A long strip is cut into two rows, the second marked "N+": ' +
  'join both into one entry for row N.\n' +
  'Return one entry for every row number from 1 to N.';

// Akkorde, Lautstärke und Vortragsangaben: eigener Aufruf je Seite. Gezeigt wird der Raum über jedem Notensystem; kleine Nummern darunter
// bezeichnen die Notenköpfe. Die KI sagt nur, was über welcher Nummer steht – die Stelle im Stück ergibt sich aus der Lage des Kopfs.
const KL_ANG_PROMPT = 'The image shows numbered strips cut from a scanned page of sheet music (hymns, choral music). Each strip is the space ABOVE one staff; ' +
  'the top of the staff itself is at its lower edge. Under each strip small blue numbers mark the note columns of that staff from left to right.\n' +
  'List every printed performance indication in this space, from left to right. For each give:\n' +
  '- row: the number of the strip (large number at the left).\n' +
  '- col: the small number of the note column it belongs to: the column straight below it (for a word: below its first letter; if between two columns, the nearer one).\n' +
  '- kind and text:\n' +
  '  "chord": a chord symbol. Copy it exactly, superscripts on the line: "F", "Dm", "G7", "d", "Fx", "Bsus4". German names occur: never change B or H. ' +
  'Two chord letters stacked on each other mean chord over bass note: G7 above D is "G7/D".\n' +
  '  "dynamic": one of ppp, pp, p, mp, mf, f, ff, fff, sfz.\n' +
  '  "text": a printed word such as "rit.", "a tempo", "Getragen", "cresc.", "Solo".\n' +
  'Chord letters often stand right beside a note stem: a vertical line next to a letter is a stem, not part of the symbol. ' +
  'A dynamic directly followed by a chord letter ("pC", "fC", "mf F") is two entries.\n' +
  'Leave out: sung text and single syllables, titles, composer names, measure numbers, page numbers, slurs, fermatas, notes, handwriting. ' +
  'If a strip has no such indication, give no entry for it.';

// Titel, Untertitel und Namen: ein kleiner Aufruf je Stück mit dem Kopf der ersten und dem Fuss der letzten Seite
const KL_KOPF_PROMPT = 'The image shows one or two strips cut from scanned sheet music (hymns, choral music). Strip H is the head of the first page, down to the first staff. ' +
  'Strip F, if present, is what stands below the last staff of the last page. Report only what is printed there; do not guess, complete or translate anything. Use "" for whatever is not printed.\n' +
  '- title: the title of the piece without its number ("49. MEIN JESULEIN" -> "Mein Jesulein"). A title in capitals is written in normal spelling.\n' +
  '- subtitle: a printed second title line, occasion or source below the title.\n' +
  '- composer: name(s) of composer or arranger, usually at the right above the first staff, exactly as printed, with a printed label such as "Satz:".\n' +
  '- author: name of the author of the words, usually at the left above the first staff or below the last line, as printed but without surrounding brackets.\n' +
  'Leave out: page numbers, song numbers, tempo and performance words ("Getragen"), chord letters, dynamics, sung text, handwriting, copyright lines.';

function klBlattDb() {
  return new Promise((ok, no) => { const r = indexedDB.open(KL_BLATT, 1); r.onupgradeneeded = () => r.result.createObjectStore('blatt'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error || new Error('Browser-Speicher nicht lesbar')); });
}
async function klBlattHolen(id) {
  const d = await klBlattDb(); try { return await new Promise((ok, no) => { const r = d.transaction('blatt').objectStore('blatt').get(id); r.onsuccess = () => ok(r.result || null); r.onerror = () => no(r.error); }); } finally { d.close(); }
}
async function klBlattGrau(blob) {
  const b = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close();
  const d = x.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height); for (let i = 0; i < a.length; i++) a[i] = d[4 * i]; const o = { w: c.width, h: c.height, a }; c.width = c.height = 1; return o;
}
// Textzeilen als ein Bild, nummeriert 1…n; links etwas mehr Rand für eine grosse Initiale
function klTextBild(img, zeilen) {
  const H = 64, W = PG_IMG_W, parts = [];
  zeilen.forEach((z, k) => {
    const L = z.st.L, x1 = z.st.x0 + z.st.w, s = kltStreifen(img, L, z.st.i, z.ini ? z.ini.x1 + 2 : z.st.x0 - 6 * z.u, x1, z.st.t0 + z.basis - 2.3 * z.xh, Math.round(3.3 * z.xh));
    let c = pgScaled(pgGrayCanvas({ w: s.w, h: s.h, a: s.a }, 0, 0, s.w, s.h), s.w * H / s.h, H);
    // Zier-Initiale auf Buchstabenhöhe verkleinert davorsetzen
    if (z.ini) { const g = z.ini, w = g.x1 - g.x0 + 1, h = g.y1 - g.y0 + 1, k = 1.6 * z.xh * H / s.h, i = pgScaled(pgGrayCanvas({ w: img.w, h: img.h, a: img.a }, g.x0, g.y0, g.x1 + 1, g.y1 + 1), w * k / h, k), n = document.createElement('canvas'); n.width = Math.ceil(i.width + 5 + c.width); n.height = H; const q = n.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, n.width, H); q.drawImage(i, 2, 2.3 * z.xh * H / s.h - k); q.drawImage(c, i.width + 5, 0); c = n; }
    (c.width > W - 70 ? pgSplitStrip(c, W - 70) : [c]).forEach((p, i) => parts.push([(k + 1) + (i ? '+' : ''), p]));
  });
  const cv = document.createElement('canvas'); cv.width = W; cv.height = parts.reduce((s, q) => s + q[1].height + 10, 10); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, cv.height); x.font = '14px sans-serif'; x.textBaseline = 'middle';
  let y = 10; parts.forEach(([n, p]) => { x.fillStyle = '#000'; x.fillText(n, 8, y + p.height / 2); if (!/\+$/.test(n)) { x.strokeStyle = '#b4b4b4'; x.beginPath(); x.moveTo(0, y - 5); x.lineTo(W, y - 5); x.stroke(); } x.drawImage(p, 60, y); y += p.height + 10; });
  return cv.toDataURL('image/png').split(',')[1];
}
async function klTextKi(zugang, b64, n) {
  const schema = { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { row: { type: 'integer' }, kind: { type: 'string', enum: ['lyrics', 'heading', 'other'] }, text: { type: 'string' } }, required: ['row', 'kind', 'text'], additionalProperties: false } } }, required: ['rows'], additionalProperties: false };
  const { ans, usage } = await pgKiAnfrage(zugang, b64, KL_TEXT_PROMPT + '\nN = ' + n, schema), out = Array.from({ length: n }, () => ({ kind: 'other', text: '' }));
  (Array.isArray(ans.rows) ? ans.rows : []).forEach(r => { const k = klInt(r && r.row, 1, n, 0); if (k) out[k - 1] = { kind: ['lyrics', 'heading'].indexOf(r.kind) >= 0 ? r.kind : 'other', text: klTxt(r.text, 600).replace(/[[\]_]/g, ' ').replace(/\s+/g, ' ').trim() }; });
  return { rows: out, usage };
}

// ── Angaben über den Systemen ──
// Notenköpfe eines Systems als Spalten: [x, …]
function klSpalten(L) { const X = []; L.koepfe.map(k => k[0]).sort((a, b) => a - b).forEach(x => { const l = X[X.length - 1]; if (l && x - l.s < 0.9 * L.einheit) { l.x = (l.x * l.n + x) / (l.n + 1); l.n++; } else X.push({ s: x, x, n: 1 }); }); return X.map(q => q.x); }
// Bild für die KI: { b64, reihen: [{ sys, spalten }] } oder null. zeilen/rows: schon gelesener Liedtext wird ausgeblendet
function klAngabenBild(img, lage, zeilen, rows) {
  const W = PG_IMG_W, a = img.a.slice(), bild = { w: img.w, h: img.h, a }, reihen = [], teile = [];
  zeilen.forEach((z, i) => { if (!rows[i] || rows[i].kind !== 'lyrics') return; const st = z.st; for (let x = Math.max(0, Math.round(st.x0)); x < Math.min(img.w, st.x0 + st.w); x++) { const y = Math.round(kltLinie(st.L, x, st.i) + st.t0 + z.basis); for (let q = y - Math.round(1.75 * z.xh); q <= y + 0.65 * z.xh; q++) if (q >= 0 && q < img.h) a[q * img.w + x] = 255; } });
  lage.map((L, i) => ({ L, i, y: kltMed(L.linien.map(q => q[1])) })).sort((p, q) => p.y - q.y).forEach(({ L, i, y }) => {
    const sp = klSpalten(L), u = L.einheit, x0 = L.linien[0][0], x1 = L.linien[L.linien.length - 1][0]; if (!sp.length) return;
    let h = 7.5 * u; lage.forEach((M, k) => { if (k === i || kltMed(M.linien.map(q => q[1])) > y) return; for (let x = Math.max(x0, M.linien[0][0]); x <= Math.min(x1, M.linien[M.linien.length - 1][0]); x += 25) h = Math.min(h, kltLinie(L, x, 1) - kltLinie(M, x, 2) - 0.4 * u); });
    h = Math.max(2 * u, h); const s = kltStreifen(bild, L, 1, x0 - 2 * u, x1 + 1.5 * u, -h, Math.round(h + 1.3 * u)), f = (W - 60) / s.w;
    teile.push({ c: pgScaled(pgGrayCanvas({ w: s.w, h: s.h, a: s.a }, 0, 0, s.w, s.h), W - 60, Math.max(8, Math.round(s.h * f))), x: sp.map(x => 56 + (x - s.x0) * f) }); reihen.push({ sys: i, spalten: sp });
  });
  if (!teile.length) return null;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = teile.reduce((n, t) => n + t.c.height + 34, 6); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, cv.height); let y = 6;
  teile.forEach((t, k) => {
    x.drawImage(t.c, 56, y); x.fillStyle = '#000'; x.font = 'bold 22px sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(String(k + 1), 8, y + t.c.height / 2); y += t.c.height;
    x.font = '13px sans-serif'; x.fillStyle = x.strokeStyle = '#1546c0'; x.textAlign = 'center'; t.x.forEach((q, i) => { x.beginPath(); x.moveTo(q, y); x.lineTo(q, y + 5); x.stroke(); x.fillText(String(i + 1), q, y + 13 + (i % 2 && t.x[i] - t.x[i - 1] < 17 ? 9 : 0)); });
    y += 26; x.strokeStyle = '#b4b4b4'; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); y += 8;
  });
  return { b64: cv.toDataURL('image/png').split(',')[1], reihen };
}
// Kopf (erste Seite) bzw. Fuss (letzte Seite) als verkleinertes Bild oder null
function klKopfStreifen(img, lage, fuss) {
  if (!lage.length) return null; const u = kltMed(lage.map(L => L.einheit)), y = fuss ? Math.max(...lage.map(L => Math.max(...L.linien.map(q => q[2])))) : Math.min(...lage.map(L => Math.min(...L.linien.map(q => q[1])))), a = Math.max(0, Math.round(fuss ? y + u : y - 26 * u)), b = Math.min(img.h, Math.round(fuss ? y + 26 * u : y + u));
  if (b - a < 3 * u) return null; const w = 1000; return pgScaled(pgGrayCanvas({ w: img.w, h: img.h, a: img.a }, 0, a, img.w, b), w, Math.max(8, Math.round((b - a) * w / img.w)));
}
async function klKopfKi(zugang, kopf, fuss) {
  const T = [['H', kopf], ['F', fuss]].filter(q => q[1]); if (!T.length) return null; const cv = document.createElement('canvas'); cv.width = 1040; cv.height = T.reduce((n, q) => n + q[1].height + 12, 0); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#000'; x.font = 'bold 24px sans-serif'; let y = 6;
  T.forEach(([n, c]) => { x.fillText(n, 8, y + 26); x.drawImage(c, 36, y); y += c.height + 12; });
  const S = { type: 'string' }, schema = { type: 'object', properties: { title: S, subtitle: S, composer: S, author: S }, required: ['title', 'subtitle', 'composer', 'author'], additionalProperties: false };
  const { ans, usage } = await pgKiAnfrage(zugang, cv.toDataURL('image/png').split(',')[1], KL_KOPF_PROMPT, schema), t = k => klTxt(ans && ans[k], 200).replace(/\s+/g, ' ').trim(); return { kopf: { title: t('title'), sub: t('subtitle'), comp: t('composer'), le: t('author').replace(/^\((.*)\)$/, '$1') }, usage };
}
// Setzt nur leere Felder. Der Titel vom Dateinamen weicht dem gedruckten, wenn beide kein Wort gemeinsam haben («Scan 12»). Gibt die Zahl der gesetzten Felder zurück
function klKopfEinsetzen(sc, k) {
  if (!k) return 0; let n = 0; const W = t => String(t).toLowerCase().split(/[^a-zäöüßà-ž]+/).filter(w => w.length > 3), auto = sc.title && sc.title === kl._dateiTitel && !W(sc.title).some(w => W(k.title).indexOf(w) >= 0);
  if (k.title && (!sc.title || auto)) { sc.title = k.title; n++; } ['sub', 'le', 'comp'].forEach(f => { if (k[f] && !sc[f]) { sc[f] = k[f]; n++; } }); return n;
}
async function klAngabenKi(zugang, b) {
  const schema = { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { row: { type: 'integer' }, col: { type: 'integer' }, kind: { type: 'string', enum: ['chord', 'dynamic', 'text'] }, text: { type: 'string' } }, required: ['row', 'col', 'kind', 'text'], additionalProperties: false } } }, required: ['items'], additionalProperties: false };
  const { ans, usage } = await pgKiAnfrage(zugang, b.b64, KL_ANG_PROMPT, schema); return { ang: klAngabenLesen(b.reihen, ans && ans.items), usage };
}
// KI-Antwort prüfen → [{ sys, x, art: 'ak' | 'dy' | 'an', t }]
function klAngabenLesen(reihen, items) {
  const out = []; (Array.isArray(items) ? items : []).slice(0, 400).forEach(q => {
    const r = reihen[klInt(q && q.row, 1, reihen.length, 0) - 1], x = r && r.spalten[klInt(q.col, 1, r.spalten.length, 0) - 1]; if (x == null) return; const t = klTxt(q.text, 60).trim(); if (!t) return;
    if (q.kind === 'chord') { const c = klChordTxt(t); if (c) out.push({ sys: r.sys, x, art: 'ak', t: c }); } else if (q.kind === 'dynamic') { const d = t.toLowerCase().replace(/[^a-z]/g, ''); if (KL_DYN.indexOf(d) >= 0) out.push({ sys: r.sys, x, art: 'dy', t: d }); } else out.push({ sys: r.sys, x, art: 'an', t });
  }); return out;
}
// Angaben an die Noten setzen. Gibt die Zahl der gesetzten zurück
function klAngabenEinsetzen(sc, seiten) {
  let n = 0; const alle = sc.voices.map((_, v) => [].concat(...sc.parts.map(p => klSeq(p, v))).filter(x => x.e.p && x.e.xp));
  seiten.forEach((s, pg) => {
    if (!s.ang) return; const hier = {}; alle.forEach(l => l.forEach(x => { if (x.e.xp[0] !== pg) return; delete x.e.ak; if (s.ang.some(a => a.art === 'dy')) delete x.e.dy; }));
    const orte = sys => hier[sys] || (hier[sys] = [].concat(...alle.map((l, v) => { const q = l.filter(x => x.e.xp[0] === pg && x.e.xp[1] === sys), L = s.lage[sys]; return kltAusrichten(q.map(x => ({ x: x.e.xp[2], lang: x.e.d <= 1, e: x.e, v })), L.koepfe, L.einheit); })));
    s.ang.forEach(a => {
      const u = s.lage[a.sys].einheit, z = orte(a.sys).map(q => ({ q, d: Math.abs(q.x - a.x) / u + 0.2 * q.v })).sort((p, q) => p.d - q.d)[0]; if (!z || z.d > 4) return; const e = z.q.e;
      if (a.art === 'an') { if (!e.an) e.an = a.t; else if (e.an.indexOf(a.t) < 0) e.an = (e.an + ' ' + a.t).slice(0, 80); else return; delete e.anu; } else { if (e[a.art]) return; e[a.art] = a.t; } n++;
    });
  });
  return n;
}

// Geschweifte Klammer im gelesenen Text: kein Wortteil, sondern Merkmal des folgenden (t.ga)
function klGemTeile(teile) { for (let i = teile.length - 1; i >= 0; i--) { const m = /^([}{]?)([^}{]*)([}{]?)$/.exec(teile[i].t); if (!m || !(m[1] || m[3])) continue; if (m[1] === '}' && m[2]) teile[i].ga = 1; if (m[3] === '}' && teile[i + 1]) teile[i + 1].ga = 1; if (m[1] === '}' && !m[2] && teile[i + 1]) teile[i + 1].ga = 1; if (m[2]) teile[i].t = m[2]; else teile.splice(i, 1); } return teile; }
// Gemeinsamer Schluss aller Strophen (gedruckt: geschweifte Klammer, dann eine Zeile auf mittlerer Höhe). Erkannt an der gelesenen Klammer oder daran, dass der Rest
// des Abschnitts nur noch in einer Zeile steht und im System der Klammer nicht in der obersten
function klGemFinden(sc, S, klammern) {
  sc.parts.forEach(p => sc.voices.forEach((_, v) => {
    const l = klSung(p, v), z = x => (x.e.ly || []).filter(Boolean).length; let j = l.length - 1; while (j >= 0 && z(l[j]) < 2) j--; if (j < 0) return;
    const a = l.slice(j + 1).find(x => z(x)), k = klammern.find(q => q.v === v && l.some(x => x.e === q.e)), start = k ? k.e : a && a.e.xp && l[j].e.xp && a.e.xp[0] === l[j].e.xp[0] && a.e.xp[1] === l[j].e.xp[1] && !a.e.ly[0] ? a.e : null;
    if (start && l.findIndex(x => x.e === start) > j) klGemSet(p, v, start, true);
  }));
}

// Verteilt die gelesenen Zeilen aller Seiten auf die Noten. seiten: [{ zeilen (085), rows (KI), lage }]. Gibt { silben, ohne, unsicher }
function klTextEinsetzen(sc, seiten) {
  // Noten je Stimme der Reihe nach, mit ihrer Stelle im Blatt
  const S = sc.voices.map((_, v) => [].concat(...sc.parts.map(p => klSung(p, v)))), hat = (v, pg, sys) => S[v].some(x => x.e.xp && x.e.xp[0] === pg && x.e.xp[1] === sys);
  const L = []; seiten.forEach((s, pg) => { const nr = {}; s.zeilen.forEach((z, i) => { const r = s.rows[i]; if (!r || r.kind !== 'lyrics' || !kltTeile(r.text).length) return; const key = z.sys + z.seite, vs = sc.voices.map((_, v) => v).filter(v => hat(v, pg, z.sys)); if (!vs.length) return; L.push({ pg, z, text: r.text, k: nr[key] = nr[key] == null ? 0 : nr[key] + 1, vs, oben: sc.voices[vs[0]].st === 0 }); }); });
  // Text über und unter dem oberen System: Oberstimme und Unterstimme singen Verschiedenes – sofern das für das ganze Stück gilt
  const sysU = new Set(L.filter(q => q.z.seite === 'u' && q.oben).map(q => q.pg + '|' + q.z.sys)), beide = new Set(L.filter(q => q.z.seite === 'o').map(q => q.pg + '|' + q.z.sys).filter(x => sysU.has(x)));
  const eigen = beide.size > 0 && beide.size >= sysU.size * 0.4, nU = Math.max(0, ...L.filter(q => q.z.seite === 'u').map(q => q.k + 1));
  L.forEach(q => { q.v = q.vs[0]; q.at = ''; if (q.z.seite === 'o') { q.at = sc.voices[q.v].st && klTwo(sc) ? 'uo' : 'oo'; if (!eigen) q.k += nU; } else if (eigen && q.vs.length > 1 && beide.has(q.pg + '|' + q.z.sys)) q.v = q.vs[1]; });
  sc.parts.forEach(p => { delete p.tq; p.ms.forEach(m => m.v.forEach(v => v.forEach(e => { delete e.ly; delete e.ga; }))); }); delete sc.tx;
  const put = (e, k, t) => { const ly = Array.from({ length: Math.max(k + 1, (e.ly || []).length) }, (_, i) => (e.ly && e.ly[i]) || ''); ly[k] = t; e.ly = ly; };
  let silben = 0, unsicher = 0; const spuren = new Map(), nummer = {}, klammern = [];
  L.forEach(q => { q.teile = klGemTeile(kltTeile(q.text)); }); seiten.forEach((_, pg) => kltOrtenAlle(L.filter(q => q.pg === pg)));
  L.filter(q => q.k < 12).forEach(q => {
    const l = S[q.v], von = l.findIndex(x => x.e.xp && x.e.xp[0] === q.pg && x.e.xp[1] === q.z.sys), hier = l.filter(x => x.e.xp && x.e.xp[0] === q.pg && x.e.xp[1] === q.z.sys), vor = von > 0 ? l[von - 1].e : null, koepfe = seiten[q.pg].lage[q.z.sys].koepfe;
    const teile = q.teile, f = q.f; if (!isFinite(f) || teile.some(t => t.x0 == null)) { unsicher++; hier[0].e.q = 1; return; }
    // Drucke wiederholen die Strophennummer in jedem System – hier genügt sie am Anfang
    teile.forEach(t => { const m = /^(\d+\.)\s+(.+)$/.exec(t.t), nk = q.pg + '|' + q.v + '|' + q.k; if (!m) return; if (nummer[nk] === m[1]) t.t = m[2]; else nummer[nk] = m[1]; });
    const noten = kltAusrichten(hier.map(x => ({ x: x.e.xp[2], lang: x.e.d <= 1, cont: x.cont })), koepfe, q.z.u), r = kltVerteilen(teile, noten, q.z.u, !!vor, koepfe);
    if (r.vorlauf && vor) { const a = (vor.ly && vor.ly[q.k]) || ''; put(vor, q.k, a ? (/-$/.test(a) ? a.slice(0, -1) : a + ' ') + r.vorlauf : r.vorlauf); }
    { const g = teile.find(t => t.ga), i = g ? noten.findIndex((_, j) => r.ly[j] && kltTeile(r.ly[j]).some(z => z.t === g.t) && noten[j].x > g.x0 - 3 * q.z.u) : -1; if (i >= 0) klammern.push({ v: q.v, e: hier[i].e }); }
    r.ly.forEach((t, i) => { if (t) { put(hier[i].e, q.k, t.slice(0, 240)); silben++; } }); if (f > 0.9 || r.fehler > 0.75) { unsicher++; hier[0].e.q = 1; }
    const key = q.v + '.' + q.k, a = spuren.get(key) || { v: q.v, k: q.k, n: {} }; a.n[q.at] = (a.n[q.at] || 0) + 1; spuren.set(key, a);
  });
  klGemFinden(sc, S, klammern);
  spuren.forEach(a => { const at = Object.keys(a.n).sort((x, y) => a.n[y] - a.n[x])[0]; if (at && klTextAt(sc, a.v, a.k) !== at) klTextSet(sc, a.v, a.k, { at }); });
  if (eigen) sc.voices.forEach((o, v) => { if (o.st === 0 && v && [...spuren.values()].some(a => a.v === v)) klTextSet(sc, v, 0, { at: klTwo(sc) ? 'mm' : 'uu' }); });
  // Überschriften («Antiphon») als Hinweis über die erste Note des folgenden Systems
  seiten.forEach((s, pg) => s.zeilen.forEach((z, i) => { const r = s.rows[i]; if (!r || r.kind !== 'heading' || !r.text || (s.ang && s.ang.some(a => a.art === 'an' && klGleichTxt(a.t, r.text)))) return; const y = s.lage[z.sys].linien[0][1], nx = z.seite === 'o' ? z.sys : s.lage.map((q, j) => [q.linien[0][1], j]).filter(q => q[0] > y).sort((a, b) => a[0] - b[0]).map(q => q[1])[0]; const v = sc.voices.findIndex((_, w) => hat(w, pg, nx)); if (v < 0 || sc.voices[v].st) return; const e = S[v].find(x => x.e.xp && x.e.xp[0] === pg && x.e.xp[1] === nx).e; if (!e.an) e.an = r.text.slice(0, 80); }));
  let ohne = 0; sc.voices.forEach((_, v) => { if ([...spuren.values()].some(a => a.v === v)) ohne += S[v].filter(x => !x.cont && x.e.xp && !(x.e.ly || []).some(Boolean)).length; });
  return { silben, ohne, unsicher, zeilen: L.length };
}

const klGleichTxt = (a, b) => { const q = t => String(t).toLowerCase().replace(/[^a-zäöüß]/g, ''); return q(a) === q(b); };
// «Ohne Text weiter»: Eine laufende Anfrage lässt sich nicht zurückholen, ihr Ergebnis zählt aber nicht mehr
const klTextHalt = lauf => { if (lauf.stop) throw Object.assign(new Error('abgebrochen'), { stop: true }); };
// Liest Seite um Seite. lauf behält das Gelesene: Nach einem Fehler (Key ungültig, Netz weg) geht es mit derselben Seite weiter.
const klTextLauf = () => ({ sc: kl.sc, rec: null, seiten: [], usd: 0, angaben: true });
async function klTextLesen(zugang, melden, lauf) {
  if (!lauf.rec) { const id = kl.sc.blatt; lauf.rec = id && await klBlattHolen(id); if (!lauf.rec || !Array.isArray(lauf.rec.seiten)) { lauf.rec = null; throw new Error('Das gelesene Blatt liegt nicht mehr auf diesem Gerät. Bitte im Notenleser nochmals lesen und übernehmen.'); } }
  const alle = lauf.rec.seiten;
  while (lauf.seiten.length < alle.length) {
    const i = lauf.seiten.length, s = alle[i]; klTextHalt(lauf); melden('Seite ' + (i + 1) + ' von ' + alle.length + ' …');
    const img = await klBlattGrau(s.bild), zeilen = kltSeite(img, s.lage); let rows = [];
    if (zeilen.length) { const r = await klTextKi(zugang, klTextBild(img, zeilen), zeilen.length); rows = r.rows; lauf.usd += r.usage.usd; klTextHalt(lauf); }
    let ang = null; if (lauf.angaben) { const b = klAngabenBild(img, s.lage, zeilen, rows); if (b) { melden('Seite ' + (i + 1) + ' von ' + alle.length + ', Akkorde und Angaben …'); const r = await klAngabenKi(zugang, b); ang = r.ang; lauf.usd += r.usage.usd; klTextHalt(lauf); } }
    if (!i) lauf.kopfB = klKopfStreifen(img, s.lage, false); if (i === alle.length - 1) lauf.fussB = klKopfStreifen(img, s.lage, true);
    lauf.seiten.push({ zeilen, rows, lage: s.lage, ang });
  }
  // Titel und Namen sind Beigabe: Scheitert dieser Aufruf, bleibt der Text trotzdem
  if (!lauf.kopf && (lauf.kopfB || lauf.fussB) && !(lauf.sc.title && lauf.sc.sub && lauf.sc.le && lauf.sc.comp)) { melden('Titel und Namen …'); try { const r = await klKopfKi(zugang, lauf.kopfB, lauf.fussB); if (r) { lauf.kopf = r.kopf; lauf.usd += r.usage.usd; } } catch (e) { console.warn('Kopf', e); } }
  klTextHalt(lauf); return klTextFertig(lauf);
}
// Setzt das Gelesene ein, auch wenn noch Seiten fehlen
function klTextFertig(lauf) {
  if (kl.sc !== lauf.sc) throw new Error('Inzwischen ist ein anderes Stück geöffnet oder das Stück wurde geändert – Text nicht eingesetzt.');
  const alle = lauf.rec.seiten, seiten = alle.map((s, i) => lauf.seiten[i] || { zeilen: [], rows: [], lage: s.lage });
  klPush(); const n = klAngabenEinsetzen(kl.sc, seiten), r = Object.assign(klTextEinsetzen(kl.sc, seiten), { angaben: n, kopf: klKopfEinsetzen(kl.sc, lauf.kopf) }); klTextLog(lauf, r); if (!r.silben && !n) { kl.sc = JSON.parse(kl.hist.pop()); throw new Error('Unter den Noten wurde kein Liedtext gefunden.'); }
  kl.sel = null; klPopClose(); klChanged(); klToolbar(); return Object.assign(r, { usd: lauf.usd, fehlt: alle.length - lauf.seiten.length });
}
function klTextLog(lauf, r, fehler) { klLog('liedtext', { blatt: lauf.sc.blatt, kopf: lauf.kopf, usd: lauf.usd, ergebnis: r, fehler: fehler && fehler.message, status: fehler && fehler.status, seiten: lauf.seiten.map(s => s.zeilen.map((z, i) => [z.sys + z.seite + z.nr, (s.rows[i] || {}).kind, (s.rows[i] || {}).text])), angaben: lauf.seiten.map(s => s.ang && s.ang.map(a => [a.sys, Math.round(a.x), a.art, a.t])) }); }
// Dialog: Hinweis zu Daten und Kosten, Zugang (eigener Key oder Anmeldung), dann lesen
// opt (gleich nach dem Übernehmen, Entscheid Matthias 28.12.2026): { noten: Meldung zu den Noten, sonst: ohne Text weiter } – beginnt von selbst,
// sobald ein Zugang da ist. Ein Google-Fenster öffnet sich dabei nie: Ohne gültigen Zugang bleibt es beim bisherigen Weg (sonst).
const KL_TEXT_GLEICH = 'notatorKlTextGleich';
const klTextGleich = () => { try { return localStorage.getItem(KL_TEXT_GLEICH) !== '0'; } catch (e) { return true; } };
function klTextLesenDialog(opt) {
  opt = opt && opt.sonst ? opt : null;
  const da = kl.sc.parts.some((p, i) => kl.sc.voices.some((_, v) => klSeq(p, v).some(x => x.e.ly))), lauf = klTextLauf();
  showModal(opt ? 'Noten übernommen – Text wird gelesen' : '📝 Text und Angaben vom Blatt lesen', opt ? opt.noten + '\n\nLiedtext, Akkorde und Angaben liest jetzt die KI (Anthropic); dafür verlassen nur Ausschnitte des Blatts das Gerät.' : 'Notator schneidet die Textzeilen und den Raum über den Notensystemen aus dem gelesenen Blatt und lässt sie von der KI (Anthropic) abschreiben. Nur diese Ausschnitte verlassen das Gerät. Kosten: geschätzt 2–4 Rappen je Seite.' + (da ? '\n\nDer vorhandene Text dieses Stücks wird ersetzt (↩ macht es rückgängig).' : ''), []);
  const body = document.getElementById('modal-body'), bEl = document.getElementById('modal-btns'), box = document.createElement('div'); box.className = 'kl-dlg'; box.style.marginTop = '10px'; body.appendChild(box);
  const info = document.createElement('div'); info.className = 'wide kl-info'; info.style.fontSize = '12px'; info.setAttribute('role', 'status'); box.appendChild(info);
  const key = klInput('', 'password'); key.placeholder = 'sk-ant-…'; key.autocomplete = 'new-password'; key.name = 'anthropic-key'; const kf = klField('Anthropic API-Key', key, 1); box.appendChild(kf);
  const mf = document.createElement('label'), merken = document.createElement('input'); merken.type = 'checkbox'; merken.checked = !!ntApiKeySaved(); mf.className = 'wide'; mf.style.cssText = 'display:flex;flex-direction:row;gap:6px;align-items:center;font-size:12px'; mf.append(merken, 'Key in diesem Browser merken'); box.appendChild(mf);
  const af = document.createElement('label'), angaben = document.createElement('input'); angaben.type = 'checkbox'; angaben.checked = true; angaben.id = 'kl-ang'; af.className = 'wide'; af.style.cssText = mf.style.cssText; af.append(angaben, 'Auch Akkorde, Lautstärke und Vortragsangaben (rit., a tempo …)'); box.appendChild(af);
  const gf = document.createElement('label'), gleich = document.createElement('input'); gleich.type = 'checkbox'; gleich.checked = klTextGleich(); gleich.id = 'kl-gleich'; gf.className = 'wide'; gf.style.cssText = mf.style.cssText; gf.append(gleich, 'Künftig gleich nach dem Übernehmen der Noten lesen (2–4 Rappen je Seite)'); box.appendChild(gf);
  gleich.onchange = () => { try { if (gleich.checked) localStorage.removeItem(KL_TEXT_GLEICH); else localStorage.setItem(KL_TEXT_GLEICH, '0'); } catch (e) {} };
  const fremd = () => !box.isConnected && document.getElementById('modal-bg').classList.contains('open');   // inzwischen ist ein anderer Dialog offen
  let laeuft = false, eingabe = false;                       // eingabe: Key-Feld zeigen, auch wenn schon ein Zugang da ist
  const knopf = (t, fn, css) => { const b = document.createElement('button'); b.className = 'b'; b.textContent = t; if (css) b.style.cssText = css; b.onclick = fn; bEl.appendChild(b); return b; };
  const zugang = () => eingabe && key.value.trim() ? key.value.trim() : ntKiAccess(), tief = '#3d6b35';
  const los = knopf('Lesen', async () => {
    if (laeuft) return; const neu = eingabe ? key.value.trim() : '';
    if (neu && !ntKeyOk(neu)) { info.textContent = 'Das sieht nicht wie ein API-Key aus: Er beginnt mit «sk-ant-» und enthält keine Leerzeichen.'; key.focus(); return; }
    if (!neu && !zugang()) { if (!ntKi.da) { zeigen('Bitte zuerst einen API-Key eingeben.', true); return; } info.textContent = 'Anmeldung läuft …'; try { await ntKiLogin(); } catch (e) { info.textContent = 'Anmeldung nicht möglich: ' + e.message; return; } zeigen(); if (!zugang() || (ntKi.stand && !ntKi.stand.frei)) return; }
    const z = zugang(), eigen = typeof z === 'string'; laeuft = true; lauf.angaben = angaben.checked; los.disabled = true; [kf, mf, af, aendern, teil, los].forEach(x => { x.style.display = 'none'; });
    try {
      const r = await klTextLesen(z, t => { info.textContent = 'Liest ' + t; klGst('Liedtext: ' + t); if (neu && lauf.seiten.length) ntKiSetKey(neu, merken.checked); }, lauf);
      if (neu) ntKiSetKey(neu, merken.checked); if (fremd()) klGst('Liedtext eingesetzt: ' + r.silben + ' Silben.'); else klTextMeldung(r, opt);
    } catch (e) {
      laeuft = false; if (e.stop) return; los.disabled = false; los.style.display = ''; klTextLog(lauf, null, e); const n = lauf.seiten.length, m = e.name === 'AbortError' ? 'Keine Antwort vom KI-Dienst.' : e instanceof TypeError ? 'Keine Verbindung zum KI-Dienst.' : e.message; klGst('Text nicht gelesen: ' + m);
      zeigen(m + (n ? ' Die Seiten 1–' + n + ' sind gelesen und bleiben erhalten; «Weiter» liest ab Seite ' + (n + 1) + '.' : ''), !!e.zugang && eigen); if (n) { los.textContent = 'Weiter'; teil.style.display = ''; }
    }
  }, 'background:' + tief + ';color:#fff;border-color:' + tief);
  const teil = knopf('Nur das Gelesene einsetzen', () => { try { klTextMeldung(klTextFertig(lauf), opt); } catch (e) { info.textContent = e.message; } }), aendern = knopf('API-Key ändern', () => zeigen('Neuen API-Key eingeben (console.anthropic.com → API Keys).', true)); teil.style.display = 'none';
  knopf(opt ? 'Ohne Text weiter' : 'Schliessen', () => { if (opt) { lauf.stop = true; opt.sonst(); } else closeModal(); });
  key.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); los.click(); } };
  const zeigen = (text, feld) => {
    const s = ntKi.stand, k = ntKiOwnKey(), own = !!k; eingabe = !!feld || (!own && !ntKi.da); kf.style.display = mf.style.display = eingabe ? '' : 'none'; aendern.style.display = eingabe ? 'none' : ''; aendern.textContent = own ? 'API-Key ändern' : 'Eigener API-Key';
    los.textContent = !own && !eingabe && ntKi.da && !(s && s.frei) ? '🔑 Mit Google anmelden und lesen' : 'Lesen';
    info.textContent = text || (own ? 'Dein eigener API-Key wird verwendet (endet auf «' + k.slice(-4) + '»).' : ntKi.da ? (!s ? 'In der Testphase kostenlos: einmal mit Google anmelden.' : !s.frei ? 'Das Konto ' + s.konto + ' ist noch nicht für die Testphase freigeschaltet.' : 'Kostenlos in der Testphase, noch verfügbar: ' + ntKiChf(s.rest)) : 'Dafür braucht es einen Anthropic API-Key (console.anthropic.com → API Keys).');
    if (feld) { key.value = ''; key.focus(); }
  };
  if (opt) {
    if (ntKiOwnKey()) { zeigen(); los.click(); return; }
    zeigen(); info.textContent = 'Zugang wird geprüft …'; los.disabled = true;
    ntKiCheck().then(() => { los.disabled = false; if (lauf.stop || !box.isConnected) return; if (ntKiAccess() && ntKi.stand && ntKi.stand.frei) los.click(); else opt.sonst(); }); return;
  }
  zeigen(); if (!ntKiOwnKey()) { info.textContent = 'Zugang wird geprüft …'; ntKiCheck().then(() => { if (!laeuft && info.isConnected && !key.value) zeigen(); }); GD.loadGis().catch(() => {}); }
}
function klTextMeldung(r, opt) {
  showModal(opt ? 'Noten und Text übernommen' : 'Text eingesetzt', (opt ? opt.noten + '\n\n' : '') + r.silben + ' Silben aus ' + r.zeilen + ' Zeilen verteilt' + (r.angaben ? ', ' + r.angaben + ' Akkorde und Angaben gesetzt' : '') + (r.kopf ? ', Titel und Namen ergänzt' : '') + (r.ohne ? ', ' + r.ohne + ' Noten sind ohne Silbe' : '') + '. Kosten: rund ' + Math.max(0.01, r.usd * 0.94).toFixed(2) + ' CHF.' + (r.fehlt ? '\n\n' + (r.fehlt === 1 ? 'Eine Seite ist' : r.fehlt + ' Seiten sind') + ' noch nicht gelesen.' : '') + (r.unsicher ? '\n\n' + (r.unsicher === 1 ? 'Eine Zeile passt' : r.unsicher + ' Zeilen passen') + ' nicht gut zu den Noten – die erste Note ist orange markiert (Knopf «⚠» oben).' : '') + (opt ? '\n\n' : '\n\nBitte mit dem Original vergleichen. ') + 'Fehlt im Notenbild eine Note, rutscht ihre Silbe zur Nachbarnote. Eine Silbe änderst du durch Anklicken.');
  klGst('Liedtext eingesetzt.');
}
