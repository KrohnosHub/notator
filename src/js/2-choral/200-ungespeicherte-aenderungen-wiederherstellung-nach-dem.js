// ── Ungespeicherte Änderungen / Wiederherstellung nach dem Schliessen ──
// Grundlage ist ein Prüfwert über den Stückzustand beim letzten Speichern,
// Öffnen oder Importieren. Weicht der aktuelle Zustand ab, gilt das Stück als
// «ungespeichert»: Rückfrage vor Neu/Öffnen/Import, Warnung beim Schliessen
// und eine Sicherungskopie in localStorage (übersteht auch das Schliessen).
// Jeder Tab hat seine eigene Sicherung (Build 512): Früher teilten sich alle Tabs eine einzige – es blieb nur die des zuletzt bearbeiteten
// Tabs, und ein Tab ohne Änderungen löschte sie. Ein Tab hält eine Sperre mit seiner Nummer, solange er offen ist; angeboten werden nur
// Sicherungen ohne solche Sperre, also von geschlossenen oder abgestürzten Tabs.
const NT_REC = { greg: 'notatorRecovery_v1', kl: 'notatorKlRecovery_v1' }, NT_TAB_ID = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), NT_LOCK = 'notator-tab:';
let _ntVorTab = null; if (!window._ntUeben) try { _ntVorTab = sessionStorage.getItem('notatorTabId'); sessionStorage.setItem('notatorTabId', NT_TAB_ID); } catch (e) {}
const ntRecKey = (k, id) => NT_REC[k] + ':' + (id || NT_TAB_ID);
// Ist der Browserspeicher voll, zuerst alte Sicherungen entfernen und nochmals versuchen; geht es auch dann nicht, sagt es eine Leiste (Build 540, vorher still)
const _ntRecVoll = {};
function ntRecPut(k, rec) {
  try { localStorage.setItem(ntRecKey(k), rec); ntRecVoll(k, false); }
  catch (e) { ntRecTidy(true).then(() => { try { localStorage.setItem(ntRecKey(k), rec); ntRecVoll(k, false); } catch (x) { ntRecVoll(k, true); } }); }
}
function ntRecVoll(k, voll) {
  if (!!_ntRecVoll[k] === voll) return; _ntRecVoll[k] = voll;
  const alt = document.getElementById('nt-voll-bar'); if (!voll) { if (alt && !_ntRecVoll.greg && !_ntRecVoll.kl) alt.remove(); return; }
  if (alt) return;
  const bar = document.createElement('div'); bar.id = 'nt-voll-bar'; bar.className = 'kl-rec nt-rec'; const t = document.createElement('div');
  t.textContent = '⚠️ Der Speicher dieses Browsers ist voll: Ungespeicherte Änderungen werden nicht mehr gesichert. Bitte jetzt speichern.';
  bar.append(t, klBtn('💾 Speichern', '', () => { if (window._ntTab === 'klassisch') klSave(); else gregLibSaveCurrent(); }), klBtn('Ausblenden', '', () => bar.remove())); document.body.appendChild(bar);
}
function ntRecDel(k) { try { localStorage.removeItem(ntRecKey(k)); } catch (e) {} ntRecVoll(k, false); }
const _ntSperre = (navigator.locks && navigator.locks.request) ? new Promise(ok => { navigator.locks.request(NT_LOCK + NT_TAB_ID, () => { ok(); return new Promise(() => {}); }).catch(ok); }) : Promise.resolve();
async function ntOffeneTabs() { await _ntSperre; try { const q = await navigator.locks.query(); return new Set((q.held || []).map(l => l.name).filter(n => n.startsWith(NT_LOCK)).map(n => n.slice(NT_LOCK.length))); } catch (e) { return null; } }
// alle Sicherungen im Browser: [{ k, id, key, rec }], neueste zuerst
function ntRecAll() {
  const o = []; try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); Object.keys(NT_REC).forEach(k => { if (key !== NT_REC[k] && !key.startsWith(NT_REC[k] + ':')) return; let rec = null; try { rec = JSON.parse(localStorage.getItem(key)); } catch (e) {} o.push({ k, key, id: key.slice(NT_REC[k].length + 1), rec }); }); } } catch (e) {}
  return o.sort((a, b) => ((b.rec || {}).savedAt || 0) - ((a.rec || {}).savedAt || 0));
}
const ntRecGut = x => !!x.rec && (x.k === 'kl' ? klIsState(x.rec.state) && klHasNotes(klNorm(x.rec.state.klassisch)) : ntStateHasContent(x.rec.state));
// höchstens 12 Sicherungen und 30 Tage; bei vollem Speicher nur die drei neusten
async function ntRecTidy(eng) { if (window._ntUeben) return; const offen = await ntOffeneTabs(); let n = 0; ntRecAll().forEach(x => { if (x.id === NT_TAB_ID || (offen && offen.has(x.id))) return; if (++n > (eng ? 3 : 12) || !x.rec || Date.now() - (x.rec.savedAt || 0) > 30 * 864e5) try { localStorage.removeItem(x.key); } catch (e) {} }); }
// Nach dem Neuladen ist der Stand schon aus der Sitzung da: die Sicherung des Vorgängers wird durch die eigene ersetzt
async function ntRecVorgaenger(k) { if (!_ntVorTab) return; const offen = await ntOffeneTabs(); if (offen && !offen.has(_ntVorTab)) try { localStorage.removeItem(ntRecKey(k, _ntVorTab)); } catch (e) {} }
// Sicherung in diesen Tab laden; sie bleibt liegen, bis die eigene geschrieben ist
function ntRecLaden(x) {
  if (x.k === 'kl') { window._ntIncomingHandled = true; closeModal(); switchTab('klassisch'); klRecPut(x.rec); klSetMode('edit'); klAutosaveNow(); klGst('Nicht gespeicherten Stand wiederhergestellt – bitte speichern.'); }
  else { window._ntIncomingHandled = true; if (window._ntTab === 'klassisch') switchTab('greg'); gregApplyLoadedState(x.rec.state); gregLibCurrentId = null; ntRestoreLibId(x.rec.libId, x.rec); gregRefreshList(); gregRender(); gregGst('Nicht gespeicherten Stand wiederhergestellt – bitte speichern.'); gregAutosaveNow(); }
  if (x.k === 'kl' ? klIsDirty() : ntIsDirty()) try { localStorage.removeItem(x.key); } catch (e) {}
}
// Der Browser legt unbenutzte Tabs schlafen («Memory Saver»): Der Tab bleibt sichtbar, verliert aber seine Sperre – ohne «pagehide». Nur beim wirklichen
// Schliessen wird die Sicherung deshalb als «zu» gekennzeichnet; alles andere ist vielleicht noch offen (oder abgestürzt) (Build 515, Meldung Matthias).
function ntRecZu() { Object.keys(NT_REC).forEach(k => { try { const r = localStorage.getItem(ntRecKey(k)); if (r && r[0] === '{' && !r.startsWith('{"zu":')) localStorage.setItem(ntRecKey(k), '{"zu":true,' + r.slice(1)); } catch (e) {} }); }
window.addEventListener('pagehide', ntRecZu);
window.addEventListener('pageshow', e => { if (e.persisted) { gregAutosaveNow(); klAutosaveNow(); } });
// Was unterscheidet die Sicherung vom gespeicherten Stand? [] = nichts (dann ist sie überflüssig)
function ntRecDiff(k, alt, neu) {
  const J = x => JSON.parse(JSON.stringify(x)), leer = v => v == null || v === '' || v === false || (typeof v === 'object' && !Object.keys(v).length), o = new Set();
  const art = p => k === 'kl'
    ? (/^\.parts|^\.voices/.test(p) ? 'Noten oder Text' : /^\.(tempo|rz|pa)\b/.test(p) ? 'Tempo/Wiedergabe' : /^\.(title|sub|comp)\b/.test(p) ? 'Titel' : /^\.(size|w)\b/.test(p) ? 'Grösse' : 'Einstellungen')
    : /^\.classic\.width|^\.pageW/.test(p) ? 'Seitenbreite' : /^\.classic\.(chord|targetPc|octave|accomp|pedal|flatToBar)/.test(p) ? 'Akkorde/Tonart' : /^\.classic\.(line|page)Breaks/.test(p) ? 'Umbrüche' : /\.sz\b/.test(p) ? 'Schriftgrössen' : /^\.meta/.test(p) ? 'Einordnung' : /^\.classic/.test(p) ? 'Orgelfassung' : /title|commentary|annotation/i.test(p) ? 'Titel/Kopf' : /entries/.test(p) ? 'Noten oder Text' : 'Einstellungen';
  const w = (a, b, p) => {
    if (a === b || (leer(a) && leer(b)) || /^\.(canvasWidth|secGap|version|blatt)$|^\.meta\.txt$/.test(p) || (a === undefined && /\.sz$/.test(p))) return;
    if (a && b && typeof a === 'object' && typeof b === 'object') new Set(Object.keys(a).concat(Object.keys(b))).forEach(x => w(a[x], b[x], p + '.' + x)); else o.add(art(p));
  };
  if (k === 'kl') w(J(klNorm(alt.klassisch)), J(klNorm(neu.klassisch)), '');
  else { [alt, neu] = [J(alt), J(neu)]; [alt, neu].forEach(z => [z].concat(z.sections || []).forEach(q => { if (q && q.entries) { gregFixDoubleAsterisk(q.entries); gregVsShortFix(q.entries); } })); [alt, neu].forEach(clFinalMigrate);
    const merk = clState; try { [alt, neu].forEach(z => { clState = Object.assign({}, z.classic); clNormalizeState(); z.classic = J(clState); }); } finally { clState = merk; }   // Vorgabewerte wie beim Laden
    if (alt.pageW == null && neu.pageW && Math.abs(neu.pageW - (+alt.canvasWidth || 0)) < 1) delete neu.pageW;   // ältere Dateien: Breite kommt beim Laden aus canvasWidth
    w(alt, neu, ''); }
  return [...o];
}
// Leiste mit den Sicherungen geschlossener Tabs. Ist in diesem Tab schon etwas offen, geht die nächste in einen neuen Tab
async function ntRecLeiste() {
  if (window._ntUeben) return;
  if (/[#&](n|song|drive|blatt)=/.test(location.hash || '')) return;
  const w = /[#&]wieder=([\w:.-]+)/.exec(location.hash || ''), alle = ntRecAll();
  if (w) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} const x = alle.find(q => q.key === w[1]); if (x && ntRecGut(x)) { ntRecLaden(x); return; } }
  let sp = {}; try { sp = JSON.parse(localStorage.getItem('notatorRecSpaeter') || '{}') || {}; } catch (e) {}
  const offen = await ntOffeneTabs(), kand = alle.filter(x => x.id !== NT_TAB_ID && (offen ? !offen.has(x.id) : Date.now() - ((x.rec || {}).savedAt || 0) > 12e4) && ntRecGut(x)
    && (x.rec.zu || (sp[x.key] || [])[0] !== x.rec.savedAt || Date.now() - sp[x.key][1] > 432e5)).slice(0, 12), l = [];   // schlafender Tab: nach «Später» 12 h Ruhe
  for (const x of kand) {   // mit dem gespeicherten Stück vergleichen; ist alles gespeichert, fällt die Sicherung weg
    try { const g = x.rec.libId != null ? await gregLibGet(x.rec.libId) : null; if (g && g.state && klIsState(g.state) === (x.k === 'kl')) { x.diff = ntRecDiff(x.k, g.state, x.rec.state); x.neuer = (g.updatedAt || 0) > (x.rec.savedAt || 0); if (!x.diff.length) { localStorage.removeItem(x.key); continue; } } } catch (e) {}
    l.push(x);
  }
  if (!l.length || document.getElementById('nt-recovery-bar')) return;
  const bar = document.createElement('div'); bar.id = 'nt-recovery-bar'; bar.className = 'kl-rec nt-rec'; const kopf = document.createElement('div'); kopf.textContent = l.length > 1 ? 'Nicht gespeicherte Stände:' : 'Nicht gespeicherter Stand:'; bar.appendChild(kopf);
  const leer = () => { if (!bar.querySelector('.nt-rec-z')) bar.remove(); };
  l.forEach(x => {
    const z = document.createElement('div'); z.className = 'nt-rec-z'; const t = document.createElement('span'), titel = x.k === 'kl' ? klTxt(x.rec.state.title, 60) : ntPieceTitle(x.rec.state);
    t.textContent = '«' + (titel || 'Unbenanntes Stück') + '» · ' + (x.k === 'kl' ? 'Klassisch' : 'Choral/Orgel') + ', ' + new Date(x.rec.savedAt || Date.now()).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const info = document.createElement('small'); info.textContent = (x.diff ? 'Anders als gespeichert: ' + x.diff.join(', ') + (x.neuer ? ' (das Stück wurde seither neu gespeichert)' : '') : x.rec.libId == null ? 'Noch nicht in der Bibliothek' : 'Gespeicherter Stand zum Vergleich nicht gefunden') + (x.rec.zu ? ' · Tab geschlossen' : ' · Tab vielleicht noch offen (vom Browser schlafen gelegt) – dann dort weiterarbeiten');
    t.append(document.createElement('br'), info);
    const go = klBtn('↺ Wiederherstellen', '', () => {
      if (x.k === 'kl' ? klHasNotes(kl.sc) : ntStateHasContent(gregBuildStateObject())) { if (!window.open(location.pathname + '#wieder=' + x.key, '_blank')) { gregGst('Der Browser hat den neuen Tab nicht zugelassen.'); return; } }
      else ntRecLaden(x);
      z.remove(); leer();
    }), no = klBtn('Verwerfen', '', () => { z.remove(); try { localStorage.removeItem(x.key); } catch (e) {} leer(); });
    z.append(t, go, no); bar.appendChild(z);
  });
  bar.appendChild(klBtn('Später', 'Leiste schliessen; die Stände bleiben erhalten', () => { const m = {}; l.forEach(x => { if (!x.rec.zu) m[x.key] = [x.rec.savedAt, Date.now()]; }); try { localStorage.setItem('notatorRecSpaeter', JSON.stringify(m)); } catch (e) {} bar.remove(); }));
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
  if (window._ntUeben) return;
  try { _ntBaseSig = ntStateSig(st || gregBuildStateObject()); sessionStorage.setItem('notatorBaseSig', _ntBaseSig); } catch (e) {}
  ntRecDel('greg');
}
function ntIsDirty(st) {
  if (window._ntUeben) return false;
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
function ntRestoreLibId(id, sicherung) {
  if (id == null || typeof gregLibGet !== 'function') return;
  gregLibCurrentId = id; ntBasisHolen('greg', id, sicherung && sicherung.basis, sicherung && sicherung.savedAt);
  gregLibGet(id).then(r => { if (!r && gregLibCurrentId === id) gregLibCurrentId = null; }).catch(() => {});
}
function ntRecoveryWrite(st) {
  try {
    if (ntIsDirty(st)) ntRecPut('greg', JSON.stringify({ savedAt: Date.now(), state: st, libId: gregLibCurrentId, basis: ntBasis.greg })); else ntRecDel('greg');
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
  if (restoredFromSession === 'sauber') ntMarkCleanKeepRecovery(); else if (restoredFromSession && base) _ntBaseSig = base; else if (!restoredFromSession) ntMarkCleanKeepRecovery();
  if (restoredFromSession) ntRecVorgaenger('greg');
}
function ntMarkCleanKeepRecovery() { if (window._ntUeben) return; try { _ntBaseSig = ntStateSig(gregBuildStateObject()); sessionStorage.setItem('notatorBaseSig', _ntBaseSig); } catch (e) {} }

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
  if (window._ntUeben) return false;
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
    let sauber = false; try { sauber = ntStateSig(state) === sessionStorage.getItem('notatorBaseSig'); } catch (e) {}   // vor dem Anpassen an die neue Fassung prüfen (Build 515)
    gregApplyLoadedState(state);
    gregRefreshList();
    ntRestoreLibId(saved.libId, saved);
    const when = saved.savedAt ? new Date(saved.savedAt).toLocaleTimeString('de-CH', {hour:'2-digit', minute:'2-digit'}) : '';
    gregGst('Letzter Stand automatisch wiederhergestellt' + (when ? ' (' + when + ' Uhr)' : '') + ' — bei Bedarf über "Neu" oder "Öffnen" verwerfen');
    return sauber ? 'sauber' : true;
  } catch (err) {
    console.warn('Autosave-Wiederherstellung fehlgeschlagen:', err.message);
  }
  return false;
}

