// Klassisch-Testseite (Etappe 0): liest eine Seite zweimal (unverändert und geglättet) mit homr, ausserhalb des Haupt-Threads.
// Nutzt homrly (Browser-Fassung von homr) unverändert; Bauanleitung: quelle/README.md. Lizenz: AGPL-3.0 wie homrly.
import * as ort from 'onnxruntime-web'
import {
  Models, loadCv, rgbaToBgr, preprocess, segment, predictionsFromClasses, finishPredictions, detectSystems, parseStaffs, generateXml, toXmlString,
} from './homrly/src/index.js'
import type { Staff } from './homrly/src/model.js'

type Liste = { basis: string; wasm: string; dateien: Record<string, { groesse: number; sha256: string; teile: string[] }> }
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t)

// Modelle liegen in IndexedDB, nicht im Cache-Speicher: Notators Service Worker löscht bei jedem neuen Build alle fremden Caches.
const DB = 'notator-klassisch-test'
function db(): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => r.result.createObjectStore('modelle')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ok(null)
    } catch { ok(null) }
  })
}
async function dbGet(k: string): Promise<ArrayBuffer | undefined> {
  const d = await db(); if (!d) return undefined
  return new Promise((ok) => { const r = d.transaction('modelle').objectStore('modelle').get(k); r.onsuccess = () => { ok(r.result); d.close() }; r.onerror = () => { ok(undefined); d.close() } })
}
async function dbPut(k: string, v: ArrayBuffer): Promise<boolean> {
  const d = await db(); if (!d) return false
  return new Promise((ok) => {
    const t = d.transaction('modelle', 'readwrite'); t.objectStore('modelle').put(v, k)
    t.oncomplete = () => { ok(true); d.close() }; t.onerror = t.onabort = () => { ok(false); d.close() }
  })
}
async function sha256(b: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('')
}

let models: Models | null = null
let info = { geladen: 0, gespeichert: true, ausSpeicher: true, sekunden: 0, threads: 1 }

async function vorbereiten(liste: Liste, ortBasis: string, threads: number) {
  if (models) return
  const t0 = performance.now()
  ort.env.wasm.wasmPaths = { mjs: new URL('ort-wasm-simd-threaded.mjs', ortBasis).href, wasm: liste.wasm }
  ort.env.wasm.numThreads = info.threads = self.crossOriginIsolated ? threads : 1
  const gesamt = Object.values(liste.dateien).reduce((n, e) => n + e.groesse, 0)
  let da = 0
  const lader = async (datei: string) => {
    const e = liste.dateien[datei]
    if (!e) throw new Error('Modell fehlt in der Liste: ' + datei)
    const alt = await dbGet(e.sha256)
    if (alt && alt.byteLength === e.groesse) { da += e.groesse; post({ art: 'laden', da, gesamt, neu: false }); return new Uint8Array(alt) }
    info.ausSpeicher = false
    const alles = new Uint8Array(e.groesse)
    let o = 0
    for (const teil of e.teile) {
      const r = await fetch(new URL(teil, liste.basis))
      if (!r.ok) throw new Error('Modell nicht ladbar (HTTP ' + r.status + ')')
      const c = new Uint8Array(await r.arrayBuffer())
      if (o + c.length > e.groesse) throw new Error('Modell hat eine unerwartete Grösse')
      alles.set(c, o); o += c.length; da += c.length
      post({ art: 'laden', da, gesamt, neu: true })
    }
    // Fremder Server: nur Modelle mit bekannter Prüfsumme verwenden
    if (o !== e.groesse || (await sha256(alles.buffer)) !== e.sha256) throw new Error('Prüfsumme des Modells stimmt nicht – Datei wird nicht verwendet')
    if (!(await dbPut(e.sha256, alles.buffer))) info.gespeichert = false
    return alles
  }
  const m = new Models(lader)
  for (const n of ['segnet', 'encoder', 'decoder', 'staffRelations', 'staffPieces'] as const) await m.session(n)
  models = m
  info.sekunden = (performance.now() - t0) / 1000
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
// Weichzeichnen (Gauss, Sigma 3 bei doppelter Auflösung) und Kontrast wieder anheben: füllt gerasterte Notenköpfe
function glatt(g: Grau): Grau {
  const s = 3, r = 9, k = new Float32Array(2 * r + 1)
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
type Lage = { system: number; einheit: number; linien: number[][]; koepfe: number[][] }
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

async function lesen(bild: { width: number; height: number; data: Uint8ClampedArray }, schritt: (t: string) => void) {
  const zeiten: Record<string, number> = {}
  let t = performance.now()
  const uhr = (n: string) => { const j = performance.now(); zeiten[n] = (j - t) / 1000; t = j }
  const cv = await loadCv()
  schritt('Bild vorbereiten')
  const { original, preprocessed, toInputImage } = preprocess(cv, rgbaToBgr(bild))
  uhr('bild')
  schritt('Linien und Notenköpfe suchen')
  // Kleine Pakete: braucht auf dem Tablet deutlich weniger Arbeitsspeicher als homrs Vorgabe (8)
  const klassen = await segment(await models!.session('segnet'), preprocessed, { batchSize: 2 })
  uhr('segmentierung')
  schritt('Systeme ordnen')
  const p = finishPredictions(cv, predictionsFromClasses(original, preprocessed, klassen))
  const systeme = await detectSystems(models!, p)
  const n = systeme.reduce((a, s) => a + s.staffs.length, 0)
  uhr('systeme')
  schritt('Noten lesen: System 1 von ' + n)
  const stimmen = await parseStaffs(models!, systeme, p.preprocessed, {
    pageToInputImage: toInputImage, onStaffImage: (_b: unknown, i: number) => schritt('Noten lesen: System ' + (i + 1) + ' von ' + n),
  })
  const xml = toXmlString(generateXml({}, stimmen, ''))
  uhr('noten')
  return { xml, systeme: n, zeiten, lage: lageVon(systeme, toInputImage) }
}

self.onmessage = async (ev: MessageEvent) => {
  const m = ev.data
  try {
    await vorbereiten(m.liste, m.ort, m.threads)
    post({ art: 'bereit', info })
    if (!m.grau) return
    const gross: Grau = { w: m.w, h: m.h, d: new Uint8Array(m.grau) }
    for (const fassung of ['unveraendert', 'geglaettet']) {
      const t0 = performance.now()
      const bild = halb(fassung === 'geglaettet' ? glatt(gross) : gross)
      try {
        const e = await lesen(rgba(bild), (text) => post({ art: 'schritt', id: m.id, fassung, text }))
        post({ art: 'ergebnis', id: m.id, fassung, sekunden: (performance.now() - t0) / 1000, ...e })
      } catch (f) {
        post({ art: 'ergebnis', id: m.id, fassung, sekunden: (performance.now() - t0) / 1000, fehler: f instanceof Error ? f.message : String(f) })
      }
    }
    post({ art: 'fertig', id: m.id })
  } catch (f) {
    post({ art: 'abbruch', id: m.id, fehler: f instanceof Error ? f.message : String(f) })
  }
}
