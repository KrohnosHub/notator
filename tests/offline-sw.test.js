// Offline nach einem Update (Build 539): node tests/offline-sw.test.js (ohne Abhängigkeiten)
// Führt sw.js mit nachgebildetem Cache-Speicher aus. Geprüft: Bibliotheken, Klänge und NOH überstehen ein Update, auch vom alten Aufbau her;
// Bibliotheken sind ohne Besuch der Orgelansicht da; fremde Caches derselben Adresse bleiben; die Adressen stimmen mit dem Programm überein.
const fs = require('fs'), vm = require('vm'), path = require('path'), W = path.join(__dirname, '..');
const quelle = fs.readFileSync(path.join(W, 'sw.js'), 'utf8'), O = 'https://x.io';
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(i))); };
const url = r => typeof r === 'string' ? new URL(r, O + '/notator/').href : r.url;
function welt() {
  const s = {}, w = { s, online: true, kaputt: null, netz: [] };
  const mk = () => { const m = new Map(); return { m, keys: async () => [...m.keys()].map(u => ({ url: u })), addAll: async l => l.forEach(x => m.set(url(x), new Response('shell'))), put: async (r, a) => { m.set(url(r), a); }, match: async r => { const v = m.get(url(r)); return v && v.clone(); } }; };
  w.caches = { open: async n => s[n] || (s[n] = mk()), keys: async () => Object.keys(s), delete: async n => delete s[n], match: async r => { for (const c of Object.values(s)) { const v = await c.match(r); if (v) return v; } } };
  w.fetch = async r => { const u = url(r); if (!w.online || (w.kaputt && w.kaputt.test(u))) throw new Error('offline'); w.netz.push(u); return new Response('netz'); };
  w.lauf = ver => {
    const h = {}; vm.runInNewContext(quelle.replace(/notator-v\d+/, 'notator-v' + ver), { caches: w.caches, URL, Promise, Response, console, fetch: w.fetch, self: { addEventListener: (t, f) => { h[t] = f; }, skipWaiting() {}, location: { origin: O }, clients: { claim() {} } } });
    return { ev: async t => { let p; h[t]({ waitUntil: x => { p = x; } }); await p; await new Promise(r => setTimeout(r, 20)); }, get: async (u, mode) => { let p, w; h.fetch({ request: { method: 'GET', url: u, mode: mode || 'cors' }, respondWith: x => { p = x; }, waitUntil: x => { w = x; } }); try { const r = !!(await p); await w; return r; } catch (e) { return false; } } };
  };
  return w;
}
(async () => {
  const libs = [...quelle.matchAll(/'(https:\/\/cdn[^']+\.js)'/g)].map(m => m[1]), prog = fs.readFileSync(path.join(W, 'index.html'), 'utf8');
  const benutzt = [...new Set([...prog.matchAll(/https:\/\/(?:cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\/[^'"\s;]+\.js(?=['"])/g)].map(m => m[0]))];
  ok('alle Bibliotheksadressen des Programms sind vorgemerkt', libs.length >= 4 && benutzt.every(u => libs.includes(u)) && libs.every(u => benutzt.includes(u)), { libs, benutzt });
  const klang = 'https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/church_organ-mp3/C4.mp3', noh = O + '/notator/noh/data.js';
  const w = welt(); w.s['planer-v1'] = { m: new Map(), match: async () => undefined };
  // alter Aufbau: alles in einem Cache
  const alt = await w.caches.open('notator-v10'); await alt.put(klang, new Response('k')); await alt.put(noh, new Response('n')); await alt.put(O + '/notator/index.html', new Response('alt'));
  let s = w.lauf(11); await s.ev('install'); await s.ev('activate'); await s.get(O + '/notator/', 'navigate'); w.online = false;
  for (const u of libs) ok('offline ohne Besuch der Orgelansicht: ' + u.split('/').pop(), await s.get(u));
  ok('Klänge aus dem alten Cache übernommen', await s.get(klang)); ok('NOH übernommen', await s.get(noh));
  w.online = true; s = w.lauf(12); w.netz.length = 0; await s.ev('install'); await s.ev('activate'); await s.get(O + '/notator/', 'navigate');
  ok('Update lädt vorhandene Bibliotheken nicht neu', !w.netz.some(u => libs.includes(u)), w.netz);
  w.online = false; ok('nach dem nächsten Update offline: Bibliotheken, Klang, NOH, App', (await Promise.all([...libs, klang, noh, O + '/notator/index.html'].map(u => s.get(u)))).every(Boolean));
  ok('alte App-Caches weg, fremde Caches bleiben', JSON.stringify(Object.keys(w.s).sort()) === JSON.stringify(['notator-libs-v1', 'notator-v12', 'planer-v1']), Object.keys(w.s));
  const w2 = welt(); w2.kaputt = /abcjs/; s = w2.lauf(1); await s.ev('install'); await s.ev('activate'); w2.kaputt = null;
  ok('scheitert eine Bibliothek, startet die App trotzdem und holt sie später', await s.get(libs[0]) && (w2.online = false, await s.get(libs[0])));
  console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
