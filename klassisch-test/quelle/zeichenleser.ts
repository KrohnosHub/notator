// Ersetzt beim Bauen homrlys transformer.ts (siehe bauen.mjs): Das Lesen der Notensysteme läuft in Helfern statt der Reihe nach hier.
// parseStaffs läuft deshalb zweimal: zuerst werden nur die Bilder gesammelt, dann die fertigen Lesungen eingesetzt.
import type { GrayImage } from './homrly/src/image.js'
import { EncodedSymbol } from './homrly/src/vocabulary.js'
export const maxHeight = 256
export const maxWidth = 1280
let bilder: Uint8Array[] | null = null, fertig: EncodedSymbol[][] = [], i = 0
export const sammeln = () => { bilder = []; return bilder }
export const einsetzen = (f: EncodedSymbol[][]) => { bilder = null; fertig = f; i = 0 }
export async function readStaff(_m: unknown, image: GrayImage): Promise<EncodedSymbol[]> {
  if (bilder) { bilder.push(new Uint8Array(image.data)); return [] }
  return fertig[i++] ?? []
}
