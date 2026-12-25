// Probe für die Grafikkarte: rechnet sie dasselbe wie der Prozessor? Die Sollwerte stehen in modelle.json («probe»), erzeugt mit modelle/bauen.py.
// Gezeichnetes Notensystem (nur gerechnet, damit es auf jedem Gerät gleich aussieht)
export function probe() {
  const zeichnen = (w: number, h: number, u: number, y0: number, xs: number) => {
    const d = new Uint8Array(w * h).fill(255), dunkel = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < w && y < h) d[y * w + x] = 20 }
    for (let l = 0; l < 5; l++) for (let x = 0; x < w; x++) { dunkel(x, y0 + l * u); dunkel(x, y0 + l * u + 1) }
    for (let k = 0; xs + k * u * 5 < w - u; k++) {
      const cx = xs + k * u * 5, cy = y0 + 4 * u - ((k * 3) % 8) * (u / 2)
      for (let y = -u; y <= u; y++) for (let x = -u; x <= u; x++) if ((x * x) / (u * u * 0.42) + (y * y) / (u * u * 0.24) <= 1) dunkel(cx + x, Math.round(cy + y))
      for (let y = 0; y < 3.4 * u; y++) for (let x = 0; x < 2; x++) dunkel(cx + Math.round(u * 0.6) + x, Math.round(cy - y))
    }
    return d
  }
  const eine = zeichnen(320, 320, 18, 120, 40), kachel = new Uint8Array(4 * 320 * 320); for (let i = 0; i < 4; i++) kachel.set(eine, i * 320 * 320)
  return { kachel, system: zeichnen(1280, 256, 16, 96, 60) }
}
const SEG_RASTER = 8
/** Klassen jedes 8. Punkts als Ziffernfolge. */
export const segKurz = (a: Uint8Array) => { let s = ''; for (let y = 4; y < 320; y += SEG_RASTER) for (let x = 4; x < 320; x += SEG_RASTER) s += a[y * 320 + x]; return s }
export const encKurz = (a: Float32Array) => Array.from({ length: 200 }, (_, i) => Math.round(a[(i * 3271 + 17) % a.length]! * 1000) / 1000)
export function pruefSeg(a: Uint8Array, soll: string) {
  for (let k = 0; k < 4; k++) {
    const s = segKurz(a.subarray(k * 102400, (k + 1) * 102400)); let g = 0, n = 0, v = 0
    for (let i = 0; i < soll.length; i++) { if (s[i] === soll[i]) g++; if (soll[i] !== '0') { n++; if (s[i] === soll[i]) v++ } }
    if (g < soll.length * 0.97 || v < n * 0.85) throw new Error('rechnet ungenau (Bild ' + Math.round((100 * g) / soll.length) + ' %, Zeichen ' + Math.round((100 * v) / n) + ' %)')
  }
}
export function pruefEnc(a: Float32Array, soll: number[]) { const x = encKurz(a); let xy = 0, xx = 0, yy = 0; soll.forEach((v, i) => { xy += v * x[i]!; xx += x[i]! * x[i]!; yy += v * v }); const c = xy / Math.sqrt(xx * yy); if (!(c > 0.98)) throw new Error('rechnet ungenau (System ' + c.toFixed(3) + ')') }
