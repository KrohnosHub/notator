// Vergleicht die gelesenen Zeichen eines Notensystems mit dem Bild:
// 1. Rezitationstöne (Brevis, gedruckt als Kasten |▭|) kennt das Lesemodell kaum – es rät einen Ton oder lässt sie aus. Der Kasten ist im Bild
//    sicher zu finden, seine Höhe ergibt den Ton.
// 2. Notenköpfe ohne gelesene Note zeigen, dass das Modell etwas ausgelassen hat. Bei mehreren liest worker.ts das System nochmals; was dann noch
//    fehlt, wird nach der Lage der Köpfe als Viertel ergänzt und gilt als unsicher (Handschrift und Schmutz ergeben meist nur einzelne Köpfe).
// Längen in Linienabständen u; Höhen von der obersten Linie abwärts.
import { EncodedSymbol } from './homrly/src/vocabulary.js'
export type Bild = { w: number; h: number; d: Uint8Array }
export type Lage = { system: number; einheit: number; linien: number[][]; koepfe: number[][] }
export type Zeichen = { s: EncodedSymbol; sicher: number }
export type Brevis = { x: number; hoehen: number[] }

// oberste Linie an der Stelle x, aus der Mitte des Systems gerechnet (genauer als der gemessene Rand)
const oben = (L: Lage, x: number) => {
  const l = L.linien, m = (q: number[]) => (q[1]! + (q[2] ?? q[1]! + 4 * L.einheit)) / 2 - 2 * L.einheit; if (x <= l[0]![0]!) return m(l[0]!)
  for (let k = 1; k < l.length; k++) if (x <= l[k]![0]!) { const a = l[k - 1]!, b = l[k]!, t = b[0] === a[0] ? 0 : (x - a[0]!) / (b[0]! - a[0]!); return m(a) + (m(b) - m(a)) * t }
  return m(l[l.length - 1]!)
}
const DUNKLER = 1.25
/** Kästen der Rezitationstöne: zwei gleich hohe senkrechte Striche, dazwischen dicke Querbalken. Ein Kasten = ein Ton oder zwei im Terzabstand. */
export function brevenFinden(b: Bild, L: Lage): Brevis[] {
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
        const s = S.find((q) => x - q.x1 <= 1 && Math.min(q.e, e) - Math.max(q.a, v) > 0.7 * Math.min(q.e - q.a, e - v))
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
    if (hh > 1.5 && hh < 2.35) { const m = einzeln((an + en) / 2); if (m !== null) melde([m], Math.abs(hh - 1.9)) }
    else if (hh > 2.4 && hh < 3.2) {
      // Terz: gemeinsamer dicker Balken in der Mitte; eine Hälfte darf überschrieben sein
      const m = balken((an + en) / 2, 0.5, 0.25); if (m >= 0 && balken(m - 0.9 * u, 0.35, 0.1) >= 0 && balken(m + 0.9 * u, 0.35, 0.1) >= 0 && (hohl(m - 0.5 * u) || hohl(m + 0.5 * u))) melde([m - 0.5 * u, m + 0.5 * u], Math.abs(hh - 2.75))
    } else if (hh > 3.4 && hh < 6.5) {
      // Quinte bis Oktave mit durchgehenden Strichen: je ein Kasten an den Enden
      const o = einzeln(an + 0.95 * u), t = einzeln(en - 0.95 * u); if (o !== null && t !== null) melde([o, t], 0)
    }
  }
  // Kästen übereinander (Oktave, Quinte) gehören zusammen; doppelt Gefundenes nur einmal
  const aus: Brevis[] = []
  F.sort((p, q) => q.hoehen.length - p.hoehen.length || p.guete - q.guete).forEach((f) => {
    const hs = f.hoehen.map((y) => Math.round(y * 2) / 2).filter((y) => y >= -3 && y <= 7), g = aus.find((q) => Math.abs(q.x - f.x) < 1.2 * u)
    if (!hs.length) return
    if (!g) aus.push({ x: f.x, hoehen: hs }); else if (hs.every((y) => g.hoehen.every((z) => Math.abs(z - y) > 1.1))) g.hoehen.push(...hs)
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
  return { ...L, koepfe: L.koepfe.filter((_, i) => G[i]! < grenze) }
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
/** Gelesene Akkorde und Gedrucktes (Köpfe, Kästen) der Reihe nach zuordnen. */
function zuordnen(G: Gruppe[], O: { x: number; b: boolean }[], u: number): Paar[] {
  const n = G.length, m = O.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity)), W = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)); D[0]![0] = 0
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const v = D[i]![j]!; if (v === Infinity) continue
    if (i < n && v + 1.6 < D[i + 1]![j]!) { D[i + 1]![j] = v + 1.6; W[i + 1]![j] = 1 }
    if (j < m && v + 1.3 < D[i]![j + 1]!) { D[i]![j + 1] = v + 1.3; W[i]![j + 1] = 2 }
    if (i < n && j < m) { const d = Math.abs(G[i]!.x - O[j]!.x) / u, c = v + Math.min(d * d * 0.12, 0.6 + 0.12 * d) + (G[i]!.lang === O[j]!.b ? 0 : 0.7); if (d < 12 && c < D[i + 1]![j + 1]!) { D[i + 1]![j + 1] = c; W[i + 1]![j + 1] = 3 } }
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
/** Eine kleine 8 am Schlüssel, die nur einzelne Systeme der Seite haben sollen, ist verlesen (Leuchtstift, Schmutz). Die Zeichen nennen den geschriebenen Ton, die Oktave macht allein der Schlüssel. */
export function oktavschluessel(alle: Zeichen[][]): number {
  const erster = (z: Zeichen[]) => z.find((q) => q.s.rhythm.startsWith('clef'))?.s.rhythm || '', mit = alle.filter((z) => /_8v[ab]$/.test(erster(z))); let n = 0
  for (const z of mit) {
    const c = erster(z), glatt = c.slice(0, 7); if (alle.filter((q) => erster(q) === glatt).length < 2 * alle.filter((q) => erster(q) === c).length) continue
    n++; z.forEach((q) => { if (q.s.rhythm === c) q.s.rhythm = glatt })
  }
  return n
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
type Platz = { x: number; b: boolean; i: number; hoehen: number[] }
/** Notenköpfe ohne gelesene Note (luecken) und gelesene Akkorde ohne Gedrucktes (zuviel). */
export function abgleichen(z: Zeichen[], L: Lage, B: Brevis[]): { G: Gruppe[]; O: Platz[]; P: Paar[]; luecken: number[]; zuviel: number } {
  const u = L.einheit, X: { s: number; x: number; k: number[][] }[] = []
  L.koepfe.filter((k) => !B.some((b) => Math.abs(b.x - k[0]!) < 1.5 * u)).sort((a, b) => a[0]! - b[0]!).forEach((k) => { const l = X[X.length - 1]; if (l && k[0]! - l.s < 0.9 * u) { l.k.push(k); l.x = l.k.reduce((a, q) => a + q[0]!, 0) / l.k.length } else X.push({ s: k[0]!, x: k[0]!, k: [k] }) })
  const O: Platz[] = X.map((q) => ({ x: q.x, b: false, i: -1, hoehen: q.k.map((k) => Math.round(((k[1]! - oben(L, k[0]!)) / u) * 2) / 2).sort((a, b) => b - a).filter((h, i, l) => !i || h !== l[i - 1]) }))
    .concat(B.map((b, i) => ({ x: b.x, b: true, i, hoehen: b.hoehen }))).sort((a, b) => a.x - b.x)
  const G = gruppen(z), P = zuordnen(G, O, u), da = new Set(P.map((p) => p.o))
  // Echte Lücke: so viele Köpfe übereinander wie auf dem System üblich, nicht dicht neben einer gelesenen Note, nicht am Rand
  const zahl = O.filter((o, i) => !o.b && da.has(i)).map((o) => o.hoehen.length).sort((a, b) => a - b), ueblich = zahl.length ? zahl[zahl.length >> 1]! : 1, x0 = L.linien[0]![0]!, x1 = L.linien[L.linien.length - 1]![0]!
  const luecken = O.map((_, i) => i).filter((i) => { const o = O[i]!; return !o.b && !da.has(i) && o.hoehen.length >= Math.max(ueblich, zahl.length > 3 ? 1 : 2) && o.x > x0 + 4 * u && o.x < x1 - 1.5 * u && !O.some((q, j) => da.has(j) && Math.abs(q.x - o.x) < 1.7 * u) && o.hoehen.every((h) => h > -3.6 && h < 7.6) })
  return { G, O, P, luecken, zuviel: G.length - P.length }
}
/** Setzt Rezitationstöne und ausgelassene Noten nach dem Bild ein; gibt die neue Zeichenfolge zurück (oder die alte, wenn nichts zu tun ist). */
export function ergaenzen(z: Zeichen[], L: Lage, B: Brevis[], alleKoepfe: number[][] = L.koepfe): Zeichen[] {
  const { G, O, P, luecken } = abgleichen(z, L, B)
  // Leere Strecken (der Rezitationston der vorigen Zeile klingt weiter): dort erfindet das Modell gern ganze Noten. Weit und breit kein Kopf → weg
  const erfunden = P.length >= 0.5 * G.length ? G.filter((g, i) => !P.some((p) => p.g === i) && !alleKoepfe.some((k) => Math.abs(k[0]! - g.x) < 3.5 * L.einheit) && !B.some((b) => Math.abs(b.x - g.x) < 3.5 * L.einheit)) : []
  if (!B.length && !luecken.length && !erfunden.length) return z
  const clef = z.find((q) => q.s.rhythm.startsWith('clef'))?.s.rhythm || '', key = +(/^keySignature_(-?\d)/.exec(z.find((q) => q.s.rhythm.startsWith('keySignature'))?.s.rhythm || '')?.[1] ?? 0)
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
