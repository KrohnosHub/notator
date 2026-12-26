// ── Ungespeicherte Änderungen / Wiederherstellung nach dem Schliessen ──
// Grundlage ist ein Prüfwert über den Stückzustand beim letzten Speichern,
// Öffnen oder Importieren. Weicht der aktuelle Zustand ab, gilt das Stück als
// «ungespeichert»: Rückfrage vor Neu/Öffnen/Import, Warnung beim Schliessen
// und eine Sicherungskopie in localStorage (übersteht auch das Schliessen).
// Jeder Tab hat seine eigene Sicherung (Build 512): Früher teilten sich alle Tabs eine einzige – es blieb nur die des zuletzt bearbeiteten
// Tabs, und ein Tab ohne Änderungen löschte sie. Ein Tab hält eine Sperre mit seiner Nummer, solange er offen ist; angeboten werden nur
// Sicherungen ohne solche Sperre, also von geschlossenen oder abgestürzten Tabs.
const NT_REC = { greg: 'notatorRecovery_v1', kl: 'notatorKlRecovery_v1' }, NT_TAB_ID = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), NT_LOCK = 'notator-tab:';
let _ntVorTab = null; try { _ntVorTab = sessionStorage.getItem('notatorTabId'); sessionStorage.setItem('notatorTabId', NT_TAB_ID); } catch (e) {}
const ntRecKey = (k, id) => NT_REC[k] + ':' + (id || NT_TAB_ID);
function ntRecPut(k, rec) { try { localStorage.setItem(ntRecKey(k), rec); } catch (e) { ntRecTidy(true); try { localStorage.setItem(ntRecKey(k), rec); } catch (x) {} } }
function ntRecDel(k) { try { localStorage.removeItem(ntRecKey(k)); } catch (e) {} }
const _ntSperre = (navigator.locks && navigator.locks.request) ? new Promise(ok => { navigator.locks.request(NT_LOCK + NT_TAB_ID, () => { ok(); return new Promise(() => {}); }).catch(ok); }) : Promise.resolve();
async function ntOffeneTabs() { await _ntSperre; try { const q = await navigator.locks.query(); return new Set((q.held || []).map(l => l.name).filter(n => n.startsWith(NT_LOCK)).map(n => n.slice(NT_LOCK.length))); } catch (e) { return null; } }
// alle Sicherungen im Browser: [{ k, id, key, rec }], neueste zuerst
function ntRecAll() {
  const o = []; try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); Object.keys(NT_REC).forEach(k => { if (key !== NT_REC[k] && !key.startsWith(NT_REC[k] + ':')) return; let rec = null; try { rec = JSON.parse(localStorage.getItem(key)); } catch (e) {} o.push({ k, key, id: key.slice(NT_REC[k].length + 1), rec }); }); } } catch (e) {}
  return o.sort((a, b) => ((b.rec || {}).savedAt || 0) - ((a.rec || {}).savedAt || 0));
}
const ntRecGut = x => !!x.rec && (x.k === 'kl' ? klIsState(x.rec.state) && klHasNotes(klNorm(x.rec.state.klassisch)) : ntStateHasContent(x.rec.state));
// höchstens 12 Sicherungen und 30 Tage; bei vollem Speicher nur die drei neusten
async function ntRecTidy(eng) { const offen = await ntOffeneTabs(); let n = 0; ntRecAll().forEach(x => { if (x.id === NT_TAB_ID || (offen && offen.has(x.id))) return; if (++n > (eng ? 3 : 12) || !x.rec || Date.now() - (x.rec.savedAt || 0) > 30 * 864e5) try { localStorage.removeItem(x.key); } catch (e) {} }); }
// Nach dem Neuladen ist der Stand schon aus der Sitzung da: die Sicherung des Vorgängers wird durch die eigene ersetzt
async function ntRecVorgaenger(k) { if (!_ntVorTab) return; const offen = await ntOffeneTabs(); if (offen && !offen.has(_ntVorTab)) try { localStorage.removeItem(ntRecKey(k, _ntVorTab)); } catch (e) {} }
// Sicherung in diesen Tab laden; sie bleibt liegen, bis die eigene geschrieben ist
function ntRecLaden(x) {
  if (x.k === 'kl') { window._ntIncomingHandled = true; closeModal(); switchTab('klassisch'); klRecPut(x.rec); klSetMode('edit'); klAutosaveNow(); klGst('Nicht gespeicherten Stand wiederhergestellt – bitte speichern.'); }
  else { window._ntIncomingHandled = true; if (window._ntTab === 'klassisch') switchTab('greg'); gregApplyLoadedState(x.rec.state); gregLibCurrentId = null; ntRestoreLibId(x.rec.libId); gregRefreshList(); gregRender(); gregGst('Nicht gespeicherten Stand wiederhergestellt – bitte speichern.'); gregAutosaveNow(); }
  if (x.k === 'kl' ? klIsDirty() : ntIsDirty()) try { localStorage.removeItem(x.key); } catch (e) {}
}
// Leiste mit den Sicherungen geschlossener Tabs. Ist in diesem Tab schon etwas offen, geht die nächste in einen neuen Tab
async function ntRecLeiste() {
  if (/[#&](n|song|drive|blatt)=/.test(location.hash || '')) return;
  const w = /[#&]wieder=([\w:.-]+)/.exec(location.hash || ''), alle = ntRecAll();
  if (w) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} const x = alle.find(q => q.key === w[1]); if (x && ntRecGut(x)) { ntRecLaden(x); return; } }
  const offen = await ntOffeneTabs(), l = alle.filter(x => x.id !== NT_TAB_ID && (offen ? !offen.has(x.id) : Date.now() - ((x.rec || {}).savedAt || 0) > 12e4) && ntRecGut(x)).slice(0, 12); if (!l.length || document.getElementById('nt-recovery-bar')) return;
  const bar = document.createElement('div'); bar.id = 'nt-recovery-bar'; bar.className = 'kl-rec nt-rec'; const kopf = document.createElement('div'); kopf.textContent = l.length > 1 ? 'Nicht gespeicherte Stände aus geschlossenen Tabs:' : 'Nicht gespeicherter Stand gefunden:'; bar.appendChild(kopf);
  const leer = () => { if (!bar.querySelector('.nt-rec-z')) bar.remove(); };
  l.forEach(x => {
    const z = document.createElement('div'); z.className = 'nt-rec-z'; const t = document.createElement('span'), titel = x.k === 'kl' ? klTxt(x.rec.state.title, 60) : ntPieceTitle(x.rec.state);
    t.textContent = '«' + (titel || 'Unbenanntes Stück') + '» · ' + (x.k === 'kl' ? 'Klassisch' : 'Choral/Orgel') + ', ' + new Date(x.rec.savedAt || Date.now()).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const go = klBtn('↺ Wiederherstellen', '', () => {
      if (x.k === 'kl' ? klHasNotes(kl.sc) : ntStateHasContent(gregBuildStateObject())) { if (!window.open(location.pathname + '#wieder=' + x.key, '_blank')) { gregGst('Der Browser hat den neuen Tab nicht zugelassen.'); return; } }
      else ntRecLaden(x);
      z.remove(); leer();
    }), no = klBtn('Verwerfen', '', () => { z.remove(); try { localStorage.removeItem(x.key); } catch (e) {} leer(); });
    z.append(t, go, no); bar.appendChild(z);
  });
  if (l.length > 1) bar.appendChild(klBtn('Später', 'Leiste schliessen; die Stände bleiben erhalten', () => bar.remove()));
  document.body.appendChild(bar);
}
ntNachLaden(() => { ntRecLeiste().catch(e => console.warn(e)); ntRecTidy(false); }, 900);
let _ntBaseSig = null;
function ntHash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + str.length; }
function ntStateHasContent(st) {
  return !!st && ((st.entries && st.entries.some(e => e && e.type === 'note')) || (st.multiSection && st.sections && st.sections.some(x => (x.entries || []).some(e => e && e.type === 'note'))));
}
function ntStateSig(st) {
  const c = Object.assign({}, st); delete c.canvasWidth; delete c.secGap;
  if (c.meta) { c.meta = Object.assign({}, c.meta); delete c.meta.txt; }
  return ntHash(JSON.stringify(c));
}
function ntMarkClean(st) {
  try { _ntBaseSig = ntStateSig(st || gregBuildStateObject()); sessionStorage.setItem('notatorBaseSig', _ntBaseSig); } catch (e) {}
  ntRecDel('greg');
}
function ntIsDirty(st) {
  try { st = st || gregBuildStateObject(); return ntStateHasContent(st) && ntStateSig(st) !== _ntBaseSig; } catch (e) { return false; }
}
// Rückfrage vor dem Verwerfen ungespeicherter Änderungen -> Promise<boolean>
function ntConfirmDiscard(what) {
  if (window._ntMappeBusy || !ntIsDirty()) return Promise.resolve(true);
  return new Promise(resolve => {
    showModal('⚠️ Ungespeicherte Änderungen', 'Das offene Stück hat Änderungen, die noch nicht gespeichert sind.' + (what ? '\n' + what : ''), [
      { label: '💾 Zuerst speichern', fn: () => { closeModal(); resolve(false); gregLibSaveCurrent(); } },
      { label: 'Verwerfen und fortfahren', fn: () => { closeModal(); resolve(true); } },
      { label: 'Abbrechen', fn: () => { closeModal(); resolve(false); } }
    ]);
  });
}
// Bibliothekseintrag nach Neuladen/Wiederherstellen wieder zuordnen – sonst fragt
// «Speichern» nach einem neuen Titel und legt eine zweite Datei an (Nutzerbericht 2026-11-04)
function ntPieceTitle(state) {
  const s0 = state && state.sections && state.sections[0];
  return ((s0 && s0.title) || (state && state.title) || 'Unbenanntes Stück').trim() || 'Unbenanntes Stück';
}
function ntRestoreLibId(id) {
  if (id == null || typeof gregLibGet !== 'function') return;
  gregLibCurrentId = id;
  gregLibGet(id).then(r => { if (!r && gregLibCurrentId === id) gregLibCurrentId = null; }).catch(() => {});
}
function ntRecoveryWrite(st) {
  try {
    if (ntIsDirty(st)) ntRecPut('greg', JSON.stringify({ savedAt: Date.now(), state: st, libId: gregLibCurrentId })); else ntRecDel('greg');
  } catch (e) {}
}
window.addEventListener('beforeunload', e => {
  try { gregAutosaveNow(); } catch (err) {}
  if (ntIsDirty() && !window._ntReloadOk) { e.preventDefault(); e.returnValue = ''; }
});
// Start: Prüfwert aus dieser Sitzung übernehmen (Neuladen) oder leeres Blatt
// als «gespeichert» werten. Die Wiederherstellung nach dem Schliessen bietet ntRecLeiste an.
function ntInitDirtyTracking(restoredFromSession) {
  let base = null; try { base = sessionStorage.getItem('notatorBaseSig'); } catch (e) {}
  if (restoredFromSession && base) _ntBaseSig = base; else if (!restoredFromSession) ntMarkCleanKeepRecovery();
  if (restoredFromSession) ntRecVorgaenger('greg');
}
function ntMarkCleanKeepRecovery() { try { _ntBaseSig = ntStateSig(gregBuildStateObject()); sessionStorage.setItem('notatorBaseSig', _ntBaseSig); } catch (e) {} }

// Debounced wrapper — called from gregRender(), which itself already runs
// after most edits (some already debounced upstream, some not), so this
// keeps sessionStorage writes to roughly once per pause in activity rather
// than on every single click/keystroke.
function gregScheduleAutosave() {
  if (window._ntMappeBusy) return; // Mappe-Erzeugung lädt Stücke nur vorübergehend
  clearTimeout(window._gregAutosaveT);
  window._gregAutosaveT = setTimeout(gregAutosaveNow, 500);
}

// Called once on startup (see the Greg-Editor init block below). If a
// previous autosave exists, restores it silently and reports it in the
// status line — restoring is the safe default since there's no separate
// "session" concept here; the alternative (staying blank after an
// accidental reload) is exactly the problem this exists to prevent.
// Explicitly opening a different file (gregLoadPiece) or starting over
// (gregClear) naturally overwrites the autosave on the next
// gregScheduleAutosave() call, so it never traps the user on old content.
function gregTryRestoreAutosave() {
  // Nur beim Neuladen / Zurück im selben Tab: ein neu geöffneter (oder vom
  // Browser kopierter) Tab startet leer (Nutzerwunsch 2026-10-21).
  let force = false; try { force = sessionStorage.getItem('notatorForceRestore') === '1'; sessionStorage.removeItem('notatorForceRestore'); } catch (e) {}
  try { const nav = performance.getEntriesByType('navigation')[0]; if (!force && nav && nav.type !== 'reload' && nav.type !== 'back_forward') return false; } catch (e) {}
  let raw;
  try {
    // Neuester Zwischenstand dieses Tabs – auch aus einer anderen Build-Nummer
    // (nach «Neue Version» oder wenn der Browser noch die alte Version liefert)
    let best = null;
    for (let k = 0; k < sessionStorage.length; k++) {
      const key = sessionStorage.key(k);
      if (!/^notatorGregAutosave_v1_/.test(key)) continue;
      const v = sessionStorage.getItem(key); let t = 0;
      try { t = (JSON.parse(v) || {}).savedAt || 0; } catch (e) {}
      if (!best || t > best.t) best = { t, v };
    }
    raw = best ? best.v : null;
  } catch (err) { return false; }
  if (!raw) return false;
  try {
    const saved = JSON.parse(raw);
    const state = saved && saved.state;
    if (!state || !state.entries || !Array.isArray(state.entries)) return;
    const hasContent = state.entries.length > 0 ||
      (state.multiSection && state.sections && state.sections.some(s => s.entries && s.entries.length > 0));
    if (!hasContent) return false; // nothing worth restoring — leave the blank sheet as-is
    gregApplyLoadedState(state);
    gregRefreshList();
    ntRestoreLibId(saved.libId);
    const when = saved.savedAt ? new Date(saved.savedAt).toLocaleTimeString('de-CH', {hour:'2-digit', minute:'2-digit'}) : '';
    gregGst('Letzter Stand automatisch wiederhergestellt' + (when ? ' (' + when + ' Uhr)' : '') + ' — bei Bedarf über "Neu" oder "Öffnen" verwerfen');
    return true;
  } catch (err) {
    console.warn('Autosave-Wiederherstellung fehlgeschlagen:', err.message);
  }
  return false;
}

