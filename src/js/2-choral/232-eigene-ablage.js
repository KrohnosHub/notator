// ── Eigene Ablage und Schutz fremder Stücke (Build 488, Entscheid Matthias 23.12.2026) ──
// Andere dürfen Notator nutzen, eigene Stücke anlegen und fremde bearbeiten – aber nie eine fremde Datei ersetzen,
// umbenennen oder löschen. Massgebend ist der Eigentümer der Drive-Datei (ownedByMe), nicht die Schreibberechtigung:
//  - Jeder schreibende Drive-Zugriff auf eine bestehende Datei geht durch ntRequireOwn (gdUpload, gdUploadBlob, gdRename,
//    gdTrash, gdUntrash, ntLibSaveMeta). Lässt sich der Eigentümer nicht feststellen, wird nicht geschrieben.
//  - Speichern eines fremden Stücks legt eine Kopie im eigenen Ordner an (ntCopyForeign), mit Herkunftsvermerk.
//  - Neue Stücke, Mappen und PDFs landen im eigenen Ordner (ntHomeFolder): bei Matthias «Liturgie › Notator», bei allen
//    anderen ein Ordner «Notator» in deren eigenem Drive.
// Das ist ein Schutz in der App. Hart wird er erst durch die Drive-Freigabe des Ordners als «Betrachter».
const NT_HOME_LS = 'notatorHome';
const _ntFileInfo = {};                    // Konto|ID → {id, name, own, owner, trashed, parents}
let _ntAcc = { token: null, p: null };     // Konto zum aktuellen Token
let _ntHome = { acc: null, p: null, id: null };

const ntDriveGone = err => /Drive-Fehler (403|404)\b/.test((err && err.message) || '');

// Konto (E-Mail) des aktuellen Tokens – GD.hint() kann noch das vorige Konto nennen
function ntAccount(interactive) {
  return gdGetToken(interactive).then(tok => {
    if (_ntAcc.token === tok && _ntAcc.p) return _ntAcc.p;
    const p = gdFetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,permissionId)', {}, false).then(r => r.json())
      .then(j => { const u = (j && j.user) || {}, k = u.emailAddress || u.permissionId; if (!k) throw new Error('Google-Konto nicht erkannt'); return String(k).toLowerCase(); });
    _ntAcc = { token: tok, p };
    p.catch(() => { if (_ntAcc.p === p) _ntAcc = { token: null, p: null }; });
    return p;
  });
}
function ntInfoFrom(f) {
  const o = (f.owners || [])[0] || {};
  return { id: f.id, name: f.name || '', own: f.ownedByMe === true, owner: o.displayName || o.emailAddress || '', trashed: !!f.trashed, parents: f.parents || [] };
}
// Eigentümer-Angaben einer Drive-Datei (der Eigentümer gilt für die Sitzung als unverändert)
function ntFileOwnership(id, interactive) {
  return ntAccount(interactive).then(acc => {
    const k = acc + '|' + id;
    if (_ntFileInfo[k]) return _ntFileInfo[k];
    return gdFetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?fields=id,name,trashed,ownedByMe,owners(displayName,emailAddress),parents', {}, false)
      .then(r => r.json()).then(f => { if (!f || !f.id) throw new Error('Drive liefert keine Angaben zur Datei'); return (_ntFileInfo[k] = ntInfoFrom(f)); });
  });
}
// Bricht mit einem Fehler ab, wenn die Datei nicht dem angemeldeten Konto gehört
function ntRequireOwn(id, interactive) {
  return ntFileOwnership(id, interactive).then(info => {
    if (info.own) return info;
    const e = new Error('«' + gdTitleFromName(info.name) + '» gehört ' + (info.owner || 'jemand anderem') + ' und ist geschützt. Mit «Speichern» entsteht eine eigene Kopie.');
    e.foreign = info; throw e;
  });
}

// Eigener Notator-Ordner des angemeldeten Kontos (wird bei Bedarf einmal angelegt)
function ntHomeFolder(interactive) {
  return ntAccount(interactive).then(acc => {
    if (_ntHome.acc === acc && _ntHome.p) return _ntHome.p;
    const p = ntFileOwnership(NOTATOR_GDRIVE_FOLDER_ID, false).then(i => i.own, err => { if (ntDriveGone(err)) return false; throw err; })
      .then(mine => mine ? NOTATOR_GDRIVE_FOLDER_ID : ntHomeFindOrCreate(acc));
    _ntHome = { acc, p, id: null };
    p.then(id => { if (_ntHome.p === p) _ntHome.id = id; }, () => { if (_ntHome.p === p) _ntHome = { acc: null, p: null, id: null }; });
    return p;
  });
}
function ntHomeFindOrCreate(acc) {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(NT_HOME_LS) || 'null'); } catch (e) {}
  const keep = id => { try { localStorage.setItem(NT_HOME_LS, JSON.stringify({ acc, id })); } catch (e) {} return id; };
  const search = () => {
    const q = "'me' in owners and trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='notatorHome' and value='1' }";
    return gdFetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&orderBy=createdTime&fields=files(id)', {}, false).then(r => r.json()).then(j => {
      const f = (j.files || [])[0];
      if (f) return keep(f.id);
      return gdFetch('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Notator', mimeType: 'application/vnd.google-apps.folder', appProperties: { notatorHome: '1' } }) }, false)
        .then(r => r.json()).then(x => { if (!x || !x.id) throw new Error('Ordner «Notator» konnte nicht angelegt werden'); return keep(x.id); });
    });
  };
  if (!saved || saved.acc !== acc || !saved.id) return search();
  return ntFileOwnership(saved.id, false).then(i => i.own && !i.trashed ? saved.id : search(), err => { if (ntDriveGone(err)) return search(); throw err; });
}
// Ist das der eigene Ordner? (ohne Netz; vor der ersten Abfrage gilt der gemeinsame Ordner)
function ntIsHomeFolder(id) { return id === (_ntHome.id || NOTATOR_GDRIVE_FOLDER_ID); }

// Speichern eines fremden Stücks: Kopie im eigenen Ordner; der lokale Eintrag zeigt danach auf die Kopie
function ntCopyForeign(rec, info, interactive) {
  return ntHomeFolder(interactive).then(home => gdListFolder(home, interactive).then(files => {
    const used = new Set(files.map(f => f.name.toLowerCase()));
    let t = rec.title, n = 1;
    while (used.has(gdFileName(t).toLowerCase())) { t = rec.title + (n === 1 ? ' (Kopie)' : ' (Kopie ' + n + ')'); n++; }
    const origin = { driveId: info.id, name: gdTitleFromName(info.name), owner: info.owner, date: new Date().toISOString().slice(0, 10) };
    return gdUpload(gdFileName(t), rec.state, null, interactive, false, origin).then(newId => {
      return gregLibNachUpload(rec, Object.assign({ title: t, driveId: newId, driveGone: false, origin, konflikt: false }, ntAbgleich(_gdKopf[newId], ntInhaltSig(rec.state)))).then(() => {
        rec._copied = origin;            // nur für die Meldung, nicht gespeichert
        if (gregLibCurrentId === rec.id) { ntSetTrashedOpen(false); ntFileTitleRefresh(true); }
        return rec;
      });
    });
  }));
}

// ── Frühere Fassungen (Drive-Versionen) ──
// Drive behält ersetzte Fassungen einer Datei etwa 30 Tage. Eine geöffnete frühere Fassung ist zunächst nur eine ungespeicherte
// Änderung am offenen Stück; erst «Speichern» macht sie zur aktuellen (bei fremden Stücken: zur eigenen Kopie).
function ntRevisionsShow() {
  const isKl = window._ntTab === 'klassisch', id = isKl ? kl.libId : gregLibCurrentId;
  if (id == null) { gregGst('Zuerst ein Stück aus der Bibliothek öffnen.'); return; }
  gregLibGet(id).then(rec => {
    if (!rec || !rec.driveId) { gregGst('Dieses Stück liegt noch nicht in Google Drive – es gibt keine früheren Fassungen.'); return; }
    const url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(rec.driveId) + '/revisions';
    return gdFetch(url + '?pageSize=200&fields=revisions(id,modifiedTime,lastModifyingUser(displayName))', {}, true).then(r => r.json()).then(j => {
      const revs = (j.revisions || []).slice().reverse();
      if (revs.length < 2) { showModal('🕘 Frühere Fassungen', 'Von «' + rec.title + '» gibt es in Google Drive nur die aktuelle Fassung.'); return; }
      const load = r => {
        closeModal();
        (isKl ? klConfirmDiscard() : ntConfirmDiscard()).then(ok => ok && gdFetch(url + '/' + encodeURIComponent(r.id) + '?alt=media', {}, true).then(x => x.json()).then(st => {
          if (!st || (!st.entries && !st.sections)) throw new Error('keine gültige Notator-Datei');
          if (isKl) {
            if (!klIsState(st) || kl.libId !== id) { gregGst('Frühere Fassung nicht geladen.'); return; }
            klPush(); kl.sc = klNorm(st.klassisch); kl.p = 0; kl.v = 0; kl.cur = kl.sel = kl.last = null; klToolbar(); klChanged();
            gregGst('Fassung vom ' + gregLibFormatDate(Date.parse(r.modifiedTime)) + ' geladen – «Speichern» macht sie zur aktuellen, «Rückgängig» verwirft sie.'); return;
          }
          if (gregLibCurrentId !== id) { gregGst('Inzwischen ist ein anderes Stück offen – frühere Fassung nicht geladen.'); return; }
          gregPush(); gregApplyLoadedState(st); gregRefreshList(); gregScheduleAutosave();
          gregGst('Fassung vom ' + gregLibFormatDate(Date.parse(r.modifiedTime)) + ' geladen – «Speichern» macht sie zur aktuellen, «Rückgängig» verwirft sie.');
        })).catch(err => gregGst('Fassung nicht ladbar: ' + err.message));
      };
      showModal('🕘 Frühere Fassungen: ' + rec.title, 'Die Fassung wird in das offene Stück geladen, aber noch nicht gespeichert.',
        revs.slice(1, 16).map(r => ({ label: gregLibFormatDate(Date.parse(r.modifiedTime)) + (r.lastModifyingUser && r.lastModifyingUser.displayName ? ' · ' + r.lastModifyingUser.displayName : ''), fn: () => load(r) }))
          .concat([{ label: 'Schliessen', fn: closeModal }]));
    });
  }).catch(err => gregGst('Frühere Fassungen nicht abrufbar: ' + err.message));
}
