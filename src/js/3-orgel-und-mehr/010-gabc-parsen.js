// ── TAB SWITCHING (editor ↔ GABC) ──────────────────────────────────
// ══════════════════════════════════════════════════════════════
// ── KLASSISCHE ÜBERTRAGUNG (Choral → moderne Notation, ABC/abcjs) ──
// ══════════════════════════════════════════════════════════════
// Übertragungsregeln (recherchiert, Solesmes-Praxis, vgl. "Guide to
// Singing Chant", CC Watershed; WIMA-Einführung zur Übertragung):
//  - Grundwert Punctum = 1 Puls = Achtel (L:1/8), keine Taktart (M:none).
//  - Punctum mora (.) verdoppelt den Wert -> Viertel (.. -> +2).
//  - Wiederholte Töne gleicher Höhe ohne Trennung (Bi-/Tristropha,
//    Bi-/Trivirga, Pressus) = EIN Ton mit summierter Dauer (2/3 Pulse).
//  - Horizontales Episem = leichte Dehnung; gesetzt als Viertel (seit Build 289), liqueszent als Tenuto.
//    Gehäuft hinter der letzten Note («fhg___») gilt es für ebenso viele Noten davor (Build 526).
//  - Quilisma: die VORANGEHENDE Note wird leicht gedehnt -> Tenuto dort;
//    die Quilisma-Note selbst ist eine normale Note.
//  - Liqueszenz: kleine Note mit normalem Wert.
//  - b molle (x) gilt bis zum nächsten Trennstrich (Standard, opts.flatToBar)
//    bzw. streng nach Solesmes bis Wortende; y hebt auf.
//  - Divisio minima -> Atemzeichen, minor -> Taktstrich, maior ->
//    Doppelstrich, finalis -> Doppelstrich (am Schluss Schlussstrich).
//  - Asteriskus (Ende der Intonation) ist selbst keine Pause; Atemzeichen dort nur auf Wunsch (opts.starBar, Build 529).
//  - Noten einer Silbe werden gebalkt und bei Melisma mit Bogen verbunden.
// Tonhöhe: Do-Schlüssel-Linie = C, Fa-Schlüssel-Linie = F; Oktavlage wird
// automatisch so gewählt, dass die Melodie mittig im Violinschlüssel liegt.
// Transposition: Finalis (Schlusston) -> gewählter Zielgrundton, mit
// korrekter Buchstaben-Schreibung (Intervall aus Stufen + Halbtönen);
// Vorzeichnung = transponierte Ausgangsvorzeichnung (Modus bleibt erhalten).

const CL_LETTERS = ['C','D','E','F','G','A','B'];
const CL_NAT_PC  = [0,2,4,5,7,9,11];
const CL_FIFTHS  = [0,2,4,-1,1,3,5]; // Quintenzirkel-Position der Stammtöne
const CL_MODE_NAMES = ['ion','dor','phr','lyd','mix','aeo','loc'];
const CL_MODE_DE = ['ionisch','dorisch','phrygisch','lydisch','mixolydisch','äolisch','III./IV. Ton'];   // auf H notierter III./IV. Ton (Kyrie XVIII); «lokrisch» ist kein Kirchenton (Build 537)

function clMod(a, n) { return ((a % n) + n) % n; }

// Diatonische Nummer D = Oktave*7 + Stufe (C=0 … B=6); pc = Tonhöhenklasse
function clPcOf(step, alt) { return clMod(CL_NAT_PC[clMod(step, 7)] + alt, 12); }

function clCleanText(t) {
  return String(t || '')
    .replace(/<alt>[\s\S]*?<\/alt>/gi, '').replace(/<v>[\s\S]*?<\/v>/gi, '')
    .replace(/\[[^\]]*\]/g, '') // Übersetzung [..] gehört nicht in die Orgel-Textzeile
    .replace(/<\/?(?:i|b|ul|c|sc|tt|v|e|nlba|clear|pr|alt|eu)[^>]*>/gi, '')
    .replace(/<sp>([^<]*)<\/sp>/gi, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[{}]/g, '')
    .replace(/(^|\s)R\/\.?(?=\s|$)/g, '$1℟.').replace(/(^|\s)V\/\.?(?=\s|$)/g, '$1℣.')   // wie im Choral (Build 501)
    .replace(/_/g, '') // gabc-Kursivzeichen («_é_», «m_i_nus») gehört nicht in die Orgel-Textzeile (Build 463)
    .replace(/\s+/g, ' ')
    .trim();
}

// Strophenzeilen: gemeinsame Hilfen für Choral, Orgel und Assistent (170-strophen-…)
const NT_VS_NUM = /^\s*(\d+)\.\s*/;
const gregVsEl = x => String(x || '').replace(/\{?<e>([^<]*)<\/e>\}?/g, '_$1_').replace(/<\/?i>/g, '');
const NT_VS_RESP = /^\s*(?:℟|R\/)\.?\s*/;
const gregVsClean = x => gregVsEl(x).replace(/<[^>]*>/g, '').replace(/[{}]/g, '').replace(NT_VS_NUM, '').replace(NT_VS_RESP, '').replace(/\s+([.,;:!?])/g, '$1').replace(/-$|(?<!_\p{L}+)_$/u, '').trim();
const gregVsNz = x => String(x || '').replace(/<[^>]*>/g, '').toLowerCase().normalize('NFD').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/j/g, 'i').replace(/[^a-z]/g, '');
// Strophennummern am Anfang jeder Notenzeile (Build 510, Wunsch Matthias): Kopffeld «notator-verse-numbers: off» schaltet sie ab
function gregVsNrOn(g) { return !/(^|\n)\s*notator-verse-numbers:\s*off/i.test(String(g || '').split('%%')[0]); }
// Nummer je Textzeile aus den Silben, die sie tragen («2. As-», «3. Per»); die 1. Strophe trägt oft keine. null = Strophen ohne Nummern
function gregVsNrRows(rows) {
  const m = rows.map(t => { const x = /^\s*(\d+)\.(?!\d)/.exec(String(t || '')); return x ? +x[1] : 0; }), k = m.findIndex((n, i) => i > 0 && n > 0);
  return k < 0 ? null : rows.map((_, i) => m[i] || Math.max(0, m[k] - k + i) || '');
}
// Kurzform des Kehrverses unter dessen erster Silbe? base/verses ohne Zeichen: alle gleich, beginnen wie die Silbe und sind länger –
// mit weiterem Wort («In» / «In cordis.») oder als ganzes Wort über einer Wortsilbe («Sal-» / «Salve.»)
function gregVsShortRow(base, cont, nz, raw) {
  return !!base && nz.length > 0 && nz.every(x => x === nz[0]) && nz[0].length > base.length && nz[0].startsWith(base) &&
    raw.every(x => (/\p{L}[{}]*\s+\S/u.test(String(x).replace(/^\s*(?:℟|R\/)\.?\s*/, '')) || cont) && !/-\s*$/.test(x));
}

// ── 1. GABC parsen ──────────────────────────────────────────────
// Ergebnis: { title, annotation, mode, events[] }
// events: {k:'note', D, alt, dur, ten, liq, quil, sylStart, text, wordEnd, hyphen}
//         {k:'bar', t:'minima'|'minor'|'maior'|'finalis'}
//         {k:'text', text}   (Silbe ohne Noten, z.B. "iij.", "Ant.", "*")
const CL_MARK_ONLY_RE = /^\s*(?:(?:[VR]\s*\/|[℣℟])\.?|i{1,3}j\.|Ps\.|Ant\.|\*)\s*$/;
const CL_LABEL_RE = /^(?:Ant|Cant|Resp|Vers|Intr|Grad|Tract|Seq|Off|Comm?|Hymn|Inv|Psal|All|Cho|Chor|Sch|Sac|Cel|Omn|bis|ter|i+j)$/i;   // Beschriftungen mit Punkt ab drei Buchstaben
const CL_VR_RE = /^\s*(?:[VR]\s*\/|[℣℟])/;
function clParseGabc(gabc, popts) {
  const flatToBar = !!(popts && popts.flatToBar); // ♭ gilt bis zum nächsten Trennstrich statt bis Wortende
  const out = { title: '', subtitle: '', annotation: '', mode: '', events: [], rawNotes: 0 };   // rawNotes: gedruckte Noten; ev.src/srcN = welche davon (Mitlesen im Choral)
  let body = gabc;
  const hdrSplit = gabc.match(/^([\s\S]*?)\n?%%\s*\n?([\s\S]*)$/);
  if (hdrSplit && /:/.test(hdrSplit[1])) {
    body = hdrSplit[2];
    hdrSplit[1].split(/\n/).forEach(line => {
      const m = line.match(/^\s*([\w-]+)\s*:\s*(.*?);?\s*$/);
      if (!m) return;
      const key = m[1].toLowerCase(), val = m[2];
      if (key === 'name') out.title = clCleanText(val);
      else if (key === 'notator-subtitle') out.subtitle = val.replace(/\\n/g, '\n');
      else if (key === 'annotation') out.annotation = out.annotation ? out.annotation + ' ' + val : val;
      else if (key === 'mode') out.mode = val;
    });
  }
  body = body.replace(/%[^\n]*/g, ''); // Kommentare

  // Schlüssel-Zustand
  let clefType = 'c', clefLine = 3, clefFlat = false;
  const clefD = () => (clefType === 'c' ? 4 * 7 + 0 : 4 * 7 + 3) - (clefType === 'f' ? 7 : 0);
  const letterIdx = ch => ch.toLowerCase().charCodeAt(0) - 97; // a=0 … m=12
  const DofLetter = ch => clefD() + (letterIdx(ch) - (1 + 2 * clefLine));

  let activeAcc = {};       // D -> alt  (b molle / Auflösung / Kreuz)
  const accReset = () => { activeAcc = {}; };
  const altFor = D => {
    if (D in activeAcc) return activeAcc[D];
    if (clefFlat && clMod(D, 7) === 6) return -1; // Schlüssel mit b (cb3/cb4)
    return 0;
  };

  let pendingText = '';        // notenlose Silbe, wird der nächsten Silbe vorangestellt
  let pendingTextHyphen = false;
  let lastNoteEv = null;

  const groupRe = /([^()]*)\(([^)]*)\)/g;
  let m, firstGroup = true;
  const sylls = [];
  while ((m = groupRe.exec(body))) { const vp = m[1].split('|'); sylls.push({ raw: vp[0], notes: m[2], verses: vp.length > 1 ? vp.slice(1) : null }); }

  // Wortgrenzen: Silbe beginnt neues Wort, wenn ihr Text mit Leerraum
  // beginnt (oder erste Silbe). Wortende = nächste Silbe beginnt neues Wort.
  sylls.forEach((s, i) => {
    s.newWord = firstGroup || /^\s/.test(s.raw) || s.raw === '';
    firstGroup = false;
    s.text = clCleanText(s.raw);
  });
  for (let i = 0; i < sylls.length; i++) {
    // nächste Silbe MIT Text bestimmt, ob das Wort weitergeht
    let j = i + 1;
    while (j < sylls.length && !sylls[j].text && sylls[j].raw === '') j++;
    sylls[i].wordContinues = j < sylls.length && sylls[j].text !== '' && !/^\s/.test(sylls[j].raw);
  }

  sylls.forEach(s => {
    if (s.text && s.newWord && !flatToBar) accReset();
    const n = s.notes;
    let i = 0;
    let sylNotesStart = true;
    let sepSinceLast = true;     // Trennung zum vorigen Ton (für Tonwiederholungs-Verschmelzung)
    let prevInGroup = null;
    let hadNote = false;
    let run = [];                // gedruckte Noten seit der letzten Trennung (für gehäufte Episemata «fhg___»)
    const textHere = s.text;

    const startSyllableIfNeeded = ev => {
      if (!sylNotesStart) return;
      sylNotesStart = false;
      if (textHere || pendingText) {
        let txt = textHere;
        if (pendingText) txt = pendingText + (pendingTextHyphen ? '-' : ' ') + textHere;
        pendingText = '';
        ev.sylStart = true;
        ev.text = txt;
        ev.hyphen = s.wordContinues;
        if (s.verses && textHere) ev.verses = s.verses.map(v => { const t = clCleanText(String(v).replace(/-\s*$/, '')); return { text: t, hyphen: /-\s*$/.test(v) }; });
        // Kehrvers-Kurzform unter der ersten Silbe des Kehrverses (Build 510): eigene Zeilen, nicht an die Notenbreite gebunden
        if (ev.verses) { const vv = ev.verses.filter(v => v.text.trim()); if (vv.length && gregVsShortRow(gregVsNz(gregVsClean(textHere)), !!s.wordContinues, vv.map(v => gregVsNz(gregVsClean(v.text))), vv.map(v => v.text + (v.hyphen ? '-' : '')))) { ev.vshort = ev.verses; delete ev.verses; } }
      }
    };

    while (i < n.length) {
      const c = n[i];
      const rest = n.slice(i);
      if (!/[a-mA-M\[\-@]/.test(c)) run = [];   // «/», «!», Leerzeichen, Striche … trennen
      // Schlüssel
      const cm = rest.match(/^(c|f)(b?)([1-5])(?:@[cf]b?[1-5])?/); // Doppelschlüssel: erster Teil gilt
      if (cm && (i === 0 || /[\s:;,]/.test(n[i - 1]))) {
        clefType = cm[1]; clefFlat = cm[2] === 'b'; clefLine = parseInt(cm[3], 10);
        run = []; i += cm[0].length; continue;
      }
      // Divisiones
      const dm = rest.match(/^(::|:|;|,|`)(\??'?[0-9]*)/);
      if (dm) {
        const t = dm[1] === '::' ? 'finalis' : dm[1] === ':' ? 'maior' : dm[1] === ';' ? 'minor' : 'minima';
        // «Lumen. *» vor dem Doppelstrich: der Stern gehört zum Stichwort davor, nicht zum nächsten Vers (Build 532)
        if (t === 'finalis' && /^\*+$/.test(textHere) && !hadNote && sylNotesStart && !pendingText && (out.events[out.events.length - 1] || {}).k === 'note') { out.events.push({ k: 'text', alone: true, text: textHere }); sylNotesStart = false; }
        else if (textHere && !hadNote && sylNotesStart) { out.events.push({ k: 'text', bar: true, text: pendingText ? pendingText + ' ' + textHere : textHere }); pendingText = ''; sylNotesStart = false; }
        else if (pendingText) { out.events.push({ k: 'text', text: pendingText }); pendingText = ''; } // notenloser Text vor dem Strich (z.B. "Ende()" oder "te.()") nicht verlieren
        out.events.push({ k: 'bar', t });
        accReset();
        sepSinceLast = true; prevInGroup = null;
        i += dm[0].length; continue;
      }
      // Klammer-Attribute [..]
      if (c === '[') { const e = n.indexOf(']', i); i = e < 0 ? n.length : e + 1; continue; }
      if (c === '/' || c === ' ') { sepSinceLast = true; i++; continue; }
      if (c === '!') { i++; continue; }
      if (c === 'z' || c === 'Z') {
        i++;
        if (n[i] === '0') { i++; continue; } // z0 = nur Custos, kein Umbruch
        if (n[i] === '+' || n[i] === '-') i++;
        out.events.push({ k: 'brk' }); // Zeilenumbruch im Choral (gilt standardmässig auch für die Orgel)
        continue;
      }
      if (/[a-mA-M]/.test(c)) {
        const nx = n[i + 1] || '';
        // Vorzeichen-Deklaration (z.B. "ix" = b auf i)
        if (nx === 'x' || nx === 'y' || nx === '#') {
          const D = DofLetter(c);
          activeAcc[D] = nx === 'x' ? -1 : nx === '#' ? 1 : 0;
          run = []; i += 2;
          while (n[i] === '?' || n[i] === '#' && nx === '#') i++;
          continue;
        }
        if (nx === '+') { run = []; i += 2; continue; } // Custos
        // Note mit Modifikatoren
        const D = DofLetter(c);
        let j = i + 1;
        let mora = 0, ten = false, epi = 0, liq = false, quil = false, sv = 0;   // sv: «jvv» / «jss» = zwei Noten auf derselben Höhe, «jsss» drei (GregoBase, Build 506)
        while (j < n.length) {
          const d = n[j];
          if (d === '.') { mora++; j++; }
          else if (d === '_') {
            // Gehäufte Episemata gehören wie im Choral (exsurge, GregoBase) zu den Noten davor: «fhg___» = f_h_g_ (Build 526). Mit Ausrichtung
            // (3–5) bleibt das nächste auf derselben Note.
            ten = true; j++; let z = ''; while (/[0-5]/.test(n[j] || '')) z += n[j++];
            if (epi || !/[3-5]/.test(z) || /0/.test(z)) epi++;
          }
          else if (d === "'") { j++; while (/[01]/.test(n[j] || '')) j++; }
          else if (d === '~' || d === '<' || d === '>') { liq = true; j++; }
          else if (d === 'w' || d === 'W') { quil = true; j++; }
          else if (d === 's' || d === 'v' || d === 'V') { sv++; j++; }
          else if (/[oOrRq=@\-]/.test(d)) { j++; while (/[0-9]/.test(n[j] || '')) j++; }
          else if (/[0-9]/.test(d)) { j++; }
          else if (d === '[') { const e = n.indexOf(']', j); j = e < 0 ? n.length : e + 1; }
          else break;
        }
        i = j;
        const alt = altFor(D), rep = Math.max(1, sv), src = out.rawNotes; out.rawNotes += rep;
        run.slice(1 - epi).forEach(x => { if (epi > 1) x.ten = true; });
        // Tonwiederholung ohne Trennung -> verschmelzen (Stropha, Pressus, Bivirga)
        if (prevInGroup && !sepSinceLast && prevInGroup.D === D && prevInGroup.alt === alt && !prevInGroup.liq) {
          prevInGroup.dur += rep + mora; prevInGroup.srcN += rep;
          if (ten) prevInGroup.ten = true;
          if (liq) prevInGroup.liq = true;
          for (let r = 0; r < rep; r++) run.push(prevInGroup);
          sepSinceLast = false;
          continue;
        }
        // Note vor dem Quilisma wird gedehnt – auch über die Silbengrenze
        // hinweg (nicht über einen Trennstrich: dann ist das letzte Ereignis ein Strich)
        if (quil) {
          const pv = out.events[out.events.length - 1];
          if (pv && pv.k === 'note') { pv.ten = true; pv.preQuil = true; }
        }
        const ev = { k: 'note', D, alt, dur: rep + mora, ten, liq, src, srcN: rep };
        startSyllableIfNeeded(ev);
        out.events.push(ev);
        for (let r = 0; r < rep; r++) run.push(ev);
        prevInGroup = ev; lastNoteEv = ev; hadNote = true;
        sepSinceLast = false;
        continue;
      }
      i++; // unbekanntes Zeichen überspringen
    }
    // Silbe ganz ohne Noten und ohne Divisio -> an nächste Silbe hängen
    // (Rubriken wie <i>Ant.</i> bleiben eigenständige Beschriftung; eine
    // gewöhnliche notenlose Silbe -- z.B. das elidierte "i" in "e-lé-i-son"
    // -- wird dem Text der nächsten Silbe vorangestellt.)
    if (!hadNote && sylNotesStart && textHere) {
      // Direkt nach einem Trennstrich («(::) ℟. Roráte.()», «Text ohne Noten»): eigener Textblock an dieser Stelle,
      // nicht vor die erste Silbe des nächsten Abschnitts kleben (Build 465)
      let lastEv = null; for (let k = out.events.length - 1; k >= 0; k--) { if (out.events[k].k !== 'brk') { lastEv = out.events[k]; break; } }
      // Ausnahme (Build 478, Meldung Matthias): eine reine Beschriftung wie «<i>Ps.</i>», «Vs.», «℣.» gehört vor die nächste Silbe
      // («Ps. Cæ-li»), nicht als eigener Block vor den Zeilenumbruch – nur ein Wort, mit Punkt, höchstens 5 Buchstaben.
      const lbl = String(textHere).replace(/<[^>]*>/g, '').replace(/_/g, '').trim();
      // Dahinter darf noch eine Nummer stehen («Ps. 94.», «Ant. 2», «℣. II.»; Build 499)
      const lw = lbl.split(/\s+/), l0 = lw[0];
      // Nur bekannte Abkürzungen oder Kursives: «Lumen.» (Stichwort der Antiphon, fünf Buchstaben) rutschte sonst vor den nächsten Vers (Build 532)
      const lz = l0.replace(/[^\p{L}℣℟]/gu, '');
      const isLabel = /\.$/.test(l0) && lz.length <= 5 && (lz.length < 3 || /<i>/i.test(s.raw) || /_/.test(s.raw) || CL_LABEL_RE.test(lz)) && lw.slice(1).every(x => /^(\d+|[IVXLC]+)[.,]?$/.test(x));
      if (!pendingText && !isLabel && lastEv && (lastEv.k === 'bar' || (lastEv.k === 'text' && lastEv.alone))) {
        out.events.push({ k: 'text', alone: true, text: textHere });
      } else if (!pendingText && isLabel && lastEv && lastEv.k === 'bar') {
        out.events.push({ k: 'text', bar: true, text: textHere });   // wie eine Strich-Beschriftung: vor die erste Silbe danach
      } else if (/<i>|<sp>/i.test(s.raw)) {
        out.events.push({ k: 'text', text: pendingText ? pendingText + ' ' + textHere : textHere }); pendingText = '';
      } else {
        pendingText = pendingText ? pendingText + (pendingTextHyphen ? '-' : ' ') + textHere : textHere;
        pendingTextHyphen = s.wordContinues;
      }
    }
    // Kehrvers-Kurzform am Ende der Strophenzeilen («|℟. In cordis.()», Build 501)
    if (!hadNote && !textHere && s.verses && s.verses.some(v => String(v).trim())) out.events.push({ k: 'vtext', verses: s.verses.map(v => ({ text: clCleanText(String(v)), hyphen: false })) });
    if (!s.wordContinues && hadNote && !flatToBar) accReset();
  });
  if (pendingText) out.events.push({ k: 'text', text: pendingText }); // notenloser Text ganz am Schluss
  if (popts && popts.starBar) clStarBars(out.events);
  return out;
}

// Atemzeichen beim Asteriskus der Intonation, wenn im Choral dort kein Strich steht (Schalter «* Pause», Build 529; Regeln: docs/begleitsatz-regelwerk.md,
// Abschnitt 16). Nur der erste «*» eines Stücks bzw. nach einem Doppelstrich und nur vor dem ersten halben/ganzen Strich: Ein späterer «*» zeigt
// den Wiedereinsatz des Chors an («pedum * tuórum»), «**» den gemeinsamen Schluss – dort setzt auch die NOH keinen Strich.
function clStarBars(evs) {
  let offen = true, nachher = false, last = -1;   // last: Stelle der letzten Note, −1 nach einem Strich
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i], t = String(e.text || '').trim();
    if (e.k === 'bar') { last = -1; nachher = false; offen = e.t === 'finalis' || (offen && e.t === 'minima'); continue; }
    if (e.k === 'text') { if (/(^|[^*])\*$/.test(t)) nachher = true; continue; }
    if (e.k !== 'note') continue;
    if (e.sylStart) {
      if (nachher || /^\*(?!\*)/.test(t)) {
        if (offen && last >= 0) { evs.splice(last + 1, 0, { k: 'bar', t: 'minima', star: true }); i++; }
        offen = false;
      }
      nachher = /[^*]\*$/.test(t);
    }
    last = i;
  }
}

// ── 2. Transposition ──────────────────────────────────────────
// Intervall = (diatonische Stufen d, Halbtöne semi) von Finalis -> Ziel.
function clSpellTranspose(D, alt, d, semi) {
  const nD = D + d;
  const natDiff = (Math.floor(nD / 7) * 12 + CL_NAT_PC[clMod(nD, 7)]) - (Math.floor(D / 7) * 12 + CL_NAT_PC[clMod(D, 7)]);
  return { D: nD, alt: alt + (semi - natDiff) };
}

// Build 536 (Meldung Matthias, Nos autem): Introitus und Responsorien enden im Druck oft nicht auf der Finalis, sondern mit dem Psalmton oder dem
// wiederholten Anfang («Nos autem.» auf F, Modus IV). Gibt es vor «Ps.»/℣ eine Antiphon, die auf der Finalis des angegebenen Modus schliesst, gilt
// diese – aber nur, wenn die letzte Note des Stücks eine andere ist. Messung an 8278 GregoBase-Stücken: Regelwerk, Abschnitt 18.
const CL_PS_RE = /^\s*(?:<[^>]*>)*\s*(?:Ps\b|Vs\.|V\/|℣)/;
function clFinalis(parsed) {
  if (parsed._fin) return parsed._fin;
  const l = clFinalisLetzte(parsed), m = clModeNumber(parsed), soll = m ? CL_TONUS[m][0] : -1; let r = l;
  if (m && !(clMod(l.D, 7) === soll && !l.alt)) {
    let last = null, n = 0;
    for (const e of parsed.events) {
      if (CL_PS_RE.test(e.text || '') && n > 5) { if (clMod(last.D, 7) === soll && !last.alt) r = { D: last.D, alt: last.alt }; break; }
      if (e.k === 'note') { last = e; n++; }
    }
  }
  return parsed._fin = r;
}
// Wiederholter Anfang am Schluss («Nos autem.»): Zahl seiner Noten, sonst 0 – gleiche Töne und gleicher Text wie der Stückanfang, kürzer als die Antiphon
function clStichwort(parsed) {
  const ev = parsed.events, N = ev.filter(e => e.k === 'note'), nz = t => String(t || '').toLowerCase().replace(/<[^>]*>/g, '').normalize('NFD').replace(/[^a-z]/g, '');
  let q = ev.length - 1; while (q >= 0 && ev[q].k !== 'note') q--;
  let a = q; while (a >= 0 && !(ev[a].k === 'bar' && ev[a].t === 'finalis')) a--;
  const S = ev.slice(a + 1, q + 1).filter(e => e.k === 'note'), n = S.length; if (a < 0 || n < 2 || n * 3 > N.length) return 0;
  return S.every((e, i) => e.D === N[i].D && e.alt === N[i].alt && (nz(e.text) === nz(N[i].text) || (!i && nz(N[i].text).endsWith(nz(e.text))))) ? n : 0;
}
// Ältere Dateien: Grundton und gewählte Akkorde waren auf die letzte Note bezogen. Beim Laden einmal umrechnen, damit Tonhöhe und Akkorde gleich bleiben.
function clFinalMigrate(state) {
  const c = state && state.classic; if (!c || typeof c !== 'object' || c.finV === 2) return;
  const secs = state.multiSection && Array.isArray(state.sections) && state.sections.length > 1 ? state.sections : [state], ovs = c.chordOverrides || {};
  secs.forEach((sec, i) => {
    const cfg = i ? (c.secs || {})[sec && sec.id ? sec.id : 'i' + i] : c, keys = Object.keys(ovs).filter(k => k.startsWith(i + ':'));
    if (!sec || !Array.isArray(sec.entries) || !((cfg && cfg.targetPc != null) || keys.length)) return;
    try {
      const p = clParseGabc(gregBuildGABCFor(sec), {}), o = clFinalisLetzte(p), n = clFinalis(p), ds = clMod(o.D - n.D, 7), dp = clMod(clPcOf(clMod(o.D, 7), o.alt) - clPcOf(clMod(n.D, 7), n.alt), 12);
      if (!ds && !dp) return;
      if (cfg && cfg.targetPc != null) cfg.targetPc = clMod(cfg.targetPc - dp, 12);
      keys.forEach(k => {
        const v = ovs[k]; if (typeof v === 'number') { ovs[k] = clMod(v + ds, 7); return; }
        if (!v || typeof v !== 'object') return;
        if (v.d != null) v.d = clMod(v.d + ds, 7);
        if (v.x) { v.x.d = clMod(v.x.d + ds, 7); v.x.s = clMod(v.x.s + dp, 12); }
      });
    } catch (e) { console.warn('Grundton umrechnen:', e); }
  });
  c.finV = 2;
}
function clFinalisLetzte(parsed) {
  // Endet das Stück mit der Kurzform des Kehrverses («‖ ℟. In cordis.», eigene Noten je Strophe), schliesst der Gesang mit dem Kehrvers weiter
  // vorne: dessen letzte Note ist der Schlusston (Build 509, Puer natus: D statt E der letzten Strophe)
  const evs = parsed.events, RESP = /^\s*(?:℟|R\/)\.?\s*/, nz = t => String(t || '').replace(RESP, '').toLowerCase().replace(/[^\p{L}]/gu, '');
  let q = evs.length - 1, kurz = ''; while (q >= 0 && evs[q].k !== 'note') { if (evs[q].k === 'text' && RESP.test(evs[q].text || '')) kurz = nz(evs[q].text); q--; }
  if (kurz) for (let i = 0; i < q; i++) {
    if (evs[i].k !== 'note' || !evs[i].sylStart || !(RESP.test(evs[i].text || '') || (evs[i - 1] && evs[i - 1].k === 'text' && RESP.test(evs[i - 1].text || '')))) continue;
    let txt = '', last = null;
    for (let k = i; k < evs.length && !(evs[k].k === 'bar' && evs[k].t === 'finalis'); k++) if (evs[k].k === 'note') { last = evs[k]; if (evs[k].sylStart) txt += nz(evs[k].text); }
    if (last && txt.startsWith(kurz)) return { D: last.D, alt: last.alt };
  }
  for (let i = parsed.events.length - 1; i >= 0; i--) {
    const e = parsed.events[i];
    if (e.k === 'note') return { D: e.D, alt: e.alt };
  }
  return { D: 4 * 7 + 1, alt: 0 };
}

// Tonart-Info zur Finalis inkl. Ausgangsvorzeichnung (0 oder 1 b bei cb-Schlüssel)
// Build 484 (Meldung Matthias, Credo III): Viele GregoBase-Stücke setzen das b nicht in den Schlüssel, sondern vor jede Note
// («(ix)i»). Nur nach dem Schlüssel wurde Credo III (alle 33 h als b) zu «F lydisch» → D lydisch (3♯) mit lauter aufgelösten gis.
// Mit `parsed` entscheidet die Melodie, aber nur bei klarer Mehrheit (mind. 3-mal und mehr als doppelt so oft wie die andere Form):
// ein gelegentliches b im 1. Modus («mo(ixi)di») soll D dorisch nicht zu D äolisch machen – das änderte auch die Akkorde
// weit weg davon (Begleitsatz-Schnappschuss modus1). Sonst gilt der Schlüssel.
function clBaseKeyFifths(gabc, parsed) {
  const body = gabc.includes('%%') ? gabc.slice(gabc.indexOf('%%') + 2) : gabc;
  const m = body.match(/\(\s*(c|f)(b?)[1-5]/);
  const clefBase = m && m[2] === 'b' ? -1 : 0;
  if (!parsed || !parsed.events) return clefBase;
  let flat = 0, nat = 0;
  parsed.events.forEach(e => { if (e.k === 'note' && clMod(e.D, 7) === 6) { if (e.alt === -1) flat++; else if (e.alt === 0) nat++; } });
  // Finalis E (Modus III/IV): b ist dort nur Nebenton. Mit 1♭ läge über der Finalis eine verminderte Quinte («E lokrisch»), der Satz hätte kein h mehr.
  // Die NOH notiert Credo I (alle 16 b/h-Töne sind b) auf Fis mit 2♯ und einzelnen Auflösungszeichen (Build 514). Ein b im Schlüssel gilt weiter.
  if (clMod(clFinalis(parsed).D, 7) === 2 && !clFinalis(parsed).alt) return clefBase;
  // Antiphon im Modus I mit Psalmversen (Stichwort nach den Versen): Das b steht nur in der Mediante des Psalmtons, einmal je Vers. Viele Verse
  // machten daraus «klare Mehrheit» und die ganze Antiphon äolisch. Die NOH notiert sie dorisch (Pueri Hebraeorum I und II auf F: 3♭) – Build 541
  if (flat >= 3 && !nat && clIsD1Psalm(gabc, parsed)) return clefBase;
  if (flat >= 3 && flat > 2 * nat) return -1;
  if (nat >= 3 && nat > 2 * flat) return 0;
  // Modus II (Finalis D) ohne h in der Melodie: 1♭, auch wenn die Stufe nur einzeln als b oder gar nicht vorkommt (Build 531, Sanctus XII: auf Fis 3♯ statt 4♯).
  // Die NOH setzt das b dort in die Vorzeichnung (14 von 22 Stücken) oder einzeln vor die Note; im Modus I bleibt sie dorisch (19 von 20) – Regelwerk, Abschnitt 17.
  if (clIsD2(parsed) && nat === 0) return -1;
  // Modus V/VI (Finalis F), in dem die b/h-Stufe nicht oder nicht überwiegend als h vorkommt: Der Satz verwendet dort b (4. Stufe als Dur-Akkord,
  // wie die NOH) – die lydische Vorzeichnung (D: 3♯) wäre überall wieder aufzulösen. Also 1♭ → D-Dur mit 2♯ (Build 500, Gloria VIII)
  // Ist ein anderer Modus angegeben, endet das Stück nur zufällig auf F (Ausschnitt, Psalmton-Differenz): dann nicht
  if (clIsF56(parsed) && (nat === 0 || flat > nat)) return -1;
  return clefBase;
}

// Modus I angegeben, Finalis D, Antiphon mit Versen und kein b in der Antiphon selbst
function clIsD1Psalm(gabc, parsed) {
  const f = clFinalis(parsed); if (clModeNumber(parsed) !== 1 || clMod(f.D, 7) !== 1 || f.alt || typeof ntAntPlan !== 'function') return false;
  const p = ntAntPlan(gabc); if (!p) return false;
  return !parsed.events.filter(e => e.k === 'note').slice(0, p.parts[0].eb).some(e => clMod(e.D, 7) === 6);
}

// Modus II: Finalis D und der Modus ist angegeben (ohne Angabe nicht von Modus I zu unterscheiden)
function clIsD2(parsed) {
  const f = clFinalis(parsed);
  return clModeNumber(parsed) === 2 && clMod(f.D, 7) === 1 && !f.alt;
}

// Modus V/VI: Finalis F und kein anderer Modus angegeben
function clIsF56(parsed) {
  const m = clModeNumber(parsed);
  return clMod(clFinalis(parsed).D, 7) === 3 && (!m || m === 5 || m === 6);
}
function clModeIndex(finalisStep, baseFifths) {
  // Tonika der Dur-Tonart mit dieser Vorzeichnung
  const tonicStep = baseFifths === -1 ? 3 : 0; // F oder C
  return clMod(finalisStep - tonicStep, 7);
}

function clKeyName(step, alt) {
  return CL_LETTERS[clMod(step, 7)] + (alt > 0 ? '♯'.repeat(alt) : alt < 0 ? '♭'.repeat(-alt) : '');
}

// Liefert für eine Ziel-Tonhöhenklasse die beste Schreibweise des Zielgrundtons
// (Vorzeichnung mit höchstens 7, möglichst wenigen Vorzeichen).
function clBestTarget(targetPc, finalis, baseFifths) {
  const modeIdx = clModeIndex(clMod(finalis.D, 7), baseFifths);
  const modeFifthOffset = CL_FIFTHS[clMod(finalis.D, 7)] + 7 * finalis.alt - baseFifths; // Finalis relativ zur Vorzeichnung
  let best = null;
  for (let step = 0; step < 7; step++) {
    for (let alt = -2; alt <= 2; alt++) {
      if (clPcOf(step, alt) !== targetPc) continue;
      const finFifths = CL_FIFTHS[step] + 7 * alt;
      const sigFifths = finFifths - modeFifthOffset; // Vorzeichnung (+ = ♯, − = ♭)
      if (Math.abs(sigFifths) > 7) continue;
      const score = Math.abs(sigFifths) * 10 + Math.abs(alt) * 3 + (sigFifths > 0 ? 1 : 0);
      if (!best || score < best.score) best = { step, alt, sigFifths, score, modeIdx };
    }
  }
  return best;
}

