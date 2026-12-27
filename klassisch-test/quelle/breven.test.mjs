// node breven.test.mjs – Prüfung von breven.ts an gezeichneten Notensystemen (braucht wie bauen.mjs homrly/node_modules)
import { createRequire } from 'node:module'
const esbuild = createRequire(new URL('./homrly/package.json', import.meta.url))('esbuild')
const r = await esbuild.build({ entryPoints: [new URL('./breven.ts', import.meta.url).pathname], bundle: true, format: 'esm', write: false, logLevel: 'error' })
const B = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].contents).toString('base64'))
let fehler = 0
const eq = (n, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b), ok = x === y; if (!ok) fehler++; console.log((ok ? '  ✓ ' : '  ✗ ') + n + (ok ? '' : `\n     ist  ${x}\n     soll ${y}`)) }
const w = 900, h = 300, u = 15, T = 100, d = new Uint8Array(w * h).fill(255), S = (x) => Math.round(0.02 * x)
const voll = (x0, x1, y0, y1, v = 0) => { for (let x = Math.round(x0); x <= x1; x++) for (let y = Math.round(y0); y <= y1; y++) d[(y + S(x)) * w + x] = v }
for (let k = 0; k < 5; k++) voll(50, 850, T + k * u, T + k * u + 1)
const striche = (x, y0, y1) => { voll(x - 14, x - 12, y0, y1); voll(x + 12, x + 14, y0, y1) }
const ein = (x, hoehe) => { const y = T + hoehe * u + 0.5; striche(x, y - 14, y + 14); voll(x - 14, x + 14, y - 7, y - 5); voll(x - 14, x + 14, y + 5, y + 7) }
const terz = (x, m) => { const y = T + m * u + 0.5; striche(x, y - 20, y + 20); voll(x - 14, x + 14, y - 14, y - 12); voll(x - 14, x + 14, y - 3, y + 3); voll(x - 14, x + 14, y + 12, y + 14) }
const kopf = (x, hoehe) => { voll(x - 8, x + 8, T + hoehe * u - 6, T + hoehe * u + 6); K.push([x, T + hoehe * u + S(x)]) }, K = []
ein(200, 2); ein(200, -1.5); terz(300, 3); ein(400, 2.5)
voll(500, 501, T, T + 4 * u); voll(526, 527, T, T + 2 * u)   // Taktstrich und Hals: kein Kasten
kopf(150, 3.5); kopf(150, 2.5); kopf(600, 3.5); kopf(600, 2.5); kopf(680, 3); kopf(680, 2); kopf(760, 3.5); kopf(760, 2.5)
const bild = { w, h, d }, L = { system: 0, einheit: u, linien: [50, 450, 850].map((x) => [x, T + S(x), T + 4 * u + S(x)]), koepfe: K }
const br = B.brevenFinden(bild, L)
eq('Kästen: Duodezime, Terz, einzelner Ton zwischen den Linien; Taktstrich und Hals nicht', br.map((b) => [Math.round(b.x), b.hoehen]), [[200, [2, -1.5]], [300, [3.5, 2.5]], [400, [2.5]]])
// Lesung: Rezitationston falsch (300), Akkord bei 680 ausgelassen, ganze Note bei 850 erfunden, offener Bogen
const z = [], sym = (rhythm, pitch = '.', x = null, slur = '_') => z.push({ s: { rhythm, pitch, lift: '_', articulation: '_', slur, position: 'upper', coordinates: x === null ? undefined : new Float32Array([x, 128]), imageCoordinates: x === null ? undefined : [x, T + 40] }, sicher: 0.9 })
const akk = (x, a, b, wert = 'note_4', slur) => { sym(wert, b, x, slur); sym('chord'); sym(wert, a, x) }
sym('clef_G2'); sym('keySignature_2'); akk(152, 'A4', 'F4'); akk(303, 'D5', 'A4', 'note_1'); akk(598, 'A4', 'F4', 'note_4', 'slurStart'); akk(762, 'A4', 'F4')
const aus = B.ergaenzen(z, L, br.filter((b) => b.x > 250 && b.x < 350)), zeig = (l) => l.filter((q) => q.s.rhythm.startsWith('note')).map((q) => q.s.rhythm.slice(5) + q.s.pitch + q.s.lift).join(' ')
eq('falscher Rezitationston nach dem Bild gesetzt, ausgelassener Akkord ergänzt', zeig(aus), '4F4_ 4A4_ 1F4# 1A4_ 4F4_ 4A4_ 4G4_ 4B4_ 4F4_ 4A4_')
eq('Ergänztes gilt als unsicher', aus.filter((q) => q.sicher < 0.6).length, 2)
sym('note_1', 'B4', 845); eq('erfundene ganze Note in leerer Strecke fällt weg', zeig(B.ergaenzen(z, L, [])).includes('1B4'), false)
B.bogenPaare(aus); eq('Bogen ohne Ende entfernt', aus.filter((q) => (q.s.slur || '').includes('slur')).length, 0)
const o = ['clef_G2', 'clef_G2', 'clef_G2_8vb'].map((c) => [{ s: { rhythm: c }, sicher: 1 }]); eq('einzelner Oktavschlüssel berichtigt', [B.oktavschluessel(o), o[2][0].s.rhythm], [1, 'clef_G2'])
// berichtigen: zwei Systeme einer Akkolade, Köpfe ohne Hals
{
  const Z = [], n = (l, sl = '_') => l.forEach(([t, x, r], i) => { if (i) Z.push({ s: { rhythm: 'chord' }, sicher: 1 }); Z.push({ s: { rhythm: r || 'note_4', pitch: t, lift: '_', articulation: '_', slur: sl, position: 'upper', coordinates: new Float32Array([x, 128]), imageCoordinates: [x, T + 40] }, sicher: 0.9 }) })
  Z.push({ s: { rhythm: 'clef_G2' }, sicher: 1 }, { s: { rhythm: 'keySignature_2' }, sicher: 1 })
  // gedruckt (Köpfe): 150 A4/F4, 600 A4/F4, 680 B4/G4, 760 A4/F4 – die Lesung: 150 als Achtel, 600 mit falschem Unterton, 680 mit falscher Lage, 760 doppelt
  n([['A4', 148, 'note_8'], ['F4', 152, 'note_8']], 'beamStart'); n([['A4', 598], ['C4', 603]]); n([['B4', 640], ['G4', 636]]); n([['A4', 758], ['F4', 762]]); n([['A4', 770], ['F4', 771]])
  const m = { doppelt: 0, ton: 0, wert: 0, einzeln: 0, zeichen: 0, hand: 0 }, a = B.berichtigen(Z, bild, { ...L, koepfe: K }, [], K, m)
  eq('Achtel ohne Hals → Viertel, falscher Ton nach dem Kopf, Doppeltes weg, Vorzeichnung gilt', zeig(a), '4A4_ 4F4# 4A4_ 4F4# 4B4_ 4G4_ 4A4_ 4F4#')
  eq('Zählung fürs Protokoll', m, { doppelt: 1, ton: 1, wert: 1, einzeln: 0, zeichen: 2, hand: 0 }); eq('x-Lage vom Kopf übernommen', Math.abs(a.find((q) => q.s.pitch === 'B4').s.coordinates[0] - 680) < 25, true)
}
{
  // nur der Unterton gelesen, wo wie überall ein Doppelgriff steht; und ein erfundener Einzelton, wo keiner der Köpfe passt
  const Z = [], n = (l) => l.forEach(([t, x], i) => { if (i) Z.push({ s: { rhythm: 'chord' }, sicher: 1 }); Z.push({ s: { rhythm: 'note_4', pitch: t, lift: t[0] === 'F' ? '#' : '_', articulation: '_', slur: '_', position: 'upper', coordinates: new Float32Array([x, 128]), imageCoordinates: [x, T + 40] }, sicher: 0.9 }) })
  Z.push({ s: { rhythm: 'clef_G2' }, sicher: 1 }, { s: { rhythm: 'keySignature_2' }, sicher: 1 }); n([['A4', 150], ['F4', 150]]); n([['F4', 600]]); n([['B4', 680], ['G4', 680]]); n([['A4', 760], ['F4', 760]])
  eq('fehlender Oberton aus dem Bild ergänzt', zeig(B.berichtigen(Z, bild, { ...L, koepfe: K }, [], K, { doppelt: 0, ton: 0, wert: 0, einzeln: 0, zeichen: 0, hand: 0 })), '4A4_ 4F4# 4F4# 4A4_ 4B4_ 4G4_ 4A4_ 4F4#')
}
{
  // Was unsicher ist, entscheidet das Bild (Meldung 26.12.2026: viele richtige Noten markiert, falsche nicht)
  const Z = [], n = (l) => l.forEach(([t, x], i) => { if (i) Z.push({ s: { rhythm: 'chord' }, sicher: 1 }); Z.push({ s: { rhythm: 'note_4', pitch: t, lift: t[0] === 'F' ? '#' : '_', articulation: '_', slur: '_', position: 'upper', coordinates: new Float32Array([x, 128]), imageCoordinates: [x, T + 40] }, sicher: 0.3 }) })
  Z.push({ s: { rhythm: 'clef_G2' }, sicher: 1 }, { s: { rhythm: 'keySignature_2' }, sicher: 1 }); n([['A4', 150], ['F4', 150]]); n([['A4', 600], ['F4', 600]]); n([['B4', 680], ['G4', 680]]); n([['A4', 760], ['F4', 760]])
  const LK = { ...L, koepfe: K }, unsicher = () => Z.filter((q) => q.s.rhythm === 'note_4' && q.sicher < 0.6).length
  eq('schwach gelesen, aber vom Bild bestätigt → nicht markiert', [B.beurteilen(Z, bild, LK, []).length, unsicher()], [0, 0])
  Z.forEach((q) => { q.sicher = 0.95 }); Z.find((q) => q.s.pitch === 'G4').s.pitch = 'E4'
  eq('sicher gelesen, aber im Bild steht ein anderer Ton → markiert', [B.beurteilen(Z, bild, LK, []).map((g) => g[1]), unsicher()], [['Höhe'], 1])
  const vier = [0, 1, 2, 3].map((i) => ({ system: 0, linien: [[0, 100 * i, 0]] })); eq('vier Systeme in einer Klammer: je zwei gehören zusammen', [0, 1, 2, 3].map((i) => B.partner(vier, i)), [1, 0, 3, 2])
}
{
  // Akkolade ohne Hälse: gedruckte Zeichen in beiden Systemen, dazu Striche von Hand (nur in einem System, über den Rand hinaus)
  const W = 900, H = 420, D = new Uint8Array(W * H).fill(255), b = { w: W, h: H, d: D }, ink = (x0, x1, y0, y1, v = 0) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) D[y * W + x] = v }
  const sys = (T) => { for (let k = 0; k < 5; k++) ink(50, 850, T + k * u, T + k * u + 1); const kk = [200, 260, 420, 480, 560, 640, 760].map((x) => { ink(x - 7, x + 7, T + 32, T + 44); return [x, T + 38] }); return { system: 0, einheit: u, linien: [50, 450, 850].map((x) => [x, T, T + 4 * u]), koepfe: kk } }
  const A = sys(80), Z = sys(260), strich = (T, x, a, e) => ink(x, x + 1, Math.round(T + a * u), Math.round(T + e * u))
  for (const T of [80, 260]) { strich(T, 330, -0.7, 0.7); strich(T, 520, 1, 3); strich(T, 700, 0, 4) }
  strich(80, 380, -2, 5.5); strich(80, 600, 1, 3); strich(260, 805, -0.7, 0.7); ink(780, 830, 70, 95, 90)   // Einsatzstrich, halber Strich nur oben, kleiner Strich unten bei Gekritzel oben
  const g = B.gliederung(b, [A, Z], [[], []], [150, 150]), s = g.striche.map(([i, x, a]) => i + ':' + Math.round(x / 10) * 10 + a)
  eq('Striche: klein, halb, voll in beiden Systemen; von Hand gezogene nicht; kleiner Strich gilt auch, wo oben Gekritzel steht', s.sort(), ['0:330klein', '0:520halb', '0:700voll', '1:330klein', '1:520halb', '1:700voll', '1:810klein'].sort())
  eq('Satz ohne Hälse erkannt, am Zeilenende kein Taktstrich', [g.psalm, g.offen], [[0, 1], [0, 1]])
}
{
  // Schlüssel nur im ersten System gedruckt (Meldung 27.12.2026, «Mein Jesulein»): das zweite wurde als Bassschlüssel gelesen
  const W = 900, H = 420, D = new Uint8Array(W * H).fill(255), b = { w: W, h: H, d: D }, ink = (x0, x1, y0, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) D[y * W + x] = 0 }
  const sys = (T, nr) => { for (let k = 0; k < 5; k++) ink(50, 850, T + k * u, T + k * u + 1); return { system: nr, einheit: u, linien: [50, 450, 850].map((x) => [x, T, T + 4 * u]), koepfe: [[200, T + 32]] } }, A = sys(80, 0), Z = sys(260, 1); ink(60, 85, 60, 160)
  const z = (c, t, l) => [{ s: { rhythm: c } }, { s: { rhythm: 'keySignature_0' } }, { s: { rhythm: 'note_4', pitch: t, lift: l } }], S = [{ z: z('clef_G2', 'G4', '_'), i: 0 }, { z: z('clef_F4', 'A2', '#'), i: 1 }]
  eq('kein Schlüssel gedruckt → der vorige gilt weiter, Ton nach der Lage im System', [B.ohneSchluessel(b, A), B.ohneSchluessel(b, Z), B.schluesselErben(S, b, [A, Z]), S[1].z.map((q) => [q.s.rhythm, q.s.pitch, q.s.lift].filter(Boolean).join())], [false, true, 1, ['clef_G2', 'keySignature_0', 'note_4,F4,#']])
  const T = (l) => l.map((r) => ({ s: { rhythm: r } })), n = (d) => 'note_' + d, zz = T([n(4), n(4), 'barline', n(2), 'barline', n(4), 'rest_4', 'barline', n(8), n(8), n(4), 'barline', n(4), n(8), 'barline', n(2), 'chord', n(4), 'barline']), ok = B.takteBestaetigen([zz])
  eq('Notenwerte bestätigt, wo der Takt aufgeht', zz.map((q, i) => ok.has(q) ? i : -1).filter((i) => i >= 0), [0, 1, 3, 5, 6, 8, 9, 10])
}
process.exit(fehler ? 1 : 0)
