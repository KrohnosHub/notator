// CSP-Test (Build 452): script-src erlaubt nur die genauen Pfade der verwendeten Bibliotheken.
// 1. Statisch: jede im Code fest eingetragene externe Skript-URL muss von script-src gedeckt sein
//    (sonst blockiert der Browser sie nach einem Versionswechsel still).
// 2. Im Browser (nur mit --libs DIR, Ordner mit den npm-Paketen pdfjs-dist@3.11.174, jspdf@2.5.1, abcjs@6.7.1
//    entpackt als <name>-<version>/package/…): CDN-Adressen werden auf die lokalen Dateien umgeleitet;
//    geprüft wird, dass pdf.js samt Worker, jsPDF, abcjs und die Google-Anmeldung laden und eine fremde
//    jsdelivr-Adresse blockiert wird.
//
//    Mit --live (GitHub Action) werden die echten CDN-Dateien geladen.
//
//   node tests/csp.test.js [--libs DIR | --live]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const csp = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1];
if (!csp) { console.log('FEHLER: keine CSP in index.html'); process.exit(1); }
const dir = name => ((csp.split(';').map(s => s.trim()).find(s => s.startsWith(name + ' ')) || '').split(/\s+/).slice(1));
const allowed = (url, srcs) => srcs.some(s => /^https:/.test(s) && (s.endsWith('/') ? url.startsWith(s) : url === s || url.startsWith(s + '/')));

let fehler = 0;
const scriptSrc = dir('script-src'), workerSrc = dir('worker-src');
const urls = new Set();
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return walk(p);
  if (!/\.js$/.test(e.name) || /vendor/.test(p)) return;
  for (const m of fs.readFileSync(p, 'utf8').matchAll(/https:\/\/[^'"\s)]+\.js(?=['"])|https:\/\/accounts\.google\.com\/gsi\/client/g)) urls.add(m[0]);
});
walk(path.join(ROOT, 'src/js'));
for (const u of urls) {
  const ok = allowed(u, scriptSrc) || (/worker/.test(u) && allowed(u, workerSrc));
  console.log((ok ? 'ok      ' : 'FEHLER  ') + u);
  if (!ok) fehler++;
}
if (scriptSrc.some(s => /^https:\/\/[^/]+$/.test(s))) { console.log('FEHLER  script-src enthält einen ganzen Host: ' + scriptSrc.filter(s => /^https:\/\/[^/]+$/.test(s)).join(' ')); fehler++; }

const li = process.argv.indexOf('--libs');
const LIVE = process.argv.includes('--live');
if (li < 0 && !LIVE) { console.log(fehler ? fehler + ' Fehler' : 'Statisch ok (Browserprüfung mit --libs DIR).'); process.exit(fehler ? 1 : 0); }
const LIBS = LIVE ? null : process.argv[li + 1];
const MAP = {
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/': 'pdfjs-dist-3.11.174/package/build/',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/': 'jspdf-2.5.1/package/dist/',
  'https://cdn.jsdelivr.net/npm/abcjs@6.7.1/': 'abcjs-6.7.1/package/',
};
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const verstoesse = [];
  p.on('console', m => { if (/Refused to|Content Security Policy/.test(m.text())) verstoesse.push(m.text().slice(0, 200)); });
  await p.route(/^https?:\/\//, r => {
    const u = r.request().url();
    if (u.startsWith('https://cdn.jsdelivr.net/gh/')) return r.fulfill({ status: 200, contentType: 'application/javascript', body: 'window._fremd = 1;' });
    if (LIVE) return /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|accounts\.google\.com)\//.test(u) ? r.continue() : r.abort();
    for (const k in MAP) if (u.startsWith(k)) {
      const f = path.join(LIBS, MAP[k], u.slice(k.length).replace('dist/', 'dist/'));
      if (fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
    }
    if (u.startsWith('https://accounts.google.com/gsi/client')) return r.fulfill({ status: 200, contentType: 'application/javascript', body: 'window._gsiTest = 1;' });
    return r.abort();
  });
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.waitForTimeout(3000);
  const res = await p.evaluate(() => new Promise(resolve => {
    const out = { pdfjs: !!window.pdfjsLib, jspdf: !!(window.jspdf && window.jspdf.jsPDF) };
    const add = (src) => new Promise(ok => { const s = document.createElement('script'); s.src = src; s.onload = () => ok('geladen'); s.onerror = () => ok('blockiert'); document.head.appendChild(s); });
    (async () => {
      try {
        const doc = new window.jspdf.jsPDF(); doc.text('CSP-Test', 20, 20);
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(doc.output('arraybuffer')), isEvalSupported: false }).promise;
        const tc = await (await pdf.getPage(1)).getTextContent();
        out.worker = tc.items.map(i => i.str).join('');
      } catch (e) { out.worker = 'Fehler: ' + e.message; }
      out.abcjs = await add('https://cdn.jsdelivr.net/npm/abcjs@6.7.1/dist/abcjs-basic-min.js') + (window.ABCJS ? ' (ABCJS da)' : '');
      out.gsi = await add('https://accounts.google.com/gsi/client');
      out.fremd = await add('https://cdn.jsdelivr.net/gh/irgendwer/irgendwas/x.js') + (window._fremd ? ' (AUSGEFÜHRT!)' : '');
      resolve(out);
    })();
  }));
  await b.close();
  const soll = { pdfjs: true, jspdf: true, worker: 'CSP-Test', abcjs: 'geladen (ABCJS da)', gsi: 'geladen', fremd: 'blockiert' };
  for (const k in soll) { const ok = res[k] === soll[k]; console.log((ok ? 'ok      ' : 'FEHLER  ') + k + ': ' + res[k]); if (!ok) fehler++; }
  const unerwartet = verstoesse.filter(v => !/irgendwer/.test(v));
  if (unerwartet.length) { console.log('CSP-Verstösse:\n  ' + unerwartet.join('\n  ')); fehler += unerwartet.length; }
  console.log(fehler ? fehler + ' Fehler' : 'Alles ok.');
  process.exit(fehler ? 1 : 0);
})();
