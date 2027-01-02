// ── Ab Stelle abspielen ──
// Klick auf ▶| schaltet den Auswahlmodus ein; der nächste Klick auf eine
// Note startet dort. Choral: Wiedergabe ab dem angeklickten Eintrag (der
// aktive Abschnitt wird ab dort neu erzeugt, folgende Abschnitte danach).
// Orgel: Sprung an die Zeitposition der angeklickten Note.
function ntPlayPick(source) {
  if (ntPlay.pick === source) { ntPlay.pick = null; ntPlayPickUi(); ntPlayStatus(source, 'Abspielen ab Stelle abgebrochen.'); return; }
  ntPlayStop();
  ntPlay.pick = source; ntPlayPickUi();
  ntPlayStatus(source, 'Note anklicken, ab der abgespielt werden soll (nochmals ▶| = abbrechen)' + (source === 'greg' && window._gregMultiSection ? ' – bei mehreren Abschnitten zuerst den Abschnitt aktivieren' : ''));
}
function ntPlayPickUi() {
  document.querySelectorAll('.nt-pick-btn').forEach(b => {
    const on = ntPlay.pick === b.getAttribute('data-src');
    b.style.background = on ? '#c8a040' : ''; b.style.color = on ? '#000' : '';
  });
  const sc = document.getElementById('cl-score'); if (sc) sc.style.cursor = ntPlay.pick === 'cl' ? 'crosshair' : '';
}
function ntPlayStatus(source, msg) {
  const el = document.getElementById(source === 'cl' ? 'cl-status' : source === 'kl' ? 'kl-status' : 'greg-status');
  if (el) el.textContent = msg; else gregGst(msg);
}
// Choral: Klick auf Eintrag idx des aktiven Abschnitts
function ntPlayFromChoralEntry(idx) {
  ntPlay.pick = null; ntPlayPickUi();
  if (idx == null || idx < 0) { ntPlayStatus('greg', 'Keine Note getroffen – nochmals ▶| und auf eine Note klicken.'); return; }
  // letzter Schlüsselwechsel vor der Stelle gilt weiter
  let clef = gregClefVal, clefRaw = gregClefRaw || '';
  for (let k = 0; k < idx; k++) { const e = gregEntries[k]; const m = e && e.type === 'raw' && /^\(([cf]b?[1-5](?:@[cf]b?[1-5])?)\)$/.exec(e.gabc || ''); if (m) { clef = m[1]; clefRaw = ''; } }
  const body = gregEntriesToBody(gregEntries.slice(idx), clef, clefRaw);
  const nRaw = g => clParseGabc(g).rawNotes;
  let list = [{ gabc: body, si: gregActiveIdx, off: nRaw(gregBuildGABC()) - nRaw(body) }];   // off: Noten vor der Stelle (Mitlesen)
  if (window._gregMultiSection && gregSections.length > 1 && !(ntPlay.sec >= 0 && ntPlay.sec === gregActiveIdx)) {
    const all = clCollectGabc();
    list = list.concat(all.slice(gregActiveIdx + 1));
  }
  ntPlayToggle('greg', { list });
}
// Orgel: Klick im Notenbild
function ntPlayOrganPickHandler(ev) {
  if (ntPlay.pick !== 'cl') return;
  ev.stopPropagation();
  if (!/^touch/.test(ev.type)) ev.preventDefault(); // sonst kein click auf Touch-Geräten
  if (ev.type !== 'click') return;
  let g = ev.target && ev.target.closest ? ev.target.closest('.abcjs-note') : null;
  if (!g) {
    // Klick neben den Notenkopf: nächstgelegene Note (max. 30 px)
    let best = null, bd = 30;
    document.querySelectorAll('#cl-score .abcjs-note').forEach(n => {
      const r = n.getBoundingClientRect();
      const dx = Math.max(r.left - ev.clientX, 0, ev.clientX - r.right), dy = Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = n; }
    });
    g = best;
  }
  let hit = null;
  if (g) (window._clTuneObjs || []).forEach((t, ti) => (t.lines || []).forEach(line => (line.staff || []).forEach(sf => (sf.voices || []).forEach(v => v.forEach(el => {
    if (hit || el.el_type !== 'note' || el.rest || !el.abselem || !el.abselem.elemset) return;
    if (el.abselem.elemset.some(x => x === g || (x.contains && x.contains(g)) || (g.contains && g.contains(x)))) hit = { ti, el };
  })))));
  ntPlay.pick = null; ntPlayPickUi();
  if (!hit) { ntPlayStatus('cl', 'Keine Note getroffen – nochmals ▶| und auf eine Note klicken.'); return; }
  ntPlayToggle('cl', { tune: hit.ti, el: hit.el });
}
['click', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'pointerdown', 'pointerup'].forEach(tp =>
  document.addEventListener(tp, ev => { if (ntPlay && ntPlay.pick === 'cl' && ev.target && ev.target.closest && ev.target.closest('#cl-score')) ntPlayOrganPickHandler(ev); }, true));

function ntPlayToggle(source, from) {
  if (ntPlay.pick) { ntPlay.pick = null; ntPlayPickUi(); }
  if (!from && ntPlay.source === source && ntPlay.state === 'play') {
    try { ntPlay.synth.pause(); } catch (e) {}
    ntPlay.state = 'pause'; ntPlayUpdateButtons(); return;
  }
  if (!from && ntPlay.source === source && ntPlay.state === 'pause') {
    try { ntPlay.synth.resume(); } catch (e) {}
    ntPlay.state = 'play'; ntPlayUpdateButtons(); return;
  }
  ntPlayStop();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { gregGst('Wiedergabe wird von diesem Browser nicht unterstützt.'); return; }
  if (!ntPlay.ac || ntPlay.ac.state === 'closed') ntPlay.ac = new AC();
  try { ntPlay.ac.resume(); } catch (e) {}
  ntPlay.source = source; ntPlay.state = 'play'; ntPlayUpdateButtons();
  const token = ntPlay.token;
  clEnsureAbcjs(() => {
    if (token !== ntPlay.token) return;
    let tunes = [];
    if (source === 'kl') tunes = klPlayTunes(from);
    else if (source === 'cl') {
      tunes = (window._clTuneObjs || []).map(t => ({ obj: t, highlight: true }));
      // Automatisch erzeugte Fassung: gespielt wird genau der gedruckte Satz (dasselbe Modell), mit Atempausen und allen Strophen.
      // Von Hand bearbeiteter Notentext: abcjs liest ihn, wie er dasteht.
      if (!clState[clMK()]) {
        try {
          const pb = clBuild({ playRests: true }), gl = clCollectGabc(true);
          if (pb && pb.models.length === tunes.length) tunes = tunes.map((t, ti) => {
            const q = ntPlaySeq(pb.models[ti], gl[ti] ? gl[ti].gabc : '', t.obj);
            if (!q) return t;
            if (from && from.tune === ti && from.el) q.startAb = q.stelle(from.el);
            return { obj: t.obj, highlight: true, seq: q };
          });
        } catch (e) { console.warn('Wiedergabe aus dem Satz nicht möglich:', e); }
      }
      if (from && from.tune != null) {
        if (tunes[from.tune] && !tunes[from.tune].seq) tunes[from.tune].startChar = from.el.startChar;
        const vt = clVisIdx().indexOf(ntPlay.sec);
        tunes = (ntPlay.sec >= 0 && ntPlaySecCount() > 1 && from.tune === vt) ? [tunes[from.tune]] : tunes.slice(from.tune);
      } else if (ntPlay.sec >= 0 && ntPlaySecCount() > 1) {
        const vt = clVisIdx().indexOf(ntPlay.sec);
        tunes = tunes[vt] ? [tunes[vt]] : [];
      }
    } else {
      tunes = (window._ntUeben && ntUeMitOrgel()) ? ntUeOrgelTunes(from) : ntPlayChoralTunes(from);
    }
    if (!tunes.length) { gregGst('Keine Noten zum Abspielen.'); ntPlayStop(); return; }
    ntPlayRun(tunes, 0, token);
  });
}

// Choral einstimmig: je Abschnitt ein Stück, mit allen Strophen bzw. wiederholter Antiphon
function ntPlayChoralTunes(from) {
  const tunes = [];
  let list = from && from.list ? from.list : clCollectGabc();
  list = list.map((x, k) => {
    // Antiphon mit Versen: beim Stichwort die ganze Antiphon (Build 532); ab einer Stelle (off) nach dem ganzen Stück geplant
    const ap = ntAntPlan(k === 0 && x.off != null ? gregBuildGABC() : x.gabc);
    if (ap) { const s = ap.schreiben(x.off || 0); return Object.assign({}, x, { gabc: s.gabc, g0: x.gabc, antBack: s.back, antRaw: ap.raw }); }
    return Object.assign({}, x, { gabc: ntVerseExpandGabc(x.gabc, 'full'), g0: x.gabc });
  });
  if (!from && ntPlay.sec >= 0 && ntPlaySecCount() > 1) list = list[ntPlay.sec] ? [list[ntPlay.sec]] : [];
  if (!clHasNotes(list)) return tunes;
  const r = clGabcToAbc(list, { targetPc: null, octave: 0, accomp: false, charsPerLine: 400, playRests: true, flatToBar: (typeof clState === 'undefined' || clState.flatToBar !== false), starBar: typeof clState !== 'undefined' && !!clState.starBar });
  r.abc.split(/(?=^X:)/m).filter(x => x.trim()).forEach((part, k) => {
    const objs = ABCJS.renderAbc('*', part);
    if (objs && objs[0]) { const it = list[r.models[k] ? r.models[k].li : k] || {}; tunes.push({ obj: objs[0], highlight: true, choral: true, si: it.si || 0, scroll: 'greg-canvas-wrap', els: ntChoralFollow(objs[0], r.models[k], list) }); }
  });
  return tunes;
}

// Mitlesen im Choral (Build 506, Wunsch Matthias): gespielte Note → Notenköpfe im Choralbild. Jede Melodienote kennt ihre gedruckten Noten
// (src/srcN aus clParseGabc); im Bild zeichnet exsurge je Note genau ein <use>. Gesucht wird erst beim Spielen, damit ein Neuzeichnen
// (Zoom, Bearbeiten) nicht stört. Stimmt die Anzahl nicht überein, wird nichts markiert statt der falschen Note.
const NT_KEINE_NOTE = /^#(Mora|Flat|Natural|Sharp|.*Clef.*|.*Custos.*|.*Ictus.*|.*Episema.*|.*Brace.*|.*Accent.*|Virgula)$/i;
function ntChoralNoteEls(si) {
  const multi = window._gregMultiSection && gregSections.length > 1;
  const box = multi ? gregSections[si] && document.getElementById('greg-secbox-' + gregSections[si].id) : document.getElementById('greg-svg-wrap');
  const out = [];
  if (box) box.querySelectorAll('.chantLine .ChantNotationElement').forEach(g => {
    if (/Clef|Custos|Accidental|Bar\b/.test(g.getAttribute('class') || '')) return;
    let vor = '';
    g.querySelectorAll('use').forEach(u => {
      const h = u.getAttribute('xlink:href') || u.getAttribute('href') || '';
      if (!NT_KEINE_NOTE.test(h) && (h !== '#None' || /^#Porrectus\d/.test(vor))) out.push(u);   // leeres Zeichen: 2. Note des Porrectus, sonst Text ohne Noten
      vor = h;
    });
  });
  return out;
}
function ntChoralFollow(obj, model, list) {
  const it = model && list[model.li]; if (!it) return null;
  const mel = ntPlayMelody(obj), notes = [].concat(...model.lines.map(ln => [].concat(...ln.filter(u => u.kind === 'syl').map(u => u.notes))));
  if (!mel.length || mel.length !== notes.length) return null;
  // Strophen untereinander: ausgeschriebene Wiederholungen auf die eine gedruckte Zeile zurückrechnen
  const raw = g => clParseGabc(g).rawNotes, n0 = it.antBack ? it.antRaw : raw(it.g0), reps = it.antBack ? 1 : ntVerseReps(it.g0), off = it.antBack ? 0 : it.off || 0;
  let back = it.antBack || (k => k);
  if (reps > 1) { const s0 = raw(ntVerseExpandGabc(it.g0, 'prefix')), L = (raw(it.gabc) - n0) / (reps - 1); back = k => k < s0 ? k : k < s0 + reps * L ? s0 + (k - s0) % L : k - (reps - 1) * L; }
  const m = new Map(); mel.forEach((el, k) => m.set(el.startChar, notes[k]));
  const els = c => {
    const nt = m.get(c); if (!nt) return [];
    const all = ntChoralNoteEls(it.si || 0); if (all.length !== n0 + off) return [];
    const res = []; for (let q = 0; q < nt.srcN; q++) { let i = off + back(nt.src + q); res.push(all[i]); if (/#None$/.test(all[i].getAttribute('xlink:href') || '') && i) res.push(all[i - 1]); }   // Porrectus: zwei Noten in einem Zeichen
    return res;
  };
  els.folge = mel.map((el, k) => ({ c: el.startChar, i: off + back(notes[k].src) }));   // Spielfolge als Nummern der gedruckten Noten (Wechsel Choral ↔ Orgel beim Üben)
  return els;
}

// Ordnet die Noten einer Abspiel-Fassung (mit zusätzlichen Pausen) den
// Noten im sichtbaren Notenbild zu: gleiche Reihenfolge je Stimme, Pausen
// zählen nicht. Ergebnis: startChar (Abspiel-Fassung) -> SVG-Elemente.
function ntPlayMelody(obj) {
  const out = [];
  (obj.lines || []).forEach(line => {
    const sf = (line.staff || [])[0]; const v = sf && sf.voices && sf.voices[0];
    (v || []).forEach(el => {
      if (el.el_type !== 'note' || el.rest) return;
      const p = el.pitches && el.pitches[0];
      if (p && p.endTie) return; // Fortsetzung einer Bindung
      out.push(el);
    });
  });
  return out;
}
// Strophen (Text untereinander) zum Abspielen ausschreiben: der Bereich mit
// «Silbe|Strophe 2|…» wird für jede Strophe wiederholt. mode 'full' = ganzes
// Stück mit Wiederholungen, 'prefix' = nur der Teil vor den Strophen.
function ntVerseExpandGabc(g, mode) {
  const i = g.indexOf('%%'); const head = i >= 0 ? g.slice(0, i + 2) : ''; const body = i >= 0 ? g.slice(i + 2) : g;
  const re = /([^()]*)\(([^)]*)\)/g; const gs = []; let m;
  while ((m = re.exec(body))) gs.push({ s: m.index, e: re.lastIndex, t: m[1], n: m[2] });
  const vi = []; gs.forEach((x, k) => { if (x.t.indexOf('|') >= 0) vi.push(k); });
  if (!vi.length) return g;
  const f = vi[0], l = vi[vi.length - 1];
  let endG = l;
  // Kurzform unter dem ausgeschriebenen Kehrvers (Build 510): der ganze Kehrvers erklingt nach jeder Strophe
  { const p = gs[l].t.trim().split('|'), v = p.slice(1).filter(x => x.trim()), nz = x => gregVsNz(gregVsClean(x));
    if (gregVsShortRow(nz(p[0]), !!gs[l + 1] && !/^\s/.test(gs[l + 1].t), v.map(nz), v)) while (endG + 1 < gs.length && !/^::/.test(gs[endG + 1].n.trim()) && !/\|/.test(gs[endG + 1].t)) endG++; }
  for (let k = endG + 1; k < gs.length; k++) { if (gs[k].t.trim()) break; endG = k; }
  const a = gs[f].s, b = gs[endG].e;
  if (mode === 'prefix') return head + body.slice(0, a);
  const region = body.slice(a, b);
  const reps = 1 + vi.reduce((mx, k) => Math.max(mx, gs[k].t.split('|').length - 1), 0);
  const copies = [];
  for (let r = 0; r < reps; r++) copies.push(region.replace(/([^()]*)\(/g, (m0, t) => (t.indexOf('|') >= 0 ? (t.match(/^\s*/)[0] + (t.trim().split('|')[r] || '')) : t) + '('));
  return head + body.slice(0, a) + copies.join(' ') + body.slice(b);
}
function ntVerseReps(g) {
  let n = 1; (g.match(/([^()]*)\(/g) || []).forEach(t => { n = Math.max(n, t.split('|').length); }); return n;
}
// Notenbild der Orgel: zu jeder Melodienote alles, was dann klingt – auch vorher angeschlagene, noch gehaltene Unterstimmen
// (sonst sieht es so aus, als würden sie nicht gespielt). an = nur, was genau dort anschlägt.
function ntVisGroups(visObj) {
  const mel = ntPlayMelody(visObj), nr = new Map(mel.map((el, k) => [el.startChar, k])), out = mel.map(el => ({ an: (el.abselem && el.abselem.elemset) || [], els: (el.abselem && el.abselem.elemset) || [] }));
  let ev = []; try { ev = (new ABCJS.TimingCallbacks(visObj, { qpm: 60 }).noteTimings || []).filter(e => e.type === 'event'); } catch (e) {}
  const liegt = new Map(), stimme = el => (/abcjs-v(\d+)/.exec((el.getAttribute && el.getAttribute('class')) || '') || [])[1];
  ev.forEach(e => {
    const an = []; (e.elements || []).forEach(g => (g || []).forEach(x => an.push(x)));
    const neu = new Set(an.map(stimme)); neu.forEach(v => liegt.set(v, an.filter(x => stimme(x) === v)));
    const c = (e.startCharArray || [e.startChar]).find(x => nr.has(x)); if (c == null || !an.length) return;
    out[nr.get(c)] = { an, els: [].concat(...liegt.values()) };
  });
  return out;
}
// Spielfolge der Orgel (Build 511) direkt aus dem gedruckten Satz: Tonhöhen und Akkordwechsel sind genau die des Notenbilds. Vorher wurde für die
// Strophen ein ausgeschriebenes Stück neu harmonisiert – es klangen andere Akkorde an anderen Stellen, und eigene Akkordvorgaben fehlten.
// Zeiten in Achteln. Ergebnis: Spuren (S, A, T, B), Ereignisse {t, k: Melodienote im Bild, r: Strophe ab 0 oder -1}
function ntPlayOrder(model, gabc) {
  const items = []; let n0 = 0;
  model.lines.forEach(ln => ln.forEach(u => { if (u.kind === 'syl') u.notes.forEach(nt => items.push({ nt, k: n0++ })); else if (u.kind === 'bar') items.push({ u }); }));
  let reps = ntVerseReps(gabc), s0 = 0, L = 0;
  if (reps > 1) {
    const n = g => { try { return clParseGabc(g).events.filter(e => e.k === 'note').length; } catch (e) { return 0; } };
    s0 = n(ntVerseExpandGabc(gabc, 'prefix')); L = (n(ntVerseExpandGabc(gabc, 'full')) - n0) / (reps - 1);
    if (!(L > 0) || !Number.isInteger(L) || s0 + L > n0) reps = 1;
  }
  // Antiphon mit Versen: beim Stichwort erklingt die ganze Antiphon (Build 532)
  const ap = reps < 2 ? ntAntPlan(gabc) : null;
  if (ap && ap.parts[ap.parts.length - 1]) {
    const ab = k => { const i = items.findIndex(x => x.k === k); return i < 0 ? items.length : i; }, out = [];
    const l = ap.parts.filter(x => x.eb > x.ea);
    l.forEach((pt, pi) => items.slice(ab(pt.ea), ab(pt.eb)).forEach((x, i) => out.push(Object.assign({ r: -1, neu: i === 0, weiter: pi < l.length - 1, stich: i === 0 ? pt.stich : null }, x))));
    if (Math.max(...l.map(x => x.eb)) <= n0) return out;
  }
  if (reps < 2) return items.map(x => Object.assign({ r: -1 }, x));
  const a = items.findIndex(x => x.k === s0); let b = items.findIndex(x => x.k === s0 + L); if (b < 0) b = items.length;
  const out = items.slice(0, a).map(x => Object.assign({ r: -1 }, x));
  for (let r = 0; r < reps; r++) items.slice(a, b).forEach((x, i) => out.push(Object.assign({ r, neu: i === 0, weiter: r < reps - 1 }, x)));
  return out.concat(items.slice(b).map((x, i) => Object.assign({ r: -1, neu: i === 0 }, x)));
}
function ntPlaySeq(model, gabc, visObj) {
  const tr = { S: [], A: [], T: [], B: [] }, events = [], statt = [], offen = {}, VS = ['A', 'T', 'B']; let t = 0, seg = null;
  const dehnen = d => { if (tr.S.length) tr.S[tr.S.length - 1].end += d; VS.forEach(v => { if (offen[v]) offen[v].end += d; }); t += d; };
  ntPlayOrder(model, gabc).forEach(x => {
    if (x.u) {
      const u = x.u;
      if (!u.final) t += u._held ? (u._rest || 0) : (({ minima: 2, minor: 2, maior: 2 })[u.t] || 3);
      else if (x.weiter) { dehnen(2); t += 1; }   // Schlussstrich, danach folgt noch eine Strophe: wie ein ganzer Strich im Stück
      return;
    }
    const nt = x.nt, sg = nt._seg; if (x.neu) seg = null; if (x.stich) statt.push([x.stich[0], x.stich[1], t]);
    if (sg !== seg) VS.forEach(v => {
      const p = sg && sg.voicing && sg.voicing[v], q = seg && seg.voicing && seg.voicing[v];
      if (p && q && offen[v] && seg.next === sg && seg.tieNext && p.D === q.D && p.alt === q.alt) return;   // übergebunden: klingt weiter
      offen[v] = null; if (p) tr[v].push(offen[v] = { pitch: clSemi(p.D, p.alt) + 12, start: t, end: t });
    });
    seg = sg; events.push({ t, k: x.k, r: x.r });
    tr.S.push({ pitch: clSemi(nt.pitch.D, nt.pitch.alt) + 12, start: t, end: t + nt.dur }); t += nt.dur;
    VS.forEach(v => { if (offen[v]) offen[v].end = t; });
  });
  if (!events.length) return null;
  const V = visObj ? ntPlayMelody(visObj) : [], G = visObj ? ntVisGroups(visObj) : [];
  const abK = k => { const e = events.find(x => x.k === k), z = statt.find(x => k >= x[0] && k < x[1]); return z ? z[2] : e ? e.t : 0; };   // Note eines Stichworts: dort beginnt die Antiphon
  return { tracks: ['S'].concat(VS).map(v => tr[v]).filter(l => l.length), total: t, events, els: G, abK,
    // angeklickte Note (auch Unterstimme) → Zeit der Melodienote, mit der sie anschlägt
    stelle: el => {
      const hat = els => el.abselem && el.abselem.elemset.some(e => els.indexOf(e) >= 0); let k = V.indexOf(el); if (k < 0) k = G.findIndex(g => hat(g.an));
      return abK(k);
    } };
}
// Markierung: Notenköpfe ganz, vom Liedtext nur die Zeile der gespielten Strophe (Wunsch Matthias). Hat die Zeile hier keinen Text
// (Kehrvers einmal ausgeschrieben, «Amen» nach den Strophen), gilt die erste Zeile mit Text.
function ntPlayMark(els, r) {
  ntClearHighlight();
  els.forEach(el => {
    if (!el || !el.classList) return;
    el.classList.add('nt-playing');
    const ly = el.matches && el.matches('text.abcjs-lyric') ? [el] : el.querySelectorAll ? [...el.querySelectorAll('text.abcjs-lyric')] : [];
    ly.forEach(tx => {
      const z = [...tx.querySelectorAll('tspan')], voll = z.filter(s => (s.textContent || '').replace(/[\s\u00a0*]/g, ''));
      if (z.length < 2) return;
      const s = r >= 0 && z[r] && voll.indexOf(z[r]) >= 0 ? z[r] : voll[0];
      el.classList.add('nt-zeile'); if (s) s.classList.add('nt-playing');
    });
  });
}

// Anfangston: erster Ton des Stücks (Choral) bzw. erster Akkord samt
// Melodieton (Orgel mit Begleitsatz) in der eingestellten Tonart, ca. 2 s lang.
function ntPlayStartTone(src) {
  if (src === 'kl') { const c = klStartTone(); if (c) ntPlayTone(c); return; }
  let list = []; try { list = clCollectGabc(); } catch (e) {}
  if (!list.length || !clHasNotes(list)) { gregGst('Keine Noten vorhanden.'); return; }
  const multi = list.length > 1;
  let k = ntPlay.sec >= 0 && ntPlay.sec < list.length ? ntPlay.sec : 0;
  if (src === 'greg' && multi && ntPlay.sec < 0 && typeof gregActiveIdx !== 'undefined') k = gregActiveIdx;
  let model = null;
  try {
    if (src === 'cl' && !clState[clMK()]) { const r = clBuild(); const vk = clVisIdx().indexOf(k); model = r && r.models[vk >= 0 ? vk : 0]; }
    else { const r = clGabcToAbc([list[k]], { targetPc: null, octave: 0, accomp: false, charsPerLine: 400, flatToBar: clState.flatToBar !== false, starBar: !!clState.starBar }); model = r && r.models[0]; }
  } catch (e) { console.warn(e); }
  let first = null;
  (model && model.lines || []).some(ln => ln.some(u => { if (u.kind === 'syl' && u.notes && u.notes.length) { first = u.notes[0]; return true; } return false; }));
  if (!first) { gregGst('Anfangston nicht ermittelbar.'); return; }
  const pitches = [clAbcPitch(first.pitch.D, first.pitch.alt, true)];
  const vc = src === 'cl' && clState.accomp && first._seg && first._seg.voicing;
  if (vc) ['A', 'T', 'B'].forEach(v => { if (vc[v]) pitches.push(clAbcPitch(vc[v].D, vc[v].alt, true)); });
  ntPlayTone(pitches.length > 1 ? '[' + pitches.join('') + ']' : pitches[0], src === 'greg', src === 'greg' && window._ntUeben && ntUeMitOrgel() ? ntUeOrgelLage() : 0);
}
function ntPlayTone(notes, choral, plus) {
  const abc = 'X:1\nM:none\nL:1/8\nK:C\n' + notes + '6|]\n';
  ntPlayStop();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { gregGst('Wiedergabe wird von diesem Browser nicht unterstützt.'); return; }
  if (!ntPlay.ac || ntPlay.ac.state === 'closed') ntPlay.ac = new AC();
  try { ntPlay.ac.resume(); } catch (e) {}
  ntPlay.source = 'tone'; ntPlay.state = 'play';
  const token = ntPlay.token;
  clEnsureAbcjs(() => {
    if (token !== ntPlay.token) return;
    const objs = ABCJS.renderAbc('*', abc);
    if (objs && objs[0]) ntPlayRun([{ obj: objs[0], highlight: false, choral, plus: plus || 0 }], 0, token);
  });
}
// Mitlesen: gespielte Zeile im sichtbaren Bereich halten
function ntPlayFollow(id) {
  const w = document.getElementById(id), el = w && w.querySelector('.nt-playing'); if (!el) return;
  const r = el.getBoundingClientRect(), b = w.getBoundingClientRect();
  if (r.top < b.top + 20 || r.bottom > b.bottom - Math.min(150, b.height / 3)) {
    if (Date.now() - (w._ntScroll || 0) < 500) return;   // laufendes sanftes Scrollen nicht bei jeder Note neu beginnen
    w._ntScroll = Date.now(); w.scrollTo({ top: w.scrollTop + r.top - b.top - 90, behavior: 'smooth' });
  }
}
// Spuren in ganzen Noten (wie abcjs) und Sekunden je ganzer Note
function ntPlayTracks(tune, qpm, program, instr) {
  const vol = ntPlayVol(instr);
  if (tune.seq) return { sek: 240 / qpm, total: tune.seq.total / 8, tracks: tune.seq.tracks.map((l, i) => l.map(n => ({ pitch: n.pitch, start: n.start / 8, end: n.end / 8, volume: vol[i ? 1 : 0] }))) };
  const f = tune.obj.setUpAudio({ program, qpm, voicesOff: tune.voicesOff }), m = tune.obj.getMeterFraction() || {};
  const sek = tune.obj.millisecondsPerMeasure(f.tempo) / 1000 / (m.den ? m.num / m.den : 1);
  return { sek, total: f.totalDuration, tracks: f.tracks.map((l, i) => l.filter(e => e.cmd === 'note' && e.duration > 0 && e.volume !== 0).map(e => ({ pitch: e.pitch, start: e.start, end: e.start + e.duration - Math.min(e.gap || 0, e.duration * 2 / 3), volume: tune.takt ? e.volume : vol[i ? 1 : 0], cents: e.cents }))) };
}
// ab: Anteil der Gesamtdauer (0–1), ab dem gespielt wird – beim Fortsetzen mit geändertem Tempo, Klang oder Ton (ntPlayNeu)
function ntPlayRun(tunes, i, token, ab) {
  if (token !== ntPlay.token) return;
  const lauf = ntPlay.lauf = { tunes, i, token, ab: ab == null ? null : ab, total: 0 };
  if (i >= tunes.length) { ntPlayStop(); gregGst('Wiedergabe beendet.'); return; }
  const pref = ntPlayPrefs(), tune = tunes[i], program = ntPlayProgram(pref.instr), ton = tune.choral ? ntChoralTon() : tune.orgel ? ntChoralTon() - ntChoralOrgelTon() : 0, hub = ton + (tune.plus || 0);
  const qpm = tune.qpm || Math.max(20, Math.round(pref.tempo / 2)); // Tempo-Angabe in Achteln/min (Klassisch: Viertel, je Stück)
  gregGst('Lade Klänge …');
  let startSec = 0;
  const vorbereiten = () => {
    const x = ntPlayTracks(tune, qpm, program, pref.instr); ntLegato(x.tracks, qpm, program);
    // «Orgel – sanft»: Samples einer echten Pfeifenorgel (VSCO 2 CE, leise Registrierung), aufbereitet in sf/ (siehe sf/LIESMICH.txt)
    const eigen = pref.instr === 1074, laut = (eigen ? 1 : 3) / 96, notes = [].concat(...x.tracks).map(n => ({ t: n.start * x.sek, d: (n.end - n.start) * x.sek, pitch: n.pitch + hub, v: n.volume * laut, cents: n.cents }));
    let events = [];
    if (tune.seq) {
      const ach = x.sek / 8; startSec = (tune.seq.startAb || 0) * ach;
      if (tune.highlight) events = tune.seq.events.map((e, j) => ({ t: e.t * ach, fn: () => { lauf.j = j; if (tune.els) { ntPlayMark(tune.els(e.k), e.r); if (tune.scroll) ntPlayFollow(tune.scroll); } else ntPlayMark((tune.seq.els[e.k] || {}).els || [], e.r); } }));
    } else {
      const tm = (new ABCJS.TimingCallbacks(tune.obj, { qpm }).noteTimings || []).filter(e => e.type === 'event');
      if (tune.startChar != null) { const e = tm.find(e => (e.startCharArray || [e.startChar]).indexOf(tune.startChar) >= 0); if (e) startSec = Math.max(0, e.milliseconds / 1000); }
      if (tune.highlight && tune.els !== null) events = tm.map(e => ({ t: e.milliseconds / 1000, fn: () => {
        if (tune.els) {
          const cs = e.startCharArray || [e.startChar], els = [].concat(...cs.map(c => tune.els(c))), j = (tune.els.folge || []).findIndex(x => cs.indexOf(x.c) >= 0); if (j >= 0) lauf.j = j;
          if (!els.length) return;   // gehaltene Pause: Markierung stehen lassen
          ntClearHighlight(); els.forEach(el => el.classList.add('nt-playing'));
        } else { ntClearHighlight(); (e.elements || []).forEach(g => (g || []).forEach(el => { if (el && el.classList) el.classList.add('nt-playing'); })); }
        if (tune.scroll) ntPlayFollow(tune.scroll);
      } }));
    }
    lauf.total = x.total * x.sek; if (ab != null) startSec = ab * lauf.total;
    if (lauf.j == null && tune.start != null && ab == null) lauf.j = tune.start;
    return ntSynthMake({ ac: ntPlay.ac, notes, events, program, url: eigen ? new URL('sf/', location.href).href : NT_SF_URL, total: x.total * x.sek,
      fade: eigen ? 0.15 : pref.instr >= 1000 ? 0.05 : 0.2, onEnded: () => { if (token === ntPlay.token) { ntClearHighlight(); ntPlayRun(tunes, i + 1, token); } } });
  };
  let synth;
  Promise.resolve().then(() => { synth = vorbereiten(); return synth.laden(); }).then(() => {
    if (token !== ntPlay.token) return;
    ntPlay.synth = synth; synth.start(startSec);
    if (ntPlay.state === 'pause') synth.pause();   // schon beim Laden auf Pause gedrückt
    gregGst('Wiedergabe' + (tunes.length > 1 ? ' (Abschnitt ' + (i + 1) + ' von ' + tunes.length + ')' : '') + ' – ' + ((NT_INSTRUMENTS.find(x => x.p === pref.instr) || {}).n || '') + ', ' + (tune.what || '♪ = ' + pref.tempo) + (ton ? ', Tonhöhe ' + ntTonZahl(ton) : '') + (synth.fehlend ? ' (' + synth.fehlend + ' Klänge nicht geladen, durch Nachbartöne ersetzt)' : ''));
  }).catch(err => {
    if (token !== ntPlay.token) return;
    gregGst('Wiedergabe nicht möglich: ' + (err && err.message ? err.message : err) + ' (Klänge werden beim ersten Mal aus dem Internet geladen)');
    ntPlayStop();
  });
}
