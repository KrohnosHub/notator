// Notenleser: liest Seiten mit homr, ausserhalb des Haupt-Threads. Die Netze rechnen in Helfern (helfer.ts), mehrere Seiten greifen ineinander.
// Nutzt homrly (Browser-Fassung von homr) unverändert; Bauanleitung: quelle/README.md. Lizenz: AGPL-3.0 wie homrly.
import * as ort from 'onnxruntime-web'
import {
  Models, loadCv, rgbaToBgr, preprocess, tileOrigins, mergeTiles, predictionsFromClasses, finishPredictions, detectSystems, parseStaffs, generateXml, toXmlString,
} from './homrly/src/index.js'
import type { GrayImage } from './homrly/src/image.js'
import type { Staff } from './homrly/src/model.js'
import { EncodedSymbol } from './homrly/src/vocabulary.js'
import { articulationTokens, liftTokens, pitchTokens, positionTokens, rhythmTokens, slurTokens } from './homrly/src/vocabulary-data.js'
import { einsetzen, sammeln } from './zeichenleser.js'
import { abgleichen, berichtigen, beurteilen, bogenPaare, brevenFinden, ergaenzen, gliederung, ohneSchatten, oktavschluessel, partner, schluesselErben, spalten, takteBestaetigen, type Brevis, type Lage, type Zeichen } from './breven.js'
import { probe, pruefEnc, pruefSeg } from './probe.js'
import { dateiHolen, dbAufraeumen, type Liste as Dateiliste } from './laden.js'

type Liste = Dateiliste & { probe: { seg: string; enc: number[] } }

const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t)
const text = (f: unknown) => (f instanceof Error ? f.message : String(f))

// ── Helfer: jeder nimmt sich den nächsten Auftrag, den er kann; frühere Seiten zuerst ──
type Typ = 'seg' | 'enc' | 'dec' | 'lesen'
type Antwort = { a?: any; ms?: number; enc?: number; fehler?: string; karte?: string; threads?: number }
type Auftrag = { typ: Typ; rang: number; d: Uint8Array | Float32Array; ok: (a: Antwort) => void; no: (f: Error) => void }
class Helfer {
  frei = true
  private nr = 0
  private warten = new Map<number, (a: Antwort) => void>()
  private w: Worker
  constructor(readonly kann: Set<Typ>, readonly gpu: boolean) {
    this.w = new Worker(new URL(gpu ? 'helfer-gpu.js' : 'helfer.js', import.meta.url), { type: 'module' })
    this.w.onmessage = (e) => { const f = this.warten.get(e.data.nr); this.warten.delete(e.data.nr); f?.(e.data) }
    this.w.onerror = (e) => { e.preventDefault(); for (const f of this.warten.values()) f({ fehler: e.message || 'Rechenteil abgestürzt, vermutlich zu wenig Arbeitsspeicher' }); this.warten.clear() }
  }
  senden(m: object, frist = 0): Promise<Antwort> {
    const nr = ++this.nr; if (gpuErzwingen) frist *= 20
    return new Promise((ok) => {
      const uhr = frist ? setTimeout(() => { this.warten.delete(nr); ok({ fehler: 'keine Antwort nach ' + frist / 1000 + ' s' }) }, frist) : undefined
      this.warten.set(nr, (a) => { clearTimeout(uhr); ok(a) }); this.w.postMessage({ ...m, nr })
    })
  }
  ende() { this.w.terminate() }
}
const NETZE: Record<Typ, string[]> = { seg: ['segnet'], enc: ['encoder'], dec: ['decoder'], lesen: ['encoder', 'decoder'] }
let helfer: Helfer[] = [], schlange: Auftrag[] = []
const kannJemand = (t: Typ) => helfer.some((h) => h.kann.has(t))
function verteilen() {
  for (const h of helfer) {
    if (!h.frei) continue
    let b = -1; schlange.forEach((a, i) => { if (h.kann.has(a.typ) && (b < 0 || a.rang < schlange[b]!.rang)) b = i })
    if (b < 0) continue
    const a = schlange.splice(b, 1)[0]!; h.frei = false
    h.senden({ typ: a.typ, d: a.d }, h.gpu ? 60000 : 0).then((r) => {
      h.frei = true
      if (r.fehler && h.gpu) { gpuAus(h, r.fehler).then(() => { schlange.push(a); verteilen() }); return }
      if (r.fehler) a.no(new Error(r.fehler)); else a.ok(r)
      verteilen()
    })
  }
}
const auftrag = (typ: Typ, rang: number, d: Uint8Array | Float32Array) => new Promise<Antwort>((ok, no) => { schlange.push({ typ, rang, d, ok, no }); verteilen() })

// ── Start: Modelle holen, Helfer anlegen ──
type Plan = { helfer: number; threads: number; gpu: boolean; mjs: string; mjsGpu: string }
let plan: Plan, liste: Liste, models: Models | null = null, start: Promise<void> | null = null
const info = { geladen: 0, gespeichert: true, sekunden: 0, helfer: 0, threads: 1, gpu: false, karte: '', gpuHinweis: '' }
async function holen(namen: string[], zeigen = true) {
  const gesamt = namen.reduce((n, d) => n + liste.dateien[d]!.groesse, 0); let da = 0
  for (const n of namen) { const r = await dateiHolen(liste, n, (b, neu) => { da += b; if (neu) info.geladen += b; if (zeigen) post({ art: 'laden', da, gesamt, neu }) }); if (!r.gespeichert) info.gespeichert = false }
}
async function helferStarten(kann: Typ[], gpu: boolean, threads: number, frist = 0): Promise<Antwort & { h: Helfer }> {
  const h = new Helfer(new Set(kann), gpu), netze = [...new Set(kann.flatMap((t) => NETZE[t]))]
  const r = await h.senden({ typ: 'start', liste, gpu, threads, netze, mjs: gpu ? plan.mjsGpu : plan.mjs }, frist)
  if (r.fehler) h.ende()
  return { ...r, h }
}
async function starten() {
  const t0 = performance.now()
  ort.env.wasm.wasmPaths = { mjs: plan.mjs, wasm: liste.wasm }; ort.env.wasm.numThreads = 1
  models = new Models(async (datei) => (await dateiHolen(liste, datei)).bytes)
  let g: Helfer | null = null
  if (plan.gpu) try { g = await gpuStarten() } catch (f) { info.gpuHinweis = text(f) }
  await holen((g ? ['decoder'] : ['segnet', 'encoder', 'decoder']).concat(Object.keys(liste.dateien).filter((n) => /^staff_/.test(n))))
  for (const n of ['staffRelations', 'staffPieces'] as const) await models.session(n)
  const erste = await helferStarten(g ? ['dec'] : ['seg', 'enc', 'dec', 'lesen'], false, plan.threads)
  if (erste.fehler) throw new Error(erste.fehler)
  helfer = (g ? [g] : []).concat(erste.h); info.threads = erste.threads || 1
  info.helfer = 1; info.sekunden = (performance.now() - t0) / 1000
  void dbAufraeumen(new Set(Object.values(liste.dateien).map((e) => e.sha256)))
  // weitere Helfer kommen dazu, sobald sie bereit sind; gelingt es nicht (Arbeitsspeicher), geht es mit weniger weiter
  void (async () => { for (let i = 1; i < plan.helfer; i++) { const r = await helferStarten([...erste.h.kann], false, plan.threads); if (r.fehler) { info.gpuHinweis += ' Helfer ' + (i + 1) + ': ' + r.fehler; break } helfer.push(r.h); info.helfer++; post({ art: 'bereit', info }); verteilen() } })()
}
type Grau = { w: number; h: number; d: Uint8Array }
function halb(g: Grau): Grau {
  const w = g.w >> 1, h = g.h >> 1, d = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = 2 * y * g.w + 2 * x
    d[y * w + x] = (g.d[i]! + g.d[i + 1]! + g.d[i + g.w]! + g.d[i + g.w + 1]! + 2) >> 2
  }
  return { w, h, d }
}
// Weichzeichnen (Gauss, Sigma s, Reichweite r) und Kontrast wieder anheben: füllt gerasterte Notenköpfe
function weich(g: Grau, s: number, r: number): Grau {
  const k = new Float32Array(2 * r + 1)
  let sum = 0
  for (let i = -r; i <= r; i++) sum += k[i + r] = Math.exp((-i * i) / (2 * s * s))
  for (let i = 0; i < k.length; i++) k[i]! /= sum
  const { w, h } = g, a = new Float32Array(w * h), aus = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0
    for (let i = -r; i <= r; i++) v += k[i + r]! * g.d[y * w + Math.min(w - 1, Math.max(0, x + i))]!
    a[y * w + x] = v
  }
  const zeile = new Float32Array(w)
  let lo = 255, hi = 0
  for (let y = 0; y < h; y++) {
    zeile.fill(0)
    for (let i = -r; i <= r; i++) {
      const q = Math.min(h - 1, Math.max(0, y + i)) * w, f = k[i + r]!
      for (let x = 0; x < w; x++) zeile[x]! += f * a[q + x]!
    }
    for (let x = 0; x < w; x++) { const v = Math.round(zeile[x]!); aus[y * w + x] = v; if (v < lo) lo = v; if (v > hi) hi = v }
  }
  const f = 255 / Math.max(1, hi - lo)
  for (let i = 0; i < aus.length; i++) aus[i] = Math.max(0, Math.min(255, ((aus[i]! - lo) * f - 120) * 3 + 60))
  return { w, h, d: aus }
}
function rgba(g: Grau) {
  const data = new Uint8ClampedArray(g.w * g.h * 4)
  for (let i = 0; i < g.d.length; i++) { data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = g.d[i]!; data[4 * i + 3] = 255 }
  return { width: g.w, height: g.h, data }
}

// Lage der Notensysteme und Notenköpfe im gelesenen Bild – Notator braucht sie, um den Liedtext zu finden und den Noten zuzuordnen.
// Je Notensystem: einheit (Linienabstand), linien [[x, y oberste, y unterste Linie], …], koepfe [[x, y], …]
function lageVon(systeme: { staffs: Staff[] }[], ort: (p: [number, number]) => [number, number]): Lage[] {
  const r = (x: number) => Math.round(x * 10) / 10, aus: Lage[] = []
  systeme.forEach((sys, system) => sys.staffs.flatMap((s) => (s.isGrandstaff && s.split()) || [s]).forEach((s) => {
    const n = Math.min(24, s.grid.length), linien: number[][] = []
    for (let i = 0; i < n; i++) {
      const p = s.grid[Math.round((i * (s.grid.length - 1)) / Math.max(1, n - 1))]!, a = ort([p.x, p.y[0]!]), b = ort([p.x, p.y[p.y.length - 1]!])
      linien.push([r(a[0]), r(a[1]), r(b[1])])
    }
    const mitte = linien[linien.length >> 1]!
    aus.push({ system, einheit: r((mitte[2]! - mitte[1]!) / 4), linien, koepfe: s.getNotes().map((k) => ort(k.center as [number, number]).map(r)) })
  }))
  return aus
}

// ── Grafikkarte (WebGPU) ──
// Sie rechnet mit halber Genauigkeit und auf jedem Gerät etwas anders. Darum zuerst eine Probe: ein gezeichnetes Notensystem auf beiden Wegen.
async function gpuStarten(): Promise<Helfer> {
  const g = (navigator as unknown as { gpu?: { requestAdapter(o?: object): Promise<{ features: Set<string>; info?: { isFallbackAdapter?: boolean }; isFallbackAdapter?: boolean } | null> } }).gpu
  const a = g && await g.requestAdapter({ powerPreference: 'high-performance' })
  if (!a) throw new Error('keine nutzbare Grafikkarte')
  if ((a.info?.isFallbackAdapter || a.isFallbackAdapter) && !gpuErzwingen) throw new Error('nur eine Software-Grafikkarte')
  if (!a.features.has('shader-f16') && !gpuErzwingen) throw new Error('Grafikkarte ohne halbe Genauigkeit')
  await holen(['segnet-gpu', 'encoder-gpu'])
  post({ art: 'schrittStart', text: 'Grafikkarte wird vorbereitet' })
  const r = await helferStarten(['seg', 'enc'], true, 1, 90000); if (r.fehler) throw new Error('Grafikkarte: ' + r.fehler)
  info.karte = r.karte || ''
  try {
    const { kachel, system } = probe(), soll = liste.probe
    let ms = 0; for (let i = 0; i < 2; i++) { const s = await r.h.senden({ typ: 'seg', d: kachel }, 60000); if (s.fehler) throw new Error(s.fehler); ms = s.ms!; if (i) pruefSeg(s.a, soll.seg) }
    const e = await r.h.senden({ typ: 'enc', d: system }, 60000); if (e.fehler) throw new Error(e.fehler); pruefEnc(e.a, soll.enc)
    const e2 = await r.h.senden({ typ: 'enc', d: system }, 60000); info.gpuHinweis = 'Probe gut: Kachel ' + Math.round(ms / 4) + ' ms, System ' + Math.round(e2.ms || 0) + ' ms'
    if (ms / 4 > 700 && !gpuErzwingen) throw new Error('langsamer als der Prozessor (' + Math.round(ms / 4) + ' ms je Kachel)')
  } catch (f) { r.h.ende(); throw new Error('Grafikkarte nicht benutzt: ' + text(f)) }
  info.gpu = true; return r.h
}
let gpuErzwingen = false   // nur für Tests mit einer Software-Grafikkarte
// Grafikkarte fällt während des Lesens aus: Helfer auf dem Prozessor übernehmen
let abloesung: Promise<void> | null = null
function gpuAus(h: Helfer, grund: string): Promise<void> {
  helfer = helfer.filter((x) => x !== h)
  return abloesung ??= (async () => {
    h.ende(); info.gpu = false; info.gpuHinweis = 'Grafikkarte ausgefallen: ' + grund; post({ art: 'gpuAus', grund })
    await holen(['segnet', 'encoder']); helfer.forEach((x) => x.ende()); helfer = []
    const r = await helferStarten(['seg', 'enc', 'dec', 'lesen'], false, plan.threads); if (r.fehler) { schlange.forEach((a) => a.no(new Error(r.fehler))); schlange = []; return }
    helfer = [r.h]
  })()
}

// ── Eine Seite ──
const TOKEN = [rhythmTokens, pitchTokens, liftTokens, articulationTokens, slurTokens, positionTokens] as const
type Lesung = { z: Int32Array; ort: Float32Array; p: Float32Array }
/** Zeichenfolge in homrlys Form; sicher = kleinste Wahrscheinlichkeit von Wert, Tonhöhe und Vorzeichen. */
function alsZeichen(l: Lesung): Zeichen[] {
  const aus: Zeichen[] = []
  for (let i = 0; i < l.z.length / 6; i++) {
    const z = l.z.subarray(i * 6, i * 6 + 6); if (z[0] === 2) break // Ende
    const t = TOKEN.map((k, j) => k[z[j]!]!) as [string, string, string, string, string, string]
    aus.push({ s: new EncodedSymbol(...t, l.ort.slice(i * 2, i * 2 + 2)), sicher: Math.min(l.p[i * 6]!, l.p[i * 6 + 1]!, l.p[i * 6 + 2]!), wert: l.p[i * 6]! })
  }
  return aus
}
/** Güte einer Lesung: mittlere Sicherheit der Noten. */
const guete = (z: Zeichen[]) => { const n = z.filter((q) => q.s.rhythm.startsWith('note')); return n.length ? Math.exp(n.reduce((a, q) => a + Math.log(Math.max(1e-4, q.sicher)), 0) / n.length) : 0 }
/** Notensystem weichzeichnen und den Kontrast wieder anheben: füllt gerasterte Notenköpfe. */
function systemGlatt(d: Uint8Array): Uint8Array { return weich({ w: 1280, h: 256, d }, 1.2, 4).d }

async function systemLesen(rang: number, d: Uint8Array, mess: Mess): Promise<Lesung> {
  if (kannJemand('lesen')) { const r = await auftrag('lesen', rang, d); mess.enc += r.enc!; mess.dec += r.ms! - r.enc!; return r.a }
  const e = await auftrag('enc', rang, d); mess.enc += e.ms!
  const r = await auftrag('dec', rang, e.a); mess.dec += r.ms!; return r.a
}
type Mess = { kacheln: number; leer: number; seg: number; enc: number; dec: number; zweite: number; zweiteBesser: number; verworfen: number; breven: number; nochmals: number; nochmalsBesser: number; ohneNote: number; doppelt: number; ton: number; wert: number; einzeln: number; zeichen: number; hand: number; schluessel: number }
type Schalter = { schwelle: number }

/** Kacheln ohne Tinte braucht das Netz nicht zu sehen. */
const hatTinte = (d: Uint8Array) => { let n = 0; for (let i = 0; i < d.length; i++) if (d[i]! < 140 && ++n > 60) return true; return false }
async function klassen(rang: number, g: GrayImage, mess: Mess, schritt: (n: number) => void) {
  const W = 320, orte = tileOrigins(g.height, g.width, W, W), aus: Uint8Array[] = orte.map(() => new Uint8Array(W * W)), voll: { i: number; d: Uint8Array }[] = []
  orte.forEach(([y, x], i) => {
    const d = new Uint8Array(W * W).fill(255), y0 = Math.max(0, y), x0 = Math.max(0, x), y1 = Math.min(y + W, g.height), x1 = Math.min(x + W, g.width)
    for (let r = 0; r < y1 - y0; r++) d.set(g.data.subarray((y0 + r) * g.width + x0, (y0 + r) * g.width + x1), r * W)
    if (hatTinte(d)) voll.push({ i, d })
  })
  mess.kacheln += voll.length; mess.leer += orte.length - voll.length
  const n = helfer.some((h) => h.gpu) ? 4 : 1, pakete: Promise<void>[] = []; let fertig = 0
  for (let k = 0; k < voll.length; k += n) {
    const p = voll.slice(k, k + n), d = new Uint8Array(n * W * W).fill(255); p.forEach((q, j) => d.set(q.d, j * W * W))
    pakete.push(auftrag('seg', rang, d).then((r) => { mess.seg += r.ms!; p.forEach((q, j) => { aus[q.i] = r.a.slice(j * W * W, (j + 1) * W * W) }); fertig += p.length; schritt(fertig / voll.length) }))
  }
  await Promise.all(pakete)
  return mergeTiles(aus, g.height, g.width, W, W)
}

async function lesen(rang: number, bild: Grau, sch: Schalter, schritt: (t: string, anteil: number) => void) {
  const zeiten: Record<string, number> = {}, mess: Mess = { kacheln: 0, leer: 0, seg: 0, enc: 0, dec: 0, zweite: 0, zweiteBesser: 0, verworfen: 0, breven: 0, nochmals: 0, nochmalsBesser: 0, ohneNote: 0, doppelt: 0, ton: 0, wert: 0, einzeln: 0, zeichen: 0, hand: 0, schluessel: 0 }
  let t = performance.now()
  const uhr = (n: string) => { const j = performance.now(); zeiten[n] = (j - t) / 1000; t = j }
  const cv = await loadCv()
  schritt('Linien und Notenköpfe suchen', 0)
  const { original, preprocessed, toInputImage } = preprocess(cv, rgbaToBgr(rgba(bild)))
  uhr('bild')
  const k = await klassen(rang, preprocessed, mess, (a) => schritt('Linien und Notenköpfe suchen', a * 0.5))
  uhr('segmentierung')
  const p = finishPredictions(cv, predictionsFromClasses(original, preprocessed, k))
  const systeme = await detectSystems(models!, p), n = systeme.reduce((a, s) => a + s.staffs.length, 0)
  uhr('systeme')
  const opt = { pageToInputImage: toInputImage }, bilder = sammeln()
  await parseStaffs(models!, systeme, p.preprocessed, opt)
  let fertig = 0; schritt('Noten lesen: 0 von ' + n + ' Systemen', 0.5)
  const gelesen = await Promise.all(bilder.map(async (d) => {
    let z = alsZeichen(await systemLesen(rang, d, mess)), g = guete(z), g2 = -1, glatt = false
    if (g < sch.schwelle) { mess.zweite++; const y = alsZeichen(await systemLesen(rang, systemGlatt(d), mess)); g2 = guete(y); if (g2 > g + 0.01) { mess.zweiteBesser++; z = y; glatt = true } }
    schritt('Noten lesen: ' + ++fertig + ' von ' + n + ' Systemen', 0.5 + (0.5 * fertig) / n)
    return { z, g, g2, glatt }
  }))
  const parsen = () => { einsetzen(gelesen.map((q) => q.z.map((x) => x.s))); return parseStaffs(models!, systeme, p.preprocessed, opt) }
  let stimmen = await parsen()
  // Rohlesung je System fürs Protokoll: Wert, Ton, Vorzeichen, Bogen, x, y, Wahrscheinlichkeit
  const zeichen = gelesen.map((q) => q.z.map((x) => [x.s.rhythm, x.s.pitch, x.s.lift, x.s.slur, ...(x.s.imageCoordinates ? [Math.round(x.s.imageCoordinates[0]), Math.round(x.s.imageCoordinates[1])] : [null, null]), Math.round(x.sicher * 100) / 100, Math.round((x.wert ?? x.sicher) * 100) / 100]))
  const lage = lageVon(systeme, toInputImage)
  // Systeme einer Seite sind fast immer gleich gross: kleine Messfehler des Linienabstands ausgleichen
  const u = lage.map((l) => l.einheit).sort((a, b) => a - b)[lage.length >> 1] || 1, eben = lage.map((l) => (Math.abs(l.einheit - u) < 0.15 * u ? { ...l, einheit: u } : l))
  // Zu welchem Notensystem gehört eine Lesung? Die Mehrheit ihrer Noten entscheidet
  const sysVon = (z: Zeichen[]) => {
    const v = new Map<number, number>()
    z.forEach((x) => { const o = x.s.rhythm.startsWith('note') && x.s.imageCoordinates; if (!o) return; let b = 0, bd = Infinity; lage.forEach((l, i) => { const t = l.linien.reduce((a, q) => (Math.abs(q[0]! - o[0]) < Math.abs(a[0]! - o[0]) ? q : a)), d = Math.abs((t[1]! + t[2]!) / 2 - o[1]); if (d < bd) { bd = d; b = i } }); v.set(b, (v.get(b) || 0) + 1) })
    return v.size ? [...v].sort((a, b) => b[1] - a[1])[0]![0] : -1
  }
  const noten = (z: Zeichen[]) => z.filter((x) => x.s.rhythm.startsWith('note') && x.s.imageCoordinates).length
  // Erfundene Systeme (Titel, Handschrift, Seitenrand): viele gelesene Noten, aber im Bild sind dort keine Notenköpfe
  const kaesten: Brevis[][] = eben.map((l) => brevenFinden(bild, l))
  const falsch = gelesen.filter((q) => { const n = noten(q.z), i = sysVon(q.z); return n >= 3 && i >= 0 && lage[i]!.koepfe.length < n * 0.2 && !kaesten[i]!.length })
  if (falsch.length && falsch.length < gelesen.length) { falsch.forEach((q) => { q.z = [] }); mess.verworfen = falsch.length }
  oktavschluessel(gelesen.map((q) => q.z))
  const erben = () => schluesselErben(gelesen.map((q) => ({ z: q.z, i: sysVon(q.z) })), bild, eben); mess.schluessel = erben()
  // Mehrere Notenköpfe ohne gelesene Note: das System geglättet nochmals lesen; besser ist, was mehr Köpfe erklärt
  const klar = eben.map((l) => ohneSchatten(bild, l))
  const maengel = (z: Zeichen[], i: number) => { const a = abgleichen(z, klar[i]!, kaesten[i]!); return a.luecken.length + 0.25 * a.zuviel }
  const pruefen = gelesen.map((q, nr) => ({ q, nr, i: sysVon(q.z) })).filter((x) => x.i >= 0 && x.q.z.length).map((x) => ({ ...x, m: maengel(x.q.z, x.i) })), schlecht = pruefen.filter((x) => x.m >= 2)
  if (schlecht.length) {
    mess.nochmals = schlecht.length
    const alt = schlecht.map((x) => x.q.z), neu = await Promise.all(schlecht.map(async (x) => alsZeichen(await systemLesen(rang, weich({ w: 1280, h: 256, d: bilder[x.nr]! }, x.q.glatt ? 0.7 : 1.2, 4).d, mess))))
    schlecht.forEach((x, j) => { x.q.z = neu[j]! }); await parsen(); oktavschluessel(gelesen.map((q) => q.z)); erben()
    schlecht.forEach((x, j) => { const m = x.q.z.length ? maengel(x.q.z, x.i) : Infinity; if (m < x.m) { x.m = m; mess.nochmalsBesser++ } else x.q.z = alt[j]! })
  }
  // Noten im anderen System der Akkolade, zum Vergleich
  const neben = (i: number) => { const k = partner(lage, i); return k < 0 ? [] : spalten(klar[k]!, kaesten[k]!) }
  const bessern = (x: { q: { z: Zeichen[] }; i: number }) => { x.q.z = berichtigen(x.q.z, bild, klar[x.i]!, kaesten[x.i]!, eben[x.i]!.koepfe, mess, neben(x.i)) }
  pruefen.forEach(bessern)
  // Wiederholungszeichen gelten für beide Systeme einer Akkolade: steht eines nur oben oder nur unten, ist es verlesen (Leuchtstift, dicker Strich)
  const wdh = (z: Zeichen[]) => z.some((q) => q.s.rhythm.startsWith('repeat'))
  pruefen.forEach((x) => { const p = pruefen.filter((y) => y.i === partner(lage, x.i)); if (p.length && !p.some((y) => wdh(y.q.z))) x.q.z.forEach((q) => { if (q.s.rhythm.startsWith('repeat')) q.s.rhythm = 'barline' }) })
  const luecken: number[][] = []   // ergänzte Stellen: [System, x]
  pruefen.forEach((x) => { const a = abgleichen(x.q.z, klar[x.i]!, kaesten[x.i]!); a.luecken.forEach((j) => luecken.push([x.i, Math.round(a.O[j]!.x)])); mess.breven += kaesten[x.i]!.length; x.q.z = ergaenzen(x.q.z, klar[x.i]!, kaesten[x.i]!, lage[x.i]!.koepfe) })
  mess.ohneNote = luecken.length; gelesen.forEach((q) => bogenPaare(q.z))
  stimmen = await parsen()
  // Wo viel ergänzt wurde, stand vorher zu wenig Richtiges zum Vergleichen: jetzt nochmals (übrig gebliebenes Falsches, etwa Handschrift, fällt weg)
  const viel = pruefen.filter((x) => luecken.some((l) => l[0] === x.i)); if (viel.length) { viel.forEach(bessern); gelesen.forEach((q) => bogenPaare(q.z)); stimmen = await parsen() }
  // Erst jetzt, mit der endgültigen Lage: Was bestätigt das Bild, was ist zu prüfen? Gründe [System, x, Grund] fürs Protokoll
  const gruende: [number, number, string][] = [], takt = takteBestaetigen(gelesen.map((q) => q.z))
  pruefen.forEach((x) => beurteilen(x.q.z, bild, klar[x.i]!, kaesten[x.i]!, neben(x.i), takt).forEach((g) => gruende.push([x.i, ...g])))
  // Gedruckte Striche (voll, halb, klein) am Bild: hinter Schlüssel und Vorzeichnung suchen
  const kreuze = (z: Zeichen[]) => Math.abs(+(/^keySignature_(-?\d)/.exec(z.find((q) => q.s.rhythm.startsWith('keySignature'))?.s.rhythm || '')?.[1] ?? 0)), meist = Math.max(0, ...pruefen.map((x) => kreuze(x.q.z)))
  const striche = gliederung(bild, eben, kaesten, eben.map((l) => l.linien[0]![0]! + (5 + 1.2 * meist) * l.einheit))
  const xml = toXmlString(generateXml({}, stimmen, ''))
  // unsichere Noten nach ihrer Lage im Bild (so stehen sie auch im MusicXML, «imgpos»)
  const sicher: [number, number, number][] = []
  gelesen.forEach((q) => q.z.forEach((x) => { const o = x.s.imageCoordinates; if (o && x.s.rhythm.startsWith('note')) sicher.push([o[0], o[1], Math.round(x.sicher * 1000) / 1000]) }))
  uhr('noten')
  return { xml, systeme: n, zeiten, mess, sicher, guete: gelesen.map((q) => (q.z.length ? [q.g, q.g2] : [0, 0]).map((x) => Math.round(x * 1000) / 1000)), lage, luecken, zeichen, gruende, ...striche }
}

self.onmessage = async (ev: MessageEvent) => {
  const m = ev.data
  try {
    if (!start) { plan = m.plan; liste = m.liste; gpuErzwingen = !!m.gpuErzwingen; start = starten() }
    await start; post({ art: 'bereit', info })
    if (!m.grau) return
    const rang = m.id, gross: Grau = { w: m.w, h: m.h, d: new Uint8Array(m.grau) }, sch: Schalter = { schwelle: m.schwelle ?? 0.8 }
    const fassungen: [string, () => Grau][] = [['unveraendert', () => halb(gross)], ['geglaettet', () => halb(weich(gross, 3, 9))]]
    // Meist genügt eine Lesung. Ist die Seite schwach gelesen (unscharf, gerastert) oder nichts gefunden, folgt eine zweite, geglättete.
    let bestes: { fassung: string; e: Awaited<ReturnType<typeof lesen>> } | null = null, letzter = ''
    const t0 = performance.now(), mittel = (e: { guete: number[][] }) => { const g = e.guete.map((q) => Math.max(q[0]!, q[1]!)).filter((x) => x > 0); return g.length ? g.reduce((x, y) => x + y, 0) / g.length : 0 }
    const noten = (e: { sicher: unknown[] }) => e.sicher.length
    for (const [fassung, bild] of fassungen) {
      try {
        const e = await lesen(rang, bild(), sch, (text, anteil) => post({ art: 'schritt', id: m.id, fassung, text: bestes || letzter ? 'zweiter Versuch, geglättet: ' + text : text, anteil }))
        letzter = ''; if (!bestes || (mittel(e) > mittel(bestes.e) + 0.02 && noten(e) > noten(bestes.e) * 0.85)) bestes = { fassung, e }
        if (mittel(e) >= (m.seitenschwelle ?? 0.72)) break
      } catch (f) { letzter = bestes ? '' : text(f); if (!/No (staffs|noteheads)/.test(text(f))) break }
    }
    if (bestes) post({ art: 'ergebnis', id: m.id, fassung: bestes.fassung, sekunden: (performance.now() - t0) / 1000, ...bestes.e })
    else post({ art: 'ergebnis', id: m.id, fassung: 'unveraendert', sekunden: 0, fehler: letzter })
    post({ art: 'fertig', id: m.id, info })
  } catch (f) { start = helfer.length ? start : null; post({ art: 'abbruch', id: m.id, fehler: text(f) }) }
}
