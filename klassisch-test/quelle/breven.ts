// Vergleicht die gelesenen Zeichen eines Notensystems mit dem Bild:
// 1. Rezitationstöne (Brevis, gedruckt als Kasten |▭|) kennt das Lesemodell kaum – es rät einen Ton oder lässt sie aus. Der Kasten ist im Bild
//    sicher zu finden, seine Höhe ergibt den Ton.
// 2. Notenköpfe ohne gelesene Note zeigen, dass das Modell etwas ausgelassen hat. Bei mehreren liest worker.ts das System nochmals; was dann noch
//    fehlt, wird nach der Lage der Köpfe als Viertel ergänzt und gilt als unsicher (Handschrift und Schmutz ergeben meist nur einzelne Köpfe).
// Längen in Linienabständen u; Höhen von der obersten Linie abwärts.
import { EncodedSymbol } from './homrly/src/vocabulary.js'
export type Bild = { w: number; h: number; d: Uint8Array }
export type Lage = { system: number; einheit: number; linien: number[][]; koepfe: number[][] }
// sicher = kleinste Wahrscheinlichkeit von Wert, Ton, Vorzeichen; wert = nur die des Notenwerts; zweifel = Grund, warum die Note trotz passender Köpfe zu prüfen ist
export type Zeichen = { s: EncodedSymbol; sicher: number; wert?: number; zweifel?: string }
export type Brevis = { x: number; hoehen: number[]; unklar?: boolean }

// oberste Linie an der Stelle x, aus der Mitte des Systems gerechnet (genauer als der gemessene Rand)
const oben = (L: Lage, x: number) => {
  const l = L.linien, m = (q: number[]) => (q[1]! + (q[2] ?? q[1]! + 4 * L.einheit)) / 2 - 2 * L.einheit; if (x <= l[0]![0]!) return m(l[0]!)
  for (let k = 1; k < l.length; k++) if (x <= l[k]![0]!) { const a = l[k - 1]!, b = l[k]!, t = b[0] === a[0] ? 0 : (x - a[0]!) / (b[0]! - a[0]!); return m(a) + (m(b) - m(a)) * t }
  return m(l[l.length - 1]!)
}
const DUNKLER = 1.25
/** Kästen der Rezitationstöne: zwei gleich hohe senkrechte Striche, dazwischen dicke Querbalken. Ein Kasten = ein Ton oder zwei im Terzabstand. */
export function brevenFinden(b: Bild, L: Lage): Brevis[] {
  // zweiter Durchgang für überschriebene Kästen: Gekritzel zwischen den Strichen darf sie nicht zu einem Fleck verbinden
  const A = suchen(b, L, false); return A.concat(suchen(b, L, true).filter((q) => !A.some((p) => Math.abs(p.x - q.x) < 2.2 * L.einheit))).sort((p, q) => p.x - q.x)
}
function suchen(b: Bild, L: Lage, streng: boolean): Brevis[] {
  const u = L.einheit, x0 = Math.max(0, Math.round(L.linien[0]![0]! + 3 * u)), x1 = Math.min(b.w, Math.round(L.linien[L.linien.length - 1]![0]! + u)), t0 = Math.round(-5 * u), h = Math.round(14 * u), w = x1 - x0
  if (w < 5 * u || u < 7) return []
  const a = new Uint8Array(w * h)
  for (let x = 0; x < w; x++) { const y0 = Math.round(oben(L, x0 + x)) + t0; for (let y = 0; y < h; y++) { const yy = y0 + y; if (yy >= 0 && yy < b.h && b.d[yy * b.w + x0 + x]! < 150) a[y * w + x] = 1 } }
  type Strich = { x0: number; x1: number; a: number; e: number }
  const S: Strich[] = []
  for (let x = 0; x < w; x++) {   // zwei Spalten zusammen: leicht schräge Striche wechseln die Spalte
    let v = -1, luecke = 0
    for (let y = 0; y <= h; y++) {
      if (y < h && (a[y * w + x] || (x + 1 < w && a[y * w + x + 1]))) { if (v < 0) v = y; luecke = 0; continue }
      if (v < 0 || (++luecke < 2 && y < h)) continue
      const e = y - luecke, n = e - v + 1
      if (n >= 1.3 * u && n <= 6.6 * u) {
        const s = S.find((q) => x - q.x1 <= 1 && Math.min(q.e, e) - Math.max(q.a, v) > 0.7 * (streng ? Math.max : Math.min)(q.e - q.a, e - v))
        if (s) { s.x1 = x; s.a = Math.min(s.a, v); s.e = Math.max(s.e, e) } else S.push({ x0: x, x1: x, a: v, e })
      }
      v = -1; luecke = 0
    }
  }
  const D = S.filter((q) => q.x1 - q.x0 + 1 <= 0.55 * u), F: { x: number; hoehen: number[]; guete: number }[] = []
  for (const p of D) for (const q of D) {
    const b2 = q.x0 - p.x1
    if (b2 < 1.3 * u || b2 > 2.1 * u || Math.abs(p.a - q.a) > 0.4 * u || Math.abs(p.e - q.e) > 0.4 * u) continue
    const an = (p.a + q.a) / 2, en = (p.e + q.e) / 2, hh = (en - an) / u, x = x0 + (p.x0 + q.x1) / 2
    // Anteil dunkler Punkte je Zeile zwischen den Strichen
    const teil = (y: number, von: number, bis: number) => { let n = 0; for (let x = von; x < bis; x++) n += a[y * w + x] || 0; return n / Math.max(1, bis - von) }
    const Z = new Float32Array(h); for (let y = Math.max(0, Math.round(an - u)); y <= Math.min(h - 1, en + u); y++) Z[y] = teil(y, p.x1 + 2, q.x0 - 1)
    // Balken um Zeile y: dickster dunkler Streifen, dicker als dick·u → seine Mitte
    const balken = (y: number, spiel: number, dick: number) => { let b = 0, wo = -1; for (let k = Math.round(y - spiel * u), r = 0; k <= y + spiel * u + 1; k++) { if (k <= y + spiel * u && (Z[k] || 0) > 0.75) r++; else { if (r > b) { b = r; wo = k - 1 - (r - 1) / 2 } r = 0 } } return b >= Math.max(2, dick * u) ? wo : -1 }
    const hohl = (y: number) => { let n = 0; for (let k = Math.round(y - 0.18 * u); k <= y + 0.18 * u; k++) if ((Z[k] || 0) < 0.4) n++; return n >= 0.12 * u }
    // Ein Ton mit Mitte m: Balken je 0.4 u darüber und darunter
    const einzeln = (m: number) => {
      const o = balken(m - 0.4 * u, 0.3, 0.1), t = balken(m + 0.4 * u, 0.3, 0.1); if (o < 0 || t < 0 || t - o < 0.5 * u || t - o > 1.05 * u || !hohl((o + t) / 2) && !hohl(o + 0.25 * (t - o)) && !hohl(t - 0.25 * (t - o))) return null
      // Zwischen zwei Linien könnten die Linien selbst die Balken sein: dann muss es zwischen den Strichen deutlich dunkler sein als daneben
      const links = Math.max(0, p.x0 - 1 - Math.round(u)); let innen = 0, aussen = 0; for (let y = Math.round(o - 0.25 * u); y <= t + 0.25 * u; y++) { innen += Z[y] || 0; aussen += teil(y, links, p.x0 - 1) }
      return innen > DUNKLER * aussen ? (o + t) / 2 : null
    }
    const melde = (ms: number[], guete: number) => F.push({ x, hoehen: ms.map((m) => (m + t0) / u), guete })
    if (streng && (hh < 2.4 || hh > 3.2)) continue
    if (hh > 1.5 && hh < 2.35) { const m = einzeln((an + en) / 2); if (m !== null) melde([m], Math.abs(hh - 1.9)) }
    else if (hh > 2.4 && hh < 3.2) {
      // Terz: gemeinsamer dicker Balken in der Mitte; eine Hälfte darf überschrieben sein
      const m = balken((an + en) / 2, 0.5, 0.25)
      if (m >= 0 && balken(m - 0.9 * u, 0.35, 0.1) >= 0 && balken(m + 0.9 * u, 0.35, 0.1) >= 0 && (hohl(m - 0.5 * u) || hohl(m + 0.5 * u))) melde([m - 0.5 * u, m + 0.5 * u], Math.abs(hh - 2.75))
      else {
        // überschrieben: eine Hälfte sauber, die andere fast schwarz → Mitte aus dem äusseren Balken der sauberen Hälfte
        for (const r of [-1, 1]) {
          const c = (an + en) / 2, au = balken(c + 0.9 * r * u, 0.35, 0.1); if (au < 0 || !hohl(c + 0.5 * r * u)) continue
          const M = au - 0.9 * r * u; let d = 0, n = 0; for (let y = Math.round(M - (r < 0 ? 0 : 0.8 * u)); y <= M + (r < 0 ? 0.8 * u : 0); y++) { d += Z[y] || 0; n++ }
          if (d > 0.6 * n && Math.abs(M - c) < 0.35 * u && balken(M, 0.5, 0.25) >= 0) melde([M - 0.5 * u, M + 0.5 * u], 1)
        }
      }
    } else if (hh > 3.4 && hh < 6.5) {
      // Quinte bis Oktave mit durchgehenden Strichen: je ein Kasten an den Enden
      const o = einzeln(an + 0.95 * u), t = einzeln(en - 0.95 * u); if (o !== null && t !== null) melde([o, t], 0)
    }
  }
  // Kästen übereinander (Oktave, Quinte) gehören zusammen; doppelt Gefundenes nur einmal
  const aus: Brevis[] = []
  F.sort((p, q) => q.hoehen.length - p.hoehen.length || p.guete - q.guete).forEach((f) => {
    const [ld, lf] = linienBei(b, L, f.x), genau = f.hoehen.map((y) => 2 + (y * u - 2 * u - ld) / (u * lf)), unklar = genau.some((y) => Math.abs(y - Math.round(y * 2) / 2) > 0.18), hs = genau.map((y) => Math.round(y * 2) / 2).filter((y) => y >= -3 && y <= 7), g = aus.find((q) => Math.abs(q.x - f.x) < 1.2 * u)
    if (!hs.length) return
    if (!g) aus.push(unklar ? { x: f.x, hoehen: hs, unklar } : { x: f.x, hoehen: hs }); else if (hs.every((y) => g.hoehen.every((z) => Math.abs(z - y) > 1.1))) g.hoehen.push(...hs)
  })
  aus.forEach((q) => q.hoehen.sort((p, r) => r - p))
  return aus.sort((p, q) => p.x - q.x)
}

/** Köpfe auf grauem Grund (Schatten am Blattrand, Leuchtstift) weglassen: dort findet die Bilderkennung Notenköpfe, wo keine sind. */
export function ohneSchatten(b: Bild, L: Lage): Lage {
  const r = Math.round(1.2 * L.einheit), G = L.koepfe.map(([kx, ky]) => {
    let n = 0, g = 0
    for (let y = Math.max(0, Math.round(ky! - r)); y <= Math.min(b.h - 1, ky! + r); y++) for (let x = Math.max(0, Math.round(kx! - r)); x <= Math.min(b.w - 1, kx! + r); x++) { n++; const v = b.d[y * b.w + x]!; if (v > 90 && v < 215) g++ }
    return g / Math.max(1, n)
  }), s = [...G].sort((p, q) => p - q), grenze = Math.max(0.2, 2.2 * (s[s.length >> 1] || 0))   // an 11 Seiten: Köpfe höchstens 0.26 (Mitte 0.15), Schatten ab 0.24 (Mitte 0.08)
  // Fotografierte Seite: Das ganze Papier ist grau. Ein klar gedruckter Kopf (viel Schwarz – auch der Rand eines hohlen –, daneben hell) zählt trotzdem; Schatten und Leuchtstift sind grau
  const klar = ([kx, ky]: number[]) => {
    const u = L.einheit; let schwarz = 0, nk = 0; const rand = [0, 0], nr = [0, 0]
    for (let y = -1.2 * u; y <= 1.2 * u; y++) for (let x = -1.3 * u; x <= 1.3 * u; x++) {
      const X = Math.round(kx! + x), Y = Math.round(ky! + y); if (X < 0 || Y < 0 || X >= b.w || Y >= b.h) continue; const v = b.d[Y * b.w + X]!
      if (Math.abs(x) <= 0.6 * u && Math.abs(y) <= 0.42 * u) { if (v < 100) schwarz++; nk++ } else if (Math.abs(x) > 0.9 * u) { if (v > 150) rand[x > 0 ? 1 : 0]!++; nr[x > 0 ? 1 : 0]!++ }
    }
    return nk > 0 && schwarz > 0.33 * nk && [0, 1].every((i) => nr[i]! > 0 && rand[i]! > 0.5 * nr[i]!)   // daneben darf ein Vorzeichen stehen
  }
  return { ...L, koepfe: L.koepfe.filter((k, i) => G[i]! < grenze || klar(k)) }
}

type Gruppe = { von: number; bis: number; x: number; lang: boolean }
const istNote = (z: Zeichen) => z.s.rhythm.startsWith('note') && !!z.s.imageCoordinates
/** Akkorde der Zeichenfolge: Noten, zwischen denen «chord» steht. */
function gruppen(z: Zeichen[]): Gruppe[] {
  const G: Gruppe[] = []
  for (let i = 0; i < z.length; i++) {
    if (!istNote(z[i]!)) continue
    let j = i; const xs = [z[i]!.s.imageCoordinates![0]]
    while (z[j + 1]?.s.rhythm === 'chord' && z[j + 2] && !/^(clef|key|time|barline)/.test(z[j + 2]!.s.rhythm)) { j += 2; if (istNote(z[j]!)) xs.push(z[j]!.s.imageCoordinates![0]) }
    G.push({ von: i, bis: j, x: xs.reduce((a, b) => a + b, 0) / xs.length, lang: /^note_[01](\.|$)/.test(z[i]!.s.rhythm) }); i = j
  }
  return G
}
type Paar = { g: number; o: number }
/** Wo liegen die fünf Linien bei x wirklich? [Verschiebung in Bildpunkten, Verhältnis des Linienabstands]. Am Zeilenende biegen sie sich im Scan, und der Abstand schwankt um einige Prozent; ohne Ausgleich sähe das wie ein anderer Ton aus. */
function linienBei(b: Bild, L: Lage, x: number): [number, number] {
  const u = L.einheit, t = oben(L, x), P: [number, number][] = []; for (let d = 0.95 * u; d <= 2.8 * u; d++) for (const q of [Math.round(x - d), Math.round(x + d)]) if (q >= 0 && q < b.w) P.push([q, oben(L, q) + 2 * u])
  let best: [number, number] = [0, 1], wert = -1
  for (let f = 0.92; f <= 1.081; f += 0.02) for (let d = -0.4 * u; d <= 0.4 * u; d += 0.5) {
    let n = 0; for (const [q, m] of P) for (let k = -2; k <= 2; k++) { const y = Math.round(m + d + k * u * f); if (y >= 0 && y < b.h) n += 255 - b.d[y * b.w + q]! }
    n *= 1 - 0.15 * Math.abs(d) / u - 0.6 * Math.abs(f - 1); if (n > wert) { wert = n; best = [d, f] }
  }
  return best
}
/** Höhe eines Kopfs in Linienabständen, an den Linien neben ihm gemessen; die übliche Abweichung der Kopfmitten auf diesem System ist abgezogen. */
function messer(bild: Bild, P: Paar[], O: Platz[], H: number[][], L: Lage): (k: number[]) => number {
  const u = L.einheit, merk = new Map<number, [number, number]>(), an = (x: number) => { const k = Math.round(x / 4) * 4; if (!merk.has(k)) merk.set(k, linienBei(bild, L, k)); return merk.get(k)! }
  const roh = (k: number[]) => { const [d, f] = an(k[0]!); return 2 + (k[1]! - oben(L, k[0]!) - 2 * u - d) / (u * f) }, D: number[] = []
  P.forEach((p) => { const o = O[p.o]!; if (!o.b && H[p.g]!.length === o.k.length) o.k.forEach((k, i) => D.push(roh(k) - H[p.g]![i]!)) }); D.sort((a, b) => a - b)
  const m = Math.max(-0.2, Math.min(0.2, D[D.length >> 1] || 0)); return (k) => roh(k) - m
}
/** Gelesene Akkorde und Gedrucktes (Köpfe, Kästen) der Reihe nach zuordnen. Die x-Angaben des Lesemodells streuen stark; gleiche Tonhöhe wiegt deshalb mehr als kleiner Abstand. */
function zuordnen(G: Gruppe[], O: { x: number; b: boolean; hoehen: number[] }[], u: number, H: number[][]): Paar[] {
  const n = G.length, m = O.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity)), W = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)); D[0]![0] = 0
  const kosten = (i: number, j: number) => {
    const g = G[i]!, o = O[j]!, d = Math.abs(g.x - o.x) / u, h = H[i]!; if (d > (h.join() === o.hoehen.join() ? 25 : 14)) return Infinity
    const ton = !h.length ? 0.3 : h.join() === o.hoehen.join() ? 0 : Math.min(1, 0.2 + 0.4 * h.reduce((a, y) => a + Math.min(...o.hoehen.map((z) => Math.abs(z - y))), 0) / h.length)
    return Math.min(d * d * 0.12, 0.6 + (ton ? 0.12 : 0.04) * d) + (g.lang === o.b ? 0 : 0.7) + (o.b ? 0 : ton)
  }
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const v = D[i]![j]!; if (v === Infinity) continue
    if (i < n && v + 1.6 < D[i + 1]![j]!) { D[i + 1]![j] = v + 1.6; W[i + 1]![j] = 1 }
    if (j < m && v + 1.3 < D[i]![j + 1]!) { D[i]![j + 1] = v + 1.3; W[i]![j + 1] = 2 }
    if (i < n && j < m) { const c = v + kosten(i, j); if (c < D[i + 1]![j + 1]!) { D[i + 1]![j + 1] = c; W[i + 1]![j + 1] = 3 } }
  }
  const P: Paar[] = []; for (let i = n, j = m; i || j;) { const w = W[i]![j]; if (w === 3) { P.unshift({ g: --i, o: --j }) } else if (w === 1) i--; else j-- }
  return P
}
const LINIE: Record<string, number> = { G: 4 * 7 + 4, F: 3 * 7 + 3, C: 4 * 7 }, KREUZ = 'FCGDAEB'
/** Ton auf einer Höhe (0 = oberste Linie, 0.5 = Zwischenraum darunter …), nach Schlüssel und Vorzeichnung. */
function ton(schluessel: string, tonart: number, hoehe: number): [string, string] | null {
  const m = /^clef_([GFC])([1-5])/.exec(schluessel); if (!m) return null
  const s = LINIE[m[1]!]! + 2 * (5 - +m[2]!) - Math.round(hoehe * 2), n = 'CDEFGAB'[((s % 7) + 7) % 7]!, o = Math.floor(s / 7); if (o < 0 || o > 9) return null
  return [n + o, tonart > 0 && KREUZ.indexOf(n) < tonart ? '#' : tonart < 0 && KREUZ.indexOf(n) >= 7 + tonart ? 'b' : '_']
}
const vorne = (z: Zeichen[], t: string) => z.find((q) => q.s.rhythm.startsWith(t))?.s.rhythm || ''
/** Umkehrung von ton: Höhe eines gelesenen Tons in diesem System (NaN ohne Schlüssel). */
function hoeheVon(schluessel: string, p: string): number {
  const m = /^clef_([GFC])([1-5])/.exec(schluessel), t = /^([A-G])(\d)$/.exec(p); return m && t ? (LINIE[m[1]!]! + 2 * (5 - +m[2]!) - 'CDEFGAB'.indexOf(t[1]!) - 7 * +t[2]!) / 2 : NaN
}
/** Eine kleine 8 am Schlüssel, die nur einzelne Systeme der Seite haben sollen, ist verlesen (Leuchtstift, Schmutz). Die Zeichen nennen den geschriebenen Ton, die Oktave macht allein der Schlüssel. */
export function oktavschluessel(alle: Zeichen[][]): number {
  const erster = (z: Zeichen[]) => z.find((q) => q.s.rhythm.startsWith('clef'))?.s.rhythm || '', mit = alle.filter((z) => /_8v[ab]$/.test(erster(z))); let n = 0
  for (const z of mit) {
    const c = erster(z), glatt = c.slice(0, 7); if (alle.filter((q) => erster(q) === glatt).length < 2 * alle.filter((q) => erster(q) === c).length) continue
    n++; z.forEach((q) => { if (q.s.rhythm === c) q.s.rhythm = glatt })
  }
  return n
}
/** Steht am Anfang des Systems kein Schlüssel? Dann ist zwischen den Linien dort nichts gedruckt, bis die erste Note kommt. */
export function ohneSchluessel(b: Bild, L: Lage): boolean {
  const u = L.einheit, x0 = L.linien[0]![0]!; let n = 0
  // der gemessene Systemanfang liegt manchmal etwas zu weit rechts
  const ende = Math.min(x0 + 2.2 * u, ...L.koepfe.map((k) => k[0]! - 1.1 * u)); if (ende < x0) return false
  for (let x = Math.round(x0 - 3 * u); x <= ende; x++) { const o = oben(L, x); for (const s of [0.5, 1.5, 2.5, 3.5]) for (let y = Math.round(o + (s - 0.22) * u); y <= o + (s + 0.22) * u; y++) if (dunkelBei(b, x, y)) n++ }
  return n < 0.12 * u * u
}
/**
 * Manche Drucke setzen Schlüssel und Vorzeichnung nur ins erste System. Das Lesemodell rät dann für jedes weitere einen Schlüssel – die Töne stimmen nicht mehr.
 * Hier gilt der Schlüssel des gleichen Systems der vorigen Akkolade weiter. S: gelesene Systeme mit ihrer Nummer in lage. Gibt die Zahl der geänderten Systeme zurück.
 */
export function schluesselErben(S: { z: Zeichen[]; i: number }[], b: Bild, lage: Lage[]): number {
  const T = S.filter((x) => x.i >= 0 && x.z.length).sort((p, q) => lage[p.i]!.linien[0]![1]! - lage[q.i]!.linien[0]![1]!); let zahl = 0
  const platz = (i: number) => { const g = lage.map((_, k) => k).filter((k) => lage[k]!.system === lage[i]!.system).sort((p, q) => lage[p]!.linien[0]![1]! - lage[q]!.linien[0]![1]!); return [g.indexOf(i), g.length] as const }
  T.forEach((x, n) => {
    if (!n || !ohneSchluessel(b, lage[x.i]!)) return
    const [p, g] = platz(x.i), v = T.slice(0, n).reverse().find((q) => { const [a, c] = platz(q.i); return a === p && c === g }); if (!v) return
    const neu = vorne(v.z, 'clef'), alt = vorne(x.z, 'clef'), art = (z: Zeichen[]) => +(/^keySignature_(-?\d)/.exec(vorne(z, 'keySignature'))?.[1] ?? 0), kn = art(v.z), ka = art(x.z); if (!neu || !alt || (neu === alt && kn === ka)) return
    x.z.forEach((q) => {
      if (q.s.rhythm.startsWith('note')) {
        const y = hoeheVon(alt, q.s.pitch), war = isNaN(y) ? null : ton(alt, ka, y), t = isNaN(y) ? null : ton(neu, kn, y); if (!t || !war) return
        q.s.pitch = t[0]; if (q.s.lift === war[1]) q.s.lift = t[1]
      } else if (q.s.rhythm === alt) q.s.rhythm = neu; else if (q.s.rhythm.startsWith('keySignature')) q.s.rhythm = 'keySignature_' + kn
    })
    zahl++
  })
  return zahl
}
/** Bögen ohne Gegenstück entfernen (sie reichten sonst bis zum nächsten Bogenende). Am Zeilenrand dürfen sie offen sein: dort geht der Bogen weiter. */
export function bogenPaare(z: Zeichen[]) {
  // eigene Zählung: eben Ergänztes hat noch keine Lage im Bild
  const G: { von: number; bis: number }[] = []; z.forEach((q, i) => { if (!q.s.rhythm.startsWith('note')) return; if (z[i - 1]?.s.rhythm === 'chord' && G.length) G[G.length - 1]!.bis = i; else G.push({ von: i, bis: i }) })
  type G2 = { von: number; bis: number }; const hat = (g: G2, t: string) => z.slice(g.von, g.bis + 1).some((q) => (q.s.slur || '').includes(t))
  const weg = (g: G2, t: string) => z.slice(g.von, g.bis + 1).forEach((q) => { if ((q.s.slur || '').includes(t)) q.s.slur = q.s.slur.split('_').filter((p) => p && p !== t).join('_') || '_' })
  let auf = -1
  G.forEach((g, i) => {
    if (hat(g, 'slurStop')) { if (auf < 0 && i > 1) weg(g, 'slurStop'); auf = -1 }
    if (hat(g, 'slurStart')) { if (auf >= 0) weg(G[auf]!, 'slurStart'); auf = i }
  })
  if (auf >= 0 && auf < G.length - 2) weg(G[auf]!, 'slurStart')
}
/** Ausgleichsgerade Bild → Systembild. */
function gerade(P: [number, number][]): ((v: number) => number) | null {
  const n = P.length; if (n < 2) return null
  const mx = P.reduce((a, p) => a + p[0], 0) / n, my = P.reduce((a, p) => a + p[1], 0) / n, xx = P.reduce((a, p) => a + (p[0] - mx) ** 2, 0); if (xx < 1) return null
  const k = P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / xx; return (v) => my + k * (v - mx)
}
type Platz = { x: number; b: boolean; i: number; hoehen: number[]; k: number[][] }   // k = Köpfe [x, y], unterster zuerst
/** Notenköpfe ohne gelesene Note (luecken) und gelesene Akkorde ohne Gedrucktes (zuviel). */
export const spalten = (L: Lage, B: Brevis[]): number[] => abgleichen([], L, B).O.map((o) => o.x)
export function abgleichen(z: Zeichen[], L: Lage, B: Brevis[]): { G: Gruppe[]; O: Platz[]; P: Paar[]; H: number[][]; luecken: number[]; zuviel: number } {
  const u = L.einheit, X: { s: number; x: number; k: number[][] }[] = []
  L.koepfe.filter((k) => !B.some((b) => Math.abs(b.x - k[0]!) < 1.5 * u)).sort((a, b) => a[0]! - b[0]!).forEach((k) => { const l = X[X.length - 1]; if (l && (k[0]! - l.s < 1.35 * u || (k[0]! - l.s < 1.75 * u && l.k.some((q) => Math.abs(q[1]! - k[1]!) < 0.3 * u)))) {   // gleich hoch dicht nebeneinander: Einklang zweier Stimmen
      l.k.push(k); l.x = l.k.reduce((a, q) => a + q[0]!, 0) / l.k.length } else X.push({ s: k[0]!, x: k[0]!, k: [k] }) })
  const O: Platz[] = X.map((q) => ({ x: q.x, b: false, i: -1, k: q.k.sort((a, b) => b[1]! - a[1]!), hoehen: q.k.map((k) => Math.round(((k[1]! - oben(L, k[0]!)) / u) * 2) / 2).sort((a, b) => b - a).filter((h, i, l) => !i || h !== l[i - 1]) }))
    .concat(B.map((b, i) => ({ x: b.x, b: true, i, k: [], hoehen: b.hoehen }))).sort((a, b) => a.x - b.x)
  const clef = vorne(z, 'clef'), G = gruppen(z), H = G.map((g) => z.slice(g.von, g.bis + 1).filter(istNote).map((q) => hoeheVon(clef, q.s.pitch)).filter((h) => !isNaN(h)).sort((a, b) => b - a).filter((h, i, l) => !i || h !== l[i - 1])), P = zuordnen(G, O, u, H), da = new Set(P.map((p) => p.o))
  // Echte Lücke: so viele Köpfe übereinander wie auf dem System üblich, nicht dicht neben einer gelesenen Note, nicht am Rand
  const zahl = O.filter((o, i) => !o.b && da.has(i)).map((o) => o.hoehen.length).sort((a, b) => a - b), ueblich = zahl.length ? zahl[zahl.length >> 1]! : 1, x0 = L.linien[0]![0]!, x1 = L.linien[L.linien.length - 1]![0]!
  const luecken = O.map((_, i) => i).filter((i) => { const o = O[i]!; return !o.b && !da.has(i) && o.hoehen.length >= Math.max(ueblich, zahl.length > 3 ? 1 : 2) && o.x > x0 + 4 * u && o.x < x1 - 1.5 * u && !O.some((q, j) => da.has(j) && Math.abs(q.x - o.x) < 1.7 * u) && o.hoehen.every((h) => h > -3.6 && h < 7.6) })
  return { G, O, P, H, luecken, zuviel: G.length - P.length }
}
// homrly merkt sich die Dauer eines Zeichens: mit dem Wert zurücksetzen
const viertel = (q: Zeichen) => { q.s.rhythm = 'note_4'; (q.s as unknown as { duration: unknown }).duration = undefined }
/** Zwei Köpfe übereinander stehen mindestens eine Terz (einen Linienabstand) auseinander. Liegen sie näher, hat die Bilderkennung sie nicht sauber getrennt: ihre Höhe beweist nichts. */
const verklebt = (K: number[][], u: number) => K.some((k, i) => K.some((q, j) => j > i && Math.abs(q[0]! - k[0]!) < 0.4 * u && Math.abs(q[1]! - k[1]!) > 0.3 * u && Math.abs(q[1]! - k[1]!) < 0.82 * u))
/** Gefüllter Kopf ohne Hals: das kann nur eine Viertel (Choralsatz ohne Hälse) sein. */
function halslos(b: Bild, u: number, K: number[][], nurGefuellt = false): boolean {
  const dunkel = (x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && b.d[Math.round(y) * b.w + Math.round(x)]! < 150
  const bei = (x: number, y: number) => (x >= 0 && y >= 0 && x < b.w && y < b.h ? b.d[Math.round(y) * b.w + Math.round(x)]! : 255)
  for (const k of K) { let n = 0, g = 0; for (let y = -0.25 * u; y <= 0.25 * u; y++) for (let x = -0.3 * u; x <= 0.3 * u; x++) { n++; if (dunkel(k[0]! + x, k[1]! + y)) g++ } if (g < 0.8 * n) return false }
  if (nurGefuellt) return true
  const y0 = K[K.length - 1]![1]!, y1 = K[0]![1]!, mx = K.reduce((a, k) => a + k[0]!, 0) / K.length
  // Hals: durchgehender Strich, der mindestens 2.2 Linienabstände ab Kopfmitte reicht (Bogenenden sind kürzer)
  for (let x = Math.round(mx - 0.9 * u); x <= mx + 0.9 * u; x++) {
    const grau = (y: number) => bei(x, y) < 190 || bei(x + 1, y) < 190
    const lauf = (y: number, r: number) => { let l = 0; while (l < 4 * u && (grau(y) || grau(y + r) || grau(y + 2 * r))) { y += r; l++ } return l }   // dünne Hälse sind im Scan oft gestrichelt
    if (lauf(y0, -1) > 2.2 * u || lauf(y1, 1) > 2.2 * u) return false
  }
  return true
}
/** Steht links vom Kopf ein Vorzeichen? Alle drei Zeichen haben einen senkrechten Strich von mindestens 1.5 Linienabständen. */
function zeichenLinks(b: Bild, u: number, k: number[]): boolean {
  for (let x = Math.round(k[0]! - 2.4 * u); x < k[0]! - 0.65 * u; x++) {
    let l = 0; for (let y = Math.round(k[1]! - 2 * u); y <= k[1]! + 2 * u; y++) { if (x >= 0 && y >= 0 && y < b.h && (b.d[y * b.w + x]! < 150 || b.d[y * b.w + x + 1]! < 150)) { if (++l >= 1.5 * u) return true } else l = 0 }
  }
  return false
}
/** Langer senkrechter Strich links vom Kopf, der über das Notensystem hinausreicht (Atem- und Gliederungszeichen von Hand). */
function strichVonHand(b: Bild, L: Lage, k: number[]): boolean {
  const u = L.einheit, y0 = Math.round(oben(L, k[0]!) - 3 * u), y1 = Math.round(oben(L, k[0]!) + 7 * u), dunkel = (x: number, y: number) => x >= 0 && y >= 0 && x + 1 < b.w && y < b.h && (b.d[y * b.w + x]! < 170 || b.d[y * b.w + x + 1]! < 170)
  for (let x = Math.round(k[0]! - 3 * u); x < k[0]! - 0.65 * u; x++) {
    // leicht schräg: je Zeile darf der Strich eine Spalte wandern
    let l = 0, von = 0, xx = x, luecke = 0
    for (let y = y0; y <= y1; y++) {
      const d = [0, -1, 1].find((q) => dunkel(xx + q, y)); if (d !== undefined) { if (!l) von = y; xx += d; l = y - von + 1; luecke = 0; if (l >= 3.6 * u && (von < oben(L, k[0]!) - 0.7 * u || y > oben(L, k[0]!) + 4.7 * u)) return true } else if (!l || ++luecke > 2) { l = 0; xx = x; luecke = 0 }
    }
  }
  return false
}
/** Zahl der Berichtigungen fürs Protokoll. */
export type Berichtigt = { doppelt: number; ton: number; wert: number; einzeln: number; zeichen: number; hand: number }
/** Gelesenes nach dem Bild berichtigen, wo die Köpfe verlässlich gefunden sind: doppelt Gelesenes weg, falsche Tonhöhen, falsche Notenwerte halsloser Köpfe, x-Lage. Ändert die Zeichen. */
export function berichtigen(z: Zeichen[], bild: Bild, L: Lage, B: Brevis[], alle: number[][], zahl: Berichtigt, neben: number[] = []): Zeichen[] {
  const { G, O, P, H } = abgleichen(z, L, B), u = L.einheit, clef = vorne(z, 'clef'), key = +(/^keySignature_(-?\d)/.exec(vorne(z, 'keySignature'))?.[1] ?? 0)
  const gleich = P.filter((p) => H[p.g]!.join() === O[p.o]!.hoehen.join() || O[p.o]!.b).length
  if (G.length < 3 || P.length < 0.7 * G.length || gleich < 0.75 * P.length) return z
  const N = (g: Gruppe) => z.slice(g.von, g.bis + 1).filter(istNote), messen = messer(bild, P, O, H, L)
  const ueblich = P.filter((p) => !O[p.o]!.b).map((p) => O[p.o]!.k.length).sort((a, b) => a - b), viele = ueblich.length > 2 && ueblich[ueblich.length >> 1]! > 1 && ueblich.filter((n) => n === 1).length <= Math.max(1, 0.2 * ueblich.length)
  const fx = gerade(z.filter(istNote).map((q) => [q.s.imageCoordinates![0], q.s.coordinates![0]] as [number, number])), gesetzt: [number, string][] = [], weg = new Set<number>(), mehr: [number, Zeichen[]][] = []
  // Köpfe im anderen System der Akkolade (neben) ohne Gegenstück hier: dort ist ein Kopf verdeckt (Pfeil, Gekritzel) – ein scheinbar überzähliger Akkord gehört dorthin
  const paarig = O.filter((o) => neben.some((x) => Math.abs(x - o.x) < 1.3 * u)).length >= 0.7 * O.length, verdeckt = paarig ? neben.filter((x) => !O.some((o) => Math.abs(o.x - x) < 1.6 * u)) : []
  const gedruckt = P.map((p) => O[p.o]!).filter((o) => !o.b && (!viele || o.k.length > 1)), anteil = gedruckt.filter((o) => halslos(bild, u, o.k)).length / Math.max(1, gedruckt.length), ohneHals = anteil >= 0.6   // Satz ohne Notenhälse (Psalmodie)
  G.forEach((g, i) => {
    const p = P.find((q) => q.g === i)
    if (!p) {
      const vor = [...P].reverse().find((q) => q.g < i), nach = P.find((q) => q.g > i), v = verdeckt.findIndex((x) => (!vor || x > O[vor.o]!.x) && (!nach || x < O[nach.o]!.x))
      if (v >= 0) { const x = verdeckt.splice(v, 1)[0]!; if (fx) N(g).forEach((q) => { q.s.coordinates = new Float32Array([fx(x), q.s.coordinates![1]!]); q.zweifel = 'verdeckt' }); if (g.lang) for (let k = g.von; k <= g.bis; k++) if (z[k]!.s.rhythm.startsWith('note')) viertel(z[k]!); return }
      // einzelne Note, wo sonst Doppelgriffe stehen und auch das andere System nichts hat: von Hand
      if (ohneHals && viele && paarig && N(g).length === 1 && neben.every((x) => P.some((q) => Math.abs(O[q.o]!.x - x) < 1.6 * u))) { weg.add(g.von); zahl.hand++; return }
      // doppelt gelesen oder erfunden – ausser dort steht ein Kopf, der wegen Leuchtstift oder Schatten nicht mitzählt
      if (alle.some((k) => Math.abs(k[0]! - g.x) < 2.5 * u && H[i]!.some((y) => Math.abs(messen(k) - y) < 0.4) && !O.some((o) => o.k.some((q) => Math.abs(q[0]! - k[0]!) < 1 && Math.abs(q[1]! - k[1]!) < 0.5 * u)) && !B.some((b) => Math.abs(b.x - k[0]!) < 1.5 * u))) return
      for (let k = g.von; k <= g.bis; k++) weg.add(k); if (z[g.von - 1]?.s.rhythm.startsWith('rest')) weg.add(g.von - 1); zahl.doppelt++; return
    }
    const o = O[p.o]!; if (o.b) return
    const n = N(g), h = o.k.map(messen), eng = verklebt(o.k, u), sauber = h.map((y) => !eng && Math.abs(y - Math.round(y * 2) / 2) < 0.18), ss = [...n].sort((a, b) => hoeheVon(clef, b.s.pitch) - hoeheVon(clef, a.s.pitch))
    const setzen = (q: Zeichen, y: number) => { const t = ton(clef, key, Math.round(y * 2) / 2); if (!t) return; q.s.pitch = t[0]; q.s.lift = t[1]; q.sicher = Math.min(q.sicher, 0.5); zahl.ton++ }
    if (h.length === 2 && n.length === 1 && Math.abs(h[0]! - h[1]!) < 0.3 && Math.abs(h[0]! - hoeheVon(clef, n[0]!.s.pitch)) < 0.4) {   // Einklang: zwei Köpfe, ein gelesener Ton
      const q = n[0]!; mehr.push([g.bis, [{ s: new EncodedSymbol('chord'), sicher: 1 }, { s: new EncodedSymbol(q.s.rhythm, q.s.pitch, q.s.lift, '_', '_', q.s.position, new Float32Array([fx ? fx(o.x) : q.s.coordinates![0]!, q.s.coordinates![1]!])), sicher: q.sicher, wert: q.wert }]]); zahl.ton++
    }
    else if (n.length === h.length) { const alleSchief = n.length > 1 && ss.every((q, k) => sauber[k] && Math.abs(h[k]! - hoeheVon(clef, q.s.pitch)) > 0.3); ss.forEach((q, k) => { const y = hoeheVon(clef, q.s.pitch), d = Math.abs(h[k]! - y); if ((d > 0.4 || isNaN(y) || alleSchief) && sauber[k]) setzen(q, h[k]!) }) }   // isNaN: Note erkannt, aber ohne Ton gelesen
    // weniger Töne gelesen, als Köpfe dastehen: fehlende aus dem Bild – wenn keiner passt oder hier wie sonst auf dem System ein Doppelgriff steht
    else if (sauber.every((x) => x) && h.length > n.length) {
      const frei = h.filter((v) => !H[p.g]!.some((y) => Math.abs(v - y) < 0.3)), falsch = ss.filter((q) => !h.some((v) => Math.abs(v - hoeheVon(clef, q.s.pitch)) < 0.3))
      if (falsch.length === ss.length || (!falsch.length && viele && h.length === ueblich[ueblich.length >> 1])) frei.forEach((y, k) => {
        const t = ton(clef, key, Math.round(y * 2) / 2), q = ss[0]!; if (!t) return; zahl.ton++
        if (falsch[k]) { falsch[k]!.s.pitch = t[0]; falsch[k]!.s.lift = t[1]; falsch[k]!.sicher = 0.3 }
        else mehr.push([g.bis, [{ s: new EncodedSymbol('chord'), sicher: 1 }, { s: new EncodedSymbol(q.s.rhythm, t[0], t[1], '_', '_', q.s.position, new Float32Array([fx ? fx(o.x) : q.s.coordinates![0]!, q.s.coordinates![1]!])), sicher: 0.3 }]])
      })
    }
    // einzelner Kopf zwischen lauter Doppelgriffen, und das andere System hat dort nichts: von Hand dazugeschrieben
    if (ohneHals && viele && paarig && o.k.length === 1 && n.length === 1 && !neben.some((x) => Math.abs(x - o.x) < 1.6 * u)) { weg.add(g.von); zahl.hand++; return }
    // Vorzeichen gelesen, wo keines steht: es gilt die Vorzeichnung – ausser ein früheres Zeichen im Takt wirkt noch
    ss.forEach((q, j) => {
      const t = /^([A-G])\d$/.exec(q.s.pitch)?.[1]; if (!t || n.length !== o.k.length) return
      const norm = key > 0 && KREUZ.indexOf(t) < key ? '#' : key < 0 && KREUZ.indexOf(t) >= 7 + key ? 'b' : '_'; if (q.s.lift === norm) return
      // Satz ohne Hälse hat keine durchgehenden Taktstriche: ein langer Strich links ist von Hand, und was daneben wie ein Vorzeichen aussieht, wohl auch
      if (ohneHals && strichVonHand(bild, L, o.k[j]!)) { q.s.lift = norm; q.zweifel = 'Vorzeichen'; zahl.zeichen++; return }
      if (zeichenLinks(bild, u, o.k[j]!)) { if (q.sicher < 0.75) q.zweifel = 'Vorzeichen'; gesetzt.push([z.indexOf(q), q.s.pitch]); return }
      const takt = z.slice(0, z.indexOf(q)).map((r) => /barline|repeat/.test(r.s.rhythm)).lastIndexOf(true); if (gesetzt.some((r) => r[0]! > takt && r[1] === q.s.pitch)) return
      q.s.lift = norm; zahl.zeichen++
    })
    // einzelner Kopf zwischen lauter Doppelgriffen: oft Handschrift – aber nicht, wenn er einen Hals hat (zwei selbständige Stimmen auf einem System)
    if (viele && o.k.length === 1 && n.length === 1 && (ohneHals || halslos(bild, u, o.k))) { n[0]!.zweifel = 'einzeln'; zahl.einzeln++ }
    // fast alles halslos: dann ist auch hier kein Hals, sondern ein Bogen im Weg
    if (n.some((q) => q.s.rhythm !== 'note_4') && ohneHals && halslos(bild, u, o.k, anteil >= 0.8)) { zahl.wert++; for (let k = g.von; k <= g.bis; k++) { const q = z[k]!; if (q.s.rhythm.startsWith('note')) { viertel(q); q.s.slur = (q.s.slur || '').split('_').filter((t) => t && !t.startsWith('beam')).join('_') || '_' } } mehr.forEach((m) => { if (m[0] === g.bis) m[1].forEach((q) => { if (q.s.rhythm.startsWith('note')) viertel(q) }) }) }
    if (fx) { const x = fx(o.x); n.forEach((q) => { q.s.coordinates = new Float32Array([x, q.s.coordinates![1]!]) }) }
  })
  const aus: Zeichen[] = []; z.forEach((q, i) => { if (!weg.has(i)) aus.push(q); mehr.forEach((m) => { if (m[0] === i) aus.push(...m[1]) }) })
  return aus
}
/** Setzt Rezitationstöne und ausgelassene Noten nach dem Bild ein; gibt die neue Zeichenfolge zurück (oder die alte, wenn nichts zu tun ist). */
export function ergaenzen(z: Zeichen[], L: Lage, B: Brevis[], alleKoepfe: number[][] = L.koepfe): Zeichen[] {
  const { G, O, P, luecken } = abgleichen(z, L, B)
  // Leere Strecken (der Rezitationston der vorigen Zeile klingt weiter): dort erfindet das Modell gern ganze Noten. Weit und breit kein Kopf → weg
  const erfunden = P.length >= 0.5 * G.length ? G.filter((g, i) => !P.some((p) => p.g === i) && !alleKoepfe.some((k) => Math.abs(k[0]! - g.x) < 3.5 * L.einheit) && !B.some((b) => Math.abs(b.x - g.x) < 3.5 * L.einheit)) : []
  if (!B.length && !luecken.length && !erfunden.length) return z
  const clef = vorne(z, 'clef'), key = +(/^keySignature_(-?\d)/.exec(vorne(z, 'keySignature'))?.[1] ?? 0)
  const mit = z.filter(istNote), fy = gerade(mit.map((q) => [q.s.imageCoordinates![1] - oben(L, q.s.imageCoordinates![0]), q.s.coordinates![1]] as [number, number])), fx = gerade(mit.map((q) => [q.s.imageCoordinates![0], q.s.coordinates![0]] as [number, number])), wo = mit[0]?.s.position || z.find((q) => /^(rest|clef)/.test(q.s.rhythm))?.s.position || 'upper'
  const neu = (b: Platz): Zeichen[] | null => {
    const t = b.hoehen.map((y) => ton(clef, key, y)); if (t.some((q) => !q)) return null
    return t.flatMap((q, i) => {
      const c = new Float32Array([fx ? fx(b.x) : 0, fy ? fy(b.hoehen[i]! * L.einheit) : 128]), n: Zeichen = { s: new EncodedSymbol(b.b ? 'note_1' : 'note_4', q![0], q![1], '_', '_', wo, c), sicher: b.b ? 0.97 : 0.3 }
      return i ? [{ s: new EncodedSymbol('chord'), sicher: 1 }, n] : [n]
    })
  }
  const weg = new Map<number, { bis: number; statt: Zeichen[] }>(), ein = new Map<number, Zeichen[]>()
  erfunden.forEach((g) => weg.set(g.von, { bis: g.bis, statt: [] }))
  O.forEach((o, j) => {
    if (!o.b && !luecken.includes(j)) return; const n = neu(o); if (!n) return; const p = P.find((q) => q.o === j)
    if (p) { const g = G[p.g]!; weg.set(g.von, { bis: g.bis, statt: n }); return }
    // nicht gelesen: nach dem nächsten zugeordneten Akkord davor, sonst vor den ersten Akkord danach; eine Pause an dieser Stelle war der Kasten
    const v = [...P].reverse().find((q) => q.o < j), d = P.find((q) => q.o > j), nach = v ? G[v.g]!.bis + 1 : d ? G[d.g]!.von : z.length, ende = d ? G[d.g]!.von : z.length
    let r = -1; for (let i = nach; i < ende; i++) if (z[i]!.s.rhythm.startsWith('rest')) { r = i; break }
    if (r >= 0 && !weg.has(r)) weg.set(r, { bis: r, statt: n }); else ein.set(nach, (ein.get(nach) || []).concat(n))
  })
  const aus: Zeichen[] = []; for (let i = 0; i <= z.length; i++) { const e = ein.get(i); if (e) aus.push(...e); if (i === z.length) break; const w = weg.get(i); if (w) { aus.push(...w.statt); i = w.bis } else aus.push(z[i]!) }
  return aus
}

/** Anteil heller Punkte im Innern eines Kopfs: gefüllte 0–0.15, hohle ab 0.4 (an 11 Seiten gemessen; dazwischen gerastert oder klein gedruckt). */
function hell(b: Bild, u: number, kx: number, ky: number): number {
  let n = 0, l = 0
  for (let y = Math.round(ky - 0.3 * u); y <= ky + 0.3 * u; y++) for (let x = Math.round(kx - 0.4 * u); x <= kx + 0.4 * u; x++) {
    if (((x - kx) / (0.42 * u)) ** 2 + ((y - ky) / (0.32 * u)) ** 2 > 1 || x < 0 || y < 0 || x >= b.w || y >= b.h) continue
    n++; if (b.d[y * b.w + x]! > 150) l++
  }
  return n ? l / n : 1
}
/**
 * Was ist unsicher? Die Wahrscheinlichkeit des Lesemodells sagt darüber wenig: Es zweifelt an richtigen Tönen und ist bei falschen sicher. Deshalb entscheidet
 * das Bild: Stehen genau diese Köpfe auf genau diesen Höhen, ist der Ton bestätigt; widerspricht das Bild oder fehlt ein Gegenstück, ist er zu prüfen.
 * Zuletzt aufrufen, auf der fertigen Zeichenfolge. Gibt die Gründe zurück ([x, Grund]).
 */
export function beurteilen(z: Zeichen[], bild: Bild, L: Lage, B: Brevis[], neben: number[] = [], takt: Set<Zeichen> = new Set()): [number, string][] {
  const { G, O, P, H } = abgleichen(z, L, B), u = L.einheit, clef = vorne(z, 'clef'), key = +(/^keySignature_(-?\d)/.exec(vorne(z, 'keySignature'))?.[1] ?? 0), gruende: [number, string][] = []
  if (!G.length) return gruende
  const gleich = P.filter((p) => H[p.g]!.join() === O[p.o]!.hoehen.join()).length, verlaesslich = P.length >= 0.7 * G.length && gleich >= 0.75 * P.length
  const messen = messer(bild, P, O, H, L)
  const gedruckt = P.map((p) => O[p.o]!).filter((o) => !o.b), ohneHals = gedruckt.filter((o) => halslos(bild, u, o.k)).length >= 0.6 * Math.max(1, gedruckt.length)
  const mitPaar = P.filter((p) => neben.some((x) => Math.abs(x - O[p.o]!.x) < 1.6 * u)).length, paarig = P.length > 2 && mitPaar >= 0.7 * P.length
  G.forEach((g, i) => {
    const n = z.slice(g.von, g.bis + 1).filter(istNote), p = P.find((q) => q.g === i), o = p && O[p.o]!
    const melde = (q: Zeichen[], grund: string) => { q.forEach((x) => { x.sicher = Math.min(x.sicher, 0.5) }); gruende.push([Math.round(o ? o.x : g.x), grund]) }
    if (!o) { melde(n, 'kein Kopf'); return }
    const ss = [...n].sort((a, b) => hoeheVon(clef, b.s.pitch) - hoeheVon(clef, a.s.pitch))
    if (!o.b && g.lang && ohneHals) { melde(n, 'Kasten nicht gefunden'); return }
    if (o.b) { if (H[i]!.join() === o.hoehen.join() && !B[o.i]!.unklar) n.forEach((q) => { q.sicher = 0.97 }); else melde(n, 'Kasten'); return }
    if (verklebt(o.k, u) && o.k.length === n.length) { n.forEach((q) => { if (q.zweifel || q.sicher < 0.6) melde([q], q.zweifel || 'Lesung') }); return }
    // Jeder gelesene Ton braucht einen Kopf auf seiner Höhe; ein Einklang darf sich einen teilen. Übersehene Köpfe (zusammengedruckt) im Bild nachprüfen
    const ks = o.k.map((k) => ({ k, h: messen(k) })), kopf = ss.map((q) => { const y = hoeheVon(clef, q.s.pitch); return ks.filter((t) => Math.abs(t.h - y) <= 0.3).sort((a, b) => Math.abs(a.h - y) - Math.abs(b.h - y))[0] }), frei = ks.filter((t) => !kopf.includes(t))
    const ganz = kopf.every((t) => t), ueblich = gedruckt.map((q) => q.hoehen.length).sort((a, b) => a - b)   // alles Gelesene steht da, dazu ein Strich von Hand über der Note: kein Zweifel
    if (frei.length && !(ganz && n.length === ueblich[ueblich.length >> 1] && n.length > 1) && !(o.k.length === n.length && ganz)) { melde(kopf.every((t) => t) ? n : ss.filter((_, k) => !kopf[k]), kopf.every((t) => t) ? 'Kopf zuviel' : 'Höhe'); if (kopf.every((t) => t)) return }
    ss.forEach((q, k) => {
      const hohl = /^note_[012](\.|$)/.test(q.s.rhythm)
      if (!kopf[k]) {
        if (frei.length) return
        if (!hohl && hell(bild, u, o.x, oben(L, o.x) + hoeheVon(clef, q.s.pitch) * u) < 0.1) { /* Kopf ist da */ } else { if (q.sicher < 0.75) melde([q], 'Kopf fehlt'); return }
      }
      if (q.zweifel) { melde([q], q.zweifel); return }
      const t = q.s.pitch[0]!, norm = key > 0 && KREUZ.indexOf(t) < key ? '#' : key < 0 && KREUZ.indexOf(t) >= 7 + key ? 'b' : '_', l = kopf[k] ? hell(bild, u, kopf[k]!.k[0]!, kopf[k]!.k[1]!) : 0
      if (hohl ? l < 0.15 : l > 0.4) { melde([q], 'Wert'); return }
      if (!verlaesslich) { if (q.sicher < 0.6) melde([q], 'Lesung'); return }
      // Ton bestätigt; der Wert ist es ohne Hälse auch, sonst gilt die Wahrscheinlichkeit des Lesemodells für den Wert
      if (ohneHals && q.s.rhythm === 'note_4') q.sicher = 0.95; else if (q.wert !== undefined) q.sicher = q.s.lift === norm ? q.wert : Math.min(q.wert, Math.max(q.sicher, 0.6))
      if (q.sicher < 0.6 && kopf[k] && takt.has(q) && (hohl ? l > 0.3 : l < 0.2)) q.sicher = 0.8   // gefüllt bzw. hohl wie gelesen, und der Takt geht auf
      if (q.sicher < 0.6) gruende.push([Math.round(o.x), 'Wert unklar'])
    })
    // Noten mit Hals sind keine Handschrift: die Stimmen bewegen sich dort verschieden
    if (paarig && (ohneHals || halslos(bild, u, o.k)) && !neben.some((x) => Math.abs(x - o.x) < 1.6 * u)) melde(n, 'nur in einem System')
  })
  return gruende
}
/** Länge eines Notenwerts in Ganzen (NaN = unbekannt, etwa Vorschläge). */
function laenge(rh: string): number { const m = /^(?:note|rest)_(\d+)(\.*)$/.exec(rh); if (!m) return NaN; const n = +m[1]!; return (n ? 1 / n : 2) * (2 - 0.5 ** m[2]!.length) }
/**
 * Zweifel nur am Notenwert («Wert unklar») räumt der Takt aus: Ergeben alle Werte zusammen genau die Taktlänge, die auf der Seite üblich ist, stimmt auch dieser.
 * Gilt nur für Takte, in denen alle Noten eines Akkords gleich lang sind (sonst ist die Summe mehrdeutig). Z: alle Systeme der Seite. Gibt die bestätigten Zeichen zurück.
 */
export function takteBestaetigen(Z: Zeichen[][]): Set<Zeichen> {
  const T: { summe: number; z: Zeichen[] }[] = [], ok = new Set<Zeichen>()
  Z.forEach((z) => {
    let summe = 0, l: Zeichen[] = [], gut = true, vor = NaN; const ende = () => { if (l.length) T.push({ summe: gut ? Math.round(summe * 960) : -1, z: l }); summe = 0; l = []; gut = true }
    z.forEach((q, i) => {
      const r = q.s.rhythm; if (/^(barline|repeat|doublebar|bolddouble|voltaS)/.test(r)) { ende(); return } if (!/^(note|rest)/.test(r)) return
      const d = laenge(r); l.push(q); if (isNaN(d)) { gut = false; return }
      if (z[i - 1]?.s.rhythm === 'chord') { if (d !== vor) gut = false; return } summe += d; vor = d
    }); ende()
  })
  const n = new Map<number, number>(); T.forEach((t) => n.set(t.summe, (n.get(t.summe) || 0) + 1)); const [soll, zahl] = [...n].filter(([s]) => s > 0).sort((a, b) => b[1] - a[1])[0] || [0, 0]
  if (zahl < 4 || zahl < 0.5 * T.filter((t) => t.summe > 0).length) return ok   // ohne festen Takt sagt die Summe nichts
  T.forEach((t) => { if (t.summe === soll) t.z.forEach((q) => ok.add(q)) }); return ok
}
/** Das andere System der Akkolade (−1 = keines). homr fasst manchmal mehrere Akkoladen zu einem System zusammen; dann gehören je zwei aufeinanderfolgende zusammen. */
export function partner(lage: Lage[], i: number): number {
  const g = lage.map((_, k) => k).filter((k) => lage[k]!.system === lage[i]!.system).sort((a, b) => lage[a]!.linien[0]![1]! - lage[b]!.linien[0]![1]!), n = g.indexOf(i)
  return g.length < 2 || g.length % 2 ? (g.length === 2 ? g[1 - n]! : -1) : g[n ^ 1]!
}
/** Gedruckte Striche: 'voll' über alle fünf Linien, 'halb' von der zweiten bis zur vierten, 'klein' kurz an der obersten Linie (Gliederung ohne Taktart). */
export type Strich = { x: number; art: 'voll' | 'halb' | 'klein'; frei: boolean }
const dunkelBei = (b: Bild, x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && b.d[y * b.w + x]! < 150
// Tinte neben der Stelle x in den Zwischenräumen (dort stören die Notenlinien nicht), von r0 bis r1 Linienabständen Entfernung
const RAUM = { voll: [0.5, 1.5, 2.5, 3.5], halb: [0.5, 1.5, 2.5, 3.5], klein: [-0.5, 0.5] }
const tinte = (b: Bild, L: Lage, x: number, stufen: number[], r0: number, r1: number) => { const u = L.einheit, o = oben(L, x); let n = 0, g = 0; for (const s of stufen) for (let y = Math.round(o + (s - 0.2) * u); y <= o + (s + 0.2) * u; y++) for (const r of [-1, 1]) for (let k = r0 * u; k <= r1 * u; k++) { g++; if (dunkelBei(b, Math.round(x + r * k), y)) n++ } return n / g }
/**
 * Striche eines Notensystems im Bild. Das Lesemodell setzt ans Zeilenende immer einen Taktstrich und hält auch kurze oder von Hand gezogene Striche dafür.
 * ab = hinter Schlüssel und Vorzeichnung. frei = links und rechts davon ist keine andere Tinte; ein Strich unter Leuchtstift oder Gekritzel ist es nicht.
 */
export function stricheFinden(b: Bild, L: Lage, B: Brevis[], ab: number): Strich[] {
  const u = L.einheit, ende = L.linien[L.linien.length - 1]![0]! + 1.2 * u, S: (Strich & { x1: number })[] = []
  for (let x = Math.round(ab); x <= ende; x++) {
    if (B.some((q) => Math.abs(q.x - x) < 1.5 * u)) continue; const o = oben(L, x)
    // Anfang und Ende des Strichs durch einen Punkt auf Höhe s; er darf leicht schräg stehen
    const lauf = (s: number) => {
      let best: number[] | null = null; const m = Math.round(o + s * u)
      for (const n of [-0.06, -0.03, 0, 0.03]) {
        const da = (y: number) => { const xx = Math.round(x + n * (y - m)); return dunkelBei(b, xx, y) || dunkelBei(b, xx + 1, y) }
        if (!da(m) && !da(m + 1)) continue; let a = m, e = m; while (m - a < 9 * u && (da(a - 1) || da(a - 2))) a--; while (e - m < 9 * u && (da(e + 1) || da(e + 2))) e++
        if (!best || (e - a) / u > best[1]! - best[0]!) best = [(a - o) / u, (e - o) / u]
      }
      return best
    }
    let art: Strich['art'] | '' = ''; const v = lauf(2), k = lauf(0)
    if (v && v[0]! < 0.25 && v[1]! > 3.75) { if (v[0]! > -0.5 || v[1]! < 4.5) art = 'voll' }   // über beide Ränder hinaus: von Hand
    else if (v && Math.abs(v[0]! - 1) < 0.4 && Math.abs(v[1]! - 3) < 0.4) art = 'halb'
    else if (k && k[0]! < -0.3 && k[0]! > -1.1 && k[1]! > 0.3 && k[1]! < 1.15 && Math.abs(k[0]! + k[1]!) < 0.45) art = 'klein'
    if (!art || (art !== 'voll' && L.koepfe.some((q) => Math.abs(q[0]! - x) < 0.95 * u && Math.abs((q[1]! - o) / u - (art === 'klein' ? 0.8 : 2)) < 3))) continue   // Hals oder Hilfslinie
    const l = S[S.length - 1], frei = tinte(b, L, x, RAUM[art], 0.4, 0.8) < 0.12
    if (l && x - l.x1 <= 2 && l.art === art) { l.x1 = x; l.frei ||= frei } else S.push({ x, x1: x, art, frei })
  }
  return S.filter((s) => s.x1 - s.x < (s.art === 'voll' ? 0.9 : 0.4) * u).map((s) => ({ x: Math.round((s.x + s.x1) / 2), art: s.art, frei: s.frei }))
}
/** Grösster Anteil dunkler Punkte in einer Spalte am rechten Rand des Systems (Notenköpfe ausgenommen): unter der Hälfte steht dort sicher kein Taktstrich. */
export function strichAmEnde(b: Bild, L: Lage): number {
  const u = L.einheit, e = L.linien[L.linien.length - 1]![0]!; let best = 0
  for (let x = Math.round(e - 2.5 * u); x <= e + 1.2 * u; x++) {
    if (L.koepfe.some((q) => Math.abs(q[0]! - x) < 0.95 * u)) continue; const o = oben(L, x)
    for (const n of [-0.06, -0.03, 0, 0.03]) { let d = 0, g = 0; for (let y = Math.round(o + 0.15 * u); y <= o + 3.85 * u; y++) { const xx = Math.round(x + n * (y - o - 2 * u)); g++; if (dunkelBei(b, xx, y) || dunkelBei(b, xx + 1, y)) d++ } best = Math.max(best, d / g) }
  }
  return best
}
/** Satz ohne Notenhälse (Psalmodie)? null = zu wenig Köpfe für ein Urteil. */
export const ohneHaelse = (b: Bild, L: Lage): boolean | null => (L.koepfe.length < 4 ? null : L.koepfe.filter((k) => halslos(b, L.einheit, [k])).length >= 0.6 * L.koepfe.length)
/**
 * Striche einer Seite, je Akkolade abgeglichen: gedruckt steht ein Strich in beiden Systemen an derselben Stelle. Steht er nur in einem, gilt er, wenn er dort sauber ist
 * und das andere System an dieser Stelle überschrieben ist (Leuchtstift, Gekritzel).
 * striche: [System, x, Art]; psalm: Systeme ohne Notenhälse (dort gelten nur im Bild gefundene Taktstriche); offen: Systeme, an deren Ende kein Taktstrich steht.
 */
export function gliederung(b: Bild, lage: Lage[], kaesten: Brevis[][], ab: number[]): { striche: [number, number, Strich['art']][]; psalm: number[]; offen: number[] } {
  const F = lage.map((L, i) => stricheFinden(b, L, kaesten[i]!, ab[i]!)), H = lage.map((L) => ohneHaelse(b, L)), ja = H.filter((h) => h).length > H.filter((h) => h === false).length
  const psalm = lage.map((_, i) => { const p = partner(lage, i); return H[i] ?? (p < 0 ? ja : H[p] ?? ja) }), striche: [number, number, Strich['art']][] = []
  F.forEach((l, i) => {
    const p = partner(lage, i), u = lage[i]!.einheit
    l.forEach((s) => {
      if (p < 0) { if (s.art === 'voll' || (s.frei && (s.art === 'klein' || psalm[i]))) striche.push([i, s.x, s.art]); return }
      const gleich = F[p]!.some((q) => q.art === s.art && Math.abs(q.x - s.x) < 1.6 * u); if (s.art === 'voll') { if (gleich) striche.push([i, s.x, s.art]); return }
      if (s.art === 'halb' && !psalm[i]) return
      if (gleich || (s.frei && !lage[p]!.koepfe.some((q) => Math.abs(q[0]! - s.x) < 1.6 * u) && tinte(b, lage[p]!, s.x, RAUM[s.art], 0, 1.2) > 0.04)) striche.push([i, s.x, s.art])
    })
  })
  return { striche, psalm: lage.map((_, i) => i).filter((i) => psalm[i]), offen: lage.map((_, i) => i).filter((i) => { const p = partner(lage, i); return [i, p].some((k) => { if (k < 0) return false; const e = strichAmEnde(b, lage[k]!); return e > 0.05 && e < 0.5 }) }) }
}
