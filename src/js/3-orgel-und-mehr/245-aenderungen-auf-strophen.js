// ── Änderungen im Orgelsatz auf die anderen Strophen übertragen (Build 524, Auftrag Matthias 30.12.2026) ──
// Betrifft Strophen mit eigenen Noten (im selben Abschnitt oder als eigene Abschnitte). Stehen die Texte untereinander unter
// einer Melodie, gilt jede Änderung ohnehin für alle. Akkordvorgaben hängen an Silbenankern; hier werden Strophen über die
// MELODIE einander zugeordnet (Choral-Tonhöhen, zusätzliche oder fehlende Tonwiederholungen erlaubt), nicht über den Text.

// Strophen-Blöcke: zwischen Doppelstrichen; zusätzlich beginnt bei einer Strophennummer («2.», «2. Ro-») ein neuer Block.
// Element: {n: Note, u: Silbe, k: Notenplatz in der Silbe} oder {bar: Strichart}
function clStrBlocks(last) {
  const out = [];
  (last && last.models || []).forEach(m => {
    let b = [];
    const flush = () => { if (b.some(x => x.n)) out.push(b); b = []; };
    [].concat(...m.lines).forEach(u => {
      if (u.kind === 'bar') { if (u.t === 'finalis' || u.final) flush(); else b.push({ bar: u.t }); return; }
      if (u.kind !== 'syl') return;
      if (/^\s*\d+\.(\s|$)/.test(u.text || '') || (u.ann || []).some(t => /^\s*\d+\.\s*$/.test(t))) flush();
      u.notes.forEach((n, k) => b.push({ n, u, k }));
    });
    flush();
  });
  return out;
}
// Zwei Blöcke einander zuordnen. Liefert { map: Index in A → Index in B, sim: 0…1, hits, pitches }.
function clStrAlign(A, B) {
  const N = A.length, M = B.length, W = M + 1, S = new Float64Array((N + 1) * W), P = new Uint8Array((N + 1) * W);
  const ton = x => x.n ? x.n.oD : null;
  // Tonwiederholung: darf in der anderen Strophe fehlen (mehr oder weniger Silben auf demselben Ton)
  const rep = (X, i) => !!X[i].n && ((i > 0 && ton(X[i - 1]) === ton(X[i])) || (i + 1 < X.length && ton(X[i + 1]) === ton(X[i])));
  const gap = (X, i) => X[i].bar ? 0.5 : rep(X, i) ? 0.2 : 1;
  const pair = (a, b) => a.bar || b.bar ? (a.bar && b.bar ? 1.5 : -9) : ton(a) !== ton(b) ? -9 : 2;
  for (let i = 1; i <= N; i++) { S[i * W] = S[(i - 1) * W] - gap(A, i - 1); P[i * W] = 1; }
  for (let j = 1; j <= M; j++) { S[j] = S[j - 1] - gap(B, j - 1); P[j] = 2; }
  for (let i = 1; i <= N; i++) for (let j = 1; j <= M; j++) {
    const d = S[(i - 1) * W + j - 1] + pair(A[i - 1], B[j - 1]), a = S[(i - 1) * W + j] - gap(A, i - 1), b = S[i * W + j - 1] - gap(B, j - 1);
    const best = Math.max(d, a, b); S[i * W + j] = best; P[i * W + j] = best === d ? 0 : best === a ? 1 : 2;
  }
  const map = new Map(); let i = N, j = M, hits = 0, miss = 0; const tones = new Set();
  while (i || j) {
    const p = !i ? 2 : !j ? 1 : P[i * W + j];
    if (p === 0) { i--; j--; map.set(i, j); if (A[i].n) { hits++; tones.add(ton(A[i])); } }
    else if (p === 1) { i--; if (A[i].n && !rep(A, i)) miss++; }
    else { j--; if (B[j].n && !rep(B, j)) miss++; }
  }
  // Tonwiederholungen einheitlich zuordnen, egal von welcher Strophe aus: erster Ton ↔ erster, die übrigen vom Ende her
  // (Wechsel vor der Kadenz richten sich nach dem Ende der Rezitation). Überzählige Töne bleiben ohne Gegenstück.
  const runs = X => { const o = []; X.forEach((x, q) => { const l = o[o.length - 1]; if (x.n && l && l.to === q - 1 && l.t === ton(x)) l.to = q; else if (x.n) o.push({ t: ton(x), from: q, to: q }); }); return o; };
  const ra = runs(A), rb = runs(B), ziel = new Map();
  ra.forEach(r => { const z = new Set(); for (let q = r.from; q <= r.to; q++) if (map.has(q)) z.add(rb.find(y => map.get(q) >= y.from && map.get(q) <= y.to)); if (z.size === 1) ziel.set(r, [...z][0]); });
  ziel.forEach((y, r) => {
    if ([...ziel.values()].filter(v => v === y).length > 1) return;
    for (let q = r.from; q <= r.to; q++) map.delete(q);
    map.set(r.from, y.from);
    for (let c = 0; r.to - c > r.from && y.to - c > y.from; c++) map.set(r.to - c, y.to - c);
  });
  return { map, hits, pitches: tones.size, sim: hits / ((hits + miss) || 1) };
}
// Block der angetippten Note und alle Blöcke mit derselben Melodie; null = keine weiteren Strophen
function clStrFind(last, anchor) {
  const bl = clStrBlocks(last), A = bl.find(b => b.some(x => x.n && x.n._anchor === anchor));
  if (!A) return null;
  const to = bl.filter(b => b !== A).map(B => Object.assign({ B }, clStrAlign(A, B))).filter(r => r.sim >= 0.75 && r.hits >= 5 && r.pitches >= 3);
  return to.length ? { A, to } : null;
}
const clStrStart = n => !!(n._seg && n._seg.notes[0] === n);
// Vorgaben an einer Note löschen (auch frühere Schlüsselformen)
function clStrClearOv(st, n) {
  [n._anchor, n._anchorOld].concat(clStrStart(n) ? n._seg.legacyKeys || [] : []).forEach(k => { delete st.chordOverrides[k]; });
}
// Akkord relativ zur Note übertragen: Abschnitte können verschiedene Schlusstöne oder Transpositionen haben
function clStrConv(ov, sn, si, dn, di) {
  const v = JSON.parse(JSON.stringify(ov));
  const dd = clMod((dn.pitch.D - di.fStep) - (sn.pitch.D - si.fStep), 7);
  const ds = clMod((clSemi(dn.pitch.D, dn.pitch.alt) - di.fPc) - (clSemi(sn.pitch.D, sn.pitch.alt) - si.fPc), 12);
  if (v.d != null) v.d = clMod(v.d + dd, 7);
  if (v.x) { v.x.d = clMod(v.x.d + dd, 7); v.x.s = clMod(v.x.s + ds, 12); }
  return v;
}
// Einen Akkord (Beginn, Dauer, Wahl) an die entsprechende Stelle setzen; ohne Vorgabe in der Vorlage wird sie dort gelöscht
function clStrCopySeg(last, st, seg, A, r) {
  const B = r.B, idx = seg.notes.map(n => A.findIndex(x => x.n === n)), hit = idx.filter(i => r.map.has(i));
  if (!hit.length) return false;
  let lo = r.map.get(hit[0]), hi = r.map.get(hit[hit.length - 1]);
  const used = new Set(r.map.values());
  while (hi + 1 < B.length && B[hi + 1].n && !used.has(hi + 1)) hi++;   // zusätzliche Töne derselben Stelle gehören zum Akkord
  // Begann der Akkord hier bisher auf einem überzähligen Ton davor, gehört dieser dazu (sonst bliebe ein Rest stehen)
  { const s = B.findIndex(x => x.n === B[lo].n._seg.notes[0]); let q = lo; while (q > s && s >= 0 && !used.has(q - 1)) q--; if (q === s) lo = s; }
  const ov = clOvParse(clOvLookup(st.chordOverrides, seg)), info = n => n._seg && last.segInfo[n._seg.key];
  const sn = A[hit[0]].n, si = info(sn);
  if (ov && si) {   // auch was die Vorlage automatisch wählt (Lage bzw. Akkord) festhalten, damit es überall gleich klingt
    if (ov.d == null && !ov.x && si.curX) { ov.d = si.curX.d; ov.x = { d: si.curX.d, s: si.curX.s, m: si.curX.m }; if (si.curX.k) ov.x.k = si.curX.k; }
    if (ov.i == null && !(ov.x && ['sus', 'org'].includes(ov.x.k))) ov.i = si.inv;
  }
  const rev = new Map(); r.map.forEach((j, i) => rev.set(j, i));
  // ohne eigene Vorgabe: Akkordwechsel nur dort fest, wo sie es in der Vorlage sind
  const brk = (j, begin) => { const n = B[j].n, s = A[rev.get(j)]; if (n._mergeable && (ov || (s && st.chordBreaks[s.n._anchor] != null))) st.chordBreaks[n._anchor] = begin; else delete st.chordBreaks[n._anchor]; };
  let first = true;
  for (let j = lo; j <= hi; j++) {
    const n = B[j].n; if (!n) { first = true; continue; }
    clStrClearOv(st, n); if (n._anchorOld) delete st.chordBreaks[n._anchorOld];
    const hard = !n._mergeable, begin = first || hard;   // neue Zeile oder Strich: derselbe Akkord nochmals
    const di = info(n);
    if (ov && begin && si && di) st.chordOverrides[n._anchor] = clStrConv(ov, sn, si, n, di);
    brk(j, begin);
    first = false;
  }
  const nx = B[hi + 1]; if (nx && nx.n) brk(hi + 1, true);
  return true;
}
// Nur der Akkordwechsel an einer Note: beginnt hier ein Akkord oder klingt der vorige weiter?
function clStrCopyBrk(st, i, A, r, auto) {
  const x = r.map.has(i) && B0(r.B[r.map.get(i)]); if (!x) return false;
  if (auto || !x._mergeable) delete st.chordBreaks[x._anchor]; else st.chordBreaks[x._anchor] = clStrStart(A[i].n);
  return true;
  function B0(y) { return y && y.n; }
}
// Vorlage-Strophe: von Hand Geändertes (Akkorde, Akkordwechsel, Zeilenumbrüche)
function clStrOwn(st, A) {
  const segs = [], brks = [], lbs = [];
  A.forEach((x, i) => {
    if (!x.n) return;
    if (clStrStart(x.n) && clOvLookup(st.chordOverrides, x.n._seg) != null) segs.push(x.n._seg);
    if ((st.chordBreaks || {})[x.n._anchor] != null && x.n._mergeable) brks.push(i);
    if (x.k === 0 && (st.lineBreaks || {})[x.u.lbKey] != null) lbs.push(i);
  });
  return { segs, brks: brks.filter(i => !segs.includes(A[i].n._seg)), lbs };
}
// Alle Änderungen der Strophe übernehmen. Eigene Akkorde der anderen Strophen bleiben, wo die Vorlage nichts Eigenes hat.
function clStrCopyAll(last, st, f) {
  const own = clStrOwn(st, f.A);
  f.to.forEach(r => { own.brks.forEach(i => clStrCopyBrk(st, i, f.A, r)); own.segs.forEach(sg => clStrCopySeg(last, st, sg, f.A, r)); });
  return own.segs.length + own.brks.length;
}
function clStrCopyLines(st, f) {
  const own = clStrOwn(st, f.A);
  f.to.forEach(r => own.lbs.forEach(i => { const x = r.B[r.map.get(i)]; if (x && x.u && x.k === 0) st.lineBreaks[x.u.lbKey] = st.lineBreaks[f.A[i].u.lbKey]; }));
  return own.lbs.length;
}
// Nach einer Änderung im Akkordmenü: dieselbe Stelle in allen Strophen nachziehen (Häkchen «in allen Strophen»).
// Der Satz wird dafür ohne Zeichnen neu berechnet – so bleibt es ein einziger Rückgängig-Schritt.
function clStrSync(anchor, was) {
  if (!clState.chordAllVerses) return;
  const last = clBuild(), f = last && clStrFind(last, anchor); if (!f) return;
  const i = f.A.findIndex(x => x.n && x.n._anchor === anchor), n = f.A[i].n;
  f.to.forEach(r => {
    if (was === 'ov') { clStrCopySeg(last, clState, n._seg, f.A, r); return; }
    clStrCopyBrk(clState, i, f.A, r, was === 'auto');
    const segs = last.models.reduce((a, m) => a || (m.segs.includes(n._seg) ? m.segs : null), null) || [], q = segs.indexOf(n._seg);
    [segs[q - 1], n._seg].forEach(sg => { if (sg && f.A.some(x => x.n === sg.notes[0]) && clOvLookup(clState.chordOverrides, sg) != null) clStrCopySeg(last, clState, sg, f.A, r); });
  });
  gregGst('Orgel: in ' + (f.to.length + 1) + ' Strophen geändert (↩ macht es rückgängig)');
}
// Zeilen im Akkordmenü; nur wenn es weitere Strophen mit derselben Melodie gibt
function clStrMenu(m, mk, key) {
  const f = clStrFind(clLast, key); if (!f) return;
  const n = f.to.length + 1, own = clStrOwn(clState, f.A), box = document.createElement('div');
  box.id = 'cl-str-box'; box.style.cssText = 'border:1px solid #3a4a30;border-radius:3px;padding:4px 6px;margin-bottom:5px';
  const lb = document.createElement('label'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'cl-str-all'; cb.checked = !!clState.chordAllVerses;
  lb.style.cssText = 'display:flex;align-items:center;gap:6px;cursor:pointer;padding:2px 0';
  lb.title = 'Akkord, Lage und Akkordwechsel gleich in allen Strophen mit derselben Melodie ändern';
  lb.append(cb, 'Änderungen in allen ' + n + ' Strophen');
  cb.onchange = () => { clState.chordAllVerses = cb.checked; if (typeof gregScheduleAutosave === 'function') gregScheduleAutosave(); };
  box.appendChild(lb); m.appendChild(box);
  const add = (id, label, fn) => { mk(label, fn); const b = m.lastChild; b.id = id; box.appendChild(b); };
  const c = own.segs.length + own.brks.length;
  if (c) add('cl-str-copy', '⇉ Eigene Akkorde in die anderen übernehmen', () => {
    clStrCopyAll(clLast, clState, f); clRender(); gregGst('Orgel: eigene Akkorde dieser Strophe in ' + f.to.length + (f.to.length === 1 ? ' weitere Strophe' : ' weitere Strophen') + ' übernommen (↩ macht es rückgängig)');
  });
  if (own.lbs.length) add('cl-str-lines', '⇉ Zeilenumbrüche in die anderen übernehmen', () => { clStrCopyLines(clState, f); clRender(); gregGst('Orgel: Zeilenumbrüche in ' + f.to.length + ' weitere Strophen übernommen'); });
}
