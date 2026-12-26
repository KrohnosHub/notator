// Langsames Laden (Build 498, Meldung Matthias): Die Seite ist 1.7 MB gross. Kommt sie stockend an (Tablet, schwaches WLAN), darf die
// Startroutine nicht loslaufen, bevor alle Skripte da sind – sonst bleibt der leere Editor stehen und Links (#song=…) werden ignoriert.
// Liefert index.html in zwei Teilen mit Pause aus (Server im Testprozess). Aufruf: node tests/langsam-laden.test.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
// Schnittstellen: jeweils nach einem Skriptblock (dort hält der Browser an, frühere Blöcke laufen schon)
const cuts = []; for (let i = html.indexOf('</script>'); i >= 0; i = html.indexOf('</script>', i + 1)) cuts.push(i + 9);
const GABC = 'name: Verbum caro factum est;\n%%\n(c4) Ver(f)bum(g) ca(h)ro(g) (::)';
(async () => {
  let cut = 0, wait = 0;
  const srv = http.createServer((q, r) => {
    if (!/^\/(index\.html)?(\?|$)/.test(q.url)) { r.statusCode = 404; r.end(); return; }
    r.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (!wait) { r.end(html); return; }
    r.write(html.slice(0, cut)); setTimeout(() => r.end(html.slice(cut)), wait);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); let bad = 0;
  const ok = (n, c, info) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c ? '' : ' – ' + JSON.stringify(info))); };
  const lauf = async (name, c, w, hash) => {
    cut = c; wait = w;
    const ctx = await b.newContext({ viewport: { width: 800, height: 1280 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    // Index A–Z und Download liefert auf localhost sonst der lokale Server
    await ctx.route(u => !u.href.startsWith(base) || /_gregobase/.test(u.pathname), r => {
      const u = r.request().url();
      if (/_gregobase_incipit/.test(u)) return r.fulfill({ contentType: 'text/html', body: '<a href="/chant/4711">Verbum caro factum est</a> <a href="/chant/4712">Verbum caro factum est (alio modo)</a>' });
      if (/_gregobase_download/.test(u)) return r.fulfill({ contentType: 'text/plain', body: GABC });
      return r.abort();
    });
    // zuletzt am Bearbeiten – der Start muss trotzdem «Ansehen» sein
    await ctx.addInitScript(() => localStorage.setItem('notatorGregMode', 'details'));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + hash); await p.waitForTimeout(3000);
    const r = await p.evaluate(() => { const s = id => { const e = document.getElementById(id); return !!e && e.getBoundingClientRect().height > 0; };
      const m = document.getElementById('modal-bg');
      return { modus: window._gregMode, spalte: s('greg-input-panel'), dialog: m.classList.contains('open') ? m.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : '', status: (document.getElementById('greg-status') || {}).textContent }; });
    r.errs = errs;
    ok(name + ': «Ansehen», keine Seitenfehler', r.modus === 'view' && !r.spalte && !errs.length, r);
    if (hash) {
      // ohne Google-Anmeldung fragt Notator zuerst; danach Trefferliste aus GregoBase
      ok(name + ': Link gelesen, Titel im Dialog', /Verbum caro factum est/.test(r.dialog), r);
      const k = p.getByText('Direkt in GregoBase suchen'); if (await k.count()) await k.click();
      await p.waitForTimeout(800);
      const l = await p.evaluate(() => document.getElementById('modal-bg').textContent.replace(/\s+/g, ' '));
      ok(name + ': GregoBase-Trefferliste zum Titel', /alio modo/.test(l), l.slice(0, 200));
    }
    else ok(name + ': Bibliothek öffnet sich', !!r.dialog, r);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-' + name.replace(/\W+/g, '_') + '.png' });
    await ctx.close();
  };
  const H = '#song=' + encodeURIComponent('Verbum caro factum est');
  await lauf('schnell, Link', 0, 0, H);
  for (let i = 1; i < cuts.length - 1; i++) await lauf('Pause nach Skript ' + (i + 1) + ', Link', cuts[i], 2500, H);
  await lauf('Pause nach Skript 2, ohne Link', cuts[1], 2500, '');
  await b.close(); srv.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
