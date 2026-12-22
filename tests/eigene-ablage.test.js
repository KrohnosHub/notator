// Schutz fremder Stücke (Build 488, Entscheid Matthias 23.12.2026): node tests/eigene-ablage.test.js (nur Playwright nötig)
// Google Drive ist nachgebildet und erlaubt absichtlich ALLES (wie ein Ordner mit Schreibfreigabe) – der Schutz muss aus der App kommen.
// Geprüft: Kein schreibender Zugriff auf eine fremde Datei auf irgendeinem Weg; Speichern legt eine eigene Kopie an; für Matthias ändert sich nichts.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const HOME = '144wHwMFQUFhNxcpun6CO9fXtewhFcLe3', ORIGIN = 'https://krohnoshub.github.io';
const DIR = 'application/vnd.google-apps.folder';
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function drive() {
  const d = { files: {}, log: [], n: 0, noOwner: false, noShared: false, slow: 0 };
  d.add = (id, f) => { d.files[id] = Object.assign({ id, name: id, mimeType: 'application/json', parents: [], trashed: false, appProperties: {}, modifiedTime: '2026-12-01T10:00:00Z', data: '{}', owner: 'matthias' }, f); };
  d.add(HOME, { name: 'Notator', mimeType: DIR });
  d.handle = async (route, me) => {
    const rq = route.request(), u = new URL(rq.url()), m = rq.method();
    const send = (st, o) => route.fulfill({ status: st, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: typeof o === 'string' ? o : JSON.stringify(o) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const view = f => { const o = Object.assign({}, f, { ownedByMe: f.owner === me, owners: [{ displayName: f.owner, emailAddress: f.owner + '@x.ch' }] }); delete o.data; delete o.owner; if (d.noOwner) { delete o.ownedByMe; } return o; };
    if (/\/about$/.test(u.pathname)) return send(200, { user: { emailAddress: me + '@x.ch' } });
    const mm = /\/drive\/v3\/files(?:\/([^/]+))?(\/revisions(?:\/([^/]+))?)?$/.exec(u.pathname), id = mm && mm[1] && decodeURIComponent(mm[1]);
    if (!mm) return send(404, {});
    if (d.noShared && id === HOME) return send(404, { error: 'nf' });
    if (mm[2]) return mm[3] ? send(200, d.files[id].revs[mm[3]]) : send(200, { revisions: Object.keys(d.files[id].revs || {}).map((k, i) => ({ id: k, modifiedTime: '2026-12-0' + (i + 1) + 'T10:00:00Z' })) });
    if (m === 'GET' && !id) {
      const q = u.searchParams.get('q') || '', par = (/'([^']+)' in parents/.exec(q) || [])[1], nm = (/name = '([^']+)'/.exec(q) || [])[1], ct = (/name contains '([^']+)'/.exec(q) || [])[1];
      if (d.noShared && par === HOME) return send(404, { error: 'nf' });
      return send(200, { files: Object.values(d.files).filter(f => !f.trashed && (!par || f.parents.includes(par)) && (!nm || f.name === nm) && (!ct || f.name.includes(ct))
        && (!/'me' in owners/.test(q) || f.owner === me) && (!/mimeType = '[^']*folder'/.test(q) || / or /.test(q) || f.mimeType === DIR) && (!/notatorHome/.test(q) || f.appProperties.notatorHome === '1')).map(view) });
    }
    if (m === 'GET') { const f = d.files[id]; if (!f) return send(404, {}); return u.searchParams.get('alt') === 'media' ? send(200, f.data) : send(200, view(f)); }
    // schreibend
    if (d.slow) await new Promise(r => setTimeout(r, d.slow));
    let meta = {}, data = null; const raw = rq.postDataBuffer().toString('utf8'), ct = rq.headers()['content-type'] || '';
    if (/multipart/.test(ct)) { const b = /boundary=(\S+)/.exec(ct)[1], ps = raw.split('--' + b); const body = x => x.slice(x.indexOf('\r\n\r\n') + 4).replace(/\r\n$/, ''); meta = JSON.parse(body(ps[1])); data = body(ps[2]); } else meta = JSON.parse(raw || '{}');
    if (m === 'POST') { const nid = 'neu' + (++d.n) + '_aaaaaaaaaaaa'; d.add(nid, Object.assign({ owner: me, modifiedTime: new Date().toISOString() }, meta, data !== null ? { data } : {})); d.log.push({ m, id: nid, owner: me, me }); return send(200, view(d.files[nid])); }
    const f = d.files[id]; if (!f) return send(404, {});
    d.log.push({ m, id, owner: f.owner, me, meta }); Object.assign(f, meta, data !== null ? { data } : {}); f.modifiedTime = new Date().toISOString(); return send(200, view(f));
  };
  return d;
}

(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : ' – ' + (typeof i === 'string' ? i : JSON.stringify(i)))); };
  const open = async (d, me) => {
    const cx = await b.newContext({ serviceWorkers: 'block' }), p = await cx.newPage();
    await p.route(/^https?:\/\//, r => { const u = r.request().url(); return u.startsWith(ORIGIN + '/notator/') ? (/notator\/(index\.html)?([?#]|$)/.test(u) ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ status: 404, body: '' })) : u.startsWith('https://www.googleapis.com/') ? d.handle(r, me) : r.abort(); });
    p.on('pageerror', e => errs.push(me + ': ' + e.message));
    await p.addInitScript(() => { localStorage.setItem('notatorGdToken', JSON.stringify({ token: 'T', exp: Date.now() + 36e5 })); localStorage.setItem('notatorGdHint', 'alt@x.ch'); window.confirm = () => true; window._pr = null; window.prompt = (t, v) => window._pr || v; });
    await p.goto(ORIGIN + '/notator/'); await p.waitForTimeout(2600); await p.evaluate(() => { closeModal(); });
    return p;
  };
  const piece = async (p, txt) => p.evaluate(t => { gregLibCurrentId = null; gregImportGABCString('%%\n(c4) ' + t + '(f)me(g)te(h) (::)', {}); return JSON.stringify(gregBuildStateObject()); }, txt);
  const save = async p => { await p.evaluate(() => { gregLibSaveCurrent(); }); await p.waitForTimeout(900); return p.evaluate(() => document.getElementById('greg-status') ? document.getElementById('greg-status').textContent : ''); };
  const load = async (p, id) => { await p.evaluate(([id, name]) => { gregLibLoadDrive({ id, name, modifiedTime: '2026-12-01T10:00:00Z' }, null, true); }, [id, d.files[id].name]); await p.waitForTimeout(900); };
  const foreignWrites = d => d.log.filter(x => x.owner !== x.me);

  // ── Matthias: Eigentümer des Ordners, alles wie bisher
  let d = drive(), p = await open(d, 'matthias');
  const st = await piece(p, 'Ti');
  d.add('ORIG_aaaaaaaaaaaa', { name: 'Timete.notator', parents: [HOME], data: st });
  await load(p, 'ORIG_aaaaaaaaaaaa'); await save(p);
  ok('Matthias: eigenes Stück wird direkt überschrieben', d.log.length === 1 && d.log[0].m === 'PATCH' && d.log[0].id === 'ORIG_aaaaaaaaaaaa', d.log);
  await piece(p, 'Neu'); await p.evaluate(() => { window._pr = 'Mein Neues'; }); await save(p);
  const nf = Object.values(d.files).find(f => f.name === 'Mein Neues.notator');
  ok('Matthias: neues Stück liegt im Ordner «Liturgie › Notator»', nf && nf.parents[0] === HOME);
  ok('Matthias: kein zusätzlicher Ordner angelegt', !Object.values(d.files).some(f => f.mimeType === DIR && f.id !== HOME));
  d.add('VONROMAN_aaaaaaaa', { name: 'Kyrie.notator', parents: [HOME], owner: 'roman', data: st });
  await load(p, 'VONROMAN_aaaaaaaa'); await save(p);
  ok('Matthias: fremdes Stück im eigenen Ordner → «Kyrie (Kopie)»', Object.values(d.files).some(f => f.name === 'Kyrie (Kopie).notator' && f.owner === 'matthias'));
  ok('Matthias: fremde Datei unberührt', !foreignWrites(d).length, foreignWrites(d));
  await p.context().close();

  // ── Testerin mit Schreibfreigabe auf den Ordner von Matthias
  d = drive(); d.add('ORIG_aaaaaaaaaaaa', { name: 'Timete.notator', parents: [HOME], data: st }); d.add('ORIG2_aaaaaaaaaaa', { name: 'Zweites.notator', parents: [HOME], data: st });
  const before = JSON.stringify(d.files);
  p = await open(d, 'eva');
  await load(p, 'ORIG_aaaaaaaaaaaa');
  await p.evaluate(() => { gregImportGABCString('%%\n(c4) An(f)ders(g) (::)', {}); });
  const msg = await save(p);
  const home = Object.values(d.files).find(f => f.appProperties.notatorHome === '1'), copy = Object.values(d.files).find(f => f.name === 'Timete.notator' && f.owner === 'eva');
  ok('Testerin: eigener Ordner «Notator» angelegt', home && home.owner === 'eva' && home.name === 'Notator');
  ok('Testerin: Speichern legt eine Kopie im eigenen Ordner an', copy && home && copy.parents[0] === home.id, Object.keys(d.files));
  ok('Testerin: Kopie trägt Herkunft', copy && copy.appProperties.origin === 'ORIG_aaaaaaaaaaaa' && /Timete.*matthias/.test(copy.description || ''), copy && copy.description);
  ok('Testerin: Kopie enthält die Änderung, Original nicht', copy && /An/.test(copy.data) && d.files.ORIG_aaaaaaaaaaaa.data === st);
  await save(p); await p.evaluate(() => { gregImportGABCString('%%\n(c4) Drit(f)tes(g) (::)', {}); }); await save(p);
  ok('Testerin: weiteres Speichern überschreibt die eigene Kopie', Object.values(d.files).filter(f => f.owner === 'eva' && /\.notator$/.test(f.name)).length === 1 && /Drit/.test(copy.data));
  // alle anderen Wege auf das fremde Stück
  const tries = await p.evaluate(async () => {
    const id = 'ORIG2_aaaaaaaaaaa', r = {}, t = async (n, f) => { try { await f(); r[n] = 'geschrieben'; } catch (e) { r[n] = e.foreign ? 'geschützt' : 'Fehler: ' + e.message; } };
    await t('umbenennen', () => gdRename(id, 'x.notator', true)); await t('löschen', () => gdTrash(id, true)); await t('wiederherstellen', () => gdUntrash(id, true));
    await t('überschreiben', () => gdUpload('x.notator', { entries: [] }, id, true)); await t('Datei-Upload', () => gdUploadBlob('x', new Blob(['x']), 'application/json', null, id));
    await t('einordnen', () => ntLibSaveMeta({ kind: 'drive', file: { id }, meta: {} }, ntMetaNorm({ season: 'Advent' }), true)); return r;
  });
  ok('Testerin: Umbenennen/Löschen/Überschreiben/Einordnen fremder Dateien gesperrt', Object.values(tries).every(v => v === 'geschützt'), tries);
  // Bibliothek: automatische Einordnung und Bedienung
  await p.evaluate(() => { window._ntAutoClassDone = false; gregLibShowModal(); }); await p.waitForTimeout(1500);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#modal-btns div')].filter(x => x.style.margin === '2px 0px').map(x => ({ t: x.textContent, n: x.querySelectorAll('button').length })));
  ok('Testerin: Bibliothek zeigt eigene und freigegebene Stücke', rows.length === 3, rows);
  ok('Testerin: fremde Stücke mit 🔒 und ohne ✎/🗑, eigene mit', rows.filter(r => /🔒 von matthias/.test(r.t)).length === 2 && rows.every(r => /🔒/.test(r.t) ? r.n === 1 : r.n === 4), rows);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  // offline geändert, später abgeglichen; gleichzeitig nochmals gespeichert: genau eine Kopie
  d.slow = 300;
  await load(p, 'ORIG2_aaaaaaaaaaa'); await p.evaluate(() => { gregLibSaveCurrent(); setTimeout(() => gregLibSyncPending(false), 60); setTimeout(() => gregLibSaveCurrent(), 120); }); await p.waitForTimeout(3000); d.slow = 0;
  ok('Testerin: gleichzeitiges Speichern und Abgleichen ergibt genau eine Kopie', Object.values(d.files).filter(f => f.owner === 'eva' && /^Zweites/.test(f.name)).length === 1, Object.values(d.files).map(f => f.name + '/' + f.owner));
  // Mappe
  await p.evaluate(() => { window._pr = 'Sonntag'; ntMappeSaveAs(); }); await p.waitForTimeout(1200);
  const mf = Object.values(d.files).find(f => f.name === 'Mappen');
  ok('Testerin: Mappen im eigenen Ordner', mf && mf.owner === 'eva' && mf.parents[0] === home.id);
  ok('Testerin: KEIN schreibender Zugriff auf fremde Dateien', !foreignWrites(d).length, foreignWrites(d));
  const o0 = JSON.parse(before); ok('Testerin: Originale bytegleich', Object.keys(o0).every(k => JSON.stringify(d.files[k]) === JSON.stringify(o0[k])));
  // Eigentümer nicht feststellbar → nichts überschreiben
  const n0 = d.log.length; d.noOwner = true;
  const r2 = await p.evaluate(async () => { for (const k in _ntFileInfo) delete _ntFileInfo[k]; try { await gdUpload('x.notator', { entries: [] }, 'ORIG_aaaaaaaaaaaa', true); return 'geschrieben'; } catch (e) { return 'nein'; } });
  ok('Eigentümer unbekannt → nicht geschrieben', r2 === 'nein' && d.log.length === n0); d.noOwner = false;
  await p.context().close();

  // ── Neue Person ohne Zugriff auf den Ordner von Matthias
  d = drive(); d.noShared = true; p = await open(d, 'neu'); await piece(p, 'Ti'); await p.evaluate(() => { window._pr = 'Erstes'; }); await save(p);
  const f1 = Object.values(d.files).find(f => f.name === 'Erstes.notator');
  ok('Ohne Freigabe: Speichern geht in den eigenen Ordner', f1 && d.files[f1.parents[0]].appProperties.notatorHome === '1');
  ok('Ohne Freigabe: Bibliothek lädt', (await p.evaluate(() => gdList(false).then(l => l.length))) === 1);
  ok('Ordner nur einmal angelegt', Object.values(d.files).filter(f => f.appProperties.notatorHome === '1').length === 1);
  // frühere Fassungen
  f1.revs = { r1: st, r2: f1.data, r3: f1.data };
  await p.evaluate(() => { ntRevisionsShow(); }); await p.waitForTimeout(600);
  const labels = await p.evaluate(() => [...document.querySelectorAll('#modal-btns button')].map(x => x.textContent));
  ok('Frühere Fassungen: Liste ohne die aktuelle', labels.length === 3, labels);
  await p.evaluate(() => { document.querySelectorAll('#modal-btns button')[1].click(); }); await p.waitForTimeout(700);
  ok('Frühere Fassung geladen, noch nicht gespeichert', await p.evaluate(() => ntIsDirty() || document.getElementById('greg-gabc-out').value.includes('Ti')));
  await p.context().close();

  ok('keine Seitenfehler', !errs.length, errs.join(' | '));
  if (msg) ok('Meldung nennt die Kopie', /Kopie/.test(msg), msg);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'alle bestanden'); process.exit(bad ? 1 : 0);
})();
