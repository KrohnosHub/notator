// Netzstatus (grün/rot) und automatische Offline-Kopie der Notator-Dateien, die der Schola-Planer braucht.
// Der Planer (gleiche Origin) schreibt die Liste «sp.needNt» (Termine der nächsten 4 Wochen + alle Messen) in den localStorage.
const NT_NET = { ok: true, shown: false };
let ntOffBusy = false;

function ntNetShow() {
  const e = document.getElementById('nt-net'); if (!e) return;
  e.className = 'b nt-net ' + (NT_NET.ok ? 'on' : 'off');
  // Handy: nur das Zeichen (✕ statt ●, damit «offline» nicht allein an der Farbe hängt), sonst mit Wort (Build 486)
  e.innerHTML = '<span class="nt-net-z">' + (NT_NET.ok ? '●' : '✕') + '</span><span class="nt-net-t"> ' + (NT_NET.ok ? 'Online' : 'Offline') + '</span>';
  e.setAttribute('aria-label', NT_NET.ok ? 'Online' : 'Offline');
  e.title = NT_NET.ok ? 'Internet erreichbar (WLAN oder Hotspot) – für Offline-Stand tippen'
    : 'Kein Internet – WLAN oder Hotspot des Handys prüfen. Die lokale Bibliothek bleibt nutzbar. Tippen für Offline-Stand.';
}
// navigator.onLine meldet auch «online», wenn das WLAN keinen Internetzugang hat – deshalb zusätzlich eine echte Anfrage (no-cors, Antwort egal).
async function ntNetCheck() {
  let ok = false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) ok = false;
  else {
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
      await fetch('https://www.googleapis.com/drive/v3/about?fields=kind&_=' + Date.now(), { mode: 'no-cors', cache: 'no-store', signal: c.signal });
      clearTimeout(t); ok = true;
    } catch (e) { ok = false; }
  }
  if (ok !== NT_NET.ok || !NT_NET.shown) {
    NT_NET.ok = ok; NT_NET.shown = true; ntNetShow();
    if (ok) {
      setTimeout(() => { try { ntOffAuto(); } catch (e) {} }, 8000);
      setTimeout(() => { ntOffKlang().catch(() => {}); }, 20000);
      try { if (typeof gregLibSyncPending === 'function' && GD.cached()) gregLibSyncPending(false).catch(() => {}); } catch (e) {}
    }
  }
  return ok;
}

function ntOffState() { try { return JSON.parse(localStorage.getItem('notator-offline') || '{}') || {}; } catch (e) { return {}; } }
function ntOffNeeded() {
  try {
    const a = JSON.parse(localStorage.getItem('sp.needNt') || '[]');
    return Array.isArray(a) ? a.filter(x => x && /^[\w-]{15,}$/.test(String(x.id))).slice(0, 300) : [];
  } catch (e) { return []; }
}
function ntOffStamp(ms) { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '. ' + p(d.getHours()) + ':' + p(d.getMinutes()); }

// Holt fehlende oder neuere Notator-Dateien aus Drive in die lokale Bibliothek (ohne sie zu öffnen). Nie Rückfragen, nie Anmeldefenster.
async function ntOffSync() {
  if (ntOffBusy) return null;
  if (!GD.cached() || !NT_NET.ok) return null;
  ntOffBusy = true;
  const need = ntOffNeeded(); let got = 0, have = 0, fail = 0;
  try {
    for (const x of need) {
      try {
        const local = await gregLibFindByDriveId(x.id);
        if (local && local.pending) { have++; continue; }
        const meta = await (await gdFetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(x.id) + '?fields=id,name,modifiedTime,headRevisionId,trashed,appProperties', {}, false)).json();
        if (meta.trashed) continue;
        const mt = Date.parse(meta.modifiedTime) || 0;
        if (local && (local.updatedAt || 0) >= mt) { have++; continue; }
        const state = await gdDownload(x.id, false);
        if (!state || (!state.entries && !state.sections)) { fail++; continue; }
        const sig = ntInhaltSig(state);
        if (meta.appProperties && typeof ntMetaFromAppProps === 'function') state.meta = Object.assign(ntMetaFromAppProps(meta.appProperties), { txt: (state.meta && state.meta.txt) || meta.appProperties.txt || '' });
        const rec = Object.assign({}, local || {}, { title: gdTitleFromName(meta.name), state: state, driveId: x.id, pending: false, updatedAt: mt || Date.now(), driveGone: false, lr: ntLrNeu() }, ntAbgleich(ntKopfVon(meta), sig));
        if (!rec.savedAt) rec.savedAt = rec.updatedAt;
        await gregLibPut(rec); got++;
      } catch (e) { fail++; }
    }
    const all = await gregLibAll().catch(() => []);
    const st = { ms: Date.now(), need: need.length, got: got, have: have, fail: fail, lib: all.length };
    try { localStorage.setItem('notator-offline', JSON.stringify(st)); } catch (e) {}
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    return st;
  } finally { ntOffBusy = false; }
}
// automatisch: höchstens alle 6 Stunden
async function ntOffAuto() {
  try {
    if (localStorage.getItem('notator-offline-auto') === '0') return;
    if (Date.now() - (ntOffState().ms || 0) < 6 * 3600 * 1000) return;
    await ntOffSync();
  } catch (e) {}
}
// Klänge des gewählten Instruments vorab holen (rund 2 MB, einmalig): sonst spielt Notator offline nur Töne, die schon einmal erklungen sind (Build 539).
// Der Service Worker legt sie ab; was schon da ist, wird nicht nochmals geladen.
async function ntOffKlang() {
  if (!window.caches || !navigator.serviceWorker || !navigator.serviceWorker.controller || localStorage.getItem('notator-offline-auto') === '0') return 0;
  const instr = ntPlayPrefs().instr, eigen = instr === 1074, prog = ntPlayProgram(instr), name = NT_SF_NAMES[prog]; if (!name) return 0;
  const basis = eigen ? new URL('sf/', location.href).href : NT_SF_URL; let n = 0, fehl = 0;
  for (let m = eigen ? 36 : 33; m <= 84 && fehl < 3; m++) {
    const u = basis + name + '-mp3/' + NT_SF_TON[m % 12] + (Math.floor(m / 12) - 1) + '.mp3';
    try { if (await caches.match(u)) continue; const r = await fetch(u); if (r.ok) { await r.arrayBuffer(); n++; } else fehl++; } catch (e) { fehl++; }
  }
  return n;
}
function ntNetClick() {
  const s = ntOffState(), need = ntOffNeeded().length;
  const txt = (NT_NET.ok ? 'Internet erreichbar.' : 'Kein Internet.') + '\n\n'
    + 'Offline-Stand der Notator-Dateien: ' + (s.ms ? ntOffStamp(s.ms) + ' – ' + s.need + ' vom Schola-Planer vorgemerkt (' + s.got + ' neu geladen, ' + s.fail + ' fehlgeschlagen), ' + s.lib + ' Stücke in der lokalen Bibliothek.' : 'noch nicht abgeglichen.')
    + '\nVorgemerkt vom Schola-Planer: ' + need + ' (Termine der nächsten 4 Wochen + alle Messen; der Planer muss dafür geöffnet worden sein).'
    + '\nAutomatisch alle 6 Stunden, sobald Internet da ist. Zuletzt geöffnete Stücke liegen ohnehin lokal.';
  showModal('Netz und Offline', txt, [
    { label: 'Jetzt abgleichen', fn: function() { closeModal(); gregGst('Offline-Abgleich läuft …'); ntOffSync().then(function(r) { gregGst(r ? 'Offline-Abgleich fertig: ' + r.got + ' neu, ' + r.fail + ' Fehler.' : 'Offline-Abgleich nicht möglich (kein Internet oder nicht bei Google angemeldet).'); }); } },
    { label: 'OK', fn: closeModal }
  ]);
}
function ntNetInit() {
  if (window._ntUeben) return;
  ntNetShow(); ntNetCheck();
  window.addEventListener('online', ntNetCheck);
  window.addEventListener('offline', () => { NT_NET.ok = false; ntNetShow(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ntNetCheck(); });
  setInterval(() => { if (!document.hidden) { ntNetCheck(); ntOffAuto(); } }, 15000);
}
ntNachLaden(() => { try { ntNetInit(); } catch (e) {} }, 1200);
