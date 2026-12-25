// Modelle holen: aus der Browser-Datenbank, sonst aus dem Netz. Fremde Server liefern nur Dateien mit bekannter Prüfsumme.
export type Datei = { groesse: number; sha256: string; teile: string[] }
export type Liste = { quellen: string[]; wasm: string; wasmGpu: string; dateien: Record<string, Datei> }

// IndexedDB, nicht Cache-Speicher: Notators Service Worker löscht bei jedem neuen Build alle fremden Caches.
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
export async function dbGet(k: string): Promise<ArrayBuffer | undefined> {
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
// Modelle früherer Fassungen löschen (rund 160 MB)
export async function dbAufraeumen(behalten: Set<string>): Promise<void> {
  const d = await db(); if (!d) return
  await new Promise<void>((ok) => {
    const t = d.transaction('modelle', 'readwrite'), c = t.objectStore('modelle').openKeyCursor(), s = t.objectStore('modelle')
    c.onsuccess = () => { const q = c.result; if (q) { if (!behalten.has(String(q.key))) s.delete(q.key); q.continue() } }
    t.oncomplete = t.onerror = t.onabort = () => { d.close(); ok() }
  })
}
async function sha256(b: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('')
}
async function teilHolen(liste: Liste, teil: string): Promise<Uint8Array> {
  let fehler: unknown = null
  for (const q of liste.quellen) {
    for (let n = 0; n < 2; n++) try {
      const r = await fetch(new URL(teil, q)); if (!r.ok) throw new Error('HTTP ' + r.status)
      return new Uint8Array(await r.arrayBuffer())
    } catch (f) { fehler = f }
  }
  throw new Error('Lesemodell nicht ladbar – Internetverbindung prüfen (' + (fehler instanceof Error ? fehler.message : fehler) + ')')
}
/** Sorgt dafür, dass eine Datei auf dem Gerät liegt, und gibt sie zurück. dazu(bytes, neu) meldet den Fortschritt. */
export async function dateiHolen(liste: Liste, name: string, dazu?: (n: number, neu: boolean) => void): Promise<{ bytes: Uint8Array; gespeichert: boolean }> {
  const e = liste.dateien[name]; if (!e) throw new Error('Modell fehlt in der Liste: ' + name)
  const alt = await dbGet(e.sha256)
  if (alt && alt.byteLength === e.groesse) { dazu?.(e.groesse, false); return { bytes: new Uint8Array(alt), gespeichert: true } }
  const alles = new Uint8Array(e.groesse); let o = 0
  for (const t of e.teile) {
    const c = await teilHolen(liste, t); if (o + c.length > e.groesse) throw new Error('Modell hat eine unerwartete Grösse')
    alles.set(c, o); o += c.length; dazu?.(c.length, true)
  }
  if (o !== e.groesse || (await sha256(alles.buffer)) !== e.sha256) throw new Error('Prüfsumme des Modells stimmt nicht – Datei wird nicht verwendet')
  return { bytes: alles, gespeichert: await dbPut(e.sha256, alles.buffer) }
}
