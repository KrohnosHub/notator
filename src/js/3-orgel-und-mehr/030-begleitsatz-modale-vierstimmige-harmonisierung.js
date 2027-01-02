// ── 6. Begleitsatz: modale, vierstimmige Harmonisierung ────────────
// Regeln (modale Choralbegleitung, vgl. Solesmes/Nova Organi Harmonia):
//  - nur leitereigene Dur-/Molldreiklänge (keine verminderten/übermässigen,
//    keine Leittonalterationen); ein b der Melodie gilt auch für den Satz
//  - Akkordwechsel nur an Schwerpunkten: Wortanfang, Beginn eines Melismas,
//    nach einem Trennstrich/Atemzeichen, spätestens alle 8 Pulse
//  - der Akkord muss den ersten Melodieton des Abschnitts enthalten; übrige
//    Melodietöne dürfen Durchgänge sein (lange Töne sollten passen)
//  - Schlussakkord auf der Finalis in Grundstellung, Phrasenschlüsse in
//    Grundstellung, Sextakkorde sonst sparsam
//  - Stimmführung: kleinste Bewegung, keine Stimmkreuzung, Alt immer unter
//    der Melodie, Abstände S–A/A–T höchstens Oktave, keine Quint-/
//    Oktavparallelen; liegende Töne werden übergebunden
//  - Schlussformel nach Nova Organi Harmonia (Build 401, Auswertung in
//    docs/begleitsatz-regelwerk.md, Abschnitt 8): vor dem Schlussakkord
//    Quartvorhalt 4–3 in einer Mittelstimme, davor bevorzugt der Moll-
//    Septakkord der 5. Stufe (Septime bleibt als Vorhalt liegen); nie
//    Leittonalteration. Phrygische Schlüsse (Modus III/IV): Moll-Akkord eine
//    Quarte über der Finalis (Finalis = Quinte)
//  - Spielbarkeit: ohne Pedal linke Hand höchstens Dezime (über Oktave nur
//    ausnahmsweise), rechte Hand möglichst Oktave; kein Querstand
// Optimierung per dynamischer Programmierung über alle Abschnitte.
const CL_DE_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
function clSemi(D, alt) { return Math.floor(D / 7) * 12 + CL_NAT_PC[clMod(D, 7)] + alt; }
function clGermanNote(step, alt) {
  step = clMod(step, 7);
  const b = CL_DE_NAMES[step];
  if (alt === 0) return b;
  if (alt > 0) return b + 'is'.repeat(alt);
  if (alt === -1) return step === 6 ? 'B' : step === 2 ? 'Es' : step === 5 ? 'As' : b + 'es';
  return b + 'eses';
}
function clChordName(ch) {
  const n = clGermanNote(ch.root, ch.alts[0]);
  if (ch.kind === 'sus') return n + ' (Quartvorhalt)';
  if (ch.kind === 'org') return n + '⁷ über ' + clGermanNote(ch.steps[3], ch.alts[3]);
  if (ch.kind === '7' && !ch.minor) return n + '⁷';
  return (ch.minor ? n.toLowerCase() + '-Moll' : n + '-Dur') + (ch.kind === '7' ? '⁷' : '');
}

// Akkordkandidaten eines Abschnitts (Dreiklang auf jeder Stufe der lokalen Leiter)
function clSegChords(seg, keyAlt, onlyFirst) {
  // Lokale Leiter: Vorzeichnung + Alterationen der Melodie in diesem Abschnitt;
  // der erste (tragende) Melodieton hat Vorrang (z.B. H und B im selben Abschnitt).
  const scale = keyAlt.slice();
  if (!onlyFirst) seg.notes.forEach(n => { scale[clMod(n.pitch.D, 7)] = n.pitch.alt; });
  // tragender Ton: sonst der erste, im Schlussabschnitt der letzte (seg.anc) –
  // ein Schluss wie «a g» wird als Vorhalt über dem Schlussakkord begleitet
  const s0 = seg.notes[seg.anc || 0].pitch;
  scale[clMod(s0.D, 7)] = s0.alt;
  const out = [];
  for (let r = 0; r < 7; r++) {
    const steps = [r, clMod(r + 2, 7), clMod(r + 4, 7)];
    const alts = steps.map(st => scale[st]);
    const pcs = steps.map((st, i) => clPcOf(st, alts[i]));
    const third = clMod(pcs[1] - pcs[0], 12), fifth = clMod(pcs[2] - pcs[0], 12);
    if (fifth !== 7 || (third !== 3 && third !== 4)) continue;
    if (!pcs.includes(clPcOf(clMod(s0.D, 7), s0.alt))) continue;
    out.push({ root: r, steps, alts, pcs, minor: third === 3 });
  }
  if (!out.length && !onlyFirst) return clSegChords(seg, keyAlt, true);
  return out;
}

// Zusatzakkorde der Schlussformel (leitereigen, nur Grundstellung):
//  'sus' = Grundton–Quarte–Quinte (Quartvorhalt vor dem Schlussakkord),
//  '7'   = Moll-Septakkord. need = Pflichttöne, dis = dissonanter Ton (wird
//  nicht verdoppelt, liegt nie in der Melodie und löst sich abwärts auf).
function clCadenceChord(seg, keyAlt, root, kind) {
  const scale = keyAlt.slice();
  seg.notes.forEach(n => { scale[clMod(n.pitch.D, 7)] = n.pitch.alt; });
  const steps = (kind === 'sus' ? [0, 3, 4] : [0, 2, 4, 6]).map(x => clMod(root + x, 7));
  const alts = steps.map(st => scale[st]);
  const pcs = steps.map((st, i) => clPcOf(st, alts[i]));
  const iv = pcs.map(x => clMod(x - pcs[0], 12)).join();
  if (iv !== (kind === 'sus' ? '0,5,7' : '0,3,7,10')) return null;
  const dis = kind === 'sus' ? 1 : 3;
  const s0 = seg.notes[0].pitch, s0pc = clPcOf(clMod(s0.D, 7), s0.alt);
  if (!pcs.includes(s0pc) || s0pc === pcs[dis]) return null;
  return { root: steps[0], steps, alts, pcs, minor: kind === '7', kind, dis, need: kind === 'sus' ? [0, 1] : [0, 1, 3] };
}

// opt.pedal: Bass im Pedal -> Tenor darf bis zur Duodezime über dem Bass liegen
function clVoicings(seg, ch, inv, opt, relaxed) {
  const pedal = !!(opt && opt.pedal);
  const melS = seg.notes.map(n => clSemi(n.pitch.D, n.pitch.alt));
  const anc = seg.notes[seg.anc || 0].pitch;
  const s0 = melS[seg.anc || 0], minMel = Math.min(...melS), maxMel = Math.max(...melS);
  const need = ch.need || [0, 1];
  const tone = D => { const st = clMod(D, 7); const i = ch.steps.indexOf(st); return i < 0 ? null : { D, alt: ch.alts[i], i, s: clSemi(D, ch.alts[i]) }; };
  const bassStep = ch.steps[ch.kind === 'org' ? 3 : inv];
  const res = [];
  const sIdx = ch.pcs.indexOf(clPcOf(clMod(anc.D, 7), anc.alt));
  for (let bD = 14; bD <= 29; bD++) {
    if (clMod(bD, 7) !== bassStep) continue;
    const B = tone(bD); if (!B) continue;
    for (let tD = 19; tD <= 33; tD++) {
      const T = tone(tD); if (!T || T.s <= B.s || T.s - B.s > 19) continue;
      for (let aD = 23; aD <= 38; aD++) {
        const A = tone(aD); if (!A || A.s <= T.s || A.s - T.s > 12) continue;
        if (A.s >= minMel || s0 - A.s > 12) continue;
        const idx = [sIdx, A.i, T.i, B.i];
        if (need.some(x => !idx.includes(x))) continue;
        if (ch.dis != null && idx.filter(x => x === ch.dis).length > 1) continue;
        let c = 0;
        if (!ch.kind && !idx.includes(2)) c += 0.8;
        if (ch.kind !== 'sus' && idx.filter(x => x === 1).length > 1) c += 1.5;
        // Griffweite: linke Hand (ohne Pedal) Oktave, Dezime nur ausnahmsweise;
        // rechte Hand: höchster Melodieton des Abschnitts über dem Alt
        const lh = T.s - B.s;
        if (!pedal) { if (lh > 16 && !relaxed) continue; if (lh > 12) c += 1 + 0.15 * (lh - 12); }
        if (maxMel - A.s > 12) c += (globalThis._clKGriffR ?? 1) + 0.25 * (maxMel - A.s - 12);   // rechte Hand über Oktave (Regelwerk 3.6; Grundkosten seit Build 455)
        c += 0.04 * Math.abs(s0 - A.s - 5);
        c += 0.02 * Math.abs(T.s - (A.s + B.s) / 2);
        res.push({ A, T, B, c });
      }
    }
  }
  // ohne Pedal keine spielbare Lage -> Griffweite ausnahmsweise freigeben
  if (!res.length && !pedal && !relaxed) return clVoicings(seg, ch, inv, opt, true);
  res.sort((a, b) => a.c - b.c);
  // mehr Kandidaten, damit die Stimmführung (Übergangskosten) wählen kann
  return res.slice(0, 24);
}

// Akkord über einen Zeilenwechsel (Build 538): für das Notenbild je Zeile ein Teil, mit Bindebogen verbunden. nt._low = Teil, der an dieser Note beginnt.
// Nach dem Dehnen für die Wiedergabe aufrufen (Dauer = Summe der Noten).
function clLowParts(segs) {
  const parts = [];
  segs.forEach(sg => {
    let p = null;
    sg.notes.forEach(nt => {
      if (!p || p.li !== nt._li) { p = { key: sg.key, voicing: sg.voicing, pulses: 0, li: nt._li, sg }; nt._low = p; parts.push(p); } else nt._low = null;
      p.pulses += nt.dur;
    });
  });
  parts.forEach((p, i) => { p.next = parts[i + 1]; p.tieNext = !!p.next && (p.next.sg === p.sg || !!p.sg.tieNext); });
}

// Stimmen-Kopf des Begleitsatzes: 2 Systeme (Manual) oder Orgelsatz mit Pedal
function clAbcScoreHeader(pedal) {
  return pedal
    ? '%%score {(S A) | T} B\nV:S clef=treble stem=up\nV:A clef=treble stem=down\nV:T clef=bass\nV:B clef=bass nm="Ped."\n'
    : '%%score {(S A) | (T B)}\nV:S clef=treble stem=up\nV:A clef=treble stem=down\nV:T clef=bass stem=up\nV:B clef=bass stem=down\n';
}
// Vorgabe zu einem Abschnitt: aktueller Schlüssel, sonst frühere Schlüsselformen
function clOvLookup(ovs, sg) {
  if (!ovs || !sg) return undefined;
  if (ovs[sg.key] != null) return ovs[sg.key];
  for (const k of (sg.legacyKeys || [])) if (ovs[k] != null) return ovs[k];
  return undefined;
}
// Akkord-Vorgabe lesen: alte Form = Zahl (Stufe), neu {d: Stufe|null, i: 0|1|null}
function clOvParse(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'number') return { d: v, i: null };
  if (typeof v === 'object') return { d: v.d != null ? v.d : null, i: v.i != null ? v.i : null, x: v.x || null };
  return null;
}
// ── Rezitation und Psalmtöne (Build 490, Entscheid Matthias 23.12.2026: NOH als Hauptreferenz, Solesmes nur für Psalmtöne) ──
// Grundlage: H. Potiron, Treatise on the Accompaniment of Gregorian Chant (1933), S. 146–153; Einzelheiten und Abgrenzung in
// docs/begleitsatz-regelwerk.md, Abschnitt 11. Kurz: Auf dem Rezitationston liegt der Akkord; zum Schluss der Halbvers-Kadenz hin
// wechselt er bei daktylischem Ende («Dó-mi-nus») auf dem letzten Akzent, bei spondeischem («tu-ó-rum») eine Silbe davor.
// Nach Strichen und Atemzeichen wechselt der Akkord weiterhin (Entscheid 4 von Matthias).
const CL_REC_MIN = 5;                    // ab so vielen gleichen Einzeltönen in Folge gilt es als Rezitation
const CL_TONUS = { 1: [1, 5], 2: [1, 3], 3: [2, 0], 4: [2, 5], 5: [3, 0], 6: [3, 5], 7: [4, 1], 8: [4, 0] };   // Modus → [Finalis, Rezitationston] als Stufe
// Modus aus «mode:» bzw. der Annotation («8 G», «VIII», «1.»)
function clModeNumber(parsed) {
  const R = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
  for (const t of [parsed.mode, parsed.annotation]) {
    const m = /^\s*(?:([1-8])(?!\d)|(VIII|VII|VI|IV|V|III|II|I)(?![A-Za-z]))/.exec(String(t || ''));
    if (m) return m[1] ? +m[1] : R[m[2]];
  }
  return 0;
}
// Akzentsilbe eines Worts: gesetzter Akzent, sonst vorletzte Silbe; -1 bei Einsilbern
function clAccentIdx(syls) {
  if (syls.length < 2) return -1;
  for (let i = syls.length - 1; i >= 0; i--) if (/[\u0301]/.test(String(syls[i]).normalize('NFD'))) return i;
  return syls.length - 2;
}
// Markiert Rezitationen in den Silben-Einheiten: _recHold (kein Wechsel innerhalb), _recStart, _tail (Kadenz danach), _recCh (Wechsel vor dem Schluss).
// Gibt je Phrase mit Rezitation deren Ton (Choral-Tonhöhe) zurück.
function clMarkRecitation(flat) {
  const tones = [], phrases = [[]];
  flat.forEach(u => { if (u.kind === 'bar') phrases.push([]); else if (u.kind === 'syl') phrases[phrases.length - 1].push(u); });
  phrases.forEach(ph => {
    let end = -1, tone = null;
    for (let i = 0; i < ph.length;) {
      const same = u => u.notes.length === 1 && !u.notes[0].liq && u.notes[0].oD === ph[i].notes[0].oD && u.notes[0].pitch.alt === ph[i].notes[0].pitch.alt;
      let j = i; while (j < ph.length && ph[i].notes.length === 1 && same(ph[j])) j++;
      if (j - i >= CL_REC_MIN) { ph.slice(i, j).forEach((u, k) => { u.notes[0][k ? '_recHold' : '_recStart'] = true; }); end = j; tone = ph[i].notes[0].oD; }
      i = Math.max(j, i + 1);
    }
    if (end < 0) return;
    tones.push(tone);
    ph.slice(end).forEach(u => u.notes.forEach(n => { n._tail = true; }));
    // letztes Wort der Phrase und sein Akzent
    let w = ph.length - 1; while (w > 0 && ph[w - 1].hyphen) w--;
    const word = ph.slice(w), a = clAccentIdx(word.map(u => u.text || ''));
    if (a < 0) return;
    const pt = w + a - (word.length - 1 - a >= 2 ? 0 : 1);     // Daktylus: Akzent, Spondeus: Silbe davor
    if (pt > 0 && ph[pt] && !ph[pt].notes[0]._recStart) ph[pt].notes[0]._recCh = true;
  });
  return tones;
}
// segs: [{notes:[{pitch,dur}], pulses, endBar, final, key}]
// ctx: {keyAlt, finalisStep, overrides:{key: degree}}
// Beliebiger Dur-/Moll-Dreiklang (freie Akkordwahl): Grundton als Stufe +
// Tonhöhenklasse, Terz/Quinte richtig benannt (z.B. B-Dur = B–D–F)
// kind (Build 502, Wunsch Matthias, Sanctus VIII): '7' Septakkord (kleine Septime), 'sus' Quartvorhalt (Quarte statt Terz),
// 'org' Septakkord ohne Terz über dem liegenden Grundton des Folgeakkords (C–B über F, NOH-Lösung im Sanctus VIII)
// Automatische Septakkorde im Phrasen-Innern (Build 522, Entscheid Matthias 29.12.2026: versuchsweise aus). Schlussformeln und von Hand
// gewählte Septakkorde sind davon nicht betroffen. Zurück: true, dann tests/begleitsatz.test.js --update
const CL_SEPT_INNEN = false;
const CL_KINDS = { '7': { st: [0, 2, 4, 6], need: [0, 1, 3], dis: 3 }, sus: { st: [0, 3, 4], need: [0, 1], dis: 1 }, org: { st: [0, 4, 6, 3], need: [0, 2, 3], dis: 2 } };
function clMakeChord(rootStep, rootPc, minor, kind) {
  const k = Object.prototype.hasOwnProperty.call(CL_KINDS, kind) ? CL_KINDS[kind] : null;
  const semi = { 0: 0, 2: minor ? 3 : 4, 3: 5, 4: 7, 6: 10 };
  const st = k ? k.st : [0, 2, 4];
  const steps = st.map(x => clMod(rootStep + x, 7)), pcs = st.map(x => clMod(rootPc + semi[x], 12));
  const alts = steps.map((x, i) => { let a = clMod(pcs[i] - CL_NAT_PC[x], 12); if (a > 6) a -= 12; return a; });
  const ch = { root: steps[0], steps, alts, pcs, minor: !!minor, free: true };
  return k ? Object.assign(ch, { kind, dis: k.dis, need: k.need, bonus: 0, chosen: true }) : ch;
}
// Halbschluss (Modus V/VI): Zusatzkosten für den Moll-Akkord der 3. Stufe, für andere Akkorde und für einen Neubeginn ohne Finalis-Akkord
const CL_HALB = { terz: 1.5, sonst: 4, danach: 2 };
// Teilschlüsse im Modus IV (Build 514, Meldung Matthias, Credo I; NOH-Auszählung Credo I und II, Regelwerk Abschnitt 14).
// Schlusston → Grundton des Akkords, je als Abstand zur Finalis (untransponiert: 0 = E, 2 = G, 3 = A, 6 = D) mit Zusatzkosten; alles andere: sonst
const CL_PHRYG = { 0: { 3: 0, 5: 0 }, 2: { 5: 0 }, 3: { 3: 0, 1: 0.8, 6: 1.5 }, 6: { 6: 0 }, sonst: 4, moll: 0.4, h: 3, stufe: 3, strich: 2.5 };
function clHarmonize(segs, ctx) {
  if (!segs.length) return;
  // Schlussakkord: Finalis-Akkord; phrygisch (Halbton über der Finalis, Modus
  // III/IV): Moll-Akkord eine Quarte höher, die Finalis ist dessen Quinte.
  const fS = ctx.finalisStep, nLast = segs.length - 1;
  const phryg = clMod(clPcOf(clMod(fS + 1, 7), ctx.keyAlt[clMod(fS + 1, 7)]) - clPcOf(fS, ctx.keyAlt[fS]), 12) === 1;
  let finalRoot = phryg ? clMod(fS + 3, 7) : fS;
  // Letzte Note nicht auf der Finalis (Psalmton, wiederholter Anfang; Build 536): Der Schlussakkord enthält sie, sonst steht er auf ihr
  const lS = clMod(segs[nLast].notes[segs[nLast].notes.length - 1].pitch.D, 7);
  const lastRoot = lS === fS || [finalRoot, clMod(finalRoot + 2, 7), clMod(finalRoot + 4, 7)].includes(lS) ? null : lS;
  // Psalmton mit Differenz ausserhalb der Finalis («1 f», «7 b», «5 a»): Finalis-Akkord des Modus, wenn der Schlusston darin liegt
  // (NOH-Beleg Gaudeamus: Schluss auf F → d-Moll, Regelwerk Abschnitt 8); sonst wie bisher Akkord auf dem Schlusston
  if (ctx.tonus) {
    const f = ctx.tonus.finStep, r = ctx.tonus.phryg ? clMod(f + 3, 7) : f;
    if ([r, clMod(r + 2, 7), clMod(r + 4, 7)].includes(fS)) finalRoot = r;
  }
  ctx.finalRoot = finalRoot;
  const endRoot = lastRoot == null ? finalRoot : lastRoot;
  // Modus V/VI (übermässige Quarte über der Finalis): die NOH harmonisiert mit b
  // (4. Stufe als Dur-Akkord), solange die Melodie das h nicht selbst bringt
  const lyd = !!ctx.bVar && clMod(fS + 3, 7) === ctx.bVar.step && clMod(clPcOf(ctx.bVar.step, ctx.keyAlt[ctx.bVar.step]) - clPcOf(fS, ctx.keyAlt[fS]), 12) === 6;
  // Halbschluss im Modus V/VI (Build 500, Wunsch Matthias, Regelwerk Abschnitt 12): Endet ein Teilabschnitt auf dem 5. Ton über der Finalis (Tenor),
  // steht dort der Akkord auf diesem Ton (D-Dur: A-Dur), ersatzweise der Moll-Akkord der 3. Stufe – nicht der Finalis-Akkord. Danach wieder Finalis.
  const f56 = !!ctx.f56 && !ctx.tonus;
  const halfClose = seg => f56 && !!seg.endBar && seg !== segs[nLast] && clMod(seg.notes[seg.notes.length - 1].pitch.D, 7) === clMod(fS + 4, 7);
  const f4 = phryg && !ctx.tonus && !!ctx.f4 && !!ctx.bVar;
  // Phrasen (bis zum nächsten Strich/Atemzeichen), in denen die Melodie die andere b/h-Form bringt (Credo I: b)
  const mitB = new Set();
  if (f4) { let ph = []; segs.forEach((sg, i) => { ph.push(sg); if (sg.endBar || i === nLast) { if (ph.some(x => x.notes.some(n => clMod(n.pitch.D, 7) === ctx.bVar.step && n.pitch.alt === ctx.bVar.alt))) ph.forEach(x => mitB.add(x)); ph = []; } }); }
  const phrygClose = (seg, ch) => {
    const rel = clMod(seg.notes[seg.notes.length - 1].pitch.D - fS, 7), tab = CL_PHRYG[rel]; if (!tab) return null;
    const r = clMod(ch.root - fS, 7);
    if (rel === 0 && r === 5 && seg.endBar === 'finalis') return CL_PHRYG.strich;   // am Doppelstrich wie am Stückschluss (NOH Kyrie XVIII: 9 von 9; Build 537)
    if (tab[r] != null) return tab[r];
    // Schluss auf G nach einem b in der Melodie: auch g-Moll (NOH 11 von 30)
    if (rel === 2 && r === 2 && ch.alt2 && mitB.has(seg)) return CL_PHRYG.moll - 2.5;
    return CL_PHRYG.sonst;
  };
  const states = segs.map((seg, si) => {
    seg.anc = si === nLast ? seg.notes.length - 1 : 0;
    let chords = clSegChords(seg, ctx.keyAlt);
    // Kommt die b/h-Stufe in der Melodie dieses Abschnitts nicht vor, sind
    // auch Akkorde mit der anderen Form möglich (z.B. B-Dur/g-Moll in D-dorisch)
    // – als Vorschlag im Menü; automatisch nur bei klarem Vorteil (Zusatzkosten).
    if (ctx.bVar && !seg.notes.some(n => clMod(n.pitch.D, 7) === ctx.bVar.step)) {
      const ka = ctx.keyAlt.slice(); ka[ctx.bVar.step] = ctx.bVar.alt;
      clSegChords(seg, ka).forEach(c => { if (c.steps.includes(ctx.bVar.step) && !chords.some(x => x.pcs.join() === c.pcs.join())) { c.alt2 = true; chords.push(c); } });
    }
    if (lyd && !seg.notes.some(n => clMod(n.pitch.D, 7) === ctx.bVar.step)) chords.forEach(c => { if (!c.alt2 && c.steps.includes(ctx.bVar.step)) c.hNat = true; });
    seg.candidates = chords;
    const ov = clOvParse(clOvLookup(ctx.overrides, seg));
    if (ov && ov.x && ctx.finalisPc != null) {
      // frei gewählter Akkord (auch ausserhalb der Vorschläge), relativ zur Finalis gespeichert -> transponierbar
      chords = [clMakeChord(ctx.finalisStep + ov.x.d, ctx.finalisPc + ov.x.s, ov.x.m, ov.x.k)];
    } else if (ov && ov.d != null) {
      const want = clMod(ctx.finalisStep + ov.d, 7);
      const f = chords.filter(c => c.root === want);
      if (f.length) chords = f;
    }
    const forcedInv = ov && ov.i != null ? ov.i : null;
    // Vorgaben wirken nur an ihrer Stelle (Build 504): überall sonst gilt der Akkord aus dem Satz ohne Vorgaben (seg.pin). Lage und Stimmen bleiben
    // möglichst gleich; sie weichen nur aus, wo der Anschluss an einen geänderten Nachbarn sonst Parallelen ergäbe.
    const pin = seg.pin && seg.pin.ch && !(ov && (ov.d != null || ov.x)) ? seg.pin : null;
    if (pin) {
      const triad = pin.ch.kind ? chords.filter(c => !c.kind && c.root === pin.ch.root && c.pcs[0] === pin.ch.pcs[0] && c.minor === pin.ch.minor) : [], ps = [];
      [pin.ch].concat(triad).forEach(ch => (ch.kind ? [0] : forcedInv != null ? [forcedInv] : [0, 1]).forEach(inv => clVoicings(seg, ch, inv, ctx).forEach(v => {
        let c = (ch === pin.ch ? 0 : 2) + (inv === pin.inv || forcedInv != null ? 0 : 5) + 0.2 * v.c;
        if (seg.pinSame && pin.v.A) c += (v.A.s !== pin.v.A.s ? 1.5 : 0) + (v.T.s !== pin.v.T.s ? 1.5 : 0) + (v.B.s !== pin.v.B.s ? 2.5 : 0);
        ps.push({ ch, inv, v, cost: c });
      })));
      if (ps.length) return ps;
    }
    // Schlussformel (nur ohne Vorgabe, innerhalb der Schlussphrase): Quartvorhalt
    // direkt vor dem Schlussakkord, Moll-Septakkord der 5. Stufe davor
    const add = (c, bonus) => { if (c && !chords.some(x => x.kind === c.kind && x.root === c.root)) { c.bonus = bonus; chords = chords.concat([c]); } };
    if (!ov && !seg.endBar && nLast >= 1 && (si === nLast - 1 || (si === nLast - 2 && !segs[nLast - 1].endBar))) {
      if (si === nLast - 1) add(clCadenceChord(seg, ctx.keyAlt, endRoot, 'sus'), 1.2);
      add(clCadenceChord(seg, ctx.keyAlt, clMod(endRoot + 4, 7), '7'), si === nLast - 1 ? 0.8 : 0.6);
    }
    // Binnenkadenz: Quartvorhalt auch vor dem Schlussakkord einer Phrase (halber/
    // ganzer Strich) – der Folgeakkord muss dann derselbe Grundton sein (clTransCost).
    // Moll-Septakkorde im Phrasen-Innern: abgeschaltet (CL_SEPT_INNEN).
    if (!ov && !seg.endBar && si < nLast) {
      const nx = segs[si + 1];
      for (let r = 0; r < 7; r++) {
        if (nx.endBar === 'maior' || nx.endBar === 'finalis') add(clCadenceChord(seg, ctx.keyAlt, r, 'sus'), 0.5);
        if (CL_SEPT_INNEN) add(clCadenceChord(seg, ctx.keyAlt, r, '7'), -0.4);
      }
    }
    const isLast = si === segs.length - 1;
    const phraseEnd = isLast || seg.endBar === 'maior' || seg.endBar === 'finalis' || seg.endBar === 'minor';
    const st = [];
    chords.forEach(ch => {
      let hc = 0;
      const chordPcs = ch.pcs;
      seg.notes.forEach((n, ni) => { if (ni !== seg.anc && !chordPcs.includes(clPcOf(clMod(n.pitch.D, 7), n.pitch.alt))) hc += n.dur >= 2 ? 6 : 0.6; });
      if (ch.alt2) hc += lyd ? 0 : 2.5; // andere b/h-Form: nur Vorschlag, automatisch selten (Modus V/VI: bevorzugt)
      if (ch.hNat) hc += 1.5;
      if (mitB.has(seg) && !ch.alt2 && ch.steps.some((x, i) => x === ctx.bVar.step && ch.alts[i] !== ctx.bVar.alt)) hc += CL_PHRYG.h;   // kein h im Satz, wo die Melodie b singt
      if (ch.kind) hc -= ch.bonus;
      if (isLast && ch.root !== endRoot) hc += 20;
      // Modus IV: Beginn mit dem Akkord unter der Finalis (d-Moll; NOH Nos autem, Kyrie XVIII) oder dem Schlussakkord, nicht mit dem phrygischen e-Moll (Build 536/537)
      if (si === 0 && (phryg && ctx.f4 ? ch.root !== finalRoot && ch.root !== clMod(fS + 6, 7) : ch.root !== (ctx.tonus ? finalRoot : ctx.finalisStep))) hc += 1;
      // Rezitationsakkord: mindestens zwei Töne, überwiegend (und zuerst) auf dem Rezitationston
      const onTen = n => clMod(n.oD, 7) === CL_TONUS[ctx.tonus.mode][1];
      if (ctx.tonus && !ov && onTen(seg.notes[0]) && onTen(seg.notes[1] || {}) && seg.notes.filter(onTen).length >= 0.6 * seg.notes.length) hc += clTonusCost(ctx.tonus, ch) * (seg.pulses >= CL_REC_MIN ? 3 : 1);   // Liegeakkord: deutlich, kurze Stelle: Neigung
      // Phrasenschluss an Doppel-/Schlussstrich: Finalis-Akkord deutlich bevorzugt
      if (halfClose(seg)) hc += ch.root === clMod(fS + 4, 7) ? 0 : ch.root === clMod(fS + 2, 7) ? CL_HALB.terz : CL_HALB.sonst;
      else if (f4 && seg.endBar && !isLast && phrygClose(seg, ch) != null) hc += phrygClose(seg, ch);
      else if (phraseEnd && !isLast && ch.root !== finalRoot) hc += (seg.endBar === 'minor' ? 0.6 : 2.5);
      if (si > 0 && halfClose(segs[si - 1]) && ch.root !== finalRoot) hc += CL_HALB.danach;
      const invs = ch.kind && !(ch.chosen && ch.kind === '7') ? [0] : forcedInv != null ? [forcedInv] : [0, 1];
      invs.forEach(inv => {
        if (inv && phraseEnd && forcedInv == null) return;
        let vs = clVoicings(seg, ch, inv, ctx);
        if (!vs.length && ch.chosen) vs = clVoicings(seg, Object.assign({}, ch, { need: [ch.dis] }), inv, ctx);   // gewählte Art hier nicht vollständig spielbar: Hauptsache die Dissonanz
        vs.forEach(v => st.push({ ch, inv, v, cost: hc + v.c + (inv && forcedInv == null ? 1.2 : 0) }));
      });
    });
    if (!st.length && forcedInv != null) {
      // gewünschte Lage hier nicht spielbar -> automatisch
      chords.forEach(ch => [0, 1].forEach(inv => clVoicings(seg, ch, inv, ctx).forEach(v => st.push({ ch, inv, v, cost: v.c + 5 }))));
    }
    if (!st.length) {
      // Notlösung (z.B. Melodie ausserhalb der Stimmlagen): Pausen statt Akkord,
      // damit die Optimierung über die übrigen Abschnitte nicht abbricht.
      st.push({ ch: null, inv: 0, v: { A: null, T: null, B: null, c: 0 }, cost: 30 });
    }
    return st;
  });
  // DP
  const best = states.map(st => st.map(() => ({ cost: Infinity, prev: -1 })));
  states[0].forEach((s, i) => { best[0][i].cost = s.cost; });
  for (let k = 1; k < segs.length; k++) {
    const pSeg = segs[k - 1], cSeg = segs[k];
    const spPrev = clSemi(pSeg.notes[pSeg.notes.length - 1].pitch.D, pSeg.notes[pSeg.notes.length - 1].pitch.alt);
    const sCur = clSemi(cSeg.notes[0].pitch.D, cSeg.notes[0].pitch.alt);
    states[k].forEach((s, i) => {
      let bc = Infinity, bp = -1;
      states[k - 1].forEach((p, j) => {
        const pc = best[k - 1][j].cost;
        if (pc === Infinity) return;
        let t = pc + clTransCost(p, s, spPrev, sCur, cSeg, pSeg);
        // nach Atemzeichen/Viertelstrich hält die Orgel durch -> danach ein
        // hörbar anderer Akkord, damit klar ist, dass es weitergeht
        if ((pSeg.endBar === 'minima' || pSeg.endBar === 'minor') && p.ch && s.ch && p.ch.root === s.ch.root) t += (p.inv === s.inv ? 3 : 1.2);
        // Modus IV: vor dem Schlussakkord nicht der Moll-Akkord eine Stufe tiefer in Grundstellung (a-Moll → h-Moll auf Fis, zwei gleiche Dreiklänge nebeneinander;
        // NOH Kyrie XVIII: keiner von neun Schlüssen), sondern als Sextakkord oder ein anderer (Build 537)
        if (phryg && ctx.f4 && (cSeg.endBar || k === nLast) && p.ch && s.ch && p.ch.minor && !p.inv && !s.inv && s.ch.root === finalRoot && p.ch.root === clMod(fS + 2, 7)) t += CL_PHRYG.stufe;
        if (t < bc) { bc = t; bp = j; }
      });
      best[k][i].cost = bc + s.cost; best[k][i].prev = bp;
    });
  }
  let k = segs.length - 1;
  let bi = -1, bv = Infinity;
  best[k].forEach((b, i) => { if (b.cost < bv) { bv = b.cost; bi = i; } });
  for (; k >= 0 && bi >= 0; k--) {
    const s = states[k][bi];
    segs[k].chord = s.ch; segs[k].inv = s.inv; segs[k].voicing = s.v;
    bi = best[k][bi].prev;
  }
}

// Akkorde auf dem Rezitationston eines Psalmtons (Potiron S. 149 f.): 7. Ton G-Dur statt d-Moll; im 1. Ton kein a-Moll;
// F-Dur im 3./8. Ton und B-Dur im 2. Ton sind Durchgangsakkorde, keine Liegeakkorde. Stufen gelten untransponiert.
function clTonusCost(tonus, ch) {
  const r = clMod(ch.root - tonus.shift, 7), m = tonus.mode;
  if (ch.alt2) return 3;                                          // andere b/h-Form nie als Rezitationsakkord
  return (m === 7 && r === 1) || (m === 1 && r === 5) ? 3 : ((m === 3 || m === 8) && r === 3) || (m === 2 && r === 6) ? 2 : 0;
}

function clTransCost(p, s, spPrev, sCur, cSeg, pSeg) {
  // Ziel (2026-10-12, «klingt holprig»): ruhigere Begleitung – Akkord eher
  // liegen lassen, Wechsel bevorzugt im Quint-/Quartabstand, kleine Schritte
  // in Alt/Tenor, keine grossen Bass-Sprünge, kein Wechsel auf kurzer Einzelnote.
  let c = 0;
  if (!p.ch || !s.ch) return 2;
  const pv = p.v, cv = s.v;
  if (!pv.A || !cv.A) return 2;
  const sameVoicing = pv.A.s === cv.A.s && pv.T.s === cv.T.s && pv.B.s === cv.B.s;
  // Wechsel sind erwünscht (Nutzervorgabe): Liegenlassen kostet etwas, Wechsel
  // im Quint-/Quartabstand nichts, Terz wenig, Sekunde etwas mehr.
  if (p.ch.root === s.ch.root) c += p.inv === s.inv ? (sameVoicing ? 0.35 : 0.5) : 0.4;
  else {
    const iv = clMod(s.ch.root - p.ch.root, 7);
    c += (iv === 3 || iv === 4) ? 0 : (iv === 2 || iv === 5) ? 0.15 : 0.45;
    if (cSeg && cSeg.pulses <= 1) c += (globalThis._clKEinzel ?? 1.5); // Akkordwechsel auf kurzer Einzelnote wirkt unruhig
  }
  const P = [spPrev, pv.A.s, pv.T.s, pv.B.s], C = [sCur, cv.A.s, cv.T.s, cv.B.s];
  const dA = Math.abs(C[1] - P[1]), dT = Math.abs(C[2] - P[2]), dB = Math.abs(C[3] - P[3]);
  c += 0.15 * (dA + dT) + 0.08 * dB;
  if (dA > 5) c += 0.8;
  if (dT > 5) c += 0.8;
  if (dB > 7) c += 1.2;
  if (dB > 12) c += 2;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const d1 = clMod(P[i] - P[j], 12), d2 = clMod(C[i] - C[j], 12);
    const mi = C[i] - P[i], mj = C[j] - P[j];
    if (d1 === d2 && (d1 === 0 || d1 === 7) && mi !== 0 && mj !== 0 && Math.sign(mi) === Math.sign(mj)) c += 10;
    // Antiparallelen (Oktave/Quinte in Gegenbewegung, Regelwerk 3.5): Aussenstimmen meiden, Mittelstimmen leicht (Build 455)
    else if (d1 === d2 && (d1 === 0 || d1 === 7) && mi !== 0 && mj !== 0) c += (i === 0 && j === 3) ? (globalThis._clKAntiAussen ?? 1.5) : (globalThis._clKAnti ?? 0.4);
  }
  // Stimmüberschneidung (Regelwerk 3.5): eine Stimme geht über den vorigen Ton der Nachbarstimme hinaus (Build 455)
  for (let a = 0; a < 3; a++) if (C[a + 1] > P[a] || C[a] < P[a + 1]) c += (globalThis._clKUeber ?? 0.6);
  // Dissonanz (Quarte des Vorhalts, Septime): bleibt liegen oder löst sich
  // stufenweise abwärts auf; sie wird nicht angesprungen.
  const VO = ['A', 'T', 'B'];
  if (p.ch.dis != null) VO.forEach(v => {
    if (clMod(pv[v].s, 12) !== p.ch.pcs[p.ch.dis]) return;
    const d = cv[v].s - pv[v].s;
    if (!(d === 0 || d === -1 || d === -2)) c += 8;
  });
  // Von Hand gewählter Septakkord: Auflösung eine Quarte höher (C⁷ → F-Dur, Terz einen Halbton aufwärts), wenn dort nichts anderes vorgegeben ist
  if (p.ch.chosen && (p.ch.kind === '7' || p.ch.kind === 'org')) {
    const same = s.ch.kind === p.ch.kind && s.ch.root === p.ch.root;
    if (!same && s.ch.root !== clMod(p.ch.root + 3, 7)) c += 3;
    if (!same && p.ch.kind === 'org' && s.inv) c += 3;
    if (p.ch.kind === '7' && !p.ch.minor) VO.forEach(v => { if (clMod(pv[v].s, 12) === p.ch.pcs[1] && ![0, 1].includes(cv[v].s - pv[v].s)) c += 1; });
  }
  // Quartvorhalt löst sich in den Dreiklang über demselben Grundton auf
  if (p.ch.kind === 'sus' && (s.ch.kind || s.ch.root !== p.ch.root || s.inv)) c += 12;
  if (s.ch.dis != null) VO.forEach(v => {
    if (clMod(cv[v].s, 12) === s.ch.pcs[s.ch.dis] && Math.abs(cv[v].s - pv[v].s) > 2) c += 0.5;
  });
  // Querstand: dieselbe Stufe in verschiedenen Stimmen mit anderem Vorzeichen (b gegen h)
  if (pSeg && cSeg) {
    const pm = pSeg.notes[pSeg.notes.length - 1].pitch, cm = cSeg.notes[0].pitch;
    const PT = [pm, pv.A, pv.T, pv.B], CT = [cm, cv.A, cv.T, cv.B];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      if (i !== j && clMod(PT[i].D, 7) === clMod(CT[j].D, 7) && PT[i].alt !== CT[j].alt) c += 4;
    }
  }
  return c;
}

// opts: { targetPc (0-11 oder null = Original), octave (int), charsPerLine, headers:[{title,subtitle}],
//         accomp (bool: Begleitsatz), chordOverrides ({segKey: Stufe relativ zur Finalis}) }
// liefert { abc, liqChars:[startChar...], info }
var NT_LB_PAD = 11.5; // Platzhalterbreite je Breiteneinheit des Zeilenumbruchs (px)
function clGabcToAbc(gabcList, opts) {
  opts = opts || {};
  const tunes = [];
  const liqChars = [];
  const segRanges = []; // Klickbereiche je Begleitsatz-Abschnitt {start,end,key}
  const sylRanges = []; // Klickbereiche je Silbe (Oberstimme) für Zeilenumbrüche {start,end,lb}
  const segInfo = {};   // key -> {candidates:[{deg,name}], current, currentName}
  const models = [];    // internes Modell je Abschnitt (für MusicXML-Export)
  let abcAll = '';
  let info = null;
  // Transposition je Abschnitt (eigener Grundton/Oktave pro Abschnitt möglich:
  // opts.sectionOpts[si] = {targetPc, octave}; sonst opts.targetPc/opts.octave)
  const firstParsed = clParseGabc(gabcList[0].gabc, opts);
  const infos = [];
  let fin, origPc, targetPc, tgt, d, semi, sigFifths, keyAlt, keyTonic, abcKey, bVar;
  const computeT = (parsedX, gabcX, tpc) => {
    fin = clFinalis(parsedX);
    const baseFifths = clBaseKeyFifths(gabcX, parsedX);
    origPc = clPcOf(clMod(fin.D, 7), fin.alt);
    targetPc = (tpc === null || tpc === undefined) ? origPc : tpc;
    tgt = clBestTarget(targetPc, fin, baseFifths) || { step: clMod(fin.D, 7), alt: fin.alt, sigFifths: baseFifths, modeIdx: clModeIndex(clMod(fin.D, 7), baseFifths) };
    d = clMod(tgt.step - clMod(fin.D, 7), 7);
    semi = clMod(clPcOf(tgt.step, tgt.alt) - origPc, 12);
    // Aufwärts vs. abwärts: kleinste Bewegung wählen (Oktave korrigiert Auto-Oktave ohnehin)
    if (d > 3) { d -= 7; semi -= 12; }
    sigFifths = tgt.sigFifths;
    // Tonart-Vorzeichnung pro Stufe
    keyAlt = [0, 0, 0, 0, 0, 0, 0];
    const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6], FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];
    if (sigFifths > 0) for (let k = 0; k < sigFifths; k++) keyAlt[SHARP_ORDER[k]] = 1;
    if (sigFifths < 0) for (let k = 0; k < -sigFifths; k++) keyAlt[FLAT_ORDER[k]] = -1;
    keyTonic = clKeyName(tgt.step, tgt.alt);
    // Choral-«b» (h/b ist im Choral wählbar): Stufe im Zielton und die jeweils
    // andere Form (b statt h bzw. h statt b) für zusätzliche Akkordvorschläge
    // Auf H notierter III./IV. Ton (Kyrie XVIII): h ist die Finalis, die bewegliche Stufe ist dort f/fis (Build 537)
    if (clMod(fin.D, 7) === 6 && !fin.alt && !baseFifths) { const bs = clMod(3 + d, 7); bVar = { step: bs, alt: keyAlt[bs] + 1 }; }
    else { const bs = clMod(6 + d, 7); bVar = { step: bs, alt: keyAlt[bs] + (baseFifths < 0 ? 1 : -1) }; }
    // K: bewusst als Dur-Tonart mit identischer Vorzeichnung (nicht als
    // Modusname) -- so ist garantiert, dass die von abcjs gezeichnete
    // Vorzeichnung exakt der hier berechneten (keyAlt) entspricht.
    abcKey = ['Cb','Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#'][sigFifths + 7];
    return {
      finalisOrig: clKeyName(clMod(fin.D, 7), fin.alt),
      finalisTarget: keyTonic,
      modeName: CL_MODE_DE[tgt.modeIdx],
      sigFifths,
      sigText: sigFifths === 0 ? 'keine Vorzeichen' : Math.abs(sigFifths) + (sigFifths > 0 ? '♯' : '♭'),
      semitones: semi,
      targetPc, origPc,
    };
  };
  const secOpt = si => (opts.sectionOpts && opts.sectionOpts[si]) || {};
  const secTpc = si => (secOpt(si).targetPc !== undefined ? secOpt(si).targetPc : opts.targetPc);
  const secOct = si => (secOpt(si).octave !== undefined ? secOpt(si).octave : opts.octave) || 0;
  info = computeT(firstParsed, gabcList[0].gabc, secTpc(0));

  gabcList.forEach((sec, si) => {
    const ki = sec.si != null ? sec.si : si; // Schlüssel-Index (ursprünglicher Abschnitt)
    const parsed = si === 0 ? firstParsed : clParseGabc(sec.gabc, opts);
    const secInfo = si === 0 ? info : computeT(parsed, sec.gabc, secTpc(si));
    infos.push(secInfo);
    const notes = parsed.events.filter(e => e.k === 'note').map(e => clSpellTranspose(e.D, e.alt, d, semi));
    // Auto-Oktave: Mittelwert möglichst nahe an H4 (Mitte Violinschlüssel)
    let shift = 0;
    if (notes.length) {
      const avg = notes.reduce((a, n) => a + n.D, 0) / notes.length;
      shift = Math.round((4 * 7 + 6 - avg) / 7) * 7;
    }
    shift += 7 * secOct(si);
    // Silben-Einheiten bilden
    const units = []; // {music:'', lyrics:[], isBreakOk, width}
    let cur = null;
    let pendingAnn = [], pendingFree = [];
    let pendingBrk = false;
    let ni = 0;
    const flush = () => { if (cur) { units.push(cur); cur = null; } };
    parsed.events.forEach((e, idx) => {
      if (e.k === 'note') {
        const tp = notes[ni++];
        const pitch = { D: tp.D + shift, alt: tp.alt };
        if (e.sylStart || !cur || cur.kind !== 'syl') {
          flush();
          cur = { kind: 'syl', notes: [], text: e.sylStart ? e.text : null, verses: e.sylStart ? (e.verses || null) : null, vshort: e.sylStart ? (e.vshort || null) : null, hyphen: !!e.hyphen, ann: pendingAnn.concat(pendingFree), chBrk: pendingBrk };
          pendingAnn = []; pendingFree = []; pendingBrk = false;
        }
        // Wiedergabe (opts.playRests): Episem und Note vor Quilisma gedehnt
        // (mindestens 2 Achtel); das Notenbild zeigt dafür das Tenuto-Zeichen.
        // (Dehnung erst nach der Harmonisierung, siehe "Wiedergabe-Fassung" unten,
        // damit Akkorde in Wiedergabe und Notenbild gleich sind)
        // Episem / Note vor Quilisma: im Notenbild wie in der Wiedergabe als
        // Viertel (mind. 2 Achtel) – das Tenuto-Zeichen allein war unter
        // Balken/Bogen kaum sichtbar (Nutzerwunsch 2026-10-14).
        const lng = (e.ten || e.preQuil) && !e.liq && e.dur < 2;
        cur.notes.push({ pitch, oD: e.D, dur: lng ? 2 : e.dur, ten: e.ten, liq: e.liq, pq: !!e.preQuil, lng, src: e.src, srcN: e.srcN });
      } else if (e.k === 'bar') {
        flush();
        // Notenloser Text vor dem Strich (z.B. «℟. Roráte.»): bleibt an seiner
        // Stelle in der Textzeile vor dem Strich. Nur kurze Zeichen (V/., ℟.,
        // iij., Ps., Ant., *) wandern wie Strich-Beschriftungen hinter den Strich.
        { const free = pendingFree.filter(t => !CL_MARK_ONLY_RE.test(t)), marks = pendingFree.filter(t => CL_MARK_ONLY_RE.test(t));
          // Beschriftungen eines früheren Strichs ohne Silbe dazwischen (_bar gesetzt) vs. die dieses Strichs
          const prevAnn = pendingAnn._bar ? pendingAnn : [], curAnn = pendingAnn._bar ? [] : pendingAnn;
          if (prevAnn.length || free.length) units.push({ kind: 'ann', free: true, ann: prevAnn.concat(free) });
          pendingAnn = curAnn.concat(marks); pendingFree = []; }
        // Beschriftungen unter einem Trennstrich (V/., R/., iij., ij., *, Ps.,
        // Ant. …) stehen in der Orgelfassung hinter dem Strich, direkt vor der
        // ersten Silbe des folgenden Abschnitts und wandern bei einem
        // Zeilenumbruch mit dieser Silbe mit (Nutzerwunsch 2026-10-20/21).
        // Folgt keine Silbe mehr (Schluss), bleiben sie unter dem Strich.
        const bu = { kind: 'bar', t: e.t, ann: [] };
        units.push(bu);
        if (pendingAnn.length) { pendingAnn._bar = bu; }
      } else if (e.k === 'vtext') {
        flush(); units.push({ kind: 'ann', vtext: true, ann: [], verses: e.verses });
      } else if (e.k === 'text') {
        if (e.alone) { flush(); const u = units[units.length - 1]; if (u && u.kind === 'ann' && u.alone) u.ann.push(e.text); else units.push({ kind: 'ann', free: true, alone: true, ann: [e.text] }); }
        else if (e.bar) pendingAnn.push(e.text); else pendingFree.push(e.text);
      } else if (e.k === 'brk') {
        flush(); // nächste Silbe beginnt eine neue Zeile
        pendingBrk = true;
      }
    });
    flush();
    if (pendingAnn.length && !pendingFree.length && pendingAnn._bar && units.indexOf(pendingAnn._bar) === units.length - 1) pendingAnn._bar.ann = pendingAnn; // Schluss: unter dem letzten Strich
    else if (pendingAnn.length || pendingFree.length) units.push({ kind: 'ann', free: true, ann: pendingAnn.concat(pendingFree) });
    // V/. am Ende einer Silbe (z.B. "ia. V/." vor dem Doppelstrich) ebenfalls
    // abtrennen und vor die erste Silbe des nächsten Abschnitts setzen.
    units.forEach((u, k) => {
      if (u.kind !== 'syl' || !u.text) return;
      const mm = /^(.*\S)\s+((?:[VR]\s*\/|[℣℟])\.?|i{1,3}j\.|Ps\.|Ant\.)\s*$/.exec(u.text);
      if (!mm) return;
      const nx = units.slice(k + 1).find(x => x.kind === 'syl');
      if (!nx || !units.slice(k + 1, units.indexOf(nx)).some(x => x.kind === 'bar')) return;
      u.text = mm[1]; nx.ann = [mm[2]].concat(nx.ann || []);
    });
    // letzte Divisio am Ende -> Schlussstrich
    for (let k = units.length - 1; k >= 0; k--) {
      if (units[k].kind === 'bar') { units[k].final = true; break; }
      if (units[k].kind === 'syl') { units.push({ kind: 'bar', t: 'finalis', final: true, ann: [] }); break; }
    }

    // Zeilen umbrechen. Feste Umbrüche: aus dem Choral (⏎) oder in der Orgel
    // gesetzt (opts.lineBreaks[Silbenanker] = true: Umbruch, false: Choral-
    // Umbruch hier nicht übernehmen). Anker = vorige|eigene|nächste Silbe,
    // übersteht Einfügen/Löschen anderer Silben.
    const lbOpt = opts.lineBreaks || {};
    const pbOpt = opts.pageBreaks || {};   // Seitenumbruch ab dieser Silbe (erzwingt auch eine neue Zeile)
    const sylU = units.filter(x => x.kind === 'syl');
    const lbT = x => x ? String(x.text == null ? '~' : x.text).replace(/℟\./g, 'R/.').replace(/℣\./g, 'V/.').replace(/[|#:]/g, '') : '^';   // ℟ wie vor Build 501, damit gespeicherte Umbrüche und Akkorde ihre Silbe finden
    const lbSeen = {};
    sylU.forEach((u, k) => {
      const a = lbT(sylU[k - 1]) + '|' + lbT(u) + '|' + lbT(sylU[k + 1]);
      lbSeen[a] = (lbSeen[a] || 0) + 1;
      u.lbKey = ki + ':' + a + (lbSeen[a] > 1 ? '#' + lbSeen[a] : '');
      const v = lbOpt[u.lbKey];
      u.pbWant = !!pbOpt[u.lbKey];
      u.lbWant = v === true || (!!u.chBrk && v !== false) || u.pbWant;
    });
    const cap = opts.charsPerLine || 60;
    const lines = [];
    let line = [], w = 0;
    units.forEach((u, k) => {
      let uw = 0;
      if (u.kind === 'syl') uw = Math.max(u.notes.reduce((a, n) => a + (n.dur >= 2 ? 2.2 : 1.8), 0), Math.max((u.text || '').length, ...(u.verses || []).map(v => (v.text || '').length + 1)) * 0.9) + 1;
      else if (u.vtext) uw = Math.max(...u.verses.map(v => v.text.length)) * 0.9 + 1;
      else if (u.kind === 'ann') uw = (u.ann || []).join(' ').length * 0.9 + 1;
      else uw = u.t === 'minima' ? 1 : 2;
      if (u.kind === 'syl' && line.some(x => x.kind === 'syl') && (u.lbWant || w + uw > cap)) {
        line._w = w; line._forced = !!u.lbWant; // fester Umbruch (Build 479: auch bei «fast voller» Schätzung – die Messung nach dem Zeichnen korrigiert)
        lines.push(line); line = []; w = 0;
      }
      // Text ohne Noten, der nicht mehr in die Zeile passt: das letzte Wort davor geht mit auf die neue Zeile (Build 533)
      if (u.kind === 'ann' && w + uw > cap * 1.25) {
        let j = line.length - 1; while (j > 0 && !(line[j].kind === 'syl' && line[j].text && (line[j - 1].kind !== 'syl' || !line[j - 1].hyphen))) j--;
        if (j > 0 && line.slice(0, j).some(x => x.kind === 'syl') && !line[j]._abText) {
          const rest = line.splice(j); rest[0]._abText = true;
          const br = x => x.kind === 'syl' ? Math.max(x.notes.reduce((a, n) => a + (n.dur >= 2 ? 2.2 : 1.8), 0), (x.text || '').length * 0.9) + 1 : x.kind === 'ann' ? (x.ann || []).join(' ').length * 0.9 + 1 : 2;
          const wr = rest.reduce((a, x) => a + br(x), 0); line._w = w - wr; line._forced = false; lines.push(line); line = rest; w = wr;
        }
      }
      line.push(u); w += uw;
    });
    if (line.length) { line._w = w; lines.push(line); }
    lines.forEach(ln => { const f = ln.find(x => x.kind === 'syl'); if (f) f.lbStart = true; });
    // Beschriftungen (ij., iij., Ps., Ant., ℣. …) hängen an der Silbe danach (first.ann) und gehen bei jedem Zeilen- und Seitenumbruch mit ihr
    // auf die neue Zeile (Entscheid Matthias 26.12.2026, Build 499). Bis Build 498 blieben ij./iij. am Ende der vorigen Zeile (Wunsch 23.10.2026).

    // Begleitsatz: Abschnitte (Akkordwechsel an Schwerpunkten) bilden + harmonisieren
    let segs = [];
    if (opts.accomp) {
      // Schlusston einer Phrase (vor Divisio minor/maior/finalis oder am Ende)
      // bekommt einen eigenen Akkord, wenn er lang ist oder das Stück beendet
      // -- nur so kann der Schluss auf dem Finalis-Akkord stehen.
      const flat = [].concat(...lines);
      // alte Vorgaben mit laufender Nummer («0:12», vor Build 299) hängen an der Zählung der Abschnitte: dort nichts umstellen
      const oldKeys = Object.keys(opts.chordOverrides || {}).some(k => /^\d+:\d+$/.test(k));
      const recTones = oldKeys ? [] : clMarkRecitation(flat);
      let hasOv = nt => opts.chordOverrides && (opts.chordOverrides[nt._anchor] != null || opts.chordOverrides[nt._anchorOld] != null);
      for (let q = 0; q < flat.length; q++) {
        const u = flat[q];
        if (u.kind !== 'syl') continue;
        let r = q + 1; while (r < flat.length && flat[r].kind === 'ann') r++;
        const nx = flat[r];
        const endsHere = !nx || (nx.kind === 'bar' && nx.t !== 'minima');
        if (endsHere) { const ln = u.notes[u.notes.length - 1]; if (ln.dur >= 2 || !nx || nx.final) ln._cadence = true; }
      }
      // Schlüssel je Abschnitt = Silbenanker (vorige|eigene|nächste Silbe,
      // Notenposition in der Silbe, Tonhöhe) statt laufender Nummer -> eine
      // Akkordwahl bleibt beim Einfügen/Löschen anderer Silben erhalten.
      const sylUnits = flat.filter(x => x.kind === 'syl');
      const sylTxt = x => x ? String(x.text == null ? '~' : x.text).replace(/℟\./g, 'R/.').replace(/℣\./g, 'V/.').replace(/[|#:]/g, '') : '^';
      const teile = brk => {
      const segs = [], anchorSeen = {}, noteSeen = {};
      let cur = null, prevHyphen = false, lastNt = null;
      lines.forEach((ln, li) => {
        let lineStart = true;
        ln.forEach(u => {
          if (u.kind === 'bar') { if (cur) { cur.endBar = u.t; cur.final = !!u.final; } cur = null; lastNt = null; return; }
          if (u.kind !== 'syl') return;
          const wordStart = !!u.text && !prevHyphen;
          const ui = sylUnits.indexOf(u);
          u.notes.forEach((nt, k) => {
            // Anker jeder Note (über alle Noten eindeutig) -> Schlüssel für
            // Abschnitts-Akkorde und für von Hand gesetzte Akkordwechsel.
            // Tonhöhe im Anker = Choral-Tonhöhe (nicht transponiert), damit
            // Akkordvorgaben einen Wechsel von Grundton/Oktave überstehen.
            // Alter Anker (transponierte Tonhöhe, bis Build 299) bleibt als Ausweichschlüssel.
            const a0 = sylTxt(sylUnits[ui - 1]) + '|' + sylTxt(u) + '|' + sylTxt(sylUnits[ui + 1]) + '|' + k + '|';
            const a = a0 + 'o' + nt.oD, aOld = a0 + nt.pitch.D;
            noteSeen[a] = (noteSeen[a] || 0) + 1;
            noteSeen['~' + aOld] = (noteSeen['~' + aOld] || 0) + 1;
            nt._anchor = ki + ':' + a + (noteSeen[a] > 1 ? '#' + noteSeen[a] : '');
            nt._anchorOld = ki + ':' + aOld + (noteSeen['~' + aOld] > 1 ? '#' + noteSeen['~' + aOld] : '');
            if (brk[nt._anchor] == null && brk[nt._anchorOld] != null) { brk[nt._anchor] = brk[nt._anchorOld]; delete brk[nt._anchorOld]; }
            nt._li = li;
            // Anfang oder nach einem Trennstrich: immer neuer Akkord. Ein Zeilenwechsel allein ist keiner (Build 538, Meldung Matthias, Victimae paschali):
            // der Akkord klingt über die Zeile weiter, gezeichnet wird er in Teilen (clLowParts). Nur Stücke mit Vorgaben nach laufender Nummer zählen wie früher.
            const hard = !cur || (oldKeys && lineStart);
            const eigen = lineStart && !hard && brk[nt._anchor] !== false && hasOv(nt);   // bis Build 537 begann hier immer ein Akkord: eine eigene Wahl an dieser Stelle bleibt
            // Mögliche Akkordwechsel (2026-10-13, Nutzervorgabe): ein Akkord dauert
            // mindestens 2 Achtel; Wechsel bevorzugt an Wort-/Melismenbeginn, auf
            // Vierteln und längeren Noten, nach Sprüngen (ab kleiner Terz), am
            // Phrasenschluss und spätestens nach 4 Achteln. Ob tatsächlich
            // gewechselt wird, entscheidet die Harmonisierung (gleicher Akkord = liegen lassen).
            // Achtel direkt vor einer längeren Note: lieber als Durchgang zum
            // vorigen Akkord nehmen und auf der langen Note wechseln
            if (!hard && nt.dur >= 2 && cur && cur.pulses === 1 && cur.notes.length === 1 && segs.length >= 2 && brk[cur.key] !== true && !cur.eigen && !cur.notes[0]._recCh) {
              const pv = segs[segs.length - 2];
              if (pv && !pv.endBar && (pv.line === cur.line || !oldKeys)) {
                const mv = cur.notes[0]; pv.notes.push(mv); pv.pulses += mv.dur; mv._seg = pv; segs.pop(); cur = pv;
                mv._autoBoundary = false;   // sonst hielt das Menü den Wechsel hier für automatisch und «Neuer Akkord ab dieser Note» bewirkte nichts (Build 533)
              }
            }
            const leap = lastNt ? Math.abs(clSemi(nt.pitch.D, nt.pitch.alt) - clSemi(lastNt.pitch.D, lastNt.pitch.alt)) : 0;
            // Rezitation: Akkord liegt; in der Kadenz danach Wechsel vor dem Schluss, an Neumen und auf langen Tönen. Eigene Vorgaben bleiben gültig.
            const auto = hard || (lineStart && hasOv(nt)) || (nt._recHold || nt._tail || nt._recCh ? !!(nt._recCh || hasOv(nt) || (nt._tail && cur.pulses >= 2 && ((k === 0 && u.notes.length > 1) || nt.dur >= 2 || nt._cadence)))
              : cur.pulses >= 2 && (nt._recStart || (k === 0 && (wordStart || u.notes.length > 1)) || nt.dur >= 2 || leap >= 3 || cur.pulses >= 4 || nt._cadence));
            const boundary = hard || brk[nt._anchor] === true || (auto && brk[nt._anchor] !== false);
            nt._mergeable = !hard;
            nt._autoBoundary = auto;
            if (boundary) {
              let oa = aOld; anchorSeen[oa] = (anchorSeen[oa] || 0) + 1;
              if (anchorSeen[oa] > 1) oa += '#' + anchorSeen[oa];
              cur = { notes: [], pulses: 0, line: li, key: nt._anchor, legacyKeys: [nt._anchorOld, ki + ':' + oa, ki + ':' + segs.length], eigen }; segs.push(cur);
            }
            cur.notes.push(nt); cur.pulses += nt.dur; nt._seg = cur;
            lineStart = false; lastNt = nt;
          });
          if (u.text) prevHyphen = !!u.hyphen;
        });
      });
      return segs;
      };
      const finalisPc = clPcOf(tgt.step, keyAlt[clMod(tgt.step, 7)]);
      // Psalmton erkannt: Modus angegeben und mindestens zwei Phrasen (Halbverse) rezitieren auf seinem Rezitationston
      const mode = clModeNumber(parsed), ton = CL_TONUS[mode];
      // Psalmton nur, wenn mindestens jede fünfte Phrase rezitiert: im Credo II sind es 2 von rund 40 (Build 514)
      const nPhr = flat.filter((u, i) => u.kind === 'bar' && i && flat[i - 1].kind !== 'bar').length || 1, nRec = recTones.filter(D => clMod(D, 7) === ton?.[1]).length;
      const tonus = ton && nRec >= 2 && nRec >= 0.2 * nPhr
        ? { mode, shift: d, finStep: clMod(ton[0] + d, 7), phryg: ton[0] === 2 } : null;
      const hctx = overrides => ({ tonus, f56: clIsF56(parsed), f4: clModeNumber(parsed) === 4, keyAlt, finalisStep: tgt.step, finalisPc, bVar, pedal: !!opts.pedal, overrides });
      const ovs = opts.chordOverrides || {}, brk = opts.chordBreaks || {}, pins = new Map();
      // Wiederholter Anfang am Schluss: gleiche Akkorde wie am Anfang (so auch die NOH; Build 536)
      const nSt = clStichwort(parsed), alle = lines.flatMap(l => l.flatMap(u => u.kind === 'syl' ? u.notes : [])), stich = new Map();
      const satz = (b, o) => { const r = teile(b); clHarmonize(r, hctx(o)); return r; };
      if (nSt && alle.length >= 3 * nSt) {
        const ovAlt = hasOv; hasOv = () => false; satz({}, {}); hasOv = ovAlt;
        const von = alle.length - nSt, vor = alle.slice(0, nSt).map(n => ({ n, sg: n._seg }));
        vor.forEach(({ n, sg }, i) => { if (sg && sg.chord && sg.notes.every(x => alle.indexOf(x) < nSt)) stich.set(alle[von + i], { ch: sg.chord, inv: sg.inv, v: sg.voicing, first: sg.notes[0] === n, n: sg.notes.length }); });
      }
      const heft = l => l.forEach(sg => { const p = stich.get(sg.notes[0]); if (p && p.first && !(brk[sg.key] === true && clOvLookup(ovs, sg) != null)) { sg.pin = p; sg.pinSame = p.n === sg.notes.length; } });
      if (Object.keys(ovs).length || Object.keys(brk).length) {
        // Satz ohne Vorgaben als Grundlage: eine Änderung an einer Stelle lässt alle anderen Akkorde stehen (Build 504, Meldung Matthias, Tui sunt caeli)
        const ovAlt = hasOv; hasOv = () => false;
        const basis = teile({}); heft(basis); clHarmonize(basis, hctx({})); hasOv = ovAlt;
        basis.forEach(sg => sg.notes.forEach((n, i) => pins.set(n, { ch: sg.chord, inv: sg.inv, v: sg.voicing, first: i === 0, n: sg.notes.length })));
      }
      segs = teile(brk); heft(segs);
      segs.forEach(sg => {
        const p = pins.get(sg.notes[0]); if (!p || (!p.first && brk[sg.key] === true)) return;   // von Hand neu begonnener Akkord: frei wählen
        sg.pin = p; sg.pinSame = p.first && p.n === sg.notes.length;
      });
      clHarmonize(segs, hctx(ovs));
      segs.forEach((sg, i) => {
        const nx = segs[i + 1];
        sg.tieNext = !!(nx && !sg.endBar);
        sg.next = nx;
        segInfo[sg.key] = {
          candidates: (sg.candidates || []).map(c => ({ deg: clMod(c.root - tgt.step, 7), name: clChordName(c), pcs: c.pcs.slice(),
            x: { d: clMod(c.root - tgt.step, 7), s: clMod(c.pcs[0] - finalisPc, 12), m: clMod(c.pcs[1] - c.pcs[0], 12) === 3 } })),
          current: sg.chord ? clMod(sg.chord.root - tgt.step, 7) : null,
          currentName: sg.chord ? clChordName(sg.chord) + (sg.inv ? ' (Sextakkord)' : '') : '',
          inv: sg.inv || 0,
          fStep: tgt.step, fPc: finalisPc,
          curX: sg.chord ? { d: clMod(sg.chord.root - tgt.step, 7), s: clMod(sg.chord.pcs[0] - finalisPc, 12), m: !!sg.chord.minor, k: sg.chord.kind || '' } : null,
          curPcs: sg.chord ? sg.chord.pcs.slice() : null, curFree: !!(sg.chord && sg.chord.free),
          ov: clOvParse(clOvLookup(opts.chordOverrides, sg)),
          legacyKeys: sg.legacyKeys || [],
          overridden: clOvLookup(opts.chordOverrides, sg) != null,
        };
      });
    }

    // Wiedergabe-Fassung (opts.playRests): Episem und Note vor Quilisma gedehnt;
    // an Atemzeichen und Viertelstrich setzt die Orgel nicht ab, sondern hält
    // den letzten Ton/Akkord über die Pause (2 Achtel). Erst NACH der
    // Harmonisierung, damit die Akkorde dieselben bleiben wie im Notenbild.
    if (opts.playRests) {
      lines.forEach(ln => ln.forEach((u, ui) => {
        if (u.kind === 'syl') u.notes.forEach(nt => {
          if ((nt.ten || nt.pq) && !nt.liq && nt.dur < 2) { const add = 2 - nt.dur; nt.dur += add; if (nt._seg) nt._seg.pulses += add; }
        });
        // Atemzeichen/Viertelstrich: ganz durchhalten (2 Achtel); halber Strich
        // (2 Achtel): 1 halten + 1 Pause; ganzer Strich im Stück (3): 2 halten + 1 Pause
        if (u.kind === 'bar' && !u.final) {
          const hold = (u.t === 'minima' || u.t === 'minor') ? 2 : u.t === 'maior' ? 1 : 2;
          let pv = null;
          for (let k = ui - 1; k >= 0 && !pv; k--) if (ln[k].kind === 'syl' && ln[k].notes.length) pv = ln[k];
          if (pv) {
            const nt = pv.notes[pv.notes.length - 1]; nt.dur += hold; if (nt._seg) nt._seg.pulses += hold;
            u._held = true; u._rest = (u.t === 'minima' || u.t === 'minor') ? 0 : 1;
          }
        }
      }));
    }

    if (opts.accomp) clLowParts(segs);

    // ABC-Text
    let head = 'X:' + (si + 1) + '\n';
    const hdr = (opts.headers && opts.headers[si]) || null;
    const title = hdr ? (hdr.title || '') : (sec.title || parsed.title || '');
    const subtitle = hdr ? (hdr.subtitle || '') : (sec.subtitle !== undefined ? sec.subtitle : parsed.subtitle) || '';
    head += clAbcTitleLines(title, subtitle);
    // Kopfzeile unter dem (Unter-)Titel: links (R:) z.B. "Ton 8", rechts
    // (C:) z.B. Transpositionshinweis -- abcjs setzt beide auf EINE Zeile
    // (links-/rechtsbündig), damit kollidieren sie nie mit Titel/Noten.
    const ann = (parsed.annotation || '').trim().replace(/;/g, '');
    const autoLeft = ann ? 'Ton ' + ann : '';
    const autoRight = (targetPc !== origPc) ? 'transponiert ' + secInfo.finalisOrig + ' → ' + secInfo.finalisTarget : '';
    const left = (hdr && hdr.left != null) ? hdr.left : autoLeft;
    const right = (hdr && hdr.right != null) ? hdr.right : autoRight;
    secInfo.autoLeft = autoLeft; secInfo.autoRight = autoRight;
    head += clAbcSideLines(left, right);
    models.push({ li: si, title, subtitle, left, right, reg: (hdr && hdr.reg) || '', sigFifths, accomp: !!opts.accomp, pedal: !!(opts.accomp && opts.pedal), lines, segs });
    head += 'M:none\nL:1/8\n%%stretchlast false\n';   // Build 480: letzte Zeile eines Abschnitts nie strecken (abcjs streckt sonst ab 66 % Füllung)
    if (opts.accomp) head += clAbcScoreHeader(!!opts.pedal);
    head += 'K:' + abcKey + ' clef=treble\n';
    let body = '', vNr = null;
    const vNrOn = gregVsNrOn(sec.gabc);
    lines.forEach((ln, li) => {
      let music = '';
      // Strophennummern am Zeilenanfang wiederholen (Build 510): vor der ersten Silbe der Zeile, ausser sie trägt die Nummer schon selbst
      const vRows = u => [u.text].concat(u.verses.map(v => v.text)), vErst = ln.find(u => u.kind === 'syl' && (u.text || u.verses));
      const vNrU = vNrOn && li && vNr && vErst && vErst.verses && !gregVsNrRows(vRows(vErst)) ? vErst : null, vNrZ = vNr;
      ln.forEach(u => { if (u.verses) vNr = gregVsNrRows(vRows(u)) || vNr; });
      // Strophen: lyrs[0] = Haupttext, lyrs[k] = Strophe k+1; Platzhalter gehen an alle Zeilen
      const nVerse = ln.reduce((mx, u) => Math.max(mx, u.verses ? u.verses.length : 0, u.vshort ? u.vshort.length : 0), 0), vshortAt = ln.findIndex(u => u.vshort);
      const lyrs = Array.from({ length: nVerse + 1 }, () => []);
      let lastVerseU = -1; ln.forEach((u, ui) => { if (u.verses) lastVerseU = ui; });
      const lyr = { push: x => lyrs.forEach(a => a.push(x)) };
      let measureAcc = {}; // "D" -> alt (Zeilenanfang = neue Messung)
      let lastLyricLen = 0;
      const low = { A: '', T: '', B: '' }, lowAcc = { A: {}, T: {}, B: {} }, lowRanges = { A: [], T: [], B: [] }, sRanges = [], lbRanges = [];
      const spacerOnly = str => (String(str).replace(/"[^"]*"/g, '').match(/y\d*/g) || []).map(x => ' ' + x).join('');
      const addLow = str => { if (opts.accomp) ['A', 'T', 'B'].forEach(v => { low[v] += str; }); };
      const emitLow = (sg) => {
        const vc = sg.voicing || {};
        ['A', 'T', 'B'].forEach(v => {
          const n = vc[v];
          if (!n) { low[v] += ' x' + (sg.pulses > 1 ? sg.pulses : ''); return; }
          const key = String(n.D);
          const shown = key in lowAcc[v] ? lowAcc[v][key] : keyAlt[clMod(n.D, 7)];
          const needAcc = shown !== n.alt;
          if (needAcc) lowAcc[v][key] = n.alt;
          const nn = sg.next && sg.next.voicing && sg.next.voicing[v];
          const tie = sg.tieNext && nn && nn.D === n.D && nn.alt === n.alt;
          const parts = clAbcLen(sg.pulses);
          const start = low[v].length + 1;
          low[v] += ' ' + parts.map((pp, pi) => clAbcPitch(n.D, n.alt, needAcc && pi === 0) + pp).join('-') + (tie ? '-' : '');
          lowRanges[v].push({ s: start, e: low[v].length, key: sg.key });
        });
      };
      // letzter Trennstrich der Zeile: nichts mehr dahinter setzen, damit er
      // direkt am Zeilenende steht (sonst endet die Zeile mit Leerraum nach dem Strich)
      let lastBarIdx = -1; ln.forEach((u, ui) => { if (u.kind === 'bar') lastBarIdx = ui; });
      const tailAfterBarEmpty = lastBarIdx >= 0 && ln.slice(lastBarIdx + 1).every(u => u.kind === 'ann');
      ln.forEach((u, ui) => {
        const barAtLineEnd = tailAfterBarEmpty && ui === lastBarIdx;
        // Notenlose Texte (iij., Ant., * ...) als Unter-Beschriftung auf einem
        // unsichtbaren Platzhalter; clPlaceLyricAnnotations() schiebt sie nach
        // dem Rendern exakt auf die Grundlinie der Textzeile.
        // Platzhalterbreite (abcjs: y<n>, ca. 8 px je Einheit) so gross, dass
        // der Text weder mit der vorigen noch der folgenden Silbe kollidiert
        // (Silbentext steht mittig unter seiner Note).
        // Position wie im Choralsatz: vor einer Silbe (z.B. "Ant.") steht der
        // Text direkt links vor dem Silbentext; vor einem Trennstrich (z.B.
        // "iij.") mittig unter dem Strich. Die Art wird per unsichtbarem
        // Markerzeichen an clPlaceLyricAnnotations() übergeben.
        const annJoined = (u.ann || []).join(' ').replace(/"/g, "'").replace(/~/g, ' ');
        let annTxt = '', annAfter = '';
        if (annJoined) {
          const tw = annJoined.length * 7.5;
          if (u.kind === 'syl') {
            annTxt = '"@0,0' + CL_MARK_SYL + annJoined + '"y' + Math.max(1, Math.round((tw + 12) / 8));
          } else if (u.kind === 'ann' && u.free) {
            // freier Text in der Textzeile: steht an seiner eigenen Stelle
            annTxt = '"@0,0' + CL_MARK_FREE + annJoined + '"y' + String(Math.max(1, Math.round((tw + 14) / 8))).padStart(4, '0');   // vierstellig: clFixFreeText() stellt nach
          } else {
            const px = tw / 2 + lastLyricLen * 4 + 6;
            annTxt = '"@0,0' + CL_MARK_BAR + annJoined + '"y' + Math.max(1, Math.round(px / 8));
            annAfter = ' y' + Math.max(1, Math.round((tw / 2 + 6) / 8));
          }
        }
        if (u.kind === 'syl') {
          music += ' ';
          if (annTxt) { music += annTxt + ' '; addLow(spacerOnly(annTxt)); lyr.push('*'); } // abcjs vergibt «*» auch an Platzhalter (y)
          if (u.vshort) music += '"@0,0' + CL_MARK_VTR + u.vshort.map(v => v.text.replace(/"/g, "'")).join(CL_MARK_VTX) + '"';   // clPlaceLyricAnnotations() setzt sie unter die Silbe
          if ((opts.hints || {})[u.lbKey]) { u.hint = opts.hints[u.lbKey]; music += '"^' + CL_MARK_REG + u.hint + '"'; }   // Registerwechsel, Spielhinweis (Build 542)
          const multi = u.notes.length > 1;
          if (multi) music += '(';
          const sylStartPos = music.length;
          u.notes.forEach((nt, k) => {
            if (opts.accomp && nt._low) emitLow(nt._low);
            const noteStart = music.length;
            const key = String(nt.pitch.D);
            const shown = key in measureAcc ? measureAcc[key] : keyAlt[clMod(nt.pitch.D, 7)];
            const needAcc = shown !== nt.pitch.alt;
            if (needAcc) measureAcc[key] = nt.pitch.alt;
            const parts = clAbcLen(nt.dur);
            nt._np = parts.length; // übergebundene Teilnoten belegen in abcjs je eine Textsilbe
            let s = '';
            if (nt.ten && !nt.lng) s += '!tenuto!';
            parts.forEach((p, pi) => {
              if (pi > 0) s += '-';
              const pitchStr = clAbcPitch(nt.pitch.D, nt.pitch.alt, needAcc && pi === 0);
              if (nt.liq && pi === 0) nt._liqOffset = music.length + s.length;
              s += pitchStr + p;
            });
            music += s;
            if (nt._seg) sRanges.push({ s: noteStart, e: music.length, key: nt._seg.key, note: { anchor: nt._anchor, segStart: nt._seg.notes[0] === nt, mergeable: !!nt._mergeable, auto: !!nt._autoBoundary } });
          });
          if (multi) music += ')';
          lbRanges.push({ s: sylStartPos, e: music.length, lb: { key: u.lbKey, start: !!u.lbStart, want: !!u.lbWant, chBrk: !!u.chBrk, set: lbOpt[u.lbKey], pb: !!u.pbWant, hint: u.hint || '' } });
          // Lyrics: erste Note = Silbe, weitere Noten = "_" (Silbe gehalten)
          // Text nach den Strophen (z.B. «Amen») auf der untersten Strophenzeile
          const toLast = nVerse > 0 && !u.verses && ln.indexOf(u) > lastVerseU && !(vshortAt >= 0 && ln.indexOf(u) >= vshortAt);
          lyrs.forEach((arr, vi) => {
            let vt = toLast ? (vi === nVerse ? u.text : '') : vi === 0 ? u.text : (u.verses && u.verses[vi - 1] ? u.verses[vi - 1].text : '');
            if (vt && u === vNrU && vNrZ[vi]) vt = vNrZ[vi] + '. ' + vt;
            const vh = toLast ? (vi === nVerse && u.hyphen) : vi === 0 ? u.hyphen : !!(u.verses && u.verses[vi - 1] && u.verses[vi - 1].hyphen);
            // Strophennummer vor der Silbe («1. Ne», Wortende): abcjs zentriert den breiten Text unter der Note, rechts fehlte dann
            // die Lücke zur Folgesilbe («1. Nei- ra-») – zwei geschützte Leerzeichen anhängen (zählen bei der Breite mit, Build 465)
            // Mit Trennstrich: Strich als Zeichen («\\-») und danach Abstand (der abcjs-Silbenstrich klebte sonst an der Folgesilbe: «2. Pec-ca-»)
            const vNum = vt && /^\s*\d+\.\s+\S/.test(vt);
            if (vt) arr.push(clAbcEscapeLyric(vt) + (vNum ? (vh ? '\\-\u00a0~' : '\u00a0~') : vh ? '-' : ''));
            else arr.push('*');
            for (let k = 0; k < u.notes.length; k++) {
              if (k > 0) arr.push(vh || !vt ? '*' : '_');
              for (let q = 1; q < (u.notes[k]._np || 1); q++) arr.push('*'); // Bindebogen-Fortsetzung: Silbe nicht verschieben
            }
          });
          u._notesRef = u.notes;
          lastLyricLen = u.notes.length > 1 ? 0 : (u.text || '').length;
        } else if (u.kind === 'bar') {
          if (annTxt) { music += ' ' + annTxt; addLow(spacerOnly(annTxt)); lyr.push('*'); }
          // Wiedergabe (opts.playRests): Divisiones als unsichtbare Pausen
          // (x), damit nicht über die Atempause hinweggespielt wird.
          // Dauer in Achteln: minima 2, minor 2, maior 2, finalis 3.
          const pr = opts.playRests && !u.final ? (u._held ? (u._rest || 0) : (({ minima: 2, minor: 2, maior: 2 })[u.t] || 3)) : 0;
          if (u.t === 'minima' && !u.final) { music += pr ? ' !breath!x' + pr : ' !breath!y'; addLow(pr ? ' x' + pr : ' y'); lyr.push('*'); }
          else {
            if (pr) { const xr = ' x' + (pr > 1 ? pr : ''); music += xr; addLow(xr); lyr.push('*'); }
            const bs = ' ' + (u.final ? '|]' : u.t === 'minor' ? '|' : '||');
            music += bs; measureAcc = {}; addLow(bs);
            lowAcc.A = {}; lowAcc.T = {}; lowAcc.B = {};
          }
          if (annAfter && !u.final && !barAtLineEnd) { music += annAfter; addLow(annAfter); lyr.push('*'); }
        } else if (u.vtext) {
          // Platzhalter mit allen Zeilen als Anmerkung; clPlaceLyricAnnotations() setzt sie hinter die letzte Silbe auf die Strophenzeilen
          const tx = u.verses.map(v => v.text.replace(/"/g, "'"));
          const sp = 'y' + Math.max(1, Math.round((Math.max(...tx.map(t => t.length)) * 7.5 + 14) / 8));
          music += ' "@0,0' + CL_MARK_VTX + tx.join(CL_MARK_VTX) + '"' + sp; addLow(' ' + sp); lyr.push('*');
        } else if (u.kind === 'ann') {
          music += ' ' + annTxt; addLow(spacerOnly(annTxt)); lyr.push('*');
        }
      });
      // Fester Zeilenumbruch (Choral ⏎ / Orgel): abcjs würde die kurze Zeile auf
      // die ganze Breite ziehen – unsichtbarer Platzhalter am Ende hält die Noten
      // in normalem Abstand, der Rest der Notenlinie bleibt leer.
      // Build 479: immer vierstellig («y0527») – clRenderAbc misst nach dem Zeichnen und korrigiert den Wert, ohne Textlängen zu ändern
      if (ln._forced) {
        const pad = ' y' + String(Math.min(9999, Math.max(1, Math.round((cap - ln._w) * NT_LB_PAD)))).padStart(4, '0');
        music += pad; addLow(pad); lyr.push('*');
      }
      const sPrefix = opts.accomp ? '[V:S] ' : '';
      const lead = music.length - music.trimStart().length;
      const lineStart = abcAll.length + head.length + body.length + sPrefix.length - lead;
      ln.forEach(u => (u._notesRef || []).forEach(nt => { if (nt._liqOffset !== undefined) liqChars.push(lineStart + nt._liqOffset); }));
      sRanges.forEach(r => segRanges.push({ start: lineStart + r.s, end: lineStart + r.e, key: r.key, note: r.note }));
      lbRanges.forEach(r => sylRanges.push({ start: lineStart + r.s, end: lineStart + r.e, lb: r.lb }));
      body += sPrefix + music.trim() + '\n';
      lyrs.forEach(a => { body += 'w: ' + a.join(' ') + '\n'; });
      if (opts.accomp) {
        ['A', 'T', 'B'].forEach(v => {
          const pre = '[V:' + v + '] ';
          const ld = low[v].length - low[v].trimStart().length;
          const base = abcAll.length + head.length + body.length + pre.length - ld;
          lowRanges[v].forEach(r => segRanges.push({ start: base + r.s, end: base + r.e, key: r.key }));
          body += pre + (low[v].trim() || 'y') + '\n';
        });
      }
    });
    abcAll += head + body + '\n';
  });
  return { abc: abcAll, liqChars, info, infos, segRanges, sylRanges, segInfo, models };
}


