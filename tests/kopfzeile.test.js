// Kopfzeile (Build 486, Meldung Matthias): Titel, Choral/Orgel, Netzstatus, Bibliothek, Menü dürfen sich nie überdecken oder
// aus dem Bild laufen – online/offline, mit und ohne «Installieren». Aufruf: node tests/kopfzeile.test.js [Bilder-Ordner]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let bad = 0; const dir = process.argv[2];
  for (const w of [320, 360, 393, 412, 700, 701, 800, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.route(/^https?:\/\//, r => r.abort());
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(1500);
    for (const ok of [true, false]) for (const inst of [false, true]) {
      const r = await p.evaluate(([ok, inst]) => {
        try { closeModal(); } catch (e) {}
        NT_NET.ok = ok; ntNetShow(); document.getElementById('nt-install-btn').style.display = inst ? '' : 'none';
        const els = [document.getElementById('hdr-left'), document.getElementById('hdr-build'), ...document.querySelectorAll('#hdr-tabs .b, #hdr-right > .b')].filter(e => e.getBoundingClientRect().width > 0);
        const f = [], R = els.map(e => [e.id, e.getBoundingClientRect()]);
        R.forEach(([n, a], i) => { if (a.left < 0 || a.right > innerWidth) f.push(n + ' aus dem Bild');
          R.slice(i + 1).forEach(([m, c]) => { if (a.left < c.right - .5 && c.left < a.right - .5 && a.top < c.bottom && c.top < a.bottom) f.push(n + ' × ' + m); }); });
        { const n = document.getElementById('hdr-build'), q = n.getBoundingClientRect(), k = document.getElementById('hdr').getBoundingClientRect(); if (n.textContent !== 'Build ' + NOTATOR_BUILD_ID || q.width < 12 || q.bottom > k.bottom + .5 || q.top < k.top) f.push('Build-Nummer nicht sichtbar'); }
        const h = document.querySelector('#hdr h1'); const l = document.getElementById('hdr-left');
        return { f, titel: Math.round(l.clientWidth) + '/' + Math.round(h.scrollWidth), farbe: getComputedStyle(document.getElementById('nt-net')).color };
      }, [ok, inst]);
      if (r.farbe !== (ok ? 'rgb(111, 212, 155)' : 'rgb(255, 138, 128)')) r.f.push('Farbe ' + r.farbe);
      if (r.f.length) bad++;
      console.log((r.f.length ? '  ✗ ' : '  ✓ ') + w + ' px, ' + (ok ? 'online' : 'offline') + (inst ? ', Installieren' : '') + ' (Titel ' + r.titel + ')' + (r.f.length ? ' – ' + r.f.join('; ') : ''));
      if (dir && !inst) await p.screenshot({ path: path.join(dir, w + (ok ? '-on' : '-off') + '.png'), clip: { x: 0, y: 0, width: w, height: 45 } });
    }
    await p.close();
  }
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
