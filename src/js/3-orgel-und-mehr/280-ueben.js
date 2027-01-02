// ── Ansicht «Üben» (Build 528, Auftrag Matthias; Idee aus der App Square Note) ──
// Nur Noten und Wiedergabe: Abspielen mit Mitlesen, ab angetippter Note, Anfangston, Tempo, Tonhöhe, Klang, Grösse. Es wird nichts
// gespeichert (Schalter window._ntUeben, 1-start/020). Die Datei kommt direkt aus Google Drive, nicht über die Bibliothek – sonst entstünden
// auf den Geräten der Schola-Mitglieder lokale Kopien mit Rückfragen zu ungespeicherten Änderungen.
const ntUe = { kl: false, bereit: false };
function ntUeSrc() { return ntUe.kl ? 'kl' : 'greg'; }
function ntUeMeld(t, art) { const e = document.getElementById('nt-ue-info'); if (e) { e.textContent = t || ''; e.classList.toggle('fehler', art === 'fehler'); } }
function ntUeKnopf(t, title, fn, klasse) { const b = document.createElement('button'); b.type = 'button'; b.className = 'nt-ue-b' + (klasse ? ' ' + klasse : ''); b.textContent = t; b.title = title; if (fn) b.onclick = fn; return b; }
function ntUeGruppe(name, ...n) { const g = document.createElement('div'); g.className = 'nt-ue-g'; if (name) { const l = document.createElement('span'); l.className = 'nt-ue-l'; l.textContent = name; g.append(l); } g.append(...n); return g; }
function ntUeTempo(d) {
  if (ntUe.kl) { kl.sc.tempo = Math.max(30, Math.min(200, kl.sc.tempo + d * 4)); }
  else { const p = ntPlayPrefs(); p.tempo = Math.max(60, Math.min(300, p.tempo + d * 10)); ntPlaySavePrefs(p); }
  ntUeZeig(); ntPlayNeu();
}
function ntUeGroesse(d) {
  const s = ntUeSrc(), b = ntVsBase(s), v = Math.max(0.4 * b, Math.min(3 * b, Math.round((ntViewScale(s) / b + d * 0.1) * 20) / 20 * b)); ntSetViewScale(s, v);
}
function ntUeZeig() { const t = document.getElementById('nt-ue-tempo'); if (t) t.textContent = ntUe.kl ? kl.sc.tempo : ntPlayPrefs().tempo; }
function ntUeLeiste() {
  const alt = document.getElementById('nt-ue'); if (alt) alt.remove();
  const L = document.createElement('div'); L.id = 'nt-ue';
  const play = ntUeKnopf('▶', 'Abspielen', () => ntPlayToggle(ntUeSrc()), 'nt-play-btn gross'); play.setAttribute('data-src', ntUeSrc()); play.setAttribute('aria-label', 'Abspielen oder Pause');
  const stop = ntUeKnopf('■', 'Stopp', () => ntPlayStop()); stop.setAttribute('aria-label', 'Stopp');
  const tempo = document.createElement('b'); tempo.id = 'nt-ue-tempo';
  const klang = document.createElement('select'); klang.title = 'Klang'; klang.setAttribute('aria-label', 'Klang');
  NT_INSTRUMENTS.forEach(x => klang.add(new Option(x.n.replace(/ \(.*\)$/, ''), x.p))); klang.value = String(ntPlayPrefs().instr);
  klang.onchange = () => { const p = ntPlayPrefs(); p.instr = +klang.value; ntPlaySavePrefs(p); ntPlayNeu(); };
  const abschnitt = document.createElement('select'); abschnitt.className = 'nt-play-sec'; abschnitt.style.display = 'none'; abschnitt.title = 'Alle Abschnitte oder nur einen'; abschnitt.onchange = () => { ntPlaySecSet(abschnitt.value); if (tonZeig) tonZeig(); };
  const ton = ntUeGruppe('Tonhöhe'); let tonZeig = null;
  const info = document.createElement('div'); info.id = 'nt-ue-info'; info.setAttribute('role', 'status');
  const z1 = document.createElement('div'), z2 = document.createElement('div'); z1.className = z2.className = 'nt-ue-z';
  z1.append(play, stop, ntUeKnopf('♩ Anfangston', 'Ersten Ton zum Anstimmen spielen', () => ntPlayStartTone(ntUeSrc())), klang, abschnitt);
  ntUe.orgel = ntUe.geladen && ntUeHatOrgel(); if (ntUe.orgel) z1.insertBefore(ntUeOrgelUi(), klang);
  z2.append(ntUeGruppe('Tempo', ntUeKnopf('−', 'Langsamer', () => ntUeTempo(-1)), tempo, ntUeKnopf('+', 'Schneller', () => ntUeTempo(1))));
  z2.append(ntUeGruppe('Grösse', ntUeKnopf('−', 'Noten kleiner', () => ntUeGroesse(-1)), ntUeKnopf('+', 'Noten grösser', () => ntUeGroesse(1))));
  if (!ntUe.kl) { tonZeig = ntChoralTonUi(ton, 'nt-ue-b'); z2.append(ton); }
  L.append(z1, z2, info); document.getElementById('shell').append(L); ntUeZeig(); ntPlayUpdateButtons();
}
function ntUeAnmelden(text) {
  ntUeMeld(text, 'fehler'); const i = document.getElementById('nt-ue-info');
  i.append(' ', ntUeKnopf('Mit Google anmelden', '', () => { gdGetToken(true).then(ntUeLaden).catch(e => ntUeAnmelden('Anmeldung nicht möglich (' + e.message + ').')); }));
}
async function ntUeLaden() {
  const u = window._ntUeben; ntUeMeld('Lade Noten …'); let st = null, hinweis = '';
  try {
    if (!gdHasToken()) { ntUeAnmelden('Zum Laden der Noten ist die Google-Anmeldung nötig.'); return; }
    st = await gdDownload(u.id, false);
  } catch (e) {
    try { const l = await gregLibFindByDriveId(u.id); if (l && l.state) { st = l.state; hinweis = 'Offline-Kopie von diesem Gerät. '; } } catch (x) {}
    if (!st) {
      const m = String((e && e.message) || e);
      if (/abgelaufen|Nicht bei Google/.test(m)) ntUeAnmelden('Die Google-Anmeldung ist abgelaufen.');
      else ntUeMeld(/Drive-Fehler (403|404)/.test(m) ? 'Diese Notator-Datei ist gelöscht oder für dein Google-Konto nicht freigegeben.' : 'Noten nicht geladen (' + m + '). Ist das Gerät online?', 'fehler');
      return;
    }
  }
  try {
    if (klIsState(st)) { ntUe.kl = true; await klApplyRecord({ id: null, title: u.titel || klTxt(st.title, 200), state: st }, 'Üben'); kl.libId = null; kl.file = null; klSetMode('view'); }
    else if (ntStateHasContent(st)) { ntUe.kl = false; gregApplyLoadedState(st); gregLibCurrentId = null; gregSetMode('view'); gregRender(); }
    else { ntUeMeld('Diese Datei enthält keine Noten.', 'fehler'); return; }
    ntUe.geladen = true; ntUeLeiste(); ntUe.bereit = true; ntUeMeld(hinweis + '▶ spielt ab Anfang. Eine Note antippen spielt ab dort.');
  } catch (e) { console.warn(e); ntUeMeld('Diese Datei lässt sich nicht anzeigen (' + e.message + ').', 'fehler'); }
}
if (window._ntUeben) {
  // Angetippte Note = ab hier spielen; «Klassisch» prüft denselben Schalter wie ▶|
  document.addEventListener('pointerdown', ev => { if (ntUe.bereit && ntUe.kl && ev.target.closest && ev.target.closest('#kl-score')) ntPlay.pick = 'kl'; }, true);
  // Keine Tastenkürzel zum Bearbeiten, nur die Leertaste
  window.addEventListener('keydown', ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key === 'Tab' || /^F\d/.test(ev.key)) { ev.stopImmediatePropagation(); return; }
    const t = ev.target && ev.target.tagName; ev.stopImmediatePropagation();
    if (ev.key === ' ' && t !== 'BUTTON' && t !== 'SELECT') { ev.preventDefault(); if (ntUe.bereit) ntPlayToggle(ntUeSrc()); }
    if (ev.key === 'Escape' && window.parent !== window) { try { window.parent.postMessage('notator-ueben-zu', location.origin); } catch (e) {} }
  }, true);
  // Meldungen der Wiedergabe («Lade Klänge …», Fehler) in der eigenen Zeile zeigen
  ['greg-status', 'kl-status'].forEach(id => { const e = document.getElementById(id); if (e) new MutationObserver(() => { if (ntUe.bereit && /Wiedergabe|Kl[aä]ng|[Aa]nfangston|Keine Note/.test(e.textContent) && (id === 'kl-status') === ntUe.kl) ntUeMeld(e.textContent, /nicht möglich|nicht geladen \(/.test(e.textContent) ? 'fehler' : ''); }).observe(e, { childList: true, characterData: true, subtree: true }); });
  window._ntIncomingHandled = true;
  ntNachLaden(() => { document.title = (window._ntUeben.titel || 'Üben') + ' – Notator'; switchTab('greg'); ntUeLeiste(); ntUeLaden(); }, 800);
}
