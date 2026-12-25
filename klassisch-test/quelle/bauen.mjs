// Baut ../worker.js aus worker.ts und homrly. Anleitung: README.md
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const hier = new URL('./', import.meta.url), pfad = (p) => fileURLToPath(new URL(p, hier))
const { build } = await import(createRequire(pfad('homrly/package.json')).resolve('esbuild'))
const leer = { name: 'node-module', setup(b) {
  b.onResolve({ filter: /^(fs|path|crypto|worker_threads|perf_hooks)$/ }, (a) => ({ path: a.path, namespace: 'leer' }))
  b.onLoad({ filter: /.*/, namespace: 'leer' }, () => ({ contents: 'export default {}', loader: 'js' }))
} }
// parseStaffs liest nicht selbst, sondern bekommt die Lesungen der Helfer (zeichenleser.ts)
const ersatz = { name: 'zeichenleser', setup(b) { b.onResolve({ filter: /^\.\/transformer\.js$/ }, () => ({ path: pfad('zeichenleser.ts') })) } }
const gemeinsam = {
  bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, legalComments: 'none', logLevel: 'warning', nodePaths: [pfad('homrly/node_modules')], conditions: ['onnxruntime-web-use-extern-wasm'],
}
const ORT = pfad('homrly/node_modules/onnxruntime-web/dist/'), KOPF = '/* Notator, Notenleser. Enthält homrly (https://github.com/goodgriefgnome/homrly), eine Browser-Fassung von homr (https://github.com/liebharc/homr), AGPL-3.0. Quelltext: quelle/ */'
await build({ ...gemeinsam, entryPoints: [pfad('worker.ts')], outfile: pfad('../worker.js'), plugins: [leer, ersatz], alias: { 'onnxruntime-web': ORT + 'ort.wasm.min.mjs' }, banner: { js: KOPF } })
await build({ ...gemeinsam, entryPoints: [pfad('helfer.ts')], outfile: pfad('../helfer.js'), plugins: [leer], alias: { 'onnxruntime-web': ORT + 'ort.wasm.min.mjs' }, banner: { js: KOPF } })
await build({ ...gemeinsam, entryPoints: [pfad('helfer.ts')], outfile: pfad('../helfer-gpu.js'), plugins: [leer], alias: { 'onnxruntime-web': ORT + 'ort.webgpu.min.mjs' }, banner: { js: KOPF } })
console.log('worker.js, helfer.js und helfer-gpu.js gebaut')
