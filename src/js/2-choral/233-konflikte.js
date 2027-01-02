// ── Nichts Neueres überschreiben (Build 539, Gesamtprüfung 02.01.2027) ──
// Früher ersetzte «Speichern» die Drive-Datei ungeprüft: Wer dasselbe Stück auf PC und Tablet offen hatte, verlor ohne Hinweis die Fassung des
// anderen Geräts. Jetzt merkt sich jeder Eintrag, auf welcher Drive-Fassung er beruht, und vor dem Hochladen wird verglichen.
//  rec.driveRev / driveT / driveSig  Fassung (headRevisionId), Änderungszeit und Prüfwert des Inhalts beim letzten Abgleich mit Drive
//  rec.sentSig                       Prüfwert des letzten Hochladens, dessen Antwort vielleicht ausblieb (sonst hielte man die eigene Fassung für fremd)
//  rec.lr                            Marke des letzten inhaltlichen Speicherns («Tab:Nummer»)
//  ntBasis.greg / ntBasis.kl         worauf das OFFENE Stück dieses Tabs beruht – der Eintrag kann inzwischen von einem anderen Tab oder vom
//                                    Offline-Abgleich stammen
// Entschieden wird nach dem Inhalt: Umbenennen und Einordnen ändern die Zeit, aber nicht die Noten, und gelten nicht als neuere Fassung.
const ntBasis = { greg: null, kl: null };
const _gdKopf = {};                        // Drive-ID → { rev, t } aus der letzten Antwort von Drive
let _ntLrN = 0;
const ntLrNeu = () => NT_TAB_ID + ':' + (++_ntLrN);
const ntInhaltSig = state => ntHash(JSON.stringify(state));
const ntKopfVon = f => ({ rev: f.headRevisionId || null, t: Date.parse(f.modifiedTime) || 0, wer: (f.lastModifyingUser && f.lastModifyingUser.displayName) || '' });
function gdKopf(id) {
  return gdFetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?fields=id,name,trashed,modifiedTime,headRevisionId,lastModifyingUser(displayName)', {}, false)
    .then(r => r.json()).then(f => (_gdKopf[id] = ntKopfVon(f)));
}
// Felder für einen Eintrag, der gerade mit Drive übereinstimmt
const ntAbgleich = (kopf, sig) => ({ driveRev: (kopf && kopf.rev) || null, driveT: (kopf && kopf.t) || 0, driveSig: sig || null, sentSig: null });

function ntBasisSetzen(k, rec) { ntBasis[k] = rec && rec.id != null ? { id: rec.id, lr: rec.lr || null, driveRev: rec.driveRev || null, driveT: rec.driveT || rec.updatedAt || 0, driveSig: rec.driveSig || null } : null; }
// Nach dem Neuladen bzw. Wiederherstellen: gemerkte Grundlage; fehlt sie (ältere Sicherung), zählt der Zeitpunkt der Sicherung
function ntBasisHolen(k, id, b, savedAt) { ntBasis[k] = id == null ? null : b && b.id === id ? b : { id, lr: null, driveRev: null, driveT: savedAt || 0, driveSig: null, alt: true }; }

// Eintrag in einem Zug lesen und ändern (fn ändert cur und gibt ihn zurück)
function gregLibPatch(id, fn) {
  return gregLibTx('readwrite').then(store => new Promise((ok, no) => {
    const g = store.get(id); g.onerror = e => no(e.target.error);
    g.onsuccess = () => { const neu = fn(g.result); if (!neu) { ok(g.result); return; } const p = store.put(neu); p.onsuccess = () => { gregLibIdxMerken(neu); ok(neu); }; p.onerror = e => no(e.target.error); };
  }));
}
// Nach dem Hochladen: Wurde der Eintrag unterdessen neu gespeichert, bleibt der neuere Stand samt «noch nicht in Drive» erhalten
function gregLibNachUpload(rec, patch) {
  Object.assign(rec, patch); rec.pending = false; delete rec._untrash;
  if (rec.id == null) return gregLibPut(rec).then(id => { rec.id = id; return rec; });
  return gregLibPatch(rec.id, cur => {
    if (!cur || (cur.lr || null) === (rec.lr || null)) return Object.assign({}, rec, { _copied: undefined });
    if (String(cur.lr || '').split(':')[0] === NT_TAB_ID) return Object.assign(cur, patch);                 // derselbe Tab: baut auf dieser Fassung auf
    if (!cur.driveId) cur.driveId = patch.driveId; return cur;                                             // anderer Tab: seine Grundlage bleibt, er wird beim Hochladen gefragt
  }).then(() => rec);
}

// Grundlage für ein Speichern aus dem Editor k; existing = Eintrag in der Bibliothek. Liefert den neuen Eintrag oder null (abgebrochen)
function ntSpeicherGrundlage(k, existing) {
  const b = ntBasis[k], rec = Object.assign({}, existing);
  if (!rec.driveRev && !rec.driveSig && !rec.driveT) rec.driveT = existing.updatedAt || 0;   // Eintrag von vor Build 539
  if (existing.id == null || !b || b.id !== existing.id || (!b.alt && (b.lr || null) === (existing.lr || null))) return Promise.resolve(rec);
  if (b.alt && existing.driveRev && existing.driveT <= b.driveT) return Promise.resolve(rec);
  ['driveRev', 'driveT', 'driveSig'].forEach(x => { rec[x] = b[x]; });
  if (b.alt || (!existing.pending && existing.driveId)) return Promise.resolve(rec);                        // die andere Fassung liegt in Drive: dort wird gefragt
  return ntFrage('⚠️ In einem anderen Tab geändert', '«' + existing.title + '» wurde inzwischen in einem anderen Tab gespeichert und ist noch nicht in Google Drive. Was soll mit deiner Fassung hier geschehen?', [
    ['kopie', '📄 Als Kopie speichern (beide behalten)'], ['ueber', 'Andere Fassung überschreiben'], [null, 'Abbrechen']]).then(w => {
    if (!w) return null;
    if (w === 'ueber') return rec;
    return { title: ntFassungsTitel(existing.title) };
  });
}
const ntFassungsTitel = t => { const d = new Date(), p = n => String(n).padStart(2, '0'); return t + ' (Fassung ' + p(d.getDate()) + '.' + p(d.getMonth() + 1) + '. ' + p(d.getHours()) + '.' + p(d.getMinutes()) + ')'; };

// Rückfrage mit Antwort; wird der Dialog anders geschlossen oder ersetzt, gilt das als Abbruch (null)
function ntFrage(titel, text, wahl) {
  return new Promise(ok => {
    let fertig = false; const bg = document.getElementById('modal-bg'), box = document.getElementById('modal-btns');
    const mo = new MutationObserver(() => { if (!bg.classList.contains('open') || !erster.isConnected) ende(null); });
    const ende = w => { if (fertig) return; fertig = true; mo.disconnect(); ok(w); };
    showModal(titel, text, wahl.map(([w, label]) => ({ label, fn: () => { ende(w); closeModal(); } })));
    const erster = box.firstElementChild; mo.observe(bg, { attributes: true, attributeFilter: ['class'] }); mo.observe(box, { childList: true });
  });
}

// Liegt in Drive eine andere Fassung als die, auf der rec beruht? → null oder { kopf, state }
async function ntNeuereFassung(rec) {
  const kopf = await gdKopf(rec.driveId);
  if (rec.driveRev && kopf.rev === rec.driveRev) return null;
  if (!rec.driveSig && !rec.sentSig && !(rec.driveRev && kopf.rev) && kopf.t <= (rec.driveT || rec.updatedAt || 0) + 3e5) return null;   // Eintrag von vor Build 539: nur die Zeit ist bekannt
  const state = await gdDownload(rec.driveId, false), sig = ntInhaltSig(state);
  if (sig === rec.driveSig || sig === rec.sentSig || sig === ntInhaltSig(rec.state)) return null;
  if (ntStateSig(state) === ntStateSig(rec.state)) return null;
  return { kopf, state, sig };
}
// Vor dem Überschreiben: 'hoch' (hochladen) | 'kopie' | 'geladen'; ohne Rückfragemöglichkeit oder bei «Später» ein Fehler mit .konflikt
async function ntVorUpload(rec, interactive) {
  const n = await ntNeuereFassung(rec);
  if (!n) return 'hoch';
  const w = interactive ? await ntFrage('⚠️ Neuere Fassung in Google Drive', '«' + rec.title + '» wurde inzwischen auf einem anderen Gerät oder in einem anderen Tab gespeichert (' + gregLibFormatDate(n.kopf.t) + (n.kopf.wer ? ', ' + n.kopf.wer : '')
    + ').\n\nDeine Fassung ist auf diesem Gerät gesichert, aber noch nicht in Drive.', [
    ['kopie', '📄 Meine Fassung als Kopie speichern (beide behalten)'], ['laden', '📂 Neuere Fassung laden, meine verwerfen'], ['hoch', 'Neuere Fassung mit meiner überschreiben'], [null, 'Später entscheiden']]) : null;
  if (w === 'laden') { await ntNeuereLaden(rec, n); return 'geladen'; }
  if (w) return w;
  const e = new Error('in Google Drive liegt eine neuere Fassung'); e.konflikt = true;
  if (rec.id != null) gregLibPatch(rec.id, cur => cur && Object.assign(cur, { konflikt: true })).catch(() => {});
  throw e;
}
async function ntNeuereLaden(rec, n) {
  const offenG = gregLibCurrentId === rec.id, offenK = kl.libId === rec.id;
  Object.assign(rec, { state: n.state, pending: false, lr: ntLrNeu(), updatedAt: n.kopf.t || Date.now(), konflikt: false }, ntAbgleich(n.kopf, n.sig)); delete rec._untrash;
  await gregLibPut(rec); rec._geladen = true;
  if (offenK && klIsState(n.state)) { klPush(); kl.sc = klNorm(n.state.klassisch); kl.p = 0; kl.v = 0; kl.cur = kl.sel = kl.last = null; klToolbar(); klChanged(); ntBasisSetzen('kl', rec); klMarkClean(); }
  else if (offenG && !klIsState(n.state)) { gregPush(); gregApplyLoadedState(n.state); gregRefreshList(); gregRender(); if (window._ntTab === 'editor') clRender(); ntBasisSetzen('greg', rec); ntMarkClean(); gregScheduleAutosave(); }
}
// Meldung nach dem Speichern in Drive, gleich für Choral und «Klassisch»
function ntGespeichertText(rec) {
  const o = rec._copied, g = rec._geladen, f = rec._fassung; delete rec._copied; delete rec._geladen; delete rec._fassung;
  return g ? 'Neuere Fassung aus Google Drive geladen – «Rückgängig» holt deine Fassung zurück.' : f ? 'Deine Fassung ist als Kopie gespeichert: "' + gdFileName(rec.title) + '". Du arbeitest jetzt in der Kopie; die neuere Fassung ist unverändert.'
    : o ? 'Fremdes Stück' + (o.owner ? ' von ' + o.owner : '') + ' – als eigene Kopie gespeichert: "' + gdFileName(rec.title) + '". Das Original ist unverändert.' : 'In Google Drive gespeichert: "' + gdFileName(rec.title) + '"';
}
const ntUploadFehlerText = err => err.konflikt ? 'Auf diesem Gerät gespeichert, aber nicht in Drive: Dort liegt eine neuere Fassung. Beim nächsten Speichern wirst du wieder gefragt.'
  : 'Lokal gespeichert, Drive-Upload fehlgeschlagen (' + err.message + ') – wird beim nächsten Öffnen der Bibliothek nachgeholt.';
