// ── Klassisch 7: Speichern, Öffnen, Teilen ──────────────────────────
// Ein klassisches Stück ist eine eigene .notator-Datei (kind: 'klassisch'); Bibliothek, Drive-Ablage, Schutz fremder Stücke und
// Teilen-Links laufen über dieselben Funktionen wie beim Choral. Das offene Choralstück bleibt dabei unberührt.
const KL_AUTO = 'notatorKlAutosave_v1', KL_RECOVERY = 'notatorKlRecovery_v1';
const klIsState = st => !!st && st.kind === 'klassisch' && !!st.klassisch;
const klSig = sc => ntHash(JSON.stringify(sc));
function klState() { const m = Object.assign({}, kl.meta, { txt: klIncipit() }); return { kind: 'klassisch', app: 'Notator', title: kl.sc.title || '', entries: [], sections: null, meta: m, klassisch: kl.sc }; }
function klIncipit() { const p = kl.sc.parts[0]; for (let v = 0; v < kl.sc.voices.length; v++) { const t = klSung(p, v).map(x => (x.e.ly && x.e.ly[0]) || '').filter(Boolean).slice(0, 30).map(s => /-$/.test(s) ? s.slice(0, -1) : s + ' ').join('').trim(); if (t) return t.slice(0, 90); } return ''; }
const klIsDirty = () => klHasNotes(kl.sc) && klSig(kl.sc) !== kl.base;
function klMarkClean() { kl.base = klSig(kl.sc); try { localStorage.removeItem(KL_RECOVERY); } catch (e) {} klAutosaveNow(); }
let _klAutoT = null;
function klScheduleAutosave() { clearTimeout(_klAutoT); _klAutoT = setTimeout(klAutosaveNow, 500); }
function klAutosaveNow() {
  clearTimeout(_klAutoT);
  try {
    const rec = JSON.stringify({ savedAt: Date.now(), state: klState(), libId: kl.libId, base: kl.base, tab: window._ntTab === 'klassisch' });
    sessionStorage.setItem(KL_AUTO, rec);
    if (klIsDirty()) localStorage.setItem(KL_RECOVERY, rec); else localStorage.removeItem(KL_RECOVERY);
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
  o = o || {}; kl.sc = klNorm(sc); kl.libId = o.libId != null ? o.libId : null; kl.file = o.file || null; kl.foreign = o.foreign || null; kl.trashed = !!o.trashed; kl.meta = ntMetaNorm(o.meta);
  kl.p = 0; kl.v = 0; kl.cur = null; kl.sel = null; kl.last = null; kl.acc = null; kl.hist = []; kl.redo = []; kl.v0 = kl.v1 = null; kl.verse = 0; klPopClose(); klToolbar(); klTitle(); klRender();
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
    klLoadScore(rec.state.klassisch, { libId: rec.id, file: rec.title, meta: rec.state.meta || rec.meta, foreign, trashed: trashed || rec.driveGone }); klSetMode(klHasNotes(kl.sc) ? 'view' : 'edit'); klMarkClean();
    klGst('Geladen (' + label + '): "' + rec.title + '"' + (foreign ? ' – Stück von ' + (foreign.owner || 'jemand anderem') + ': «Speichern» legt eine eigene Kopie an' : ''));
  });
}
function klSave(newName) {
  let done; const res = new Promise(r => { done = r; }); const st = klState();
  try { const c = ntAutoClassify(st.title, st.meta.txt, ''), m = ntMetaNorm(st.meta); if (!m.season && c.season) m.season = c.season; if (!m.genre && c.genre) m.genre = c.genre; st.meta = m; kl.meta = Object.assign({}, m); } catch (e) {}
  const state = JSON.parse(JSON.stringify(st)), sig = klSig(kl.sc);
  const finish = base => {
    const rec = Object.assign({}, base, { updatedAt: Date.now(), state, pending: true }); if (!rec.savedAt) rec.savedAt = rec.updatedAt; if (kl.trashed && rec.driveId) rec._untrash = true;
    gregLibPut(rec).then(id => {
      rec.id = id; kl.libId = id; kl.file = rec.title; kl.base = sig; try { localStorage.setItem('notatorKlSet', kl.sc.set); if (!klIsDirty()) localStorage.removeItem(KL_RECOVERY); } catch (e) {} klAutosaveNow(); klTitle(); done(true);
      if (!gdConfigured()) { klGst('In Bibliothek gespeichert (nur lokal – Google Drive noch nicht eingerichtet): "' + rec.title + '"'); return; }
      klGst('Speichere "' + rec.title + '" in Google Drive …');
      gregLibPushToDrive(rec, true).then(() => {
        const o = rec._copied; delete rec._copied; if (kl.libId === rec.id) { kl.file = rec.title; kl.trashed = false; if (o) kl.foreign = null; klTitle(); }
        klGst(o ? 'Fremdes Stück' + (o.owner ? ' von ' + o.owner : '') + ' – als eigene Kopie gespeichert: "' + gdFileName(rec.title) + '". Das Original ist unverändert.' : 'In Google Drive gespeichert: "' + gdFileName(rec.title) + '"');
      }).catch(err => klGst('Lokal gespeichert, Drive-Upload fehlgeschlagen (' + err.message + ') – wird beim nächsten Öffnen der Bibliothek nachgeholt.'));
    }).catch(err => { klGst('Bibliothek-Speicherfehler: ' + err.message); done(false); });
  };
  const ask = () => { const t = newName || prompt('Titel für die Bibliothek:', kl.file || kl.sc.title || 'Unbenanntes Stück'); if (t === null) { done(false); return; } finish({ title: String(t).trim() || 'Unbenanntes Stück' }); };
  if (kl.libId != null && !newName) gregLibGet(kl.libId).then(r => r ? finish(r) : ask()).catch(() => done(false)); else ask();
  return res;
}
function klSaveAsName(name) { if (kl.file && name.toLowerCase() === kl.file.toLowerCase()) return klSave(); return klSave(name).then(ok => { if (ok) { kl.trashed = false; kl.foreign = null; klTitle(); klGst('Gespeichert unter «' + name + '» – du arbeitest jetzt in dieser Datei; das Original ist unverändert.'); } return ok; }); }
function klSaveUnder() { ntLoadLocalDir().then(() => ntPdfDialog({ kind: 'notator', kl: true, name: ntSanitizeName(kl.file || kl.sc.title || 'Stueck', '.notator'), dest: ntPdfPrefs().destNotator || 'lib' })); }
function klEditMeta() { ntMetaDialog(klFileBase(), kl.meta, [], m => { kl.meta = ntMetaNorm(m); closeModal(); klSave(); }, () => closeModal()); }

// ── Menüs der Kopfleiste ──
function klFileMenu(btn) {
  klMenu(btn, 'kl-f-menu', [
    ['✚ Neues Stück', 'Neues Stück in moderner Notation', klNew], ['📂 Öffnen · Bibliothek …', 'Stück aus der Bibliothek, einem Drive-Ordner oder vom Gerät öffnen', () => gregLibShowModal()], ['💾 Speichern unter …', 'Unter neuem Namen speichern', klSaveUnder],
    ['🕘 Frühere Fassungen …', 'Ältere Fassungen aus Google Drive (etwa 30 Tage)', () => ntRevisionsShow()], ['🏷 Einordnen …', 'Kirchenjahr, Gattung und Tags für die Bibliothek', klEditMeta], null,
    ['📄 Noten aus PDF oder Bild lesen …', 'Öffnet den Notenleser; das gelesene Blatt kommt danach hierher', klOmrOpen], ['📥 MusicXML öffnen …', 'Noten aus MuseScore, Sibelius, Finale usw. (.musicxml, .mxl)', klXmlFile]].concat(kl.sc.blatt ? [['📝 Liedtext vom Blatt lesen …', 'Liest den Text des zuletzt gelesenen Blatts per KI und verteilt ihn auf die Noten', klTextLesenDialog]] : [], [null,
    ['↓ PDF …', '', () => ntPdfSave('kl')], ['⬇ MusicXML', 'Für andere Notenprogramme', klXmlDownload], ['🔗 Teilen …', '', () => ntShareShow('kl')], null, ['📑 Mappe …', 'Gottesdienst-Mappe: mehrere Stücke zu einem PDF', () => ntMappeShow()], ['⌨ Tastenkürzel', '', klHelp], ['🩺 Protokoll …', 'Angaben zu den letzten Leseläufen für die Fehlersuche', klLogDialog],
  ]));
}
function klSetMode(m) {
  kl.mode = m === 'view' ? 'view' : 'edit'; const P = document.getElementById('klassisch-panel'); if (!P) return;
  P.classList.toggle('kl-view', kl.mode === 'view'); document.querySelectorAll('#kl-mode [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === kl.mode));
  if (kl.mode === 'view') { kl.sel = null; klPopClose(); klGhost(null); } klRender();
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
// Jede Übergabe hat eine eigene Nummer und geht an genau einen, neuen Tab (Adresse «#blatt=Nummer»). Andere offene Tabs reagieren nie
// darauf – nicht auf «storage» hören, sonst überschreibt ein gelesenes Blatt alle offenen Stücke (Meldung Matthias 26.12.2026).
const KL_ABLAGE = 'notatorKlBlatt_';
function klOmrOpen() {
  showModal('📄 Noten aus PDF oder Bild lesen', 'Der Notenleser öffnet sich in einem eigenen Tab. Dort Blatt wählen, lesen lassen und «In Notator übernehmen» drücken – das Stück öffnet sich in einem neuen Notator-Tab. Was hier und in anderen Tabs offen ist, bleibt unverändert.\n\nGelesen werden Noten, Pausen, Schlüssel und Vorzeichen; den Liedtext liest Notator danach auf Wunsch per KI. Die Notenerkennung läuft auf diesem Gerät; beim ersten Mal werden rund 100 MB geladen. Die Noten danach bitte mit dem Original vergleichen.', [
    { label: 'Notenleser öffnen', fn: () => { closeModal(); window.open('klassisch-test/#notator', 'notator-notenleser'); } }, { label: 'Abbrechen', fn: closeModal } ]);
}
function klBlattLaden(raw) {
  try {
    const r = JSON.parse(raw), xs = r && (Array.isArray(r.xml) ? r.xml : [r.xml]).filter(x => typeof x === 'string'); if (!xs || !xs.length) throw new Error('keine Noten in der Übergabe');
    klLogLeser(); window._ntIncomingHandled = true; closeModal(); if (window._ntTab !== 'klassisch') switchTab('klassisch');
    klImportXmlText(xs, klTxt(r.name, 200), true, typeof r.blatt === 'string' ? r.blatt : '').catch(e => showModal('Notenleser', 'Gelesenes Blatt nicht übernommen: ' + e.message));
  } catch (e) { showModal('Notenleser', 'Gelesenes Blatt nicht übernommen: ' + e.message); }
}
function klBlattCheck() {
  const m = /[#&]blatt=([a-z0-9]{6,40})(?:&|$)/.exec(location.hash || ''); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} window._ntIncomingHandled = true;
  const holen = () => { let raw = null; try { raw = localStorage.getItem(KL_ABLAGE + m[1]); if (raw) localStorage.removeItem(KL_ABLAGE + m[1]); } catch (e) {} if (raw) klBlattLaden(raw); else showModal('Notenleser', 'Dieses Blatt ist schon übernommen. Im Notenleser kannst du es nochmals übergeben.'); };
  // Ein Tab mit einem offenen Stück nimmt nie von selbst ein Blatt an (etwa wenn die installierte App ihr bestehendes Fenster benutzt)
  const k = klHasNotes(kl.sc), c = ntStateHasContent(gregBuildStateObject()); if (!k && !c) { holen(); return; }
  showModal('Gelesenes Blatt', 'In diesem Tab ist bereits ein Stück offen. Es bleibt unverändert, solange du hier nichts anderes wählst.', [
    { label: 'In neuem Tab öffnen', fn: () => { closeModal(); window.open(location.pathname + '#blatt=' + m[1], '_blank'); } },
    { label: k ? 'Hier öffnen (ersetzt «' + (klTxt(kl.sc.title, 40) || 'Unbenanntes Stück') + '» in «Klassisch»)' : 'Hier in «Klassisch» öffnen (Choralstück bleibt)', fn: () => { closeModal(); holen(); } }, { label: 'Abbrechen', fn: closeModal } ]);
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

// ── Start: nach dem Neuladen dort weiter, wo man war; sonst ungespeicherten Stand anbieten ──
function klStart() {
  let nav = null; try { nav = performance.getEntriesByType('navigation')[0]; } catch (e) {}
  const read = (s, k) => { try { const r = JSON.parse(s.getItem(k) || 'null'); return r && klIsState(r.state) && klHasNotes(klNorm(r.state.klassisch)) ? r : null; } catch (e) { return null; } };
  const put = r => { klLoadScore(r.state.klassisch, { meta: r.state.meta }); kl.base = r.base || null; if (r.libId != null) { kl.libId = r.libId; gregLibGet(r.libId).then(x => { if (kl.libId !== r.libId) return; if (x) kl.file = x.title; else kl.libId = null; klTitle(); }).catch(() => {}); } };
  const re = window._klForce || (nav && (nav.type === 'reload' || nav.type === 'back_forward')), a = re ? read(sessionStorage, KL_AUTO) : null;
  if (a) { put(a); if (a.tab && !/[#&](n|song|drive|blatt)=/.test(location.hash || '')) { window._ntIncomingHandled = true; switchTab('klassisch'); klGst('Letzter Stand automatisch wiederhergestellt.'); } }
  else {
    const r = read(localStorage, KL_RECOVERY); if (r && !/[#&](n|song|drive|blatt)=/.test(location.hash || '')) {
      const bar = document.createElement('div'); bar.id = 'kl-recovery'; bar.className = 'kl-rec'; const sp = document.createElement('span'); sp.textContent = 'Nicht gespeicherter Stand in «Klassisch»: «' + (klTxt(r.state.title, 60) || 'Unbenanntes Stück') + '»'; bar.appendChild(sp);
      bar.append(klBtn('↺ Wiederherstellen', '', () => { bar.remove(); closeModal(); window._ntIncomingHandled = true; switchTab('klassisch'); put(r); klSetMode('edit'); klGst('Nicht gespeicherten Stand wiederhergestellt – bitte speichern.'); }), klBtn('Verwerfen', '', () => { bar.remove(); try { localStorage.removeItem(KL_RECOVERY); } catch (e) {} })); document.body.appendChild(bar);
    }
  }
  klBlattStart();
}
ntNachLaden(klStart, 600);
