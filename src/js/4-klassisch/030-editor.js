// ── Klassisch 3: Zustand, Setzen und Anpassen ───────────────────────
// Bedienung wie im Choral: Klick ins Notensystem setzt eine Note (Stimme und Notenwert aus der Werkzeugleiste), Klick auf eine Note
// öffnet das Notenfenster, Einfügemarke mit «⇤ davor»/«danach ⇥», Pfeiltasten ändern die Tonhöhe.
const kl = { sc: klNewScore('satb'), libId: null, file: null, foreign: null, mode: 'edit', p: 0, v: 0, cur: null, sel: null, d: 4, dt: 0, tu: 0, r: 0, acc: null,
  hist: [], redo: [], tunes: [], geo: [], clip: null, base: null, meta: {}, open: false };
const klMob = () => typeof gregIsMobileViewport === 'function' && gregIsMobileViewport();
const klPart = () => kl.sc.parts[kl.p] || kl.sc.parts[0];
const klEv = () => { const s = kl.sel; const m = s && kl.sc.parts[s.p] && kl.sc.parts[s.p].ms[s.m]; return (m && m.v[s.v] && m.v[s.v][s.i]) || null; };
const klVName = v => (kl.sc.voices[v] || {}).n || '';
const klEditing = () => window._ntTab === 'klassisch' && kl.mode === 'edit';
function klGst(t) { gregGst(t); }

// ── Rückgängig ──
function klPush() { kl.hist.push(JSON.stringify(kl.sc)); if (kl.hist.length > 120) kl.hist.shift(); kl.redo = []; }
// Fester Umbruch, dessen Note durch einen neuen Strich an den Taktanfang rückt, gilt am Ende des vorigen Takts weiter
function klLbNorm() { kl.sc.parts.forEach(p => p.ms.forEach((ms, m) => ms.v.forEach(l => { if (l[0] && l[0].lb) { if (m) p.ms[m - 1].br = Math.max(p.ms[m - 1].br || 0, l[0].lb); delete l[0].lb; } }))); }
function klChanged() { klLbNorm(); klRender(); klScheduleAutosave(); }
function klStep(from, to) {
  if (!from.length) { klGst(from === kl.hist ? 'Nichts rückgängig zu machen.' : 'Nichts zu wiederholen.'); return; }
  to.push(JSON.stringify(kl.sc)); kl.sc = JSON.parse(from.pop());
  kl.sel = null; kl.cur = null; kl.blk = null; kl.pick = null; klBlkBar(); kl.v = Math.min(kl.v, kl.sc.voices.length - 1); kl.p = Math.min(kl.p, kl.sc.parts.length - 1);
  klPopClose(); klToolbar(); klChanged();
}
const klUndo = () => klStep(kl.hist, kl.redo);
const klRedo = () => klStep(kl.redo, kl.hist);

// ── Einfügestelle: gesetzte Marke, sonst Ende der aktiven Stimme ──
function klPos() {
  const p = klPart();
  if (kl.cur && p.ms[kl.cur.m] && kl.cur.i <= p.ms[kl.cur.m].v[kl.v].length) return Object.assign({ p: kl.p, m: kl.cur.m, i: kl.cur.i }, kl.cur.t != null ? { t: kl.cur.t } : {});
  kl.cur = null;
  const m = klLastM(p, kl.v); if (m < 0) return { p: kl.p, m: 0, i: 0 };
  const evs = p.ms[m].v[kl.v];
  // Voller Takt (bzw. gesetzter Strich ohne Taktart): im nächsten Takt weiter
  if ((p.mt && klSum(evs) >= klCap(p, m) - 0.01) || (!p.mt && m < p.ms.length - 1 && klSum(evs) >= Math.max(0, ...p.ms[m].v.map((l, v) => v === kl.v ? 0 : klSum(l))) - 0.01)) return { p: kl.p, m: m + 1, i: 0 };
  return { p: kl.p, m, i: evs.length };
}
// Vorzeichen für eine Stufe: im Takt schon gesetztes gilt weiter, sonst die Vorzeichnung
function klAltFor(p, v, m, i, s) {
  let a = klKeyAlt(p.key, s); const evs = p.ms[m] ? p.ms[m].v[v] : [];
  for (let k = 0; k < Math.min(i, evs.length); k++) (evs[k].p || []).forEach(x => { if (x.s === s) a = x.a; });
  return a;
}
// Ereignis einsetzen; passt es am Ende des Takts nicht mehr hinein, wird es geteilt und übergebunden. Ergebnis: letzte Stelle { m, i }
function klPutEvent(p, v, pos, ev) {
  let { m, i } = pos; const need = k => { while (p.ms.length <= k) p.ms.push(klMeasure(kl.sc.voices.length)); };
  need(m);
  const free = () => klCap(p, m) - klSum(p.ms[m].v[v]), nextEmpty = () => !p.ms[m + 1] || !p.ms[m + 1].v[v].length;
  if (p.mt && i >= p.ms[m].v[v].length) {
    if (free() < 0.01 && nextEmpty()) { m++; i = 0; need(m); }
    let rest = klLen(ev);
    if (rest > free() + 0.01 && !ev.tu && nextEmpty()) {
      let first = true, last = null, guard = 0;
      while (rest > 0.01 && guard++ < 40) {
        if (free() < 0.01) { m++; need(m); if (p.ms[m].v[v].length) break; }
        const part = Math.min(rest, free()), sp = klSplitLen(part); if (!sp.length) break;
        sp.forEach((x, j) => {
          const n = Object.assign(JSON.parse(JSON.stringify(ev)), x); if (!x.dt) delete n.dt;
          if (!first) { delete n.ly; delete n.an; }
          if (!(rest - part < 0.01 && j === sp.length - 1) && !n.r) n.tie = 1;
          first = false; p.ms[m].v[v].push(n); last = { m, i: p.ms[m].v[v].length - 1 };
        });
        rest -= part;
      }
      return last || { m, i };
    }
  }
  const evs = p.ms[m].v[v]; i = Math.min(i, evs.length); evs.splice(i, 0, ev);
  return { m, i };
}
// Neue Note/Pause an der Einfügestelle oder an pos (Klick)
function klPlace(tones, pos) {
  const byCursor = !pos, wasCur = !!kl.cur; pos = pos || klPos();
  klPush();
  kl.p = pos.p; const p = klPart(), ev = { d: kl.d };
  if (kl.dt) ev.dt = kl.dt; if (kl.tu) ev.tu = 1;
  if (tones) ev.p = tones; else ev.r = 1;
  if (tones) klTakeSyllable(p, kl.v, pos, ev);
  const atEnd = pos.m >= p.ms.length || (pos.i >= p.ms[pos.m].v[kl.v].length && klLastM(p, kl.v) <= pos.m);
  // Zeitpunkt vorgegeben (unter/über einer Note der anderen Stimme): genau dorthin, davor bleibt frei
  if (pos.t != null && klFreeAt(p, kl.v, pos.m, pos.t, klLen(ev))) {
    const i = klSetAt(p, kl.v, pos.m, pos.t, ev), end = pos.t + klLen(ev), ms = p.ms[pos.m], more = Math.max(0, ...ms.v.map((l, v) => v === kl.v ? 0 : klSum(l))) > end + 0.01;
    kl.cur = i < ms.v[kl.v].length - 1 ? { m: pos.m, i: i + 1 } : more ? { m: pos.m, i: i + 1, t: end } : null;
    kl.last = { p: kl.p, v: kl.v, m: pos.m, i }; kl.sel = null; kl.acc = null; klPopClose(); klChanged(); klToolbar(); return { m: pos.m, i };
  }
  const at = klPutEvent(p, kl.v, pos, ev);
  // mitten im Stück eingefügt: Marke wandert mit; am Ende bleibt es beim Anhängen
  kl.cur = atEnd ? null : { m: at.m, i: at.i + 1 };
  if (atEnd && !byCursor) { const n = klPos(); if (n.m !== at.m && n.m !== at.m + 1) kl.cur = { m: at.m, i: at.i + 1 }; }
  kl.last = { p: kl.p, v: kl.v, m: at.m, i: at.i }; kl.sel = null; kl.acc = null;
  klPopClose(); klChanged(); klToolbar();
  return at;
}
// nächste Silbe: aus dem Feld «Silbe», sonst aus «Text zuerst»
function klTakeSyllable(p, v, pos, ev) {
  const before = klSung(p, v).filter(x => x.m < pos.m || (x.m === pos.m && x.i < pos.i)).pop();
  const adj = before && (() => { const seq = klSeq(p, v), k = seq.findIndex(x => x.e === before.e); return k >= 0 && !seq.slice(k + 1).some(x => (x.m < pos.m || (x.m === pos.m && x.i < pos.i))); })();
  if (adj && (before.e.tie || before.e.sl)) return;                 // Fortsetzung eines Bogens
  const f = document.getElementById('kl-syl'), t = f ? f.value.trim() : '';
  const k = kl.verse || 0, ly = [];
  if (t) { ly[k] = t; f.value = ''; }
  const q = p.tq && p.tq[v];
  if (q) { q.forEach((list, vi) => { if (list && list.length && !ly[vi]) { const s = list.shift(); if (s !== '_') { ly[vi] = klGemOhne(s); if (!vi && s[0] === '}') ev.ga = 1; } } }); if (!q.some(l => l && l.length)) { delete p.tq[v]; if (!Object.keys(p.tq).length) delete p.tq; klGst('Text vollständig gesetzt.'); } }
  if (ly.length) ev.ly = Array.from(ly, x => x || '');
}
// Tonhöhe per Taste: nächstliegende Oktave zur vorigen Note
function klStepFor(letter) {
  const i = 'cdefgah'.indexOf(letter), pos = klPos(), seq = klSeq(klPart(), kl.v).filter(x => !x.e.r && (x.m < pos.m || (x.m === pos.m && x.i < pos.i)));
  const ref = seq.length ? seq[seq.length - 1].e.p.slice(-1)[0].s : { treble: 32, bass: 23, 'treble-8': 26 }[kl.sc.voices[kl.v].clef] - (kl.sc.voices[kl.v].stem === 'down' ? 3 : 0);
  let s = Math.floor(ref / 7) * 7 + i; if (s - ref > 3) s -= 7; if (ref - s > 3) s += 7;
  return s;
}

// ── Anpassen der gewählten Noten ──
// gewählter Bereich als Liste von Ereignissen (ein Eintrag, wenn keine Mehrfachauswahl)
function klSelList() {
  const s = kl.sel; if (!s) return [];
  const p = kl.sc.parts[s.p]; if (!p) return [];
  if (s.m2 == null) { const e = klEv(); return e ? [{ m: s.m, i: s.i, e }] : []; }
  const lt = (a, b) => a.m < b.m || (a.m === b.m && a.i <= b.i); let a = { m: s.m, i: s.i }, b = { m: s.m2, i: s.i2 }; if (!lt(a, b)) [a, b] = [b, a];
  return klSeq(p, s.v).filter(x => lt(a, x) && lt(x, b));
}
// ohne Auswahl wirken Tonhöhe/Vorzeichen/Bogen auf die zuletzt gesetzte Note
function klTargets() {
  const l = klSelList(); if (l.length) return l;
  const s = kl.last, m = s && kl.sc.parts[s.p] && kl.sc.parts[s.p].ms[s.m], e = m && m.v[s.v] && m.v[s.v][s.i];
  return e ? [{ m: s.m, i: s.i, e }] : [];
}
function klEdit(fn, list) { list = list || klTargets(); if (!list.length) { klGst('Zuerst eine Note anklicken.'); return false; } klPush(); list.forEach(x => { fn(x); delete x.e.q; }); klChanged(); klPopRefresh(); klToolbar(); return true; }
function klMove(d) {
  const l = klTargets(), P = kl.sc.parts[(kl.sel || kl.last || {}).p] || klPart(), v = (kl.sel || kl.last || {}).v;
  if (l.some(x => (x.e.p || []).some(t => t.s + d < 7 || t.s + d > 55))) { klGst('Tonhöhe ausserhalb des Bereichs.'); return; }
  klEdit(x => (x.e.p || []).forEach(t => { t.s += d; t.a = Math.abs(d) === 7 ? t.a : klAltFor(P, v, x.m, x.i, t.s); }), l);
}
function klAcc(a) {
  if (kl.sel) { klEdit(x => (x.e.p || []).forEach(t => { t.a = t.a === a && a !== 0 ? klKeyAlt(kl.sc.parts[kl.sel.p].key, t.s) : a; })); return; }
  kl.acc = kl.acc === a ? null : a; klToolbar();
  if (kl.acc != null) klGst('Vorzeichen für die nächste Note: ' + ({ '-1': '♭', 0: '♮', 1: '♯' })[a]);
}
function klValue(d) { kl.d = d; if (kl.sel) klEdit(x => { x.e.d = d; }); else klToolbar(); }
function klDot() { if (kl.sel) { const on = klSelList().some(x => !x.e.dt); klEdit(x => { if (on) x.e.dt = 1; else delete x.e.dt; }); kl.dt = on ? 1 : 0; } else kl.dt = kl.dt ? 0 : 1; klToolbar(); }
function klTriplet() { if (kl.sel) { const on = klSelList().some(x => !x.e.tu); klEdit(x => { if (on) x.e.tu = 1; else delete x.e.tu; }); kl.tu = on ? 1 : 0; } else kl.tu = kl.tu ? 0 : 1; klToolbar(); }
function klRestKey() {
  if (kl.sel) { klEdit(x => { if (x.e.r) return; x.e.r = 1; ['p', 'tie', 'sl', 'ly', 'nb'].forEach(k => delete x.e[k]); }); return; }
  klPlace(null);
}
function klFlag(k, name) {
  const l = klTargets().filter(x => !x.e.r || k === 'fm' || k === 'br'); const on = l.some(x => !x.e[k]);
  if (klEdit(x => { if (on) x.e[k] = 1; else delete x.e[k]; }, l)) klGst(name + (on ? ' gesetzt.' : ' entfernt.'));
}
function klDelete() {
  const l = klSelList(), s = kl.sel;
  if (l.length) {
    klPush(); const p = kl.sc.parts[s.p];
    l.slice().reverse().forEach(x => p.ms[x.m].v[s.v].splice(x.i, 1));
    kl.sel = null; kl.last = null; kl.p = s.p; kl.v = s.v; kl.cur = { m: l[0].m, i: l[0].i };
    if (l[0].m >= klLastM(p, s.v) && l[0].i >= p.ms[l[0].m].v[s.v].length) kl.cur = null;
    klPopClose(); klChanged(); klToolbar(); klGst(l.length > 1 ? l.length + ' Einträge gelöscht (↩ = rückgängig).' : 'Gelöscht (↩ = rückgängig).'); return;
  }
  // ohne Auswahl: Note vor der Einfügestelle
  const pos = klPos(), seq = klSeq(klPart(), kl.v).filter(x => x.m < pos.m || (x.m === pos.m && x.i < pos.i)), x = seq[seq.length - 1];
  if (!x) { klGst('Vor der Einfügestelle ist nichts zu löschen.'); return; }
  klPush(); klPart().ms[x.m].v[kl.v].splice(x.i, 1); if (kl.cur) kl.cur = { m: x.m, i: x.i }; kl.last = null; klChanged();
}
function klCopy() { const l = klSelList(); if (!l.length) { klGst('Zuerst Noten wählen (Klick, dann Shift+Klick für einen Bereich).'); return; } kl.clip = l.map(x => { const e = JSON.parse(JSON.stringify(x.e)); delete e.xp; delete e.lb; return e; }); kl.clip.mo = l.map(x => x.m - l[0].m); klGst(l.length + ' Einträge kopiert – einfügen an der Einfügestelle, auch in einer anderen Stimme.'); klToolbar(); }
function klPaste() {
  if (kl.clip && kl.clip.blk) {
    // kopierter Bereich: hinter die gewählte Note bzw. an die Einfügemarke, sonst Stelle wählen
    const s = kl.sel, l = klSelList().pop(), P = kl.sc.parts[s ? s.p : kl.p], c = kl.cur; if (!l && !c) { klBlkPick('paste'); return; }
    kl.pick = 'paste'; klBlkTo(l ? { p: s.p, m: l.m, t: klAb(P.ms[l.m].v[s.v], l.i + 1) } : { p: kl.p, m: c.m, t: c.t != null ? c.t : klAb(P.ms[c.m].v[kl.v], c.i) }); return;
  }
  if (!kl.clip || !kl.clip.length) { klGst('Nichts kopiert.'); return; }
  if (kl.sel) { kl.p = kl.sel.p; kl.v = kl.sel.v; const l = klSelList().pop(); kl.cur = { m: l.m, i: l.i + 1 }; kl.sel = null; klPopClose(); }
  klPush();
  let pos = klPos(); const p = klPart(); const n = kl.clip.length;
  const mo = kl.clip.mo || [], m0 = pos.m; let vo = 0;
  kl.clip.forEach((e, k) => {
    if (!p.mt && mo[k] > vo) { vo = mo[k]; while (p.ms.length <= m0 + vo) p.ms.push(klMeasure(kl.sc.voices.length)); pos = { m: m0 + vo, i: 0 }; }   // ohne Taktart: gleiche Taktstriche wie in der Vorlage
    const at = klPutEvent(p, kl.v, pos, JSON.parse(JSON.stringify(e)));
    pos = { m: at.m, i: at.i + 1 };
    if (p.mt && klSum(p.ms[pos.m].v[kl.v]) >= klCap(p, pos.m) - 0.01 && pos.i >= p.ms[pos.m].v[kl.v].length) { const nx = p.ms[pos.m + 1]; if (!nx || !nx.v[kl.v].length) pos = { m: pos.m + 1, i: 0 }; }
  });
  kl.cur = null; klChanged(); klToolbar(); klGst(n + ' Einträge eingefügt (' + klVName(kl.v) + ').');
}

// ── Auswahl ──
function klSelect(p, v, m, i, extend, noPop) {
  if (extend && kl.sel && kl.sel.p === p && kl.sel.v === v) { kl.sel.m2 = m; kl.sel.i2 = i; }
  else kl.sel = { p, v, m, i };
  kl.p = p; kl.v = v; kl.cur = null;
  const e = klEv(); if (e && kl.sel.m2 == null) { kl.d = e.d; kl.dt = e.dt || 0; kl.tu = e.tu || 0; }
  klOverlay(); klToolbar(); if (!noPop) klPopOpen();
}
function klSelStep(dir) {
  const s = kl.sel, p = s ? kl.sc.parts[s.p] : klPart(), v = s ? s.v : kl.v, seq = klSeq(p, v); if (!seq.length) { klGst('Keine Noten in dieser Stimme.'); return; }
  let k = s ? seq.findIndex(x => x.m === s.m && x.i === s.i) + dir : dir > 0 ? 0 : seq.length - 1;
  if (k < 0 || k >= seq.length) { klGst(dir > 0 ? 'Keine weitere Note.' : 'Keine vorige Note.'); return; }
  klSelect(s ? s.p : kl.p, v, seq[k].m, seq[k].i);
}
function klDeselect() { kl.sel = null; klPopClose(); klOverlay(); klToolbar(); }
function klSetVoice(v) { kl.v = v; kl.cur = null; kl.last = null; if (kl.sel) { kl.sel = null; klPopClose(); } klOverlay(); klToolbar(); klGst('Stimme: ' + klVName(v)); }
function klSetCursor(p, m, i) { kl.p = p; kl.cur = { m, i }; kl.sel = null; klPopClose(); klOverlay(); klToolbar(); klGst('Einfügemarke gesetzt – neue Noten kommen hierhin (Esc = wieder am Ende).'); }

// ── Takte, Abschnitte ──
function klCurM() { return kl._bm ? { p: kl.sc.parts[kl._bm.p], m: kl._bm.m } : kl.sel ? { p: kl.sc.parts[kl.sel.p], m: kl.sel.m } : (() => { const x = klPos(), p = klPart(); let m = x.m; if (m > 0 && x.i === 0 && !kl.cur) m--; return { p, m: Math.min(m, p.ms.length - 1) }; })(); }
function klBar(bar) {
  const { p, m } = klCurM(); klPush();
  if (!p.mt && !kl._bm && !kl.sel && kl.cur && kl.cur.i > 0 && kl.cur.i < p.ms[m].v[kl.v].length) {
    // ohne Taktart: an der Einfügemarke teilen (alle Stimmen zur gleichen Zeit)
    const at = klSum(p.ms[m].v[kl.v].slice(0, kl.cur.i)), n = klMeasure(kl.sc.voices.length); n.bar = p.ms[m].bar; if (p.ms[m].br) { n.br = p.ms[m].br; delete p.ms[m].br; }
    p.ms[m].v = p.ms[m].v.map((evs, v) => { let s = 0, k = 0; while (k < evs.length && s < at - 0.01) { s += klLen(evs[k]); k++; } n.v[v] = evs.slice(k); return evs.slice(0, k); });
    p.ms[m].bar = bar; p.ms.splice(m + 1, 0, n); kl.cur = { m: m + 1, i: 0 };
  } else {
    p.ms[m].bar = bar;
    if (!p.mt && m === p.ms.length - 1 && !klEmptyM(p.ms[m])) p.ms.push(klMeasure(kl.sc.voices.length));   // ohne Taktart beginnt nach dem Strich ein neuer Takt
  }
  klChanged(); klToolbar(); klGst((KL_BARS[bar] || 'Strich') + ' nach Takt ' + (m + 1) + '.');
}
// Strich weg: der Takt läuft in den nächsten hinein (nur ohne Taktart; mit Taktart ginge die Zählung nicht mehr auf)
function klBarRemove() {
  const { p, m } = klCurM(), a = p.ms[m], b = p.ms[m + 1]; if (!b) { klGst('Danach folgt kein weiterer Takt in diesem Abschnitt.'); return; }
  klPush(); if (a.br) { const e = b.v.map(l => l[0]).find(Boolean); if (e) e.lb = a.br; } a.v = klJoin(a, b); a.bar = b.bar; if (b.br) a.br = b.br; else delete a.br; p.ms.splice(m + 1, 1);
  kl.sel = null; kl.cur = null; kl.last = null; klPopClose(); klChanged(); klToolbar(); klGst('Strich nach Takt ' + (m + 1) + ' entfernt (↩ = rückgängig).');
}
// Abschnitte verbinden: gleiche Tonart und Taktart, kein Auftakt. Ohne Taktart bleibt an der Nahtstelle nur eine unsichtbare Umbruchstelle – das Seitenende eines Blatts ist kein Taktstrich
const klPartFits = (a, b) => !!a && !!b && a.key === b.key && JSON.stringify(a.mt || null) === JSON.stringify(b.mt || null) && !b.pu;
function klPartGlue(P, i) {
  const a = P[i], b = P[i + 1]; while (a.ms.length > 1 && klEmptyM(a.ms[a.ms.length - 1])) a.ms.pop();
  const z = a.ms[a.ms.length - 1]; if (!a.mt && z.bar === '|') z.bar = 'inv'; a.ms = a.ms.concat(b.ms); delete a.tq; P.splice(i + 1, 1);
}
function klPartJoin(i, alle) {
  const P = kl.sc.parts; if (!alle && !klPartFits(P[i], P[i + 1])) { klGst('Verbinden geht nur bei gleicher Tonart und Taktart (und ohne Auftakt).'); return; }
  const weg = P.slice(1).filter((q, k) => q.t && (alle ? klPartFits(P[k], q) : k === i)).map(q => '«' + q.t + '»'); if (weg.length && !confirm('Die Überschrift ' + weg.join(', ') + ' fällt dabei weg. Trotzdem verbinden?')) return;
  klPush(); const n = P.length; if (alle) { for (let k = 0; k < P.length - 1;) if (klPartFits(P[k], P[k + 1])) klPartGlue(P, k); else k++; } else klPartGlue(P, i);
  kl.p = Math.min(alle ? 0 : i, P.length - 1); kl.sel = null; kl.cur = null; kl.last = null; kl.blk = null; kl.pick = null; klPopClose(); klBlkBar(); klChanged(); klToolbar();
  klGst(n - P.length > 0 ? (n - P.length > 1 ? n + ' Abschnitte verbunden' : 'Abschnitte verbunden') + ' (↩ = rückgängig).' : 'Keine Abschnitte mit gleicher Tonart und Taktart hintereinander.');
}
function klRepeatStart() { const { p, m } = klCurM(); klPush(); if (p.ms[m].rs) delete p.ms[m].rs; else p.ms[m].rs = 1; klChanged(); klGst('Wiederholung ' + (p.ms[m].rs ? 'beginnt' : 'beginnt nicht mehr') + ' bei Takt ' + (m + 1) + '.'); }
const KL_BRK = { fest: ['#1f5fa8', 'Fester Zeilenumbruch – anklicken zum Ändern'], seite: ['#c0392b', 'Hier beginnt eine neue Seite – anklicken zum Ändern'], auto: ['#9aa58c', 'Automatischer Umbruch: Die Zeile ist voll – anklicken zum Festhalten'], teil: ['#c07a10', 'Ende des Abschnitts – anklicken zum Verbinden'] };
// Umbruch an einer Stelle setzen: t = null nach Takt m, sonst mitten im Takt vor den Noten zur Zeit t. val: 0 kein, 1 Zeile, 2 Seite
function klBrkSet(pi, m, t, val) {
  const ms = kl.sc.parts[pi].ms[m]; klPush(); if (t == null) { if (val) ms.br = val; else delete ms.br; }
  else { let da = false; ms.v.forEach(l => { let a = 0; l.forEach(e => { if (Math.abs(a - t) < 0.01) { delete e.lb; if (val && !da) { e.lb = val; da = true; } } a += klLen(e); }); }); }
  klChanged(); klPopRefresh(); klGst(val === 2 ? 'Neue Seite ab hier (im PDF; Vorschau mit «▤ Seiten»).' : val ? 'Fester Zeilenumbruch gesetzt.' : 'Fester Umbruch entfernt – die Zeilen füllen sich wieder automatisch.');
}
function klBrkMenu(ev, pi, li) {
  const g = kl.geo.find(x => x.pi === pi), L = g && g.lines[li]; if (!L) return; const k = klLineEnd(kl.sc, g, li), set = v => () => klBrkSet(pi, L.b, L.t1 == null ? null : L.t1, v), x = ev.clientX, y = ev.clientY, q = kl.sc.parts[pi + 1];
  const I = k === 'teil' ? [['⇥ Mit Abschnitt ' + (pi + 2) + ' verbinden', 'Kein neuer Zeilenanfang mehr; gleiche Tonart und Taktart nötig', () => klPartJoin(pi)]].concat(kl.sc.parts.length > 2 ? [['⇥ Alle Abschnitte verbinden', 'Das Stück läuft durch', () => klPartJoin(0, true)]] : [], [[(q.pb ? '✓ ' : '') + '⤓ Neue Seite ab Abschnitt ' + (pi + 2), '', () => { klPush(); if (q.pb) delete q.pb; else q.pb = 1; klChanged(); }]])
    : (k === 'auto' ? [['⏎ Umbruch hier festhalten', 'Die Zeile endet hier, auch wenn sich Breite oder Text ändern', set(1)]] : [['✕ Festen Umbruch entfernen', '', set(0)]]).concat(k === 'seite' ? [['⏎ Nur neue Zeile, keine neue Seite', '', set(1)]] : [['⤓ Neue Seite ab hier', 'Im PDF beginnt hier eine neue Seite', set(2)]]);
  if (k === 'auto') klGst('Automatischer Umbruch: Die Zeile ist voll. Mehr oder weniger pro Zeile: Blattrand ziehen.');
  klMenu({ getBoundingClientRect: () => ({ left: x + 4, bottom: y + 4 }), contains: () => false }, 'kl-brk-menu', I);
}
// Notenfenster: neue Zeile ab der gewählten Note
function klNoteBrk() {
  const s = kl.sel, ms = kl.sc.parts[s.p].ms[s.m], t = klAb(ms.v[s.v], s.i); if (t < 0.01) return s.m ? { m: s.m - 1, t: null, on: kl.sc.parts[s.p].ms[s.m - 1].br || 0 } : null;
  let on = 0; ms.v.forEach(l => { let a = 0; l.forEach(e => { if (Math.abs(a - t) < 0.01 && e.lb) on = Math.max(on, e.lb); a += klLen(e); }); }); return { m: s.m, t, on, geht: klCuts(ms).some(c => Math.abs(c.t - t) < 0.01) };
}
function klNoteBrkToggle() {
  const s = kl.sel, b = klNoteBrk(); if (!b) { klGst('Hier beginnt der Abschnitt schon auf einer neuen Zeile.'); return; }
  if (b.t != null && !b.geht && !b.on) { klGst('Hier geht kein Umbruch: Eine andere Stimme klingt noch weiter, oder ein Bogen oder Balken führt darüber.'); return; } klBrkSet(s.p, b.m, b.t, b.on ? 0 : 1);
}
function klLineBreak() { const { p, m } = klCurM(); klPush(); if (p.ms[m].br) delete p.ms[m].br; else p.ms[m].br = 1; klChanged(); klGst('Zeilenumbruch nach Takt ' + (m + 1) + (p.ms[m].br ? ' gesetzt.' : ' entfernt.')); }
function klMeasureIns(after) { const { p, m } = klCurM(); klPush(); p.ms.splice(m + (after ? 1 : 0), 0, klMeasure(kl.sc.voices.length)); kl.sel = null; klPopClose(); kl.cur = { m: m + (after ? 1 : 0), i: 0 }; klChanged(); klToolbar(); }
function klMeasureDel() { const { p, m } = klCurM(); klPush(); p.ms.splice(m, 1); if (!p.ms.length) p.ms.push(klMeasure(kl.sc.voices.length)); kl.sel = null; kl.cur = null; kl.last = null; klPopClose(); klChanged(); klToolbar(); klGst('Takt ' + (m + 1) + ' gelöscht (alle Stimmen).'); }
function klPartAdd() {
  const q = klPart(); klPush();
  const n = { t: '', key: q.key, mt: q.mt ? q.mt.slice() : null, pu: 0, ms: [klMeasure(kl.sc.voices.length)] };
  kl.sc.parts.splice(kl.p + 1, 0, n); kl.p++; kl.sel = null; kl.cur = null; kl.last = null; klPopClose(); klChanged(); klToolbar(); klPieceDialog(true);
}
function klRebarCmd() {
  const { p, m } = klCurM(); if (!p.mt) { klGst('Dieser Abschnitt hat keine Taktart.'); return; }
  klPush(); klRebar(p, m); kl.sel = null; kl.cur = null; kl.last = null; klPopClose(); klChanged(); klToolbar(); klGst('Ab Takt ' + (m + 1) + ' neu eingeteilt – Noten über dem Taktstrich sind geteilt und gebunden.');
}

// ── Zeichnen ──
function klStaffWidth() {
  const w = document.getElementById('kl-score-wrap'), vs = ntViewScale('kl');
  if (klMob()) return Math.max(260, ((w && w.clientWidth) || 360) - 12) / ((kl.mode === 'edit' ? 1.3 : 1) * vs) - 20;
  return kl.sc.size;
}
// Seitenbreite wie bei Choral und Orgel: am Blattrand ziehen, Doppelklick = A4. Gespeichert je Stück (size = Zeilenbreite), gilt auch fürs PDF
const KL_PAPER_A4 = 784, KL_PAPER_RAND = 44;
const klPaperW = () => kl.sc.size + KL_PAPER_RAND;
function klPaperSet(w) { const n = Math.max(360, Math.min(1700, Math.round(w - KL_PAPER_RAND))); if (n === kl.sc.size) return; klPush(); kl.sc.size = n; klChanged(); }
const klPaperLive = w => { const h = document.getElementById('kl-score'); if (h) h.style.width = Math.round((w - 24) * ntViewScale('kl') + 24) + 'px'; };
const klPapier = () => ({ getW: klPaperW, vs: () => ntViewScale('kl'), a4: KL_PAPER_A4, live: klPaperLive, commit: klPaperSet, reset: () => { klPaperSet(KL_PAPER_A4); klGst('Seitenbreite: A4'); } });
function klRender() {
  if (window._ntTab !== 'klassisch') return;
  const host = document.getElementById('kl-score'); if (!host) return;
  clEnsureAbcjs(() => {
    if (window._ntTab !== 'klassisch') return;
    const wrap = document.getElementById('kl-score-wrap'), st = wrap.scrollTop, sl = wrap.scrollLeft;
    const W = klStaffWidth(), vs = klMob() ? (Math.max(260, wrap.clientWidth - 12)) / (W + 20) : ntViewScale('kl');
    const r = klDraw(host, kl.sc, { width: W, edit: kl.mode === 'edit', active: kl.p });
    kl.tunes = r.tunes; kl.geo = r.geo;
    host.querySelectorAll('svg').forEach(sv => {
      const w = parseFloat(sv.getAttribute('width')) || W + 20, h = parseFloat(sv.getAttribute('height')) || 100;
      if (!sv.getAttribute('viewBox')) sv.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      const f = vs * Math.min(1, (W + 20) / w);   // ist eine Zeile trotz allem breiter als das Blatt, wird sie verkleinert statt abgeschnitten
      sv.style.width = Math.round(w * f) + 'px'; sv.style.height = Math.round(h * f) + 'px'; sv.style.display = 'block'; sv.style.overflow = 'visible';
    });
    host.style.width = klMob() ? '' : Math.round((W + 20) * vs + 24) + 'px'; host.style.setProperty('--kl-paper-w', host.style.width || '0px'); document.body.classList.toggle('nt-paper', ntPaperOn()); if (ntPaperOn()) ntPaperHandles(host, klPapier());
    wrap.scrollTop = st; wrap.scrollLeft = sl;
    klOverlay(); klStatus(); klKopf();
  });
}
const KL_COL = ['#1f6f2b', '#8a4a00', '#1d4f91', '#8a1f5a', '#0f6d73', '#6b4fa0', '#7a6a00', '#5a5a5a'];       // Farben der aktiven Stimme
function klEvGeo(p, v, m, i) { const g = kl.geo.find(x => x.pi === p); if (!g) return null; for (const L of g.lines) { const e = L.evs.find(x => x.v === v && x.m === m && x.i === i); if (e) return { g, L, e }; } return null; }
// Stelle (m, i) der Stimme v im Bild: { g, L, S, x }
function klPosGeo(p, v, m, i, tt) {
  const g = kl.geo.find(x => x.pi === p); if (!g) return null;
  const P = kl.sc.parts[p], mv = P.ms[m] ? P.ms[m].v[v] : [], t = tt != null ? tt : klSum(mv.slice(0, i));
  const L = klLineAt(g, m, tt == null && i >= mv.length && t ? t - 0.02 : t) || g.lines.find(l => m >= l.a && m <= l.b) || (m > (g.lines[g.lines.length - 1] || {}).b ? g.lines[g.lines.length - 1] : null); if (!L) return null;
  const S = L.staffs[kl.sc.voices[v].st]; if (!S) return null;
  const evs = L.evs.filter(e => e.v === v && e.m === m).sort((a, b) => a.i - b.i), bar = k => { const b = L.bars.find(q => q.m === k); return b ? b.x : null; };
  const left = m > L.a && bar(m - 1) != null ? bar(m - 1) : L.x0, right = bar(m) != null ? bar(m) : L.x1;
  if (m > L.b) return { g, L, S, x: L.x1 - 6 };
  // gleiche Zeit in einer anderen Stimme: dort steht die neue Note
  if (i >= mv.length) for (const o of L.evs) { if (o.m !== m || o.v === v) continue; if (Math.abs(klSum(P.ms[m].v[o.v].slice(0, o.i)) - t) < 0.01) return { g, L, S, x: o.cx, left, right }; }
  let x;
  const vor = evs.filter(e => e.i < i).pop(), nach = evs.find(e => e.i >= i);
  if (!evs.length) x = left + 16; else if (!vor) x = Math.max(left + 3, nach.x - 9); else if (!nach) x = Math.min(right - 6, vor.x2 + 16); else x = (vor.x2 + nach.x) / 2;
  return { g, L, S, x, left, right };
}
const klSvg = (tag, at, parent) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(at).forEach(k => n.setAttribute(k, at[k])); n.setAttribute('class', 'kl-ov ' + (at.class || '')); if (parent) parent.appendChild(n); return n; };
// Farben, Auswahl, Einfügemarke, Taktprüfung – ohne neu zu setzen
function klOverlay() {
  const host = document.getElementById('kl-score'); if (!host) return;
  host.querySelectorAll('.kl-ov').forEach(n => n.remove());
  host.querySelectorAll('.kl-actv').forEach(n => { n.classList.remove('kl-actv'); n.style.removeProperty('--klc'); });
  if (kl.mode !== 'edit') return;
  klBlkOverlay();
  if (kl.sc.voices.length > 1) kl.geo.forEach(g => g.lines.forEach(L => L.evs.forEach(e => { if (e.v === kl.v) e.els.forEach(n => { if (n.classList) { n.classList.add('kl-actv'); n.style.setProperty('--klc', KL_COL[kl.v]); } }); })));
  if (kl.sc.voices.length > 1 && kl.geo.some(g => new Set((g.texts || []).map(t => t.v)).size > 1)) host.querySelectorAll('.kl-tx[data-v="' + kl.v + '"]').forEach(n => { n.classList.add('kl-actv'); n.style.setProperty('--klc', KL_COL[kl.v]); });
  if (kl.sel) klSelList().forEach(x => {
    const q = klEvGeo(kl.sel.p, kl.sel.v, x.m, x.i); if (!q) return; const b = q.e.heads.length ? q.e.heads : q.e.box ? [q.e.box] : []; if (!b.length) return;
    const y0 = Math.min(...b.map(k => k.y)), y1 = Math.max(...b.map(k => k.y + k.height));
    q.g.svg.insertBefore(klSvg('rect', { x: q.e.x - 4, y: y0 - 4, width: q.e.x2 - q.e.x + 8, height: y1 - y0 + 8, rx: 3, fill: '#e0a03055', stroke: '#d08000', 'stroke-width': 1.3 }), q.g.svg.firstChild);
  });
  else if (!kl.blk && !kl.pick) {
    const pos = klPos(), q = klPosGeo(pos.p, kl.v, pos.m, pos.i, pos.t);
    if (q) { const c = KL_COL[kl.v], y0 = q.S.top - 9, y1 = q.S.bot + 9; klSvg('line', { x1: q.x, x2: q.x, y1: y0, y2: y1, stroke: c, 'stroke-width': kl.cur ? 2 : 1.4, 'stroke-dasharray': kl.cur ? 'none' : '3 2', opacity: 0.75 }, q.g.svg); klSvg('path', { d: 'M' + (q.x - 4) + ' ' + (y0 - 5) + 'h8l-4 5z', fill: c, opacity: 0.8 }, q.g.svg); }
  }
  kl.geo.forEach(g => {
    const p = kl.sc.parts[g.pi];
    g.lines.forEach(L => L.evs.forEach(e => { const ev = p.ms[e.m] && p.ms[e.m].v[e.v][e.i]; if (!ev || !ev.q || !e.heads.length) return; const y = Math.min(...e.heads.map(h => h.y)), y2 = Math.max(...e.heads.map(h => h.y + h.height)); g.svg.insertBefore(klSvg('rect', { x: e.x - 3, y: y - 3, width: e.x2 - e.x + 6, height: y2 - y + 6, rx: 6, fill: '#ff9a2e88', stroke: '#d97a00', 'stroke-width': 1 }), g.svg.firstChild); }));
    klCheck(p).forEach(c => {
      const q = klPosGeo(g.pi, c.v, c.m, 0); if (!q || q.left == null) return; const st = kl.sc.voices[c.v].st, S = q.L.staffs[st];
      const r = klSvg('rect', { x: q.left + 2, y: S.top - 3, width: Math.max(8, q.right - q.left - 4), height: S.bot - S.top + 6, fill: '#e0702022', stroke: '#e07020', 'stroke-width': 1, 'stroke-dasharray': '4 3' }); g.svg.insertBefore(r, g.svg.firstChild);
      klSvg('title', {}, r).textContent = klVName(c.v) + ', Takt ' + (c.m + 1) + ': ' + klFrac(c.sum) + ' statt ' + klFrac(c.cap);
    });
    // Zeilenenden: fester Umbruch, neue Seite, automatisch, Abschnittsende – anklickbar
    g.lines.forEach((L, li) => {
      const k = klLineEnd(kl.sc, g, li), S = L.staffs.filter(Boolean)[0]; if (!k || !S) return; const c = KL_BRK[k], x = L.x1 + 1, y = (S.top + S.bot) / 2, G = klSvg('g', { class: 'kl-brk', 'data-li': li, 'data-k': k }, g.svg);
      klSvg('title', {}, G).textContent = c[1]; klSvg('rect', { x: x - 2, y: y - 14, width: 14, height: 28, fill: 'transparent', stroke: 'none' }, G);
      klSvg('path', { d: 'M' + (x + 8) + ' ' + (y - 6) + 'v7h-7m3.200-3.200l-3.200 3.200 3.200 3.200' + (k === 'seite' ? 'M' + (x + 1) + ' ' + (y + 8) + 'h7' : k === 'teil' ? 'M' + (x + 1) + ' ' + (y - 9) + 'h7' : ''), fill: 'none', stroke: c[0], 'stroke-width': k === 'auto' ? 1 : 1.8, 'stroke-linecap': 'round' }, G);
    });
  });
}
function klStatus() {
  const el = document.getElementById('kl-check'); if (!el) return;
  const list = []; let nt = 0, nq = 0;
  kl.sc.parts.forEach((p, pi) => { klCheck(p).forEach(c => { nt++; list.push(Object.assign({ pi, i: 0 }, c)); }); p.ms.forEach((ms, m) => ms.v.forEach((v, vi) => v.forEach((e, i) => { if (e.q) { nq++; list.push({ pi, m, v: vi, i, q: 1 }); } }))); });
  list.sort((a, b) => a.pi - b.pi || a.m - b.m || a.v - b.v || a.i - b.i);
  el.style.display = list.length && kl.mode === 'edit' ? '' : 'none';
  el.textContent = '⚠ ' + [nq ? (nq === 1 ? '1 unsichere Note' : nq + ' unsichere Noten') : '', nt ? (nt === 1 ? '1 Takt geht nicht auf' : nt + ' Takte gehen nicht auf') : ''].filter(Boolean).join(' · '); el._list = list;
}
function klCheckNext() {
  const el = document.getElementById('kl-check'), l = (el && el._list) || []; if (!l.length) return;
  const s = kl._chk, after = c => !s || c.pi > s.pi || (c.pi === s.pi && (c.m > s.m || (c.m === s.m && (c.v > s.v || (c.v === s.v && c.i > s.i)))));
  const c = l.find(after) || l[0]; kl._chk = { pi: c.pi, m: c.m, v: c.v, i: c.i };
  klSelect(c.pi, c.v, c.m, c.i); klScrollTo(c.pi, c.v, c.m, c.i); klPopPlace();
  klGst(klVName(c.v) + ', Takt ' + (c.m + 1) + ': ' + (c.q ? 'unsicher gelesen – mit dem Original vergleichen; «✓ stimmt» entfernt die Markierung.' : klFrac(c.sum) + ' statt ' + klFrac(c.cap)));
}
function klScrollTo(p, v, m, i) {
  const q = klEvGeo(p, v, m, i), wrap = document.getElementById('kl-score-wrap'); if (!q || !wrap || !q.e.els[0]) return;
  const r = q.e.els[0].getBoundingClientRect(), w = wrap.getBoundingClientRect(), pop = klMob() && document.getElementById('kl-pop'), top = pop ? pop.getBoundingClientRect().bottom + 24 : w.top + 30;
  if (r.top < top) wrap.scrollTop -= top - r.top; else if (r.bottom > w.bottom - 40) wrap.scrollTop += r.bottom - w.bottom + 60;
  if (r.left < w.left + 10) wrap.scrollLeft -= w.left + 30 - r.left; else if (r.right > w.right - 10) wrap.scrollLeft += r.right - w.right + 30;
}

// ── Klick ins Notenbild ──
function klHit(ev) {
  const svg = ev.target && ev.target.closest ? ev.target.closest('#kl-score svg') : null;
  let g = svg && kl.geo.find(x => x.svg === svg); if (!g) return null;
  const M = g.svg.getScreenCTM(); if (!M) return null; const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(M.inverse());
  let best = null; g.lines.forEach(L => L.staffs.forEach((S, st) => { const d = pt.y < S.top ? S.top - pt.y : pt.y > S.bot ? pt.y - S.bot : 0; if (!best || d < best.d) best = { d, L, S, st }; }));
  if (!best || best.d > 46) return null;
  const { L, S, st } = best, h = { g, L, S, st, x: pt.x, y: pt.y, pi: g.pi, step: klYToStep(kl.sc, st, S, pt.y) };
  // Notenkopf oder Pause getroffen? (bei gleicher Lage gewinnt die aktive Stimme)
  let nd = 5; L.evs.forEach(e => (e.heads.length ? e.heads : e.box ? [e.box] : []).forEach(b => {
    const dx = Math.max(b.x - pt.x, 0, pt.x - b.x - b.width), dy = Math.max(b.y - pt.y, 0, pt.y - b.y - b.height), d = Math.hypot(dx, dy * 1.8) - (e.v === kl.v ? 0.5 : 0);
    if (d < nd) { nd = d; h.note = e; }
  }));
  if (h.note && nd > 1.2 && !klMob()) h.note = null;
  if (pt.x < L.x0 - 14) return h.note ? h : null;
  let m = L.b; for (const b of L.bars) if (pt.x <= b.x) { m = b.m; break; }
  h.m = m;
  return h;
}
// Was ein Klick an dieser Stelle tut: { note } | { change: Ereignis } | { place: Stelle }
function klPlan(h, shift) {
  if (!h) return null;
  if (h.note) return { note: h.note };
  if (h.m == null) return null;
  // Klick ins andere System wechselt zur Stimme dort
  let v = kl.v; if (kl.sc.voices[v].st !== h.st) { v = kl.sc.voices.findIndex(q => q.st === h.st); const lv = kl['v' + h.st]; if (lv != null && kl.sc.voices[lv] && kl.sc.voices[lv].st === h.st) v = lv; }
  if (v < 0) return null;
  const evs = h.L.evs.filter(e => e.v === v && e.m === h.m).sort((a, b) => a.i - b.i);
  const col = evs.find(e => h.x >= e.x - 1.5 && h.x <= e.x2 + 1.5);
  if (col) {
    // Nachbarstimme dort noch leer: beide Töne übereinander statt den ersten zu ersetzen (Shift: Ton zur selben Stimme)
    const w = klMate(v), evs = kl.sc.parts[h.pi].ms[h.m].v[v], e = evs[col.i];
    if (w >= 0 && !shift && e && e.p && !e.p.some(t => t.s === h.step) && klFreeAt(kl.sc.parts[h.pi], w, h.m, klAb(evs, col.i), klLen(e))) return { v, second: col, x: col.cx, step: h.step, gv: (w > v) === (h.step > e.p[0].s) ? v : w };
    return { v, change: col, x: col.cx, step: h.step };
  }
  let i = 0; while (i < evs.length && evs[i].cx < h.x) i++;
  let m = h.m; const p = kl.sc.parts[h.pi], mv = p.ms[m] ? p.ms[m].v[v] : [];
  // Zeile mit nur einem Teil des Takts: Nummer im Takt, nicht in der Zeile
  if (evs.length) i = i < evs.length ? evs[i].i : evs[evs.length - 1].i + 1; else if (h.L.t0 && m === h.L.a) { i = 0; while (i < mv.length && klSum(mv.slice(0, i)) < h.L.t0 - 0.01) i++; }
  // Ende eines vollen Takts angeklickt → nächster Takt, wenn dort noch nichts steht
  if (p.mt && i >= mv.length && p.ms[m] && evs.length && klSum(p.ms[m].v[v]) >= klCap(p, m) - 0.01 && (!p.ms[m + 1] || !p.ms[m + 1].v[v].length)) { m++; i = 0; }
  // Klick bei einer Note der anderen Stimmen, diese Stimme ist dort noch leer: gleicher Zeitpunkt
  if (m === h.m && i >= mv.length) { const o = h.L.evs.filter(e => e.m === m && e.v !== v && e.heads.length && h.x >= e.x - 1.5 && h.x <= e.x2 + 1.5)[0], t = o ? klAb(p.ms[m].v[o.v], o.i) : 0; if (o && t > klSum(mv) + 0.01 && klFreeAt(p, v, m, t, 6)) return { v, place: { p: h.pi, m, i, t }, x: o.cx, step: h.step }; }
  const q = klPosGeo(h.pi, v, m, i);
  return { v, place: { p: h.pi, m, i }, x: q && q.L === h.L ? q.x : h.x, step: h.step };
}
// Taktstrich getroffen? → Nummer des Takts davor, sonst −1
function klBarHit(h) {
  if (!h || h.note) return -1; const S = h.L.staffs.filter(Boolean); if (h.y < S[0].top - 1 || h.y > S[S.length - 1].bot + 1) return -1;
  const b = h.L.bars.find(b => Math.abs(b.x - h.x) <= (klMob() ? 7 : 4) && b.m < kl.sc.parts[h.pi].ms.length); return b ? b.m : -1;
}
function klClick(ev) {
  if (kl._drag && kl._drag.done) { kl._drag = null; return; }
  const h = klHit(ev);
  if (typeof ntPlay !== 'undefined' && ntPlay.pick === 'kl') {
    if (!h) { klGst('Keine Note getroffen – nochmals ▶| und auf eine Note klicken.'); ntPlay.pick = null; ntPlayPickUi(); return; }
    let e = h.note; if (!e) h.L.evs.forEach(x => { if (!e || Math.abs(x.cx - h.x) < Math.abs(e.cx - h.x)) e = x; });
    ntPlay.pick = null; ntPlayPickUi(); if (e) ntPlayToggle('kl', { part: h.pi, el: e.el }); return;
  }
  if (kl.mode !== 'edit') return;
  const bk = ev.target.closest && ev.target.closest('.kl-brk'); if (bk && !kl.pick) { const sv = bk.closest('svg'), bg = kl.geo.find(g => g.svg === sv), li = +bk.dataset.li; klDeselect(); if (bg) klBrkMenu(ev, bg.pi, li); return; }
  if (klBlkClick(h)) return; if (kl.blk) { klBlkOff(); return; } if (klKopfClick(ev)) return;
  const sy = klSylHit(ev); if (sy) { const g = kl.geo.find(x => x.svg === sy.closest('svg')), d = sy.dataset; if (g) { klSelect(g.pi, +d.v, +d.m, +d.i); const f = document.querySelector('#kl-pop [data-k="ly' + d.k + '"]'); if (f && !klMob()) { f.focus(); f.select(); } } return; }
  const bm = klBarHit(h); if (bm >= 0) { if (kl.sel) klDeselect(); const x = ev.clientX, y = ev.clientY; klMeasureMenu({ getBoundingClientRect: () => ({ left: x + 4, bottom: y + 4 }), contains: () => false }, { p: h.pi, m: bm }); return; }
  const a = klPlan(h, ev.shiftKey);
  if (!a) { if (kl.sel) klDeselect(); return; }
  if (a.note) { const ext = ev.shiftKey || kl._range; kl._range = false; klSelect(h.pi, a.note.v, a.note.m, a.note.i, ext); return; }
  kl.v = a.v; kl['v' + h.st] = a.v;
  const p = kl.sc.parts[h.pi];
  if (a.second) {
    const c = a.second; klPush(); const q = klSecond(p, a.v, c, { s: a.step, a: kl.acc != null ? kl.acc : klAltFor(p, a.gv, c.m, c.i, a.step) });
    kl.acc = null; kl.last = { p: h.pi, v: q.nv, m: c.m, i: q.nv === a.v ? c.i : q.i }; kl.sel = null; kl.cur = null; kl.p = h.pi; klPopClose(); klChanged(); klToolbar();
    klGst(klVName(q.nv) + ': ' + klPitchName({ s: a.step, a: p.ms[c.m].v[q.nv][kl.last.i].p[0].a }) + ' dazugesetzt. Nur die Tonhöhe ändern: Note ziehen oder ↑/↓.'); return;
  }
  if (a.change) {
    // über/unter einer Note der Stimme: Tonhöhe ändern (Shift: zusätzlicher Ton)
    const c = a.change, e = p.ms[c.m].v[a.v][c.i], t = { s: a.step, a: kl.acc != null ? kl.acc : klAltFor(p, a.v, c.m, c.i, a.step) };
    klPush();
    if (e.r) { delete e.r; delete e.hid; e.p = [t]; } else if (ev.shiftKey) { if (!e.p.some(x => x.s === t.s)) { e.p.push(t); e.p.sort((x, y) => x.s - y.s); } } else e.p = [t];
    delete e.q; kl.acc = null; kl.last = { p: h.pi, v: a.v, m: c.m, i: c.i }; kl.sel = null; kl.p = h.pi; klPopClose(); klChanged(); klToolbar(); return;
  }
  const s = a.step; if (s < 7 || s > 55) return;
  klPlace(kl.r ? null : [{ s, a: kl.acc != null ? kl.acc : klAltFor(p, a.v, a.place.m, a.place.i, s) }], a.place);
}
const klSylHit = ev => (ev.target && ev.target.closest && kl.mode === 'edit' ? ev.target.closest('#kl-score .kl-syl') : null);
// Lagen im Bild (für das Ziehen einer Textzeile): [{ at, y0, y1 }]
function klTextZones(L) {
  const S = L.staffs, a = S[0], z = S[S.length - 1]; if (S.length < 2) return [{ at: 'oo', y0: a.top - 42, y1: a.top - 8 }, { at: 'uu', y0: a.bot + 8, y1: a.bot + 42 }];
  const h = (z.top - a.bot - 8) / 3, y = a.bot + 4; return [{ at: 'oo', y0: a.top - 42, y1: a.top - 8 }, { at: 'ou', y0: y, y1: y + h }, { at: 'mm', y0: y + h, y1: y + 2 * h }, { at: 'uo', y0: y + 2 * h, y1: y + 3 * h }, { at: 'uu', y0: z.bot + 8, y1: z.bot + 42 }];
}
function klTextDrag(D, ev) {
  const M = D.g.svg.getScreenCTM(); if (!M) return; const y = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(M.inverse()).y, Z = klTextZones(D.L);
  D.at = Z.slice().sort((a, b) => Math.abs((a.y0 + a.y1) / 2 - y) - Math.abs((b.y0 + b.y1) / 2 - y))[0].at;
  const on = (D.g.texts || []).find(t => t.L === D.L && !(t.v === D.v && t.k === D.k) && y > t.y - 15 && y < t.y + 6); if (on) D.at = on.at;   // auf eine andere Textzeile gezogen: gleiche Lage
  document.querySelectorAll('#kl-score .kl-gh').forEach(n => n.remove()); const G = klSvg('g', { class: 'kl-gh', 'pointer-events': 'none' }, D.g.svg), AT = klAtNames(kl.sc);
  Z.forEach(z => { const on = z.at === D.at; klSvg('rect', { x: D.L.x0, y: z.y0, width: D.L.x1 - D.L.x0, height: z.y1 - z.y0, rx: 3, fill: on ? '#3d8a2a55' : '#3d8a2a14', stroke: '#3d6b35', 'stroke-width': on ? 1.5 : 0.6, 'stroke-dasharray': on ? 'none' : '4 3' }, G); if (on) klSvg('text', { x: D.L.x1 - 6, y: (z.y0 + z.y1) / 2 + 4, 'text-anchor': 'end', 'font-size': 12, 'font-family': 'system-ui,sans-serif', fill: '#1f4a16', stroke: 'none' }, G).textContent = AT[z.at]; });
  document.getElementById('kl-score').style.cursor = 'grabbing';
}
// Vorschau unter dem Mauszeiger
function klGhost(ev) {
  document.querySelectorAll('#kl-score .kl-gh').forEach(n => n.remove());
  const host = document.getElementById('kl-score'); if (!host) return;
  if (kl.mode !== 'edit' || !ev || ev.pointerType === 'touch') { host.style.cursor = ''; return; }
  if (!kl._drag && klSylHit(ev)) { host.style.cursor = 'text'; return; }
  const D = kl._drag, h = klHit(ev); if (kl.pick || kl.blk) { host.style.cursor = h && h.note ? 'pointer' : ''; return; } if (!D && (klBarHit(h) >= 0 || (ev.target.closest && ev.target.closest('.kl-brk')))) { klGhost(null); host.style.cursor = 'pointer'; return; } const a = D ? null : klPlan(h, ev.shiftKey);
  host.style.cursor = D ? 'ns-resize' : a && a.note ? 'pointer' : a ? 'crosshair' : '';
  let g, L, S, st, x, s, v;
  if (D && D.moved) { ({ g, L } = D); st = kl.sc.voices[D.e.v].st; S = L.staffs[st]; x = D.e.cx; s = D.step; v = D.e.v; }
  else if (a && !a.note) { g = h.g; L = h.L; S = h.S; st = h.st; x = a.x; s = a.step; v = a.gv != null ? a.gv : a.v; }
  else return;
  const c = KL_COL[v], y = klStepToY(kl.sc, st, S, s), sp = (S.bot - S.top) / 8, bot = klLineBottom(kl.sc, st);
  const G = klSvg('g', { class: 'kl-gh', 'pointer-events': 'none', opacity: 0.6 }, g.svg);
  if (kl.r && !D) { klSvg('rect', { x: x - 5, y: (S.top + S.bot) / 2 - 3, width: 10, height: 6, fill: c }, G); return; }
  for (let k = bot - 2; k >= s; k -= 2) klSvg('line', { x1: x - 8, x2: x + 8, y1: klStepToY(kl.sc, st, S, k), y2: klStepToY(kl.sc, st, S, k), stroke: c, 'stroke-width': 0.8 }, G);
  for (let k = bot + 10; k <= s; k += 2) klSvg('line', { x1: x - 8, x2: x + 8, y1: klStepToY(kl.sc, st, S, k), y2: klStepToY(kl.sc, st, S, k), stroke: c, 'stroke-width': 0.8 }, G);
  const open = kl.d <= 2 && !D;
  klSvg('ellipse', { cx: x, cy: y, rx: 5, ry: 3.6, transform: 'rotate(-20 ' + x + ' ' + y + ')', fill: open ? 'none' : c, stroke: c, 'stroke-width': open ? 1.8 : 1 }, G);
  if (kl.d > 1 && !D) { const dn = kl.sc.voices[v].stem === 'down' || (kl.sc.voices[v].stem === 'auto' && s >= bot + 4); klSvg('line', { x1: dn ? x - 4.6 : x + 4.6, x2: dn ? x - 4.6 : x + 4.6, y1: y, y2: y + (dn ? 1 : -1) * 7 * sp, stroke: c, 'stroke-width': 1 }, G); }
  const t = klSvg('text', { x: x + 9, y: y + 3, 'font-size': 10, fill: c, 'font-family': 'system-ui,sans-serif' }, G);
  const P = kl.sc.parts[g.pi]; t.textContent = klPitchName({ s, a: kl.acc != null && !D ? kl.acc : klKeyAlt(P.key, s) });
}
function klInitPointer() {
  const host = document.getElementById('kl-score'); if (!host || host._kl) return; host._kl = true;
  host.addEventListener('click', klClick);
  host.addEventListener('pointermove', ev => {
    const D = kl._drag;
    if (D && D.tx) { if (!D.done && (D.moved || Math.abs(ev.clientY - D.y0) > 6)) { D.moved = true; klTextDrag(D, ev); } return; }
    if (D && !D.done) {
      const M = D.g.svg.getScreenCTM(); if (!M) return;
      if (!D.moved && Math.abs(ev.clientY - D.y0) < 5) return;
      const y = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(M.inverse()).y, st = kl.sc.voices[D.e.v].st;
      D.moved = true; D.step = klYToStep(kl.sc, st, D.L.staffs[st], y - D.off);
    }
    klGhost(ev);
  });
  host.addEventListener('pointerleave', () => { if (!kl._drag) klGhost(null); });
  // Note mit der Maus auf eine andere Tonhöhe ziehen
  host.addEventListener('pointerdown', ev => {
    kl._drag = null; if (kl.mode !== 'edit' || kl.pick || kl.blk || ev.pointerType === 'touch' || ev.button || (ntPlay && ntPlay.pick)) return;
    const sy = klSylHit(ev); if (sy) { const g = kl.geo.find(x => x.svg === sy.closest('svg')), L = g && g.lines.find(l => l.wrap && l.wrap.contains(sy)); if (L) kl._drag = { tx: 1, g, L, v: +sy.dataset.v, k: +sy.dataset.k, y0: ev.clientY }; return; }
    const h = klHit(ev); if (!h || !h.note || !h.note.heads.length) return;
    const e = kl.sc.parts[h.pi].ms[h.note.m].v[h.note.v][h.note.i]; if (!e || !e.p) return;
    const S = h.L.staffs[kl.sc.voices[h.note.v].st];
    let k = 0; e.p.forEach((t, j) => { if (Math.abs(klStepToY(kl.sc, kl.sc.voices[h.note.v].st, S, t.s) - h.y) < Math.abs(klStepToY(kl.sc, kl.sc.voices[h.note.v].st, S, e.p[k].s) - h.y)) k = j; });
    kl._drag = { g: h.g, L: h.L, e: h.note, pi: h.pi, k, y0: ev.clientY, off: h.y - klStepToY(kl.sc, kl.sc.voices[h.note.v].st, S, e.p[k].s) };
  });
  window.addEventListener('pointerup', () => {
    const D = kl._drag; if (!D) return; if (!D.moved) { kl._drag = null; return; }
    if (D.tx) { D.done = true; document.querySelectorAll('#kl-score .kl-gh').forEach(n => n.remove()); document.getElementById('kl-score').style.cursor = ''; if (D.at && D.at !== klTextAt(kl.sc, D.v, D.k)) klTextPlace(D.v, klVersesOf(kl.sc, D.v) > 1 ? D.k : null, D.at); setTimeout(() => { kl._drag = null; }, 0); return; }
    D.done = true; const p = kl.sc.parts[D.pi], e = p.ms[D.e.m].v[D.e.v][D.e.i]; klGhost(null);
    if (e && e.p && D.step >= 7 && D.step <= 55 && D.step !== e.p[D.k].s) { klPush(); delete e.q; e.p[D.k] = { s: D.step, a: klAltFor(p, D.e.v, D.e.m, D.e.i, D.step) }; e.p.sort((x, y) => x.s - y.s); kl.p = D.pi; kl.v = D.e.v; kl.last = { p: D.pi, v: D.e.v, m: D.e.m, i: D.e.i }; klChanged(); klPopRefresh(); klGst(klVName(D.e.v) + ': ' + klPitchName(e.p[D.k] || e.p[0])); }
    setTimeout(() => { kl._drag = null; }, 0);
  });
}

// ── Tasten (PC/Tablet) ──
document.addEventListener('keydown', ev => {
  if (window._ntTab !== 'klassisch') return;
  const t = ev.target, tag = t && t.tagName, inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable);
  const mb = document.getElementById('modal-bg'); if (mb && mb.classList.contains('open')) return;
  const done = () => { ev.preventDefault(); ev.stopPropagation(); }, k = ev.key, lk = (k || '').toLowerCase();
  if (ev.ctrlKey || ev.metaKey) {
    if (lk === 's') { done(); klSave(); return; }
    if (inField) return;
    if (lk === 'z') { done(); if (ev.shiftKey) klRedo(); else klUndo(); } else if (lk === 'y') { done(); klRedo(); }
    else if (kl.blk && (lk === 'c' || lk === 'x')) { done(); klBlkClip(); if (lk === 'x') klBlkDelete(); else klGst('Bereich kopiert – Strg+V, dann die Stelle wählen.'); }
    else if (lk === 'c' && kl.sel) { done(); klCopy(); } else if (lk === 'v' && kl.mode === 'edit' && kl.clip) { done(); klPaste(); }
    else if (lk === 'x' && kl.sel) { done(); klCopy(); klDelete(); }
    else if (/^Arrow(Up|Down)$/.test(k) && kl.mode === 'edit') { done(); klMove(k === 'ArrowUp' ? 7 : -7); }
    return;
  }
  if (inField || ev.altKey) return;
  if (k === ' ' && tag !== 'BUTTON') { done(); ntPlayToggle('kl'); return; }
  if (kl.mode !== 'edit') return;
  if (k === '?') { done(); klHelp(); return; }
  if (k === 'Escape') { done(); if (kl.pick === 'move' || kl.pick === 'paste') { kl.pick = null; klOverlay(); klBlkBar(); } else if (kl.pick || kl.blk) klBlkOff(); else if (kl.sel) klDeselect(); else if (kl.cur) { kl.cur = null; klOverlay(); klToolbar(); klGst('Neue Noten wieder am Ende.'); } return; }
  if (kl.blk) { if (k === 'Delete' || k === 'Backspace') { done(); klBlkDelete(); } return; }
  if (k === 'ArrowUp' || k === 'ArrowDown') { done(); klMove(k === 'ArrowUp' ? 1 : -1); return; }
  if (k === 'ArrowLeft' || k === 'ArrowRight') { done(); klSelStep(k === 'ArrowRight' ? 1 : -1); return; }
  if (k === 'Delete' || k === 'Backspace') { done(); klDelete(); return; }
  if (k === 'Enter' && kl.sel) { done(); const f = document.querySelector('#kl-pop .kl-ly'); if (f) { f.focus(); f.select(); } return; }
  if (k === 'Tab' && kl.sc.voices.length > 1 && (tag === 'BODY' || (t.closest && t.closest('#klassisch-panel')))) { done(); klSetVoice((kl.v + (ev.shiftKey ? kl.sc.voices.length - 1 : 1)) % kl.sc.voices.length); return; }
  const val = { 0: 0, 1: 1, 2: 2, 4: 4, 8: 8, 6: 16 }[k]; if (val != null) { done(); klValue(val); return; }
  if (k === '.') { done(); klDot(); return; }
  if (k === '#' || k === '+') { done(); klAcc(1); return; }
  if (k === '-') { done(); klAcc(-1); return; }
  if (lk === 'n' || k === '=') { done(); klAcc(0); return; }
  if (lk === 'p') { done(); klRestKey(); return; }
  if (lk === 't') { done(); klTriplet(); return; }
  if (lk === 'l') { done(); klFlag('tie', 'Haltebogen'); return; }
  if (lk === 's') { done(); klFlag('sl', 'Bindebogen'); return; }
  if (k === '|') { done(); klBar('|'); return; }
  if (/^[a-h]$/.test(lk)) {
    done(); const L = lk === 'b' ? 'h' : lk;
    const alt = (p, m, i, s) => kl.acc != null ? kl.acc : lk === 'b' ? -1 : lk === 'h' ? 0 : klAltFor(p, kl.v, m, i, s);
    if (kl.sel && kl.sel.m2 == null) {
      const p = kl.sc.parts[kl.sel.p], x = klSelList()[0]; if (!x) return; const i = 'cdefgah'.indexOf(L), ref = x.e.p ? x.e.p[x.e.p.length - 1].s : klStepFor(L); let s = Math.floor(ref / 7) * 7 + i; if (s - ref > 3) s -= 7; if (ref - s > 3) s += 7;
      klEdit(y => { delete y.e.r; delete y.e.hid; y.e.p = [{ s, a: alt(p, y.m, y.i, s) }]; }, [x]); return;
    }
    const s = klStepFor(L), pos = klPos(); klPlace([{ s, a: alt(klPart(), pos.m, pos.i, s) }]);
  }
}, true);
function klHelp() {
  showModal('⌨ Tastenkürzel (Klassisch)',
    'Noten: c d e f g a h – nächstliegende Oktave; b = b, h = h (auch in F-Dur)\nNotenwert: 1 Ganze · 2 Halbe · 4 Viertel · 8 Achtel · 6 Sechzehntel · 0 Doppelganze\n. Punkt · T Triole · P Pause · + oder # ♯ · - ♭ · N ♮ (für die nächste bzw. die gewählte Note)\n' +
    'L Haltebogen · S Bindebogen zur nächsten Note · | Taktstrich\n\n↑ / ↓ Tonhöhe (gewählte oder zuletzt gesetzte Note) · Strg+↑ / ↓ Oktave\n← / → vorige / nächste Note · Enter Silbe der gewählten Note · Tab nächste Stimme\n' +
    'Entf / Rücktaste löschen · Esc Auswahl bzw. Einfügemarke aufheben\nStrg+Z / Y rückgängig / wiederholen · Strg+C / V / X · Strg+S speichern · Leertaste Wiedergabe\n\n' +
    'Maus: Klick ins System setzt eine Note, zwischen zwei Noten fügt er ein; direkt über oder unter einer Note setzt er den Ton der zweiten Stimme im selben System; ist sie dort schon besetzt, ändert er die Tonhöhe (Shift: zusätzlicher Ton in derselben Stimme). Noten lassen sich auch ziehen. Shift+Klick auf eine zweite Note wählt mehrere Noten einer Stimme, «▭ Bereich» alle Stimmen.');
}
