// Rechnet für worker.ts: Bildkacheln einteilen (segnet), Notensysteme lesen (encoder, decoder). Es laufen mehrere Helfer nebeneinander;
// einer davon kann die Grafikkarte benutzen (WebGPU). Netze: homr (CC BY-SA 4.0), hier verkleinert – siehe README.md.
import * as ort from 'onnxruntime-web'
import { dateiHolen, type Liste } from './laden.js'

type Sitzung = ort.InferenceSession
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t)
const W = 320, KLASSEN = 6, BREITE = 1280, HOEHE = 256
let gpu = false, liste: Liste
const offen = new Map<string, Promise<Sitzung>>()
function sitzung(n: 'segnet' | 'encoder' | 'decoder'): Promise<Sitzung> {
  let s = offen.get(n)
  if (!s) {
    s = dateiHolen(liste, n + (gpu ? '-gpu' : '')).then(({ bytes }) => ort.InferenceSession.create(bytes, gpu ? { executionProviders: ['webgpu'] } : { executionProviders: ['wasm'] }))
    s.catch(() => offen.delete(n)); offen.set(n, s)
  }
  return s
}

/** Kacheln (je W×W Grauwerte) → Klasse je Bildpunkt. */
async function kacheln(d: Uint8Array): Promise<Uint8Array> {
  const p = W * W, n = d.length / p, ein = new Float32Array(n * 3 * p), aus = new Uint8Array(n * p)
  for (let k = 0; k < n; k++) for (let i = 0; i < p; i++) ein[k * 3 * p + i] = ein[(k * 3 + 1) * p + i] = ein[(k * 3 + 2) * p + i] = d[k * p + i]!
  const r = await (await sitzung('segnet')).run({ input: new ort.Tensor('float32', ein, [n, 3, W, W]) }), o = r.output!.data as Float32Array
  for (let k = 0; k < n; k++) for (let i = 0; i < p; i++) {
    let b = 0, bv = o[k * KLASSEN * p + i]!
    for (let c = 1; c < KLASSEN; c++) { const v = o[(k * KLASSEN + c) * p + i]!; if (v > bv) { bv = v; b = c } }
    aus[k * p + i] = b
  }
  r.output!.dispose(); return aus
}
/** Bild eines Notensystems (1280×256 Grauwerte) → Merkmale. */
async function merkmale(d: Uint8Array): Promise<Float32Array> {
  const ein = new Float32Array(d.length); for (let i = 0; i < d.length; i++) ein[i] = (d[i]! / 255 - 0.7931) / 0.1738
  const r = await (await sitzung('encoder')).run({ input: new ort.Tensor('float32', ein, [1, 1, HOEHE, BREITE]) })
  const a = (r.output!.data as Float32Array).slice(); r.output!.dispose(); return a
}
/** Merkmale → Zeichenfolge: je Zeichen 6 Nummern, Ort im Bild, 6 Wahrscheinlichkeiten. */
async function zeichen(c: Float32Array) {
  const r = await (await sitzung('decoder')).run({ context: new ort.Tensor('float32', c, [1, BREITE, 512]) })
  const a = { z: Int32Array.from(r.zeichenfolge!.data as BigInt64Array, Number), ort: (r.orte!.data as Float32Array).slice(), p: (r.sicherheit!.data as Float32Array).slice() }
  Object.values(r).forEach((t) => t.dispose()); return a
}

self.onmessage = async (ev: MessageEvent) => {
  const m = ev.data, t0 = performance.now()
  try {
    if (m.typ === 'start') {
      liste = m.liste; gpu = !!m.gpu
      ort.env.wasm.wasmPaths = { mjs: m.mjs, wasm: gpu ? liste.wasmGpu : liste.wasm }
      ort.env.wasm.numThreads = (self as unknown as { crossOriginIsolated: boolean }).crossOriginIsolated ? m.threads : 1
      for (const n of m.netze) await sitzung(n)
      let karte = ''
      if (gpu) { const a = await (ort.env.webgpu as { adapter?: { info?: Record<string, string> } }).adapter; karte = a?.info ? [a.info.vendor, a.info.architecture, a.info.description].filter(Boolean).join(' ') : '' }
      return post({ nr: m.nr, karte, threads: ort.env.wasm.numThreads, ms: performance.now() - t0 })
    }
    if (m.typ === 'seg') { const a = await kacheln(m.d); return post({ nr: m.nr, a, ms: performance.now() - t0 }, [a.buffer]) }
    if (m.typ === 'enc') { const a = await merkmale(m.d); return post({ nr: m.nr, a, ms: performance.now() - t0 }, [a.buffer]) }
    if (m.typ === 'dec') return post({ nr: m.nr, a: await zeichen(m.d), ms: performance.now() - t0 })
    if (m.typ === 'lesen') { const c = await merkmale(m.d), t1 = performance.now(), a = await zeichen(c); return post({ nr: m.nr, a, ms: performance.now() - t0, enc: t1 - t0 }) }
  } catch (f) { post({ nr: m.nr, fehler: f instanceof Error ? f.message : String(f) }) }
}
