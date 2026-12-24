// Klassisch-Testseite (Etappe 0): Ablauf und Anzeige. Gelesen wird in worker.js.
'use strict';
const $ = id => document.getElementById(id);
const VEROVIO = 'https://cdn.jsdelivr.net/npm/verovio@6.5.0/dist/verovio-toolkit-wasm.js';
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const BREITE = 3400;
const FASSUNG = { unveraendert: 'Unverändert', geglaettet: 'Geglättet' };
const seiten = [];               // {id, name, holen, bild, stand, erg:{unveraendert, geglaettet}, urteil}
let laeuft = false, gewaehlt = null, zeigt = 'unveraendert', worker = null, warte = null, info = null, speicher = 0, tk = null;

// Mehrere Rechenkerne brauchen besondere Kopfzeilen; sw.js ergänzt sie. Danach einmal neu laden.
(async () => {
  if (self.crossOriginIsolated || !navigator.serviceWorker) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { scope: './' });
    if (sessionStorage.getItem('kt-kerne')) return;
    const neu = () => { if (laeuft || seiten.length) return; sessionStorage.setItem('kt-kerne', '1'); location.reload(); };
    const w = reg.installing || reg.waiting || reg.active;
    if (w.state === 'activated') neu(); else w.addEventListener('statechange', () => { if (w.state === 'activated') neu(); });
  } catch (e) { /* dann eben mit einem Kern */ }
})();

function skript(src) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('Programmteil nicht ladbar – Internetverbindung prüfen')); document.head.appendChild(s); });
}
function stand(text, anteil) { $('stand').hidden = !text; $('stand-text').textContent = text || ''; $('balken').hidden = anteil == null; $('balken').firstElementChild.style.width = (anteil || 0) * 100 + '%'; }
function fehler(t) { $('fehler').hidden = !t; $('fehler').textContent = t || ''; }
const handy = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
const kerne = () => Math.max(1, Math.min(handy ? 4 : 8, navigator.hardwareConcurrency || 4));

// ── Seiten sammeln ──
async function dateienAufnehmen(files) {
  fehler('');
  for (const f of files) {
    try {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        if (!window.pdfjsLib) { await skript(PDFJS + 'pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; }
        const doc = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise;
        for (let i = 1; i <= doc.numPages; i++) aufnehmen(f.name.replace(/\.pdf$/i, '') + (doc.numPages > 1 ? ' · S. ' + i : ''), () => pdfSeite(doc, i));
      } else aufnehmen(f.name, () => bildSeite(f));
    } catch (e) { fehler('«' + f.name + '» lässt sich nicht öffnen.'); }
  }
  abarbeiten();
}
function aufnehmen(name, holen) { seiten.push({ id: seiten.length + 1, name, holen, stand: 'wartet', erg: {}, urteil: '' }); listeZeigen(); }
function flaeche(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return [c, x]; }
async function pdfSeite(doc, n) {
  const p = await doc.getPage(n), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: BREITE / v0.width });
  const [c, x] = flaeche(BREITE, Math.min(6800, Math.round(v.height)));
  await p.render({ canvasContext: x, viewport: v }).promise; p.cleanup();
  return c;
}
async function bildSeite(f) {
  const b = await createImageBitmap(f), h = Math.min(6800, Math.round(b.height * BREITE / b.width)), [c, x] = flaeche(BREITE, h);
  x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, BREITE, Math.round(b.height * BREITE / b.width)); b.close();
  return c;
}
function vorschau(c) {
  const [k, x] = flaeche(1200, Math.round(c.height * 1200 / c.width)); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, k.width, k.height);
  return new Promise(ok => k.toBlob(b => ok(URL.createObjectURL(b)), 'image/jpeg', 0.85));
}

// Seite in der Grösse, in der gelesen wird (halbe Auflösung, grau) – Notator liest daraus später den Liedtext
function halbesBlatt(c) {
  const w = c.width >> 1, h = c.height >> 1, [k, x] = flaeche(w, h); x.imageSmoothingQuality = 'high'; x.filter = 'grayscale(1)'; x.drawImage(c, 0, 0, w * 2, h * 2, 0, 0, w, h);
  return new Promise(ok => k.toBlob(ok, 'image/png'));
}

// ── Lesen ──
function workerHolen() {
  if (worker) return worker;
  worker = new Worker('worker.js', { type: 'module' });
  worker.onerror = e => { const w = warte; warte = null; worker = null; if (w) w.no(new Error(e.message || 'Der Browser hat das Lesen abgebrochen, vermutlich zu wenig Arbeitsspeicher')); };
  worker.onmessage = ev => {
    const m = ev.data, s = seiten.find(x => x.id === m.id);
    if (m.art === 'laden') stand((m.neu ? 'Lade Lesemodelle: ' : 'Hole Lesemodelle aus dem Gerätespeicher: ') + Math.round(m.da / 1e6) + ' von ' + Math.round(m.gesamt / 1e6) + ' MB', m.da / m.gesamt);
    else if (m.art === 'bereit') info = m.info;
    else if (m.art === 'schritt') { s.stand = 'liest …'; stand(s.name + ' – ' + FASSUNG[m.fassung] + ': ' + m.text + ' (' + (seiten.indexOf(s) + 1) + '/' + seiten.length + ')'); }
    else if (m.art === 'ergebnis') { s.erg[m.fassung] = m; if (m.xml) auswerten(m); }
    else if (m.art === 'fertig') { const w = warte; warte = null; w.ok(); }
    else if (m.art === 'abbruch') { const w = warte; warte = null; worker.terminate(); worker = null; w.no(new Error(m.fehler)); }
  };
  return worker;
}
async function abarbeiten() {
  if (laeuft) return; laeuft = true; knoepfe();
  let wach = null; try { wach = await navigator.wakeLock.request('screen'); } catch (e) {}
  try {
    const liste = await (await fetch('modelle.json', { cache: 'no-cache' })).json();
    let s;
    while ((s = seiten.find(x => x.stand === 'wartet'))) {
      s.stand = 'liest …'; listeZeigen(); stand(s.name + ' wird vorbereitet');
      try {
        const c = await s.holen(); s.bild = await vorschau(c); s.holen = null;
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
        for (let i = 0; i < g.length; i++) g[i] = (d[4 * i] * 299 + d[4 * i + 1] * 587 + d[4 * i + 2] * 114 + 500) / 1000;
        const auftrag = { id: s.id, liste, ort: new URL('ort/', location.href).href, threads: kerne(), grau: g.buffer, w: c.width, h: c.height };
        s.blatt = await halbesBlatt(c); c.width = c.height = 1;
        await new Promise((ok, no) => { warte = { ok, no }; workerHolen().postMessage(auftrag, [g.buffer]); });
        s.stand = 'gelesen'; vergleichen(s);
      } catch (e) { s.stand = 'abgebrochen'; s.fehler = e.message; fehler('«' + s.name + '»: ' + e.message); }
      try { if (performance.measureUserAgentSpecificMemory) speicher = Math.max(speicher, await Promise.race([performance.measureUserAgentSpecificMemory().then(r => r.bytes), new Promise(r => setTimeout(r, 3000, 0))])); } catch (e) {}
      listeZeigen(); bericht();
      if (!gewaehlt && s.stand === 'gelesen') await waehlen(s);
    }
  } catch (e) { fehler(e.message); }
  stand(''); laeuft = false; knoepfe(); if (wach) wach.release().catch(() => {});
}
function knoepfe() { $('beispiel').disabled = laeuft; $('dateien').disabled = laeuft; $('wahl').classList.toggle('aus', laeuft); }

// ── Auswerten: beide Lesungen Note für Note vergleichen ──
const kind = (e, n) => { for (const c of e.children) if (c.tagName === n) return c; return null; };
const txt = (e, n) => { const c = e && kind(e, n); return c ? c.textContent : ''; };
// homr schreibt die Stimmen eines Takts ineinander verschränkt (Note, zurück, Note …). Verovio setzt das falsch –
// für die Anzeige je Stimme zusammenhängend ordnen, Lücken mit <forward> füllen.
function ordnen(doc) {
  const neu = (n, d) => { const e = doc.createElement(n), x = doc.createElement('duration'); x.textContent = d; e.append(x); return e; };
  doc.querySelectorAll('measure').forEach(t => {
    let z = 0, letzte = 0, ende = 0; const st = new Map();
    const reihe = k => { if (!st.has(k)) st.set(k, []); return st.get(k); };
    const extra = [];
    for (const e of [...t.children]) {
      const d = +txt(e, 'duration') || 0;
      if (e.tagName === 'backup') z -= d; else if (e.tagName === 'forward') z += d;
      else if (e.tagName === 'note') {
        const ak = !!kind(e, 'chord'); reihe((txt(e, 'staff') || '1') + '/' + (txt(e, 'voice') || '1')).push({ z: ak ? letzte : z, d: ak ? 0 : d, e });
        if (!ak) { letzte = z; z += d; }
      } else extra.push({ z, d: 0, e });
      ende = Math.max(ende, z); e.remove();
    }
    const ks = [...st.keys()].sort(); if (!ks.length) { extra.forEach(x => t.append(x.e)); return; }
    let c = 0;
    ks.forEach((k, i) => {
      let r = st.get(k); if (i === 0) r = extra.filter(x => x.z < ende || !ende).concat(r).sort((p, q) => p.z - q.z);
      else if (c > 0) { t.append(neu('backup', c)); c = 0; }
      r.forEach(x => { if (x.z > c) { t.append(neu('forward', x.z - c)); c = x.z; } t.append(x.e); c += x.d; });
    });
    if (ende > c) t.append(neu('forward', ende - c));
    extra.filter(x => x.z >= ende && ende).forEach(x => t.append(x.e));
  });
}
// Zusammengehörige Systeme übereinanderlegen (24.12.2026, «Heute ist uns der Heiland geboren»):
// 1. Wechselt die Besetzung auf der Seite (einstimmige Antiphon, mehrstimmiger Vers), liefert homr alle Systeme hintereinander in einer Stimme –
//    ein Violinschlüssel-System mit einem Bassschlüssel-System dicht darunter gehört dann zusammen.
// 2. Oben und unten können verschieden viele Taktstriche gelesen sein; es gelten nur jene, die in beiden Systemen an derselben Stelle stehen.
function systemeOrdnen(doc) {
  const teile = [...doc.documentElement.children].filter(e => e.tagName === 'part');
  if (!teile.length || teile.length > 2 || [...doc.querySelectorAll('note > staff')].some(e => e.textContent !== '1')) return false;
  const ort = n => { for (const c of n.childNodes) { const q = c.nodeType === 8 && /imgpos: (-?[\d.]+), (-?[\d.]+)/.exec(c.data); if (q) return [+q[1], +q[2]]; } return null; };
  const divs = [...doc.querySelectorAll('divisions')].map(e => +e.textContent || 1), ggt = (a, b) => b ? ggt(b, a % b) : a, div = divs.reduce((a, b) => a * b / ggt(a, b), 1);
  const lesen = teil => {
    const sys = []; let clef = '', d = 1;
    [...teil.children].filter(e => e.tagName === 'measure').forEach((t, i) => {
      t.querySelectorAll('divisions, attributes duration, note > duration, backup > duration, forward > duration').forEach(e => { if (e.tagName === 'divisions') { d = +e.textContent || 1; e.remove(); } else e.textContent = Math.round(e.textContent * div / d); });
      if (!i || kind(t, 'print')) sys.push({ t: [], clef });
      const z = sys[sys.length - 1], c = [...t.querySelectorAll('clef > sign')].pop(); if (c) { clef = c.textContent; if (!z.t.length) z.clef = clef; }
      const p = [...t.querySelectorAll('note')].map(ort).filter(Boolean); z.t.push({ e: t, x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), y: p.map(q => q[1]) });
    });
    sys.forEach(z => { const y = [].concat(...z.t.map(t => t.y)); z.y = y.length ? y.reduce((a, b) => a + b, 0) / y.length : null; });
    return sys;
  };
  const alt = doc.cloneNode(true), S = teile.map(lesen), zurueck = () => { doc.replaceChild(doc.importNode(alt.documentElement, true), doc.documentElement); return false; };
  let paare = [];
  if (teile.length === 2 && S[0].length === S[1].length) paare = S[0].map((o, i) => [o, S[1][i]]);
  else {
    // zwei Stimmen, aber ein System nicht gefunden: nach der Höhe auf der Seite einreihen
    const L = [].concat(...S); if (teile.length === 2) { if (L.some(z => z.y == null)) return zurueck(); L.sort((a, b) => a.y - b.y); }
    for (let i = 0; i < L.length; i++) { const u = L[i + 1]; if (L[i].clef === 'F') return zurueck(); if (u && u.clef === 'F') { paare.push([L[i], u]); i++; } else paare.push([L[i], null]); }
    // Ein Paar steht enger beisammen als der Abstand zum nächsten System
    const mit = paare.filter(p => p[1]), nah = mit.every(p => { const n = paare[paare.indexOf(p) + 1]; return p[0].y == null || p[1].y == null || !n || n[0].y == null || p[1].y - p[0].y < (n[0].y - p[1].y) * 1.4; });
    if (!mit.length || !nah) return zurueck();
  }
  // Taktgrenzen eines Systems: Lücke zwischen letzter Note davor und erster danach
  const grenzen = z => { const g = []; let x = -Infinity; z.t.forEach((t, i) => { if (t.y.length) x = Math.max(x, t.x1); const n = z.t.slice(i + 1).find(q => q.y.length); if (n && z.t[i + 1].y.length) g.push({ i: i + 1, a: x, b: n.x0 }); }); return g; };
  const buendeln = (z, ab) => { const r = []; ab.concat(z.t.length).reduce((a, b) => { r.push(z.t.slice(a, b).map(t => t.e)); return b; }, 0); return r; };
  const neu = (n, t) => { const e = doc.createElement(n); if (t != null) e.textContent = t; return e; };
  const teil = teile[0], takte = []; let gilt = '', nr = 0;
  paare.forEach(([o, u]) => {
    let A, B = null;
    if (u && o.t.length === u.t.length) { A = o.t.map(t => [t.e]); B = u.t.map(t => [t.e]); }
    else if (u) {
      const ga = grenzen(o), gb = grenzen(u), ka = [], kb = []; let j = 0;
      ga.forEach(g => { for (let k = j; k < gb.length; k++) if (g.a < gb[k].b + 30 && gb[k].a < g.b + 30) { ka.push(g.i); kb.push(gb[k].i); j = k + 1; break; } });
      A = buendeln(o, ka); B = buendeln(u, kb);
    } else A = o.t.map(t => [t.e]);
    A.forEach((stuecke, i) => {
      const t = neu('measure'); t.setAttribute('number', ++nr); if (!i && takte.length) { const p = neu('print'); p.setAttribute('new-system', 'yes'); t.append(p); }
      if (!takte.length) { const a = neu('attributes'), c2 = neu('clef'); a.append(neu('divisions', div), neu('staves', 2)); c2.setAttribute('number', 2); c2.append(neu('sign', 'F'), neu('line', 4)); a.append(c2); t.append(a); }
      let laenge = 0, rechts = null;
      const dazu = (liste, unten) => liste.forEach((m, k) => [...m.children].forEach(e => {
        if (e.tagName === 'print') return;
        if (e.tagName === 'attributes') {
          if (unten) return; if (k) e.querySelectorAll('time').forEach(x => x.remove());
          const c = kind(e, 'clef'); if (c && (k || (o.clef !== 'F' && txt(c, 'sign') === 'F'))) c.remove(); else if (c) { if (txt(c, 'sign') === gilt) c.remove(); else { gilt = txt(c, 'sign'); c.setAttribute('number', 1); } }
          if (e.children.length) t.append(e); return;
        }
        if (e.tagName === 'barline') { if (unten) return; if (e.getAttribute('location') === 'left') { if (!k) t.append(e); } else if (k === liste.length - 1) rechts = e; return; }
        const d = +txt(e, 'duration') || 0; if (e.tagName === 'backup') laenge -= d; else if (!kind(e, 'chord')) laenge += d;
        if (unten && e.tagName === 'note') { const s = kind(e, 'staff'), v = kind(e, 'voice'); if (s) s.textContent = 2; if (v) v.textContent = 4 + (+v.textContent || 1); }
        t.append(e);
      }));
      dazu(stuecke, false);
      if (B) { if (laenge > 0) { const r = neu('backup'); r.append(neu('duration', laenge)); t.append(r); } laenge = 0; dazu(B[i], true); }
      if (rechts) t.append(rechts); takte.push(t);
    });
  });
  teil.replaceChildren(...takte); if (teile[1]) { teile[1].remove(); const p = doc.querySelectorAll('part-list > score-part'); if (p[1]) p[1].remove(); }
  return true;
}
// Jeder Note ihr Notensystem (Nummer in m.lage) und ihre x-Lage im Blatt mitgeben: ort="system x". Das System bestimmt die Mehrheit der Noten einer Zeile.
function orteSetzen(doc, lage) {
  const linie = (L, x, i) => { let b = L.linien[0]; L.linien.forEach(q => { if (Math.abs(q[0] - x) < Math.abs(b[0] - x)) b = q; }); return b[i]; }, gruppen = []; let g = {};
  doc.querySelectorAll('part').forEach(p => { g = {}; gruppen.push(g); [...p.children].forEach(t => { if (kind(t, 'print')) { g = {}; gruppen.push(g); } t.querySelectorAll('note').forEach(n => {
    const o = [...n.childNodes].filter(c => c.nodeType === 8).map(c => /imgpos: (-?[\d.]+), (-?[\d.]+)/.exec(c.data)).find(Boolean); if (!o) return; const s = txt(n, 'staff') || '1'; (g[s] = g[s] || []).push({ n, x: +o[1], y: +o[2] }); }); }); });
  gruppen.forEach(q => Object.values(q).forEach(l => {
    const v = {}; l.forEach(({ x, y }) => { let b = 0, bd = Infinity; lage.forEach((L, i) => { const a = linie(L, x, 1), u = linie(L, x, 2), rand = Math.max(0, L.linien[0][0] - x, x - L.linien[L.linien.length - 1][0]), d = Math.max(0, a - y, y - u) + rand; if (d < bd) { bd = d; b = i; } }); v[b] = (v[b] || 0) + 1; });
    const sys = Object.keys(v).sort((a, b) => v[b] - v[a])[0]; // Akkord: Mittelwert, einzelne Angaben des Lesemodells streuen
    let ak = []; const fertig = () => { const x = ak.reduce((a, q) => a + q.x, 0) / ak.length; ak.forEach(q => q.n.setAttribute('ort', sys + ' ' + Math.max(0, Math.round(x)))); ak = []; };
    l.forEach(q => { if (ak.length && !kind(q.n, 'chord')) fertig(); ak.push(q); }); if (ak.length) fertig();
  }));
}
function auswerten(m) {
  const doc = new DOMParser().parseFromString(m.xml, 'application/xml'); if (systemeOrdnen(doc)) m.xml = new XMLSerializer().serializeToString(doc);
  if (m.lage) orteSetzen(doc, m.lage); m.noten = [];
  let i = 0;
  doc.querySelectorAll('note').forEach(n => {
    const p = kind(n, 'pitch'); n.setAttribute('id', 'nt' + (++i)); if (!p) return;
    const ort = [...n.childNodes].filter(c => c.nodeType === 8).map(c => /imgpos: (-?[\d.]+), (-?[\d.]+)/.exec(c.data)).find(Boolean);
    m.noten.push({ id: 'nt' + i, k: txt(p, 'step') + (+txt(p, 'alter') || 0) + txt(p, 'octave') + txt(n, 'type') + (kind(n, 'dot') ? '.' : ''), x: ort ? +ort[1] : null, y: ort ? +ort[2] : null });
  });
  ordnen(doc);
  m.xmlId = new XMLSerializer().serializeToString(doc); m.versch = new Set();
}
// Gleich = gleiche Tonhöhe und gleicher Wert an fast derselben Stelle im Bild (beide Fassungen sind gleich gross).
// Der Vergleich über den Ort ist unabhängig davon, wie die Systeme gruppiert wurden.
function vergleichen(s) {
  const a = s.erg.unveraendert, b = s.erg.geglaettet; s.gleich = null;
  if (!a || !b || !a.noten || !b.noten) return;
  a.versch = new Set(a.noten.map(n => n.id)); b.versch = new Set(b.noten.map(n => n.id));
  const paare = [];
  a.noten.forEach(p => b.noten.forEach(q => { if (p.k !== q.k || p.x == null || q.x == null) return; const dx = Math.abs(p.x - q.x), dy = Math.abs(p.y - q.y); if (dx < 80 && dy < 80) paare.push([dx + dy, p.id, q.id]); }));
  paare.sort((p, q) => p[0] - q[0]); s.gleich = 0;
  paare.forEach(([, p, q]) => { if (a.versch.has(p) && b.versch.has(q)) { a.versch.delete(p); b.versch.delete(q); s.gleich++; } });
}
const zahl = m => m && m.noten ? m.noten.length : 0;
function kurz(s) {
  if (s.stand === 'abgebrochen') return 'abgebrochen';
  if (s.stand !== 'gelesen') return s.stand;
  const a = s.erg.unveraendert, b = s.erg.geglaettet, t = Math.round((a ? a.sekunden : 0) + (b ? b.sekunden : 0));
  if (!zahl(a) && !zahl(b)) return 'keine Noten gefunden · ' + t + ' s';
  return Math.max(zahl(a), zahl(b)) + ' Noten, ' + (s.gleich == null ? 'nur eine Lesung' : s.gleich + ' gleich gelesen') + ' · ' + t + ' s';
}
function listeZeigen() {
  $('liste-box').hidden = !seiten.length;
  $('liste').replaceChildren(...seiten.map(s => {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), k = document.createElement('span');
    n.className = 'n'; n.textContent = s.name; k.className = 's'; k.textContent = kurz(s) + (s.urteil ? ' · ' + s.urteil : '');
    b.append(n, k); b.className = s === gewaehlt ? 'an' : ''; b.disabled = s.stand !== 'gelesen'; b.onclick = () => waehlen(s); li.append(b); return li;
  }));
}
async function waehlen(s) {
  gewaehlt = s; zeigt = zahl(s.erg.geglaettet) > zahl(s.erg.unveraendert) ? 'geglaettet' : 'unveraendert';
  $('vergleich').hidden = false; $('v-titel').textContent = s.name; $('v-bild').src = s.bild; listeZeigen(); await notenZeigen();
}
async function notenZeigen() {
  const s = gewaehlt, m = s.erg[zeigt], box = $('v-noten');
  $('f-u').classList.toggle('an', zeigt === 'unveraendert'); $('f-g').classList.toggle('an', zeigt === 'geglaettet');
  document.querySelectorAll('#urteil .k').forEach(b => b.classList.toggle('an', b.dataset.u === s.urteil));
  $('xml').disabled = $('ueb').disabled = !(m && m.xml);
  const n = lesbar().length; $('ueb-alle').hidden = n < 2; $('ueb-alle').textContent = 'Alle ' + n + ' Seiten übernehmen'; $('ueb-stand').hidden = true;
  $('v-info').textContent = kurz(s) + '. Ober- und Unterstimmen können hintereinander statt übereinander stehen; das ordnet Notator später selbst.';
  if (!m || !m.xml) { box.innerHTML = ''; const d = document.createElement('div'); d.className = 'leer'; d.textContent = /No staffs|No noteheads/.test((m || {}).fehler || '') ? 'Keine Notensysteme gefunden.' : 'Lesen fehlgeschlagen: ' + ((m || {}).fehler || 'unbekannt'); box.append(d); return; }
  try {
    if (!tk) {
      if (!window.verovio) await skript(VEROVIO);
      await new Promise(ok => { if (verovio.module.calledRun) ok(); else verovio.module.onRuntimeInitialized = ok; });
      tk = new verovio.toolkit();
    }
    if (gewaehlt !== s) return;
    tk.setOptions({ pageWidth: 1700, pageHeight: 60000, adjustPageHeight: true, scale: 50, header: 'none', footer: 'none', svgViewBox: true });
    tk.loadData(m.xmlId);
    const svg = new DOMParser().parseFromString(tk.renderToSVG(1), 'image/svg+xml').documentElement;
    m.versch.forEach(id => { const g = svg.querySelector('#' + id); if (g) g.classList.add('versch'); });
    box.replaceChildren(document.importNode(svg, true));
  } catch (e) { box.textContent = 'Notenbild nicht möglich: ' + e.message; }
}
$('f-u').onclick = () => { zeigt = 'unveraendert'; notenZeigen(); };
$('f-g').onclick = () => { zeigt = 'geglaettet'; notenZeigen(); };
// ── Übergabe an Notator (Bereich «Klassisch») über die gemeinsame Ablage im Browser; unsichere Noten sind eingefärbt ──
const ABLAGE = 'notatorKlInbox';
const beste = s => s === gewaehlt ? zeigt : zahl(s.erg.geglaettet) > zahl(s.erg.unveraendert) ? 'geglaettet' : 'unveraendert';
const lesbar = () => seiten.filter(s => s.stand === 'gelesen' && (s.erg[beste(s)] || {}).xmlId);
function mitFarbe(m) {
  const doc = new DOMParser().parseFromString(m.xmlId, 'application/xml'); doc.querySelectorAll('note').forEach(n => { if (m.versch.has(n.getAttribute('id'))) n.setAttribute('color', '#D97A00'); n.removeAttribute('id'); [...n.childNodes].forEach(c => { if (c.nodeType === 8) c.remove(); }); });
  return new XMLSerializer().serializeToString(doc);
}
// Seitenbilder und Lage für «Liedtext lesen» in Notator: zu gross für localStorage, darum in der Browser-Datenbank (bleibt auf dem Gerät, höchstens 30 Tage)
function blattAblegen(liste) {
  return new Promise((ok, no) => {
    const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), r = indexedDB.open('notator-klassisch-blatt', 1); r.onupgradeneeded = () => r.result.createObjectStore('blatt'); r.onerror = () => no(r.error);
    r.onsuccess = () => { const d = r.result, t = d.transaction('blatt', 'readwrite'), o = t.objectStore('blatt'), c = o.openCursor();
      c.onsuccess = () => { const q = c.result; if (q) { if (!q.value || Date.now() - q.value.at > 30 * 864e5) q.delete(); q.continue(); } else o.put({ at: Date.now(), seiten: liste.map(s => ({ bild: s.blatt, lage: s.erg[beste(s)].lage })) }, id); };
      t.oncomplete = () => { d.close(); ok(id); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; };
  });
}
async function uebergeben(liste) {
  const st = $('ueb-stand'); st.hidden = false; st.textContent = 'Übergabe läuft …'; let blatt = '';
  if (liste.every(s => s.blatt && s.erg[beste(s)].lage)) try { blatt = await blattAblegen(liste); } catch (e) { /* dann eben ohne Liedtext */ }
  try { localStorage.setItem(ABLAGE, JSON.stringify({ at: Date.now(), blatt, name: liste[0].name.replace(/\.(pdf|png|jpe?g|webp)\b/i, '').replace(/ · S\. \d+$/, ''), xml: liste.map(s => mitFarbe(s.erg[beste(s)])) })); }
  catch (e) { st.textContent = 'Übergabe nicht möglich (' + e.message + '). Bitte «MusicXML speichern» und in Notator unter «Datei › MusicXML öffnen» einlesen.'; return; }
  // Ein offenes Notator holt das Blatt sofort ab; sonst Notator öffnen
  setTimeout(() => { let da = null; try { da = localStorage.getItem(ABLAGE); } catch (e) {} if (da) location.href = '../'; else st.textContent = '✓ Übernommen. Du kannst diesen Tab schliessen und in Notator unter «Klassisch» weiterarbeiten.'; }, 1200);
}
$('ueb').onclick = () => uebergeben([gewaehlt]);
$('ueb-alle').onclick = () => uebergeben(lesbar());
$('xml').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([gewaehlt.erg[zeigt].xml], { type: 'application/vnd.recordare.musicxml+xml' }));
  a.download = gewaehlt.name.replace(/[^\wÀ-ÿ .-]+/g, '_') + '.musicxml'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
document.querySelectorAll('#urteil .k').forEach(b => b.onclick = () => { gewaehlt.urteil = gewaehlt.urteil === b.dataset.u ? '' : b.dataset.u; notenZeigen(); listeZeigen(); bericht(); });

// ── Bericht ──
function bericht() {
  const z = n => (n || 0).toFixed(1);
  const t = ['Notator · Test «Noten lesen» · ' + new Date().toLocaleString('de-CH'), navigator.userAgent,
    'Kerne ' + (navigator.hardwareConcurrency || '?') + ', genutzt ' + (info ? info.threads : '?') + ' · Arbeitsspeicher laut Browser ' + (navigator.deviceMemory ? '≥ ' + navigator.deviceMemory + ' GB' : 'unbekannt') + ' · belegt ' + (speicher ? Math.round(speicher / 1e6) + ' MB' : 'nicht messbar'),
    info ? 'Modelle: ' + z(info.sekunden) + ' s ' + (info.ausSpeicher ? 'aus dem Gerätespeicher' : 'geladen') + (info.gespeichert ? '' : ', NICHT gespeichert') : ''];
  seiten.filter(s => s.stand === 'gelesen' || s.stand === 'abgebrochen').forEach(s => {
    t.push('', s.name + ': ' + (s.urteil || 'ohne Urteil') + (s.fehler ? ' · ' + s.fehler : ''));
    for (const f in FASSUNG) { const m = s.erg[f]; if (!m) continue;
      t.push('  ' + FASSUNG[f] + ': ' + (m.xml ? m.systeme + ' Systeme, ' + zahl(m) + ' Noten, ' + z(m.sekunden) + ' s (Bild ' + z(m.zeiten.bild) + ', Suche ' + z(m.zeiten.segmentierung) + ', Ordnen ' + z(m.zeiten.systeme) + ', Lesen ' + z(m.zeiten.noten) + ')' : 'Fehler: ' + m.fehler)); }
    if (s.gleich != null) t.push('  gleich gelesen: ' + s.gleich);
  });
  $('bericht').textContent = t.join('\n'); $('bericht-box').hidden = false;
}
$('kopieren').onclick = async () => {
  try { await navigator.clipboard.writeText($('bericht').textContent); $('kopieren').textContent = 'Kopiert'; }
  catch (e) { const r = document.createRange(); r.selectNodeContents($('bericht')); getSelection().removeAllRanges(); getSelection().addRange(r); $('kopieren').textContent = 'Markiert – bitte kopieren'; }
  setTimeout(() => { $('kopieren').textContent = 'Bericht kopieren'; }, 2500);
};
$('dateien').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) dateienAufnehmen(f); };
$('beispiel').onclick = async () => { const r = await fetch('beispiel.png'); aufnehmen('Beispiel (Tantum ergo, 4 Stimmen)', async () => bildSeite(await r.blob())); abarbeiten(); };
$('loeschen').onclick = () => {
  if (laeuft) return; if (worker) { worker.terminate(); worker = null; }
  const r = indexedDB.deleteDatabase('notator-klassisch-test'); r.onsuccess = () => { $('loeschen').textContent = 'Modelle gelöscht'; }; r.onerror = r.onblocked = () => { $('loeschen').textContent = 'Löschen nicht möglich – andere Tabs schliessen'; };
};
