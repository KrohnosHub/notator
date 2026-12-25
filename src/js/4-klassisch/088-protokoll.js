// ── Klassisch 8d: Protokoll für die Fehlersuche (Build 496, Wunsch Matthias 25.12.2026) ──
// Hält die letzten Läufe fest: Notenleser (Gerät, Zeiten, Rohlesung je Seite), Übernahme (gelesene und übernommene Noten), Liedtext (gelesene
// Zeilen, Kosten, Fehler) und Programmfehler. Nie enthalten: API-Key, Anmeldung, Bilder. Liegt in der Browser-Datenbank; bei Matthias (sein
// Notator-Ordner ist der Ablageordner) kommt es von selbst als «Notator-Protokoll.json» in diesen Ordner, sonst nur auf Knopfdruck.
const KL_LOG_DATEI = 'Notator-Protokoll.json', KL_LOG_ID = 'notatorKlLogId', KL_LOG_AUTO = 'notatorKlLogAuto';
let _klLogKette = Promise.resolve(), _klLogT = null;
const klLogRein = x => JSON.parse(JSON.stringify(x === undefined ? null : x, (k, v) => typeof v === 'string' ? v.replace(/sk-[\w-]{8,}/g, '[Key]').replace(/ya29\.[\w.-]+/g, '[Token]').slice(0, 600000) : v));
async function klLogDb(fn) {
  const d = await klBlattDb(); try { return await new Promise((ok, no) => { const t = d.transaction('blatt', 'readwrite'), o = t.objectStore('blatt'); let r; fn(o, x => { r = x; }); t.oncomplete = () => ok(r); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
}
const klLogLesen = () => klLogDb((o, ok) => { const q = o.get('notator-log'); q.onsuccess = () => ok((q.result || {}).l || []); });
function klLogDazu(eintraege) {
  return _klLogKette = _klLogKette.then(() => klLogDb(o => { const q = o.get('notator-log'); q.onsuccess = () => {
    let l = ((q.result || {}).l || []).concat(eintraege).slice(-40); const gross = l.filter(e => e.art === 'lesen'); l = l.filter(e => e.art !== 'lesen' || gross.indexOf(e) >= gross.length - 3);
    o.put({ at: Date.now(), l }, 'notator-log'); }; })).catch(() => {}).then(() => { clearTimeout(_klLogT); _klLogT = setTimeout(() => klLogAblegen(false).catch(() => {}), 8000); });
}
function klLog(art, daten) { try { return klLogDazu([Object.assign({ at: Date.now(), zeit: new Date().toISOString(), build: NOTATOR_BUILD_ID, art }, klLogRein(daten))]); } catch (e) { return Promise.resolve(); } }
// Einträge des Notenlesers (eigene Seite, gleiche Browser-Datenbank) übernehmen
function klLogLeser() {
  let neu = ''; try { neu = localStorage.getItem('notatorKlLeserLog') || ''; if (neu) localStorage.removeItem('notatorKlLeserLog'); } catch (e) {} if (!neu) return Promise.resolve();
  return klLogDb((o, ok) => { const q = o.get('leser-log'); q.onsuccess = () => { ok((q.result || {}).l || []); o.delete('leser-log'); }; }).then(l => l.length && klLogDazu(l.map(e => Object.assign({ zeit: new Date(e.at).toISOString() }, klLogRein(e))))).catch(() => {});
}
const klLogAuto = () => { try { return localStorage.getItem(KL_LOG_AUTO) !== 'nein'; } catch (e) { return false; } };
// In den eigenen Notator-Ordner legen. Ohne Knopfdruck nie ein Google-Fenster und nur in Matthias' Ablage
async function klLogAblegen(klick) {
  if (!gdConfigured() || (!klick && (!klLogAuto() || !gdHasToken()))) return false;
  const l = await klLogLesen(); if (!l.length) return false; const home = await ntHomeFolder(!!klick); if (!klick && home !== NOTATOR_GDRIVE_FOLDER_ID) return false;
  const acc = await ntAccount(false); let id = null; try { const m = JSON.parse(localStorage.getItem(KL_LOG_ID) || 'null'); if (m && m.acc === acc) id = m.id; } catch (e) {}
  if (!id) { const q = "'" + home + "' in parents and trashed = false and 'me' in owners and name = '" + KL_LOG_DATEI + "'"; id = (((await (await gdFetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&fields=files(id)', {}, false)).json()).files || [])[0] || {}).id || null; }
  const inhalt = { app: 'Notator', protokoll: 1, stand: new Date().toISOString(), eintraege: l };
  try { id = await gdUpload(KL_LOG_DATEI, inhalt, id, false, true); } catch (e) { if (!id || !ntDriveGone(e)) throw e; id = await gdUpload(KL_LOG_DATEI, inhalt, null, false); }
  try { localStorage.setItem(KL_LOG_ID, JSON.stringify({ acc, id, at: Date.now() })); } catch (e) {} return true;
}
async function klLogDialog() {
  await klLogLeser(); await _klLogKette; const l = await klLogLesen().catch(() => []); let at = 0; try { at = (JSON.parse(localStorage.getItem(KL_LOG_ID) || 'null') || {}).at || 0; } catch (e) {}
  showModal('🩺 Protokoll', (l.length ? l.length + (l.length === 1 ? ' Eintrag' : ' Einträge') + ', der letzte vom ' + new Date(l[l.length - 1].at).toLocaleString('de-CH') + '.' : 'Noch keine Einträge.') + '\n\nEnthalten sind die letzten Leseläufe: Angaben zum Gerät, Zeiten, gelesene Noten und Textzeilen, Fehlermeldungen. API-Key, Anmeldung und Bilder sind nicht dabei.\n\n' + (at ? 'In Google Drive abgelegt am ' + new Date(at).toLocaleString('de-CH') + ' («' + KL_LOG_DATEI + '» im Notator-Ordner).' : 'Noch nicht in Google Drive abgelegt.'), []);
  const b = document.getElementById('modal-btns'), knopf = (t, fn) => { const x = document.createElement('button'); x.className = 'b'; x.textContent = t; x.onclick = () => fn(x); b.appendChild(x); return x; };
  const lb = document.createElement('label'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = klLogAuto(); cb.onchange = () => { try { if (cb.checked) localStorage.removeItem(KL_LOG_AUTO); else localStorage.setItem(KL_LOG_AUTO, 'nein'); } catch (e) {} }; lb.style.cssText = 'display:flex;gap:6px;margin-top:10px;font-size:13px'; lb.append(cb, 'In meinem Notator-Ordner automatisch aktuell halten'); document.getElementById('modal-body').appendChild(lb);
  if (l.length) {
    knopf('In Drive ablegen', async x => { x.disabled = true; x.textContent = 'Legt ab …'; try { await klLogAblegen(true); x.textContent = '✓ Abgelegt'; } catch (e) { x.disabled = false; x.textContent = 'In Drive ablegen'; klGst('Protokoll nicht abgelegt: ' + e.message); } });
    knopf('Herunterladen', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'Notator', protokoll: 1, eintraege: l }, null, 1)], { type: 'application/json' })); a.download = KL_LOG_DATEI; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    knopf('Leeren', () => { klLogDb(o => { o.delete('notator-log'); }).then(() => { closeModal(); klGst('Protokoll geleert.'); }); });
  }
  knopf('Schliessen', () => closeModal());
}
// Programmfehler im Bereich «Klassisch»
let _klLogFehler = 0;
window.addEventListener('error', e => { if (window._ntTab === 'klassisch' && ++_klLogFehler < 6) klLog('programmfehler', { text: e.message, wo: String((e.error && e.error.stack) || e.filename + ':' + e.lineno).slice(0, 600) }); });
window.addEventListener('unhandledrejection', e => { if (window._ntTab === 'klassisch' && ++_klLogFehler < 6) klLog('programmfehler', { text: String((e.reason && e.reason.message) || e.reason), wo: String((e.reason && e.reason.stack) || '').slice(0, 600) }); });
setTimeout(() => { klLogLeser(); }, 5000);
