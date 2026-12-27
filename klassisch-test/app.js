// Notenleser: Ablauf und Anzeige. Gelesen wird in worker.js (Netze in helfer.js, mit Grafikkarte helfer-gpu.js).
'use strict';
const $ = id => document.getElementById(id);
const VEROVIO = 'https://cdn.jsdelivr.net/npm/verovio@6.5.0/dist/verovio-toolkit-wasm.js';
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const BREITE = 3400;
const UNSICHER = 0.6;            // Noten unter dieser Wahrscheinlichkeit werden orange (gemessen, siehe docs/WISSEN.md 4c)
const seiten = [];               // {id, name, holen, bild, blatt, stand, anteil, e: Ergebnis des Workers + Auswertung, fehler}
let laeuft = false, gewaehlt = null, worker = null, warte = new Map(), info = null, speicher = 0, tk = null, t0Lauf = 0;

// Eingebettet in Notator (gleicher Tab) oder eigene Seite? Dem umgebenden Notator nur Meldungen schicken, nie auf seine Seite zugreifen.
const eingebettet = window.parent !== window;
const melden = m => { if (eingebettet) try { window.parent.postMessage(m, location.origin); } catch (e) {} };
if (eingebettet) document.documentElement.classList.add('eingebettet');

// Mehrere Rechenkerne brauchen besondere Kopfzeilen; sw.js ergänzt sie. Danach einmal neu laden.
(async () => {
  if (self.crossOriginIsolated || !navigator.serviceWorker) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js?v=2', { scope: './' });
    if (sessionStorage.getItem('kt-kerne2')) return;
    const neu = () => { if (laeuft || seiten.length) return; sessionStorage.setItem('kt-kerne2', '1'); location.reload(); };
    const w = reg.installing || reg.waiting || reg.active;
    if (w.state === 'activated') neu(); else w.addEventListener('statechange', () => { if (w.state === 'activated') neu(); });
  } catch (e) { /* dann eben mit einem Kern */ }
})();

function skript(src) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('Programmteil nicht ladbar – Internetverbindung prüfen')); document.head.appendChild(s); });
}
function stand(text, anteil) { melden({ art: 'stand', text: text || '', laeuft: !!text }); $('stand').hidden = !text; $('stand-text').textContent = text || ''; $('balken').hidden = anteil == null; $('balken').firstElementChild.style.width = (anteil || 0) * 100 + '%'; }
function fehler(t) { $('fehler').hidden = !t; $('fehler').textContent = t || ''; }
const handy = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
// Aufteilung der Rechenkerne: mehrere Helfer mit wenigen Threads lesen schneller als einer mit vielen (das Lesen der Zeichen lässt sich kaum aufteilen)
function planen() {
  const k = navigator.hardwareConcurrency || 4, gb = navigator.deviceMemory || (handy ? 4 : 8), iso = self.crossOriginIsolated;
  const teil = k <= 4 ? k : handy ? 4 : Math.ceil(k * 0.75), helfer = gb <= 2 ? 1 : Math.max(1, Math.min(handy ? 2 : 4, Math.floor(teil / 2))), threads = iso ? Math.max(1, Math.min(4, Math.floor(teil / helfer))) : 1;
  return { helfer, threads, gpu: gpuErlaubt(), mjs: new URL('ort/ort-wasm-simd-threaded.mjs', location.href).href, mjsGpu: new URL('ort/ort-wasm-simd-threaded.asyncify.mjs', location.href).href };
}
// Grafikkarte: abschaltbar; hat sie den Tab zweimal beim Vorbereiten abstürzen lassen, bleibt sie aus
const GPU_LS = 'notatorKlGpu', gpuLs = () => { try { return localStorage.getItem(GPU_LS) || ''; } catch (e) { return ''; } }, gpuSetz = v => { try { if (v) localStorage.setItem(GPU_LS, v); else localStorage.removeItem(GPU_LS); } catch (e) {} };
const gpuErlaubt = () => !!navigator.gpu && !['aus', 'versuch2'].includes(gpuLs());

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
function aufnehmen(name, holen) { seiten.push({ id: seiten.length + 1, name, holen, stand: 'wartet' }); listeZeigen(); }
function flaeche(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return [c, x]; }
async function pdfSeite(doc, n) {
  const p = await doc.getPage(n), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: BREITE / v0.width });
  const [c, x] = flaeche(BREITE, Math.min(6800, Math.round(v.height)));
  await p.render({ canvasContext: x, viewport: v, intent: 'print' }).promise; p.cleanup();   // «print»: läuft auch weiter, wenn der Tab im Hintergrund ist (sonst wartet pdf.js auf das Neuzeichnen)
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
function abbrechen(f) { const w = [...warte.values()]; warte.clear(); if (worker) worker.terminate(); worker = null; w.forEach(x => x.no(f)); }
function workerHolen() {
  if (worker) return worker;
  worker = new Worker('worker.js', { type: 'module' });
  worker.onerror = e => abbrechen(new Error(e.message || 'Der Browser hat das Lesen abgebrochen, vermutlich zu wenig Arbeitsspeicher'));
  worker.onmessage = ev => {
    const m = ev.data, s = seiten.find(x => x.id === m.id);
    if (m.art === 'laden') stand((m.neu ? 'Lade Lesemodelle: ' : 'Hole Lesemodelle aus dem Gerätespeicher: ') + Math.round(m.da / 1e6) + ' von ' + Math.round(m.gesamt / 1e6) + ' MB', m.da / m.gesamt);
    else if (m.art === 'schrittStart') stand(m.text + ' …');
    else if (m.art === 'bereit') { info = m.info; if (gpuLs() !== 'aus') gpuSetz(''); if (!t0Lauf) t0Lauf = Date.now(); fortschritt(); }
    else if (m.art === 'schritt') { s.stand = 'liest …'; s.text = m.text; s.anteil = Math.max(s.anteil || 0, m.anteil); fortschritt(); }
    else if (m.art === 'ergebnis') { s.e = m; if (m.xml) auswerten(m); }
    else if (m.art === 'fertig') { info = m.info; const w = warte.get(m.id); warte.delete(m.id); if (w) w.ok(); }
    else if (m.art === 'abbruch') { if (m.id && warte.size > 1) { const w = warte.get(m.id); warte.delete(m.id); if (w) w.no(new Error(m.fehler)); } else abbrechen(new Error(m.fehler)); }
  };
  return worker;
}
// Fortschritt über alle Seiten, mit geschätzter Restzeit
function fortschritt() {
  const n = seiten.length, da = seiten.reduce((a, s) => a + (s.stand === 'gelesen' || s.stand === 'abgebrochen' ? 1 : s.anteil || 0), 0), alt = seiten.filter(s => s.alt).length, jetzt = seiten.filter(s => s.stand === 'liest …');
  const neu = da - alt, sek = (Date.now() - t0Lauf) / 1000, rest = t0Lauf && neu > 0.15 && sek > 5 ? sek / neu * (n - da) : null;
  stand('Seite ' + Math.min(n, Math.floor(da) + 1) + ' von ' + n + (jetzt.length ? ' – ' + (jetzt[0].text || 'wird vorbereitet') : '') + (rest == null ? '' : ' · noch etwa ' + (rest < 90 ? Math.max(5, Math.round(rest / 5) * 5) + ' s' : Math.round(rest / 60) + ' min')), da / n);
}
async function seiteLesen(s, liste) {
  s.stand = 'liest …'; s.anteil = 0; listeZeigen(); const t = Date.now(); s.verdeckt = document.hidden;
  try {
    const c = await s.holen(); s.bild = await vorschau(c); s.holen = null;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
    for (let i = 0; i < g.length; i++) g[i] = (d[4 * i] * 299 + d[4 * i + 1] * 587 + d[4 * i + 2] * 114 + 500) / 1000;
    const auftrag = { id: s.id, liste, plan: planen(), grau: g.buffer, w: c.width, h: c.height };
    s.blatt = await halbesBlatt(c); c.width = c.height = 1;
    if (!worker && auftrag.plan.gpu) gpuSetz(gpuLs() === 'versuch1' ? 'versuch2' : 'versuch1');
    await new Promise((ok, no) => { warte.set(s.id, { ok, no }); workerHolen().postMessage(auftrag, [g.buffer]); });
    s.stand = 'gelesen';
  } catch (e) { s.stand = 'abgebrochen'; s.fehler = e.message; fehler('«' + s.name + '»: ' + e.message); }
  s.sekunden = (Date.now() - t) / 1000; s.verdeckt = s.verdeckt || document.hidden; listeZeigen(); fortschritt();
}
async function abarbeiten() {
  if (laeuft) return; laeuft = true; knoepfe(); t0Lauf = worker ? Date.now() : 0; const t = Date.now(); seiten.forEach(s => { s.alt = s.stand === 'gelesen' || s.stand === 'abgebrochen'; });
  let wach = null; const wachen = async () => { try { if (document.visibilityState === 'visible') wach = await navigator.wakeLock.request('screen'); } catch (e) {} }; await wachen(); document.addEventListener('visibilitychange', wachen);
  try {
    const liste = await (await fetch('modelle.json', { cache: 'no-cache' })).json();
    // zwei Seiten greifen ineinander: Während die eine geordnet wird, rechnen die Helfer schon an der nächsten
    const strang = async () => { let s; while ((s = seiten.find(x => x.stand === 'wartet'))) { await seiteLesen(s, liste); if (!gewaehlt && s.stand === 'gelesen') await waehlen(s); } };
    await Promise.all([strang(), strang()]);
    try { if (performance.measureUserAgentSpecificMemory) speicher = Math.max(speicher, await Promise.race([performance.measureUserAgentSpecificMemory().then(r => r.bytes), new Promise(r => setTimeout(r, 3000, 0))])); } catch (e) {}
  } catch (e) { fehler(e.message); }
  document.removeEventListener('visibilitychange', wachen); stand(''); laeuft = false; knoepfe(); if (wach) wach.release().catch(() => {});
  bericht(); protokollAblegen((Date.now() - t) / 1000); fertigZeigen();
}
function knoepfe() { $('beispiel').disabled = laeuft; $('dateien').disabled = laeuft; $('wahl').classList.toggle('aus', laeuft); $('fertig').hidden = laeuft || !lesbar().length; }
function fertigZeigen() {
  const l = lesbar(), n = l.reduce((a, s) => a + zahl(s.e), 0), weg = seiten.length - l.length; knoepfe(); if (!l.length) return;
  $('fertig-text').textContent = (l.length === 1 ? 'Seite gelesen: ' : l.length + ' Seiten gelesen: ') + n + ' Noten.' + (weg ? ' ' + (weg === 1 ? 'Eine Seite fehlt' : weg + ' Seiten fehlen') + ' (nichts gefunden oder abgebrochen).' : '');
  $('ueb-alle').textContent = l.length === 1 ? 'In Notator übernehmen' : 'Alle ' + l.length + ' Seiten in Notator übernehmen';
}

// ── Auswerten ──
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
  // Schlüssel des unteren Systems, wie er gelesen wurde (zwei Violinschlüssel kommen im Chorsatz vor)
  const unten = paare.find(p => p[1]), ucl = unten && (unten[1].clef === 'F' ? null : [...unten[1].t].map(t => t.e.querySelector('clef')).find(Boolean));
  const teil = teile[0], takte = []; let gilt = '', nr = 0;
  paare.forEach(([o, u]) => {
    let A, B = null;
    // gleich viele Taktstriche heisst nicht gleiche Stellen: ein Bleistiftstrich nur in einem System verschiebt sonst alles danach
    const go = u && grenzen(o), gu = u && grenzen(u), passt = u && (go.length !== gu.length || go.length < o.t.length - 1 || go.every((g, i) => g.a < gu[i].b + 30 && gu[i].a < g.b + 30));
    if (u && o.t.length === u.t.length && passt) { A = o.t.map(t => [t.e]); B = u.t.map(t => [t.e]); }
    else if (u) {
      const ga = go, gb = gu, ka = [], kb = []; let j = 0;
      ga.forEach(g => { for (let k = j; k < gb.length; k++) if (g.a < gb[k].b + 30 && gb[k].a < g.b + 30) { ka.push(g.i); kb.push(gb[k].i); j = k + 1; break; } });
      A = buendeln(o, ka); B = buendeln(u, kb);
    } else A = o.t.map(t => [t.e]);
    A.forEach((stuecke, i) => {
      const t = neu('measure'); t.setAttribute('number', ++nr); if (!i && takte.length) { const p = neu('print'); p.setAttribute('new-system', 'yes'); t.append(p); }
      if (!takte.length) { const a = neu('attributes'), c2 = neu('clef'); a.append(neu('divisions', div), neu('staves', 2)); c2.setAttribute('number', 2); if (ucl) [...ucl.children].forEach(e => c2.append(e.cloneNode(true))); else c2.append(neu('sign', 'F'), neu('line', 4)); a.append(c2); t.append(a); }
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
        if (unten && e.tagName === 'direction') { let s = kind(e, 'staff'); if (!s) e.append(s = neu('staff')); s.textContent = 2; }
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
// Striche nach dem Bild (27.12.2026): Das Lesemodell setzt an jedes Zeilenende einen Taktstrich und hält auch kurze oder von Hand gezogene Striche dafür.
// Taktstriche, die im Bild nicht stehen, werden unsichtbar; kleine und halbe Striche werden Gliederungszeichen nach der letzten Note davor.
function stricheSetzen(doc, m) {
  const neu = (n, t) => { const e = doc.createElement(n); if (t) e.textContent = t; return e; }, zahl = { weg: 0, klein: 0, halb: 0 };
  doc.querySelectorAll('part').forEach(teil => {
    const zeilen = []; [...teil.children].filter(e => e.tagName === 'measure').forEach(t => { if (!zeilen.length || kind(t, 'print')) zeilen.push([]);
      zeilen[zeilen.length - 1].push({ t, n: [...t.querySelectorAll('note[ort]')].filter(n => !kind(n, 'chord')).map(n => { const o = n.getAttribute('ort').split(' '); return { n, sys: +o[0], x: +o[1], st: txt(n, 'staff') || '1', lang: !kind(n, 'rest') && txt(n, 'type') === 'whole' }; }) }); });
    zeilen.forEach(z => {
      const alle = [].concat(...z.map(t => t.n)), sys = [...new Set(alle.map(n => n.sys))]; if (!sys.length) return;
      const u = m.lage[sys[0]].einheit, S = m.striche.filter(s => sys.includes(s[0])), voll = S.filter(s => s[2] === 'voll').map(s => s[1]), psalm = sys.some(s => m.psalm.includes(s)), offen = sys.some(s => m.offen.includes(s));
      z.forEach((t, i) => {
        const vor = [].concat(...z.slice(0, i + 1).map(q => q.n)), nach = [].concat(...z.slice(i + 1).map(q => q.n)), a = Math.max(-1, ...vor.map(n => n.x)), b = nach.length ? Math.min(...nach.map(n => n.x)) : Infinity, da = voll.filter(x => x > a - 0.5 * u && x < b + 0.5 * u).length;
        let r = [...t.t.children].find(e => e.tagName === 'barline' && e.getAttribute('location') !== 'left'); if (r && kind(r, 'repeat')) return;
        const stil = da ? (da >= sys.length * 2 && !(r && kind(r, 'bar-style')) && b === Infinity ? 'light-light' : '') : psalm || (b === Infinity && offen) ? 'none' : ''; if (!stil) return;
        if (!r) { r = neu('barline'); r.setAttribute('location', 'right'); t.t.append(r); } const s = kind(r, 'bar-style'); if (s) s.remove(); r.prepend(neu('bar-style', stil)); if (stil === 'none') zahl.weg++;
      });
      // gleiche Stelle in beiden Systemen = ein Zeichen
      const Z = []; S.filter(s => s[2] !== 'voll').sort((p, q) => p[1] - q[1]).forEach(s => { const l = Z[Z.length - 1]; if (l && s[1] - l.x < 2 * u) { if (s[2] === 'halb') l.art = 'halb'; l.beide = l.beide || l.s !== s[0]; } else Z.push({ x: s[1], art: s[2], s: s[0] }); });
      Z.forEach(s => {
        const vor = alle.filter(n => n.x < s.x - 0.3 * u), x = Math.max(...vor.map(n => n.x)), nach = Math.min(...alle.filter(n => n.x > s.x).map(n => n.x)); if (!vor.length) return;
        const letzte = [...new Set(alle.map(n => n.st))].map(st => vor.filter(n => n.st === st).sort((p, q) => q.x - p.x)[0]).filter(n => n && x - n.x < 1.5 * u);
        // mitten im Rezitationstext («frohlocken die Engel, | heute jauchzen»): das Zeichen gehört nicht ans Ende der langen Note
        if (letzte.some(n => n.lang) && nach !== Infinity && nach - s.x > 4.5 * u) return;
        // halber Strich direkt nach dem Rezitationston und nur in einem System: von Hand (Einsatzzeichen vor der Schlussformel, «Se|gen»)
        if (s.art === 'halb' && !s.beide && sys.length > 1 && letzte.every(n => n.lang)) return;
        letzte.forEach(({ st }) => { // alle Stimmen dieses Systems, die hier enden
          alle.filter(q => q.st === st && Math.abs(q.x - Math.max(...letzte.filter(l => l.st === st).map(l => l.x))) < 0.8 * u).forEach(q => { if (q.n.querySelector('breath-mark, caesura')) return; let no = kind(q.n, 'notations'); if (!no) { no = neu('notations'); const l = kind(q.n, 'lyric'); q.n.insertBefore(no, l || null); } const ar = neu('articulations'); ar.append(s.art === 'halb' ? neu('caesura') : neu('breath-mark', 'tick')); no.append(ar); });
        });
        zahl[s.art]++;
      });
    });
  });
  return zahl;
}
function auswerten(m) {
  m.roh = m.xml; const doc = new DOMParser().parseFromString(m.xml, 'application/xml'); if (systemeOrdnen(doc)) m.xml = new XMLSerializer().serializeToString(doc);
  if (m.lage) orteSetzen(doc, m.lage); if (m.lage && m.striche) m.strichZahl = stricheSetzen(doc, m); m.noten = []; m.versch = new Set();
  // Wahrscheinlichkeit je Note: der Worker nennt sie mit der Lage im Bild, im MusicXML steht die Lage gerundet
  const sicher = new Map(); (m.sicher || []).forEach(([x, y, p]) => { const k = Math.round(x) + ',' + Math.round(y); sicher.set(k, Math.min(p, sicher.has(k) ? sicher.get(k) : 1)); });
  const wie = (x, y) => { let b = 1; for (const dx of [0, -1, 1]) for (const dy of [0, -1, 1]) { const p = sicher.get((x + dx) + ',' + (y + dy)); if (p != null) { if (!dx && !dy) return p; b = Math.min(b, p); } } return b; };
  let i = 0;
  doc.querySelectorAll('note').forEach(n => {
    const p = kind(n, 'pitch'); n.setAttribute('id', 'nt' + (++i)); if (!p) return;
    const ort = [...n.childNodes].filter(c => c.nodeType === 8).map(c => /imgpos: (-?[\d.]+), (-?[\d.]+)/.exec(c.data)).find(Boolean); if (ort && wie(+ort[1], +ort[2]) < UNSICHER) m.versch.add('nt' + i);
    m.noten.push({ id: 'nt' + i, k: txt(p, 'step') + (+txt(p, 'alter') || 0) + txt(p, 'octave') + txt(n, 'type') + (kind(n, 'dot') ? '.' : ''), x: ort ? +ort[1] : null, y: ort ? +ort[2] : null });
  });
  ordnen(doc);
  m.xmlId = new XMLSerializer().serializeToString(doc);
}
const zahl = m => m && m.noten ? m.noten.length : 0;
function kurz(s) {
  if (s.stand !== 'gelesen') return s.stand === 'abgebrochen' ? 'abgebrochen' : s.stand;
  const t = Math.round(s.sekunden || 0) + ' s'; if (!zahl(s.e)) return 'keine Noten gefunden · ' + t;
  return zahl(s.e) + ' Noten, ' + (s.e.versch.size ? s.e.versch.size + ' unsicher' : 'alle sicher') + ' · ' + t;
}
function listeZeigen() {
  $('liste-box').hidden = !seiten.length;
  $('liste').replaceChildren(...seiten.map(s => {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), k = document.createElement('span');
    n.className = 'n'; n.textContent = s.name; k.className = 's'; k.textContent = kurz(s);
    b.append(n, k); b.className = s === gewaehlt ? 'an' : ''; b.disabled = s.stand !== 'gelesen'; b.onclick = () => waehlen(s); li.append(b); return li;
  }));
}
async function waehlen(s) { gewaehlt = s; $('vergleich').hidden = false; $('v-titel').textContent = s.name; $('v-bild').src = s.bild; listeZeigen(); await notenZeigen(); }
async function notenZeigen() {
  const s = gewaehlt, m = s.e, box = $('v-noten');
  $('xml').disabled = $('ueb').disabled = !(m && m.xml); $('ueb').hidden = seiten.length < 2; $('v-info').textContent = kurz(s) + '.';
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
// ── Übergabe an Notator (Bereich «Klassisch») über die gemeinsame Ablage im Browser; unsichere Noten sind eingefärbt ──
// Jede Übergabe hat eine eigene Nummer und öffnet dafür einen neuen Notator-Tab; bereits offene Tabs bleiben unberührt.
const ABLAGE = 'notatorKlBlatt_';
const lesbar = () => seiten.filter(s => s.stand === 'gelesen' && (s.e || {}).xmlId);
function mitFarbe(m) {
  const doc = new DOMParser().parseFromString(m.xmlId, 'application/xml'); doc.querySelectorAll('note').forEach(n => { if (m.versch.has(n.getAttribute('id'))) n.setAttribute('color', '#D97A00'); n.removeAttribute('id'); [...n.childNodes].forEach(c => { if (c.nodeType === 8) c.remove(); }); });
  return new XMLSerializer().serializeToString(doc);
}
// Seitenbilder und Lage für «Liedtext lesen» in Notator: zu gross für localStorage, darum in der Browser-Datenbank (bleibt auf dem Gerät, höchstens 30 Tage)
function blattAblegen(liste) {
  return new Promise((ok, no) => {
    const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), r = indexedDB.open('notator-klassisch-blatt', 1); r.onupgradeneeded = () => r.result.createObjectStore('blatt'); r.onerror = () => no(r.error);
    r.onsuccess = () => { const d = r.result, t = d.transaction('blatt', 'readwrite'), o = t.objectStore('blatt'), c = o.openCursor();
      c.onsuccess = () => { const q = c.result; if (q) { if (!q.value || Date.now() - q.value.at > 30 * 864e5) q.delete(); q.continue(); } else o.put({ at: Date.now(), seiten: liste.map(s => ({ bild: s.blatt, lage: s.e.lage })) }, id); };
      t.oncomplete = () => { d.close(); ok(id); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; };
  });
}
async function uebergeben(liste, st) {
  st = st || $('ueb-stand'); if (uebergeben.laeuft) return; uebergeben.laeuft = true; st.hidden = false; st.textContent = 'Übergabe läuft …'; let blatt = '';
  if (liste.every(s => s.blatt && s.e.lage)) try { blatt = await blattAblegen(liste); } catch (e) { /* dann eben ohne Liedtext */ }
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10), ziel = '../#blatt=' + id;
  const roh = JSON.stringify({ at: Date.now(), blatt, seiten: seiten.length, name: liste[0].name.replace(/\.(pdf|png|jpe?g|webp)\b/i, '').replace(/ · S\. \d+$/, ''), xml: liste.map(s => mitFarbe(s.e)) });
  // Im eingebetteten Fenster geht das Blatt mit der Meldung: Es läuft in einem eigenen Prozess, der localStorage erst verzögert abgleicht
  if (eingebettet) { uebergeben.laeuft = false; st.textContent = 'An Notator übergeben.'; melden({ art: 'blatt', id, roh, rest: lesbar().length - liste.length }); return; }
  try { localStorage.setItem(ABLAGE + id, roh); }
  catch (e) { uebergeben.laeuft = false; st.textContent = 'Übergabe nicht möglich (' + e.message + '). Bitte «MusicXML speichern» und in Notator unter «Datei › MusicXML öffnen» einlesen.'; return; }
  const link = t => { const a = document.createElement('a'); a.href = ziel; a.target = '_blank'; a.textContent = 'Blatt in Notator öffnen'; st.replaceChildren(t + ' ', a); };
  if (window.open(ziel, '_blank')) st.textContent = 'Notator öffnet sich in einem neuen Tab …'; else link('Der Browser hat den neuen Tab nicht zugelassen.');
  // Abgeholt ist das Blatt, sobald der neue Tab es aus der Ablage genommen hat
  let n = 0; const uhr = setInterval(() => {
    let da = null; try { da = localStorage.getItem(ABLAGE + id); } catch (e) {} n++;
    if (!da) { clearInterval(uhr); uebergeben.laeuft = false; st.textContent = '✓ Übernommen: Das Stück ist in einem neuen Notator-Tab offen. Andere Tabs sind unverändert.'; }
    else if (n === 4) uebergeben.laeuft = false; else if (n === 30) link('Notator hat das Blatt noch nicht abgeholt.'); else if (n > 1200) clearInterval(uhr);
  }, 500);
}
$('ueb').onclick = () => uebergeben([gewaehlt], $('ueb-stand2'));
$('ueb-alle').onclick = () => uebergeben(lesbar());
$('xml').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([gewaehlt.e.xml], { type: 'application/vnd.recordare.musicxml+xml' }));
  a.download = gewaehlt.name.replace(/[^\wÀ-ÿ .-]+/g, '_') + '.musicxml'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
// ── Bericht (zum Lesen) und Protokoll (für die Fehlersuche; Notator legt es im eigenen Google Drive ab) ──
function geraet() { return { ua: navigator.userAgent, kerne: navigator.hardwareConcurrency || 0, gb: navigator.deviceMemory || 0, iso: self.crossOriginIsolated, bild: innerWidth + '×' + innerHeight, speicherMB: speicher ? Math.round(speicher / 1e6) : 0 }; }
function bericht() {
  const z = n => (n || 0).toFixed(1), g = geraet();
  const t = ['Notenleser · ' + new Date().toLocaleString('de-CH'), g.ua, 'Kerne ' + (g.kerne || '?') + (info ? ', ' + info.helfer + ' Helfer mit je ' + info.threads + ' Threads' : '') + ' · Arbeitsspeicher laut Browser ' + (g.gb ? '≥ ' + g.gb + ' GB' : 'unbekannt') + (g.speicherMB ? ', belegt ' + g.speicherMB + ' MB' : ''),
    info ? 'Grafikkarte: ' + (info.gpu ? 'benutzt' + (info.karte ? ' (' + info.karte + ')' : '') : 'nicht benutzt') + (info.gpuHinweis ? ' – ' + info.gpuHinweis.trim() : gpuLs() === 'aus' ? ' – ausgeschaltet' : '') : '', info ? 'Start: ' + z(info.sekunden) + ' s, geladen ' + Math.round(info.geladen / 1e6) + ' MB' + (info.gespeichert ? '' : ', NICHT gespeichert') : ''];
  seiten.filter(s => s.stand === 'gelesen' || s.stand === 'abgebrochen').forEach(s => {
    const m = s.e || {}; t.push('', s.name + (s.fehler ? ': ' + s.fehler : '')); if (!m.xml) { if (m.fehler) t.push('  Fehler: ' + m.fehler); return; }
    t.push('  ' + m.systeme + ' Systeme, ' + zahl(m) + ' Noten, ' + m.versch.size + ' unsicher, ' + z(s.sekunden) + ' s (Bild ' + z(m.zeiten.bild) + ', Suche ' + z(m.zeiten.segmentierung) + ', Ordnen ' + z(m.zeiten.systeme) + ', Lesen ' + z(m.zeiten.noten) + ')');
  });
  $('bericht').textContent = t.filter((x, i) => x || i > 4).join('\n'); $('bericht-box').hidden = false;
}
function protokollAblegen(sekunden) {
  const e = { at: Date.now(), art: 'lesen', geraet: geraet(), info, sekunden, seiten: seiten.filter(s => !s.alt).map(s => { const m = s.e || {}; return { name: s.name, stand: s.stand, fehler: s.fehler || m.fehler, fassung: m.fassung, sekunden: s.sekunden, zeiten: m.zeiten, mess: m.mess, systeme: m.systeme, guete: m.guete, noten: zahl(m), unsicher: m.versch && m.versch.size, xml: m.roh, sicher: m.sicher, lage: m.lage, ergaenzt: m.luecken, zeichen: m.zeichen, gruende: m.gruende, striche: m.strichZahl, rechnen: m.sekunden, verdeckt: s.verdeckt }; }) };
  const r = indexedDB.open('notator-klassisch-blatt', 1); r.onupgradeneeded = () => r.result.createObjectStore('blatt');
  r.onsuccess = () => { const d = r.result, o = d.transaction('blatt', 'readwrite').objectStore('blatt'), q = o.get('leser-log'); q.onsuccess = () => { const l = ((q.result || {}).l || []).slice(-2); l.push(e); o.put({ at: Date.now(), l }, 'leser-log'); }; o.transaction.oncomplete = () => { d.close(); try { localStorage.setItem('notatorKlLeserLog', String(e.at)); } catch (x) {} }; };
}
$('gpu').checked = gpuLs() !== 'aus' && gpuLs() !== 'versuch2'; $('gpu').disabled = !navigator.gpu;
$('gpu').onchange = () => { gpuSetz($('gpu').checked ? '' : 'aus'); if (!laeuft && worker) { worker.terminate(); worker = null; } };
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
