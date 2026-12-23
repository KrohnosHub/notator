// Notator KI-Proxy (Cloudflare Worker): «PDF lesen» für Testpersonen ohne eigenen API-Key.
// Einrichtung und Betrieb: docs/ki-proxy.md. Tests: node tests/ki-proxy.test.js
//
// Der Anthropic-Key liegt nur hier (Secret). Zugang haben nur Google-Konten der Testliste. Vor jedem Aufruf wird der
// höchstmögliche Betrag reserviert und danach durch den tatsächlichen ersetzt – so können auch gleichzeitige Aufrufe die
// Monatsgrenzen nicht überschreiten. Es gilt, was zuerst erreicht ist: Grenze je Person oder Grenze über alle.
//
// Bindungen: DB (D1). Secrets: ANTHROPIC_API_KEY, TESTER (E-Mails, mit Komma/Zeilenumbruch getrennt), ADMIN (E-Mails, optional).
// Variablen (optional): LIMIT_PERSON_CHF (20), LIMIT_GESAMT_CHF (40), CHF_PRO_USD (0.94).

const ORIGIN = 'https://krohnoshub.github.io';
const CLIENT_ID = '689606502893-na74rng5bet9477m4pkuvpmdvtcl7aug.apps.googleusercontent.com';
const MODELLE = { 'claude-sonnet-5-5': [2, 10] };     // USD je 1 Mio. Token [Eingabe, Ausgabe], geprüft 23.12.2026
const MAX_AUSGABE = 8000;                             // Token je Aufruf
const MAX_EINGABE = 20000;                            // Token je Aufruf (Reservation: ein Bild + Anweisung liegt weit darunter)
const MAX_BYTES = 3 * 1024 * 1024, MAX_TEXT = 16000;

const cors = { 'access-control-allow-origin': ORIGIN, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '86400', vary: 'origin' };
const json = (status, o) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const fehler = (status, type, message) => json(status, { error: { type, message } });
const liste = s => String(s || '').toLowerCase().split(/[\s,;]+/).filter(x => x.includes('@'));
const zahl = (v, std) => { const n = Number(v); return v !== undefined && v !== '' && Number.isFinite(n) && n >= 0 ? n : std; };
const monat = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit' }).format(d).slice(0, 7);
// Beträge als ganze Millionstel Franken
const MIO = 1e6;
const kosten = (modell, ein, aus, kurs) => Math.ceil((ein * MODELLE[modell][0] + aus * MODELLE[modell][1]) * kurs);
const grenzen = env => ({ person: Math.round(zahl(env.LIMIT_PERSON_CHF, 20) * MIO), gesamt: Math.round(zahl(env.LIMIT_GESAMT_CHF, 40) * MIO), kurs: zahl(env.CHF_PRO_USD, 0.94) || 0.94 });

let tabelleDa = null;
const tabelle = env => tabelleDa || (tabelleDa = env.DB.prepare('CREATE TABLE IF NOT EXISTS buchung (id TEXT PRIMARY KEY, monat TEXT NOT NULL, person TEXT NOT NULL, betrag INTEGER NOT NULL, status TEXT NOT NULL, ein INTEGER, aus INTEGER, zeit TEXT NOT NULL)').run()
  .then(() => env.DB.prepare('CREATE INDEX IF NOT EXISTS buchung_monat ON buchung (monat, person)').run()).catch(e => { tabelleDa = null; throw e; }));

// Google-Token (nur «openid email», kein Drive-Zugriff) → bestätigte E-Mail. Das Token muss für Notator ausgestellt sein.
async function person(req) {
  const t = /^Bearer (\S+)$/.exec(req.headers.get('authorization') || '');
  if (!t) return null;
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(t[1]));
  if (!r.ok) return null;
  const i = await r.json();
  if (i.aud !== CLIENT_ID || String(i.email_verified) !== 'true' || !i.email) return null;
  return String(i.email).toLowerCase();
}

async function stand(env, mail, g) {
  const m = monat(new Date());
  const r = await env.DB.prepare('SELECT COALESCE(SUM(CASE WHEN person = ? THEN betrag END), 0) AS ich, COALESCE(SUM(betrag), 0) AS alle FROM buchung WHERE monat = ?').bind(mail, m).first();
  const chf = x => Math.round(x / 1e4) / 100;
  return { monat: m, verbraucht: chf(r.ich), limit: chf(g.person), rest: chf(Math.max(0, Math.min(g.person - r.ich, g.gesamt - r.alle))) };
}

// Nur der Aufruf von «PDF lesen»: ein PNG und eine Anweisung, festes Modell, keine Werkzeuge. Alles andere fällt weg.
function pruefen(b) {
  if (!b || typeof b !== 'object' || !Object.hasOwn(MODELLE, b.model)) return null;
  const c = Array.isArray(b.messages) && b.messages.length === 1 && b.messages[0].role === 'user' && b.messages[0].content;
  if (!Array.isArray(c) || c.length !== 2) return null;
  const [bild, text] = c, s = bild && bild.type === 'image' && bild.source;
  if (!s || s.type !== 'base64' || s.media_type !== 'image/png' || typeof s.data !== 'string' || !text || text.type !== 'text' || typeof text.text !== 'string' || text.text.length > MAX_TEXT) return null;
  const f = b.output_config && b.output_config.format;
  return { model: b.model, max_tokens: Math.min(Math.max(1, Math.floor(Number(b.max_tokens)) || MAX_AUSGABE), MAX_AUSGABE),
    output_config: { effort: 'low', ...(f && f.type === 'json_schema' && JSON.stringify(f.schema || {}).length < 5000 ? { format: { type: 'json_schema', schema: f.schema } } : {}) },
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: s.data } }, { type: 'text', text: text.text }] }] };
}

async function lesen(req, env) {
  const mail = await person(req);
  if (!mail) return fehler(401, 'anmeldung', 'Google-Anmeldung für «PDF lesen» fehlt oder ist abgelaufen – bitte neu anmelden.');
  if (!liste(env.TESTER).includes(mail) && !liste(env.ADMIN).includes(mail)) return fehler(403, 'testliste', 'Dieses Google-Konto (' + mail + ') ist nicht für die Testphase freigeschaltet.');
  if (Number(req.headers.get('content-length')) > MAX_BYTES) return fehler(413, 'gross', 'Seite zu gross für die Texterkennung.');
  const roh = await req.text();
  if (roh.length > MAX_BYTES) return fehler(413, 'gross', 'Seite zu gross für die Texterkennung.');
  let body = null; try { body = pruefen(JSON.parse(roh)); } catch (e) { /* kein JSON */ }
  if (!body) return fehler(400, 'anfrage', 'Ungültige Anfrage.');

  const g = grenzen(env), m = monat(new Date()), id = crypto.randomUUID();
  const max = kosten(body.model, MAX_EINGABE, body.max_tokens, g.kurs);
  await tabelle(env);
  // Prüfen und Reservieren in einer einzigen Anweisung (D1 führt Schreibzugriffe nacheinander aus)
  const res = await env.DB.prepare(`INSERT INTO buchung (id, monat, person, betrag, status, zeit)
    SELECT ?1, ?2, ?3, ?4, 'reserviert', ?5
    WHERE (SELECT COALESCE(SUM(betrag), 0) FROM buchung WHERE monat = ?2 AND person = ?3) + ?4 <= ?6
      AND (SELECT COALESCE(SUM(betrag), 0) FROM buchung WHERE monat = ?2) + ?4 <= ?7`)
    .bind(id, m, mail, max, new Date().toISOString(), g.person, g.gesamt).run();
  if (!res.meta || res.meta.changes !== 1) {
    const s = await env.DB.prepare('SELECT COALESCE(SUM(betrag), 0) AS ich FROM buchung WHERE monat = ? AND person = ?').bind(m, mail).first();
    return s.ich + max > g.person
      ? fehler(429, 'limit_person', 'Dein Monatsguthaben für «PDF lesen» (CHF ' + g.person / MIO + ') ist aufgebraucht. Ab dem 1. des nächsten Monats geht es weiter.')
      : fehler(429, 'limit_gesamt', 'Das gemeinsame Monatsguthaben der Testphase (CHF ' + g.gesamt / MIO + ') ist aufgebraucht. Ab dem 1. des nächsten Monats geht es weiter.');
  }

  // Bricht die Verbindung nach dem Absenden ab, ist unklar, ob Kosten entstanden sind: Reservation bleibt stehen.
  let r, a;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(body) });
    a = await r.json();
  } catch (e) { return fehler(502, 'verbindung', 'KI-Dienst nicht erreichbar – bitte später nochmals versuchen.'); }
  if (!r.ok) {                                          // Fehlerantworten werden nicht verrechnet
    await env.DB.prepare('DELETE FROM buchung WHERE id = ?').bind(id).run();
    console.log('Anthropic', r.status, a && a.error && a.error.type);
    return fehler(r.status === 429 || r.status === 529 ? 503 : 502, 'ki', r.status === 429 || r.status === 529 ? 'KI-Dienst ausgelastet – bitte in einer Minute nochmals versuchen.' : 'KI-Dienst meldet einen Fehler (' + r.status + ').');
  }
  const u = a.usage || {}, ein = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 2 + (u.cache_read_input_tokens || 0), aus = u.output_tokens || 0;
  if (u.input_tokens !== undefined) await env.DB.prepare("UPDATE buchung SET betrag = ?, status = 'ok', ein = ?, aus = ? WHERE id = ?").bind(kosten(body.model, ein, aus, g.kurs), ein, aus, id).run();
  return json(200, { ...a, notator: await stand(env, mail, g) });
}

async function status(req, env) {
  const bereit = !!(env.ANTHROPIC_API_KEY && env.DB && liste(env.TESTER).concat(liste(env.ADMIN)).length);
  if (!req.headers.get('authorization')) return json(200, { ok: bereit });
  const mail = await person(req);
  if (!mail) return fehler(401, 'anmeldung', 'Google-Anmeldung abgelaufen – bitte neu anmelden.');
  const admin = liste(env.ADMIN).includes(mail), frei = admin || liste(env.TESTER).includes(mail);
  if (!frei || !bereit) return json(200, { ok: bereit, frei, konto: mail });
  await tabelle(env);
  const g = grenzen(env), s = await stand(env, mail, g), o = { ok: true, frei, konto: mail, ...s };
  if (admin) {                                          // Übersicht nur für Matthias
    const r = await env.DB.prepare('SELECT person, SUM(betrag) AS betrag, COUNT(*) AS seiten FROM buchung WHERE monat = ? GROUP BY person ORDER BY betrag DESC').bind(s.monat).all();
    o.alle = r.results.map(x => ({ person: x.person, chf: Math.round(x.betrag / 1e4) / 100, seiten: x.seiten }));
    o.gesamt = Math.round(r.results.reduce((t, x) => t + x.betrag, 0) / 1e4) / 100; o.limitGesamt = g.gesamt / MIO;
  }
  return json(200, o);
}

export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const o = req.headers.get('origin');
    if (o && o !== ORIGIN) return fehler(403, 'herkunft', 'Nur für Notator.');
    try {
      if (req.method === 'GET' && p === '/status') return await status(req, env);
      if (req.method === 'POST' && p === '/lesen') return await lesen(req, env);
      return fehler(404, 'pfad', 'Unbekannter Pfad.');
    } catch (e) { console.log('Fehler', e && e.message); return fehler(500, 'intern', 'Interner Fehler im KI-Proxy.'); }
  }
};
