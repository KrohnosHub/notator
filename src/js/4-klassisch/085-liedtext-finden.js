// ── Klassisch 8b: Liedtext im gelesenen Blatt finden (reine Rechenfunktionen, ohne DOM) ──
// Der Notenleser liefert Seitenbild und Lage der Notensysteme. Hier: Textzeilen zwischen den Systemen suchen, gedruckte Wortteile
// orten und den gelesenen Text (KI, 087) auf die Noten verteilen. Die KI liest nur ab, was da steht; wohin eine Silbe gehört,
// ergibt sich aus der Lage im Bild. Längen in Linienabständen (u) des Systems.
// img: { w, h, a: Uint8Array (0 schwarz … 255) }, lage: [{ system, einheit, linien: [[x, yOben, yUnten]…], koepfe: [[x, y]…] }]
const KLT_DUNKEL = 160;
// Höhe einer Notenlinie an der Stelle x (i = 1 oberste, 2 unterste); Blätter liegen oft schief
function kltLinie(L, x, i) {
  const l = L.linien; if (x <= l[0][0]) return l[0][i]; for (let k = 1; k < l.length; k++) if (x <= l[k][0]) { const a = l[k - 1], b = l[k], t = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]); return a[i] + (b[i] - a[i]) * t; } return l[l.length - 1][i];
}
// Streifen parallel zur Linie i des Systems: Zeile 0 liegt um t0 (Pixel) neben der Linie
function kltStreifen(img, L, i, x0, x1, t0, h) {
  x0 = Math.max(0, Math.round(x0)); x1 = Math.min(img.w, Math.round(x1)); const w = Math.max(1, x1 - x0), a = new Uint8Array(w * h).fill(255);
  for (let x = 0; x < w; x++) { const y0 = Math.round(kltLinie(L, x0 + x, i) + t0); for (let y = 0; y < h; y++) { const yy = y0 + y; if (yy >= 0 && yy < img.h) a[y * w + x] = img.a[yy * img.w + x0 + x]; } }
  return { w, h, a, x0, L, i, t0 };
}
// zusammenhängende dunkle Flecken: [{ x0, x1, y0, y1, n }]
function kltFlecken(s) {
  // leicht weichzeichnen: gerasterte Buchstaben zerfallen sonst in Streifen
  const { w, h } = s, a = new Uint8Array(w * h).fill(255); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x, q = s.a; a[p] = (q[p] * 4 + 2 * (q[p - 1] + q[p + 1] + q[p - w] + q[p + w]) + q[p - w - 1] + q[p - w + 1] + q[p + w - 1] + q[p + w + 1]) >> 4; }
  const seen = new Uint8Array(w * h), out = [], st = [];
  for (let p = 0; p < w * h; p++) {
    if (seen[p] || a[p] >= KLT_DUNKEL) continue; const c = { x0: w, x1: 0, y0: h, y1: 0, n: 0 }; st.push(p); seen[p] = 1;
    while (st.length) { const q = st.pop(), x = q % w, y = (q - x) / w; c.n++; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const r = Y * w + X; if (!seen[r] && a[r] < KLT_DUNKEL) { seen[r] = 1; st.push(r); } } }
    out.push(c);
  }
  return out;
}
const kltMed = l => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
// Textzeilen in einem Streifen: [{ xh (Höhe der Kleinbuchstaben), basis, teile: Flecken der Zeile }] von oben nach unten
function kltZeilen(s, u, koepfe) {
  const kopf = c => koepfe.some(([x, y]) => { const X = x - s.x0, Y = y - kltLinie(s.L, x, s.i) - s.t0; return X >= c.x0 - 2 && X <= c.x1 + 2 && Y >= c.y0 - 2 && Y <= c.y1 + 2; });
  const C = kltFlecken(s).filter(c => { const b = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1; return c.n >= 4 && h <= 2.8 * u && b <= 9 * u && !(b > 2.5 * u && h < 0.6 * u) && !(h > 3.2 * b && h > 1.9 * u); }).filter(c => !kopf(c) || (c.x1 - c.x0) > 2.2 * u);
  const B = C.filter(c => c.y1 - c.y0 + 1 >= 0.42 * u && c.x1 - c.x0 + 1 >= 0.12 * u), rows = [];
  // Buchstaben stehen auf einer Grundlinie: Unterkanten häufen sich. Eine Häufung dicht bei einer gefundenen Zeile sind deren Unterlängen
  const weg = new Set();
  for (let k = 0; k < 24 && rows.length < 14; k++) {
    let best = null; const rest = B.filter(c => !weg.has(c)); if (rest.length < 4) break; const tol = 0.17 * u;
    for (const r of rest) { const l = rest.filter(c => Math.abs(c.y1 - r.y1) <= tol), br = l.reduce((n, c) => n + Math.min(2 * u, c.x1 - c.x0 + 1), 0); if (!best || br > best.br) best = { l, br }; }
    if (!best || best.l.length < 4 || best.br < 2.2 * u) break;
    const basis = kltMed(best.l.map(c => c.y1)), hs = best.l.map(c => c.y1 - c.y0 + 1).sort((a, b) => a - b), xh = hs[Math.floor(hs.length * 0.35)]; best.l.forEach(c => weg.add(c));
    if (xh < 0.42 * u || xh > 1.9 * u || rows.some(r => Math.abs(r.basis - basis) < 1.35 * Math.max(r.xh, xh))) continue;
    rows.push({ xh, basis, teile: [] });
  }
  // jeden Fleck der Zeile geben, in deren Buchstabenhöhe er liegt
  C.forEach(c => { const m = (c.y0 + c.y1) / 2; let b = null, bd = Infinity; rows.forEach(r => { const d = Math.abs(m - (r.basis - 0.6 * r.xh)) / r.xh; if (d < bd) { bd = d; b = r; } }); if (b && bd < 1.45 && c.y1 - c.y0 < 3 * b.xh) b.teile.push(c); });
  return rows.filter(r => r.teile.length >= 4 && r.teile.reduce((n, c) => n + c.x1 - c.x0 + 1, 0) >= 2.2 * u).sort((a, b) => a.basis - b.basis);
}
// Alle Textzeilen einer Seite. Zeile: { sys: Index des Notensystems, zu dessen Noten sie gehört, seite: 'u' darunter | 'o' darüber, nr (0 = nächste am System), … }
function kltSeite(img, lage) {
  const S = lage.map((L, i) => ({ L, i, u: L.einheit, x0: L.linien[0][0], x1: L.linien[L.linien.length - 1][0], t: kltMed(L.linien.map(q => q[1])), b: kltMed(L.linien.map(q => q[2])) })).sort((a, b) => a.t - b.t), out = [];
  const u = kltMed(S.map(s => s.u)), gleich = (a, b) => a && b && a.L.system === b.L.system;
  S.forEach((s, k) => {
    const nx = S.slice(k + 1).find(q => q.t > s.b && Math.min(q.x1, s.x1) - Math.max(q.x0, s.x0) > 4 * u);
    // Abstand zum nächsten System an jeder Stelle, sonst bis 28 Linienabstände (Strophen unter dem letzten System)
    let h = 28 * s.u; if (nx) { h = Infinity; for (let x = Math.max(s.x0, nx.x0); x <= Math.min(s.x1, nx.x1); x += 20) h = Math.min(h, kltLinie(nx.L, x, 1) - kltLinie(s.L, x, 2)); }
    h = Math.min(h, img.h - s.b) - 0.7 * s.u; if (h < 1.5 * s.u) return;
    const st = kltStreifen(img, s.L, 2, s.x0 - 1.5 * s.u, s.x1 + 1.5 * s.u, 0.35 * s.u, Math.round(h));
    let Z = kltZeilen(st, s.u, s.L.koepfe.concat(nx ? nx.L.koepfe : []));
    // unter dem letzten System nur Zeilen, die dicht aufeinander folgen (darunter stehen Quellenangaben)
    if (!nx) { let y = 0; Z = Z.filter(z => { const ok = z.basis - y < (y ? 3.2 : 7.5) * s.u && y >= 0; y = ok ? z.basis : -1; return ok; }); }
    let vorher = null; Z.forEach((z, j) => { const zr = Object.assign(z, { st, u: s.u, sys: s.i, seite: 'u', nr: j });
      // näher am nächsten Akkoladen-System als an diesem: gehört dorthin (Text über der Oberstimme)
      // Zeilen dicht untereinander (Strophen) bleiben zusammen
      if (nx && !gleich(s, nx)) { const ob = z.basis - z.xh, un = st.h - z.basis; if (vorher && z.basis - vorher.basis < 3.1 * Math.max(z.xh, vorher.xh) ? vorher.seite === 'o' : ob > 5 * s.u && un < 0.4 * ob) { zr.sys = nx.i; zr.seite = 'o'; } } vorher = zr;
      out.push(zr); });
  });
  const o = {}; out.filter(z => z.seite === 'o').reverse().forEach(z => { z.nr = o[z.sys] = (o[z.sys] == null ? 0 : o[z.sys] + 1); });
  out.forEach(z => { if (z.seite === 'u' && !z.nr) kltInitiale(img, z); });
  return out;
}
// Grosse Zier-Initiale links der ersten Textzeile («H|EUTE»): z.ini = Kasten in Seitenkoordinaten. Im Zeilenstreifen läge nur ein Stück von ihr
function kltInitiale(img, z) {
  const { u, st } = z, links = st.L.linien[0][0], T = z.teile.slice().sort((a, b) => a.x0 - b.x0), y = kltLinie(st.L, links, 2) + st.t0 + z.basis, x0 = Math.max(0, Math.round(links - 16 * u)), x1 = Math.min(img.w, Math.round(links + u)), y0 = Math.max(0, Math.round(y - 13 * u)), y1 = Math.min(img.h, Math.round(y + 13 * u)), w = x1 - x0, h = y1 - y0; if (w < 3 * u) return;
  const a = new Uint8Array(w * h); for (let r = 0; r < h; r++) a.set(img.a.subarray((y0 + r) * img.w + x0, (y0 + r) * img.w + x1), r * w);
  const c = kltFlecken({ w, h, a }).filter(c => { const b = c.x1 - c.x0 + 1, k = c.y1 - c.y0 + 1; return k >= 4 * u && k <= 12 * u && b >= 0.35 * k && b <= 1.6 * k && c.n > 0.12 * b * k && c.n < 0.75 * b * k && c.x0 > 1 && c.x1 < w - 2 && y0 + c.y0 < y - z.xh && y0 + c.y1 > y - 0.6 * z.xh; }).sort((p, q) => q.x1 - p.x1)[0]; if (!c) return;
  const ende = x0 + c.x1 - st.x0, rest = T.filter(t => (t.x0 + t.x1) / 2 > ende); if (!rest.length || rest[0].x0 - ende > 5 * u) return;   // muss dicht vor dem Text stehen
  z.ini = { x0: x0 + c.x0, x1: x0 + c.x1, y0: y0 + c.y0, y1: y0 + c.y1 };
  // für die Ortung der Silben so breit wie ein gewöhnlicher Grossbuchstabe
  const e = rest[0].x0 - 0.15 * z.xh; z.teile = [{ x0: e - 1.5 * z.xh, x1: e, y0: z.basis - 1.5 * z.xh, y1: z.basis, n: 9 }].concat(rest);
}

// ── Gedruckte Wortteile orten ──
// übliche Breite eines Zeichens (Serifenschrift, 1 = Höhe der Kleinbuchstaben)
function kltBreite(t) {
  let w = 0; for (const c of String(t).normalize('NFD')) w += /[\u0300-\u036f]/.test(c) ? 0 : /[ijl.,;:'’!|()]/.test(c) ? 0.62 : /[ftr\-]/.test(c) ? 0.78 : /[mwæœ]/.test(c) ? 1.75 : /[MWÆŒ]/.test(c) ? 2 : /[A-Z]/.test(c) ? 1.5 : /\s/.test(c) ? 0.55 : /[scez]/.test(c) ? 0.98 : 1.13; return w || 0.5;
}
// Text der Zeile → Wortteile: [{ t, hy: Trennstrich danach, wort: beginnt ein Wort }]
function kltTeile(text) {
  const out = []; String(text || '').replace(/(^|\s)[–—]\s*|[–—](?=\s|$)/g, ' ').replace(/[‐‑–—]/g, '-').replace(/\s+-\s*|\s*-\s+/g, '- ').split(/\s+/).filter(Boolean).forEach(w => {
    const cont = out.length && out[out.length - 1].hy; w.split('-').filter(Boolean).forEach((p, i, l) => out.push({ t: p, hy: i < l.length - 1 || (i === l.length - 1 && /-$/.test(w)), wort: !i && !cont })); });
  return out;
}
// jedem Wortteil seinen Platz im Bild geben: x0/x1 (Seitenkoordinaten). Rückgabe: mittlerer Fehler (0 = passt genau)
function kltOrten(zeile, teile) {
  const { xh, basis, st } = zeile, F = [];
  zeile.teile.slice().sort((a, b) => a.x0 - b.x0).forEach(c => { const l = F[F.length - 1], x1 = c.x1 + 1; if (l && c.x0 <= l.x1 - 0.1 * xh) { l.x1 = Math.max(l.x1, x1); l.y0 = Math.min(l.y0, c.y0); l.y1 = Math.max(l.y1, c.y1); } else F.push({ x0: c.x0, x1, y0: c.y0, y1: c.y1 }); });
  // Trennstrich: flach, in halber Höhe
  F.forEach(f => { const h = f.y1 - f.y0 + 1, m = (f.y0 + f.y1) / 2; f.strich = h <= 0.42 * xh && f.x1 - f.x0 <= 1.6 * xh && f.x1 - f.x0 >= 0.2 * xh && m > basis - 0.95 * xh && m < basis - 0.12 * xh; });
  const n = F.length, m = teile.length; if (!n || !m) return Infinity;
  const W = teile.map((t, j) => kltBreite(t.t) * (zeile.ini && !j && /^[A-ZÄÖÜ]{2,}/.test(t.t) ? 2 : 1)), sum = W.reduce((a, b) => a + b, 0); let s = xh * 0.95;
  let back = null, best = Infinity;
  for (let runde = 0; runde < 3; runde++) {
    const D = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(Infinity)), B = Array.from({ length: m + 1 }, () => new Int32Array(n + 1).fill(-1)), A = Array.from({ length: m + 1 }, () => new Int32Array(n + 1).fill(-1));
    const skip = (f, hy) => f.strich ? (hy ? 0 : 0.5) : 0.35 + 0.5 * Math.min(3, (f.x1 - f.x0) / xh);
    D[0][0] = 0; for (let i = 1; i <= n; i++) { D[0][i] = D[0][i - 1] + skip(F[i - 1], false); }
    for (let j = 1; j <= m; j++) {
      // Teil j liegt auf den Flecken a…i−1; vorher dürfen Flecken übersprungen werden (Striche, Schmutz)
      const w = W[j - 1] * s, vor = j > 1 && teile[j - 2].hy;
      const V = new Float64Array(n + 1).fill(Infinity), VF = new Int32Array(n + 1).fill(-1);   // V[a]: j−1 Teile fertig, bis a übersprungen
      for (let a = 0; a <= n; a++) { V[a] = D[j - 1][a]; VF[a] = a; if (a && V[a - 1] + skip(F[a - 1], vor) < V[a]) { V[a] = V[a - 1] + skip(F[a - 1], vor); VF[a] = VF[a - 1]; } }
      for (let a = 0; a < n; a++) { if (!(V[a] < Infinity)) continue; let gap = 0; const spalt = j > 1 && a > 0 ? (F[a].x0 - F[a - 1].x1) / xh : 1;
        const eng = spalt < 0.22 ? 0.9 : spalt < 0.34 ? 0.25 : 0;
        for (let i = a + 1; i <= n; i++) {
          if (i > a + 1) { const g = (F[i - 1].x0 - F[i - 2].x1) / xh; if (g > 0.3) gap += (g - 0.3) * 2.2; if (F[i - 1].strich) gap += 0.7; }
          const b = F[i - 1].x1 - F[a].x0; if (b > w * 2.2 + 2.5 * xh) break;
          const e = (b - w) / (0.35 * w + 0.6 * xh), c = V[a] + e * e + gap + eng + (i === a + 1 && F[a].strich ? 1.5 : 0) /* ein Trennstrich ist kein Wortteil */; if (c < D[j][i]) { D[j][i] = c; A[j][i] = a; B[j][i] = VF[a]; }
        } }
    }
    let end = -1, val = Infinity; for (let i = 1; i <= n; i++) { let c = D[m][i]; for (let k = i; k < n; k++) c += skip(F[k], teile[m - 1].hy); if (c < val) { val = c; end = i; } }
    if (end < 0) return Infinity; back = []; for (let j = m, i = end; j > 0; j--) { back.unshift([A[j][i], i]); i = B[j][i]; }
    const s2 = back.reduce((q, [a, i]) => q + F[i - 1].x1 - F[a].x0, 0) / sum; best = val / m; if (Math.abs(s2 / s - 1) < 0.02) break; s = Math.max(0.6 * xh, Math.min(1.4 * xh, s2));
  }
  // Strophennummern usw. gehören zur folgenden Silbe
  const nummern = () => { for (let j = teile.length - 2; j >= 0; j--) if (/^(\d+\.|[℣℟]\.?|[*†])$/.test(teile[j].t)) { teile[j + 1].t = teile[j].t + ' ' + teile[j + 1].t; teile[j + 1].wort = true; teile.splice(j, 1); } };
  back.forEach(([a, i], j) => { teile[j].x0 = F[a].x0 + st.x0; teile[j].x1 = F[i - 1].x1 + st.x0; });
  nummern(); return best;
}

// ── Noten: genaue Lage ──
// Die x-Angaben des Lesemodells sind auf rund ±30 Pixel genau, die Notenköpfe der Bildsuche genau: der Reihe nach zuordnen
function kltAusrichten(noten, koepfe, u) {
  const X = []; koepfe.map(k => k[0]).sort((a, b) => a - b).forEach(x => { const l = X[X.length - 1]; if (l && x - l.s < 0.9 * u) { l.x = (l.x * l.n + x) / (l.n + 1); l.n++; } else X.push({ s: x, x, n: 1 }); });
  const n = noten.length, m = X.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity)), W = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)); D[0][0] = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const v = D[i][j]; if (v === Infinity) continue; if (i < n && v + 1.6 < D[i + 1][j]) { D[i + 1][j] = v + 1.6; W[i + 1][j] = 1; } if (j < m && v + 0.7 < D[i][j + 1]) { D[i][j + 1] = v + 0.7; W[i][j + 1] = 2; }
    if (i < n && j < m) { const d = Math.abs(noten[i].x - X[j].x) / u, c = v + Math.min(d * d * 0.18, 1 + 0.13 * d) + (noten[i].lang ? 0.8 : 0); if (d < 9 && c < D[i + 1][j + 1]) { D[i + 1][j + 1] = c; W[i + 1][j + 1] = 3; } }
  }
  for (let i = n, j = m; i || j;) { const w = W[i][j]; if (w === 3) { noten[i - 1].x = X[j - 1].x; noten[i - 1].kopf = 1; i--; j--; } else if (w === 1) i--; else j--; }
  // ohne Kopf (z. B. Rezitationston): zwischen den Nachbarn halten
  noten.forEach((q, i) => { if (q.kopf) return; const a = noten.slice(0, i).reverse().find(z => z.kopf), b = noten.slice(i + 1).find(z => z.kopf); if (a) q.x = Math.max(q.x, a.x + u); if (b) q.x = Math.min(q.x, b.x - u); });
  return noten;
}

// ── Wortteile auf die Noten verteilen ──
// noten: [{ x, lang: Rezitationston möglich, cont: Fortsetzung eines Bogens }] nach x geordnet; vor: am Zeilenanfang klingt eine Note des
// vorigen Systems weiter. Ergebnis: ly je Note, vorlauf: Text, der noch zur letzten Note des vorigen Systems gehört
// einfache Trennung nach Sprechsilben (höchstens max Teile): der letzte Mitlaut vor einem Selbstlaut beginnt die neue Silbe
function kltSilben(w, max) {
  const out = [], V = 'aeiouyäöüáéíóúàèìòùæœ', v = c => V.indexOf(c.toLowerCase()) >= 0; let a = 0, voll = v(w[0] || '');
  for (let i = 1; i < w.length - 1 && out.length < max - 1; i++) { if (v(w[i])) { voll = true; continue; } let j = i; while (j < w.length && !v(w[j])) j++; if (j >= w.length || !/[a-zäöüß]/i.test(w[j])) break; if (!voll) { i = j; continue; }
    let c = j - 1; if (c > i && /(sch|ch|ck|ph|th|qu)$/i.test(w.slice(i, j))) c = j - (/sch$/i.test(w.slice(i, j)) ? 3 : 2); out.push(w.slice(a, c)); a = c; i = j; voll = true; }
  out.push(w.slice(a)); return out;
}
const kltAnhaengen = (a, t) => (a ? (/-$/.test(a) && !t.wort ? a.slice(0, -1) : a + ' ') : '') + t.t + (t.hy ? '-' : '');
function kltVerteilen(teile, noten, u, vor, koepfe) {
  const n = noten.length, ly = Array(n).fill(''); if (!teile.length) return { ly, vorlauf: '', fehler: 0 };
  if (!n) return { ly, vorlauf: teile.reduce(kltAnhaengen, ''), fehler: vor ? 0 : 9 };
  // Eine Silbe steht mittig unter ihrer Note, ein längerer Text beginnt bei ihr
  const kosten = (t, k) => { const x = noten[k].x, b = t.x1 - t.x0, c = (t.x0 + t.x1) / 2, l = t.x0 - 0.6 * u, r = Math.min(c, t.x0 + 3 * u) + 0.5 * u, d0 = x < l ? l - x : x > r ? x - r : 0, d = noten[k].kopf ? d0 : Math.max(0, d0 - (noten[k].lang ? 6 : 2) * u); return (d / u) * (d / u) * 0.35 + 0.06 * Math.min(6, Math.abs(x - (b > 5 * u ? t.x0 + u : c)) / u) + (noten[k].cont ? 0.8 : 0); };
  // Ein Wort ohne gedruckten Trennstrich über mehreren Noten (Zierschrift «HEUTE»): nach Silben teilen
  teile = [].concat(...teile.map(t => { const q = noten.filter(z => z.kopf && !z.lang && !z.cont && z.x > t.x0 - 0.8 * u && z.x < t.x1 + 0.5 * u).length, v = /^((?:\d+\.|[℣℟]\.?|[*†])\s+)?(.*)$/.exec(t.t), s = q > 1 ? kltSilben(v[2], q) : [v[2]]; if (s.length < 2) return [t]; s[0] = (v[1] || '') + s[0]; const W = s.map(kltBreite), S = W.reduce((a, b) => a + b, 0); let x = t.x0; return s.map((p, i) => { const b = (t.x1 - t.x0) * W[i] / S, o = { t: p, hy: i < s.length - 1 || t.hy, wort: !i && t.wort, x0: x, x1: x + b }; x += b; return o; }); }));
  const m = teile.length;
  // Zustand 0 = Vorlauf, k + 1 = Note k
  const D = Array.from({ length: m }, () => new Float64Array(n + 1).fill(Infinity)), P = Array.from({ length: m }, () => new Int32Array(n + 1).fill(-1));
  const leer = [0, 0]; noten.forEach((q, k) => { leer[k + 2] = leer[k + 1] + (q.cont ? 0 : 0.35); });   // leer[k+1]: Noten vor k ohne Silbe
  for (let j = 0; j < m; j++) {
    const frei = teile[j].x1 < noten[0].x - (noten[0].lang && !noten[0].kopf ? 7 : 0.3) * u ? (vor ? ((koepfe || []).some(q => q[0] > teile[j].x0 - 0.5 * u && q[0] < teile[j].x1 + 0.5 * u) ? 1.5 : 0.12) : Infinity) : Infinity;
    D[j][0] = j ? D[j - 1][0] + frei : frei + 0.3; P[j][0] = 0;
    for (let k = 1; k <= n; k++) {
      const c = kosten(teile[j], k - 1); if (!j) { D[j][k] = c + leer[k]; continue; }
      // weiteres Wort auf derselben Note (Rezitation)
      const lang = noten[k - 1].lang, weit = D[j - 1][k] + (teile[j].wort ? (lang ? 0.15 : 0.9) : (lang ? 0.9 : 2.2)) + (lang ? 0 : 0.35 * Math.max(0, (teile[j].x0 - teile[j - 1].x1) / u - 2)) /* weit weg vom vorigen Wort: gehört nicht mehr zu dieser Note */; if (weit < D[j][k]) { D[j][k] = weit; P[j][k] = k; }
      for (let q = 0; q < k; q++) { const v = D[j - 1][q] + c + leer[k] - leer[q + 1]; if (v < D[j][k]) { D[j][k] = v; P[j][k] = q; } }
    }
  }
  let k = -1, val = Infinity; for (let q = 0; q <= n; q++) { const v = D[m - 1][q] + leer[n + 1] - leer[q + 1]; if (v < val) { val = v; k = q; } }
  const an = Array(m); for (let j = m - 1; j >= 0; j--) { an[j] = k; k = P[j][k]; }
  // Silbe auf der Fortsetzung eines Bogens, dessen Anfang leer ist: gehört an den Anfang
  const voll = new Set(an); an.forEach((k, j) => { let a = k; while (a > 1 && noten[a - 1].cont) a--; if (a < k && a > 0) { let frei = true; for (let q = a; q < k; q++) if (voll.has(q)) frei = false; if (frei) { for (let i = 0; i < m; i++) if (an[i] === k) an[i] = a; voll.add(a); } } });
  let vorlauf = ''; teile.forEach((t, j) => { if (an[j]) ly[an[j] - 1] = kltAnhaengen(ly[an[j] - 1], t); else vorlauf = kltAnhaengen(vorlauf, t); });
  return { ly, vorlauf, fehler: val / m };
}
