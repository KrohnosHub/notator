// NOH-Notenbibliothek (noh/): lädt die Seite mit ihrer CSP über einen abgefangenen Ursprung, klickt die wichtigsten
// Knöpfe und meldet CSP-Verstösse («Refused …») und Skriptfehler. Build 456: NOH ohne Inline-Skripte und -Handler.
//   node tests/noh.test.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext();
  // Seiten unter http://local.test/ aus dem Repo ausliefern (eigener Ursprung, damit 'self' in der CSP gilt); alles andere sperren
  await ctx.route(/^https?:\/\//, r => {
    const u = new URL(r.request().url());
    if (u.host !== 'local.test') return r.abort();
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, contentType: TYP[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const p = await ctx.newPage();
  const fehler = [];
  p.on('console', m => { if (/Refused|Content Security/i.test(m.text())) fehler.push('CSP: ' + m.text().slice(0, 200)); });
  p.on('pageerror', e => fehler.push('Skriptfehler: ' + e.message));
  const neueSeiten = [];
  ctx.on('page', pg => neueSeiten.push(pg));
  let n = 0;
  const pruefe = (name, ok) => { n++; if (!ok) fehler.push('FEHLER ' + name); else console.log('ok      ' + name); };
  const show = sel => p.$eval(sel, e => e.classList.contains('show'));

  await p.goto('http://local.test/noh/index.html');
  await p.waitForTimeout(800);
  pruefe('Liste geladen', (await p.$$('#list [data-act="openPdf"]')).length > 10);
  pruefe('keine Inline-Handler im DOM', !(await p.evaluate(() => [...document.querySelectorAll('*')].some(e => [...e.attributes].some(a => /^on/.test(a.name))))));

  await p.click('#list [data-act="toggleFav"]');
  pruefe('Favorit', (await p.$eval('#list [data-act="toggleFav"]', e => e.textContent)) === '★');
  await p.click('#list [data-act="toggleSet"]');
  pruefe('Setlist', (await p.$eval('#setcount', e => e.textContent)) === '1');

  await p.click('#list [data-act="openNote"]');
  pruefe('Notiz öffnet', await show('#overlay'));
  await p.waitForFunction(() => document.activeElement && document.activeElement.id === 'noteText');   // die Seite setzt den Fokus nach 50 ms; sonst geht «Enter» ins falsche Feld
  await p.fill('#tagInput', 'probe'); await p.press('#tagInput', 'Enter');
  pruefe('Tag gesetzt', (await p.$$('#myTags [data-act="delTag"]')).length === 1);
  await p.click('#myTags [data-act="delTag"]');
  pruefe('Tag entfernt', (await p.$$('#myTags [data-act="delTag"]')).length === 0);
  await p.click('#overlay .sheet', { position: { x: 10, y: 10 } });
  pruefe('Klick im Fenster schliesst nicht', await show('#overlay'));
  await p.click('#overlay', { position: { x: 3, y: 3 } });
  pruefe('Klick daneben schliesst', !(await show('#overlay')));

  await p.click('#tab-set');
  pruefe('Setlist-Ansicht', (await p.$eval('#view-set', e => getComputedStyle(e).display)) !== 'none');
  await p.click('#view-set [data-act="toggleSet"]');
  pruefe('aus Setlist entfernt', (await p.$eval('#setcount', e => e.textContent)) === '0');
  await p.click('#tab-lib');

  await p.fill('#q', 'Puer'); await p.waitForTimeout(200);
  await p.click('#clear');
  pruefe('Suche leeren', (await p.$eval('#q', e => e.value)) === '');
  const opts = await p.$$eval('#f-fest option', x => x.map(o => o.value));
  if (opts.length > 1) { await p.click('#fbtn'); await p.waitForTimeout(200); const vor = await p.$$eval('#list > *', x => x.length); await p.selectOption('#f-fest', opts[1]); await p.waitForTimeout(200);
    pruefe('Festtag-Filter', (await p.$$eval('#list > *', x => x.length)) !== vor);
    await p.click('[data-act="resetFilters"]'); await p.waitForTimeout(200); pruefe('Filter zurücksetzen', (await p.$eval('#f-fest', e => e.value)) === opts[0]); }

  await p.click('#list [data-act="openNotator"]'); await p.waitForTimeout(300);
  pruefe('Notator öffnet', neueSeiten.some(pg => /#song=/.test(pg.url())));

  await p.goto('http://local.test/noh/index.html#v=choral'); await p.waitForTimeout(800);
  const oc = await p.$('#list [data-act="openChModal"]');
  pruefe('Choral-Ansicht', !!oc);
  if (oc) { await oc.click(); await p.waitForTimeout(200); pruefe('Choral-Fenster', await show('#chOverlay'));
    await p.click('#chSheet [data-act="closeCh"]'); pruefe('Choral-Fenster schliesst', !(await show('#chOverlay'))); }
  const vorher = neueSeiten.length;
  const t = await p.$('#list [data-act="openNotatorText"]');
  if (t) { await t.click(); await p.waitForTimeout(300); pruefe('Notator aus Choral', neueSeiten.length > vorher && /#song=/.test(neueSeiten[neueSeiten.length - 1].url())); }

  await b.close();
  const echt = fehler.filter(f => !/^ok/.test(f));
  console.log(echt.length ? '\n' + echt.join('\n') : '\n' + n + ' Prüfungen, alles ok.');
  process.exit(echt.length ? 1 : 0);
})();
