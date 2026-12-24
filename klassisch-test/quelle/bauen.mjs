// Baut ../worker.js aus worker.ts und homrly. Anleitung: README.md
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const hier = new URL('./', import.meta.url), pfad = (p) => fileURLToPath(new URL(p, hier))
const { build } = await import(createRequire(pfad('homrly/package.json')).resolve('esbuild'))
const leer = { name: 'node-module', setup(b) {
  b.onResolve({ filter: /^(fs|path|crypto|worker_threads|perf_hooks)$/ }, (a) => ({ path: a.path, namespace: 'leer' }))
  b.onLoad({ filter: /.*/, namespace: 'leer' }, () => ({ contents: 'export default {}', loader: 'js' }))
} }
await build({
  entryPoints: [pfad('worker.ts')], outfile: pfad('../worker.js'), bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true,
  legalComments: 'none', logLevel: 'warning', plugins: [leer], nodePaths: [pfad('homrly/node_modules')],
  alias: { 'onnxruntime-web': pfad('homrly/node_modules/onnxruntime-web/dist/ort.wasm.min.mjs') }, conditions: ['onnxruntime-web-use-extern-wasm'],
  banner: { js: '/* Notator Klassisch-Testseite. Enthält homrly (https://github.com/goodgriefgnome/homrly), eine Browser-Fassung von homr (https://github.com/liebharc/homr), AGPL-3.0. Quelltext: quelle/ */' },
})
console.log('worker.js gebaut')
