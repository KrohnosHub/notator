// ── Klassisch 3b: zweite Stimme im selben System, Bereich über alle Stimmen ──
// Zeitpunkte sind Einheiten ab Taktanfang (48 = Viertel). Lücken in einer Stimme füllen unsichtbare Pausen (hid).
const klAb = (evs, i) => klSum(evs.slice(0, i));
// Ist die Stimme ab t für die Länge len noch frei (nichts oder nur unsichtbare Pausen)?
function klFreeAt(p, v, m, t, len) {
  const evs = p.ms[m] ? p.ms[m].v[v] : []; let a = 0;
  if (t % 6) return false;
  for (const e of evs) { const b = a + klLen(e); if (!(e.r && e.hid) && b > t + 0.01 && a < t + len - 0.01) return false; a = b; }
  return true;
}
// Note zur Zeit t in eine freie Stelle setzen; Ergebnis: ihre Nummer im Takt
function klSetAt(p, v, m, t, ev) {
  const l = []; let a = 0; p.ms[m].v[v].forEach(e => { if (!(e.r && e.hid)) l.push({ t: a, e }); a += klLen(e); });
  l.push({ t, e: ev }); l.sort((x, y) => x.t - y.t); const out = []; a = 0;
  l.forEach(x => { if (x.t - a > 0.01) klSplitLen(x.t - a).forEach(q => out.push(Object.assign({ r: 1, hid: 1 }, q))); out.push(x.e); a = Math.max(a, x.t) + klLen(x.e); });
  p.ms[m].v[v] = out; return out.indexOf(ev);
}
// die andere Stimme im selben System (−1 = keine)
const klMate = v => kl.sc.voices.findIndex((q, i) => i !== v && q.st === kl.sc.voices[v].st);
// Klick über/unter eine Note, deren Nachbarstimme dort noch leer ist: beide Töne stehen dann übereinander, der höhere in der oberen Stimme
function klSecond(p, v, c, tone) {
  const w = klMate(v), ms = p.ms[c.m], e = ms.v[v][c.i], t = klAb(ms.v[v], c.i), n = { d: e.d, p: [tone] }; if (e.dt) n.dt = e.dt; if (e.tu) n.tu = 1;
  const hi = klMidi(tone.s, tone.a) > klMidi(e.p[0].s, e.p[0].a);
  let nv = w; if (e.p.length === 1 && (w > v) === hi) { n.p = e.p; e.p = [tone]; delete e.q; nv = v; }
  const i = klSetAt(p, w, c.m, t, n); return { w, i, nv };
}
// Wechsel zur gleichen Stelle in einer anderen Stimme (Notenfenster): vorhandene Note wählen, sonst Einfügemarke dorthin
function klVoiceAt(w) {
  const s = kl.sel; if (!s) { klSetVoice(w); return; } if (w === s.v) return;
  const ms = kl.sc.parts[s.p].ms[s.m], t = klAb(ms.v[s.v], s.i); let a = 0;
  const i = ms.v[w].findIndex(e => { const b = a; a += klLen(e); return Math.abs(b - t) < 0.01 && !(e.r && e.hid); });
  if (i >= 0) { klSelect(s.p, w, s.m, i); return; }
  let k = 0; a = 0; while (k < ms.v[w].length && a < t - 0.01) { a += klLen(ms.v[w][k]); k++; }
  kl.p = s.p; kl.v = w; kl['v' + kl.sc.voices[w].st] = w; kl.last = null; kl.sel = null; kl.cur = { m: s.m, i: k, t }; klPopClose(); klOverlay(); klToolbar();
  klGst(klVName(w) + ': noch keine Note an dieser Stelle – ins System klicken oder den Ton tippen, sie kommt genau hierhin.');
}

// ── Bereich (alle Stimmen): kl.blk = { a: { p, m, t }, b: { p, m, t } } – a = Anfang der ersten, b = Ende der letzten Note ──
const klCmp = (x, y) => x.p - y.p || x.m - y.m || (Math.abs(x.t - y.t) < 0.01 ? 0 : x.t - y.t);
const klMLen = ms => Math.max(0, ...ms.v.map(klSum));
// Takte des Bereichs: [{ p, m, ms, ta, tb, voll }]
function klBlkMs(b) {
  const o = [];
  for (let p = b.a.p; p <= b.b.p; p++) for (let m = p === b.a.p ? b.a.m : 0, P = kl.sc.parts[p], z = p === b.b.p ? b.b.m : P.ms.length - 1; m <= z; m++) {
    const ms = P.ms[m], L = klMLen(ms), ta = p === b.a.p && m === b.a.m ? b.a.t : 0, tb = p === b.b.p && m === b.b.m ? b.b.t : L; o.push({ p, m, ms, ta, tb, voll: ta < 0.01 && tb > L - 0.01 });
  }
  return o;
}
const klInBlk = (evs, x) => { let a = 0; return evs.filter(e => { const s = a; a += klLen(e); return s > x.ta - 0.01 && s < x.tb - 0.01; }); };
// Inhalt des Bereichs als Kopie: [{ v: [Ereignisse je Stimme], bar | null, br, rs, voll }]
function klBlkCopy(b) {
  const o = klBlkMs(b).map(x => {
    const f = { v: x.ms.v.map(evs => { let a = 0, first = null; const l = evs.filter(e => { const s = a, on = s > x.ta - 0.01 && s < x.tb - 0.01; a += klLen(e); if (on && first == null) first = s; return on; }).map(e => { const c = JSON.parse(JSON.stringify(e)); delete c.xp; return c; }); return first > x.ta + 0.01 ? klSplitLen(first - x.ta).map(q => Object.assign({ r: 1, hid: 1 }, q)).concat(l) : l; }), l: x.tb - x.ta, bar: x.tb > klMLen(x.ms) - 0.01 ? x.ms.bar : null, anf: x.ta < 0.01 };
    if (f.bar && x.ms.br) f.br = x.ms.br; if (f.anf && x.ms.rs) f.rs = 1; return f;
  });
  const z = o[o.length - 1]; if (z) z.v.forEach(l => { const e = l[l.length - 1]; if (e) { delete e.tie; delete e.sl; } });   // kein Bogen ins Leere
  return o;
}
// zwei Taktteile verbinden; kürzere Stimmen werden aufgefüllt, damit die Fortsetzung zusammen einsetzt
function klJoin(a, b, la) {
  la = Math.max(la || 0, klMLen(a)); const leer = klEmptyM(b);
  return a.v.map((l, i) => { const s = klSum(l); return l.concat(!leer && la - s > 0.01 && b.v[i].length ? klSplitLen(la - s).map(q => Object.assign({ r: 1, hid: 1 }, q)) : [], b.v[i]); });
}
// Bereichsinhalt an der Stelle at = { p, m, t } einsetzen (ohne klPush)
function klBlkInsert(frag, at) {
  const P = kl.sc.parts[at.p], nv = kl.sc.voices.length, F = frag.map(f => Object.assign(JSON.parse(JSON.stringify(f)), {})), cur = P.ms[at.m], L = cur ? klMLen(cur) : 0;
  F.forEach(f => { f.v = Array.from({ length: nv }, (_, i) => f.v[i] || []); f.v.forEach(l => l.forEach(e => { e._n = 1; })); });
  const mk = f => { const m = klMeasure(nv); m.v = f.v; m.bar = f.bar || '|'; if (f.br) m.br = f.br; if (f.rs) m.rs = 1; return m; };
  const leer = P.ms.length === 1 && klEmptyM(P.ms[0]); const neu = F.map(mk), z = F[F.length - 1]; let ab;
  // Bögen, die über die Einfügestelle führten, enden davor
  kl.sc.voices.forEach((_, v) => { if (!cur) return; let e = null, s = 0; if (at.t < 0.01) { const w = at.m ? P.ms[at.m - 1].v[v] : []; e = w[w.length - 1]; } else cur.v[v].forEach(x => { if (s < at.t - 0.01) e = x; s += klLen(x); }); if (e) { delete e.tie; delete e.sl; } });
  if (leer) { P.ms = neu; ab = 0; }
  else if (!cur || at.t < 0.01 || at.t > L - 0.01) {        // zwischen zwei Takten
    ab = !cur ? P.ms.length : at.t < 0.01 ? at.m : at.m + 1; P.ms.splice(ab, 0, ...neu);
  } else {                                                  // mitten im Takt: teilen
    const l = klMeasure(nv), r = klMeasure(nv); r.bar = cur.bar; if (cur.br) r.br = cur.br; if (cur.rs) l.rs = 1;
    cur.v.forEach((evs, v) => { let s = 0; evs.forEach(e => { (s < at.t - 0.01 ? l : r).v[v].push(e); s += klLen(e); }); });
    ab = at.m; const own = F[0].anf && F[0].bar, out = [];
    if (own) out.push(l); else { neu[0].v = klJoin(l, neu[0], at.t); if (l.rs) neu[0].rs = 1; }
    out.push(...neu); const e = out[out.length - 1];
    if (!z.bar) { e.v = klJoin(e, r, (neu.length === 1 && !own ? at.t : 0) + z.l); e.bar = r.bar; if (r.br) e.br = r.br; } else out.push(r);
    P.ms.splice(at.m, 1, ...out);
  }
  // mit Taktart: geht die Einteilung nicht mehr auf, ab hier neu verteilen
  if (P.mt && P.ms.slice(ab, Math.min(P.ms.length - 1, ab + F.length + 2)).some((x, i) => { const s = klMLen(x); return s > 0 && Math.abs(s - klCap(P, ab + i)) > 0.01; })) klRebar(P, ab);
}
// Marken: _n = neu eingesetzt, _x = fällt weg. So bleibt der Bereich auffindbar, auch wenn Takte geteilt oder neu verteilt werden.
function klBlkFound() {
  let a = null, b = null; kl.sc.parts.forEach((P, p) => P.ms.forEach((ms, m) => ms.v.forEach(evs => { let t = 0; evs.forEach(e => { const l = klLen(e); if (e._n) { delete e._n; const x = { p, m, t }, y = { p, m, t: t + l }; if (!a || klCmp(x, a) < 0) a = x; if (!b || klCmp(y, b) > 0) b = y; } t += l; }); }))); return a ? { a, b } : null;
}
function klBlkMark(b) { klBlkMs(b).forEach(x => { if (x.voll) x.ms._x = 1; x.ms.v.forEach(evs => klInBlk(evs, x).forEach(e => { e._x = 1; })); }); }
function klBlkSweep() {
  kl.sc.parts.forEach(P => {
    kl.sc.voices.forEach((_, v) => { let z = null; klSeq(P, v).forEach(x => { if (x.e._x && z && !z._x) { delete z.tie; delete z.sl; } z = x.e; }); });
    P.ms = P.ms.filter(m => { const n = klEmptyM(m); m.v = m.v.map(l => l.filter(e => !e._x)); return !(m._x || (!n && klEmptyM(m))); });
  });
  if (kl.sc.parts.length > 1) { const r = kl.sc.parts.filter(P => P.ms.length); kl.sc.parts = r.length ? r : [kl.sc.parts[0]]; }
  kl.sc.parts.forEach(P => { if (!P.ms.length) P.ms = [klMeasure(kl.sc.voices.length)]; });
}
function klBlkDone(blk, msg) {
  kl.blk = blk; kl.pick = null; kl.sel = null; kl.cur = null; kl.last = null; kl.p = Math.min(blk ? blk.a.p : kl.p, kl.sc.parts.length - 1); klPopClose(); klChanged(); klToolbar(); klBlkBar(); klGst(msg);
  if (blk) setTimeout(() => { const v = kl.sc.parts[blk.a.p].ms[blk.a.m].v.findIndex(l => l.length); if (v >= 0) klScrollTo(blk.a.p, v, blk.a.m, 0); }, 60);
}
const klBlkName = b => { const m = x => 'Takt ' + (x.m + 1), mehr = kl.sc.parts.length > 1; return (mehr ? 'Abschnitt ' + (b.a.p + 1) + ', ' : '') + (b.a.p === b.b.p ? (b.a.m === b.b.m ? m(b.a) : 'Takte ' + (b.a.m + 1) + '–' + (b.b.m + 1)) : m(b.a) + ' bis Abschnitt ' + (b.b.p + 1) + ', ' + m(b.b)); };
function klBlkStart() { if (kl.pick === 'a' || kl.pick === 'b') { klBlkOff(); return; } klDeselect(); kl.cur = null; kl.blk = null; kl.pick = 'a'; klOverlay(); klBlkBar(); }
function klBlkOff() { kl.pick = null; kl.blk = null; kl._pa = null; klOverlay(); klBlkBar(); }
function klBlkDelete() { const b = kl.blk; if (!b) return; if (klBlkMs(b).length > 1 && !confirm(klBlkName(b) + ' in allen Stimmen löschen?')) return; klPush(); klBlkMark(b); klBlkSweep(); klBlkDone(null, 'Bereich gelöscht (↩ = rückgängig).'); }
function klBlkDup() { const b = kl.blk; if (!b) return; klPush(); klBlkInsert(klBlkCopy(b), b.b); klBlkDone(klBlkFound(), 'Bereich dupliziert – die Kopie ist markiert (↩ = rückgängig).'); }
function klBlkClip() { const b = kl.blk; if (!b) return; kl.clip = { blk: klBlkCopy(b), nv: kl.sc.voices.length }; kl.clip.blk.forEach(f => f.v && f.v.forEach(l => l.forEach(e => { delete e.lb; }))); klToolbar(); }
function klBlkPick(mode) { if (mode === 'paste') { if (kl.blk) klBlkClip(); if (!kl.clip || !kl.clip.blk) return; } kl.pick = mode; kl.sel = null; klPopClose(); klOverlay(); klBlkBar(); }
// Ziel gewählt: Kopie einsetzen oder verschieben
function klBlkTo(at) {
  if (kl.pick === 'paste') { klPush(); klBlkInsert(kl.clip.blk, at); klBlkDone(klBlkFound(), 'Eingefügt – die Kopie ist markiert (↩ = rückgängig). «📋 Einfügen» setzt sie an weiteren Stellen ein.'); return; }
  const b = kl.blk; if (!b) return; if (klCmp(at, b.a) >= 0 && klCmp(at, b.b) <= 0) { klGst('Das Ziel liegt im markierten Bereich.'); return; }
  klPush(); const f = klBlkCopy(b), P = kl.sc.parts[at.p], vor = P.mt ? klCheck(P).length : 0; klBlkMark(b); klBlkInsert(f, at); klBlkSweep();
  if (P.mt && klCheck(P).length > vor) klRebar(P, 0);
  klBlkDone(klBlkFound(), 'Bereich verschoben (↩ = rückgängig).');
}
const klBlkFirst = () => ({ p: 0, m: 0, t: 0 }), klBlkLast = () => { const p = kl.sc.parts.length - 1, m = Math.max(0, ...kl.sc.voices.map((_, v) => klLastM(kl.sc.parts[p], v))); return { p, m, t: klMLen(kl.sc.parts[p].ms[m]) }; };
// Klick im Notenbild, solange eine Note gesucht wird
function klBlkClick(h) {
  if (!kl.pick) return false;
  let e = h && h.note; if (h && !e) h.L.evs.forEach(x => { if (x.m === h.m && (!e || Math.abs(x.cx - h.x) < Math.abs(e.cx - h.x))) e = x; });
  if (!e) { klGst('Keine Note getroffen – bitte eine Note antippen.'); return true; }
  const evs = kl.sc.parts[h.pi].ms[e.m].v[e.v], t = klAb(evs, e.i), x = { p: h.pi, m: e.m, t }, y = { p: h.pi, m: e.m, t: t + klLen(evs[e.i]) };
  if (kl.pick === 'a') { kl._pa = [x, y]; kl.blk = { a: x, b: y }; kl.pick = 'b'; }
  else if (kl.pick === 'b') { const [a, b] = kl._pa; kl.blk = { a: klCmp(x, a) < 0 ? x : a, b: klCmp(y, b) > 0 ? y : b }; kl.pick = null; kl._pa = null; kl.v = e.v; }
  else { klBlkTo(y); return true; }
  klOverlay(); klBlkBar(); return true;
}
// aus der Auswahl einer Stimme wird der Bereich aller Stimmen – und umgekehrt
function klBlkFromSel() {
  const s = kl.sel, l = klSelList(); if (!l.length) return; const P = kl.sc.parts[s.p], z = l[l.length - 1], t = x => klAb(P.ms[x.m].v[s.v], x.i);
  const b = { a: { p: s.p, m: l[0].m, t: t(l[0]) }, b: { p: s.p, m: z.m, t: t(z) + klLen(z.e) } }; klDeselect(); kl.blk = b; kl.pick = null; klOverlay(); klBlkBar();
}
function klBlkToVoice(v) {
  const b = kl.blk; if (!b) return; if (b.a.p !== b.b.p) { klGst('Für eine einzelne Stimme bitte innerhalb eines Abschnitts markieren.'); return; }
  const l = []; klBlkMs(b).forEach(x => { const s = new Set(klInBlk(x.ms.v[v], x)); x.ms.v[v].forEach((e, i) => { if (s.has(e)) l.push({ m: x.m, i }); }); });
  if (!l.length) { klGst(klVName(v) + ': keine Noten in diesem Bereich.'); return; }
  const z = l[l.length - 1]; klBlkOff(); klSelect(b.a.p, v, l[0].m, l[0].i, false, true); if (l.length > 1) { kl.sel.m2 = z.m; kl.sel.i2 = z.i; } klOverlay(); klPopOpen();
}
// Leiste unten wie im Choral
function klBlkBar() {
  let bar = document.getElementById('kl-block-bar'); const on = window._ntTab === 'klassisch' && kl.mode === 'edit' && (kl.blk || kl.pick);
  const rb = document.getElementById('kl-range'); if (rb) rb.classList.toggle('on2', !!(kl.pick || kl.blk));
  if (!on) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'kl-block-bar'; bar.className = 'kl-block-bar'; document.body.appendChild(bar); }
  bar.textContent = ''; const lab = document.createElement('span'), mk = (t, h, fn, c) => { const b = klBtn(t, h, fn, c); bar.appendChild(b); return b; }; bar.appendChild(lab);
  if (kl.pick === 'a' || kl.pick === 'b') { lab.textContent = kl.pick === 'a' ? '▭ Erste Note des Bereichs antippen' : '▭ Letzte Note des Bereichs antippen'; mk('Abbrechen', '', klBlkOff); return; }
  if (kl.pick) {
    lab.textContent = kl.pick === 'move' ? '⇅ Note antippen, nach der der Bereich stehen soll' : '📋 Note antippen, nach der eingefügt wird';
    mk('an den Anfang', 'Ganz an den Anfang des Stücks', () => klBlkTo(klBlkFirst())); mk('ans Ende', 'Ans Ende des Stücks', () => klBlkTo(klBlkLast())); mk('Abbrechen', '', () => { kl.pick = null; klOverlay(); klBlkBar(); }); return;
  }
  lab.textContent = '▭ ' + klBlkName(kl.blk) + ' · alle Stimmen';
  mk('⧉ danach', 'Bereich kopieren und direkt danach einfügen', klBlkDup); mk('⧉ Kopieren …', 'Kopieren und die Stelle wählen, an der eingefügt wird', () => klBlkPick('paste')); mk('⇅ Verschieben …', 'Bereich an eine andere Stelle verschieben', () => klBlkPick('move'));
  if (kl.sc.voices.length > 1) mk('nur eine Stimme ▾', 'Nur die Noten einer Stimme im Bereich bearbeiten, kopieren oder löschen', ev => klMenu(ev.currentTarget, 'kl-bv-menu', kl.sc.voices.map((v, i) => [v.n, '', () => klBlkToVoice(i)])));
  mk('✕ Löschen', 'Bereich in allen Stimmen löschen', klBlkDelete, 'kl-del'); mk('✕', 'Auswahl aufheben (Esc)', klBlkOff).setAttribute('aria-label', 'Auswahl aufheben');
}
// Markierung im Notenbild
function klBlkOverlay() {
  const b = kl.blk; if (!b) return; const X = klBlkMs(b);
  kl.geo.forEach(g => g.lines.forEach(L => {
    const l = L.evs.filter(e => { const x = X.find(q => q.p === g.pi && q.m === e.m); if (!x) return false; const t = klAb(x.ms.v[e.v], e.i); return t > x.ta - 0.01 && t < x.tb - 0.01; }); if (!l.length) return;
    const S = L.staffs.filter(Boolean), x0 = Math.min(...l.map(e => e.x)) - 6, x1 = Math.max(...l.map(e => e.x2)) + 6, y0 = S[0].top - 14, y1 = S[S.length - 1].bot + 14;
    g.svg.insertBefore(klSvg('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 5, fill: '#4a90d933', stroke: '#2a6fb0', 'stroke-width': 1.2, class: 'kl-blk' }), g.svg.firstChild);
  }));
}
