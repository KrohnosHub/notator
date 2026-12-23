// KI-Proxy für «PDF lesen» (Build 489): node tests/ki-proxy.test.js (Node ≥ 22.13 wegen node:sqlite; Playwright für Teil 2)
// Teil 1: Worker mit echter SQL-Datenbank (SQLite wie D1), Google und Anthropic nachgebildet: Zugang, Kostengrenzen, Gleichzeitigkeit.
// Teil 2: Die App ruft denselben Worker-Code auf (Anmeldung, Anzeige, Texterkennung, eigener Key geht vor).
process.removeAllListeners('warning'); process.on('warning', () => {});
const path = require('path'), fs = require('fs'), { DatabaseSync } = require('node:sqlite');
const CID = '689606502893-na74rng5bet9477m4pkuvpmdvtcl7aug.apps.googleusercontent.com', ORIGIN = 'https://krohnoshub.github.io', URL_ = 'https://notator-ki-proxy.matthias-krohn.workers.dev';
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || i === undefined ? '' : ' – ' + JSON.stringify(i))); };
const d1 = () => { const db = new DatabaseSync(':memory:');
  const st = (sql, a) => ({ bind: (...x) => st(sql, x), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }), first: async () => db.prepare(sql).get(...a) || null, all: async () => ({ results: db.prepare(sql).all(...a) }) });
  return { db, prepare: sql => st(sql, []) }; };
const TOK = { eva: { aud: CID, email: 'Eva@x.ch', email_verified: 'true' }, max: { aud: CID, email: 'max@x.ch', email_verified: 'true' }, leo: { aud: CID, email: 'leo@x.ch', email_verified: 'true' }, chef: { aud: CID, email: 'chef@x.ch', email_verified: 'true' },
  fremd: { aud: CID, email: 'fremd@x.ch', email_verified: 'true' }, andereApp: { aud: 'boese-app', email: 'eva@x.ch', email_verified: 'true' }, unbestaetigt: { aud: CID, email: 'eva@x.ch', email_verified: 'false' } };
const KI = { calls: [], usage: { input_tokens: 3000, output_tokens: 1000 }, status: 200, wirf: false, antwort: '{"lines":[],"modes":[],"verses":[],"titles":[]}' };
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (u.startsWith('https://oauth2.googleapis.com/tokeninfo')) { const t = TOK[new URL(u).searchParams.get('access_token')]; return new Response(JSON.stringify(t || { error: 'x' }), { status: t ? 200 : 400 }); }
  if (u === 'https://api.anthropic.com/v1/messages') { KI.calls.push({ h: o.headers, b: JSON.parse(o.body) }); await new Promise(r => setTimeout(r, 5)); if (KI.wirf) throw new Error('Netz'); return new Response(JSON.stringify(KI.status === 200 ? { content: [{ type: 'text', text: KI.antwort }], usage: KI.usage, stop_reason: 'end_turn' } : { error: { type: 'x', message: 'geheim' } }), { status: KI.status }); }
  throw new Error('unerwartet: ' + u);
};
const anfrage = x => Object.assign({ model: 'claude-sonnet-5-5', max_tokens: 8000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } }, { type: 'text', text: 'lies' }] }] }, x);

(async () => {
  let W = 0; const lade = async () => (await import('file://' + path.join(__dirname, '../workers/ki-proxy/worker.mjs') + '?' + (++W))).default;
  const neu = async extra => { const w = await lade(), env = Object.assign({ DB: d1(), ANTHROPIC_API_KEY: 'sk-geheim', TESTER: 'eva@x.ch, MAX@x.ch\nleo@x.ch', ADMIN: 'chef@x.ch' }, extra); KI.calls = []; KI.status = 200; KI.wirf = false;
    const q = (m, p, tok, b, h) => w.fetch(new Request(URL_ + p, { method: m, headers: Object.assign({ origin: ORIGIN }, tok ? { authorization: 'Bearer ' + tok } : {}, h), body: b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b) }), env);
    return { env, q, lesen: (tok, b) => q('POST', '/lesen', tok, b || anfrage()), summe: p => env.DB.db.prepare('SELECT COALESCE(SUM(betrag),0) s FROM buchung' + (p ? " WHERE person='" + p + "'" : '')).get().s / 1e6 }; };

  console.log('Zugang');
  let t = await neu();
  for (const [n, tok, st] of [['ohne Anmeldung', null, 401], ['falsches Token', 'quatsch', 401], ['Token einer anderen App', 'andereApp', 401], ['E-Mail nicht bestätigt', 'unbestaetigt', 401], ['nicht auf der Testliste', 'fremd', 403]]) { const r = await t.lesen(tok); ok(n + ' → ' + st, r.status === st, r.status); }
  ok('dabei kein einziger KI-Aufruf', KI.calls.length === 0);
  ok('fremde Webseite → 403', (await t.q('POST', '/lesen', 'eva', anfrage(), { origin: 'https://boese.example' })).status === 403);
  let r = await t.lesen('eva'), j = await r.json();
  ok('Testperson (Gross-/Kleinschreibung egal) → 200', r.status === 200 && j.content.length === 1, j);
  ok('Kosten: 3000/1000 Token = 0.016 USD × 0.94 = CHF 0.01504', Math.abs(t.summe() - 0.01504) < 1e-6, t.summe());
  ok('Antwort nennt Verbrauch und Rest', j.notator && j.notator.limit === 20 && j.notator.rest === 19.98, j.notator);
  ok('Key steht nie in einer Antwort', !JSON.stringify(j).includes('sk-geheim') && KI.calls[0].h['x-api-key'] === 'sk-geheim');
  console.log('Nur der Aufruf von «PDF lesen»');
  for (const [n, b] of [['anderes Modell', anfrage({ model: 'claude-opus-5-6' })], ['Modell «constructor»', anfrage({ model: 'constructor' })], ['ohne Bild', anfrage({ messages: [{ role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }] })], ['mehrere Nachrichten', anfrage({ messages: [anfrage().messages[0], anfrage().messages[0]] })], ['kein JSON', '{'], ['langer Text', anfrage({ messages: [{ role: 'user', content: [anfrage().messages[0].content[0], { type: 'text', text: 'x'.repeat(20000) }] }] })]]) ok(n + ' → 400', (await t.lesen('eva', b)).status === 400);
  ok('zu gross → 413', (await t.lesen('eva', 'x'.repeat(3.2 * 1024 * 1024))).status === 413);
  KI.calls = []; await t.lesen('eva', anfrage({ max_tokens: 64000, tools: [{ name: 'x' }], system: 'y', output_config: { effort: 'max' } }));
  ok('max_tokens gedeckelt; Werkzeuge, System und Aufwand entfernt', KI.calls[0].b.max_tokens === 8000 && !KI.calls[0].b.tools && !KI.calls[0].b.system && KI.calls[0].b.output_config.effort === 'low', KI.calls[0].b);

  console.log('Kostengrenzen (teure Aufrufe: 20 000/8000 Token = CHF 0.1128)');
  KI.usage = { input_tokens: 20000, output_tokens: 8000 }; t = await neu();
  let n = 0; while ((r = await t.lesen('eva')).status === 200 && n < 1000) n++; j = await r.json();
  ok('Person: höchstens CHF 20, danach 429', r.status === 429 && j.error.type === 'limit_person' && t.summe('eva@x.ch') <= 20 && t.summe('eva@x.ch') > 19.8, [n, t.summe(), j]);
  ok('gesperrt ohne KI-Aufruf', KI.calls.length === n);
  ok('andere Person kann weiter lesen', (await t.lesen('max')).status === 200);
  n = 0; while ((r = await t.lesen('max')).status === 200 && n < 1000) n++;
  r = await t.lesen('leo'); j = await r.json();
  if (r.status === 200) { while ((r = await t.lesen('leo')).status === 200); j = await r.json(); }
  ok('Alle zusammen: höchstens CHF 40 – dritte Person trotz eigenem Guthaben gesperrt', r.status === 429 && j.error.type === 'limit_gesamt' && t.summe() <= 40 && t.summe() > 39.8, [t.summe(), j]);
  t.env.DB.db.exec("UPDATE buchung SET monat = '2020-01'"); ok('neuer Monat → wieder frei', (await t.lesen('eva')).status === 200);
  t = await neu({ LIMIT_PERSON_CHF: '1', LIMIT_GESAMT_CHF: '40' });
  const viele = await Promise.all(Array.from({ length: 60 }, () => t.lesen('eva')));
  ok('60 gleichzeitige Aufrufe bei CHF 1: Grenze hält', t.summe() <= 1 && viele.filter(x => x.status === 200).length === 8, [t.summe(), viele.filter(x => x.status === 200).length]);
  t = await neu({ LIMIT_PERSON_CHF: '0' }); ok('Grenze 0 sperrt (statt Standardwert)', (await t.lesen('eva')).status === 429);
  t = await neu(); KI.status = 529; r = await t.lesen('eva'); j = await r.json(); ok('KI überlastet: nichts verrechnet, Meldung ohne Interna', r.status === 503 && t.summe() === 0 && !/geheim/.test(j.error.message), j);
  t = await neu(); KI.wirf = true; r = await t.lesen('eva'); ok('Verbindungsabbruch: Reservation bleibt (vorsichtig)', r.status === 502 && Math.abs(t.summe() - 0.1128) < 1e-6, t.summe());

  console.log('Status');
  KI.usage = { input_tokens: 3000, output_tokens: 1000 }; t = await neu(); await t.lesen('eva');
  ok('ohne Anmeldung nur «bereit»', JSON.stringify(await (await t.q('GET', '/status')).json()) === '{"ok":true}');
  j = await (await t.q('GET', '/status', 'max')).json(); ok('Testperson sieht nur sich', j.frei && j.verbraucht === 0 && !j.alle && !JSON.stringify(j).includes('eva'), j);
  j = await (await t.q('GET', '/status', 'chef')).json(); ok('Admin sieht die Übersicht', j.alle && j.alle[0].person === 'eva@x.ch' && j.limitGesamt === 40, j);
  t = await neu({ ANTHROPIC_API_KEY: '' }); ok('ohne Key: nicht bereit', (await (await t.q('GET', '/status')).json()).ok === false);

  console.log('Zusammenspiel mit der App');
  const { chromium } = require('playwright'); const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const b = await chromium.launch(), errs = [];
  t = await neu(); let da = true;
  const seite = async (tok, vp) => { const cx = await b.newContext({ serviceWorkers: 'block', viewport: vp || { width: 1280, height: 800 } }), p = await cx.newPage(); p.direkt = 0;
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/Refused to/.test(m.text())) errs.push(m.text().slice(0, 160)); });
    await p.route(/^https?:\/\//, async route => { const q = route.request(), u = q.url();
      if (u.startsWith(ORIGIN + '/notator/')) return /notator\/(index\.html)?([?#]|$)/.test(u) ? route.fulfill({ contentType: 'text/html', body: html }) : route.fulfill({ status: 404, body: '' });
      if (u.startsWith(URL_) && da) { const h = q.headers(), x = await t.q(q.method(), u.slice(URL_.length), (h.authorization || '').replace('Bearer ', '') || null, q.postData() === null ? undefined : q.postData()); return route.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body: await x.text() }); }
      if (u.startsWith('https://api.anthropic.com')) { p.direkt++; return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: KI.antwort }], usage: KI.usage }) }); }
      return route.abort(); });
    await p.addInitScript(tok => { window._cfg = []; window.google = { accounts: { oauth2: { initTokenClient: c => ({ requestAccessToken: () => { window._cfg.push({ scope: c.scope, inc: c.include_granted_scopes }); setTimeout(() => c.callback({ access_token: tok, expires_in: 3599 }), 20); } }) } } }; }, tok);
    await p.goto(ORIGIN + '/notator/'); await p.waitForTimeout(2600); await p.evaluate(() => { closeModal(); gregPdfReadStart(); }); await p.waitForTimeout(500); return p; };
  const box = p => p.evaluate(() => ({ da: document.getElementById('nt-ki-box').style.display !== 'none', t: document.getElementById('nt-ki-info').textContent, knopf: document.getElementById('nt-ki-login').style.display !== 'none' }));
  KI.antwort = JSON.stringify({ lines: [{ n: 1, text: 'Sal-ve' }], modes: [], verses: [], titles: [] });
  let p = await seite('eva'), x = await box(p); ok('vor der Anmeldung: Knopf «Mit Google anmelden»', x.da && x.knopf, x);
  await p.evaluate(() => { document.querySelector('[data-onclick="ntKiChoosePdf()"]').click(); }); await p.waitForTimeout(500);
  x = await box(p); ok('«PDF wählen» meldet zuerst an, dann Guthaben sichtbar', !x.knopf && /noch verfügbar: CHF 20\.00/.test(x.t), x);
  const cfg = await p.evaluate(() => window._cfg); ok('Token nur für «openid email», ohne Drive', cfg.length === 1 && cfg[0].scope === 'openid email' && cfg[0].inc === false, cfg);
  let g = await p.evaluate(() => pgReadText(ntKiAccess(), 'AAAA', 1).then(r => r.lines)); await p.waitForTimeout(100);
  ok('Texterkennung läuft über den Proxy', g[0] === 'Sal-ve' && KI.calls.length === 1 && p.direkt === 0, [g, KI.calls.length]);
  ok('Guthaben danach aktualisiert', /gebraucht: CHF 0\.02, noch verfügbar: CHF 19\.98/.test((await box(p)).t), (await box(p)).t);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  t.env.LIMIT_PERSON_CHF = '0.05'; g = await p.evaluate(() => pgReadText(ntKiAccess(), 'AAAA', 1).then(() => 'ok', e => e.message)); ok('Grenze erreicht: verständliche Meldung', /^Dein Monatsguthaben .*aufgebraucht/.test(g), g); delete t.env.LIMIT_PERSON_CHF;
  await p.evaluate(() => { document.getElementById('greg-api-key').value = 'sk-eigen'; ntApiKeyChanged(); }); g = await p.evaluate(() => pgReadText(ntKiAccess(), 'AAAA', 1).then(r => r.lines)); ok('eigener Key geht vor (direkt, ohne Proxy)', p.direkt === 1 && /eigener API-Key/.test((await box(p)).t));
  p = await seite('fremd', { width: 412, height: 915 }); await p.evaluate(() => ntKiLoginClick()); await p.waitForTimeout(400); x = await box(p); ok('nicht freigeschaltet: Konto genannt, anderes wählbar', /fremd@x\.ch.*nicht/.test(x.t) && x.knopf, x);
  ok('Handy: Zeile läuft nicht aus dem Bild', await p.evaluate(() => { const r = document.getElementById('greg-pdf-read-row'); return r.scrollWidth <= r.clientWidth + 1; }));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '-handy.png') });
  da = false; p = await seite('eva'); x = await box(p); ok('Proxy nicht eingerichtet: alles wie bisher (nur Key-Feld)', !x.da && (await p.evaluate(() => document.activeElement.id)) === 'greg-api-key', x);
  ok('keine Seiten- oder CSP-Fehler', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' fehlgeschlagen' : 'alle bestanden'); process.exit(bad ? 1 : 0);
})();
