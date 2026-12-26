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
  '- A strip may begin with a large decorated initial; it belongs directly to the first word ("H" + "EUTE" -> "HEUTE").\n' +
  '- Every numbered strip is its own line; never move text from one strip to another. A long strip is cut into two rows, the second marked "N+": ' +
  'join both into one entry for row N.\n' +
  'Return one entry for every row number from 1 to N.';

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

// Verteilt die gelesenen Zeilen aller Seiten auf die Noten. seiten: [{ zeilen (085), rows (KI), lage }]. Gibt { silben, ohne, unsicher }
function klTextEinsetzen(sc, seiten) {
  // Noten je Stimme der Reihe nach, mit ihrer Stelle im Blatt
  const S = sc.voices.map((_, v) => [].concat(...sc.parts.map(p => klSung(p, v)))), hat = (v, pg, sys) => S[v].some(x => x.e.xp && x.e.xp[0] === pg && x.e.xp[1] === sys);
  const L = []; seiten.forEach((s, pg) => { const nr = {}; s.zeilen.forEach((z, i) => { const r = s.rows[i]; if (!r || r.kind !== 'lyrics' || !kltTeile(r.text).length) return; const key = z.sys + z.seite, vs = sc.voices.map((_, v) => v).filter(v => hat(v, pg, z.sys)); if (!vs.length) return; L.push({ pg, z, text: r.text, k: nr[key] = nr[key] == null ? 0 : nr[key] + 1, vs, oben: sc.voices[vs[0]].st === 0 }); }); });
  // Text über und unter dem oberen System: Oberstimme und Unterstimme singen Verschiedenes – sofern das für das ganze Stück gilt
  const sysU = new Set(L.filter(q => q.z.seite === 'u' && q.oben).map(q => q.pg + '|' + q.z.sys)), beide = new Set(L.filter(q => q.z.seite === 'o').map(q => q.pg + '|' + q.z.sys).filter(x => sysU.has(x)));
  const eigen = beide.size > 0 && beide.size >= sysU.size * 0.4, nU = Math.max(0, ...L.filter(q => q.z.seite === 'u').map(q => q.k + 1));
  L.forEach(q => { q.v = q.vs[0]; q.at = ''; if (q.z.seite === 'o') { q.at = sc.voices[q.v].st ? 'uo' : 'oo'; if (!eigen) q.k += nU; } else if (eigen && q.vs.length > 1 && beide.has(q.pg + '|' + q.z.sys)) q.v = q.vs[1]; });
  sc.parts.forEach(p => { delete p.tq; p.ms.forEach(m => m.v.forEach(v => v.forEach(e => { delete e.ly; }))); }); delete sc.tx;
  const put = (e, k, t) => { const ly = Array.from({ length: Math.max(k + 1, (e.ly || []).length) }, (_, i) => (e.ly && e.ly[i]) || ''); ly[k] = t; e.ly = ly; };
  let silben = 0, unsicher = 0; const spuren = new Map(), nummer = {};
  L.filter(q => q.k < 12).forEach(q => {
    const l = S[q.v], von = l.findIndex(x => x.e.xp && x.e.xp[0] === q.pg && x.e.xp[1] === q.z.sys), hier = l.filter(x => x.e.xp && x.e.xp[0] === q.pg && x.e.xp[1] === q.z.sys), vor = von > 0 ? l[von - 1].e : null, koepfe = seiten[q.pg].lage[q.z.sys].koepfe;
    const teile = kltTeile(q.text), f = kltOrten(q.z, teile); if (!isFinite(f) || teile.some(t => t.x0 == null)) { unsicher++; hier[0].e.q = 1; return; }
    // Drucke wiederholen die Strophennummer in jedem System – hier genügt sie am Anfang
    teile.forEach(t => { const m = /^(\d+\.)\s+(.+)$/.exec(t.t), nk = q.pg + '|' + q.v + '|' + q.k; if (!m) return; if (nummer[nk] === m[1]) t.t = m[2]; else nummer[nk] = m[1]; });
    const noten = kltAusrichten(hier.map(x => ({ x: x.e.xp[2], lang: x.e.d <= 1, cont: x.cont })), koepfe, q.z.u), r = kltVerteilen(teile, noten, q.z.u, !!vor, koepfe);
    if (r.vorlauf && vor) { const a = (vor.ly && vor.ly[q.k]) || ''; put(vor, q.k, a ? (/-$/.test(a) ? a.slice(0, -1) : a + ' ') + r.vorlauf : r.vorlauf); }
    r.ly.forEach((t, i) => { if (t) { put(hier[i].e, q.k, t.slice(0, 240)); silben++; } }); if (f > 0.9 || r.fehler > 0.75) { unsicher++; hier[0].e.q = 1; }
    const key = q.v + '.' + q.k, a = spuren.get(key) || { v: q.v, k: q.k, n: {} }; a.n[q.at] = (a.n[q.at] || 0) + 1; spuren.set(key, a);
  });
  spuren.forEach(a => { const at = Object.keys(a.n).sort((x, y) => a.n[y] - a.n[x])[0]; if (at && klTextAt(sc, a.v, a.k) !== at) klTextSet(sc, a.v, a.k, { at }); });
  if (eigen) sc.voices.forEach((o, v) => { if (o.st === 0 && v && [...spuren.values()].some(a => a.v === v)) klTextSet(sc, v, 0, { at: klTwo(sc) ? 'mm' : 'uu' }); });
  // Überschriften («Antiphon») als Hinweis über die erste Note des folgenden Systems
  seiten.forEach((s, pg) => s.zeilen.forEach((z, i) => { const r = s.rows[i]; if (!r || r.kind !== 'heading' || !r.text) return; const y = s.lage[z.sys].linien[0][1], nx = z.seite === 'o' ? z.sys : s.lage.map((q, j) => [q.linien[0][1], j]).filter(q => q[0] > y).sort((a, b) => a[0] - b[0]).map(q => q[1])[0]; const v = sc.voices.findIndex((_, w) => hat(w, pg, nx)); if (v < 0 || sc.voices[v].st) return; const e = S[v].find(x => x.e.xp && x.e.xp[0] === pg && x.e.xp[1] === nx).e; if (!e.an) e.an = r.text.slice(0, 80); }));
  let ohne = 0; sc.voices.forEach((_, v) => { if ([...spuren.values()].some(a => a.v === v)) ohne += S[v].filter(x => !x.cont && x.e.xp && !(x.e.ly || []).some(Boolean)).length; });
  return { silben, ohne, unsicher, zeilen: L.length };
}

// Liest Seite um Seite. lauf behält das Gelesene: Nach einem Fehler (Key ungültig, Netz weg) geht es mit derselben Seite weiter.
const klTextLauf = () => ({ sc: kl.sc, rec: null, seiten: [], usd: 0 });
async function klTextLesen(zugang, melden, lauf) {
  if (!lauf.rec) { const id = kl.sc.blatt; lauf.rec = id && await klBlattHolen(id); if (!lauf.rec || !Array.isArray(lauf.rec.seiten)) { lauf.rec = null; throw new Error('Das gelesene Blatt liegt nicht mehr auf diesem Gerät. Bitte im Notenleser nochmals lesen und übernehmen.'); } }
  const alle = lauf.rec.seiten;
  while (lauf.seiten.length < alle.length) {
    const i = lauf.seiten.length, s = alle[i]; melden('Seite ' + (i + 1) + ' von ' + alle.length + ' …');
    const img = await klBlattGrau(s.bild), zeilen = kltSeite(img, s.lage); let rows = [];
    if (zeilen.length) { const r = await klTextKi(zugang, klTextBild(img, zeilen), zeilen.length); rows = r.rows; lauf.usd += r.usage.usd; }
    lauf.seiten.push({ zeilen, rows, lage: s.lage });
  }
  return klTextFertig(lauf);
}
// Setzt das Gelesene ein, auch wenn noch Seiten fehlen
function klTextFertig(lauf) {
  if (kl.sc !== lauf.sc) throw new Error('Inzwischen ist ein anderes Stück geöffnet oder das Stück wurde geändert – Text nicht eingesetzt.');
  const alle = lauf.rec.seiten, seiten = alle.map((s, i) => lauf.seiten[i] || { zeilen: [], rows: [], lage: s.lage });
  klPush(); const r = klTextEinsetzen(kl.sc, seiten); klTextLog(lauf, r); if (!r.silben) { kl.sc = JSON.parse(kl.hist.pop()); throw new Error('Unter den Noten wurde kein Liedtext gefunden.'); }
  kl.sel = null; klPopClose(); klChanged(); klToolbar(); return Object.assign(r, { usd: lauf.usd, fehlt: alle.length - lauf.seiten.length });
}
function klTextLog(lauf, r, fehler) { klLog('liedtext', { blatt: lauf.sc.blatt, usd: lauf.usd, ergebnis: r, fehler: fehler && fehler.message, status: fehler && fehler.status, seiten: lauf.seiten.map(s => s.zeilen.map((z, i) => [z.sys + z.seite + z.nr, (s.rows[i] || {}).kind, (s.rows[i] || {}).text])) }); }
// Dialog: Hinweis zu Daten und Kosten, Zugang (eigener Key oder Anmeldung), dann lesen
function klTextLesenDialog() {
  const da = kl.sc.parts.some((p, i) => kl.sc.voices.some((_, v) => klSeq(p, v).some(x => x.e.ly))), lauf = klTextLauf();
  showModal('📝 Liedtext vom Blatt lesen', 'Notator schneidet die Textzeilen aus dem gelesenen Blatt und lässt sie von der KI (Anthropic) abschreiben. Nur diese Zeilen verlassen das Gerät. Kosten: geschätzt 1–2 Rappen je Seite.' + (da ? '\n\nDer vorhandene Text dieses Stücks wird ersetzt (↩ macht es rückgängig).' : ''), []);
  const body = document.getElementById('modal-body'), bEl = document.getElementById('modal-btns'), box = document.createElement('div'); box.className = 'kl-dlg'; box.style.marginTop = '10px'; body.appendChild(box);
  const info = document.createElement('div'); info.className = 'wide kl-info'; info.style.fontSize = '12px'; info.setAttribute('role', 'status'); box.appendChild(info);
  const key = klInput('', 'password'); key.placeholder = 'sk-ant-…'; key.autocomplete = 'new-password'; key.name = 'anthropic-key'; const kf = klField('Anthropic API-Key', key, 1); box.appendChild(kf);
  const mf = document.createElement('label'), merken = document.createElement('input'); merken.type = 'checkbox'; merken.checked = !!ntApiKeySaved(); mf.className = 'wide'; mf.style.cssText = 'display:flex;flex-direction:row;gap:6px;align-items:center;font-size:12px'; mf.append(merken, 'Key in diesem Browser merken'); box.appendChild(mf);
  let laeuft = false, eingabe = false;                       // eingabe: Key-Feld zeigen, auch wenn schon ein Zugang da ist
  const knopf = (t, fn, css) => { const b = document.createElement('button'); b.className = 'b'; b.textContent = t; if (css) b.style.cssText = css; b.onclick = fn; bEl.appendChild(b); return b; };
  const zugang = () => eingabe && key.value.trim() ? key.value.trim() : ntKiAccess(), tief = '#3d6b35';
  const los = knopf('Lesen', async () => {
    if (laeuft) return; const neu = eingabe ? key.value.trim() : '';
    if (neu && !ntKeyOk(neu)) { info.textContent = 'Das sieht nicht wie ein API-Key aus: Er beginnt mit «sk-ant-» und enthält keine Leerzeichen.'; key.focus(); return; }
    if (!neu && !zugang()) { if (!ntKi.da) { zeigen('Bitte zuerst einen API-Key eingeben.', true); return; } info.textContent = 'Anmeldung läuft …'; try { await ntKiLogin(); } catch (e) { info.textContent = 'Anmeldung nicht möglich: ' + e.message; return; } zeigen(); if (!zugang() || (ntKi.stand && !ntKi.stand.frei)) return; }
    const z = zugang(), eigen = typeof z === 'string'; laeuft = true; los.disabled = true; [kf, mf, aendern, teil].forEach(x => { x.style.display = 'none'; });
    try {
      const r = await klTextLesen(z, t => { info.textContent = 'Liest ' + t; klGst('Liedtext: ' + t); if (neu && lauf.seiten.length) ntKiSetKey(neu, merken.checked); }, lauf);
      if (neu) ntKiSetKey(neu, merken.checked); klTextMeldung(r);
    } catch (e) {
      laeuft = false; los.disabled = false; klTextLog(lauf, null, e); const n = lauf.seiten.length, m = e.name === 'AbortError' ? 'Keine Antwort vom KI-Dienst.' : e instanceof TypeError ? 'Keine Verbindung zum KI-Dienst.' : e.message;
      zeigen(m + (n ? ' Die Seiten 1–' + n + ' sind gelesen und bleiben erhalten; «Weiter» liest ab Seite ' + (n + 1) + '.' : ''), !!e.zugang && eigen); if (n) { los.textContent = 'Weiter'; teil.style.display = ''; }
    }
  }, 'background:' + tief + ';color:#fff;border-color:' + tief);
  const teil = knopf('Nur das Gelesene einsetzen', () => { try { klTextMeldung(klTextFertig(lauf)); } catch (e) { info.textContent = e.message; } }), aendern = knopf('API-Key ändern', () => zeigen('Neuen API-Key eingeben (console.anthropic.com → API Keys).', true)); teil.style.display = 'none';
  knopf('Schliessen', () => closeModal());
  key.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); los.click(); } };
  const zeigen = (text, feld) => {
    const s = ntKi.stand, k = ntKiOwnKey(), own = !!k; eingabe = !!feld || (!own && !ntKi.da); kf.style.display = mf.style.display = eingabe ? '' : 'none'; aendern.style.display = eingabe ? 'none' : ''; aendern.textContent = own ? 'API-Key ändern' : 'Eigener API-Key';
    los.textContent = !own && !eingabe && ntKi.da && !(s && s.frei) ? '🔑 Mit Google anmelden und lesen' : 'Lesen';
    info.textContent = text || (own ? 'Dein eigener API-Key wird verwendet (endet auf «' + k.slice(-4) + '»).' : ntKi.da ? (!s ? 'In der Testphase kostenlos: einmal mit Google anmelden.' : !s.frei ? 'Das Konto ' + s.konto + ' ist noch nicht für die Testphase freigeschaltet.' : 'Kostenlos in der Testphase, noch verfügbar: ' + ntKiChf(s.rest)) : 'Dafür braucht es einen Anthropic API-Key (console.anthropic.com → API Keys).');
    if (feld) { key.value = ''; key.focus(); }
  };
  zeigen(); if (!ntKiOwnKey()) { info.textContent = 'Zugang wird geprüft …'; ntKiCheck().then(() => { if (!laeuft && info.isConnected && !key.value) zeigen(); }); GD.loadGis().catch(() => {}); }
}
function klTextMeldung(r) {
  showModal('Liedtext eingesetzt', r.silben + ' Silben aus ' + r.zeilen + ' Zeilen verteilt' + (r.ohne ? ', ' + r.ohne + ' Noten sind ohne Silbe' : '') + '. Kosten: rund ' + Math.max(0.01, r.usd * 0.94).toFixed(2) + ' CHF.' + (r.fehlt ? '\n\n' + (r.fehlt === 1 ? 'Eine Seite ist' : r.fehlt + ' Seiten sind') + ' noch nicht gelesen.' : '') + (r.unsicher ? '\n\n' + (r.unsicher === 1 ? 'Eine Zeile passt' : r.unsicher + ' Zeilen passen') + ' nicht gut zu den Noten – die erste Note ist orange markiert (Knopf «⚠» oben).' : '') + '\n\nBitte mit dem Original vergleichen. Fehlt im Notenbild eine Note, rutscht ihre Silbe zur Nachbarnote. Eine Silbe änderst du durch Anklicken.');
  klGst('Liedtext eingesetzt.');
}
