// ── Psalmton-Assistent ───────────────────────────────────────────
// Setzt Psalmverse (oder Cantica) auf einen gregorianischen Psalmton.
// Tondaten (Mediante, feierliche Mediante, Endungen) aus dem gemeinfreien
// Projekt jgabc von Benjamin Bloomfield (github.com/bbloomf/jgabc,
// psalmtone.js, «Unlicense»). Schreibweise je Halbvers: Töne durch
// Leerzeichen getrennt; «r» = Rezitationston (beliebig viele Silben),
// «'» = Akzentsilbe, sonst genau eine Silbe; Töne vor dem ersten «r» = Initium.
const NT_PSALM_TONES = {"1.":{"c":"c4","m":"f gh hr 'ixi hr 'g hr h.","s":"f gh hr hg ixgi h hr 'hg gh..","e":{"D":"hr g f 'gh gr gvFED.","D-":"hr g f 'g gr gvFED.","D2":"hr g f gr 'gf d.","f":"hr g f 'gh gr gf..","g":"hr g f 'gh gr g.","g2":"hr g f 'g gr ghg.","g3":"hr g f 'g gr g.","a":"hr g f 'g hr h.","a2":"hr g f 'g gr gh..","a3":"hr g f 'gh gr gh.."}},"2.":{"c":"f3","m":"e f hr 'i hr h.","s":"e fe eh hr hg hi i 'hi hr h.","e":{"":"hr g 'e fr f."}},"3.":{"c":"c4","m":"g hj jr 'k jr jr 'ih j.","s":"g hj jr 'jk jr jr 'ih hj..","e":{"b":"jr h 'j jr i.","a":"jr h 'j jr ih..","a2":"jr ji hi 'h gr gh..","g":"jr ji hi 'h gr g.","g2":"jr h j i 'h gr g."}},"4.":{"c":"c4","m":"h gh hr g h 'i hr h.","s":"h gh hr hg gi i 'hi hr h.","e":{"g":"hr 'h gr g.","E":"hr g h ih gr 'gf e."}},"4. alt":{"c":"c3","m":"i hi ir h i 'j ir i.","s":"i hi ir ih hj j 'ij ir i.","e":{"c":"ir 'i hr h.","A":"ir h i j 'h fr f.","A*":"ir h i j 'h fr fg..","d":"ir h i j 'h ir i."}},"5.":{"c":"c3","m":"d f hr 'i hr h.","s":"d f hr i 'i hr h.","e":{"":"hr 'i gr 'h fr f."}},"6.":{"c":"c4","m":"f gh hr 'ixi hr 'g hr h.","s":"f gh hr hg ixgi h hr 'hg gh..","e":{"":"hr f gh 'g fr f."}},"7.":{"c":"c3","m":"hg hi ir 'k jr 'i jr j.","s":"ehg hi ir 'ik jr jr 'ji ij..","e":{"a":"ir 'j ir 'h hr gf..","b":"ir 'j ir 'h hr g.","c":"ir 'j ir 'h hr gh..","c2":"ir 'j ir 'h hr ih..","d":"ir 'j ir 'h hr gi.."}},"8.":{"c":"c4","m":"g h jr 'k jr j.","s":"g hg gj jr ji jk k 'jk jr j.","e":{"G":"jr i j 'h gr g.","G*":"jr i j 'h gr gh..","c":"jr h j 'k jr j."}},"per.":{"c":"c4","m":"ixhi hr g ixi h 'g fr f.","e":{"":"gr d 'f fr ed.."}},"in dir. romanus":{"c":"c3","m":"hr g f 'h hr h.","e":{"":"hr 'h fr f."}}};
// Introitus-/Communio-Töne (Build 476, Wunsch Matthias): Versmelodie zu Introitus und Communio, reicher als der Offiziums-Psalmton.
// Quelle wie oben: jgabc (psalmtone.js «Introit 1–8»; jgabc nutzt sie auch für die Communio-Verse, propers.js «communioVerses»).
// Jeder Vers beginnt mit Initium; auch die 2. Vershälfte hat eine eigene Intonation (Töne vor dem ersten «r» der Endung).
// Endung ohne Akzent = feste Silben von hinten (Introit 1: «…vi-tá-tem Ja-cob» = hjh g f fff d., so im Graduale).
// Ton 6: «(h | f gh | f gh h) 'hj …» = Intonation mit 1–3 Silben, so gewählt, dass 'hj auf die erste Akzentsilbe fällt.
const NT_INTROIT_TONES = {"1":{"c":"c4","m":"f gh hr 'hj hr hr 'hg gh..","t":"gf gh hr hjh g f fff d."},"2":{"c":"f3","m":"e fe eh hr hg hi i 'hi hr h.","t":"hf fh hr i hf h ge fgf."},"3":{"c":"c4","m":"g hj jr 'k jr jr 'ih jjj","t":"ig hj jr j/ji hg h i gh.."},"4":{"c":"c4","m":"hg gh hr hg gi i 'hi hr h.","t":"hg gh hr gf gh g e."},"5":{"c":"c3","m":"d f hr 'i hr h.","t":"f hr 'i gr 'h fr f."},"6":{"c":"c4","m":"fg gf gh hr g 'ixi hr 'g fr f.","t":"(h | f gh | f gh h) 'hj g fr g fd f 'g fr f."},"7":{"c":"c3","m":"ehg hi ir 'ik jr jr 'ji ij..","t":"ig hi ir i!jwk i h hhh fe.."},"8":{"c":"c4","m":"g hg gj jr ji jk k 'jk jr j.","t":"jh hj jr j/ji gh ji 'h hr g."}};
// Graduale im «Ton plus orné» (Build 527, Auftrag Matthias): «Graduels, Versets de l'Alleluia et Traits», Desclée Nr. 689, 1955 – verzierte Fassungen
// einiger Gradualien nach der feierlichen Psalmodie; alle 14 Stellen des Buches vom Druck abgelesen. Ton 5: Anfang und Mitte wie der feierliche Ton 8,
// Schluss wie Ton 5. Ton 3 rezitiert auf H. 4, 6 und 8 kommen im Buch nicht verziert vor. fx: Flexa sinkt (Ton 3 und 7), sonst bleibt der Ton mit Mora.
const NT_GRAD_TONES = {"1":{"c":"c4","m":"f gh hr hg ixgi h hr 'hg gh..","t":"hr g f 'gh gr gf.."},"2":{"c":"f3","m":"e fe eh hr hg hi i 'hi hr h.","t":"hr g 'e fr f."},"3":{"c":"c3","m":"e fg gr 'gi hr hr 'gf fh..","t":"gr 'h fr 'h hr gf..","fx":1},"5":{"c":"c3","m":"e fe eh hr hg hi i 'hi hr h.","t":"hr 'i gr 'h fr f."},"7":{"c":"c3","m":"ehg hi ir 'ik jr jr 'ji ij..","t":"ir 'j ir 'h hr gf..","fx":1}};
const ntPtTones = kind => kind === 'introit' ? NT_INTROIT_TONES : kind === 'grad' ? NT_GRAD_TONES : NT_PSALM_TONES;
const NT_PT_ACUTE = /[áéíóúýǽÁÉÍÓÚÝǼ]/;
// Silbentrennung: Bindestriche im Text haben Vorrang, sonst einfache
// Regeln für Latein (Diphthonge ae/oe/au, qu/gu, Muta cum liquida).
function ntPtSyllabify(word) {
  if (word.indexOf('-') > 0) return word.split('-').filter(x => x);
  if (/^sicut\W*$/i.test(word)) return [word.slice(0, 3), word.slice(3)];   // Sic-ut wie in den Choralbüchern (Build 447)
  const lw = word.toLowerCase();
  const VOW = 'aeiouyáéíóúýàèìòùâêîôûǽæœäöüëï';   // â…û seit Build 447 (côn-do-lens)
  const isV = i => {
    const c = lw[i]; if (!c || VOW.indexOf(c) < 0) return false;
    const nxtV = lw[i + 1] && VOW.indexOf(lw[i + 1]) >= 0;
    if (c === 'u' && i > 0 && (lw[i - 1] === 'q' || (lw[i - 1] === 'g' && i > 1 && lw[i - 2] === 'n')) && nxtV) return false; // qu, ngu
    if (c === 'i' && nxtV && (i === 0 || (i > 0 && VOW.indexOf(lw[i - 1]) >= 0 && !(lw[i - 1] === 'u' && i > 1 && lw[i - 2] === 'q')))) return false; // konsonantisches i (iam, eius) – nicht nach qu (qui-a, Build 447)
    return true;
  };
  const nuc = [];
  for (let i = 0; i < lw.length; i++) {
    if (!isV(i)) continue;
    let e = i;
    const two = lw.slice(i, i + 2).normalize('NFD').replace(/[̀-ͯ]/g, '');
    // Trema = getrennt (Is-ra-ël); «aé»/«oé» = æ/œ mit Akzent (saé-cu-la, praé-mi-um, Build 447); «-ael» am Wortende getrennt (Is-ra-el, Mi-cha-el)
    const accOk = !NT_PT_ACUTE.test(lw[i + 1]) || (lw[i + 1] === 'é' && /^[ao]$/.test(lw[i]));
    if (/^(ae|oe|au)$/.test(two) && isV(i + 1) && accOk && 'ëïüö'.indexOf(lw[i + 1]) < 0 && !(two === 'ae' && i + 3 === lw.length && lw[i + 2] === 'l')) e = i + 1;
    nuc.push([i, e]); i = e;
  }
  if (nuc.length <= 1) return [word];
  const cuts = [];
  for (let k = 0; k < nuc.length - 1; k++) {
    const a = nuc[k][1] + 1, b = nuc[k + 1][0];
    let cut;
    // Vorsilbe «ex-» vor Vokal behält das x (ex-áu-di, ex-ér-ci-tus); sonst geht x zur nächsten Silbe (Sur-ré-xit, du-xit) – Build 447
    if (b - a <= 1) cut = b - a === 0 ? b : (lw[a] === 'x' && a === 1 && lw[0] === 'e' ? a + 1 : a);
    else {
      // Solesmes-Konvention (docs/WISSEN.md 4a): der längste zulässige Silbenanfang der Konsonantengruppe geht zur
      // nächsten Silbe – be-ne-dí-cta, San-ctus, ó-mni-um, no-stra, mon-stra, re-dém-ptor, a-gnus, Chri-ste; x bleibt vorne (ex-sul-tá-te).
      const onset = t => /^([bcdfgpt][lr]|ch|ph|th|gn|qu|gu|ct|mn|pt|ps|st|sc|sp)$/.test(t) || /^(s[ct]r|sp[lr]|[cpt]h[lr])$/.test(t);
      cut = b - 1;
      for (let n = Math.min(3, b - a); n >= 2; n--) if (onset(lw.slice(b - n, b))) { cut = b - n; break; }
      if (lw[a] === 'x' && cut === a) cut = a + 1;
    }
    cuts.push(cut);
  }
  const out = []; let p = 0;
  cuts.forEach(c => { out.push(word.slice(p, c)); p = c; });
  out.push(word.slice(p));
  return out.filter(x => x);
}
// Halbvers -> Silbenliste mit Akzent (Akut im Text; sonst 2-silbig: 1. Silbe,
// mehrsilbig: vorletzte; Einsilbler unbetont)
function ntPtSyllables(text) {
  const syls = [];
  text.trim().split(/\s+/).filter(w => /[A-Za-zÀ-ÿǽǼæœÆŒ]/.test(w)).forEach(w => {
    const parts = ntPtSyllabify(w);
    let acc = parts.findIndex(x => NT_PT_ACUTE.test(x));
    if (acc < 0) acc = parts.length === 2 ? 0 : parts.length >= 3 ? parts.length - 2 : -1;
    parts.forEach((t, i) => syls.push({ t, acc: i === acc, wordStart: i === 0, wordEnd: i === parts.length - 1 }));
  });
  return syls;
}
function ntPtParse(pattern) {
  return pattern.trim().split(/\s+/).map(tok => {
    const accent = tok[0] === "'"; let t = accent ? tok.slice(1) : tok;
    const open = /r$/.test(t); // «r» ist kein Notenbuchstabe (a–m): Rezitationston
    if (open) t = t.replace(/r$/, '');
    return { notes: t, accent, open };
  });
}
// Nebenakzente (Build 527, am Druck abgelesen: «benedíctióne», «laudábilís in saécula», «génuí te»): Zwischen zwei Akzenten und nach dem letzten stehen
// höchstens zwei unbetonte Silben, denn eine Kadenz hat je Akzent nur einen Zusatzton. Sonst trägt die zweite Silbe vor dem Akzent (am Schluss die vorletzte) einen.
function ntPtSecondary(syls) {
  const a = syls.map(x => !!x.acc);
  if (!a.includes(true)) return a;
  let nx = syls.length;   // nächste betonte Silbe; am Schluss zählt das Ende
  for (let i = syls.length - 1; i >= -1; i--) {
    if (i >= 0 && !a[i]) continue;
    while (nx - i - 1 >= 3) { nx -= 2; a[nx] = true; }
    nx = i;
  }
  return a;
}
// Einen Halbvers setzen: Initium vorn, Kadenz von hinten, Rest auf dem Rezitationston
function ntPtApply(syls, pattern, withIntonation) {
  // wechselnde Intonation «(a | b c | d e f) 'x …» (Introitus-Ton 6, wie jgabc): Länge so wählen, dass 'x auf die erste Akzentsilbe fällt
  const vm = pattern.match(/^\s*\(([^)]+)\)\s*/);
  if (vm) {
    const alts = vm[1].split('|').map(a => a.trim()).filter(a => a), byLen = {};
    alts.forEach(a => { byLen[a.split(/\s+/).length] = a; });
    let pick = alts[0];
    const ai = withIntonation ? syls.findIndex(x => x.acc) : -1;
    for (let j = ai; j >= 0; j -= 2) if (byLen[j]) { pick = byLen[j]; break; }
    if (ai === 0 || !withIntonation) pick = '';
    pattern = (pick ? pick + ' ' : '') + pattern.slice(vm[0].length);
  }
  const toks = ntPtParse(pattern);
  const firstOpen = toks.findIndex(t => t.open);
  const inton = firstOpen > 0 ? toks.slice(0, firstOpen) : [];
  const cad = toks.slice(firstOpen >= 0 ? firstOpen : 0);
  const notes = new Array(syls.length).fill(null), acc = ntPtSecondary(syls);
  let pos = syls.length - 1;
  for (let k = cad.length - 1; k >= 1 && pos >= 0; k--) {
    const tk = cad[k];
    if (tk.open) {
      const prev = cad[k - 1];
      if (prev && prev.accent) { while (pos >= 0 && !acc[pos]) { notes[pos] = tk.notes; pos--; } }
      continue;
    }
    notes[pos] = tk.notes; pos--;
    // «jr 'ji ij..»: Zusatzton vor der Doppelnote. «túam» = ji ij; «Dóminus» = j ji ij, der Akzent trägt den Zusatzton (Build 527; so gedruckt: «Véritas de terra orta est», «Óculi … Dómine»)
    if (tk.accent && k === cad.length - 2 && !cad[k + 1].open && cad[k - 1].open) {
      if (!acc[pos + 1]) { while (pos >= 0 && !acc[pos]) notes[pos--] = cad[k - 1].notes; if (pos >= 0) notes[pos--] = cad[k - 1].notes; }
      k--;
    }
  }
  const tenor = cad[0] ? cad[0].notes : 'h';
  let start = 0;
  if (withIntonation) inton.forEach((tk, i) => { if (i <= pos) { notes[i] = tk.notes; start = i + 1; } });
  for (let i = start; i <= pos; i++) notes[i] = tenor;
  return { notes, tenor };
}
function ntPtGabcSyls(syls, notes) {
  let out = '';
  syls.forEach((s, i) => { out += (s.wordStart && i > 0 ? ' ' : '') + s.t.replace(/[()]/g, '') + '(' + (notes[i] || 'h') + ')'; });
  return out;
}
function ntPtFlexNote(tenor, clef) {
  // Flexa: eine Stufe unter dem Rezitationston, kleine Terz, wenn darunter ein Halbton liegt (wie jgabc)
  const ci = (clef[0] === 'f' ? 6 : 1) + parseInt(clef.slice(-1), 10) * 2;
  const tn = ((parseInt(tenor[0], 36) - 10) + 16 - ci) % 8;
  return String.fromCharCode(tenor.charCodeAt(0) - ((tn === 0 || tn === 3) ? 2 : 1));
}
function ntPsalmToneGabc(o) {
  if (o.kind === 'introit') return ntIntroitToneGabc(o);
  if (o.kind === 'grad') return ntGradToneGabc(o);
  const T = NT_PSALM_TONES[o.tone]; if (!T) throw new Error('Unbekannter Psalmton');
  const term = T.e[o.ending] != null ? T.e[o.ending] : T.e[Object.keys(T.e)[0]];
  const med = o.solemn && T.s ? T.s : T.m;
  const lines = o.text.split(/\n/).map(l => l.replace(/^\s*\d+[.)]?\s*/, '').trim()).filter(l => l);
  if (o.gloria) lines.push('Glória Patri, et Fílio, * et Spirítui San-cto.', 'Sicut erat in princípio, et nunc, et semper, * et in sǽcula sæculórum. Amen.');
  if (!lines.length) throw new Error('Kein Text');
  const verses = lines.map((l, vi) => {
    const parts = l.split('*');
    if (parts.length < 2) throw new Error('Vers ' + (vi + 1) + ': Stern * für die Mitte fehlt');
    let first = parts[0], flex = null;
    const fx = first.split(/[†+]/);
    if (fx.length > 1) { flex = fx[0]; first = fx.slice(1).join(' '); }
    const into = vi === 0 || o.everyIntonation;
    let g = '';
    const medT = ntPtParse(med); const tenor = (medT.find(t => t.open) || { notes: 'h' }).notes;
    if (flex && flex.trim()) {
      const fs = ntPtSyllables(flex);
      const fn = ntPtFlexNote(tenor, T.c);
      const r = ntPtApply(fs, (into ? med.split(/\s+/).slice(0, Math.max(0, medT.findIndex(t => t.open))).join(' ') + ' ' : '') + tenor + 'r \'' + tenor + ' ' + fn + 'r ' + fn + '.', into);
      g += ntPtGabcSyls(fs, r.notes) + ' †(,) ';
    }
    const ms = ntPtSyllables(first);
    g += ntPtGabcSyls(ms, ntPtApply(ms, med, into && !flex).notes) + ' *(:) ';
    const ts = ntPtSyllables(parts.slice(1).join(' '));
    g += ntPtGabcSyls(ts, ntPtApply(ts, term, false).notes) + ' (::)' + ntPtAntCue(o, T.c);
    return g;
  });
  const ann = o.tone.replace(/\.$/, '').replace(/^per$/, 'per.') + (o.ending ? ' ' + o.ending : '');
  // anderer Schlüssel: dieselbe Melodie in anderer Lage im System
  const clef = o.clef && o.clef !== T.c ? o.clef : T.c;
  const body = clef === T.c ? verses.join(' (z)\n') : ntGpShiftGabc(verses.join(' (z)\n'), ntGpDoIdx(clef) - ntGpDoIdx(T.c));
  return 'name: ' + (o.title || 'Psalm') + ';\nannotation: ' + ann + ';\nmode: ' + o.tone.replace(/\..*$/, '') + ';\n%%\n(' + clef + ') ' + body;
}
// Introitus-/Communio-Ton: jeder Vers mit Initium, 2. Vershälfte mit eigener Intonation; Flexa bleibt auf dem Rezitationston (wie jgabc)
function ntIntroitVersePart(text, pattern) {
  let fx = text.split(/[†+]/), g = '';
  const toks = ntPtParse(pattern.replace(/^\s*\([^)]+\)\s*/, '')), oi = toks.findIndex(t => t.open);
  const tenor = oi >= 0 ? toks[oi].notes : 'h';
  if (fx.length > 1 && fx[0].trim()) {
    // Teil vor der Flexa: Intonation + Rezitationston, dann Halbvers ab dem † ohne Intonation
    const fs = ntPtSyllables(fx[0]);
    const into = pattern.replace(/\s[a-m][^\s]*r\s.*$/, '');   // Töne vor dem ersten «…r»
    g += ntPtGabcSyls(fs, ntPtApply(fs, into + ' ' + tenor + 'r', true).notes) + ' †(,) ';
    const rs = ntPtSyllables(fx.slice(1).join(' '));
    const cad = pattern.slice(pattern.search(/(^|\s)[a-m][^\s]*r(\s|$)/)).trim();
    return g + ntPtGabcSyls(rs, ntPtApply(rs, cad, false).notes);
  }
  const ss = ntPtSyllables(text);
  return ntPtGabcSyls(ss, ntPtApply(ss, pattern, true).notes);
}
// Graduale «Ton plus orné»: je Zeile ein Teil (Responsum, dann ℣.), jeder mit Initium; in der Mitte nur der Strich wie im Druck (der Stern steht dort nach der Intonation)
function ntGradToneGabc(o) {
  const key = String(o.tone).replace(/\..*$/, ''), T = NT_GRAD_TONES[key]; if (!T) throw new Error('Diesen Ton gibt es im Buch nicht verziert');
  const lines = o.text.split(/\n/).map(l => l.replace(/^\s*\d+[.)]?\s*/, '').replace(/^\s*(?:℣|V\/)\.?\s*/, '').trim()).filter(l => l);
  if (!lines.length) throw new Error('Kein Text');
  const toks = T.m.split(/\s+/), oi = toks.findIndex(x => /r$/.test(x)), ten = toks[oi].slice(0, -1), into = toks.slice(0, oi).join(' ') + ' ';
  const fn = T.fx ? ntPtFlexNote(ten, T.c) : ten, set = (txt, pat, ini) => { const y = ntPtSyllables(txt); return ntPtGabcSyls(y, ntPtApply(y, pat, ini).notes); };
  const verses = lines.map((l, vi) => {
    const parts = l.split('*');
    if (parts.length < 2) throw new Error('Zeile ' + (vi + 1) + ': Stern * für die Mitte fehlt');
    const f = parts[0].split(/[†+]/), fl = f.length > 1 && f[0].trim();
    const a = fl ? set(f[0], into + ten + "r '" + ten + ' ' + fn + 'r ' + fn + '.', true) + ' (,) ' + set(f.slice(1).join(' '), toks.slice(oi).join(' '), false) : set(parts[0], T.m, true);
    return (vi ? '<sp>V/</sp>.() ' : '') + a + ' (:) ' + set(parts.slice(1).join(' '), T.t, false) + ' (::)';
  });
  const clef = o.clef && o.clef !== T.c ? o.clef : T.c, all = verses.join(' (z)\n');
  return 'name: ' + (o.title || 'Graduale') + ';\nannotation: ' + key + ';\nmode: ' + key + ';\n%%\n(' + clef + ') ' + (clef === T.c ? all : ntGpShiftGabc(all, ntGpDoIdx(clef) - ntGpDoIdx(T.c)));
}
function ntIntroitToneGabc(o) {
  const key = String(o.tone).replace(/\..*$/, '');
  const T = NT_INTROIT_TONES[key]; if (!T) throw new Error('Unbekannter Introitus-Ton');
  const lines = o.text.split(/\n/).map(l => l.replace(/^\s*\d+[.)]?\s*/, '').trim()).filter(l => l);
  if (!lines.length && !o.gloria) throw new Error('Kein Text');
  const verses = lines.map((l, vi) => {
    const parts = l.split('*');
    if (parts.length < 2) throw new Error('Vers ' + (vi + 1) + ': Stern * für die Mitte fehlt');
    return ntIntroitVersePart(parts[0], T.m) + ' *(:) ' + ntIntroitVersePart(parts.slice(1).join(' '), T.t) + ' (::)' + ntPtAntCue(o, T.c);
  });
  if (o.gloria) {
    // Gloria Patri in Introitus-Form (jgabc psalmToneIntroitGloriaPatri): 1. Mediante · 2. Intonation der Endung + Mediante · 3. Endung
    const tert = (() => {
      let a = T.t.match(/^(.*?)\s+[a-m]r\s/)[1];
      if (/^\(/.test(a)) a = a.match(/^\([^)]+\)\s+'/)[0] + T.m.match(/\s([a-m])r\s/)[1];
      return a + ' ' + T.m.match(/(?:^|\s)([a-m]r\s+.+)$/)[1];
    })();
    verses.push(ntIntroitVersePart('Glória Patri, et Fílio, et Spirítui Sancto.', T.m) + ' *(:) ' +
      ntIntroitVersePart('Sicut erat in princípio, et nunc, et semper,', tert) + ' (:) ' +
      ntIntroitVersePart('et in sǽcula sæculórum. Amen.', T.t) + ' (::)' + ntPtAntCue(o, T.c));
  }
  const clef = o.clef && o.clef !== T.c ? o.clef : T.c;
  const body = clef === T.c ? verses.join(' (z)\n') : ntGpShiftGabc(verses.join(' (z)\n'), ntGpDoIdx(clef) - ntGpDoIdx(T.c));
  return 'name: ' + (o.title || 'Psalm') + ';\nannotation: ' + key + ';\nmode: ' + key + ';\n%%\n(' + clef + ') ' + body;
}
// Antiphon nach jedem Vers (Build 477, Wunsch Matthias): Anfangswort + Custos auf dem Anfangston, wie im Graduale
// («… Ja-cob. (::) Dóminus.(f+)»). o.ant = { text, note, clef }; note im Schlüssel der Antiphon, hier in den Schlüssel des Psalmtons umgerechnet.
function ntPtAntCue(o, toneClef) {
  const a = o.ant; if (!a || !a.on || !/^[a-m]$/i.test(a.note || '')) return '';
  const txt = String(a.text || '').replace(/[()]/g, '').trim();
  const shift = a.clef && typeof ntGpShiftNotes === 'function' ? ntGpDoIdx(toneClef) - ntGpDoIdx(a.clef) : 0;
  const n = shift ? ntGpShiftNotes(a.note.toLowerCase(), shift) : a.note.toLowerCase();
  return ' ' + (txt || '') + '(' + n + '+)';
}
// Vorschlag aus der Antiphon: aktiver Abschnitt (falls er Noten hat), sonst der vorherige; erstes Wort + erster Ton
function ntPtAntGuess() {
  const multi = window._gregMultiSection && gregSections.length > 1;
  const cands = [];
  const hasNotes = es => (es || []).some(e => e.type === 'note');
  if (hasNotes(gregEntries)) cands.push({ entries: gregEntries, clef: gregClefVal, raw: '' });
  if (multi) for (let i = gregActiveIdx - 1; i >= 0; i--) {
    const sc = gregSections[i]; if (sc && hasNotes(sc.entries)) { cands.push({ entries: sc.entries, clef: GREG_CLEF_MAP[sc.clef] || 'c3', raw: sc.clefRaw || '' }); break; }
  }
  for (const c of cands) {
    let body; try { body = gregEntriesToBody(c.entries, c.clef, c.raw); } catch (e) { continue; }
    let clef = c.clef, text = '', note = '', re = /([^()]*)\(([^)]*)\)/g, m;
    while ((m = re.exec(body))) {
      const n = m[2], t = m[1];
      if (/^[cf]b?[1-5]$/.test(n)) { if (!note) clef = n; continue; }
      const hasN = /[a-mA-M]/.test(n.replace(/\[[^\]]*\]/g, ''));
      if (!note && !hasN) { text = ''; continue; }              // Anweisung ohne Noten («Ant.», «℟.») vor dem ersten Ton
      if (text && /^\s/.test(t)) break;                       // nächstes Wort beginnt
      text += t.replace(/<[^>]*>/g, '').replace(/[_*]/g, '').trim();
      if (!note) { const nm = n.replace(/\[[^\]]*\]/g, '').match(/[a-mA-M]/); if (nm) note = nm[0].toLowerCase(); }
      if (text && /^\s*$/.test(body.slice(re.lastIndex, re.lastIndex + 1)) && body.slice(re.lastIndex, re.lastIndex + 1) !== '') break;
    }
    if (!note) continue;
    text = text.replace(/[.,;:!?]+$/, '');
    if (/^\p{Lu}{2}/u.test(text)) text = text.charAt(0) + text.slice(1).toLowerCase();   // «DOminus» → «Dominus»
    return { text: text ? text + '.' : '', note, clef };
  }
  return null;
}
// Kopffelder beim Übernehmen (Build 503, Wunsch Matthias): Was von Hand gesetzt ist, bleibt; leere Felder füllt der Assistent.
// Annotation und Titel, die der Assistent (oder ein Import) selbst gesetzt hat, darf er wieder ändern: Ton samt vorhandener «mode:»-Zeile bzw. «Psalm».
// titleNew: im Assistenten von Hand geänderter Titel – der gilt.
function ntPtKeepHeader(gabc, cur, titleNew) {
  const i = gabc.indexOf('%%'), body = gabc.slice(i), one = s => String(s || '').replace(/%%+/g, '%').trim();
  const lines = gabc.slice(0, i).split('\n').filter(l => l.trim()), get = k => (lines.find(l => l.startsWith(k + ':')) || '').slice(k.length + 1).trim().replace(/;$/, '');
  const title = one(cur.title), ann = one(cur.annotation);
  const toneAnn = [...Object.keys(NT_INTROIT_TONES), ...[].concat(...Object.keys(NT_PSALM_TONES).map(t => Object.keys(NT_PSALM_TONES[t].e).map(e => t.replace(/\.$/, '').replace(/^per$/, 'per.') + (e ? ' ' + e : ''))))];
  const annAuto = !ann || (/^mode:/m.test(cur.hdrExtra || '') && toneAnn.includes(ann));
  const out = ['name: ' + (titleNew || (title && title !== 'Psalm' ? title : get('name'))) + ';'];
  (annAuto ? get('annotation') : ann).split('\n').filter(l => l.trim()).forEach(l => out.push('annotation: ' + l.trim() + ';'));
  if (get('mode')) out.push('mode: ' + get('mode') + ';');
  if (one(cur.subtitle)) out.push('notator-subtitle: ' + one(cur.subtitle).replace(/\n/g, '\\n'));
  if (one(cur.commentary)) out.push('commentary: ' + one(cur.commentary) + ';');
  if (cur.dropCap) out.push('drop-cap: auto');
  if (cur.dropCap && cur.initial2) out.push('notator-initial-lines: 2');
  return out.join('\n') + '\n' + body;
}
function ntPtHeaderNow() {
  const v = id => (document.getElementById(id) || { value: '' }).value, c = id => !!(document.getElementById(id) || {}).checked, u = window._ntHdrUser || {};
  return { title: v('greg-title'), subtitle: v('greg-subtitle'), annotation: v('greg-annotation'), commentary: v('greg-commentary'), hdrExtra: gregHdrExtra,
    dropCap: c('greg-dropcap') && (!!u.dc || c('greg-dropcap2')), initial2: c('greg-dropcap2') };   // Drop Cap ist bei einem neuen Stück vorgewählt: nur von Hand gesetzt gilt
}
function ntPsalmSecKey() {
  const multi = window._gregMultiSection && gregSections.length > 1;
  return (multi && gregSections[gregActiveIdx] ? gregSections[gregActiveIdx].id : 'single') + '@' + (typeof gregLibCurrentId !== 'undefined' && gregLibCurrentId != null ? gregLibCurrentId : '-');
}
// Wohin mit dem gesetzten Psalmvers? Leerer Abschnitt: direkt hinein; sonst Auswahl
function ntPsalmTargetChoice() {
  if (!gregEntries.some(e => e.type === 'note')) return Promise.resolve('section');
  const multi = window._gregMultiSection && gregSections.length > 1;
  const nm = multi ? 'Abschnitt ' + (gregActiveIdx + 1) : 'dem Stück';
  return new Promise(resolve => {
    showModal('♫ Psalmvers einfügen', 'Wohin soll der Psalmvers?', [
      { label: '➕ Als neuen Abschnitt anfügen', fn: () => { closeModal(); resolve('newsec'); } },
      { label: '↧ Ans Ende von ' + nm, fn: () => { closeModal(); resolve('append'); } },
      { label: '⟲ Noten ' + (multi ? 'von Abschnitt ' + (gregActiveIdx + 1) : 'des Stücks') + ' ersetzen (Titel usw. bleiben)', fn: () => { closeModal(); resolve(multi ? 'section' : 'replace'); } },
      ...(multi ? [{ label: '✚ Neues Stück', fn: () => { closeModal(); resolve('new'); } }] : []),
      { label: 'Abbrechen', fn: () => { closeModal(); resolve(null); } }
    ]);
  });
}
function ntPsalmToneShow() {
  let p = {}; try { p = JSON.parse(localStorage.getItem('notatorPsalmTone') || '{}'); } catch (e) {}
  // Text und Titel nur im selben Abschnitt vorschlagen (pro Abschnitt ein eigener Psalmvers)
  const secKey = ntPsalmSecKey();
  if (p.secKey !== secKey) { p.text = ''; p.title = ''; }
  // Leeres Stück: von Hand gesetzten Titel und Schlüssel übernehmen (Build 503)
  const leer = !gregEntries.some(e => e.type === 'note'), hdr0 = ntPtHeaderNow();
  p.title = leer || p.title === hdr0.title.trim() ? hdr0.title.trim() : '';
  const clef0 = p.clef; let clefKopf = false;
  if (leer && window._ntHdrUser && window._ntHdrUser.clef && /^[cf][1-4]$/.test(gregClefVal) && gregClefVal !== 'f1') { p.clef = gregClefVal; clefKopf = true; }
  const title0 = String(p.title || '').trim();
  showModal('♫ Psalmton-Assistent', '', []);
  const body = document.getElementById('modal-body');
  body.innerHTML =
    '<div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px;align-items:center">' +
    '<label title="Psalmton (Offizium): Psalmen, Cantica im Stundengebet. Introitus/Communio: reichere Versmelodie zu Introitus und Communio (Graduale). Graduale (1955): verzierter Ton für das Graduale, «Ton plus orné» aus «Graduels, Versets de l’Alleluia et Traits»">Art <select id="pt-kind" style="font-size:13px"><option value="">Psalmton (Offizium)</option><option value="introit"' + (p.kind === 'introit' ? ' selected' : '') + '>Introitus / Communio</option><option value="grad"' + (p.kind === 'grad' ? ' selected' : '') + '>Graduale (1955)</option></select></label>' +
    '<label>Ton <select id="pt-tone" style="font-size:13px"></select></label>' +
    '<label>Endung <select id="pt-end" style="font-size:13px"></select></label>' +
    '<label title="Schlüssel des Ergebnisses: «wie Psalmton» = übliche Lage dieses Tons; ein anderer Schlüssel schreibt dieselbe Melodie höher/tiefer ins System (z.B. wie in deiner Vorlage)">Schlüssel <select id="pt-clef" style="font-size:13px"><option value="">wie Psalmton</option>' + ['c1', 'c2', 'c3', 'c4', 'f2', 'f3', 'f4'].map(c => '<option' + (c === p.clef ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></label>' +
    '<label>Titel <input id="pt-title" type="text" value="' + ntEscAttr(p.title || '') + '" placeholder="z.B. Psalm 109" style="font-size:13px;width:150px"></label></div>' +
    '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin:6px 0">' +
    '<label><input type="checkbox" id="pt-every"' + (p.every ? ' checked' : '') + '> Initium in jedem Vers (Canticum; Antiphon nach jedem Vers)</label>' +
    '<label><input type="checkbox" id="pt-solemn"' + (p.solemn ? ' checked' : '') + '> feierliche Mediante (Magnificat/Benedictus)</label>' +
    '<label><input type="checkbox" id="pt-gloria"' + (p.gloria ? ' checked' : '') + '> Gloria Patri anhängen</label></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px;align-items:center;margin:0 0 6px">' +
    '<label title="Nach jedem Vers (und nach dem Gloria Patri) das Anfangswort der Antiphon mit Custos auf ihrem Anfangston, wie im Graduale"><input type="checkbox" id="pt-ant"' + (p.ant ? ' checked' : '') + '> Antiphon nach jedem Vers:</label>' +
    '<input id="pt-ant-text" type="text" placeholder="z.B. Dóminus." style="font-size:13px;width:130px">' +
    '<label title="Anfangston der Antiphon (Buchstabe wie im GABC, im genannten Schlüssel)">Anfangston <select id="pt-ant-note" style="font-size:13px">' + 'abcdefghijklm'.split('').map(c => '<option>' + c + '</option>').join('') + '</select></label>' +
    '<span id="pt-ant-clef" style="color:var(--ink2)"></span></div>' +
    '<div id="pt-grad" style="display:none;font-size:11px;color:var(--ink2);margin:0 0 6px">Verzierter Ton für das Graduale («Ton plus orné», Solesmes/Desclée 1955): 1. Zeile = Graduale, 2. Zeile = ℣. Die Töne 4, 6 und 8 kommen im Buch nicht verziert vor.</div>' +
    '<div style="font-size:11px;color:var(--ink2);margin:2px 0">Vorschau (erste zwei Verse; ohne Text ein Beispielvers)</div>' +
    '<div id="pt-prev" style="background:#fff;border:1px solid #d8cfb8;border-radius:3px;min-height:60px;max-height:190px;overflow:auto;margin-bottom:6px"></div>' +
    '<textarea id="pt-text" rows="9" style="width:100%;box-sizing:border-box;font-size:13px;font-family:inherit" placeholder="Ein Vers pro Zeile, Mitte mit *, Flexa mit †, z.B.\nDixit Dóminus Dómino méo: * Sede a déxtris méis.\nDonec ponam inimícos túos, * scabéllum pédum tuórum.">' + ntEscAttr(p.text || '') + '</textarea>' +
    '<div style="font-size:11px;color:var(--ink2);margin:4px 0;line-height:1.5">' +
    '<b>Zeichen im Text:</b><br>' +
    '• <b>Zeilenumbruch</b> = neuer Vers (jeder Vers eine Zeile; eine Versnummer am Zeilenanfang wird ignoriert)<br>' +
    '• <b>*</b> = Mitte des Verses (Mediante) – in <b>jedem</b> Vers nötig: <i>Dixit Dóminus Dómino meo: * Sede a dextris meis.</i><br>' +
    '• <b>†</b> oder <b>+</b> = Flexa (Atempause im ersten Halbvers, Ton sinkt kurz), nur bei langen Versen: <i>Donec ponam inimícos tuos † scabéllum pedum tuórum: * …</i><br>' +
    '• <b>´</b> Akut = betonte Silbe (Dóminus) – bestimmt, wo die Kadenzen ansetzen. Ohne Akut: zweisilbige Wörter auf der 1. Silbe, längere auf der vorletzten betont.<br>' +
    '• <b>-</b> Bindestrich = Silbentrennung selbst festlegen (Herr-lich-keit), sonst automatisch (Latein).<br>' +
    'Gloria Patri und Intonation (Initium) setzt der Assistent selbst – Häkchen oben. Ergebnis bitte prüfen.</div>' +
    '<div id="pt-msg" style="font-size:11px;color:#a03020;min-height:14px"></div>';
  const $ = id => document.getElementById(id);
  const isIntroit = () => $('pt-kind').value === 'introit', isGrad = () => $('pt-kind').value === 'grad';
  // Tonliste je Art; gewählte Tonnummer beim Wechsel beibehalten («1.» ↔ «1»)
  const fillTones = want => {
    const tones = Object.keys(ntPtTones($('pt-kind').value));
    const w = String(want || '');
    const sel = tones.find(t => t === w) || tones.find(t => t.replace(/\..*$/, '') === w.replace(/\..*$/, '')) || (isGrad() ? '5' : isIntroit() ? '1' : '8.');
    $('pt-tone').innerHTML = tones.map(t => '<option' + (t === sel ? ' selected' : '') + '>' + t + '</option>').join('');
  };
  const fillEnd = () => {
    $('pt-grad').style.display = isGrad() ? '' : 'none';
    ['pt-gloria', 'pt-ant'].forEach(id => { $(id).disabled = isGrad(); });
    if (isIntroit() || isGrad()) {
      $('pt-end').innerHTML = '<option value="">–</option>'; $('pt-end').disabled = true;
      $('pt-solemn').disabled = true; $('pt-every').checked = true; $('pt-every').disabled = true;
      return;
    }
    $('pt-end').disabled = false; $('pt-every').disabled = false;
    const T = NT_PSALM_TONES[$('pt-tone').value];
    const es = Object.keys(T.e);
    $('pt-end').innerHTML = es.map(e => '<option' + (e === p.ending ? ' selected' : '') + ' value="' + ntEscAttr(e) + '">' + (e || '–') + '</option>').join('');
    $('pt-solemn').disabled = !T.s;
  };
  // Antiphon-Vorschlag: erstes Wort und erster Ton der Antiphon (aktiver bzw. vorheriger Abschnitt)
  const ag = ntPtAntGuess() || { text: '', note: 'f', clef: 'c4' };
  const antClef = ag.clef || 'c4';
  $('pt-ant-text').value = ag.text; $('pt-ant-note').value = ag.note; $('pt-ant-clef').textContent = '(Schlüssel ' + antClef + ')';
  const readForm = () => ({ kind: $('pt-kind').value, tone: $('pt-tone').value, ending: $('pt-end').value, title: $('pt-title').value.trim(),
    everyIntonation: $('pt-every').checked, solemn: $('pt-solemn').checked && !$('pt-solemn').disabled,
    gloria: $('pt-gloria').checked && !isGrad(), text: $('pt-text').value, clef: $('pt-clef').value,
    ant: { on: $('pt-ant').checked && !isGrad(), text: $('pt-ant-text').value, note: $('pt-ant-note').value, clef: antClef } });
  let prevTimer = null;
  const preview = () => {
    clearTimeout(prevTimer);
    prevTimer = setTimeout(() => {
      if (!$('pt-kind')) return;   // Dialog inzwischen geschlossen
      const o = readForm();
      const ls = o.text.split(/\n/).map(l => l.trim()).filter(l => l);
      o.text = ls.length ? ls.slice(0, 2).join('\n') : 'Dixit Dóminus Dómino meo: * Sede a dextris meis.\nDonec ponam inimícos tuos, * scabéllum pedum tuórum.';
      o.gloria = false;
      let g; try { g = ntPsalmToneGabc(o); $('pt-msg').textContent = ''; } catch (e) { $('pt-msg').textContent = e.message; return; }
      ntPtPreviewRender($('pt-prev'), g);
    }, 250);
  };
  fillTones(p.tone); fillEnd();
  $('pt-kind').onchange = () => { const t = $('pt-tone').value; fillTones(t); fillEnd(); preview(); };
  $('pt-tone').onchange = () => { fillEnd(); preview(); };
  ['pt-end', 'pt-clef', 'pt-every', 'pt-solemn', 'pt-ant', 'pt-ant-note'].forEach(id => { $(id).addEventListener('change', preview); });
  $('pt-text').addEventListener('input', preview); $('pt-ant-text').addEventListener('input', preview);
  preview();
  const bEl = document.getElementById('modal-btns');
  const mk = (label, fn, css) => { const b = document.createElement('button'); b.className = 'b'; b.textContent = label; if (css) b.style.cssText = css; b.onclick = fn; bEl.appendChild(b); };
  mk('Abbrechen', () => closeModal());
  mk('♫ Noten setzen', async () => {
    const o = readForm();
    let gabc;
    try { gabc = ntPsalmToneGabc(o); } catch (e) { document.getElementById('pt-msg').textContent = e.message; return; }
    closeModal();
    if (window._ntTab !== 'greg') switchTab('greg');
    const target = await ntPsalmTargetChoice();
    if (!target) return;
    if ((target === 'new' || target === 'replace') && !(await ntConfirmDiscard())) return;
    if (target === 'section' || target === 'replace') gabc = ntPtKeepHeader(gabc, ntPtHeaderNow(), o.title !== title0 ? o.title : '');
    if (target === 'new' && typeof gregCollapseSections === 'function') gregCollapseSections();
    gregPush();
    if (target === 'newsec') { gregAddSection(); gregImportGABCString(gabc); }
    else if (target === 'append') {
      // ans Ende des aktiven Abschnitts, im Schlüssel dieses Abschnitts
      const T = ntPtTones(o.kind)[o.tone], src = o.clef && o.clef !== T.c ? o.clef : T.c;
      let body = gabc.slice(gabc.indexOf('%%') + 2).replace(/^\s*\([cf]b?[1-5]\)\s*/, '');
      body = ntGpShiftGabc(body, ntGpDoIdx(gregClefVal) - ntGpDoIdx(src));
      const ne = gregGabcToEntries('(' + gregClefVal + ') ' + body);
      const last = gregEntries[gregEntries.length - 1];
      if (last && last.type !== 'divisio') gregEntries.push({ type: 'divisio', div: '::', glueToPrevSpecial: false });
      gregEntries.push({ type: 'linebreak' }, ...ne);
      gregRefreshList();
    }
    else gregImportGABCString(gabc);
    if ((target === 'new' || target === 'replace') && typeof clState !== 'undefined') {
      const k = target === 'replace' ? { head: clState.head, left: clState.left, right: clState.right } : {};
      ntResetOrganForImport(); Object.assign(clState, k);   // eigener Titel der Orgelfassung bleibt ebenfalls
    }
    try { localStorage.setItem('notatorPsalmTone', JSON.stringify({ kind: o.kind, tone: o.tone, ending: o.ending, title: o.title, every: o.everyIntonation, solemn: o.solemn, gloria: o.gloria, ant: o.ant.on, text: o.text, clef: clefKopf && o.clef === p.clef ? clef0 : o.clef, secKey: ntPsalmSecKey() })); } catch (e) {}
    gregGst((o.kind === 'grad' ? 'Graduale (1955), Ton ' : o.kind === 'introit' ? 'Introitus-/Communio-Ton ' : 'Psalmton ') + o.tone + (o.ending ? ' ' + o.ending : '') + ' gesetzt – bitte Silbentrennung und Akzente prüfen.');
  }, 'background:#3d6b35;color:#fff;border-color:#3d6b35');
}


// Vorschau im Psalmton-Assistenten (Build 476): GABC mit exsurge in die Box setzen, Breite = Box
function ntPtPreviewRender(box, gabc) {
  if (!box || typeof exsurge === 'undefined') return;
  const token = (box._tok = (box._tok || 0) + 1);
  try {
    const body = gabc.slice(gabc.indexOf('%%') + 2).trim();
    const ctxt = new exsurge.ChantContext();
    ctxt.lyricTextFont = "'Palatino Linotype', Palatino, serif";
    const score = new exsurge.ChantScore(ctxt, exsurge.Gabc.createMappingsFromSource(ctxt, body), false);
    const w = Math.max(260, (box.clientWidth || 500) - 16);
    score.performLayoutAsync(ctxt, () => {
      score.layoutChantLines(ctxt, w, () => {
        if (box._tok !== token) return;
        box.innerHTML = score.createSvg(ctxt);
        const svg = box.querySelector('svg');
        if (svg) { if (typeof gregNeutralizeRubricRed === 'function') gregNeutralizeRubricRed(svg); svg.style.cssText = 'display:block;margin:4px 8px;max-width:calc(100% - 16px);height:auto'; }
      });
    });
  } catch (e) { box.textContent = 'Vorschau nicht möglich: ' + e.message; }
}
