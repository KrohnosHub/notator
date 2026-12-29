// ── Klassisch 4: Werkzeugleiste, Notenfenster, Dialog «Stück» ───────
function klNoteIcon(d) {
  const open = d <= 2, fl = d === 8 ? 1 : d === 16 ? 2 : d === 32 ? 3 : 0;
  return '<svg viewBox="0 0 16 22" width="14" height="19" aria-hidden="true"><ellipse cx="7" cy="17" rx="' + (d <= 1 ? 5 : 4.2) + '" ry="3" transform="rotate(-18 7 17)" ' + (open ? 'fill="none" stroke="currentColor" stroke-width="1.7"' : 'fill="currentColor"') + '/>' +
    (d === 0 ? '<path d="M.8 12v10M13.2 12v10" stroke="currentColor" stroke-width="1.3"/>' : '') + (d > 1 ? '<path d="M10.8 16V2" stroke="currentColor" stroke-width="1.3"/>' : '') +
    Array.from({ length: fl }, (_, i) => '<path d="M10.8 ' + (2 + i * 4) + 'c1 3 4.5 3.5 3.6 8c0-3-2-4-3.6-4.5z" fill="currentColor"/>').join('') + '</svg>';
}
const KL_VALUES = [[0, 'Doppelganze (Rezitationston)', '0'], [1, 'Ganze', '1'], [2, 'Halbe', '2'], [4, 'Viertel', '4'], [8, 'Achtel', '8'], [16, 'Sechzehntel', '6']];
const klArc = '<svg viewBox="0 0 18 10" width="17" height="10" aria-hidden="true"><path d="M1 2C5 9.5 13 9.5 17 2C13 7.6 5 7.6 1 2z" fill="currentColor"/>';
const KL_ICONS = { tie: klArc + '</svg>', sl: '<svg viewBox="0 0 18 14" width="17" height="13" aria-hidden="true"><path d="M1 6C5 -1.5 13 -1.5 17 6C13 .4 5 .4 1 6z" fill="currentColor"/><circle cx="3.5" cy="11" r="2.2" fill="currentColor"/><circle cx="14.5" cy="9" r="2.2" fill="currentColor"/></svg>',
  fm: '<svg viewBox="0 0 18 11" width="17" height="11" aria-hidden="true"><path d="M1 10C1-2 17-2 17 10C15 2.5 3 2.5 1 10z" fill="currentColor"/><circle cx="9" cy="8.5" r="1.7" fill="currentColor"/></svg>',
  rest: '<svg viewBox="0 0 12 22" width="10" height="19" aria-hidden="true"><path d="M3 1l6 7c-3 3-2.500 5 1 9c-4-1.500-6 0-3 4C1 18 2 14 6 14.500L2 9C5 7 5 4 3 1z" fill="currentColor"/></svg>' };
function klBtn(html, title, fn, cls) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'b' + (cls ? ' ' + cls : ''); b.title = title; if (/^<svg/.test(html)) { b.innerHTML = html; b.setAttribute('aria-label', title); } else b.textContent = html;
  b.onclick = ev => { fn(ev); if (b.blur && !klMob()) b.blur(); }; return b;
}
function klToolbarBuild() {
  const T = document.getElementById('kl-toolbar'); if (!T || T._built) return; T._built = true;
  const grp = (l, row) => { const g = document.createElement('span'); g.className = 'kl-g'; g.setAttribute('data-l', l); row.appendChild(g); return g; };
  const r1 = document.createElement('div'), r2 = document.createElement('div'); r1.className = r2.className = 'kl-row'; T.appendChild(r1); T.appendChild(r2);
  let g = grp('', r1);
  g.append(klBtn('↩', 'Rückgängig (Strg+Z)', klUndo), klBtn('↪', 'Wiederholen (Strg+Y)', klRedo));
  g = grp('Stimme', r1); g.id = 'kl-voices';
  g = grp('Notenwert', r1); g.id = 'kl-values';
  KL_VALUES.forEach(([d, n, k]) => { const b = klBtn(klNoteIcon(d), n + ' (Taste ' + k + ')', () => klValue(d), 'kl-ic'); b.dataset.d = d; g.appendChild(b); });
  const dt = klBtn('•', 'Punkt: Notenwert um die Hälfte länger (Taste .)', klDot, 'kl-ic'); dt.id = 'kl-dot';
  const tu = klBtn('3', 'Triole: drei Noten in der Zeit von zweien (Taste T)', klTriplet, 'kl-ic'); tu.id = 'kl-tu'; tu.style.fontStyle = 'italic';
  const rs = klBtn(KL_ICONS.rest, 'Pause in diesem Notenwert setzen bzw. gewählte Note in eine Pause ändern (Taste P)', klRestKey, 'kl-ic'); g.append(dt, tu, rs);
  g = grp('Ton', r1);
  g.append(klBtn('▲', 'Einen Ton höher (↑) – gewählte oder zuletzt gesetzte Note', () => klMove(1), 'kl-ic'), klBtn('▼', 'Einen Ton tiefer (↓)', () => klMove(-1), 'kl-ic'));
  [[-1, '♭', 'b (Taste -)'], [0, '♮', 'Auflösung (Taste N)'], [1, '♯', 'Kreuz (Taste +)']].forEach(([a, s, n]) => { const b = klBtn(s, n + ' – für die nächste bzw. die gewählte Note', () => klAcc(a), 'kl-ic kl-acc'); b.dataset.a = a; g.appendChild(b); });
  g = grp('Bogen', r2);
  g.append(klBtn(KL_ICONS.tie, 'Haltebogen zur nächsten gleichen Note (Taste L)', () => klFlag('tie', 'Haltebogen'), 'kl-ic'), klBtn(KL_ICONS.sl, 'Bindebogen zur nächsten Note – eine Silbe auf mehreren Noten (Taste S)', () => klFlag('sl', 'Bindebogen'), 'kl-ic'),
    klBtn(KL_ICONS.fm, 'Fermate', () => klFlag('fm', 'Fermate'), 'kl-ic'), klBtn('’ ▾', 'Pause nach dieser Note: Atemzeichen, kleine oder grosse Divisio, keine Pause', ev => klAtemMenu(ev.currentTarget)));
  g = grp('Silbe', r2);
  const sy = document.createElement('input'); sy.type = 'text'; sy.id = 'kl-syl'; sy.placeholder = 'nächste'; sy.title = 'Silbe für die nächste Note – Bindestrich am Ende, wenn das Wort weitergeht («Tan-»)'; sy.autocomplete = 'off'; sy.setAttribute('autocapitalize', 'off');
  sy.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); if (ev.key === 'Escape') sy.value = ''; sy.blur(); } });
  g.append(sy, klBtn('Text …', 'Text eingeben oder ändern: Strophen, eigener Text je Stimme, Lage (Mitte, über oder unter den Noten); auch bevor die Noten stehen', () => klTextDialog()));
  g = grp('Takt', r2);
  g.append(klBtn('|', 'Taktstrich (ohne Taktart: Takt hier abschliessen)', () => klBar('|'), 'kl-ic'), klBtn('||', 'Doppelstrich nach diesem Takt', () => klBar('||'), 'kl-ic'), klBtn('Takt ▾', 'Schlussstrich, Wiederholung, Zeilenumbruch, Takt einfügen/löschen, neu einteilen', ev => klMeasureMenu(ev.currentTarget)));
  g = grp('Stück', r2);
  g.append(klBtn('Stück …', 'Titel, Besetzung, Tonart, Taktart, Tempo, Abschnitte', () => klPieceDialog()), klBtn('+ Abschnitt', 'Neuen Abschnitt nach diesem beginnen (eigene Tonart und Taktart, z. B. «Cantores»)', klPartAdd));
  const rg = klBtn('▭ Bereich', 'Bereich in allen Stimmen markieren: erste und letzte Note antippen – dann kopieren, verschieben, duplizieren oder löschen', klBlkStart); rg.id = 'kl-range';
  const pb = klBtn('📋 Einfügen', 'Kopierte Noten oder kopierten Bereich einfügen (Strg+V)', klPaste); pb.id = 'kl-paste'; g.append(rg, pb);
}
// Zeile «Titel · Untertitel · Links · Rechts» wie im Orgel-Reiter (Build 523, Wunsch Matthias); auf dem Handy stehen die Felder unter «Stück …»
const KL_KOPF = [['title', 'Titel', 220, ''], ['sub', 'Untertitel', 240, 'Auch mehrere Zeilen'], ['le', 'Links', 130, 'Kopfzeile links, z. B. Textdichter'], ['comp', 'Rechts', 180, 'Kopfzeile rechts, z. B. Komponist oder Quelle']];
function klKopfBuild() {
  const T = document.getElementById('kl-toolbar'); if (!T || document.getElementById('kl-headrow')) return; const H = document.createElement('div'); H.id = 'kl-headrow'; T.after(H); let t = null;
  KL_KOPF.forEach(([k, n, w, h]) => {
    const l = document.createElement('label'), f = document.createElement(k === 'sub' ? 'textarea' : 'input'); if (k === 'sub') f.rows = 1; else f.type = 'text'; f.id = 'kl-h-' + k; f.style.width = w + 'px'; f.autocomplete = 'off'; if (h) l.title = h; let neu = true;
    f.onfocus = () => { neu = true; if (kl.sel) klDeselect(); }; f.oninput = () => { const v = k === 'sub' ? klTxt(f.value, 600, true) : klTxt(f.value, 300); if (v === kl.sc[k]) return; if (neu) { klPush(); neu = false; } kl.sc[k] = v; clearTimeout(t); t = setTimeout(klChanged, 300); };
    l.append(n, f); H.appendChild(l);
  });
}
function klKopf() { klKopfBuild(); KL_KOPF.forEach(([k]) => { const f = document.getElementById('kl-h-' + k); if (f && document.activeElement !== f) { const v = kl.sc[k] || ''; if (f.value !== v) f.value = v; if (k === 'sub') f.rows = Math.min(3, v.split('\n').length); } }); }
// Klick auf Titel oder Untertitel im Notenbild: Feld dazu öffnen. true = erledigt
function klKopfClick(ev) {
  const g = kl.geo.find(x => x.pi === 0 && x.svg === (ev.target.closest && ev.target.closest('svg'))), M = g && g.svg.querySelector('g.abcjs-meta-top'); if (!M) return false;
  const hit = Array.from(M.querySelectorAll('text')).find(n => { const b = n.getBoundingClientRect(); return ev.clientX > b.left - 6 && ev.clientX < b.right + 6 && ev.clientY > b.top - 3 && ev.clientY < b.bottom + 3; }); if (!hit) return false;
  const c = hit.getAttribute('class') || '', k = /composer/.test(c) ? 'comp' : /rhythm/.test(c) ? 'le' : /subtitle/.test(c) ? 'sub' : 'title', f = document.getElementById('kl-h-' + k); klDeselect();
  if (f && f.offsetParent) { f.focus(); if (f.select) f.select(); } else klPieceDialog(); return true;
}
function klToolbar() {
  klToolbarBuild(); klKopf(); const T = document.getElementById('kl-toolbar'); if (!T) return;
  const V = document.getElementById('kl-voices'), sig = kl.sc.voices.map(v => v.k).join('|');
  if (V._sig !== sig) { V._sig = sig; V.textContent = ''; kl.sc.voices.forEach((v, i) => { const b = klBtn(v.k, v.n + (kl.sc.voices.length > 1 ? ' – Noten dieser Stimme setzen (Tab = nächste Stimme)' : ''), () => klSetVoice(i), 'kl-ic kl-vo'); b.style.setProperty('--klc', KL_COL[i]); V.appendChild(b); }); V.style.display = kl.sc.voices.length > 1 ? '' : 'none'; }
  Array.from(V.children).forEach((b, i) => b.classList.toggle('sel', i === kl.v));
  T.querySelectorAll('#kl-values [data-d]').forEach(b => b.classList.toggle('on2', +b.dataset.d === kl.d));
  document.getElementById('kl-dot').classList.toggle('on2', !!kl.dt); document.getElementById('kl-tu').classList.toggle('on2', !!kl.tu);
  T.querySelectorAll('.kl-acc').forEach(b => b.classList.toggle('on2', kl.acc != null && +b.dataset.a === kl.acc));
  document.getElementById('kl-paste').style.display = kl.clip ? '' : 'none';
  const p = klPart(), q = p.tq && p.tq[kl.v], nx = q && q.map(l => l && l[0]).find(Boolean); document.getElementById('kl-syl').placeholder = nx ? '«' + nx + '»' : 'nächste';
}
// kleines Menü unter einem Knopf
function klMenu(btn, id, items) {
  const old = document.getElementById(id); if (old) { old.remove(); return; }
  const d = document.createElement('div'); d.id = id; d.className = 'kl-menu';
  items.forEach(it => { if (!it) { const h = document.createElement('div'); h.className = 'kl-sep'; d.appendChild(h); return; } const b = klBtn(it[0], it[1] || '', () => { d.remove(); it[2](); }); d.appendChild(b); });
  document.body.appendChild(d); const r = btn.getBoundingClientRect();
  d.style.top = Math.max(4, Math.min(r.bottom + 4, window.innerHeight - d.offsetHeight - 6)) + 'px'; d.style.left = Math.max(6, Math.min(r.left, window.innerWidth - d.offsetWidth - 6)) + 'px';
  const close = e => { if (!d.contains(e.target) && !btn.contains(e.target)) { d.remove(); document.removeEventListener('pointerdown', close, true); } };
  setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
}
// at = { p, m }: Strich nach diesem Takt angeklickt; sonst gilt die gewählte Note bzw. die Einfügemarke
function klMeasureMenu(btn, at) {
  kl._bm = at || null; const { p, m } = klCurM(); kl._bm = null; const ms = p.ms[m], pi = kl.sc.parts.indexOf(p), z = pi + 1 < kl.sc.parts.length && m === p.ms.length - 1, L = [];
  if (z) { L.push(['⇥ Mit Abschnitt ' + (pi + 2) + ' verbinden', 'Kein neuer Zeilenanfang mehr; gleiche Tonart und Taktart nötig', () => klPartJoin(pi)]); if (kl.sc.parts.length > 2) L.push(['⇥ Alle Abschnitte verbinden', 'Das Stück läuft durch, z. B. nach dem Einlesen mehrerer Seiten', () => klPartJoin(0, true)]); L.push(null); }
  else if (!p.mt && p.ms[m + 1]) L.push(['✕ Strich nach Takt ' + (m + 1) + ' entfernen', 'Der Takt läuft in den nächsten hinein', klBarRemove], null);
  klMenu(btn, 'kl-m-menu', L.concat([
    ['|]  Schlussstrich nach Takt ' + (m + 1), '', () => klBar('|]')], [(ms.rs ? '✓ ' : '') + '|:  Wiederholung beginnt hier', '', klRepeatStart], [':|  Wiederholung bis hier', '', () => klBar(':|')],
    ['Unsichtbarer Strich', 'Kein sichtbarer Strich, aber mögliche Umbruchstelle', () => klBar('inv')], ['Strich wieder normal', '', () => klBar('|')], null,
    [(ms.br ? '✓ ' : '') + '⏎ Zeilenumbruch nach Takt ' + (m + 1), '', klLineBreak], null,
    ['Takt davor einfügen', '', () => klMeasureIns(false)], ['Takt danach einfügen', '', () => klMeasureIns(true)], ['Takt ' + (m + 1) + ' löschen (alle Stimmen)', '', klMeasureDel], null,
    ['Takte ab hier neu einteilen', 'Verteilt alle Noten ab diesem Takt neu nach der Taktart; Noten über dem Strich werden geteilt und gebunden', klRebarCmd],
  ]).map(x => x && [x[0], x[1], () => { kl._bm = at || null; try { x[2](); } finally { kl._bm = null; } }]));
}

// ── Notenfenster ──
function klPopClose() { const p = document.getElementById('kl-pop'); if (p) p.remove(); const s = document.getElementById('kl-pop-sp'); if (s) s.remove(); }
function klPopRefresh() { if (document.getElementById('kl-pop') && kl.sel) klPopOpen(true); }
function klPopOpen(keep) {
  const f = keep && document.activeElement && document.activeElement.closest && document.activeElement.closest('#kl-pop') ? document.activeElement : null, fk = f && f.dataset.k, fs = f && f.selectionStart;
  const oldPos = keep && document.getElementById('kl-pop') ? { l: document.getElementById('kl-pop').style.left, t: document.getElementById('kl-pop').style.top } : null;
  klPopClose(); const s = kl.sel; if (!s || kl.mode !== 'edit') return;
  const list = klSelList(); if (!list.length) { kl.sel = null; return; }
  const many = list.length > 1, e = list[0].e, mob = klMob(), nV = klVersesOf(kl.sc, s.v);
  const pop = document.createElement('div'); pop.id = 'kl-pop'; pop.className = 'greg-pop kl-pop' + (mob ? ' greg-pop-m' : '');
  const row = lab => { const r = document.createElement('div'); r.className = 'greg-pop-row'; if (lab) { const l = document.createElement('span'); l.className = 'greg-pop-lbl'; l.textContent = lab; r.appendChild(l); } pop.appendChild(r); return r; };
  const hd = document.createElement('div'); hd.className = 'greg-pop-hd';
  hd.textContent = many ? klVName(s.v) + ' · ' + list.length + ' Einträge gewählt' : klVName(s.v) + ' · Takt ' + (s.m + 1) + ' · ' + (e.r ? 'Pause' : e.p.map(klPitchName).join(' ')); pop.appendChild(hd);
  if (list.some(x => x.e.q)) { const u = row(''); const t = document.createElement('span'); t.textContent = 'Unsicher gelesen'; t.style.color = '#ffb35c'; u.append(t, klBtn('✓ stimmt', 'Markierung entfernen und zur nächsten Stelle', () => { klEdit(() => {}); klStatus(); const l = document.getElementById('kl-check')._list || []; if (l.length) klCheckNext(); else klDeselect(); })); }
  let r;
  if (kl.sc.voices.length > 1 && !many) {
    r = row('Stimme'); const ms = kl.sc.parts[s.p].ms[s.m], t = klAb(ms.v[s.v], s.i);
    kl.sc.voices.forEach((v, i) => { const da = i === s.v || !klFreeAt(kl.sc.parts[s.p], i, s.m, t, klLen(e)), b = klBtn(v.k, i === s.v ? v.n + ' (gewählt)' : da ? v.n + ': Note an dieser Stelle wählen' : v.n + ': hier noch keine Note – antippen und dann setzen', () => klVoiceAt(i), 'kl-ic kl-vo' + (i === s.v ? ' sel' : da ? '' : ' leer')); b.style.setProperty('--klc', KL_COL[i]); r.appendChild(b); });
  }
  r = row('Wert');
  KL_VALUES.forEach(([d, n]) => { const b = klBtn(klNoteIcon(d), n, () => klValue(d), 'kl-ic' + (!many && e.d === d ? ' on2' : '')); r.appendChild(b); });
  r.append(klBtn('•', 'Punkt', klDot, 'kl-ic' + (!many && e.dt ? ' on2' : '')), klBtn('3', 'Triole', klTriplet, 'kl-ic' + (!many && e.tu ? ' on2' : '')));
  if (!e.r || many) r.appendChild(klBtn(KL_ICONS.rest, 'In eine Pause ändern', klRestKey, 'kl-ic'));
  r = row('Ton');
  r.append(klBtn('▲', 'Einen Ton höher (↑)', () => klMove(1), 'kl-ic'), klBtn('▼', 'Einen Ton tiefer (↓)', () => klMove(-1), 'kl-ic'));
  [[-1, '♭'], [0, '♮'], [1, '♯']].forEach(([a, t]) => r.appendChild(klBtn(t, { '-1': 'b', 0: 'Auflösung', 1: 'Kreuz' }[a], () => klAcc(a), 'kl-ic' + (!many && e.p && e.p.some(x => x.a === a) && a ? ' on2' : ''))));
  if (many) r.append(klBtn('8va ▲', 'Eine Oktave höher', () => klMove(7)), klBtn('8va ▼', 'Eine Oktave tiefer', () => klMove(-7)));
  else {
    const i = document.createElement('input'); i.type = 'text'; i.dataset.k = 'ton'; i.style.width = '92px'; i.title = "Tonname(n), z. B. g' oder fis' – mehrere durch Leerzeichen = Akkord. c' = eingestrichen, c = klein, C = gross"; i.value = e.p ? e.p.map(klPitchName).join(' ') : ''; i.placeholder = "g'"; i.setAttribute('autocapitalize', 'off'); i.autocomplete = 'off';
    i.onchange = () => { const t = klParsePitches(i.value); if (!t) { klGst("Ton nicht erkannt – Beispiele: g' fis' b es'' C"); i.value = e.p ? e.p.map(klPitchName).join(' ') : ''; return; } klEdit(x => { delete x.e.r; delete x.e.hid; x.e.p = t; }); };
    r.appendChild(i);
  }
  r = row('Zeichen');
  const fl = (k, h, n) => r.appendChild(klBtn(h, n, () => klFlag(k, n), 'kl-ic' + (list.every(x => x.e[k]) ? ' on2' : '')));
  if (!e.r || many) { fl('tie', KL_ICONS.tie, 'Haltebogen'); fl('sl', KL_ICONS.sl, 'Bindebogen'); } fl('fm', KL_ICONS.fm, 'Fermate'); r.appendChild(klBtn((KL_ATEM[e.br] || KL_ATEM[1])[0] + ' ▾', 'Pause nach dieser Note: Atemzeichen, kleine oder grosse Divisio, keine Pause', ev => klAtemMenu(ev.currentTarget), e.br && !many ? 'on2' : ''));
  if (!many && !e.r && klNominal(e) < KL_Q) fl('nb', 'Balken', 'Balken vor dieser Note getrennt');
  if (!many) {
    const an = document.createElement('input'); an.type = 'text'; an.dataset.k = 'an'; an.value = e.an || ''; an.placeholder = 'Hinweis'; an.title = 'Kleiner Text über oder unter der Note (Vortragszeichen, «rit.», «Cantores»)'; an.style.width = mob ? '100px' : '130px';
    an.onchange = () => klEdit(x => { const t = an.value.trim(); if (t) x.e.an = t; else { delete x.e.an; delete x.e.anu; } }); r.appendChild(an);
    if (e.an) r.appendChild(klBtn(e.anu ? '↓' : '↑', 'Dieser Text steht ' + (e.anu ? 'unter' : 'über') + ' der Note – antippen zum Wechseln', () => klEdit(x => { if (x.e.anu) delete x.e.anu; else x.e.anu = 1; }), 'kl-ic'));
    const ak = document.createElement('input'); ak.type = 'text'; ak.dataset.k = 'ak'; ak.value = e.ak || ''; ak.placeholder = 'Akkord'; ak.title = 'Akkord über dem System, deutsche Namen: F, Dm, B, H7, C/G'; ak.style.width = '62px'; ak.setAttribute('autocapitalize', 'off'); ak.autocomplete = 'off';
    ak.onchange = () => { const t = ak.value.trim(), c = klChordTxt(t); if (t && !c) { klGst('Akkord nicht erkannt – Beispiele: F Dm B H7 C/G'); ak.value = e.ak || ''; return; } klEdit(x => { if (c) x.e.ak = c; else delete x.e.ak; }); }; r.appendChild(ak);
    const dy = klSelectEl([['', 'laut/leise']].concat(KL_DYN.map(d => [d, d])), e.dy || ''); dy.dataset.k = 'dy'; dy.title = 'Lautstärke ab dieser Note (nur im Notenbild, nicht in der Wiedergabe)'; dy.onchange = () => klEdit(x => { if (dy.value) x.e.dy = dy.value; else delete x.e.dy; }); r.appendChild(dy);
  }
  if (!many && !e.r) {
    r = row('Silbe');
    for (let k = 0; k < nV; k++) {
      const i = document.createElement('input'); i.type = 'text'; i.className = 'greg-pop-syl kl-ly'; i.dataset.k = 'ly' + k; i.value = klSylShow((e.ly && e.ly[k]) || ''); i.placeholder = nV > 1 ? (k + 1) + '. Str.' : ''; i.autocomplete = 'off'; i.setAttribute('autocapitalize', 'off');
      i.title = 'Leertaste oder «-» springt zur nächsten Note («-» = Wort geht weiter). Mehrere Wörter auf einer Note: in eckige Klammern setzen, z. B. [aus der Jungfrau]'; const open = () => i.value.lastIndexOf('[') > i.value.lastIndexOf(']');
      const put = () => { const t = klSylRead(i.value); if (t === ((e.ly && e.ly[k]) || '')) return; klEdit(x => { const ly = Array.from({ length: Math.max(nV, (x.e.ly || []).length) }, (_, j) => (x.e.ly && x.e.ly[j]) || ''); ly[k] = t; while (ly.length && !ly[ly.length - 1]) ly.pop(); if (ly.length) x.e.ly = ly; else delete x.e.ly; }); };
      i.onchange = put;
      const next = add => { i.onchange = null; i.value = i.value.trim() + add; put(); klSylNext(k); };
      i.addEventListener('keydown', ev => { if (open()) return; if (ev.key === ' ' || (ev.key === '-' && i.selectionStart === i.value.length)) { ev.preventDefault(); if (i.value.trim() || ev.key === ' ') next(ev.key === '-' ? '-' : ''); } });
      // Handy-Tastaturen melden Leertaste/Bindestrich teils nur als Eingabe
      i.addEventListener('input', () => { if (!open() && /[ -]$/.test(i.value) && i.value.trim() && mob) { const hy = /-\s*$/.test(i.value); i.value = i.value.replace(/[ -]+$/, ''); next(hy ? '-' : ''); } });
      r.appendChild(i);
    }
    if (nV > 1) r.appendChild(klBtn('}', e.ga ? 'Gemeinsamer Text ab hier: antippen zum Entfernen' : 'Ab hier singen alle Strophen denselben Text: eine Zeile, davor eine geschweifte Klammer', () => { const an = !e.ga; klEdit(x => klGemSet(kl.sc.parts[s.p], s.v, x.e, an)); }, 'kl-ic kl-ga' + (e.ga ? ' on2' : '')));
    r.appendChild(klBtn('Lage ▾', 'Wo der Text dieser Stimme steht: ' + klAtNames(kl.sc)[klTextAt(kl.sc, s.v, 0)], ev => klTextAtMenu(ev.currentTarget, s.v)));
  }
  r = row(''); r.classList.add('greg-pop-ins');
  if (!many) r.append(klBtn('⇤ davor', 'Neue Noten vor dieser Note einfügen', () => klSetCursor(s.p, s.m, s.i)), klBtn('danach ⇥', 'Neue Noten nach dieser Note einfügen', () => klSetCursor(s.p, s.m, s.i + 1)));
  r.append(klBtn('Kopieren', 'Kopieren (Strg+C) – einfügen auch in einer anderen Stimme', klCopy)); if (many) r.append(klBtn('▭ alle Stimmen', 'Diesen Bereich in allen Stimmen markieren – kopieren, verschieben, duplizieren, löschen', klBlkFromSel)); if (kl.clip) r.append(klBtn('Einfügen', 'Kopierte Noten nach dieser Stelle einfügen (Strg+V)', klPaste));
  if (!many) { const nb = klNoteBrk(); r.append(klBtn('Takt ▾', 'Striche, Umbruch, Takte', ev => klMeasureMenu(ev.currentTarget)), klBtn('⏎', nb && nb.on ? 'Festen Umbruch vor dieser Note entfernen' : 'Neue Zeile ab dieser Note', klNoteBrkToggle, 'kl-ic kl-nbrk' + (nb && nb.on ? ' sel' : ''))); }
  if (mob && !many) r.append(klBtn('bis …', 'Bereich wählen: danach die letzte Note antippen', () => { kl._range = true; klGst('Letzte Note antippen (gleiche Stimme).'); }));
  const bar = document.createElement('div'); bar.className = 'greg-pop-row greg-pop-btns';
  const sp = document.createElement('span'); sp.style.flex = '1';
  bar.append(klBtn('◀', 'Vorige Note (←)', () => klSelStep(-1)), klBtn('▶', 'Nächste Note (→)', () => klSelStep(1)), klBtn(mob ? '🗑' : '🗑 Löschen', 'Löschen (Entf)', klDelete), sp, klBtn('✓ Fertig', 'Fenster schliessen (Esc) – Änderungen gelten sofort', klDeselect, 'greg-pop-ok'));
  pop.appendChild(bar);
  pop.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); klDeselect(); }
    else if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); ev.target.blur(); if (/^ly/.test(ev.target.dataset.k || '')) klDeselect(); }
    else if (ev.key === 'Tab' && /^ly/.test(ev.target.dataset.k || '')) { ev.preventDefault(); const k = +ev.target.dataset.k.slice(2); ev.target.blur(); klSylNext(k, ev.shiftKey ? -1 : 1); }
  });
  document.body.appendChild(pop);
  klPopPlace(oldPos);
  if (fk) { const n = pop.querySelector('[data-k="' + fk + '"]'); if (n) { n.focus(); try { n.setSelectionRange(fs, fs); } catch (e) {} } }
}
// weiter zur nächsten Note, die eine Silbe bekommt
function klSylNext(k, dir) {
  const s = kl.sel; if (!s) return; const l = klSung(kl.sc.parts[s.p], s.v), at = l.findIndex(x => x.m === s.m && x.i === s.i);
  let j = at + (dir || 1); while (l[j] && l[j].cont) j += dir || 1;
  if (!l[j]) { klGst('Keine weitere Note.'); klDeselect(); return; }
  klSelect(s.p, s.v, l[j].m, l[j].i); klScrollTo(s.p, s.v, l[j].m, l[j].i);
  const f = document.querySelector('#kl-pop [data-k="ly' + k + '"]'); if (f) { f.focus(); f.select(); }
}
function klPopPlace(old) {
  const pop = document.getElementById('kl-pop'), s = kl.sel; if (!pop || !s) return;
  if (klMob()) {
    const top = document.getElementById('hdr').getBoundingClientRect().bottom; pop.style.left = '4px'; pop.style.right = '4px'; pop.style.maxWidth = 'none'; pop.style.top = top + 'px'; pop.style.maxHeight = '52vh'; pop.style.overflowY = 'auto';
    const host = document.getElementById('kl-score'); if (host && !document.getElementById('kl-pop-sp')) { const sp = document.createElement('div'); sp.id = 'kl-pop-sp'; sp.style.height = '50vh'; host.appendChild(sp); }
    klScrollTo(s.p, s.v, s.m, s.i); return;
  }
  if (old && old.t) { pop.style.left = old.l; pop.style.top = old.t; return; }
  const q = klEvGeo(s.p, s.v, s.m2 != null ? s.m2 : s.m, s.m2 != null ? s.i2 : s.i); if (!q || !q.e.els[0]) { pop.style.left = '20px'; pop.style.top = '140px'; return; }
  const M = q.g.svg.getScreenCTM(), a = new DOMPoint(q.e.x, q.L.staffs[0].top - 14).matrixTransform(M), b = new DOMPoint(q.e.x, Math.max(q.L.staffs[q.L.staffs.length - 1].bot + 34, ...(q.g.texts || []).filter(t => t.L === q.L).map(t => t.y + 6))).matrixTransform(M);
  const w = pop.offsetWidth, h = pop.offsetHeight; let y = b.y + 4; if (y + h > window.innerHeight - 8) y = a.y - h - 4; if (y < 8) y = Math.max(8, window.innerHeight - h - 8);
  pop.style.left = Math.max(8, Math.min(a.x - 40, window.innerWidth - w - 8)) + 'px'; pop.style.top = y + 'px';
}

// ── Dialog «Stück»: Titel, Besetzung, Tonart, Taktart, Abschnitte ──
const klField = (lab, el, wide) => { const l = document.createElement('label'); l.className = 'kl-f' + (wide ? ' wide' : ''); const s = document.createElement('span'); s.textContent = lab; l.append(s, el); return l; };
const klInput = (v, type) => { const i = document.createElement('input'); i.type = type || 'text'; i.value = v == null ? '' : v; return i; };
const klSelectEl = (opts, v) => { const s = document.createElement('select'); opts.forEach(([a, t]) => { const o = document.createElement('option'); o.value = a; o.textContent = t; if (String(a) === String(v)) o.selected = true; s.appendChild(o); }); return s; };
const KL_METERS = [['', 'ohne Taktart (frei)'], ['2/4', '2/4'], ['3/4', '3/4'], ['4/4', '4/4'], ['5/4', '5/4'], ['6/4', '6/4'], ['2/2', '2/2'], ['3/2', '3/2'], ['4/2', '4/2'], ['3/8', '3/8'], ['6/8', '6/8'], ['9/8', '9/8'], ['12/8', '12/8']];
function klPieceDialog(onlyPart, isNew) {
  showModal(isNew ? '✚ Neues Stück in moderner Notation' : '⚙ Stück einrichten', '', []);
  const body = document.getElementById('modal-body'), bEl = document.getElementById('modal-btns'), sc = kl.sc, p = klPart(), multi = sc.parts.length > 1; body.textContent = ''; bEl.style.flexDirection = ''; bEl.style.alignItems = '';
  const box = document.createElement('div'); box.className = 'kl-dlg'; body.appendChild(box);
  const F = {};
  if (!onlyPart) {
    F.title = klInput(sc.title); F.sub = document.createElement('textarea'); F.sub.rows = 2; F.sub.value = sc.sub; F.le = klInput(sc.le); F.comp = klInput(sc.comp); F.hl = klInput('', 'checkbox'); F.hl.checked = !!sc.hl;
    F.set = klSelectEl(Object.keys(KL_SETS).map(k => [k, KL_SETS[k].n]), sc.set);
    if (!isNew && JSON.stringify(sc.voices) !== JSON.stringify(KL_SETS[sc.set].v.map(klVoice))) { const o = document.createElement('option'); o.value = ''; o.textContent = 'wie eingelesen (' + sc.voices.map(v => v.k).join(' ') + ')'; o.selected = true; F.set.insertBefore(o, F.set.firstChild); }
    F.tempo = klInput(sc.tempo, 'number'); F.tempo.min = 20; F.tempo.max = 240;
    F.size = klSelectEl([[900, 'klein'], [740, 'normal'], [620, 'gross'], [540, 'sehr gross']].concat([900, 740, 620, 540].indexOf(sc.size) < 0 ? [[sc.size, 'eigene']] : []), sc.size);
    box.append(klField('Titel', F.title, 1), klField('Untertitel (auch mehrere Zeilen)', F.sub, 1), klField('Links (z. B. Textdichter)', F.le), klField('Rechts (z. B. Komponist, Quelle)', F.comp), klField('Besetzung', F.set, 1), klField('Tempo (Viertel pro Minute)', F.tempo), klField('Notengrösse', F.size));
    box.appendChild(klField('Strich nach der letzten Silbe, wenn sie auf mehreren Noten gesungen wird («Freud ___»)', F.hl, 1));
  }
  const h = document.createElement('div'); h.className = 'kl-h'; h.textContent = multi || onlyPart ? 'Abschnitt ' + (kl.p + 1) + ' von ' + sc.parts.length : 'Noten'; box.appendChild(h);
  if (multi) {
    F.which = klSelectEl(sc.parts.map((q, i) => [i, 'Abschnitt ' + (i + 1) + (q.t ? ' – ' + q.t : '')]), kl.p); box.appendChild(klField('Abschnitt wählen', F.which, 1));
    F.which.onchange = () => { apply(); kl.p = +F.which.value; kl.cur = null; klPieceDialog(onlyPart); };
  }
  F.t = klInput(p.t); F.t.placeholder = multi || onlyPart ? 'z. B. Cantores' : '';
  F.key = klSelectEl(KL_KEYS.map((n, i) => [i - 7, n + (i === 7 ? '' : ' (' + Math.abs(i - 7) + (i < 7 ? '♭' : '♯') + ')')]), p.key);
  const cur = p.mt ? p.mt.join('/') : ''; F.mt = klSelectEl(KL_METERS.some(x => x[0] === cur) ? KL_METERS : KL_METERS.concat([[cur, cur]]), cur);
  F.pu = klSelectEl([[0, 'kein Auftakt'], [24, '1 Achtel'], [48, '1 Viertel'], [72, '3 Achtel'], [96, '2 Viertel'], [144, '3 Viertel']].concat([0, 24, 48, 72, 96, 144].indexOf(p.pu) < 0 ? [[p.pu, klFrac(p.pu)]] : []), p.pu);
  if (multi || onlyPart) box.appendChild(klField('Überschrift des Abschnitts', F.t, 1));
  box.append(klField('Tonart', F.key), klField('Taktart', F.mt), klField('Auftakt', F.pu));
  if (multi) { F.pb = klInput('', 'checkbox'); F.pb.checked = !!p.pb; box.appendChild(klField('Neue Seite im PDF', F.pb)); }
  if (klHasNotes(sc) && !isNew) {
    F.how = klSelectEl([['pitch', 'Töne bleiben gleich (nur Vorzeichen ändern sich)'], ['trans', 'transponieren – Melodie wandert in die neue Tonart'], ['line', 'Noten bleiben auf ihren Linien (Vorzeichnung nachtragen)']], 'trans');
    const f = klField('Beim Wechsel der Tonart', F.how, 1); f.style.display = 'none'; box.appendChild(f); F.key.onchange = () => { f.style.display = +F.key.value === p.key ? 'none' : ''; };
    if (multi) { F.all = klInput('', 'checkbox'); const g = klField('auch in allen anderen Abschnitten transponieren', F.all, 1); g.style.display = 'none'; box.appendChild(g); const o = () => { g.style.display = +F.key.value !== p.key && F.how.value === 'trans' ? '' : 'none'; }; F.key.addEventListener('change', o); F.how.onchange = o; }
  }
  if (!onlyPart) { F.more = document.createElement('textarea'); F.more.rows = 3; F.more.value = sc.more; F.more.placeholder = 'erscheint als Text unter den Noten'; box.appendChild(klField('Weitere Strophen (nur Text)', F.more, 1)); }
  const apply = () => {
    const before = JSON.stringify(kl.sc); klPush();
    if (!onlyPart) {
      ['title', 'le', 'comp'].forEach(k => { sc[k] = klTxt(F[k].value, 300).trim(); }); sc.sub = klTxt(F.sub.value, 600, true).trim(); if (F.hl.checked) sc.hl = 1; else delete sc.hl; sc.tempo = klInt(F.tempo.value, 20, 240, sc.tempo); sc.size = +F.size.value; sc.more = klTxt(F.more.value, 20000, true).trim();
      if (F.set.value && (F.set.value !== sc.set || isNew || F.set.options[0].value === '')) {
        const nv = KL_SETS[F.set.value].v.length, lost = sc.voices.slice(nv).filter((_, i) => sc.parts.some(q => q.ms.some(m => m.v[nv + i] && m.v[nv + i].length)));
        if (!lost.length || confirm('Mit dieser Besetzung fallen Stimmen weg: ' + lost.map(v => v.n).join(', ') + '. Fortfahren?')) { klSetVoices(sc, F.set.value); kl.v = Math.min(kl.v, nv - 1); kl.cur = null; kl.last = null; }
      }
    }
    p.t = klTxt(F.t.value, 200).trim(); if (F.pb) { if (F.pb.checked) p.pb = 1; else delete p.pb; }
    const nk = +F.key.value;
    if (nk !== p.key) {
      const how = F.how ? F.how.value : 'pitch';
      if (how === 'trans') { const s = klKeyShift(p.key, nk); (F.all && F.all.checked ? sc.parts : [p]).forEach(q => { let k = q.key + nk - p.key; if (q !== p) { while (k > 7) k -= 12; while (k < -7) k += 12; klTranspose(q, s.dS, s.dM, k); } }); klTranspose(p, s.dS, s.dM, nk); }
      else { if (how === 'line') p.ms.forEach(m => m.v.forEach(v => v.forEach(e => (e.p || []).forEach(t => { if (t.a === klKeyAlt(p.key, t.s)) t.a = klKeyAlt(nk, t.s); })))); p.key = nk; }
    }
    const nm = F.mt.value, np = nm ? +F.pu.value : 0;
    if (nm !== cur || np !== p.pu) { p.mt = nm ? nm.split('/').map(Number) : null; p.pu = np < klMeter(p) ? np : 0; if (p.mt && p.ms.some(m => !klEmptyM(m)) && confirm('Takte nach der neuen Taktart neu einteilen? (Abbrechen = Taktstriche bleiben, wie sie sind)')) klRebar(p, 0); kl.cur = null; kl.last = null; kl.sel = null; }
    if (JSON.stringify(kl.sc) === before) kl.hist.pop();
    klPopClose(); klChanged(); klToolbar();
  };
  const b = (t, fn, css) => { const x = document.createElement('button'); x.className = 'b'; x.textContent = t; if (css) x.style.cssText = css; x.onclick = fn; bEl.appendChild(x); return x; };
  if (multi && !isNew) {
    b('↑', () => { const i = kl.p; if (!i) return; apply(); klPush(); const q = kl.sc.parts.splice(i, 1)[0]; kl.sc.parts.splice(i - 1, 0, q); kl.p--; klChanged(); klPieceDialog(onlyPart); }).title = 'Abschnitt nach vorn';
    b('↓', () => { const i = kl.p; if (i >= kl.sc.parts.length - 1) return; apply(); klPush(); const q = kl.sc.parts.splice(i, 1)[0]; kl.sc.parts.splice(i + 1, 0, q); kl.p++; klChanged(); klPieceDialog(onlyPart); }).title = 'Abschnitt nach hinten';
    if (kl.p > 0) b('⇤ Verbinden', () => { const i = kl.p - 1; apply(); klPartJoin(i); if (kl.sc.parts.length > 1) klPieceDialog(onlyPart); else closeModal(); }).title = 'Mit dem vorigen Abschnitt verbinden (kein neuer Zeilenanfang)';
    b('🗑 Abschnitt löschen', () => { if (!confirm('Abschnitt ' + (kl.p + 1) + ' mit allen Noten löschen?')) return; klPush(); kl.sc.parts.splice(kl.p, 1); kl.p = Math.max(0, kl.p - 1); kl.sel = null; kl.cur = null; kl.last = null; closeModal(); klChanged(); klToolbar(); }, 'color:#a03020;margin-right:auto');
  }
  b(isNew ? 'Beginnen' : 'Übernehmen', () => { apply(); closeModal(); if (isNew) klGst('Klick ins Notensystem setzt die erste Note.'); }, 'background:#3d6b35;color:#fff;border-color:#3d6b35');
  b('Abbrechen', () => closeModal());
  if (!klMob() && F.title) setTimeout(() => F.title.focus(), 50);
}
