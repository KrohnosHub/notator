// ── Tonhöhe der Choral-Wiedergabe (Build 528, Auftrag Matthias) ──────────
// Nur der Klang wird um Halbtöne verschoben; Notenbild, Mitlesen und die gespeicherte Datei bleiben gleich. Je Stück auf diesem Gerät gemerkt.
// Standard: im Choral wie geschrieben (Do = c'), in der Ansicht «Üben» wie die Orgelfassung – so üben die Sänger in der Lage, in der begleitet wird.
const NT_TON_KEY = 'notatorChoralTon', NT_TON_MAX = 12;
let _ntTonFrei = null;   // noch nicht gespeichertes Stück ohne Titel: nur für diese Sitzung
function ntChoralTonId() {
  if (window._ntUeben) return 'd:' + window._ntUeben.id;
  if (typeof gregLibCurrentId !== 'undefined' && gregLibCurrentId != null) return window._ntFileDriveId && window._ntFileTitleId === gregLibCurrentId ? 'd:' + window._ntFileDriveId : 'l:' + gregLibCurrentId;
  const t = ((document.getElementById('greg-title') || {}).value || '').trim(); return t ? 't:' + t : '';
}
function ntChoralTonAlle() { let o = null; try { o = JSON.parse(localStorage.getItem(NT_TON_KEY) || 'null'); } catch (e) {} return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
function ntChoralTonWahl() {   // bewusst gewählte Tonhöhe oder null
  const id = ntChoralTonId(), e = id ? ntChoralTonAlle()[id] : _ntTonFrei, t = Array.isArray(e) ? e[0] : e;
  return Number.isInteger(t) && Math.abs(t) <= NT_TON_MAX ? t : null;
}
function ntChoralTonVorgabe() { return window._ntUeben ? ntChoralOrgelTon() : 0; }
function ntChoralTon() { const t = ntChoralTonWahl(); return t == null ? ntChoralTonVorgabe() : t; }
function ntChoralTonSet(t) {   // null = zurück zur Vorgabe
  if (t != null) t = Math.max(-NT_TON_MAX, Math.min(NT_TON_MAX, Math.round(t)));
  const id = ntChoralTonId(); if (!id) { _ntTonFrei = t; ntPlayNeu(); return; }
  const o = ntChoralTonAlle(); if (t == null || t === ntChoralTonVorgabe()) delete o[id]; else o[id] = [t, Date.now()];
  const k = Object.keys(o); if (k.length > 300) k.sort((a, b) => (o[a][1] || 0) - (o[b][1] || 0)).slice(0, k.length - 300).forEach(x => delete o[x]);
  try { localStorage.setItem(NT_TON_KEY, JSON.stringify(o)); } catch (e) {}
  ntPlayNeu();
}
// Erster Ton (Halbtöne, 60 = c') wie geschrieben bzw. in der Orgelfassung (Grundton und Oktave aus dem Reiter «Orgel»)
function ntChoralErster(orgel) {
  try {
    const l = clCollectGabc(), i = ntPlay.sec >= 0 && ntPlay.sec < l.length ? ntPlay.sec : Math.max(0, l.findIndex(x => clHasNotes([x]))), x = l[i]; if (!x || !clHasNotes([x])) return null;
    const c = orgel ? clCfg(x.si || 0) : {}, r = clGabcToAbc([x], { targetPc: c.targetPc == null ? null : c.targetPc, octave: c.octave || 0, accomp: false, charsPerLine: 400, flatToBar: clState.flatToBar !== false });
    for (const ln of r.models[0].lines) for (const u of ln) if (u.kind === 'syl' && u.notes && u.notes.length) return clSemi(u.notes[0].pitch.D, u.notes[0].pitch.alt) + 12;
  } catch (e) { console.warn('Anfangston:', e); }
  return null;
}
// Gleiche Tonart wie die Orgelfassung, in der nächsten Lage (−6 … +5): Ganze Oktaven sind für die Sänger ohne Belang
function ntChoralOrgelTon() { const a = ntChoralErster(false), b = ntChoralErster(true); return a == null || b == null ? 0 : ((b - a + 6) % 12 + 12) % 12 - 6; }
const ntTonName = m => ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'][((m % 12) + 12) % 12];
const ntTonZahl = t => t > 0 ? '+' + t : t < 0 ? '−' + -t : '0';
// Bedienung «Tonhöhe − +2 + · beginnt auf A», gemeinsam für das Menü «Tempo und Klang» und die Ansicht «Üben»
function ntChoralTonUi(box, klasse) {
  const mk = (t, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = klasse || 'b'; b.textContent = t; b.title = title; b.onclick = fn; return b; };
  const z = document.createElement('b'), info = document.createElement('span'), org = mk('wie Orgel', '', () => { ntChoralTonSet(ntChoralOrgelTon()); zeig(); });
  z.className = 'nt-ton-z'; info.className = 'nt-ton-info';
  const ab = mk('−', 'Einen Halbton tiefer', () => { ntChoralTonSet(ntChoralTon() - 1); zeig(); }), auf = mk('+', 'Einen Halbton höher', () => { ntChoralTonSet(ntChoralTon() + 1); zeig(); });
  ab.setAttribute('aria-label', 'Tiefer'); auf.setAttribute('aria-label', 'Höher');
  const zeig = () => {
    const t = ntChoralTon(), e = ntChoralErster(false), o = ntChoralOrgelTon();
    z.textContent = ntTonZahl(t); info.textContent = (e == null ? '' : 'beginnt auf ' + ntTonName(e + t)) + (o && t === o ? ' (wie Orgel)' : '');
    org.style.display = o && t !== o ? '' : 'none'; org.title = 'Tonhöhe der Orgelfassung: ' + ntTonZahl(o) + ' Halbtöne';
    ab.disabled = t <= -NT_TON_MAX; auf.disabled = t >= NT_TON_MAX;
  };
  box.append(ab, z, auf, org, info); zeig(); return zeig;
}
// Tempo, Klang oder Tonhöhe während der Wiedergabe geändert: an derselben Stelle mit den neuen Werten weiterspielen
let _ntNeuT = 0;
function ntPlayNeu() {
  clearTimeout(_ntNeuT);
  _ntNeuT = setTimeout(() => {
    const l = ntPlay.lauf; if (!l || l.token !== ntPlay.token || ntPlay.state === 'stop' || ntPlay.source === 'tone') return;
    const ab = ntPlay.synth && l.total ? Math.max(0, Math.min(1, ntPlay.synth.zeit() / l.total)) : l.ab;
    try { if (ntPlay.synth) ntPlay.synth.stop(); } catch (e) {}
    ntPlay.synth = null; ntPlay.token++;
    if (ntPlay.source === 'kl') l.tunes.forEach(t => { t.qpm = kl.sc.tempo; });
    ntPlayRun(l.tunes, l.i, ntPlay.token, ab);
  }, 250);
}
