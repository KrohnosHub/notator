// ── KI-Zugang für «PDF lesen» ohne eigenen API-Key (Build 489, Entscheid Matthias 23.12.2026) ──
// Testpersonen melden sich mit ihrem Google-Konto an; der Aufruf läuft über den KI-Proxy (workers/ki-proxy, docs/ki-proxy.md),
// der Key bleibt dort. Der Proxy bekommt ein eigenes Token nur mit «openid email» – nie das Drive-Token.
// Ein eigener API-Key geht vor (dann läuft alles direkt wie bisher). Ist der Proxy nicht eingerichtet oder nicht erreichbar,
// bleibt nur das Feld für den eigenen Key.
const NT_KI_URL = 'https://notator-ki-proxy.matthias-krohn.workers.dev';
const NT_KI_TOKEN = 'notatorKiToken';                               // sessionStorage: gilt höchstens 1 h
const ntKi = { da: false, geprueft: 0, stand: null, busy: false };

function ntKiToken() { try { const t = JSON.parse(sessionStorage.getItem(NT_KI_TOKEN) || 'null'); return t && t.exp > Date.now() + 60000 ? t.token : ''; } catch (e) { return ''; } }
function ntKiForget() { ntKi.stand = null; try { sessionStorage.removeItem(NT_KI_TOKEN); } catch (e) {} }
// Nur, was wie ein Anthropic-Key aussieht: Passwortverwaltungen füllen das Feld sonst mit irgendeinem Passwort (Build 496)
const ntKeyOk = k => /^sk-[\w-]{3,}$/.test(k || '');
function ntKiOwnKey() { return [(document.getElementById('greg-api-key') || { value: '' }).value.trim(), ntApiKeySaved()].find(ntKeyOk) || ''; }
// Eigenen Key übernehmen (Feld im Choral, auf Wunsch gemerkt) bzw. einen ungültigen vergessen
function ntKiSetKey(k, merken) {
  const f = document.getElementById('greg-api-key'), cb = document.getElementById('greg-api-key-save'); if (f) f.value = k; if (cb) cb.checked = !!(k && merken);
  try { if (k && merken) localStorage.setItem(NT_API_KEY_LS, k); else localStorage.removeItem(NT_API_KEY_LS); } catch (e) {} ntKiShow();
}
// Zugang für pgReadText: eigener Key (Text), sonst {ki: Token}, sonst null
function ntKiAccess() { const k = ntKiOwnKey(); if (k) return k; const t = ntKi.da && ntKiToken(); return t ? { ki: t } : null; }

async function ntKiFetch(path, opts) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), path === '/status' ? 8000 : 180000);
  try { return await fetch(NT_KI_URL + path, Object.assign({ cache: 'no-store', signal: c.signal }, opts || {})); } finally { clearTimeout(t); }
}
// Ist der Proxy da? Mit Anmeldung zusätzlich Freischaltung und Guthaben holen
async function ntKiCheck() {
  try {
    const tok = ntKiToken(), r = await ntKiFetch('/status', tok ? { headers: { Authorization: 'Bearer ' + tok } } : {});
    if (r.status === 401) { ntKiForget(); ntKi.da = true; }
    else { const j = await r.json(); ntKi.da = r.ok && j.ok === true; ntKi.stand = tok && ntKi.da ? j : null; }
  } catch (e) { ntKi.da = false; ntKi.stand = null; }
  ntKi.geprueft = Date.now();
  ntKiShow();
  return ntKi.da;
}
// Anmeldung nur mit Name des Kontos (E-Mail), aus einem Klick heraus (öffnet ein Google-Fenster)
function ntKiLogin() {
  if (ntKi.busy) return Promise.reject(new Error('Anmeldung läuft schon'));
  ntKi.busy = true; ntKiShow();
  return GD.loadGis().then(() => new Promise((resolve, reject) => {
    const cfg = { client_id: gdClientId(), scope: 'openid email', include_granted_scopes: false,
      callback: r => { if (r.error) { reject(new Error(r.error)); return; }
        try { sessionStorage.setItem(NT_KI_TOKEN, JSON.stringify({ token: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 })); } catch (e) {} resolve(); },
      error_callback: e => reject(new Error((e && e.type) || 'abgebrochen')) };
    const h = GD.hint(); if (h.indexOf('@') > 0) cfg.hint = h;
    google.accounts.oauth2.initTokenClient(cfg).requestAccessToken({ prompt: '' });
    setTimeout(() => reject(new Error('keine Antwort (Popup blockiert?)')), 90000);
  })).finally(() => { ntKi.busy = false; }).then(ntKiCheck, e => { ntKiShow(); throw e; });
}
const ntKiChf = x => 'CHF ' + Number(x || 0).toFixed(2);
function ntKiShow() {
  const box = document.getElementById('nt-ki-box'); if (!box) return;
  const own = !!ntKiOwnKey(), s = ntKi.stand, info = document.getElementById('nt-ki-info'), btn = document.getElementById('nt-ki-login');
  box.style.display = ntKi.da ? 'flex' : 'none';
  btn.style.display = own || (s && s.frei) ? 'none' : ''; btn.disabled = ntKi.busy;
  btn.textContent = ntKi.busy ? 'Anmeldung läuft …' : s && !s.frei ? 'Anderes Konto wählen' : '🔑 Mit Google anmelden';
  info.textContent = own ? 'Dein eigener API-Key wird verwendet.'
    : !s ? 'In der Testphase kostenlos: einmal mit Google anmelden, dann PDF wählen.'
    : !s.frei ? 'Das Konto ' + s.konto + ' ist noch nicht für die Testphase freigeschaltet.'
    : 'Kostenlos in der Testphase · diesen Monat gebraucht: ' + ntKiChf(s.verbraucht) + ', noch verfügbar: ' + ntKiChf(s.rest);
  if (s && s.alle) info.textContent += ' · Alle zusammen: ' + ntKiChf(s.gesamt) + ' von ' + ntKiChf(s.limitGesamt) + (s.alle.length ? ' (' + s.alle.map(x => x.person + ' ' + x.chf.toFixed(2)).join(', ') + ')' : '');
}
function ntKiLoginClick() {
  if (ntKi.stand && !ntKi.stand.frei) ntKiForget();
  ntKiLogin().then(() => { if (ntKi.stand && ntKi.stand.frei) gregGst('Angemeldet – jetzt «PDF wählen» antippen.'); }).catch(e => gregGst('Anmeldung nicht möglich: ' + e.message));
}
// «PDF wählen»: ohne Zugang zuerst anmelden (die Dateiauswahl braucht danach einen eigenen Klick – Vorgabe der Browser)
function ntKiChoosePdf() {
  if (ntKiOwnKey() || !ntKi.da || (ntKiToken() && ntKi.stand && ntKi.stand.frei)) { document.getElementById('greg-pdf-in').click(); return; }
  ntKiLoginClick();
}
