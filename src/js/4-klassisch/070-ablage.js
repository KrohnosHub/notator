// ── Klassisch 7: Speichern, Öffnen, Teilen ──────────────────────────
// Ein klassisches Stück ist eine eigene .notator-Datei (kind: 'klassisch'); Bibliothek, Drive-Ablage, Schutz fremder Stücke und
// Teilen-Links laufen über dieselben Funktionen wie beim Choral. Das offene Choralstück bleibt dabei unberührt.
const KL_AUTO = 'notatorKlAutosave_v1';   // Notfall-Sicherung je Tab: ntRecPut/ntRecDel (2-choral/200)
const klIsState = st => !!st && st.kind === 'klassisch' && !!st.klassisch;
const klSig = sc => ntHash(JSON.stringify(sc));
function klState() { const m = Object.assign({}, kl.meta, { txt: klIncipit() }); return { kind: 'klassisch', app: 'Notator', title: kl.sc.title || '', entries: [], sections: null, meta: m, klassisch: kl.sc }; }
function klIncipit() { const p = kl.sc.parts[0]; for (let v = 0; v < kl.sc.voices.length; v++) { const t = klSung(p, v).map(x => (x.e.ly && x.e.ly[0]) || '').filter(Boolean).slice(0, 30).map(s => /-$/.test(s) ? s.slice(0, -1) : s + ' ').join('').trim(); if (t) return t.slice(0, 90); } return ''; }
const klIsDirty = () => klHasNotes(kl.sc) && klSig(kl.sc) !== kl.base;
function klMarkClean() { kl.base = klSig(kl.sc); ntRecDel('kl'); klAutosaveNow(); }
let _klAutoT = null;
function klScheduleAutosave() { clearTimeout(_klAutoT); _klAutoT = setTimeout(klAutosaveNow, 500); }
function klAutosaveNow() {
  if (window._ntUeben) return;
  clearTimeout(_klAutoT);
  try {
    const rec = JSON.stringify({ savedAt: Date.now(), state: klState(), libId: kl.libId, vorschlag: kl.vorschlag || undefined, basis: ntBasis.kl, base: kl.base, tab: window._ntTab === 'klassisch' });
    sessionStorage.setItem(KL_AUTO, rec);
    if (klIsDirty()) ntRecPut('kl', rec); else ntRecDel('kl');
  } catch (e) {}
}
window.addEventListener('beforeunload', e => { klAutosaveNow(); if (klIsDirty() && !window._ntReloadOk) { e.preventDefault(); e.returnValue = ''; } });
function klConfirmDiscard() {
  if (!klIsDirty()) return Promise.resolve(true);
  return new Promise(res => showModal('⚠️ Ungespeicherte Änderungen', 'Das offene Stück in «Klassisch» hat Änderungen, die noch nicht gespeichert sind.', [
    { label: '💾 Zuerst speichern', fn: () => { closeModal(); klSave().then(ok => res(!!ok)); } }, { label: 'Verwerfen und fortfahren', fn: () => { closeModal(); res(true); } }, { label: 'Abbrechen', fn: () => { closeModal(); res(false); } } ]));
}
// Stück in den Editor laden (Undo beginnt neu); o: { libId, file, meta, foreign, trashed }
function klLoadScore(sc, o) {
  if (typeof ntPlayStop === 'function') ntPlayStop();
  o = o || {}; kl.sc = klNorm(sc); kl.libId = o.libId != null ? o.libId : null; kl.file = o.file || null; kl.vorschlag = null; kl.foreign = o.foreign || null; kl.trashed = !!o.trashed; kl.meta = ntMetaNorm(o.meta);
  kl.p = 0; kl.v = 0; kl.cur = null; kl.sel = null; kl.last = null; kl.acc = null; kl.hist = []; kl.redo = []; for (let i = 0; i < KL_MAXST; i++) kl['v' + i] = null; kl.verse = 0; kl.blk = null; kl.pick = null; klPopClose(); klBlkBar(); klToolbar(); klTitle(); klRender();
}
function klTitle() { const el = document.getElementById('kl-vb-title'); if (!el) return; el.textContent = (kl.trashed ? '🗑 gelöscht · ' : '📄 ') + (kl.file || 'Neu – nicht gespeichert'); el.style.color = kl.trashed ? '#ff6b6b' : '#c0d890'; el.title = kl.file ? 'Datei: ' + kl.file : 'Noch nicht in der Bibliothek gespeichert'; }
const klFileBase = () => { const n = (kl.file || '').trim(), t = kl.sc.title.trim(); return ((n && t.toLowerCase().startsWith(n.toLowerCase() + ' ') ? t : n || t) || 'Stueck').replace(/[\\/:*?"<>|]+/g, '_'); };
function klNew() {
  klConfirmDiscard().then(ok => { if (!ok) return; if (window._ntTab !== 'klassisch') switchTab('klassisch'); let set = 'satb'; try { set = localStorage.getItem('notatorKlSet') || 'satb'; } catch (e) {} klLoadScore(klNewScore(set), {}); klSetMode('edit'); klMarkClean(); klPieceDialog(false, true); });
}
// Bibliothekseintrag öffnen (aus gregLibLoadEntry/gregLibLoadDrive)
function klApplyRecord(rec, label, trashed, foreign) {
  return klConfirmDiscard().then(ok => {
    if (!ok) return; if (window._ntTab !== 'klassisch') switchTab('klassisch'); closeModal();
    klLoadScore(rec.state.klassisch, { libId: rec.id, file: rec.title, meta: rec.state.meta || rec.meta, foreign, trashed: trashed || rec.driveGone }); klSetMode(klHasNotes(kl.sc) ? 'view' : 'edit'); ntBasisSetzen('kl', rec); klMarkClean();
    klGst('Geladen (' + label + '): "' + rec.title + '"' + (foreign ? ' – Stück von ' + (foreign.owner || 'jemand anderem') + ': «Speichern» legt eine eigene Kopie an' : ''));
  });
}
function klSave(newName) {
  let done; const res = new Promise(r => { done = r; }); const st = klState();
  try { const c = ntAutoClassify(st.title, st.meta.txt, ''), m = ntMetaNorm(st.meta); if (!m.season && c.season) m.season = c.season; if (!m.genre && c.genre) m.genre = c.genre; st.meta = m; kl.meta = Object.assign({}, m); } catch (e) {}
  const state = JSON.parse(JSON.stringify(st)), sig = klSig(kl.sc);
  const finish = base => { ntSpeicherGrundlage('kl', base).then(b => { if (b) ablegen(b); else { klGst('Nicht gespeichert.'); done(false); } }).catch(err => { klGst('Bibliothek-Speicherfehler: ' + err.message); done(false); }); };
  const ablegen = base => {
    const rec = Object.assign({}, base, { updatedAt: Date.now(), state, pending: true, lr: ntLrNeu() }); if (!rec.savedAt) rec.savedAt = rec.updatedAt; if (kl.trashed && rec.driveId) rec._untrash = true;
    gregLibPut(rec).then(id => {
      rec.id = id; kl.libId = id; kl.file = rec.title; kl.base = sig; ntBasisSetzen('kl', rec); try { localStorage.setItem('notatorKlSet', kl.sc.set); } catch (e) {} klAutosaveNow(); klTitle(); done(true);
      if (!gdConfigured()) { klGst('In Bibliothek gespeichert (nur lokal – Google Drive noch nicht eingerichtet): "' + rec.title + '"'); return; }
      klGst('Speichere "' + rec.title + '" in Google Drive …');
      gregLibPushToDrive(rec, true).then(() => {
        const o = rec._copied; if (kl.libId === rec.id) { kl.file = rec.title; kl.trashed = false; if (o) kl.foreign = null; klTitle(); }
        klGst(ntGespeichertText(rec));
      }).catch(err => klGst(ntUploadFehlerText(err)));
    }).catch(err => { klGst('Bibliothek-Speicherfehler: ' + err.message); done(false); });
  };
  const ask = () => { const t = newName || prompt('Titel für die Bibliothek:', kl.file || kl.vorschlag || kl.sc.title || 'Unbenanntes Stück'); if (t === null) { done(false); return; } finish({ title: String(t).trim() || 'Unbenanntes Stück' }); };
  if (kl.libId != null && !newName) gregLibGet(kl.libId).then(r => r ? finish(r) : ask()).catch(() => done(false)); else ask();
  return res;
}
function klSaveAsName(name) { if (kl.file && name.toLowerCase() === kl.file.toLowerCase()) return klSave(); return klSave(name).then(ok => { if (ok) { kl.trashed = false; kl.foreign = null; klTitle(); klGst('Gespeichert unter «' + name + '» – du arbeitest jetzt in dieser Datei; das Original ist unverändert.'); } return ok; }); }
function klSaveUnder() { ntLoadLocalDir().then(() => ntPdfDialog({ kind: 'notator', kl: true, name: ntSanitizeName(kl.file || kl.vorschlag || kl.sc.title || 'Stueck', '.notator'), dest: ntPdfPrefs().destNotator || 'lib' })); }
function klEditMeta() { ntMetaDialog(klFileBase(), kl.meta, [], m => { kl.meta = ntMetaNorm(m); closeModal(); klSave(); }, () => closeModal()); }

// ── Menüs der Kopfleiste ──
function klFileMenu(btn) {
  klMenu(btn, 'kl-f-menu', [
    ['✚ Neues Stück', 'Neues Stück in moderner Notation', klNew], ['📂 Öffnen · Bibliothek …', 'Stück aus der Bibliothek, einem Drive-Ordner oder vom Gerät öffnen', () => gregLibShowModal()], ['💾 Speichern unter …', 'Unter neuem Namen speichern', klSaveUnder],
    ['🕘 Frühere Fassungen …', 'Ältere Fassungen aus Google Drive (etwa 30 Tage)', () => ntRevisionsShow()], ['🏷 Einordnen …', 'Kirchenjahr, Gattung und Tags für die Bibliothek', klEditMeta], null,
    ['📄 Noten aus PDF oder Bild lesen …', 'Notenleser in diesem Fenster; das gelesene Blatt kommt danach hierher', klOmrOpen], ['📥 MusicXML öffnen …', 'Noten aus MuseScore, Sibelius, Finale usw. (.musicxml, .mxl)', klXmlFile]].concat(kl.sc.blatt ? [['📝 Liedtext vom Blatt lesen …', 'Liest den Text des zuletzt gelesenen Blatts per KI und verteilt ihn auf die Noten', klTextLesenDialog]] : [], [null,
    ['↓ PDF …', '', () => ntPdfSave('kl')], ['⬇ MusicXML', 'Für andere Notenprogramme', klXmlDownload], ['🔗 Teilen …', '', () => ntShareShow('kl')], null, ['📑 Mappe …', 'Gottesdienst-Mappe: mehrere Stücke zu einem PDF', () => ntMappeShow()], ['⌨ Tastenkürzel', '', klHelp], ['🩺 Protokoll …', 'Angaben zu den letzten Leseläufen für die Fehlersuche', klLogDialog],
  ]));
}
function klSetMode(m) {
  kl.mode = m === 'view' ? 'view' : 'edit'; const P = document.getElementById('klassisch-panel'); if (!P) return;
  P.classList.toggle('kl-view', kl.mode === 'view'); document.querySelectorAll('#kl-mode [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === kl.mode));
  if (kl.mode === 'view') { kl.sel = null; kl.blk = null; kl.pick = null; klPopClose(); klGhost(null); } klBlkBar(); klRender();
}
function klOpen() {
  // Nach einem Mausklick auf Reiter oder Kopfleiste den Fokus lösen – sonst lösen Leertaste und Tab den Knopf aus statt Wiedergabe/Stimmwechsel
  const P = document.getElementById('klassisch-panel'); if (document.activeElement && document.activeElement.id === 'tab-klassisch') document.activeElement.blur();
  if (P && !P._blur) { P._blur = true; P.addEventListener('click', e => { const b = e.detail > 0 && e.target.closest && e.target.closest('#kl-viewbar button'); if (b && document.activeElement === b) b.blur(); }); }
  klToolbar(); klInitPointer(); if (!kl.open) { kl.open = true; if (kl.base == null && !klHasNotes(kl.sc)) kl.base = klSig(kl.sc); klSetMode(klHasNotes(kl.sc) && ntStartsInView() ? 'view' : kl.mode); }
  klTitle(); ntViewScaleUpdateButtons(); klRender();
  const st = document.getElementById('kl-status'); if (st) st.textContent = kl.mode === 'view' ? '' : klHasNotes(kl.sc) ? 'Note anklicken = anpassen, ins Notensystem klicken = neue Note.' : klMob() ? 'Notenwert wählen, dann ins Notensystem tippen.' : 'Stimme und Notenwert wählen, dann ins Notensystem klicken – oder c d e f g a h tippen. Tonart, Taktart, Besetzung: «Stück …».';
}

// ── Notenleser (eigene Seite, eigene Lizenz): übergibt das gelesene Blatt als MusicXML über die gemeinsame Ablage im Browser ──
// Jede Übergabe hat eine eigene Nummer und geht an genau einen Tab: an den, in dem der Leser eingebettet ist, sonst an einen neuen («#blatt=Nummer»).
// Andere offene Tabs reagieren nie darauf – nicht auf «storage» hören, sonst überschreibt ein gelesenes Blatt alle offenen Stücke (Meldung Matthias 26.12.2026).
const KL_ABLAGE = 'notatorKlBlatt_';
// Der Notenleser läuft als eingebettete Seite im selben Tab (Wunsch Matthias 26.12.2026). Er bleibt ein eigenes Programm; ausgetauscht werden nur
// Meldungen; das fertige Blatt steht in der Meldung selbst (localStorage kommt aus dem abgeschotteten Rahmen verzögert an). «Verkleinern» lässt ihn weiterlesen, während man in Notator arbeitet.
const klLeser = { box: null, laeuft: false };
function klOmrOpen() {
  if (klLeser.box) { klLeserGross(true); return; }
  const d = document.createElement('div'); d.id = 'kl-leser'; const bar = document.createElement('div'); bar.className = 'kl-leser-bar'; const t = document.createElement('b'); t.textContent = '📄 Noten aus PDF oder Bild lesen'; const st = document.createElement('span'); st.className = 'kl-leser-st';
  const f = document.createElement('iframe'); f.src = 'klassisch-test/#notator'; f.title = 'Notenleser'; f.allow = 'cross-origin-isolated; screen-wake-lock';
  bar.append(t, st, klBtn('– Verkleinern', 'Weiterlesen lassen und in Notator weiterarbeiten', () => klLeserGross(false)), klBtn('✕ Schliessen', 'Notenleser schliessen', () => klLeserZu())); d.append(bar, f);
  const p = klBtn('📄 Notenleser', 'Notenleser wieder zeigen', () => klLeserGross(true)); p.id = 'kl-leser-pille'; p.style.display = 'none'; document.body.append(d, p);
  Object.assign(klLeser, { box: d, f, st, p, laeuft: false }); klLeserGross(true);
}
function klLeserGross(an) { if (!klLeser.box) return; klLeser.box.classList.toggle('klein', !an); klLeser.p.style.display = an ? 'none' : ''; }
function klLeserZu(ohneFrage) {
  if (!klLeser.box || (!ohneFrage && klLeser.laeuft && !confirm('Der Notenleser liest noch. Abbrechen und schliessen?'))) return;
  klLeser.box.remove(); klLeser.p.remove(); klLeser.box = null; klLeser.laeuft = false;
}
window.addEventListener('message', e => {
  if (!klLeser.box || e.origin !== location.origin || e.source !== klLeser.f.contentWindow || !e.data) return; const m = e.data;
  if (m.art === 'stand') { klLeser.laeuft = !!m.laeuft; const x = klTxt(m.text, 160); klLeser.st.textContent = x; klLeser.p.textContent = '📄 ' + (x || 'Notenleser'); }
  // Nur auf den Druck im eingebetteten Leser hin, nur in diesem Tab. Übrige gelesene Seiten bleiben im verkleinerten Leser greifbar
  if (m.art === 'blatt' && /^[a-z0-9]{6,40}$/.test(m.id || '') && typeof m.roh === 'string') klBlattAnnehmen(m.id, m.roh, () => { if (m.rest) klLeserGross(false); else klLeserZu(true); });
});
function klBlattLaden(raw) {
  try {
    const r = JSON.parse(raw), xs = r && (Array.isArray(r.xml) ? r.xml : [r.xml]).filter(x => typeof x === 'string'); if (!xs || !xs.length) throw new Error('keine Noten in der Übergabe');
    klLogLeser(); window._ntIncomingHandled = true; closeModal(); if (window._ntTab !== 'klassisch') switchTab('klassisch');
    klImportXmlText(xs, klTxt(r.name, 200), true, typeof r.blatt === 'string' ? r.blatt : '').catch(e => showModal('Notenleser', 'Gelesenes Blatt nicht übernommen: ' + e.message));
  } catch (e) { showModal('Notenleser', 'Gelesenes Blatt nicht übernommen: ' + e.message); }
}
function klBlattCheck() {
  const m = /[#&]blatt=([a-z0-9]{6,40})(?:&|$)/.exec(location.hash || ''); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} window._ntIncomingHandled = true; klBlattAnnehmen(m[1], null);
}
// roh: Blatt aus dem eingebetteten Leser, also in diesem Tab angefordert – dann genügt ein leeres «Klassisch»; sonst zählt auch ein offenes Choralstück als offen
function klBlattAnnehmen(id, roh, fertig) {
  const hier = roh != null, holen = async () => { let raw = roh; for (let n = 0; !raw && n < 12; n++) { if (n) await new Promise(r => setTimeout(r, 250)); try { raw = localStorage.getItem(KL_ABLAGE + id); if (raw) localStorage.removeItem(KL_ABLAGE + id); } catch (e) {} } if (fertig) fertig(); if (raw) klBlattLaden(raw); else showModal('Notenleser', 'Dieses Blatt ist schon übernommen. Im Notenleser kannst du es nochmals übergeben.'); };
  // Ein Tab mit einem offenen Stück nimmt nie von selbst ein Blatt an
  const k = klHasNotes(kl.sc), c = !hier && ntStateHasContent(gregBuildStateObject()); if (!k && !c) { holen(); return; }
  if (hier) klLeserGross(false);
  showModal('Gelesenes Blatt', 'In ' + (hier ? '«Klassisch»' : 'diesem Tab') + ' ist bereits ein Stück offen' + (k ? ': «' + (klTxt(kl.sc.title, 40) || 'Unbenanntes Stück') + '»' : '') + '. Es bleibt unverändert, solange du hier nichts anderes wählst.', [
    { label: 'In neuem Tab öffnen', fn: () => { closeModal(); if (hier) try { localStorage.setItem(KL_ABLAGE + id, roh); } catch (e) { klGst('Kein Speicherplatz für den neuen Tab.'); return; } if (window.open(location.pathname + '#blatt=' + id, '_blank') && fertig) fertig(); } },
    { label: k ? 'Hier öffnen (ersetzt «' + (klTxt(kl.sc.title, 40) || 'Unbenanntes Stück') + '» in «Klassisch»)' : 'Hier in «Klassisch» öffnen (Choralstück bleibt)', fn: () => { closeModal(); holen(); } }, { label: 'Abbrechen', fn: () => { closeModal(); if (hier) klLeserGross(true); } } ]);
}
window.addEventListener('hashchange', klBlattCheck);
// Nicht abgeholte Übergaben aufräumen; eine noch offene ältere Fassung des Notenlesers übergibt ohne Nummer und öffnet Notator in ihrem eigenen Tab
function klBlattStart() {
  try {
    Object.keys(localStorage).filter(k => k.startsWith(KL_ABLAGE)).forEach(k => { let t = 0; try { t = JSON.parse(localStorage.getItem(k)).at; } catch (e) {} if (!(Date.now() - t < 864e5)) localStorage.removeItem(k); });
    const alt = localStorage.getItem('notatorKlInbox'); if (alt && !klHasNotes(kl.sc) && /\/klassisch-test\/$/.test((document.referrer || '').split(/[?#]/)[0])) { localStorage.removeItem('notatorKlInbox'); klBlattLaden(alt); return; }
  } catch (e) {}
  klBlattCheck();
}

// ── Start: nach dem Neuladen dort weiter, wo man war (Sicherungen geschlossener Tabs bietet ntRecLeiste an) ──
function klRecPut(r) { const sauber = !!r.base && klSig(r.state.klassisch) === r.base; klLoadScore(r.state.klassisch, { meta: r.state.meta }); kl.vorschlag = klTxt(r.vorschlag, 200) || null; kl.base = sauber ? klSig(kl.sc) : r.base || null;   // gespeichert bleibt gespeichert, auch wenn eine neue Fassung Felder ergänzt (Build 515)
  if (r.libId != null) { kl.libId = r.libId; ntBasisHolen('kl', r.libId, r.basis, r.savedAt); gregLibGet(r.libId).then(x => { if (kl.libId !== r.libId) return; if (x) kl.file = x.title; else kl.libId = null; klTitle(); }).catch(() => {}); } }
function klStart() {
  if (window._ntUeben) return;
  let nav = null; try { nav = performance.getEntriesByType('navigation')[0]; } catch (e) {}
  const read = (s, k) => { try { const r = JSON.parse(s.getItem(k) || 'null'); return r && klIsState(r.state) && klHasNotes(klNorm(r.state.klassisch)) ? r : null; } catch (e) { return null; } };
  const re = window._klForce || (nav && (nav.type === 'reload' || nav.type === 'back_forward')), a = re ? read(sessionStorage, KL_AUTO) : null;
  if (a) { klRecPut(a); if (a.tab && !/[#&](n|song|drive|blatt)=/.test(location.hash || '')) { window._ntIncomingHandled = true; switchTab('klassisch'); klGst('Letzter Stand automatisch wiederhergestellt.'); } klAutosaveNow(); }
  if (re) ntRecVorgaenger('kl');
  klBlattStart();
}
ntNachLaden(klStart, 600);
