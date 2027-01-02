// Nichts Neueres überschreiben (Build 539): node tests/konflikte.test.js (nur Playwright nötig; Google Drive ist nachgebildet)
// Geprüft: zwei Geräte, zwei Tabs, offline gespeichert und später abgeglichen, schnelles Doppelspeichern mit Ausfall, verlorene Antwort, Umbenennen,
// ältere Einträge ohne Merkmale – und dass ohne fremde Änderung nie gefragt wird. Choral und «Klassisch».
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const HOME = '144wHwMFQUFhNxcpun6CO9fXtewhFcLe3', ORIGIN = 'https://krohnoshub.github.io', ID = 'ORIG_aaaaaaaaaaaa';
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function drive() {
  const d = { files: {}, n: 0, rev: 0, slow: 0, puts: 0, vor: null, nach: null, offline: new Set() };
  d.add = (id, f) => { d.files[id] = Object.assign({ id, name: id, mimeType: 'application/json', parents: [HOME], trashed: false, appProperties: {}, modifiedTime: '2026-12-01T10:00:00Z', headRevisionId: 'r' + (++d.rev), data: '{}' }, f); };
  d.add(HOME, { name: 'Notator', mimeType: 'application/vnd.google-apps.folder', parents: [] });
  d.handle = async (route, wer) => {
    const rq = route.request(), u = new URL(rq.url()), m = rq.method(), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (d.offline.has(wer)) return route.abort();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: H });
    const send = (st, o) => route.fulfill({ status: st, headers: H, contentType: 'application/json', body: typeof o === 'string' ? o : JSON.stringify(o) });
    const view = f => { const o = Object.assign({ ownedByMe: true, owners: [{ displayName: 'M' }], lastModifyingUser: { displayName: 'M' } }, f); delete o.data; return o; };
    if (/\/about$/.test(u.pathname)) return send(200, { user: { emailAddress: 'm@x.ch' } });
    const mm = /\/drive\/v3\/files(?:\/([^/]+))?$/.exec(u.pathname), id = mm && mm[1]; if (!mm) return send(404, {});
    if (m === 'GET' && !id) return send(200, { files: Object.values(d.files).filter(f => !f.trashed && f.parents.includes(HOME)).map(view) });
    const f = d.files[id]; if (id && !f) return send(404, {});
    if (m === 'GET') return u.searchParams.get('alt') === 'media' ? send(200, f.data) : send(200, view(f));
    if (d.slow) await new Promise(r => setTimeout(r, d.slow));
    let meta, data = null; const raw = rq.postDataBuffer().toString('utf8'), ct = rq.headers()['content-type'] || '';
    if (/multipart/.test(ct)) { const ps = raw.split('--' + /boundary=(\S+)/.exec(ct)[1]), body = x => x.slice(x.indexOf('\r\n\r\n') + 4).replace(/\r\n$/, ''); meta = JSON.parse(body(ps[1])); data = body(ps[2]); d.puts++; if (d.vor && d.vor(d.puts)) return route.abort(); } else meta = JSON.parse(raw || '{}');
    let z = f; if (m === 'POST') { const nid = 'neu' + (++d.n) + '_aaaaaaaaaaaa'; d.add(nid, {}); z = d.files[nid]; }
    Object.assign(z, meta, { modifiedTime: new Date().toISOString() }, data !== null ? { data, headRevisionId: 'r' + (++d.rev) } : {});
    if (data !== null && d.nach && d.nach(d.puts)) return route.abort();   // gespeichert, aber die Antwort geht verloren
    return send(200, view(z));
  };
  return d;
}
(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : ' – ' + JSON.stringify(i))); };
  const seite = async (d, cx, wer) => {
    const p = await cx.newPage();
    await p.route(/^https?:\/\//, r => { const u = r.request().url(); return u.startsWith(ORIGIN + '/notator/') ? (/notator\/(index\.html)?([?#]|$)/.test(u) ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ status: 404, body: '' })) : u.startsWith('https://www.googleapis.com/') ? d.handle(r, wer) : r.abort(); });
    p.on('pageerror', e => errs.push(wer + ': ' + e.message));
    await p.addInitScript(() => { localStorage.setItem('notatorGdToken', JSON.stringify({ token: 'T', exp: Date.now() + 36e5 })); window.confirm = () => true; window.prompt = (t, v) => v; });
    await p.goto(ORIGIN + '/notator/'); await p.waitForTimeout(2600); await p.evaluate(() => closeModal()); return p;
  };
  const geraet = async (d, wer) => seite(d, await b.newContext({ serviceWorkers: 'block' }), wer);
  const kl = { an: false };
  const edit = (p, w) => p.evaluate(([w, k]) => { if (k) { kl.sc.title = w; klChanged(); } else gregImportGABCString('%%\n(c4) ' + w + '(f)me(g) (::)', {}); }, [w, kl.an]);
  const save = async (p, ms) => { await p.evaluate(k => { k ? klSave() : gregLibSaveCurrent(); }, kl.an); await p.waitForTimeout(ms || 800); };
  const load = async (p, id) => { await p.evaluate(id => { gregLibLoadDrive({ id: id, name: 'Stück.notator', modifiedTime: '2026-12-01T10:00:00Z' }, null, true); }, id || ID); await p.waitForTimeout(800); };
  const frage = p => p.evaluate(() => document.getElementById('modal-bg').classList.contains('open') ? document.getElementById('modal-title').textContent : '');
  const klick = async (p, t) => { await p.evaluate(t => { [...document.querySelectorAll('#modal-btns button')].find(x => x.textContent.includes(t)).click(); }, t); await p.waitForTimeout(900); };
  const status = p => p.evaluate(k => document.getElementById(k ? 'kl-status' : 'greg-status').textContent, kl.an);
  const W = /PCx|TABx|Einsx|Zweix|Dreix|Offx|Tix/g, in_ = s => [...new Set(String(s).match(W) || [])].join(), inh = (d, id) => in_(d.files[id || ID].data);
  const offen = p => p.evaluate(k => JSON.stringify(k ? klState() : gregBuildStateObject()), kl.an).then(in_);
  const lokal = p => p.evaluate(async k => { const r = await gregLibGet(k ? kl.libId : gregLibCurrentId); return { s: JSON.stringify(r.state), pending: !!r.pending, driveId: r.driveId, title: r.title }; }, kl.an).then(r => Object.assign(r, { s: in_(r.s) }));

  for (const art of ['Choral', 'Klassisch']) {
    kl.an = art === 'Klassisch'; console.log(art);
    let d = drive(); const p0 = await geraet(d, 'x');
    const start = await p0.evaluate(k => { if (k) { switchTab('klassisch'); const s = klNewScore('satb'); s.parts[0].ms[0].v[0] = [{ p: [[0, 5]], d: 4 }]; s.title = 'Tix'; klLoadScore(s, {}); return JSON.stringify(klState()); } gregImportGABCString('%%\n(c4) Tix(f)me(g) (::)', {}); return JSON.stringify(gregBuildStateObject()); }, kl.an);
    await p0.context().close();
    const neu = async () => { d = drive(); d.add(ID, { name: 'Stück.notator', data: start }); const pc = await geraet(d, 'pc'), tab = await geraet(d, 'tab'); await load(pc); await load(tab); return [pc, tab]; };
    let [pc, tab] = await neu();
    // ohne fremde Änderung: nie fragen
    for (const w of ['Einsx', 'Zweix', 'PCx']) { await edit(pc, w); await save(pc); }
    ok('mehrmals speichern ohne Rückfrage', await frage(pc) === '' && inh(d) === 'PCx', [await frage(pc), inh(d)]);
    // zwei Geräte
    await edit(tab, 'TABx'); await save(tab);
    ok('zweites Gerät wird gefragt, Drive bleibt unverändert', /Neuere Fassung/.test(await frage(tab)) && inh(d) === 'PCx', [await frage(tab), inh(d)]);
    ok('eigene Fassung ist lokal gesichert', (await lokal(tab)).s === 'TABx' && (await lokal(tab)).pending);
    if (process.env.SHOT && !kl.an) await tab.screenshot({ path: process.env.SHOT });
    await klick(tab, 'als Kopie');
    let l = await lokal(tab);
    ok('«als Kopie»: beide Fassungen in Drive, weiter in der Kopie', inh(d) === 'PCx' && l.driveId !== ID && inh(d, l.driveId) === 'TABx' && /Fassung/.test(l.title) && !l.pending, l);
    await edit(tab, 'Dreix'); await save(tab); ok('danach geht Speichern in die Kopie', inh(d) === 'PCx' && inh(d, l.driveId) === 'Dreix' && await frage(tab) === '');
    await pc.context().close(); await tab.context().close();
    // laden / überschreiben / später
    [pc, tab] = await neu(); await edit(pc, 'PCx'); await save(pc); await edit(tab, 'TABx'); await save(tab); await klick(tab, 'laden');
    ok('«neuere laden»: Stück und Eintrag zeigen die neuere Fassung', await offen(tab) === 'PCx' && (await lokal(tab)).s === 'PCx' && !(await lokal(tab)).pending && inh(d) === 'PCx', [await offen(tab), await lokal(tab)]);
    await tab.evaluate(k => { k ? klUndo() : gregUndo(); }, kl.an); ok('«Rückgängig» holt die eigene Fassung zurück', await offen(tab) === 'TABx', await offen(tab));
    await save(tab); ok('danach Speichern ohne weitere Frage', inh(d) === 'TABx' && await frage(tab) === '', [inh(d), await frage(tab)]);
    await edit(pc, 'Einsx'); await save(pc); await klick(pc, 'überschreiben'); ok('«überschreiben»', inh(d) === 'Einsx' && !(await lokal(pc)).pending);
    await edit(tab, 'Zweix'); await save(tab); await klick(tab, 'Später');
    ok('«später»: nicht in Drive, Meldung sagt es, bleibt vorgemerkt', inh(d) === 'Einsx' && /neuere Fassung/.test(await status(tab)) && (await lokal(tab)).pending, await status(tab));
    await tab.evaluate(() => gregLibSyncPending(false)); await tab.waitForTimeout(600); ok('automatischer Abgleich überschreibt nicht und fragt nicht', inh(d) === 'Einsx' && await frage(tab) === '');
    await save(tab); ok('nächstes Speichern fragt wieder', /Neuere/.test(await frage(tab))); await klick(tab, 'Später');
    await tab.reload(); await tab.waitForTimeout(3000); await tab.evaluate(() => closeModal());
    await edit(tab, 'Dreix'); await save(tab); ok('auch nach dem Neuladen', /Neuere/.test(await frage(tab)) && inh(d) === 'Einsx', [await frage(tab), inh(d)]);
    await pc.context().close(); await tab.context().close();
    // offline gespeichert, später abgeglichen
    [pc, tab] = await neu(); d.offline.add('tab'); await edit(tab, 'Offx'); await save(tab); ok('offline: lokal gesichert', (await lokal(tab)).pending);
    d.offline.clear(); await tab.evaluate(() => gregLibSyncPending(false)); await tab.waitForTimeout(700); ok('wieder online, ohne fremde Änderung: wird hochgeladen', inh(d) === 'Offx' && !(await lokal(tab)).pending);
    d.offline.add('tab'); await edit(tab, 'TABx'); await save(tab); await load(pc); await edit(pc, 'PCx'); await save(pc); d.offline.clear(); await tab.evaluate(() => gregLibSyncPending(false)); await tab.waitForTimeout(700);
    ok('wieder online, fremde Änderung: bleibt stehen', inh(d) === 'PCx' && (await lokal(tab)).s === 'TABx' && (await lokal(tab)).pending, inh(d));
    await pc.context().close(); await tab.context().close();
    // schnelles Doppelspeichern, zweiter Upload scheitert
    [pc, tab] = await neu(); d.slow = 700; d.puts = 0; d.vor = n => n === 2;
    await edit(pc, 'Einsx'); await save(pc, 250); await edit(pc, 'Zweix'); await save(pc, 2600); l = await lokal(pc);
    ok('Doppelspeichern, 2. Upload scheitert: letzter Stand bleibt lokal und vorgemerkt', l.s === 'Zweix' && l.pending && inh(d) === 'Einsx', [l, inh(d)]);
    d.vor = null; d.slow = 0; await pc.evaluate(() => gregLibSyncPending(false)); await pc.waitForTimeout(600); ok('… und wird ohne Rückfrage nachgeholt', inh(d) === 'Zweix' && !(await lokal(pc)).pending && await frage(pc) === '');
    d.slow = 500; await edit(pc, 'Dreix'); await save(pc, 150); await edit(pc, 'PCx'); await save(pc, 150); await edit(pc, 'Einsx'); await save(pc, 2600); d.slow = 0; ok('dreimal rasch: letzter Stand in Drive, keine Frage', inh(d) === 'Einsx' && !(await lokal(pc)).pending && await frage(pc) === '', [inh(d), await frage(pc)]);
    // Antwort verloren
    d.nach = () => true; await edit(pc, 'Zweix'); await save(pc); d.nach = null; ok('Antwort verloren: gilt als nicht hochgeladen', (await lokal(pc)).pending);
    await edit(pc, 'Dreix'); await save(pc); ok('… eigene Fassung wird nicht für fremd gehalten', inh(d) === 'Dreix' && await frage(pc) === '', await frage(pc));
    // Umbenennen auf dem anderen Gerät ist keine neue Fassung
    await load(tab); await pc.evaluate(id => gdPatchOwn(id, { name: 'Stück B.notator', appProperties: { s: 'x' } }, false), ID); await edit(tab, 'TABx'); await save(tab); ok('umbenannt/eingeordnet: keine Frage', inh(d) === 'TABx' && await frage(tab) === '');
    // Eintrag von vor Build 539
    await pc.evaluate(async k => { const id = k ? kl.libId : gregLibCurrentId, r = await gregLibGet(id); ['driveRev', 'driveT', 'driveSig', 'sentSig', 'lr'].forEach(x => delete r[x]); r.updatedAt = Date.now() - 36e5; await gregLibPut(r); gregLibLoadEntry(id, true); }, kl.an); await pc.waitForTimeout(500);
    await edit(pc, 'PCx'); await save(pc); ok('alter Eintrag, Drive ist neuer: Frage', /Neuere/.test(await frage(pc)) && inh(d) === 'TABx', await frage(pc)); await klick(pc, 'überschreiben');
    // zwei Tabs im selben Browser
    const pc2 = await seite(d, pc.context(), 'pc'); await load(pc2); await load(pc);
    await edit(pc, 'Einsx'); await save(pc); await edit(pc2, 'Zweix'); await save(pc2); ok('zweiter Tab: Frage', /Neuere/.test(await frage(pc2)) && inh(d) === 'Einsx', await frage(pc2)); await klick(pc2, 'überschreiben');
    await load(pc); d.offline.add('pc'); await edit(pc, 'Dreix'); await save(pc); await edit(pc2, 'PCx'); await save(pc2); ok('zweiter Tab, beide offline: Frage vor dem lokalen Überschreiben', /anderen Tab/.test(await frage(pc2)) && (await lokal(pc)).s === 'Dreix', await frage(pc2));
    await klick(pc2, 'Als Kopie'); ok('… Kopie: beide Stände vorhanden', (await lokal(pc)).s === 'Dreix' && (await lokal(pc2)).s === 'PCx', [await lokal(pc), await lokal(pc2)]);
    await pc.context().close(); await tab.context().close();
  }
  ok('keine Seitenfehler', !errs.length, errs.slice(0, 5));
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'Alles ok.'); process.exit(bad ? 1 : 0);
})();
